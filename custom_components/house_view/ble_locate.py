"""Bluetooth: the scanners of the home (Shelly, ESPHome proxies, adapters), and what each of them hears of a few things.

The card places the scanners on the plan (where their device is placed) and works out where a phone or a key tag is
from how loud each scanner hears it. Here:

- `house_view/ble/scanners`: every scanner Home Assistant has, with its device, and every Shelly with its Bluetooth
  state — a Shelly does not scan until "Bluetooth scanner mode" is set in its options (disabled by default), a Shelly
  of the first generation cannot, and one may be set but not running (its firmware) or silent;
- `house_view/ble/enable_shelly`: that option set (passive is enough to locate), for an administrator;
- `house_view/ble/subscribe`: every two seconds, what each scanner hears of the things asked: a phone known to
  Private BLE Device (its address changes, the tracker tells the current one), the iBeacon of the Companion app (found
  by its UUID, major and minor), a device with a Bluetooth address in the registry, or an address given.
"""

from __future__ import annotations

import time
import uuid as uuidlib
from datetime import timedelta
from typing import Any

import voluptuous as vol
from homeassistant.components.websocket_api import ActiveConnection, async_register_command, event_message
from homeassistant.components.websocket_api.decorators import require_admin, websocket_command
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.event import async_track_time_interval

SHELLY = "shelly"
SHELLY_MODE = "ble_scanner_mode"
SHELLY_MODES = ("passive", "active")
SHELLY_FIRMWARE_ISSUE = "ble_scanner_firmware_unsupported_{unique}"
# a scanner that heard nothing for so long is silent (its radio off, the device far from everything)
SILENT_SECONDS = 300
# what a scanner heard longer ago is not where the thing is now
FRESH_SECONDS = 30
PUSH = timedelta(seconds=2)
APPLE = 0x004C


def _bt() -> Any:
    """The Bluetooth integration (imported only when it is loaded; replaced in the tests)."""
    from homeassistant.components import bluetooth  # noqa: PLC0415

    return bluetooth


def _has_bluetooth(hass: HomeAssistant) -> bool:
    return "bluetooth" in hass.config.components


def _scanner_devices(hass: HomeAssistant) -> dict[str, str]:
    """{source (upper case): device id} from the entries of the Bluetooth integration (one per adapter or proxy)."""
    reg = dr.async_get(hass)
    out: dict[str, str] = {}
    for entry in hass.config_entries.async_entries("bluetooth"):
        source = str(entry.data.get("source") or entry.unique_id or "").upper()
        if not source:
            continue
        device = entry.data.get("source_device_id")
        if not device:
            devices = dr.async_entries_for_config_entry(reg, entry.entry_id)
            device = devices[0].id if devices else None
        if device:
            out[source] = device
    return out


def _mode(scanner: Any) -> str | None:
    mode = getattr(scanner, "current_mode", None)
    return getattr(mode, "value", None) if mode is not None else None


def scanners_info(hass: HomeAssistant) -> list[dict[str, Any]]:
    """Every scanner and every Shelly: {source, name, device_id, domain, mode, status, last, heard, entry_id}."""
    out: list[dict[str, Any]] = []
    if _has_bluetooth(hass):
        devices = _scanner_devices(hass)
        for s in _bt().async_current_scanners(hass):
            last = s.time_since_last_detection()
            out.append(
                {
                    "source": s.source,
                    "name": s.name,
                    "device_id": devices.get(str(s.source).upper()),
                    "domain": None,
                    "mode": _mode(s),
                    "status": "silent" if last > SILENT_SECONDS else "ok",
                    "last": round(last, 1) if last < 10**9 else None,
                    "heard": len(s.discovered_addresses),
                    "entry_id": None,
                }
            )
    by_device = {s["device_id"]: s for s in out if s["device_id"]}
    by_name = {s["name"]: s for s in out}
    reg = dr.async_get(hass)
    issues = ir.async_get(hass)
    for entry in hass.config_entries.async_entries(SHELLY):
        devices = dr.async_entries_for_config_entry(reg, entry.entry_id)
        device = devices[0].id if devices else None
        scanner = by_device.get(device) or by_name.get(entry.title)
        mode = entry.options.get(SHELLY_MODE, "disabled")
        if int(entry.data.get("gen", 1) or 1) < 2:
            status = "no_ble"
        elif entry.state is not ConfigEntryState.LOADED:
            status = "offline"
        elif mode not in SHELLY_MODES:
            status = "disabled"
        elif issues.async_get_issue(SHELLY, SHELLY_FIRMWARE_ISSUE.format(unique=entry.unique_id)):
            status = "firmware"
        elif scanner is None:
            status = "not_running"
        else:
            status = scanner["status"]
        if scanner is not None:
            scanner.update(
                domain=SHELLY, entry_id=entry.entry_id, status=status, device_id=scanner["device_id"] or device
            )
        else:
            out.append(
                {
                    "source": None,
                    "name": entry.title,
                    "device_id": device,
                    "domain": SHELLY,
                    "mode": mode,
                    "status": status,
                    "last": None,
                    "heard": 0,
                    "entry_id": entry.entry_id,
                }
            )
    return out


def ibeacon_of(manufacturer: dict[int, bytes]) -> tuple[str, int, int, int] | None:
    """(uuid, major, minor, power at 1 m) of an iBeacon advertisement, or None."""
    data = manufacturer.get(APPLE)
    if not data or len(data) < 23 or data[0] != 0x02 or data[1] != 0x15:
        return None
    power = data[22] - 256 if data[22] > 127 else data[22]
    return (
        str(uuidlib.UUID(bytes=bytes(data[2:18]))),
        int.from_bytes(data[18:20], "big"),
        int.from_bytes(data[20:22], "big"),
        power,
    )


def _ibeacon_addresses(hass: HomeAssistant, uuid: str, major: Any, minor: Any) -> list[tuple[str, int | None]]:
    """The addresses an iBeacon is heard from right now (a phone changes its address): [(address, power at 1 m)]."""
    out = []
    for info in _bt().async_discovered_service_info(hass, False):
        beacon = ibeacon_of(info.manufacturer_data or {})
        if beacon and beacon[0] == str(uuid).lower() and str(beacon[1]) == str(major) and str(beacon[2]) == str(minor):
            out.append((info.address, beacon[3]))
    return out


def resolve(hass: HomeAssistant, target: dict[str, Any]) -> list[tuple[str, int | None]]:
    """The addresses a thing is heard from: [(address, power at 1 m when it tells it)]."""
    if address := target.get("address"):
        return [(str(address).upper(), None)]
    entity = target.get("entity")
    if not entity:
        return []
    state = hass.states.get(entity)
    if state is not None:
        attrs = state.attributes
        if attrs.get("current_address"):
            return [(str(attrs["current_address"]).upper(), None)]
        if attrs.get("uuid") and "major" in attrs and "minor" in attrs:
            return _ibeacon_addresses(hass, attrs["uuid"], attrs["major"], attrs["minor"])
    reg = er.async_get(hass).async_get(entity)
    device = dr.async_get(hass).async_get(reg.device_id) if reg and reg.device_id else None
    if device is None:
        return []
    return [(mac.upper(), None) for kind, mac in device.connections if kind == dr.CONNECTION_BLUETOOTH]


def heard(hass: HomeAssistant, targets: list[dict[str, Any]], now: float | None = None) -> dict[str, Any]:
    """What each scanner hears of each thing: {id: {address, tx, seen: [{source, rssi, age}]}} (fresh ones only)."""
    now = time.monotonic() if now is None else now
    out: dict[str, Any] = {}
    if not _has_bluetooth(hass):
        return out
    for target in targets:
        best: dict[str, Any] = {"address": None, "tx": None, "seen": []}
        for address, power in resolve(hass, target):
            seen = []
            for found in _bt().async_scanner_devices_by_address(hass, address, False):
                stamp = found.scanner.discovered_device_timestamps.get(address)
                age = now - stamp if stamp is not None else None
                if age is not None and age > FRESH_SECONDS:
                    continue
                seen.append(
                    {"source": found.scanner.source, "rssi": found.advertisement.rssi, "age": round(age or 0, 1)}
                )
            if best["address"] is None or len(seen) > len(best["seen"]):
                best = {"address": address, "tx": power, "seen": seen}
        out[str(target.get("id"))] = best
    return out


@websocket_command({vol.Required("type"): "house_view/ble/scanners"})
@callback
def ws_ble_scanners(hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]) -> None:
    """The scanners and the Shellys, and whether Bluetooth is there at all."""
    connection.send_result(msg["id"], {"bluetooth": _has_bluetooth(hass), "scanners": scanners_info(hass)})


@websocket_command(
    {
        vol.Required("type"): "house_view/ble/enable_shelly",
        vol.Required("entry_id"): str,
        vol.Optional("mode", default="passive"): vol.In(SHELLY_MODES),
    }
)
@require_admin
@callback
def ws_ble_enable_shelly(hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]) -> None:
    """Set the Bluetooth scanner of a Shelly: the integration of Shelly starts it again by itself."""
    entry = hass.config_entries.async_get_entry(msg["entry_id"])
    if entry is None or entry.domain != SHELLY:
        connection.send_error(msg["id"], "not_found", "No such Shelly")
        return
    hass.config_entries.async_update_entry(entry, options={**entry.options, SHELLY_MODE: msg["mode"]})
    connection.send_result(msg["id"], {"mode": msg["mode"]})


TARGET = vol.Schema(
    {vol.Required("id"): str, vol.Optional("entity"): str, vol.Optional("address"): str}, extra=vol.REMOVE_EXTRA
)


@websocket_command({vol.Required("type"): "house_view/ble/subscribe", vol.Required("targets"): [TARGET]})
@callback
def ws_ble_subscribe(hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]) -> None:
    """What the scanners hear of the things asked, at once and then every two seconds, until unsubscribed."""
    targets = msg["targets"]

    @callback
    def _push(_now: Any = None) -> None:
        connection.send_message(event_message(msg["id"], {"heard": heard(hass, targets)}))

    connection.subscriptions[msg["id"]] = async_track_time_interval(hass, _push, PUSH)
    connection.send_result(msg["id"])
    _push()


def async_setup_ble(hass: HomeAssistant) -> None:
    """The commands, once per run."""
    async_register_command(hass, ws_ble_scanners)
    async_register_command(hass, ws_ble_enable_shelly)
    async_register_command(hass, ws_ble_subscribe)
