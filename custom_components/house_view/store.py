"""Persistent storage of the House View documents."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.json import json_bytes
from homeassistant.helpers.storage import Store

from .const import CONF_LOCK, DOMAIN, KEYS, STORAGE_VERSION
from .lock import Unlocks


class HouseViewStore:
    """One JSON document per key in `.storage`, with a cached serialized form for the HTTP API."""

    def __init__(self, hass: HomeAssistant, prefix: str = DOMAIN) -> None:
        self.prefix = prefix
        self._stores = {k: Store[Any](hass, STORAGE_VERSION, f"{prefix}.{k}") for k in KEYS}
        self.title = ""  # name of the home (config entry title)
        self.location: dict[str, float] | None = None  # latitude, longitude of the home; None: the HA location
        self.demo = False  # the demo home: fictitious documents, entities simulated by the card
        self._data: dict[str, Any] = dict.fromkeys(KEYS)
        self._bytes: dict[str, bytes | None] = dict.fromkeys(KEYS)
        self.updated: dict[str, str | None] = dict.fromkeys(KEYS)
        self.options: dict[str, Any] = {}  # config entry options (GitHub backup, edit lock)
        self.unlocks = Unlocks()  # tokens of the cards that gave the edit password
        self.job: dict[str, Any] = {"state": "idle"}  # terrain fetch job, polled by the card
        # blob id of each document on GitHub, as last read or written (None: not known yet, read on demand)
        self.remote: dict[str, str | None] | None = None
        self.remote_job: Any = None  # reading of `remote` in progress

    @property
    def lock(self) -> dict[str, Any] | None:
        """Stored hash of the edit password, None when editing is not protected."""
        return self.options.get(CONF_LOCK) or None

    async def async_load(self) -> None:
        for key, store in self._stores.items():
            stored = await store.async_load()
            if isinstance(stored, dict) and "doc" in stored:
                self._data[key] = stored["doc"]
                self.updated[key] = stored.get("updated")

    def get_doc(self, key: str) -> Any:
        """The document as stored (None when absent): read only, never to be changed in place."""
        return self._data[key]

    def has(self, key: str) -> bool:
        return self._data[key] is not None

    def get_bytes(self, key: str) -> bytes | None:
        """Serialized document, only when it is already at hand: None when absent or not serialized yet."""
        return self._bytes[key] if self._data[key] is not None else None

    async def async_get_bytes(self, hass: HomeAssistant, key: str) -> bytes | None:
        """
        Serialized document (cached until the next write), None when absent. A terrain is several megabytes, so it
        is serialized in an executor rather than on the event loop.
        """
        doc = self._data[key]
        if doc is None:
            return None
        if self._bytes[key] is None:
            self._bytes[key] = await hass.async_add_executor_job(json_bytes, doc)
        return self._bytes[key]

    async def async_set(self, key: str, doc: Any) -> str:
        """Replace a document; returns the update timestamp."""
        stamp = datetime.now(UTC).isoformat()
        self._data[key] = doc
        self._bytes[key] = None
        self.updated[key] = stamp
        await self._stores[key].async_save({"doc": doc, "updated": stamp})
        return stamp

    async def async_remove_all(self) -> None:
        """Remove every document of the home (its config entry is deleted)."""
        for key in KEYS:
            await self.async_remove(key)

    async def async_remove(self, key: str) -> None:
        self._data[key] = None
        self._bytes[key] = None
        self.updated[key] = None
        await self._stores[key].async_remove()
