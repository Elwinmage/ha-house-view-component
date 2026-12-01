"""Config flow: one entry per home, with its name and its location (the Home Assistant one by default).

Options, behind a menu: the private GitHub repository used by the manual backup / restore of the setup panel, the
password asked by the card before its editors open, and the Enlighten account the panel layout is read from.
"""

from __future__ import annotations

import logging
from typing import Any
from uuid import uuid4

import voluptuous as vol
from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.const import CONF_NAME
from homeassistant.core import callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.selector import LocationSelector, TextSelector, TextSelectorConfig, TextSelectorType

from .const import (
    CONF_BRANCH,
    CONF_DEMO,
    CONF_ENPHASE_EMAIL,
    CONF_ENPHASE_PASSWORD,
    CONF_ENPHASE_SYSTEM,
    CONF_HIDE_DEMO,
    CONF_LOCATION,
    CONF_LOCK,
    CONF_PASSWORD,
    CONF_PATH,
    CONF_REMOVE,
    CONF_REPO,
    CONF_STORAGE,
    CONF_TOKEN,
    DEMO_LOCATION,
    DEMO_TITLE,
    DOMAIN,
    HIDE_DEMO_DEFAULT,
)
from .enphase import EnphaseAuthError, EnphaseError, fetch_layout
from .github import GitHubBackup, GitHubError
from .lock import MIN_LENGTH, hash_password

_LOGGER = logging.getLogger(__name__)
ENPHASE_KEYS = (CONF_ENPHASE_EMAIL, CONF_ENPHASE_PASSWORD, CONF_ENPHASE_SYSTEM)


class HouseViewConfigFlow(ConfigFlow, domain=DOMAIN):
    """One step: the name of the home and where it is."""

    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        home = {"latitude": self.hass.config.latitude, "longitude": self.hass.config.longitude}
        if user_input is not None:
            user_input = {CONF_LOCATION: home, **user_input}
            name = (user_input.get(CONF_NAME) or "").strip()
            if not name:
                errors[CONF_NAME] = "name_required"
            elif any(e.title == name for e in self._async_current_entries()):
                errors[CONF_NAME] = "name_taken"
            else:
                # the form always carries a location (the Home Assistant one by default)
                loc = user_input[CONF_LOCATION]
                data = {
                    CONF_STORAGE: f"{DOMAIN}.{uuid4().hex}",
                    CONF_LOCATION: {"latitude": loc["latitude"], "longitude": loc["longitude"]},
                }
                return self.async_create_entry(title=name, data=data)
        first = not self._async_current_entries()
        schema = vol.Schema(
            {
                vol.Required(CONF_NAME, default=(user_input or {}).get(CONF_NAME, "House View" if first else "")): str,
                vol.Optional(CONF_LOCATION, default=(user_input or {}).get(CONF_LOCATION, home)): LocationSelector(),
            }
        )
        return self.async_show_form(step_id="user", data_schema=schema, errors=errors)

    async def async_step_demo(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """The demo home, started from the card: fictitious location, documents filled by the integration."""
        if any(e.data.get(CONF_DEMO) for e in self._async_current_entries()):
            return self.async_abort(reason="demo_exists")
        data = {CONF_STORAGE: f"{DOMAIN}.{uuid4().hex}", CONF_LOCATION: dict(DEMO_LOCATION), CONF_DEMO: True}
        return self.async_create_entry(title=DEMO_TITLE, data=data)

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> HouseViewOptionsFlow:
        return HouseViewOptionsFlow()


class HouseViewOptionsFlow(OptionsFlow):
    """Menu: GitHub backup settings, edit password, demo display. Each step keeps the settings of the other ones."""

    @property
    def _folder(self) -> str:
        """Default folder of the backup: one per home (the first home in the original one)."""
        return self.config_entry.data.get(CONF_STORAGE, DOMAIN).replace(".", "/")

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return self.async_show_menu(step_id="init", menu_options=["github", "enphase", "lock", "demo"])

    async def async_step_enphase(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Enlighten account the panel layout of the solar fields is read from (nothing is read on its own).

        The password is a secret: the form never shows the stored one (a password field, sent empty), and an empty
        field keeps it. An empty e-mail forgets the account. The account is tried once, here: it is refused when
        Enlighten refuses it, and accepted when the layout is simply not drawn yet.
        """
        errors: dict[str, str] = {}
        options = dict(self.config_entry.options)
        if user_input is not None:
            email = (user_input.get(CONF_ENPHASE_EMAIL) or "").strip()
            password = user_input.get(CONF_ENPHASE_PASSWORD) or options.get(CONF_ENPHASE_PASSWORD, "")
            system = (user_input.get(CONF_ENPHASE_SYSTEM) or "").strip()
            if not email:
                for key in ENPHASE_KEYS:
                    options.pop(key, None)
                return self.async_create_entry(data=options)
            if not password:
                errors[CONF_ENPHASE_PASSWORD] = "password_required"
            else:
                try:
                    await fetch_layout(async_get_clientsession(self.hass), email, password, system or None)
                except EnphaseAuthError as err:
                    _LOGGER.debug("House View: Enlighten refused the account: %s", err)
                    errors["base"] = "enphase_auth"
                except EnphaseError as err:
                    # the account is good; its layout may not be drawn yet, the card says so when importing
                    _LOGGER.debug("House View: no Enlighten layout yet: %s", err)
            if not errors:
                options.update(
                    {CONF_ENPHASE_EMAIL: email, CONF_ENPHASE_PASSWORD: password, CONF_ENPHASE_SYSTEM: system}
                )
                return self.async_create_entry(data=options)
        schema = vol.Schema(
            {
                vol.Optional(CONF_ENPHASE_EMAIL, default=options.get(CONF_ENPHASE_EMAIL, "")): str,
                vol.Optional(CONF_ENPHASE_PASSWORD): TextSelector(TextSelectorConfig(type=TextSelectorType.PASSWORD)),
                vol.Optional(CONF_ENPHASE_SYSTEM, default=options.get(CONF_ENPHASE_SYSTEM, "")): str,
            }
        )
        status = "✔" if options.get(CONF_ENPHASE_EMAIL) else "✖"
        return self.async_show_form(
            step_id="enphase", data_schema=schema, errors=errors, description_placeholders={"status": status}
        )

    async def async_step_demo(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Show or hide the demo home in the setup of the card: hidden until this box is unchecked.

        The choice is stored as it is (true or false): a home that never went through this step has no value and
        takes the default. A demo home already loaded keeps its own buttons either way.
        """
        options = dict(self.config_entry.options)
        hidden = bool(options.get(CONF_HIDE_DEMO, HIDE_DEMO_DEFAULT))
        if user_input is not None:
            options[CONF_HIDE_DEMO] = bool(user_input[CONF_HIDE_DEMO])
            return self.async_create_entry(data=options)
        schema = vol.Schema({vol.Optional(CONF_HIDE_DEMO, default=hidden): bool})
        status = "🙈" if hidden else "👁"
        return self.async_show_form(step_id="demo", data_schema=schema, description_placeholders={"status": status})

    async def async_step_lock(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Set, change or remove the edit password (an empty field keeps the current one)."""
        errors: dict[str, str] = {}
        options = dict(self.config_entry.options)
        if user_input is not None:
            password = user_input.get(CONF_PASSWORD) or ""
            if user_input.get(CONF_REMOVE):
                options.pop(CONF_LOCK, None)
            elif password and len(password) < MIN_LENGTH:
                errors[CONF_PASSWORD] = "too_short"
            elif password:
                options[CONF_LOCK] = await self.hass.async_add_executor_job(hash_password, password)
            if not errors:
                return self.async_create_entry(data=options)
        schema = vol.Schema(
            {
                vol.Optional(CONF_PASSWORD): TextSelector(TextSelectorConfig(type=TextSelectorType.PASSWORD)),
                vol.Optional(CONF_REMOVE, default=False): bool,
            }
        )
        return self.async_show_form(
            step_id="lock",
            data_schema=schema,
            errors=errors,
            description_placeholders={"status": "🔒" if options.get(CONF_LOCK) else "🔓"},
        )

    async def async_step_github(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """GitHub backup settings. An empty repository disables the backup.

        The token is a secret: the form never shows the stored one (a password field, sent empty), and an empty
        field keeps it.
        """
        errors: dict[str, str] = {}
        current = {**self.config_entry.options, **(user_input or {})}
        token = (user_input or {}).get(CONF_TOKEN) or self.config_entry.options.get(CONF_TOKEN, "")
        keep = {k: v for k, v in self.config_entry.options.items() if k in (CONF_LOCK, CONF_HIDE_DEMO, *ENPHASE_KEYS)}
        if user_input is not None:
            repo = user_input.get(CONF_REPO, "").strip()
            if not repo:
                return self.async_create_entry(data=keep)
            if repo.count("/") != 1:
                errors[CONF_REPO] = "bad_repo"
            elif not token:
                errors[CONF_TOKEN] = "token_required"
            else:
                gh = GitHubBackup(
                    async_get_clientsession(self.hass),
                    repo,
                    token,
                    user_input.get(CONF_BRANCH, "main"),
                    user_input.get(CONF_PATH, self._folder),
                )
                try:
                    await gh.check()
                except GitHubError as err:
                    errors["base"] = "repo_public" if "public" in str(err) else "cannot_connect"
                else:
                    return self.async_create_entry(data={**keep, **user_input, CONF_REPO: repo, CONF_TOKEN: token})
        schema = vol.Schema(
            {
                vol.Optional(CONF_REPO, default=current.get(CONF_REPO, "")): str,
                vol.Optional(CONF_TOKEN): TextSelector(TextSelectorConfig(type=TextSelectorType.PASSWORD)),
                vol.Optional(CONF_BRANCH, default=current.get(CONF_BRANCH, "main")): str,
                vol.Optional(CONF_PATH, default=current.get(CONF_PATH, self._folder)): str,
            }
        )
        return self.async_show_form(step_id="github", data_schema=schema, errors=errors)
