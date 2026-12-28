"""The feasts of the view: the action `house_view.play_event`, passed on to the cards that are open.

The card knows the calendar by itself (Christmas, Halloween, Easter, the national day). This only lets an automation
start one at any time: fireworks for a birthday, for a goal, the pumpkins for the evening of a party. The cards
listen with `house_view/festive/subscribe`, each for the home it shows; nothing is stored.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

import voluptuous as vol
from homeassistant.components.websocket_api import async_register_command
from homeassistant.components.websocket_api.connection import ActiveConnection
from homeassistant.components.websocket_api.decorators import websocket_command
from homeassistant.components.websocket_api.messages import event_message
from homeassistant.core import HomeAssistant, ServiceCall, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.dispatcher import async_dispatcher_connect, async_dispatcher_send

from .const import DOMAIN, HOME_PARAM

SERVICE_PLAY_EVENT = "play_event"
SIGNAL_EVENT = f"{DOMAIN}_festive_event"
EVENTS = ("fireworks", "christmas", "halloween", "easter")
CONF_EVENT = "event"
CONF_DURATION = "duration"
CONF_ENTRY = "config_entry_id"
DURATION_DEFAULT = 60  # seconds
DURATION_RANGE = vol.Range(min=5, max=3600)

PLAY_EVENT_SCHEMA = vol.Schema(
    {
        vol.Required(CONF_EVENT): vol.In(EVENTS),
        vol.Optional(CONF_DURATION, default=DURATION_DEFAULT): vol.All(vol.Coerce(int), DURATION_RANGE),
        vol.Optional(CONF_ENTRY): cv.string,
    }
)


@websocket_command({vol.Required("type"): f"{DOMAIN}/festive/subscribe", vol.Optional(HOME_PARAM): str})
@callback
def ws_festive_subscribe(hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]) -> None:
    """An event `{event, duration}` each time the action is called for the home of the card (or for all of them)."""

    @callback
    def _play(event: str, duration: int, entry_id: str | None) -> None:
        # a card that names no home shows the first one, as in the HTTP API
        home = msg.get(HOME_PARAM) or next(iter(hass.data.get(DOMAIN, {})), None)
        if entry_id is None or entry_id == home:
            connection.send_message(event_message(msg["id"], {"event": event, "duration": duration}))

    unsubscribe: Callable[[], None] = async_dispatcher_connect(hass, SIGNAL_EVENT, _play)
    connection.subscriptions[msg["id"]] = unsubscribe
    connection.send_result(msg["id"])


@callback
def async_setup_festive(hass: HomeAssistant) -> None:
    """Register the action and the command of the cards. Once per run."""

    @callback
    def _play_event(call: ServiceCall) -> None:
        data = call.data
        async_dispatcher_send(hass, SIGNAL_EVENT, data[CONF_EVENT], data[CONF_DURATION], data.get(CONF_ENTRY))

    hass.services.async_register(DOMAIN, SERVICE_PLAY_EVENT, _play_event, schema=PLAY_EVENT_SCHEMA)
    async_register_command(hass, ws_festive_subscribe)
