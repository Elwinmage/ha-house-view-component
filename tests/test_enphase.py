"""Panel layout read from Enlighten: the client, the HTTP view of the card and the options step."""

import aiohttp
import pytest
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry
from pytest_homeassistant_custom_component.test_util.aiohttp import AiohttpClientMockResponse

from custom_components.house_view import enphase
from custom_components.house_view.const import (
    CONF_ENPHASE_EMAIL,
    CONF_ENPHASE_PASSWORD,
    CONF_ENPHASE_SYSTEM,
    CONF_LOCK,
    CONF_REPO,
    CONF_TOKEN,
    DOMAIN,
)
from custom_components.house_view.enphase import ENLIGHTEN, LAYOUT_URLS, LOGIN_URL, parse_layout, systems_of

OWNER = LAYOUT_URLS[0].format(base=ENLIGHTEN, system="123456")
INSTALLER = LAYOUT_URLS[1].format(base=ENLIGHTEN, system="123456")
ACCOUNT = {CONF_ENPHASE_EMAIL: "me@example.org", CONF_ENPHASE_PASSWORD: "s3cret"}
LAYOUT = {
    "arrays": [
        {
            "label": "South",
            "azimuth": 180,
            "tilt": 30,
            "modules": [
                {"serial_num": "A1", "inverter_serial_num": "INV1", "x": -50, "y": -100, "rotation": 0},
                {"serial": "A2", "x": 50, "y": -100, "rotation": 90},
                {"inverter": {"serial_num": "INV3"}, "serial_num": "A3", "x": -50, "y": 100},
                {"x": 50, "y": 100},
            ],
        }
    ]
}


@pytest.fixture
async def session(hass, aioclient_mock):
    """A session answering the mocked addresses, closed with the test."""
    web = aioclient_mock.create_session(hass.loop)
    yield web
    await web.close()


def _login_ok(aioclient_mock, **body):
    aioclient_mock.post(LOGIN_URL, json={"session_id": "s1", "system_id": 123456, **body})
    aioclient_mock.get(ENLIGHTEN, text="<a href='/systems/123456'>home</a>")


def test_parse_layout_reads_the_modules_and_their_serials():
    arrays = parse_layout(LAYOUT)
    assert len(arrays) == 1
    assert arrays[0]["label"] == "South"
    assert arrays[0]["azimuth"] == 180
    # the microinverter first: that is what Home Assistant names its per-panel entities after
    assert [m["serial"] for m in arrays[0]["modules"]] == ["INV1", "A2", "INV3", ""]
    # the serial of the module follows, for a setup that names its entities after the panel instead
    assert [m["module_serial"] for m in arrays[0]["modules"]] == ["A1", "", "A3", ""]
    # a module turned by 90° lies down: its drawing is as wide as a standing one is tall
    assert arrays[0]["modules"][1]["w"] == enphase.MODULE_H
    assert arrays[0]["modules"][0]["w"] == enphase.MODULE_W


@pytest.mark.parametrize(
    "raw",
    [
        None,
        [],
        {"arrays": "nope"},
        {"arrays": [None]},
        {"arrays": [{"modules": [None, {"x": "x", "y": 1}, {"y": 1}]}]},  # nothing usable: the array is dropped
    ],
)
def test_parse_layout_ignores_what_it_cannot_read(raw):
    assert parse_layout(raw) == []


def test_systems_of_takes_the_login_then_the_landing_page():
    assert systems_of({"system_id": 7777}, "/systems/7777 /web/8888") == ["7777", "8888"]
    assert systems_of({}, "") == []
    assert len(systems_of({}, " ".join(f"/systems/{1000 + i}" for i in range(20)))) == enphase.MAX_SYSTEMS


async def test_fetch_layout_reads_the_owner_address(aioclient_mock, session):
    _login_ok(aioclient_mock, manager_token="tok")
    aioclient_mock.get(OWNER, json=LAYOUT)
    out = await enphase.fetch_layout(session, "me@example.org", "s3cret")
    assert out["system_id"] == "123456"
    assert len(out["arrays"][0]["modules"]) == 4
    layout_call = next(c for c in aioclient_mock.mock_calls if str(c[1]).endswith("array_layout_x.json"))
    assert layout_call[3]["e-auth-token"] == "tok"


async def test_fetch_layout_falls_back_to_the_installer_address(aioclient_mock, session):
    _login_ok(aioclient_mock)
    aioclient_mock.get(OWNER, status=404)
    aioclient_mock.get(INSTALLER, json=LAYOUT)
    out = await enphase.fetch_layout(session, "me@example.org", "s3cret", "123456")
    assert out["arrays"][0]["label"] == "South"


async def test_fetch_layout_without_any_layout(aioclient_mock, session):
    _login_ok(aioclient_mock)
    aioclient_mock.get(OWNER, text="<html>not json</html>")
    aioclient_mock.get(INSTALLER, exc=aiohttp.ClientError())
    with pytest.raises(enphase.EnphaseError, match="No panel layout"):
        await enphase.fetch_layout(session, "me@example.org", "s3cret")


async def test_fetch_layout_goes_on_without_the_landing_page(aioclient_mock, session):
    aioclient_mock.post(LOGIN_URL, json={"session_id": "s1", "system_id": 123456})
    aioclient_mock.get(ENLIGHTEN, exc=aiohttp.ClientError())
    aioclient_mock.get(OWNER, json=LAYOUT)
    assert (await enphase.fetch_layout(session, "me@example.org", "s3cret"))["system_id"] == "123456"


@pytest.mark.parametrize(
    ("kwargs", "error", "match"),
    [
        ({"status": 401, "json": {}}, enphase.EnphaseAuthError, "refused"),
        ({"status": 500, "json": {}}, enphase.EnphaseError, "HTTP 500"),
        ({"json": {}}, enphase.EnphaseAuthError, "no session"),
        ({"text": "<html>"}, enphase.EnphaseError, "did not answer the login with JSON"),
        ({"json": [1, 2]}, enphase.EnphaseError, "did not answer the login with JSON"),  # JSON, but no object
        ({"exc": aiohttp.ClientError()}, enphase.EnphaseError, "cannot be reached"),
    ],
)
async def test_login_failures(aioclient_mock, session, kwargs, error, match):
    aioclient_mock.post(LOGIN_URL, **kwargs)
    with pytest.raises(error, match=match):
        await enphase.fetch_layout(session, "me@example.org", "s3cret")


async def test_login_tells_what_the_gateway_answered(aioclient_mock, session):
    """An HTML error page (the 502 of a gateway) is reported as it came, tags out and cut short."""
    page = "<html><head><title>502 Bad Gateway</title></head><body><p>" + "x" * 400 + "</p></body></html>"
    aioclient_mock.post(LOGIN_URL, status=502, text=page, headers={"Content-Type": "text/html; charset=utf-8"})
    with pytest.raises(enphase.EnphaseError) as err:
        await enphase.fetch_layout(session, "me@example.org", "s3cret")
    said = str(err.value)
    assert "HTTP 502 text/html" in said
    assert "502 Bad Gateway" in said
    assert said.endswith("…")  # the page is cut, so a wall of HTML never reaches the card
    assert "<html>" not in said


async def test_login_asks_the_way_a_browser_does(aioclient_mock, session):
    """The gateway in front of Enlighten turns away what does not look like a browser."""
    _login_ok(aioclient_mock)
    aioclient_mock.get(OWNER, json=LAYOUT)
    await enphase.fetch_layout(session, "me@example.org", "s3cret")
    for call in aioclient_mock.mock_calls:
        assert "Mozilla" in call[3]["User-Agent"]


async def test_login_tries_the_documented_form_when_the_first_one_is_turned_away(aioclient_mock, session):
    """Nothing readable came back from the plain form: it goes out again as multipart, the way Enphase writes it."""

    async def answer(method, url, data):
        if isinstance(data, aiohttp.FormData):
            return AiohttpClientMockResponse(method, url, json={"session_id": "s1", "system_id": 123456})
        return AiohttpClientMockResponse(method, url, status=502, text="<html>502</html>")

    aioclient_mock.post(LOGIN_URL, side_effect=answer)
    aioclient_mock.get(ENLIGHTEN, text="")
    aioclient_mock.get(OWNER, json=LAYOUT)
    assert (await enphase.fetch_layout(session, "me@example.org", "s3cret"))["system_id"] == "123456"


async def _client(hass, hass_client, options):
    assert await async_setup_component(hass, "http", {})
    entry = MockConfigEntry(domain=DOMAIN, data={}, options=options)
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return await hass_client()


async def test_view_returns_the_layout(hass, hass_client, hass_admin_user, aioclient_mock):
    _login_ok(aioclient_mock)
    aioclient_mock.get(OWNER, json=LAYOUT)
    client = await _client(hass, hass_client, ACCOUNT)
    res = await client.post("/api/house_view/enphase")
    assert res.status == 200
    assert (await res.json())["arrays"][0]["tilt"] == 30


async def test_view_without_an_account(hass, hass_client, hass_admin_user):
    client = await _client(hass, hass_client, {})
    res = await client.post("/api/house_view/enphase")
    assert res.status == 400
    assert "Enlighten account" in (await res.json())["message"]


async def test_view_says_what_enlighten_answered(hass, hass_client, hass_admin_user, aioclient_mock):
    aioclient_mock.post(LOGIN_URL, status=401, json={})
    client = await _client(hass, hass_client, ACCOUNT)
    assert (await client.post("/api/house_view/enphase")).status == 401


async def test_view_says_when_there_is_no_layout(hass, hass_client, hass_admin_user, aioclient_mock):
    _login_ok(aioclient_mock)
    aioclient_mock.get(OWNER, status=404)
    aioclient_mock.get(INSTALLER, status=404)
    client = await _client(hass, hass_client, ACCOUNT)
    assert (await client.post("/api/house_view/enphase")).status == 502


async def test_view_needs_a_home_and_an_admin(hass, hass_client, hass_read_only_access_token):
    assert await async_setup_component(hass, "http", {})
    entry = MockConfigEntry(domain=DOMAIN, data={})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    client = await hass_client(hass_read_only_access_token)
    assert (await client.post("/api/house_view/enphase")).status == 401
    assert (await client.post("/api/house_view/enphase?home=nope")).status == 404


async def test_options_step_keeps_the_account(hass, aioclient_mock):
    """The account is tried once: Enlighten refusing it is an error, a layout not drawn yet is not."""
    _login_ok(aioclient_mock)
    aioclient_mock.get(OWNER, status=404)
    aioclient_mock.get(INSTALLER, status=404)
    entry = MockConfigEntry(domain=DOMAIN, data={}, options={CONF_LOCK: "hash"})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    form = await hass.config_entries.options.async_configure(flow["flow_id"], {"next_step_id": "enphase"})
    assert form["step_id"] == "enphase"
    done = await hass.config_entries.options.async_configure(
        flow["flow_id"],
        {CONF_ENPHASE_EMAIL: " me@example.org ", CONF_ENPHASE_PASSWORD: "s3cret", CONF_ENPHASE_SYSTEM: " 123456 "},
    )
    assert done["data"][CONF_ENPHASE_EMAIL] == "me@example.org"
    assert done["data"][CONF_ENPHASE_SYSTEM] == "123456"
    assert done["data"][CONF_LOCK] == "hash"  # the other settings are kept


async def test_options_step_refuses_a_rejected_account(hass, aioclient_mock):
    aioclient_mock.post(LOGIN_URL, status=401, json={})
    entry = MockConfigEntry(domain=DOMAIN, data={}, options=dict(ACCOUNT))
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    await hass.config_entries.options.async_configure(flow["flow_id"], {"next_step_id": "enphase"})
    # the password is left empty: the stored one is used
    form = await hass.config_entries.options.async_configure(flow["flow_id"], {CONF_ENPHASE_EMAIL: "me@example.org"})
    assert form["errors"] == {"base": "enphase_auth"}


async def test_options_step_asks_for_a_password_and_forgets_the_account(hass):
    """Without a stored password, one has to be given; an empty e-mail forgets the account altogether."""
    entry = MockConfigEntry(domain=DOMAIN, data={}, options={CONF_ENPHASE_EMAIL: "me@example.org"})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    await hass.config_entries.options.async_configure(flow["flow_id"], {"next_step_id": "enphase"})
    form = await hass.config_entries.options.async_configure(flow["flow_id"], {CONF_ENPHASE_EMAIL: "other@example.org"})
    assert form["errors"] == {CONF_ENPHASE_PASSWORD: "password_required"}
    done = await hass.config_entries.options.async_configure(flow["flow_id"], {CONF_ENPHASE_EMAIL: ""})
    assert CONF_ENPHASE_EMAIL not in done["data"]


async def test_github_step_keeps_the_enlighten_account(hass):
    """Clearing the GitHub repository keeps the other settings, the Enlighten account included."""
    entry = MockConfigEntry(domain=DOMAIN, data={}, options={**ACCOUNT, CONF_REPO: "me/house", CONF_TOKEN: "t0k"})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    await hass.config_entries.options.async_configure(flow["flow_id"], {"next_step_id": "github"})
    done = await hass.config_entries.options.async_configure(flow["flow_id"], {CONF_REPO: ""})
    assert done["data"][CONF_ENPHASE_EMAIL] == "me@example.org"
    assert CONF_REPO not in done["data"]
