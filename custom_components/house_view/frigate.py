"""Frigate bridge: where the objects Frigate tracks are in the picture of their camera, for the card.

Frigate publishes every tracked object on MQTT (`<prefix>/events`) with its box in the pixels of the detection
stream of its camera. The card cannot listen to MQTT itself: it subscribes here (`house_view/frigate/subscribe`),
and receives the objects seen right now, their box given as shares of the picture (0..1), whatever its size. The
size of each detection stream and the MQTT prefix are read from the configuration of Frigate (`/api/config`), at the
address the Frigate integration knows; without it, the prefix is `frigate` and the boxes stay in pixels (the card
then asks for the size of the picture of each camera).

Nothing is listened to while no card is subscribed.
"""

from __future__ import annotations

import json
import logging
import time
from collections.abc import Callable
from typing import Any

import voluptuous as vol
from homeassistant.components.websocket_api import ActiveConnection, async_register_command, event_message
from homeassistant.components.websocket_api.decorators import async_response, websocket_command
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

DATA_FRIGATE = f"{DOMAIN}_frigate"
DEFAULT_PREFIX = "frigate"
# an object Frigate stopped telling about (its end lost, Frigate restarted) is forgotten after this many seconds
STALE_SECONDS = 30
# the labels the card draws: the others (a face, a licence plate…) are parts of an object, not objects
LABELS = {"person", "car", "truck", "motorcycle", "bicycle", "dog", "cat", "bird", "horse", "bus", "package"}


def detect_sizes(config: dict[str, Any]) -> dict[str, list[int]]:
    """The size of the detection stream of each camera, from the configuration of Frigate: {camera: [w, h]}."""
    out: dict[str, list[int]] = {}
    for name, cam in (config.get("cameras") or {}).items():
        detect = (cam or {}).get("detect") or {}
        w, h = detect.get("width"), detect.get("height")
        if isinstance(w, int) and isinstance(h, int) and w > 0 and h > 0:
            out[name] = [w, h]
    return out


def topic_prefix(config: dict[str, Any]) -> str:
    """The MQTT prefix of Frigate, `frigate` unless its configuration says another."""
    prefix = ((config.get("mqtt") or {}).get("topic_prefix") or "").strip()
    return prefix or DEFAULT_PREFIX


def object_of(payload: dict[str, Any], sizes: dict[str, list[int]], now: float) -> dict[str, Any] | None:
    """
    One tracked object from an event of Frigate ({type, before, after}): {id, camera, label, box, unit, stationary,
    zones, t}, the box as shares of the picture when the size of its stream is known (`unit`: "share"), else in
    pixels ("px"). None for what is not an object to draw (an unknown label, a false positive, a box missing).
    """
    after = payload.get("after") or {}
    box = after.get("box")
    if after.get("label") not in LABELS or after.get("false_positive") or not isinstance(box, list) or len(box) != 4:
        return None
    camera = after.get("camera") or ""
    size = sizes.get(camera)
    if size:
        w, h = size
        shares = [box[0] / w, box[1] / h, box[2] / w, box[3] / h]
        box, unit = [round(v, 4) for v in shares], "share"
    else:
        unit = "px"
    return {
        "id": str(after.get("id") or ""),
        "camera": camera,
        "label": after["label"],
        "box": box,
        "unit": unit,
        "stationary": bool(after.get("stationary")),
        "zones": list(after.get("current_zones") or []),
        "t": now,
    }


class FrigateBridge:
    """The objects tracked right now, kept from the events of Frigate, and the cards that want them."""

    def __init__(self, hass: HomeAssistant, clock: Callable[[], float] = time.time) -> None:
        self.hass = hass
        self._clock = clock
        self.objects: dict[str, dict[str, Any]] = {}
        self.sizes: dict[str, list[int]] = {}
        self.prefix = DEFAULT_PREFIX
        self.available = False  # MQTT is there to listen to
        self._listeners: dict[int, Callable[[dict[str, Any]], None]] = {}
        self._next = 0
        self._unsubscribe: Callable[[], None] | None = None

    def snapshot(self) -> dict[str, Any]:
        """What a card receives: the objects of now (the stale ones dropped), whether Frigate can be heard."""
        now = self._clock()
        self.objects = {k: o for k, o in self.objects.items() if now - o["t"] <= STALE_SECONDS}
        return {"available": self.available, "objects": list(self.objects.values())}

    def handle(self, payload: dict[str, Any]) -> bool:
        """One event of Frigate: the object updated, or forgotten when it ends. True when something changed."""
        after = payload.get("after") or {}
        key = str(after.get("id") or "")
        if payload.get("type") == "end":
            return self.objects.pop(key, None) is not None
        obj = object_of(payload, self.sizes, self._clock())
        if obj is None:
            return self.objects.pop(key, None) is not None
        self.objects[key] = obj
        return True

    @callback
    def _message(self, msg: Any) -> None:
        try:
            payload = json.loads(msg.payload)
        except (TypeError, ValueError):
            return
        if isinstance(payload, dict) and self.handle(payload):
            self._send()

    def _send(self) -> None:
        data = self.snapshot()
        for listener in list(self._listeners.values()):
            listener(data)

    async def async_read_config(self) -> None:
        """The prefix and the sizes of the streams, from Frigate itself, at the address its integration knows."""
        for entry in self.hass.config_entries.async_entries("frigate"):
            url = (entry.data or {}).get("url")
            if not url:
                continue
            try:
                async with async_get_clientsession(self.hass).get(f"{url.rstrip('/')}/api/config", timeout=10) as resp:
                    config = await resp.json(content_type=None) if resp.status == 200 else None
            except Exception as err:
                _LOGGER.debug("Frigate configuration not read from %s: %s", url, err)
                continue
            if isinstance(config, dict):
                self.sizes = detect_sizes(config)
                self.prefix = topic_prefix(config)
                return

    async def async_add(self, listener: Callable[[dict[str, Any]], None]) -> Callable[[], None]:
        """A card listens: MQTT is listened to while at least one does."""
        key = self._next
        self._next += 1
        self._listeners[key] = listener
        if self._unsubscribe is None and "mqtt" in self.hass.config.components:
            from homeassistant.components import mqtt  # noqa: PLC0415 — only with MQTT set up

            await self.async_read_config()
            self._unsubscribe = await mqtt.async_subscribe(self.hass, f"{self.prefix}/events", self._message)
            self.available = True

        @callback
        def remove() -> None:
            self._listeners.pop(key, None)
            if not self._listeners and self._unsubscribe is not None:
                self._unsubscribe()
                self._unsubscribe = None
                self.available = False
                self.objects.clear()

        return remove


@websocket_command({vol.Required("type"): f"{DOMAIN}/frigate/subscribe"})
@async_response
async def ws_frigate_subscribe(hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]) -> None:
    """An event `{available, objects}` when subscribing, then each time an object of Frigate moves or goes."""
    bridge: FrigateBridge = hass.data[DATA_FRIGATE]

    @callback
    def send(data: dict[str, Any]) -> None:
        connection.send_message(event_message(msg["id"], data))

    connection.subscriptions[msg["id"]] = await bridge.async_add(send)
    connection.send_result(msg["id"])
    send(bridge.snapshot())


def async_setup_frigate(hass: HomeAssistant) -> None:
    """The bridge and its command, once per run."""
    hass.data[DATA_FRIGATE] = FrigateBridge(hass)
    async_register_command(hass, ws_frigate_subscribe)
