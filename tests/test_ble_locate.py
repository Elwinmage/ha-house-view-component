"""Bluetooth: the scanners of the home and the state of the Shellys, and what the scanners hear of a few things."""

import uuid
from datetime import timedelta
from types import SimpleNamespace

from homeassistant.config_entries import ConfigEntryState
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import issue_registry as ir
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed

from custom_components import house_view
from custom_components.house_view import ble_locate
from custom_components.house_view.ble_locate import heard, ibeacon_of, resolve, scanners_info
from custom_components.house_view.const import DOMAIN

BEACON_UUID = "e2c56db5-dffb-48d2-b060-d0f5a71096e0"


def _beacon(major=1, minor=2, power=0xC5, the_uuid=BEACON_UUID):
    return {
        0x004C: bytes([0x02, 0x15])
        + uuid.UUID(the_uuid).bytes
        + major.to_bytes(2, "big")
        + minor.to_bytes(2, "big")
        + bytes([power])
    }


class Scanner:
    """A scanner as the Bluetooth integration gives it."""

    def __init__(self, source, name, last=1.0, mode="passive", stamps=None):
        self.source = source
        self.name = name
        self._last = last
        self.current_mode = SimpleNamespace(value=mode) if mode else None
        self.discovered_device_timestamps = stamps or {}
        self.discovered_addresses = list(self.discovered_device_timestamps)

    def time_since_last_detection(self):
        return self._last


def _fake_bluetooth(monkeypatch, scanners, infos=(), devices_by_address=None):
    fake = SimpleNamespace(
        async_current_scanners=lambda _hass: scanners,
        async_discovered_service_info=lambda _hass, _connectable: list(infos),
        async_scanner_devices_by_address=lambda _hass, address, _connectable: (devices_by_address or {}).get(
            address, []
        ),
    )
    monkeypatch.setattr(ble_locate, "_bt", lambda: fake)
    return fake


def test_the_bluetooth_integration_is_imported_when_asked(monkeypatch):
    import sys  # noqa: PLC0415

    from homeassistant import components  # noqa: PLC0415

    fake = SimpleNamespace(name="bluetooth")
    monkeypatch.setitem(sys.modules, "homeassistant.components.bluetooth", fake)
    monkeypatch.setattr(components, "bluetooth", fake, raising=False)
    assert ble_locate._bt() is fake


def test_an_ibeacon_is_read():
    assert ibeacon_of(_beacon()) == (BEACON_UUID, 1, 2, -59)
    assert ibeacon_of(_beacon(power=0x05))[3] == 5
    assert ibeacon_of({}) is None
    assert ibeacon_of({0x004C: b"\x10\x05\x00"}) is None
    assert ibeacon_of({0x004C: bytes([0x12, 0x15]) + bytes(21)}) is None


async def test_the_scanners_and_the_shellys(hass, monkeypatch):
    reg = dr.async_get(hass)

    def device(entry, mac):
        entry.add_to_hass(hass)
        return reg.async_get_or_create(config_entry_id=entry.entry_id, connections={(dr.CONNECTION_NETWORK_MAC, mac)})

    loaded = ConfigEntryState.LOADED
    shelly_ok = MockConfigEntry(
        domain="shelly", title="Volet salon", data={"gen": 2}, options={"ble_scanner_mode": "passive"}, state=loaded
    )
    d_ok = device(shelly_ok, "aa:00:00:00:00:01")
    shelly_named = MockConfigEntry(
        domain="shelly", title="Prise bureau", data={"gen": 3}, options={"ble_scanner_mode": "active"}, state=loaded
    )
    device(shelly_named, "aa:00:00:00:00:02")
    shelly_off = MockConfigEntry(domain="shelly", title="Lumière", data={"gen": 2}, state=loaded)
    device(shelly_off, "aa:00:00:00:00:03")
    shelly_gen1 = MockConfigEntry(domain="shelly", title="Vieux", data={"gen": 1}, state=loaded)
    device(shelly_gen1, "aa:00:00:00:00:04")
    shelly_down = MockConfigEntry(
        domain="shelly", title="Éteint", data={"gen": 2}, options={"ble_scanner_mode": "passive"}
    )
    device(shelly_down, "aa:00:00:00:00:05")
    shelly_fw = MockConfigEntry(
        domain="shelly",
        title="Ancien firmware",
        unique_id="fw1",
        data={"gen": 2},
        options={"ble_scanner_mode": "active"},
        state=loaded,
    )
    device(shelly_fw, "aa:00:00:00:00:06")
    ir.async_create_issue(
        hass,
        "shelly",
        "ble_scanner_firmware_unsupported_fw1",
        is_fixable=False,
        severity=ir.IssueSeverity.WARNING,
        translation_key="x",
    )
    shelly_lost = MockConfigEntry(
        domain="shelly", title="Perdu", data={"gen": 2}, options={"ble_scanner_mode": "passive"}, state=loaded
    )
    shelly_lost.add_to_hass(hass)  # no device, no scanner
    # the Bluetooth entries: a proxy with its device, a local adapter (its device by its entry), one without source
    MockConfigEntry(domain="bluetooth", data={"source": "AA:00:00:00:00:11", "source_device_id": d_ok.id}).add_to_hass(
        hass
    )
    adapter = MockConfigEntry(domain="bluetooth", unique_id="00:1A:7D:DA:71:13", data={})
    d_adapter = device(adapter, "00:1a:7d:da:71:13")
    MockConfigEntry(domain="bluetooth", data={}).add_to_hass(hass)
    MockConfigEntry(domain="bluetooth", unique_id="11:22", data={}).add_to_hass(hass)  # (no device)

    # no Bluetooth: only the Shellys, none running
    out = {s["name"]: s for s in scanners_info(hass)}
    assert out["Vieux"]["status"] == "no_ble"
    assert out["Lumière"]["status"] == "disabled"
    assert out["Volet salon"]["status"] == "not_running"

    hass.config.components.add("bluetooth")
    _fake_bluetooth(
        monkeypatch,
        [
            Scanner("AA:00:00:00:00:11", "Volet salon"),
            Scanner("AA:00:00:00:00:12", "Prise bureau", last=900),
            Scanner("00:1A:7D:DA:71:13", "hci0", mode=None, last=float("inf")),
        ],
    )
    out = {s["name"]: s for s in scanners_info(hass)}
    assert out["Volet salon"] | {} == {
        "source": "AA:00:00:00:00:11",
        "name": "Volet salon",
        "device_id": d_ok.id,
        "domain": "shelly",
        "mode": "passive",
        "status": "ok",
        "last": 1.0,
        "heard": 0,
        "entry_id": shelly_ok.entry_id,
    }
    # found by its name; silent for a quarter of an hour
    assert out["Prise bureau"]["status"] == "silent"
    assert out["Prise bureau"]["entry_id"] == shelly_named.entry_id
    assert out["hci0"] | {} == {
        "source": "00:1A:7D:DA:71:13",
        "name": "hci0",
        "device_id": d_adapter.id,
        "domain": None,
        "mode": None,
        "status": "silent",
        "last": None,
        "heard": 0,
        "entry_id": None,
    }
    assert out["Éteint"]["status"] == "offline"
    assert out["Ancien firmware"]["status"] == "firmware"
    assert out["Perdu"]["status"] == "not_running"
    assert out["Perdu"]["device_id"] is None
    for entry in (shelly_ok, shelly_named, shelly_off, shelly_gen1, shelly_fw, shelly_lost):
        entry.mock_state(hass, ConfigEntryState.NOT_LOADED)  # (not unloaded for real: no Shelly here)


async def test_things_are_found_and_heard(hass, monkeypatch):
    assert heard(hass, [{"id": "a", "address": "x"}]) == {}  # no Bluetooth
    hass.config.components.add("bluetooth")
    near = Scanner("S1", "near", stamps={"AA:BB": 100.0, "CC:DD": 100.0, "PHONE": 100.0})
    far = Scanner("S2", "far", stamps={"AA:BB": 50.0})
    nowhere = Scanner("S3", "nowhere")

    def found(scanner, rssi):
        return SimpleNamespace(scanner=scanner, advertisement=SimpleNamespace(rssi=rssi))

    _fake_bluetooth(
        monkeypatch,
        [near, far, nowhere],
        infos=[
            SimpleNamespace(address="PHONE", manufacturer_data=_beacon()),
            SimpleNamespace(address="OTHER", manufacturer_data=_beacon(minor=9)),
            SimpleNamespace(address="PHONE-OLD", manufacturer_data=_beacon()),  # (its address before: not heard now)
            SimpleNamespace(address="NONE", manufacturer_data=None),
        ],
        devices_by_address={
            "AA:BB": [found(near, -60), found(far, -90), found(nowhere, -70)],
            "CC:DD": [found(near, -55)],
            "PHONE": [found(near, -65)],
        },
    )
    # a phone of Private BLE Device, an iBeacon, a device with a Bluetooth address, an address given
    hass.states.async_set("device_tracker.phone", "home", {"current_address": "cc:dd"})
    hass.states.async_set("device_tracker.beacon", "home", {"uuid": BEACON_UUID.upper(), "major": 1, "minor": "2"})
    entry = MockConfigEntry(domain="xiaomi_ble")
    entry.add_to_hass(hass)
    dev = dr.async_get(hass).async_get_or_create(
        config_entry_id=entry.entry_id, connections={(dr.CONNECTION_BLUETOOTH, "aa:bb")}
    )
    tag = er.async_get(hass).async_get_or_create("sensor", "xiaomi_ble", "tag", device_id=dev.id).entity_id
    lonely = er.async_get(hass).async_get_or_create("sensor", "xiaomi_ble", "lonely").entity_id
    hass.states.async_set(tag, "80")

    assert resolve(hass, {"id": "a", "address": "aa:bb"}) == [("AA:BB", None)]
    assert resolve(hass, {"id": "p", "entity": "device_tracker.phone"}) == [("CC:DD", None)]
    assert resolve(hass, {"id": "b", "entity": "device_tracker.beacon"}) == [("PHONE", -59), ("PHONE-OLD", -59)]
    assert resolve(hass, {"id": "t", "entity": tag}) == [("AA:BB", None)]
    assert resolve(hass, {"id": "n", "entity": lonely}) == []
    assert resolve(hass, {"id": "u", "entity": "sensor.unknown"}) == []
    assert resolve(hass, {"id": "e"}) == []

    out = heard(
        hass,
        [{"id": "t", "entity": tag}, {"id": "b", "entity": "device_tracker.beacon"}, {"id": "e"}],
        now=110.0,
    )
    # the far scanner heard it a minute ago: not where it is now
    assert out["t"] == {
        "address": "AA:BB",
        "tx": None,
        "seen": [{"source": "S1", "rssi": -60, "age": 10.0}, {"source": "S3", "rssi": -70, "age": 0}],
    }
    assert out["b"] == {"address": "PHONE", "tx": -59, "seen": [{"source": "S1", "rssi": -65, "age": 10.0}]}
    assert out["e"] == {"address": None, "tx": None, "seen": []}
    assert heard(hass, [{"id": "p", "entity": "device_tracker.phone"}])["p"]["address"] == "CC:DD"


async def _setup(hass, tmp_path, monkeypatch):
    bundle = tmp_path / "house-view-card.js"
    bundle.write_text("card")
    monkeypatch.setattr(house_view, "FRONTEND_FILE", bundle)
    monkeypatch.setattr(house_view, "PREVIEW_FILE", tmp_path / "absent.jpg")
    assert await async_setup_component(hass, "http", {})
    assert await async_setup_component(hass, "websocket_api", {})
    entry = MockConfigEntry(domain=DOMAIN, data={})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()


async def test_the_card_asks(hass, hass_ws_client, tmp_path, monkeypatch):
    await _setup(hass, tmp_path, monkeypatch)
    shelly = MockConfigEntry(domain="shelly", title="Volet", data={"gen": 2}, options={"other": 1})
    shelly.add_to_hass(hass)
    other = MockConfigEntry(domain="hue")
    other.add_to_hass(hass)
    ws = await hass_ws_client(hass)

    await ws.send_json_auto_id({"type": f"{DOMAIN}/ble/scanners"})
    reply = await ws.receive_json()
    assert reply["result"]["bluetooth"] is False
    assert reply["result"]["scanners"][0]["status"] == "offline"

    await ws.send_json_auto_id({"type": f"{DOMAIN}/ble/enable_shelly", "entry_id": shelly.entry_id})
    assert (await ws.receive_json())["result"] == {"mode": "passive"}
    assert shelly.options == {"other": 1, "ble_scanner_mode": "passive"}
    await ws.send_json_auto_id({"type": f"{DOMAIN}/ble/enable_shelly", "entry_id": other.entry_id, "mode": "active"})
    assert (await ws.receive_json())["error"]["code"] == "not_found"

    hass.config.components.add("bluetooth")
    near = Scanner("S1", "near", stamps={"AA:BB": 0.0})
    _fake_bluetooth(
        monkeypatch,
        [near],
        devices_by_address={"AA:BB": [SimpleNamespace(scanner=near, advertisement=SimpleNamespace(rssi=-61))]},
    )
    monkeypatch.setattr(ble_locate.time, "monotonic", lambda: 3.0)
    await ws.send_json_auto_id(
        {"type": f"{DOMAIN}/ble/subscribe", "targets": [{"id": "keys", "address": "aa:bb", "name": "x"}]}
    )
    assert (await ws.receive_json())["success"]
    first = await ws.receive_json()
    assert first["event"] == {
        "heard": {"keys": {"address": "AA:BB", "tx": None, "seen": [{"source": "S1", "rssi": -61, "age": 3.0}]}}
    }
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=3))
    await hass.async_block_till_done()
    assert (await ws.receive_json())["event"]["heard"]["keys"]["seen"][0]["rssi"] == -61
