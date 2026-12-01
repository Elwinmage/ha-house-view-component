"""Panel layout of an Enphase system, read from Enlighten.

The local API of the IQ Gateway (Envoy) lists the microinverters and what each one produces, but it holds no
geometry at all: the layout of the panels is drawn in Array Builder or in the Installer Toolkit and lives in the
Enlighten cloud. This reads it with the owner account of the user — a login, then the array layout of the system —
so that the card can fill a field of panels with the right number of rows and columns and the serial number of
every panel.

What comes back is a drawing, not a place on the roof: the modules of an array carry an offset from its centre in
units where a module is 100 x 200 (turned when it lies down), with the azimuth and the slope of the array. Where
the field sits on the house stays what the user placed on the roof in the card.

These addresses are the ones the Enlighten web pages use, not a documented interface: they can change without
notice, and a failure here only means the layout has to be laid out by hand. Nothing runs on its own — the card
asks for it when the user imports the layout in the editor.
"""

from __future__ import annotations

import json
import logging
import re
from typing import Any

import aiohttp

_LOGGER = logging.getLogger(__name__)

ENLIGHTEN = "https://enlighten.enphaseenergy.com"
LOGIN_URL = f"{ENLIGHTEN}/login/login.json"
#: layout of a system: the first address is what an owner account reads, the second what an installer account reads
LAYOUT_URLS = ("{base}/pv/systems/{system}/array_layout_x.json", "{base}/systems/{system}/site_array_layout_x")
TIMEOUT = aiohttp.ClientTimeout(total=45)
#: Enlighten sits behind a gateway that turns away a request which does not look like it comes from a browser: it
#: then answers an HTML error page (HTTP 403, or the 502 of a gateway that gave up) instead of JSON. Every request
#: here carries the headers of a browser, which is also what the Enlighten web pages send.
BROWSER_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json, text/javascript, text/html;q=0.9, */*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Origin": ENLIGHTEN,
    "Referer": f"{ENLIGHTEN}/",
}
SNIPPET = 200  # how much of an answer that is not JSON is told to the user
SYSTEM_RE = re.compile(r"/(?:systems|web)/(\d{4,})")
MAX_SYSTEMS = 10  # an installer account can see many: only the first ones are tried
#: a module of the drawing, in its own units
MODULE_W = 100
MODULE_H = 200


class EnphaseError(Exception):
    """Enlighten could not be read; the message is shown to the user."""


class EnphaseAuthError(EnphaseError):
    """Enlighten refused the e-mail or the password (or the account needs two-factor authentication)."""


def _snippet(text: str) -> str:
    """The first words of an answer, tags and blank lines out, so that the user sees what really came back."""
    flat = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", text or "")).strip()
    return flat[:SNIPPET] + ("…" if len(flat) > SNIPPET else "")


def _as_dict(text: str) -> dict[str, Any] | None:
    """The answer read as a JSON object; None when it is not one (the HTML error page of a gateway, say)."""
    try:
        out = json.loads(text)
    except ValueError:
        return None
    return out if isinstance(out, dict) else None


def _num(value: Any) -> float | None:
    try:
        out = float(value)
    except (TypeError, ValueError):
        return None
    return out


def parse_layout(raw: Any) -> list[dict[str, Any]]:
    """The arrays of an Enlighten layout, as the card reads them. [] when the document holds none."""
    if not isinstance(raw, dict) or not isinstance(raw.get("arrays"), list):
        return []
    arrays: list[dict[str, Any]] = []
    for arr in raw["arrays"]:
        if not isinstance(arr, dict):
            continue
        modules = []
        for mod in arr.get("modules") or []:
            if not isinstance(mod, dict):
                continue
            x, y = _num(mod.get("x")), _num(mod.get("y"))
            if x is None or y is None:
                continue
            rotation = int(_num(mod.get("rotation")) or 0) % 360
            lying = rotation in (90, 270)
            inverter = mod.get("inverter_serial_num") or mod.get("inverter_serial") or ""
            if not inverter and isinstance(mod.get("inverter"), dict):
                inverter = mod["inverter"].get("serial_num") or mod["inverter"].get("serial") or ""
            module = mod.get("serial_num") or mod.get("serial") or ""
            # Home Assistant names what it knows of a panel after its microinverter, so that serial comes first;
            # the serial of the module follows, for a setup that names its entities after the panel instead.
            serial = inverter or module
            modules.append(
                {
                    "serial": str(serial),
                    "module_serial": str(module) if module and module != serial else "",
                    "x": x,
                    "y": y,
                    "w": MODULE_H if lying else MODULE_W,
                    "h": MODULE_W if lying else MODULE_H,
                }
            )
        if modules:
            arrays.append(
                {
                    "label": str(arr.get("label") or ""),
                    "azimuth": _num(arr.get("azimuth")),
                    "tilt": _num(arr.get("tilt")),
                    "modules": modules,
                }
            )
    return arrays


def systems_of(login: dict[str, Any], landing: str) -> list[str]:
    """Systems to look at: the one of the login, then those named in the page the login lands on."""
    found = [str(login["system_id"])] if login.get("system_id") else []
    found += SYSTEM_RE.findall(landing or "")
    return list(dict.fromkeys(found))[:MAX_SYSTEMS]


async def _post_login(
    session: aiohttp.ClientSession, email: str, password: str, multipart: bool
) -> tuple[int, str, str]:
    """One login attempt: (status, content type, body). `multipart` sends the form the way Enphase documents it."""
    if multipart:
        form = aiohttp.FormData()
        form.add_field("user[email]", email)
        form.add_field("user[password]", password)
        data: Any = form
    else:
        data = {"user[email]": email, "user[password]": password}
    try:
        async with session.post(LOGIN_URL, data=data, headers=BROWSER_HEADERS, timeout=TIMEOUT) as resp:
            return resp.status, resp.headers.get("Content-Type", ""), await resp.text()
    except (aiohttp.ClientError, TimeoutError) as err:
        raise EnphaseError(f"Enlighten cannot be reached: {err}") from err


async def _login(session: aiohttp.ClientSession, email: str, password: str) -> dict[str, Any]:
    """
    Open a session on Enlighten; raises EnphaseAuthError when it refuses the account, EnphaseError when its answer
    cannot be read. The form goes out as a browser sends it, then, if nothing readable came back, as Enphase
    documents it (multipart): the gateway in front of Enlighten takes one or the other depending on the day.
    """
    seen = []
    for multipart in (False, True):
        status, ctype, text = await _post_login(session, email, password, multipart)
        body = _as_dict(text)
        if body is None:
            seen.append(f"HTTP {status} {ctype.split(';')[0] or 'no content type'}: {_snippet(text)}")
            continue
        if status in (401, 403) or (status == 200 and not (body.get("session_id") or body.get("system_id"))):
            raise EnphaseAuthError(
                "Enlighten refused the account, or gave no session: check the e-mail and the password, and that "
                f"the account does not ask for a second factor. It answered: {_snippet(text)}"
            )
        if status != 200:
            raise EnphaseError(f"Enlighten login returned HTTP {status}: {_snippet(text)}")
        return body
    raise EnphaseError(
        "Enlighten did not answer the login with JSON. Its login sits behind a gateway that turns away what it "
        "does not like and that breaks down on its own, so this often clears up by itself: try again in a few "
        "minutes, and check on https://enlighten.enphaseenergy.com that the account still opens in a browser. "
        + " / ".join(seen)
    )


async def _get_json(session: aiohttp.ClientSession, url: str, headers: dict[str, str]) -> Any:
    try:
        async with session.get(url, headers={**BROWSER_HEADERS, **headers}, timeout=TIMEOUT) as resp:
            if resp.status != 200:
                _LOGGER.debug("Enlighten layout %s: HTTP %s", url, resp.status)
                return None
            return await resp.json(content_type=None)
    except (aiohttp.ClientError, TimeoutError, ValueError) as err:
        _LOGGER.debug("Enlighten layout %s: %s", url, err)
        return None


async def fetch_layout(
    session: aiohttp.ClientSession,
    email: str,
    password: str,
    system_id: str | None = None,
) -> dict[str, Any]:
    """
    The layout of the panels of the Enphase system of this account: { system_id, arrays: [...] }.

    `system_id` names a system when the account holds several. Raises EnphaseAuthError when Enlighten refuses the
    account, and EnphaseError when no system of the account carries a layout.
    """
    login = await _login(session, email, password)
    headers = {"Accept": "application/json, text/plain, */*", "X-Requested-With": "XMLHttpRequest"}
    if login.get("manager_token"):
        headers["e-auth-token"] = str(login["manager_token"])
    landing = ""
    try:
        async with session.get(ENLIGHTEN, headers=BROWSER_HEADERS, timeout=TIMEOUT) as resp:
            landing = f"{resp.url} {await resp.text()}"
    except (aiohttp.ClientError, TimeoutError) as err:
        _LOGGER.debug("Enlighten landing page: %s", err)
    candidates = [str(system_id)] if system_id else []
    candidates += systems_of(login, landing)
    for system in dict.fromkeys(candidates):
        for pattern in LAYOUT_URLS:
            arrays = parse_layout(await _get_json(session, pattern.format(base=ENLIGHTEN, system=system), headers))
            if arrays:
                return {"system_id": system, "arrays": arrays}
    raise EnphaseError("No panel layout in Enlighten for this account (is the array built?)")
