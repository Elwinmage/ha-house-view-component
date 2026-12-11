"""Presence simulation: while the home is empty, its lights and shutters do what they did a week ago.

A switch per home turns it on. Its settings are kept with the edits of the card (`edits.simulation`): the entities
played again, how many days back the day is taken from, a few minutes of jitter so that the same thing does not
happen at the very same minute, and whether it plays only while nobody is home (every person away, or the alarm
armed for an absence) or always. Every minute, each entity is put in the state it had then, read from the recorder.
Only lights, switches, fans, input booleans and covers are touched, and only when they are not already so.
"""

from __future__ import annotations

import hashlib
import logging
from bisect import bisect_right
from datetime import datetime, timedelta
from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity import DeviceInfo
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.restore_state import RestoreEntity
from homeassistant.util import dt as dt_util

from .const import DOMAIN, KEY_EDITS

_LOGGER = logging.getLogger(__name__)

TICK = timedelta(minutes=1)
DAYS_DEFAULT = 7
DAYS_RANGE = (1, 28)
JITTER_DEFAULT = 10  # minutes
JITTER_MAX = 60
WHEN = ("away", "always")
DOMAINS = ("light", "switch", "fan", "input_boolean", "cover")
ARMED_AWAY = ("armed_away", "armed_vacation")
# the history read at once around the moment played again, so that it is not read every minute
WINDOW = timedelta(hours=1)


def settings(edits: dict[str, Any] | None) -> dict[str, Any]:
    """The settings of the simulation, whatever was saved: {entities, days, jitter, when}."""
    raw = (edits or {}).get("simulation") or {}
    entities = [e for e in raw.get("entities") or [] if isinstance(e, str) and e.split(".")[0] in DOMAINS]
    try:
        days = min(DAYS_RANGE[1], max(DAYS_RANGE[0], int(raw.get("days", DAYS_DEFAULT))))
    except (TypeError, ValueError):
        days = DAYS_DEFAULT
    try:
        jitter = min(JITTER_MAX, max(0, int(raw.get("jitter", JITTER_DEFAULT))))
    except (TypeError, ValueError):
        jitter = JITTER_DEFAULT
    when = raw.get("when") if raw.get("when") in WHEN else "away"
    return {"entities": entities, "days": days, "jitter": jitter, "when": when}


def jitter_minutes(entity_id: str, day: str, jitter: int) -> int:
    """A shift in minutes, from -jitter to +jitter, the same all day for an entity (another one the next day)."""
    if jitter <= 0:
        return 0
    digest = hashlib.sha256(f"{entity_id}|{day}".encode()).digest()
    return int.from_bytes(digest[:4], "big") % (2 * jitter + 1) - jitter


def state_at(rows: list[tuple[datetime, str]], when: datetime) -> str | None:
    """The state a history ([(moment, state)] in time order) had at `when`; None before it starts."""
    i = bisect_right([t for t, _ in rows], when)
    return rows[i - 1][1] if i else None


def home_empty(states: dict[str, Any]) -> bool:
    """Nobody home: an alarm armed for an absence, or every person of Home Assistant away (False with nobody known)."""
    alarms = [s for k, s in states.items() if k.startswith("alarm_control_panel.")]
    if any(s.state in ARMED_AWAY for s in alarms):
        return True
    people = [
        s.state for k, s in states.items() if k.startswith("person.") and s.state not in ("unknown", "unavailable")
    ]
    return bool(people) and all(p != "home" for p in people)


def service_for(entity_id: str, want: str | None, current: str | None) -> tuple[str, str] | None:
    """The service that puts an entity in the state it had (None when it is already so, or cannot be told)."""
    if want is None or want in ("unknown", "unavailable") or current in (None, "unavailable"):
        return None
    domain = entity_id.split(".", maxsplit=1)[0]
    if domain == "cover":
        if want in ("open", "opening") and current not in ("open", "opening"):
            return ("cover", "open_cover")
        if want in ("closed", "closing") and current not in ("closed", "closing"):
            return ("cover", "close_cover")
        return None
    if want == "on" and current != "on":
        return (domain, "turn_on")
    if want == "off" and current != "off":
        return (domain, "turn_off")
    return None


async def fetch_history(hass: HomeAssistant, start: datetime, end: datetime, entities: list[str]) -> dict[str, list]:
    """The history of the entities over a span, from the recorder: {entity: [(moment, state)]}."""
    from homeassistant.components.recorder import get_instance, history  # noqa: PLC0415 — only with the recorder

    found = await get_instance(hass).async_add_executor_job(
        history.get_significant_states, hass, start, end, entities, None, True, False
    )
    return {k: [(s.last_changed, s.state) for s in v] for k, v in (found or {}).items()}


class PresenceSimulation(RestoreEntity, SwitchEntity):
    """The switch of the simulation of a home, and its minute by minute play."""

    _attr_has_entity_name = True
    _attr_translation_key = "presence_simulation"
    _attr_icon = "mdi:home-switch-outline"
    _attr_should_poll = False

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self._entry = entry
        self._attr_unique_id = f"{entry.entry_id}_presence_simulation"
        self._attr_device_info = DeviceInfo(identifiers={(DOMAIN, entry.entry_id)}, name=entry.title or "House View")
        self._attr_is_on = False
        self._unsub = None
        self._cache: dict[str, Any] = {"span": None, "rows": {}}
        self._attr_extra_state_attributes = {"house_view": "presence_simulation", "entry_id": entry.entry_id}

    def _edits(self) -> dict[str, Any] | None:
        store = self.hass.data.get(DOMAIN, {}).get(self._entry.entry_id)
        return store.get_doc(KEY_EDITS) if store else None

    async def async_added_to_hass(self) -> None:
        last = await self.async_get_last_state()
        if last is not None and last.state == "on":
            self._start()

    async def async_will_remove_from_hass(self) -> None:
        self._stop()

    async def async_turn_on(self, **kwargs: Any) -> None:
        self._start()
        self.async_write_ha_state()
        await self.async_play()

    async def async_turn_off(self, **kwargs: Any) -> None:
        self._stop()
        self.async_write_ha_state()

    def _start(self) -> None:
        self._attr_is_on = True
        if self._unsub is None:
            self._unsub = async_track_time_interval(self.hass, self._tick, TICK)

    def _stop(self) -> None:
        self._attr_is_on = False
        if self._unsub is not None:
            self._unsub()
            self._unsub = None

    @callback
    def _tick(self, _now: datetime) -> None:
        self.hass.async_create_task(self.async_play())

    async def async_play(self, now: datetime | None = None) -> int:
        """Put each entity in the state it had then. Returns how many were changed."""
        cfg = settings(self._edits())
        if not self._attr_is_on or not cfg["entities"]:
            return 0
        states = {s.entity_id: s for s in self.hass.states.async_all()}
        if cfg["when"] == "away" and not home_empty(states):
            return 0
        now = now or dt_util.utcnow()
        back = now - timedelta(days=cfg["days"])
        rows = await self._history(back, cfg["entities"])
        day = dt_util.as_local(now).date().isoformat()
        changed = 0
        for entity_id in cfg["entities"]:
            moment = back + timedelta(minutes=jitter_minutes(entity_id, day, cfg["jitter"]))
            want = state_at(rows.get(entity_id, []), moment)
            current = states.get(entity_id)
            call = service_for(entity_id, want, current.state if current else None)
            if call is None:
                continue
            await self.hass.services.async_call(*call, {"entity_id": entity_id}, blocking=False)
            changed += 1
        return changed

    async def _history(self, back: datetime, entities: list[str]) -> dict[str, list]:
        """The history around the moment played again, read once per window (and again when the entities change)."""
        span = (back - WINDOW, back + WINDOW)
        key = (tuple(entities), span[0].replace(minute=0, second=0, microsecond=0))
        if self._cache["span"] != key:
            try:
                rows = await fetch_history(self.hass, span[0] - timedelta(days=1), span[1], entities)
            except Exception as err:
                _LOGGER.debug("Presence simulation: history not read: %s", err)
                return {}
            self._cache = {"span": key, "rows": rows}
        return self._cache["rows"]
