"""Trees and objects of the catalog: served to the card, updated from the releases of house-catalog."""

import hashlib
import io
import json
import zipfile
from pathlib import Path

from homeassistant.helpers import entity_registry as er
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.house_view import catalog, catalog_pack, house_catalog_sections
from custom_components.house_view.const import DOMAIN

from .conftest import HOUSE_RELEASES

BUILTIN = Path(catalog.__file__).parent


async def _setup(hass):
    assert await async_setup_component(hass, "http", {})
    entry = MockConfigEntry(domain=DOMAIN, data={})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)
    return entry


async def _catalog(ws, section=None, **extra):
    await ws.send_json_auto_id({"type": f"{DOMAIN}/catalog", **({"section": section} if section else {}), **extra})
    reply = await ws.receive_json()
    assert reply["success"], reply
    return reply["result"]


def _release(aioclient_mock, section, kind, version, entries):
    """Serve a release of a section holding `entries` (id -> descriptor)."""
    records = {}
    for name, data in entries.items():
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w") as archive:
            archive.writestr(f"{kind}.json", json.dumps(data))
        blob = buffer.getvalue()
        archive_name = f"{section}-{version}/{kind}.{name}.zip"
        records[f"{kind}.{name}"] = {
            "kind": kind,
            "content_hash": hashlib.sha256(json.dumps(data).encode()).hexdigest(),
            "archive": archive_name,
            "sha256": hashlib.sha256(blob).hexdigest(),
            "size": len(blob),
            "since": version,
        }
        aioclient_mock.get(f"{HOUSE_RELEASES}/{archive_name}", content=blob)
    manifest = {
        "format": 1,
        "section": section,
        "version": version,
        "min_integration": {"house_view": "0.1.0"},
        "notes": f"# {section} {version}",
        "entries": records,
    }
    aioclient_mock.get(f"{HOUSE_RELEASES}/{section}-latest/manifest.json", text=json.dumps(manifest))


def test_the_specs_read_the_house_catalog():
    assert [spec.section for spec in catalog.CATALOGS] == [
        "trees",
        "objects",
        "pond_fish",
        "paths",
        "terraces",
        "walls",
        "copings",
        "fences",
        "sprinklers",
        "lights",
        "solar",
        "vehicles",
        "materials",
    ]
    # every section house-catalog publishes is read, in the order it lists them
    assert [spec.section for spec in catalog.CATALOGS] == list(house_catalog_sections.SECTIONS)
    assert {spec.repository for spec in catalog.CATALOGS} == {"Elwinmage/house-catalog"}
    # the client knows no house: its sections are declared from what house-catalog says of itself
    assert dict.fromkeys(house_catalog_sections.SECTIONS, house_catalog_sections.REPO) == catalog_pack.SECTION_REPOS
    assert catalog_pack.KIND_LAYOUT["tree"] == ("items", "tree.json")
    assert catalog_pack.SECTION_KINDS["objects"] == frozenset({"object"})
    assert catalog_pack.repo_of("equipment") == catalog_pack.REPO
    assert (catalog.TREES.suffix, catalog.OBJECTS.suffix, catalog.FISH.suffix) == ("", "_objects", "_pond_fish")
    assert catalog.PATHS.suffix == "_paths"
    assert catalog_pack.SECTION_KINDS["pond_fish"] == frozenset({"pond_fish"})
    assert catalog_pack.SECTION_KINDS["paths"] == frozenset({"path"})
    assert (catalog.TERRACES.suffix, catalog.WALLS.suffix, catalog.FENCES.suffix) == ("_terraces", "_walls", "_fences")
    assert catalog_pack.SECTION_KINDS["terraces"] == frozenset({"terrace"})
    assert catalog_pack.SECTION_KINDS["walls"] == frozenset({"wall"})
    assert (catalog.COPINGS.suffix, catalog_pack.SECTION_KINDS["copings"]) == ("_copings", frozenset({"coping"}))
    assert catalog_pack.SECTION_KINDS["fences"] == frozenset({"fence"})
    assert (catalog.SPRINKLERS.suffix, catalog_pack.SECTION_KINDS["sprinklers"]) == (
        "_sprinklers",
        frozenset({"sprinkler"}),
    )
    assert (catalog.LIGHTS.suffix, catalog_pack.SECTION_KINDS["lights"]) == (
        "_lights",
        frozenset({"light"}),
    )
    # the built-in snapshots are where the client looks for them
    assert (BUILTIN / "catalog_builtin/items/oak/tree.json").is_file()
    assert (BUILTIN / "catalog_builtin_objects/items/chair/object.json").is_file()
    assert (BUILTIN / "catalog_builtin_pond_fish/items/koi/pond_fish.json").is_file()
    assert (BUILTIN / "catalog_builtin_paths/items/gravel/path.json").is_file()
    assert (BUILTIN / "catalog_builtin_terraces/items/wood-decking/terrace.json").is_file()
    assert (BUILTIN / "catalog_builtin_walls/items/dry-stone/wall.json").is_file()
    assert (BUILTIN / "catalog_builtin_copings/items/brick/coping.json").is_file()
    assert (BUILTIN / "catalog_builtin_fences/items/mesh/fence.json").is_file()
    assert (BUILTIN / "catalog_builtin_sprinklers/items/hunter-mp2000/sprinkler.json").is_file()
    assert (BUILTIN / "catalog_builtin_lights/items/hue-calla/light.json").is_file()
    assert (catalog.VEHICLES.suffix, catalog_pack.SECTION_KINDS["vehicles"]) == (
        "_vehicles",
        frozenset({"vehicle"}),
    )
    assert (BUILTIN / "catalog_builtin_vehicles/items/suv/vehicle.json").is_file()
    assert (catalog.MATERIALS.suffix, catalog_pack.SECTION_KINDS["materials"]) == (
        "_materials",
        frozenset({"material"}),
    )
    assert (BUILTIN / "catalog_builtin_materials/items/light-oak/material.json").is_file()


async def test_offline_the_builtin_catalog_is_served(hass, hass_ws_client, hass_client):
    entry = await _setup(hass)
    ws = await hass_ws_client(hass)

    trees = await _catalog(ws)  # the first section answers by default
    assert trees["section"] == "trees"
    items = trees["data"]["items"]
    assert {"oak", "pine", "yew", "cherry-tree", "apricot-tree"} <= set(items)
    oak = items["oak"]
    assert (oak["source"], oak["shape"], oak["name"]["fr"]) == ("builtin", "round", "Chêne")
    assert set(oak["seasons"]) == {"spring", "summer", "autumn", "winter"}
    assert oak["thumb"].startswith("/house_view_catalog/builtin/items/oak/thumb.webp")

    objects = await _catalog(ws, "objects", refresh=True)  # (not left to the download at start-up: a race)
    chair = objects["data"]["items"]["chair"]
    assert (chair["source"], len(chair["parts"])) == ("builtin", 7)
    assert chair["image"].startswith("/house_view_catalog_objects/builtin/items/chair/image.webp")

    paths = await _catalog(ws, "paths")
    gravel = paths["data"]["items"]["gravel"]
    assert (gravel["source"], gravel["kind"], gravel["surface"]["color"]) == ("builtin", "surface", "#bdb29c")
    assert paths["data"]["items"]["stepping-stones"]["module"]["shapes"] == ["round", "half-moon"]

    # what surrounds the house: the same painted surface, on a terrace, a wall or a fence
    decking = (await _catalog(ws, "terraces"))["data"]["items"]["wood-decking"]
    assert (decking["source"], decking["thickness"]) == ("builtin", 0.12)
    assert decking["surface"]["joints"]["cell"] == [0.15, 2.4]
    assert decking["thumb"].startswith("/house_view_catalog_terraces/builtin/items/wood-decking/thumb.webp")
    stone = (await _catalog(ws, "walls"))["data"]["items"]["dry-stone"]
    assert (stone["source"], stone["surface"]["joints"]["vary"]) == ("builtin", 0.5)
    # what caps a wall: bricks on edge, a folded sheet whose edges come down over the faces
    copings = (await _catalog(ws, "copings"))["data"]["items"]
    assert {"flat-stone", "brick", "aluminium"} <= set(copings)
    assert (copings["brick"]["source"], copings["brick"]["surface"]["joints"]["cell"]) == ("builtin", [0.6, 0.075])
    assert (copings["aluminium"]["drop"], copings["aluminium"]["overhang"]) == (0.05, 0.025)
    assert copings["brick"]["thumb"].startswith("/house_view_catalog_copings/builtin/items/brick/thumb.webp")
    fences = (await _catalog(ws, "fences"))["data"]["items"]
    # the kinds the card knew before the catalog keep their ids: the fences already drawn find them
    before = {"mesh", "wood", "wall", "hedge", "hedge_laurel", "iron", "panel", "reed", "composite", "gabion"}
    assert before <= set(fences)
    assert fences["mesh"]["open"] == {"pattern": "mesh", "pitch": 0.1, "fill": 0.38}
    assert (fences["hedge"]["foliage"], fences["wood"]["posts"]["color"]) == (True, "#5a4330")
    # the walls a coping can be laid on say so
    assert {key for key, fence in fences.items() if fence.get("coping")} == {"wall", "wall_brick"}

    # the pictures are public catalog data, served without a session
    client = await hass_client()
    for url in (oak["thumb"], chair["image"]):
        picture = await client.get(url.split("?")[0])
        assert picture.status == 200
        assert (await picture.read())[:4] == b"RIFF"

    # an update per section, the automatic update and presence simulation switches, one "update now" button
    registry = er.async_get(hass)
    entities = sorted(e.entity_id.split(".")[0] for e in er.async_entries_for_config_entry(registry, entry.entry_id))
    assert entities == ["button", "switch", "switch", *["update"] * len(catalog.CATALOGS)]

    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    await ws.send_json_auto_id({"type": f"{DOMAIN}/catalog"})
    assert (await ws.receive_json())["success"] is False


async def test_a_release_and_the_entries_of_the_user_are_merged(hass, hass_ws_client, aioclient_mock):
    aioclient_mock.clear_requests()
    birch = {"name": {"en": "Birch"}, "shape": "round", "evergreen": False}
    _release(aioclient_mock, "trees", "tree", "2026.12.0", {"birch": birch})
    _release(aioclient_mock, "objects", "object", "2026.12.0", {"table": {"name": {"en": "Table"}, "parts": []}})
    aioclient_mock.get(f"{HOUSE_RELEASES}/pond_fish-latest/manifest.json", status=404)
    for section in (
        "paths",
        "terraces",
        "walls",
        "copings",
        "fences",
        "sprinklers",
        "lights",
        "solar",
        "vehicles",
        "materials",
    ):
        aioclient_mock.get(f"{HOUSE_RELEASES}/{section}-latest/manifest.json", status=404)
    # an entry saved with the catalog editor: the shared user layer
    mine = Path(hass.config.path("reeftech_catalog/user/trees/items/my-fig/tree.json"))
    await hass.async_add_executor_job(lambda: mine.parent.mkdir(parents=True))
    await hass.async_add_executor_job(mine.write_text, json.dumps({"name": {"en": "My fig"}, "shape": "round"}))

    await _setup(hass)
    ws = await hass_ws_client(hass)
    trees = await _catalog(ws, "trees", refresh=True)
    assert trees["version"] == "2026.12.0"
    items = trees["data"]["items"]
    # three layers, the later one winning on an id: built-in snapshot, release, entries of the user
    assert [items[name]["source"] for name in ("oak", "birch", "my-fig")] == ["builtin", "pack", "user"]
    objects = await _catalog(ws, "objects", refresh=True)  # (not left to the download at start-up: a race)
    # the built-in snapshot, and the table of the release over it
    assert {"chair", "table"} <= set(objects["data"]["items"])
    assert objects["data"]["items"]["table"]["name"] == {"en": "Table"}
    # the fish: no release yet, the built-in snapshot serves
    fish = await _catalog(ws, "pond_fish")
    assert fish["data"]["items"]["koi"]["source"] == "builtin"
