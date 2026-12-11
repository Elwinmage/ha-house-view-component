"""The bridge to Frigate: the objects it tracks, their boxes as shares of the picture, and the cards told."""

import json
from types import SimpleNamespace

from homeassistant.components import mqtt
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components import house_view
from custom_components.house_view.const import DOMAIN
from custom_components.house_view.frigate import (
    DATA_FRIGATE,
    STALE_SECONDS,
    FrigateBridge,
    detect_sizes,
    object_of,
    topic_prefix,
)

CONFIG = {
    "mqtt": {"topic_prefix": "nvr"},
    "cameras": {
        "allee": {"detect": {"width": 1280, "height": 720}},
        "bad": {"detect": {"width": 0, "height": 720}},
        "none": None,
    },
}


def _event(kind="update", label="person", box=(320, 180, 640, 720), camera="allee", oid="1", **more):
    after = {"id": oid, "camera": camera, "label": label, "box": list(box) if box else None, "current_zones": ["path"]}
    after.update(more)
    return {"type": kind, "before": {}, "after": after}


def test_the_configuration_of_frigate_is_read():
    assert detect_sizes(CONFIG) == {"allee": [1280, 720]}
    assert detect_sizes({}) == {}
    assert topic_prefix(CONFIG) == "nvr"
    assert topic_prefix({"mqtt": {"topic_prefix": "  "}}) == "frigate"
    assert topic_prefix({}) == "frigate"


def test_an_object_is_given_as_shares_of_its_picture():
    obj = object_of(_event(), {"allee": [1280, 720]}, 5.0)
    assert obj == {
        "id": "1",
        "camera": "allee",
        "label": "person",
        "box": [0.25, 0.25, 0.5, 1.0],
        "unit": "share",
        "stationary": False,
        "zones": ["path"],
        "t": 5.0,
    }
    # a camera whose stream size is unknown: its box stays in pixels
    assert object_of(_event(camera="other"), {}, 1.0)["unit"] == "px"
    # what is not drawn: a part of an object, a false positive, no box
    assert object_of(_event(label="face"), {}, 1.0) is None
    assert object_of(_event(false_positive=True), {}, 1.0) is None
    assert object_of(_event(box=None), {}, 1.0) is None
    assert object_of({"type": "new"}, {}, 1.0) is None


async def test_the_bridge_keeps_the_objects_of_now(hass):
    clock = [100.0]
    bridge = FrigateBridge(hass, clock=lambda: clock[0])
    assert bridge.handle(_event(kind="new")) is True
    assert bridge.handle(_event(label="cat", oid="2")) is True
    assert [o["label"] for o in bridge.snapshot()["objects"]] == ["person", "cat"]
    # an object that turns into something not drawn is forgotten, once
    assert bridge.handle(_event(label="face", oid="2")) is True
    assert bridge.handle(_event(label="face", oid="2")) is False
    # its end
    assert bridge.handle(_event(kind="end")) is True
    assert bridge.handle(_event(kind="end")) is False
    # one never ended goes stale
    bridge.handle(_event(oid="3"))
    clock[0] += STALE_SECONDS + 1
    assert bridge.snapshot() == {"available": False, "objects": []}


async def test_without_mqtt_nothing_is_listened_to(hass):
    bridge = FrigateBridge(hass)
    got = []
    remove = await bridge.async_add(got.append)
    assert bridge.available is False
    remove()
    remove()  # twice: harmless


async def test_the_cards_hear_frigate(hass, hass_ws_client, aioclient_mock, tmp_path, monkeypatch):
    """A card subscribes: the configuration of Frigate is read, its events heard until the last card goes."""
    bundle = tmp_path / "house-view-card.js"
    bundle.write_text("card")
    monkeypatch.setattr(house_view, "FRONTEND_FILE", bundle)
    monkeypatch.setattr(house_view, "PREVIEW_FILE", tmp_path / "absent.jpg")
    subscribed = {}
    unsubscribed = []

    async def fake_subscribe(_hass, topic, callback):
        subscribed[topic] = callback
        return lambda: unsubscribed.append(topic)

    monkeypatch.setattr(mqtt, "async_subscribe", fake_subscribe)
    # a first Frigate that cannot be read, one without address, then the right one
    MockConfigEntry(domain="frigate", data={"url": "http://broken:5000"}).add_to_hass(hass)
    MockConfigEntry(domain="frigate", data={}).add_to_hass(hass)
    MockConfigEntry(domain="frigate", data={"url": "http://frigate:5000/"}).add_to_hass(hass)
    aioclient_mock.get("http://broken:5000/api/config", exc=TimeoutError())
    aioclient_mock.get("http://frigate:5000/api/config", text=json.dumps(CONFIG))
    assert await async_setup_component(hass, "http", {})
    assert await async_setup_component(hass, "websocket_api", {})
    entry = MockConfigEntry(domain=DOMAIN, data={})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    hass.config.components.add("mqtt")  # (MQTT said set up once the integration is: its setup is not waited for)

    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 1, "type": f"{DOMAIN}/frigate/subscribe"})
    assert (await ws.receive_json())["success"]
    first = await ws.receive_json()
    assert first["event"] == {"available": True, "objects": []}
    assert list(subscribed) == ["nvr/events"]
    handler = subscribed["nvr/events"]
    handler(SimpleNamespace(payload=json.dumps(_event())))
    event = await ws.receive_json()
    assert event["event"]["objects"][0]["box"] == [0.25, 0.25, 0.5, 1.0]
    # what is not an event of Frigate is left alone
    handler(SimpleNamespace(payload="not json"))
    handler(SimpleNamespace(payload="[1, 2]"))
    handler(SimpleNamespace(payload=json.dumps(_event(label="face", oid="9"))))  # nothing changed: nothing sent
    handler(SimpleNamespace(payload=json.dumps(_event(kind="end"))))
    assert (await ws.receive_json())["event"]["objects"] == []
    # a second card shares the same subscription
    await ws.send_json({"id": 2, "type": f"{DOMAIN}/frigate/subscribe"})
    assert (await ws.receive_json())["success"]
    await ws.receive_json()
    await ws.send_json({"id": 3, "type": "unsubscribe_events", "subscription": 1})
    assert (await ws.receive_json())["success"]
    assert unsubscribed == []
    await ws.send_json({"id": 4, "type": "unsubscribe_events", "subscription": 2})
    assert (await ws.receive_json())["success"]
    assert unsubscribed == ["nvr/events"]
    assert hass.data[DATA_FRIGATE].available is False


async def test_a_frigate_answering_badly_keeps_the_defaults(hass, aioclient_mock):
    MockConfigEntry(domain="frigate", data={"url": "http://frigate:5000"}).add_to_hass(hass)
    aioclient_mock.get("http://frigate:5000/api/config", status=500)
    bridge = FrigateBridge(hass)
    await bridge.async_read_config()
    assert bridge.prefix == "frigate"
    assert bridge.sizes == {}
    aioclient_mock.clear_requests()
    aioclient_mock.get("http://frigate:5000/api/config", text="[1]")
    await bridge.async_read_config()
    assert bridge.sizes == {}
