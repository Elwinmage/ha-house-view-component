"""The action house_view.play_event, and the cards that listen to it."""

import json
from pathlib import Path

import pytest
import voluptuous as vol
import yaml
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.house_view import festive
from custom_components.house_view.const import DOMAIN

ROOT = Path(festive.__file__).parent


async def _homes(hass, count=1):
    assert await async_setup_component(hass, "http", {})
    entries = []
    for i in range(count):
        entry = MockConfigEntry(domain=DOMAIN, title=f"Home {i}", data={"storage": f"{DOMAIN}_{i}"})
        entry.add_to_hass(hass)
        assert await hass.config_entries.async_setup(entry.entry_id)
        entries.append(entry.entry_id)
    await hass.async_block_till_done()
    return entries


async def _listen(ws, number, **home):
    await ws.send_json({"id": number, "type": "house_view/festive/subscribe", **home})
    assert (await ws.receive_json())["success"]


async def test_the_open_cards_are_told(hass, hass_ws_client):
    """Every card hears an event for all the homes; one for a home is only heard by the cards that show it."""
    first, second = await _homes(hass, 2)
    ws = await hass_ws_client(hass)
    await _listen(ws, 1)  # no home named: the first one
    await _listen(ws, 2, home=second)

    async def play(**data):
        await hass.services.async_call(DOMAIN, "play_event", data, blocking=True)

    await play(event="fireworks")
    heard = [await ws.receive_json(), await ws.receive_json()]
    assert sorted(x["id"] for x in heard) == [1, 2]
    assert all(x["event"] == {"event": "fireworks", "duration": 60} for x in heard)

    await play(event="halloween", duration=20, config_entry_id=second)
    msg = await ws.receive_json()
    assert (msg["id"], msg["event"]) == (2, {"event": "halloween", "duration": 20})

    await play(event="easter", duration=10, config_entry_id=first)
    msg = await ws.receive_json()
    assert (msg["id"], msg["event"]) == (1, {"event": "easter", "duration": 10})

    # a card gone hears nothing more
    await ws.send_json({"id": 3, "type": "unsubscribe_events", "subscription": 1})
    assert (await ws.receive_json())["success"]
    await play(event="christmas")
    assert (await ws.receive_json())["id"] == 2
    # (the home that carries the catalogs hands them over to the other when it goes: one is left for the teardown)
    assert await hass.config_entries.async_unload(second)
    await hass.async_block_till_done()


@pytest.mark.parametrize("data", [{}, {"event": "carnival"}, {"event": "easter", "duration": 1}])
async def test_what_is_refused(hass, data):
    await _homes(hass)
    with pytest.raises(vol.Invalid):
        await hass.services.async_call(DOMAIN, "play_event", data, blocking=True)


def test_the_action_is_described():
    """The fields of the action, its description and its translations name the same things."""
    fields = yaml.safe_load((ROOT / "services.yaml").read_text())["play_event"]["fields"]
    assert set(fields) == {str(k) for k in festive.PLAY_EVENT_SCHEMA.schema}
    assert set(fields["event"]["selector"]["select"]["options"]) == set(festive.EVENTS)
    assert fields["duration"]["default"] == festive.DURATION_DEFAULT
    text = json.loads((ROOT / "translations" / "en.json").read_text())
    assert set(text["services"]["play_event"]["fields"]) == set(fields)
    assert set(text["selector"]["festive_event"]["options"]) == set(festive.EVENTS)
