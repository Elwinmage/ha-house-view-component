"""The catalogs of the house view (house-catalog).

Trees, objects, pond fish, paths, terraces, walls, copings, fences, sprinklers, lights, solar panels,
vehicles, materials.

The download, the update entities and the websocket commands the card uses
(`house_view/catalog`, `house_view/catalog/subscribe`) come from the catalog client
(`catalog_pack.py`, `catalog_runtime.py`: copies of reeftech-catalog/client). That client only
knows the sections of its own repository: the ones of house-catalog are declared to it here, from
the description that catalog gives of itself (`house_catalog_sections.py`, a copy of
house-catalog/client). The snapshots in `catalog_builtin/` (trees) and in one
`catalog_builtin_<section>/` per other section (copies of the entries of house-catalog) serve
before the first download.
"""

from __future__ import annotations

from . import house_catalog_sections as house
from .catalog_pack import register_section
from .catalog_runtime import CatalogSpec
from .const import DOMAIN

for _section, _kinds in house.SECTIONS.items():
    register_section(_section, _kinds, house.REPO)

#: The first section names the device and keeps the plain folders; the others carry their name
TREES = CatalogSpec(DOMAIN, "trees", "Trees", device_title="House view catalog")
OBJECTS = CatalogSpec(DOMAIN, "objects", "Objects", by_section=True)
FISH = CatalogSpec(DOMAIN, "pond_fish", "Pond fish", by_section=True)
PATHS = CatalogSpec(DOMAIN, "paths", "Paths", by_section=True)
# what surrounds the house: the covering of a terrace, the facing of a low wall and what caps it, the kinds of fences
TERRACES = CatalogSpec(DOMAIN, "terraces", "Terraces", by_section=True)
WALLS = CatalogSpec(DOMAIN, "walls", "Walls", by_section=True)
COPINGS = CatalogSpec(DOMAIN, "copings", "Copings", by_section=True)
FENCES = CatalogSpec(DOMAIN, "fences", "Fences", by_section=True)
# the models of sprinkler a watering circuit is made of
SPRINKLERS = CatalogSpec(DOMAIN, "sprinklers", "Sprinklers", by_section=True)
# the fittings a line of spots is made of
LIGHTS = CatalogSpec(DOMAIN, "lights", "Lights", by_section=True)
# the models of photovoltaic module a field of panels is made of
SOLAR = CatalogSpec(DOMAIN, "solar", "Solar panels", by_section=True)
# the silhouettes the cars of the home are drawn with
VEHICLES = CatalogSpec(DOMAIN, "vehicles", "Vehicles", by_section=True)
# what the parts of a placed piece of furniture may be covered with: woods, fabrics, leathers, stones, metals
MATERIALS = CatalogSpec(DOMAIN, "materials", "Materials", by_section=True)
CATALOGS = (
    TREES,
    OBJECTS,
    FISH,
    PATHS,
    TERRACES,
    WALLS,
    COPINGS,
    FENCES,
    SPRINKLERS,
    LIGHTS,
    SOLAR,
    VEHICLES,
    MATERIALS,
)

#: Platforms of the catalog entities: an update per section, the automatic update, "update now"
PLATFORMS = ["button", "switch", "update"]
