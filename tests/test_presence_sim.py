"""The presence simulation: the lights and shutters of a week ago, played again while the home is empty."""

from datetime import timedelta
from types import SimpleNamespace

from homeassistant.core import State
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
    async_mock_service,
    mock_restore_cache,
)

from custom_components import house_view
from custom_components.house_view import presence_sim
from custom_components.house_view.const import DOMAIN, KEY_EDITS
from custom_components.house_view.presence_sim import (
    fetch_history,
    home_empty,
    jitter_minutes,
    service_for,
    settings,
    state_at,
)

NOW = dt_util.parse_datetime("2026-12-11T20:00:00+00:00")


def test_the_settings_are_read_whatever_was_saved():
    assert settings(None) == {"entities": [], "days": 7, "jitter": 10, "when": "away"}
    raw = {
        "simulation": {"entities": ["light.a", "cover.b", "sensor.c", 3], "days": 99, "jitter": -5, "when": "always"}
    }
    assert settings(raw) == {"entities": ["light.a", "cover.b"], "days": 28, "jitter": 0, "when": "always"}
    assert settings({"simulation": {"days": "x", "jitter": "y", "when": "never"}}) == {
        "entities": [],
        "days": 7,
        "jitter": 10,
        "when": "away",
    }


def test_the_jitter_stays_the_same_all_day():
    assert jitter_minutes("light.a", "2026-12-11", 0) == 0
    shifts = {jitter_minutes("light.a", f"2026-12-{d:02d}", 10) for d in range(1, 29)}
    assert all(-10 <= s <= 10 for s in shifts)
    assert len(shifts) > 3
    assert jitter_minutes("light.a", "2026-12-11", 10) == jitter_minutes("light.a", "2026-12-11", 10)


def test_the_state_of_then_is_read():
    rows = [(NOW - timedelta(hours=2), "off"), (NOW - timedelta(hours=1), "on")]
    assert state_at(rows, NOW - timedelta(hours=3)) is None
    assert state_at(rows, NOW - timedelta(minutes=90)) == "off"
    assert state_at(rows, NOW) == "on"


def test_the_home_is_empty_or_not():
    s = lambda v: SimpleNamespace(state=v)  # noqa: E731
    assert home_empty({"alarm_control_panel.h": s("armed_away"), "person.a": s("home")}) is True
    assert home_empty({"person.a": s("not_home"), "person.b": s("work")}) is True
    assert home_empty({"person.a": s("home"), "person.b": s("unknown")}) is False
    assert home_empty({"person.b": s("unavailable")}) is False
    assert home_empty({}) is False


def test_the_right_service_is_called():
    assert service_for("light.a", "on", "off") == ("light", "turn_on")
    assert service_for("switch.a", "off", "on") == ("switch", "turn_off")
    assert service_for("light.a", "on", "on") is None
    assert service_for("light.a", "off", "off") is None
    assert service_for("light.a", "brightness", "off") is None
    assert service_for("cover.a", "open", "closed") == ("cover", "open_cover")
    assert service_for("cover.a", "closing", "open") == ("cover", "close_cover")
    assert service_for("cover.a", "open", "opening") is None
    assert service_for("cover.a", "closed", "closed") is None
    assert service_for("cover.a", "stopped", "open") is None
    assert service_for("light.a", None, "on") is None
    assert service_for("light.a", "unavailable", "on") is None
    assert service_for("light.a", "on", None) is None
    assert service_for("light.a", "on", "unavailable") is None


async def test_the_history_comes_from_the_recorder(hass, monkeypatch):
    from homeassistant.components import recorder  # noqa: PLC0415

    class FakeRecorder:
        async def async_add_executor_job(self, fn, *args):
            return fn(*args)

    def significant(_hass, start, end, entities, *_):
        assert entities == ["light.a"]
        return {"light.a": [State("light.a", "on", last_changed=start)]}

    monkeypatch.setattr(recorder, "get_instance", lambda _hass: FakeRecorder())
    monkeypatch.setattr(recorder.history, "get_significant_states", significant)
    rows = await fetch_history(hass, NOW - timedelta(hours=1), NOW, ["light.a"])
    assert rows == {"light.a": [(NOW - timedelta(hours=1), "on")]}
    monkeypatch.setattr(recorder.history, "get_significant_states", lambda *_: None)
    assert await fetch_history(hass, NOW, NOW, ["light.a"]) == {}


async def _setup(hass, tmp_path, monkeypatch, restore=None):
    bundle = tmp_path / "house-view-card.js"
    bundle.write_text("card")
    monkeypatch.setattr(house_view, "FRONTEND_FILE", bundle)
    monkeypatch.setattr(house_view, "PREVIEW_FILE", tmp_path / "absent.jpg")
    entry = MockConfigEntry(domain=DOMAIN, data={}, title="Maison")
    if restore:
        mock_restore_cache(hass, [State(f"switch.maison_{restore[0]}", restore[1])])
    assert await async_setup_component(hass, "http", {})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


async def test_the_switch_plays_the_day_back(hass, tmp_path, monkeypatch):
    entry = await _setup(hass, tmp_path, monkeypatch)
    entity_id = "switch.maison_presence_simulation"
    assert hass.states.get(entity_id).state == "off"
    assert hass.states.get(entity_id).attributes["house_view"] == "presence_simulation"
    calls_on = async_mock_service(hass, "light", "turn_on")
    calls_close = async_mock_service(hass, "cover", "close_cover")
    reads = []
    back = NOW - timedelta(days=7)

    async def history(_hass, start, end, entities):
        reads.append((start, end))
        return {
            "light.salon": [(back - timedelta(hours=2), "off"), (back - timedelta(hours=1), "on")],
            "cover.volet": [(back - timedelta(hours=3), "closed")],
        }

    monkeypatch.setattr(presence_sim, "fetch_history", history)
    hass.states.async_set("light.salon", "off")
    hass.states.async_set("light.bureau", "off")
    hass.states.async_set("cover.volet", "open")
    hass.states.async_set("person.lea", "not_home")
    store = hass.data[DOMAIN][entry.entry_id]
    await store.async_set(
        KEY_EDITS, {"simulation": {"entities": ["light.salon", "cover.volet", "light.bureau"], "jitter": 0}}
    )
    sim = next(e for e in hass.data["entity_components"]["switch"].entities if e.entity_id == entity_id)

    # off: nothing played
    assert await sim.async_play(NOW) == 0
    await hass.services.async_call("switch", "turn_on", {"entity_id": entity_id}, blocking=True)
    assert hass.states.get(entity_id).state == "on"
    await hass.services.async_call("switch", "turn_on", {"entity_id": entity_id}, blocking=True)  # already on
    read_before = len(reads)  # (turned on, it played the day of the real clock at once)
    assert await sim.async_play(NOW) == 2
    await hass.async_block_till_done()
    assert calls_on[-1].data["entity_id"] == "light.salon"
    assert calls_close[-1].data["entity_id"] == "cover.volet"
    # the history of the hour is read once
    assert await sim.async_play(NOW + timedelta(minutes=1)) == 2
    assert len(reads) == read_before + 1
    # someone comes home: nothing more is played
    hass.states.async_set("person.lea", "home")
    assert await sim.async_play(NOW) == 0
    # the recorder fails: nothing played this time
    hass.states.async_set("person.lea", "not_home")

    async def broken(*_):
        raise RuntimeError("no recorder")

    monkeypatch.setattr(presence_sim, "fetch_history", broken)
    assert await sim.async_play(NOW + timedelta(hours=3)) == 0
    # every minute it plays by itself
    monkeypatch.setattr(presence_sim, "fetch_history", history)
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(minutes=2))
    await hass.async_block_till_done()
    await hass.services.async_call("switch", "turn_off", {"entity_id": entity_id}, blocking=True)
    assert hass.states.get(entity_id).state == "off"
    # no entities: nothing to play
    await store.async_set(KEY_EDITS, {})
    await hass.services.async_call("switch", "turn_on", {"entity_id": entity_id}, blocking=True)
    assert await sim.async_play(NOW) == 0
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_the_switch_comes_back_on_after_a_restart(hass, tmp_path, monkeypatch):
    await _setup(hass, tmp_path, monkeypatch, restore=("presence_simulation", "on"))
    assert hass.states.get("switch.maison_presence_simulation").state == "on"
    sim = next(
        e for e in hass.data["entity_components"]["switch"].entities if e.entity_id.endswith("presence_simulation")
    )
    # its home gone from the data: it has no settings
    hass.data[DOMAIN].clear()
    assert await sim.async_play(NOW) == 0
