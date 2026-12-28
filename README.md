<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="custom_components/house_view/brand/dark_logo.png">
    <img src="custom_components/house_view/brand/logo.png" alt="House View" width="420">
  </picture>
</p>

# House View

[![GH-release](https://img.shields.io/github/v/release/Elwinmage/ha-house-view-component.svg?style=flat-square)](https://github.com/Elwinmage/ha-house-view-component/releases)
[![GH-last-commit](https://img.shields.io/github/last-commit/Elwinmage/ha-house-view-component.svg?style=flat-square)](https://github.com/Elwinmage/ha-house-view-component/commits/main)
[![Marketplace Badge](https://img.shields.io/badge/Marketplace-Default-41BDF5.svg?style=flat-square)](https://github.com/hacs/default)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](https://opensource.org/licenses/MIT)
[![codecov](https://codecov.io/gh/Elwinmage/ha-house-view-component/branch/main/graph/badge.svg?flag=integration)](https://codecov.io/gh/Elwinmage/ha-house-view-component)
[![Active Installs](https://img.shields.io/badge/dynamic/json?label=Active%20Installs&query=estimated&cacheSeconds=3600&url=https%3A%2F%2Fraw.githubusercontent.com%2FElwinmage%2Fha-house-view-component%2Fmain%2Fbadges%2Fstats.json&color=CE1126&logo=home-assistant)](https://analytics.home-assistant.io/custom_integrations)
[![Discussions](https://img.shields.io/github/discussions/Elwinmage/ha-house-view-component?style=flat-square&logo=github)](https://github.com/Elwinmage/ha-house-view-component/discussions)
[![Issues](https://img.shields.io/github/issues/Elwinmage/ha-house-view-component?style=flat-square)](https://github.com/Elwinmage/ha-house-view-component/issues)

**Supported languages:**
[<img src="https://flagcdn.com/48x36/fr.png" width="24" height="18" alt="Français" />](doc/fr/README.fr.md)
[<img src="https://flagcdn.com/48x36/gb.png" width="24" height="18" alt="English" />](README.md)
[<img src="https://flagcdn.com/48x36/es.png" width="24" height="18" alt="Español" />](doc/es/README.es.md)
[<img src="https://flagcdn.com/48x36/de.png" width="24" height="18" alt="Deutsch" />](doc/de/README.de.md)
[<img src="https://flagcdn.com/48x36/pl.png" width="24" height="18" alt="Polski" />](doc/pl/README.pl.md)
[<img src="https://flagcdn.com/48x36/pt.png" width="24" height="18" alt="Português" />](doc/pt/README.pt.md)
[<img src="https://flagcdn.com/48x36/it.png" width="24" height="18" alt="Italiano" />](doc/it/README.it.md)
[<img src="https://flagcdn.com/48x36/nl.png" width="24" height="18" alt="Nederlands" />](doc/nl/README.nl.md)

📘 **Full user guide** (installation, configuration, usage, with pictures): [GUIDE.en.md](doc/en/GUIDE.en.md)

> [!TIP]
> **Found a bug? Have an idea?** House View grows with your feedback.
>
> 🐞 [Report a bug](https://github.com/Elwinmage/ha-house-view-component/issues/new?template=bug_report.yml) · 💡 [Suggest a feature](https://github.com/Elwinmage/ha-house-view-component/discussions/new?category=ideas) · 💬 [Ask a question or share your house](https://github.com/Elwinmage/ha-house-view-component/discussions)

A live pseudo-3D view of your house for Home Assistant: your plan (**Sweet Home 3D**, IFC or SVG) on a digital terrain model, with lights, weather, sun and seasons in real time, plus a robot vacuum, garden watering and fences. One repository holds:

- `custom_components/house_view/`: the **integration** (stores the plan, the terrain and your edits; fetches the terrain; HTTP API);
- `card/`: the **Lovelace card** `house-view-card` (three.js), built into `custom_components/house_view/frontend/`. The integration serves it itself (`/house_view/house-view-card.js`) and loads it on every dashboard: **no Lovelace resource to declare**.

The card interface and the options of the integration exist in English, French, Italian, German, Spanish, Polish, Portuguese and Dutch (the card follows the language of your Home Assistant profile). Translations are welcome: the texts are in `custom_components/house_view/translations/` and `card/src/i18n.js`.

## Overview

<p align="center"><img src="doc/images/vitrine.webp" alt="A sloping garden rebuilt in the card: retaining walls, steps, terraces, drive, fences and gates, pool, pond and sprinklers, on the real relief" width="660"></p>
<p align="center"><em>An example property turning on itself: the relief comes from public data, everything else was drawn in the editor of the card.</em></p>
<p align="center"><img src="doc/images/four-seasons.webp" alt="The demo house on its terrain through the four seasons: sensors, watering, pool, trees" width="440"> <img src="doc/images/sea.webp" alt="The same house by the sea: moving waves, tide, beach, surf sound" width="440"></p>
<p align="center"><a href="https://youtu.be/MyXz5AVbtJI">▶ Watch the video</a></p>

House View turns the plan of your home into a living picture of it. Most 3D cards for Home Assistant load a heavy model of the building (a GLB / OBJ export) and attach entities to its objects, or stack transparent layers on a picture. House View takes another road: a **light procedural scene** drawn live from your plan, which also shows the garden and the sky, not only the walls. Nothing like it, as far as we know, combines the following:

### The terrain comes by itself

<img src="doc/images/vitrine-niveaux.webp" alt="The levels of a garden: retaining walls in stone, steps, wooden terraces" width="360" align="right">

Nothing to measure, nothing to draw: give the position of the house and the integration downloads the ground around it from **public, free data**, surveyed **from aircraft** (LiDAR laser scanning, aerial photographs) or **from satellites** (worldwide radar model). One click on *Fetch the terrain*; where a surface model exists, the plan is then set on the terrain by itself, the trees are planted where the laser found them, and complicated roofs can be read from it.

| What | France | Rest of the world |
|---|---|---|
| Relief of the ground | IGN LiDAR HD: airborne laser, one height every 50 cm (RGE ALTI 1 m otherwise) | Mapterhorn: the open LiDAR surveys of many countries, and everywhere else the Copernicus 30 m model measured by radar satellites |
| Roofs and trees | LiDAR HD surface model | — |
| Buildings and roads | IGN BD TOPO | OpenStreetMap |
| Parcels | Cadastre: a fence can follow them | — |
| Picture on the ground | IGN aerial photographs, or the IGN map | — |

The card never calls the Internet: the integration fetches the terrain once and keeps it in your Home Assistant. Where the relief is too coarse, or when the garden was reshaped, the *ground corrections* of the editor redraw banks, platforms and retaining walls. Details country by country: [Terrain sources by country](#terrain-sources-by-country).

### What moves in the view

Everything below is drawn live from the state of your entities; these pictures come from the demo home shipped with the integration.

<table>
<tr>
<td width="50%" valign="top"><img src="doc/images/anim-journee.webp" alt="Sun and shadows" width="100%"><br><b>Sun and shadows</b><br>The light follows the sun of your latitude hour by hour; the home lives its day: shutters, watering, lamps in the evening.</td>
<td width="50%" valign="top"><img src="doc/images/anim-saisons.webp" alt="Seasons" width="100%"><br><b>Seasons</b><br>Leaves, blossom, fruit and dead leaves follow the date, each species with its own calendar.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="doc/images/anim-meteo.webp" alt="Weather" width="100%"><br><b>Weather</b><br>Rain slanted by the wind, storms, snow that settles, fog: from your weather entity or your own sensors.</td>
<td width="50%" valign="top"><img src="doc/images/anim-lumieres.webp" alt="Lights" width="100%"><br><b>Lights</b><br>Each lamp with its real state, colour and brightness; a tap on a room zooms on it and switches its lights.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="doc/images/anim-volets.webp" alt="Roller shutters" width="100%"><br><b>Roller shutters</b><br>They follow the position of your covers.</td>
<td width="50%" valign="top"><img src="doc/images/anim-fenetres.webp" alt="Windows" width="100%"><br><b>Windows</b><br>Windows and bay windows open with their contacts.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="doc/images/anim-porte.webp" alt="Doors" width="100%"><br><b>Doors</b><br>So do the doors, each in its own way.</td>
<td width="50%" valign="top"><img src="doc/images/anim-portails.webp" alt="Gates" width="100%"><br><b>Gates</b><br>Swing or sliding, one or two leaves, bars or solid, on any fence.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="doc/images/anim-arrosage.webp" alt="Watering" width="100%"><br><b>Watering</b><br>Drip lines and sprinklers (rotors, rotary nozzles, sprays) run with their valves; the ground gets wet.</td>
<td width="50%" valign="top"><img src="doc/images/anim-aspirateur.webp" alt="Robot vacuum" width="100%"><br><b>Robot vacuum</b><br>The robot moves over the plan and the rooms are tinted as it cleans them (faster than real).</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="doc/images/anim-piscine.webp" alt="Pool" width="100%"><br><b>Pool</b><br>The cleaning robot at work, the lamps, the roller cover.</td>
<td width="50%" valign="top"><img src="doc/images/anim-etang.webp" alt="Pond" width="100%"><br><b>Pond</b><br>Koi of several varieties, an island, a waterfall.</td>
</tr>
<tr>
<td colspan="2"><img src="doc/images/anim-garage.webp" alt="Garage doors" width="100%"><br><b>Garage doors</b><br>The six ways they open: sectional, up-and-over, roller, side-hinged, sliding, folding (faster than real).</td>
</tr>
<tr>
<td colspan="2"><img src="doc/images/anim-fetes.webp" alt="Feasts" width="100%"><br><b>Feasts</b><br>Halloween, Christmas, Easter and its egg hunt, the fireworks of the national day: the home dresses up at the right time of the year.</td>
</tr>
</table>

### Everything it does

- **Light by construction**: no heavy 3D export to load or merge: walls, furniture, trees, water and light volumes are generated from the plan and a small catalog, and rendering stops when the card is not visible, with an `fps_cap` for wall tablets. The shadows are only drawn again when the sun or an object moves, the picture is lightened while the camera moves on a slow display (`quality`), and the scene stays ready for a few minutes when another dashboard is opened (`keep_scene`).
- **Your own house, on its real terrain**: the Sweet Home 3D (or IFC, SVG) plan is laid on a digital terrain model of the plot (IGN LiDAR HD and cadastre in France — fences can be drawn from the parcels —, open LiDAR and OpenStreetMap elsewhere), with the relief, roads, neighbouring trees and your fences.
- **Real sun, seasons and weather**: the light follows the sun of your latitude, the trees and the grass change with the seasons, and rain, snow, fog, thunderstorms and wind (rain leans the way the wind blows) follow your weather entity or your own sensors. A simulation mode plays any day or a whole year in seconds.
- **Every room alive**: the real state, colour and brightness of your lights, room temperatures, a tap to zoom on a room then toggle its lights; lights placed anywhere become real light sources.
- **Your entities, where they are**: sensors, switches and selects placed on the plan, a general panel, a central alarm badge (smoke, water leak, intrusion…), clickable zones (a media player on a piece of furniture, a reeftank aquarium shown live on its tank, a link to a dashboard, an address or a card).
- **Doors, windows, shutters, garage doors and gates that move**: linked to your contacts and covers, they open and close on the view; a garage door (sectional, up-and-over, roller, side-hinged, sliding or folding) takes its dozen seconds like the real one, and a gate (swinging or sliding, 1 or 2 leaves, the single one hinged or sliding toward either end, bars or solid, straight or arched) follows its cover or contact.
- **Robot vacuum**: cleaning by rooms in a tap, a 3D robot moving on the plan, rooms tinted with their progress, several robots, Roborock position support.
- **A garden that works**: drip lines and sprinklers animated by their valves (wet spots, jets), fences of every kind (mesh, wood, wall, wrought iron, reed, gabions and nine hedges: cherry laurel, thuja, Leyland…), terraces and decks in wood, tiles or stone, low walls faced with render, stone or brick, outdoor steps between the levels of the garden, flower beds with the number and the colours you choose, pools and ponds with their fish.
- **RGB LED strips**: a line drawn in the house or in the garden — under a worktop, along a stair, around a terrace — snapped to the top of a wall or the edge of a terrace as it is drawn. The same line also carries a row of fittings set every so many metres — spot, recessed spot, spike spot, bollard, lamp post, wall light — each with its own height and a beam thrown up or down, its cone of light shown in 3D while the line is tested in the editor (and kept on when asked for). It takes the colour and the brightness of its `light.*` entity, or the state of its `switch.*`, and lights what is around it.
- **Appliances at work**: a 3D printer, a washing machine and a dishwasher as small models on the floor, with the time left written over them — the print head crossing its gantry, the drum turning behind its glass, red and a warning sign when something goes wrong. The piece being printed rises in 3D from the picture of the slicer and shines green when it came out well.
- **Vehicles**: the cars of the home as small 3D models where they are parked, in the garage or on the drive, in their own colour. A car that has left leaves its dashed outline with how far it is, and a chip at the edge of the view says on which side it is; when it reports a problem it flashes red under a warning sign (and counts in the alarm badge), and an orange sign blinks when its tank or its battery runs low.
- **Cameras on the plan**: an eye where the camera is screwed, which turns red and carries a person or a car badge — with how many — as long as something was seen less than a few minutes ago. A tap opens the stream over the view, full screen if wanted, through the Advanced Camera Card when it is installed. A light of the place it watches can be linked: the window switches it on after dark, and puts it back out as it closes.
- **Solar panels on the roof**: a grid of modules laid on a roof face, which follows its slope. Every panel takes the colour of what its microinverter gives, catches the sun as a glint, and flashes red when it has fallen behind its neighbours. For an Enphase system the layout can be imported from Enlighten.
- **Maps of the rooms**: the thermometer among the level buttons goes through the temperature, the humidity and the CO₂ of the rooms: every floor takes the colour of its value, with a legend.
- **Alarms that lead you there**: the floor of a room in alarm flashes red; the banner in the middle of the view is kept for the critical ones — fire, gas, leak, a fridge open or warming up, too much CO₂, a window open in the rain, someone seen by a camera while nobody is home — with what went off, why, and a button that zooms on its room.
- **The panel of a room**: zoomed on a room, a button switches the whole room on or off, and its entities wait in folding lists by kind — lights, shutters, climate, media, sensors.
- **Followed objects and pets**: a phone, keys with a tag, a watch marked in the room they are in (Bermuda, ESPresense, the area of a tracker) — no figure is drawn for anybody — and the cat or the dog where a camera last saw it, with how long ago.
- **Where is…?**: a search over the rooms, the people, the things to find again (keys, a remote) and everything placed; the view goes there and a ring pulses where it is. A phone, a tag or a speaker can be made to ring with a message of your own. Spoken or typed commands — “show the kitchen”, “where is Léa?”, “make my phone ring” — are done by the view, anything else goes to Assist.
- **Back in time**: the last 24 hours or 7 days played again in the view from the history of Home Assistant, with the list of what happened and of what happened while nobody was home.
- **The flow of energy**: the sun, the grid, the battery and the house in a corner of the view, dashes running faster the more power goes — read from the energy dashboard of Home Assistant.
- **What Frigate sees, on the plan**: a person, a cat, a dog seen by a Frigate camera are set at their place on the plan, with their trail of the last minute — from the detection box, once 4 points of the ground are clicked in the picture and on the plan.
- **The summary of the day**: who left and came back when, how long the home stayed empty, the doors opened, the alarms, what the cameras saw — to read as it is or told by Assist; and “when did the garage door open?” answered from the history.
- **The Zigbee network**: the offline devices marked on the plan, the flakiest of the week, and the mesh with the quality of every link (ZHA), shown on demand.
- **Things located by Bluetooth**: a phone or a key tag placed on the plan from what the Shellys, the ESPHome proxies and the adapter of Home Assistant hear, with a patch of uncertainty; the editor shows the Bluetooth state of every Shelly (off by default) and turns it on in a click.
- **Presence radars, presence simulation, guest mode**: the targets of mmWave radars (LD2450…) moving in the room; while you are away, the lights and shutters doing again what they did a week earlier; and a guest mode that only lets switch what is allowed, the password of the editor to leave it.
- **The price of electricity**: the price now (Nordpool, Octopus, EPEX Spot, Tibber…), the Tempo colours of today and tomorrow, off-peak hours, and when to start a big appliance; and the picture of a camera on a screen of the plan — the doorbell on the living-room TV.
- **Feasts that invite themselves**: string lights, a tree and a snowman at Christmas, pumpkins, bats and a ghost at Halloween, rabbits hiding eggs to be found at Easter, fireworks for the national day and the New Year — or when an automation asks for them (`house_view.play_event`).
- **Cameras that look somewhere**: the model of the catalog is found from the device (Reolink…), drawn on its wall with its field of view, which turns red with a pin of what was seen: a person, a car, a truck, a dog, a cat, a parcel…
- **Fridges and freezers**: placed from the catalog (chest freezers too), their door or their lid opens with its sensor, and a door left open or a temperature too high turns them red and flashing, with a pin, and counts in the alarm badge. A tumble dryer and an oven join the appliances, and a halo on the floor shows from afar a machine at work.
- **Wall tablets**: back to the view of the card after a while, a screensaver that turns slowly around the house, the view dimmed at night.
- **A living sea**: for a house by the coast, a moving sea with waves driven by the wind, a tide that follows the calendar (set on a real high water of your harbour), sand, pebble, coral or rock beaches and the sound of the surf (*Sea* section of the editor).
- **A catalog that grows**: trees with up to four renderings a year and colour varieties (apple trees with red, yellow or green fruit, cherry, willow, eucalyptus…), objects, pond fish and what paths, terraces, low walls and fences are made of come from the open [house catalog](https://github.com/Elwinmage/house-catalog), updated in the background, usable offline, extensible with the [catalog editor](https://github.com/Elwinmage/catalog-editor).
- **Show it without showing your home**: a *Load the demo* button adds a fictitious house at an arbitrary place, to film, present or try the card (hidden by default: switch it on in the integration options).
- **Nothing to install but the integration**: the card is served by the integration (no Lovelace resource), everything is edited from the card itself (✎), several homes can coexist, your corrections are kept apart from the plan so that re-importing it loses nothing, and the interface speaks eight languages (English, French, Spanish, German, Italian, Polish, Portuguese, Dutch).

<!-- videos:start -->
<!-- written by scripts/readme_videos.py from the YouTube channel: not to be edited by hand -->
## Videos

From the [YouTube channel](https://www.youtube.com/@elwinmage) of the project.

### Long videos

- [House view for home assistant](https://youtu.be/MyXz5AVbtJI)

### Shorts

- [Home Assistant House View: Energy flow](https://www.youtube.com/shorts/4Lmap5vgWs8)
- [Home Assistant House View: Voice use](https://www.youtube.com/shorts/bejGvmq7CKM)
- [Home Assistant House View: Critical banner](https://www.youtube.com/shorts/O7RYBMY3g8U)
- [Home Assistant House View:  Room maps](https://www.youtube.com/shorts/xumneXO8ZZ0)
- [Home Assistant House View: Room panel](https://www.youtube.com/shorts/EZQSv4c7x0Y)
- [Home Assistant House View: Where is?](https://www.youtube.com/shorts/4GQaLW9p01Y)
- [Home Assistant House View: Back in time](https://www.youtube.com/shorts/ec1kRcgl6RU)
- [Home Assistant House View: Intruder detection](https://www.youtube.com/shorts/v9p3JL_8vlI)
- [Home Assistant House View: Where is the phone?](https://www.youtube.com/shorts/Y7Fmq6ynjaM)
- [Home Assistant House View:  Fridge alarm](https://www.youtube.com/shorts/hkv19iJ3t1A)
- [Home Assistant House View: Camera models](https://www.youtube.com/shorts/p06Qk77l2FY)
- [Home Assistant House View: Wall tablet](https://www.youtube.com/shorts/PvH64La2Uo0)
- [Home Assistant House View:  Edit led](https://www.youtube.com/shorts/p1SS5W2rYAI)
- [Home Assistant House View:   Cameras](https://www.youtube.com/shorts/9nPvnpZQe4Y)
- [Home Assistant House View: Edit Trees](https://www.youtube.com/shorts/RKRhE_D8ZFU)
- [Home Assistant House View: Edit 3D Printer](https://www.youtube.com/shorts/4MPM2_CwFYo)
- [Home Assistant House View: Edit Flowerbed](https://www.youtube.com/shorts/KPYRlhbxRBU)
- [Home Assistant House View: Room View](https://www.youtube.com/shorts/pvz4Nu4fLbA)
- [Home Assistant House View: Edit Fences](https://www.youtube.com/shorts/Vb2juO3De6g)
- [Home Assistant House View: Edit Gates](https://www.youtube.com/shorts/cSd9p7ZZoQ4)
- [Home Assistant House View: Vacuum Rooms](https://www.youtube.com/shorts/0YZDill1szI)
- [Home Assistant House View: Edit Terrace](https://www.youtube.com/shorts/_9EjrPO_Wrk)
- [Home Assistant House View: Zone Dashboard](https://www.youtube.com/shorts/VPkclpbGNfM)
- [Home Assistant House View: Edit Pond](https://www.youtube.com/shorts/7MbIQbD8Fz0)
- [Home Assistant House View: Edit Path](https://www.youtube.com/shorts/pW_4zR02Tx0)
- [Home Assistant House View: One day in 15s](https://www.youtube.com/shorts/8TL1f5JzRVg)
- [Home Assistant House View:  Tap a Room](https://www.youtube.com/shorts/-nLIL6q1mtc)
- [Home Assistant House View:   leak, smoke and alarms](https://www.youtube.com/shorts/J2wkt1N2e8c)
- [Home Assistant House View: From plan to 3d](https://www.youtube.com/shorts/E9_vo9DvusQ)
- [Home Assistant House View: Retaining Wall](https://www.youtube.com/shorts/ghgxG9RiqWk)
- [Home Assistant House View: Auto roof with LIDAR](https://www.youtube.com/shorts/PClUup6bdDc)
- [Home Assistant House View: Pool editor](https://www.youtube.com/shorts/LMTR6pjKhlU)
- [Home Assistant House View:  Cars](https://www.youtube.com/shorts/bOPbIZy623Y)
- [Home Assistant House View: Solar panels](https://www.youtube.com/shorts/toc52pl4M-I)
- [Home Assistant House View:  Pool](https://www.youtube.com/shorts/kxxrq9Bfzhs)
- [Home Assistant House View: Vacuum](https://www.youtube.com/shorts/0mqI5TFp_h4)
- [Home Assistant House View: Shutters & Doors](https://www.youtube.com/shorts/-het_JVt0Nk)
- [Home Assistant House View:  Light Color](https://www.youtube.com/shorts/EmwG53ekWHo)
- [Home Assistant House View: watering](https://www.youtube.com/shorts/SchrREs_tso)
- [Home Assistant House View: Ponds](https://www.youtube.com/shorts/OpA0TfUP9LQ)
- [Home Assistant House View: Rain, Storm and snow](https://www.youtube.com/shorts/vZ8pxt6BduQ)
- [Home Assistant House View: one year simulation](https://www.youtube.com/shorts/DSYGIFZH_1E)
- [Home Assistant House View: LIDAR building plot](https://www.youtube.com/shorts/_BNCp9JF20M)
<!-- videos:end -->

## Installation

1. Install from the Marketplace: open the repository directly with this button and click "Install" [![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Elwinmage&repository=ha-house-view-component&category=integration), or search for "House View" in *Settings → Marketplace*. On a Home Assistant older than 2026.11, the same steps work in HACS, followed by a restart. By hand: unzip `house_view.zip` of the latest release into `config/custom_components/house_view/`, then restart Home Assistant.
2. Add the *House View* integration: give the home a name and its location (the location of Home Assistant by default). Each home is an entry of its own: add the integration again for a second home (a holiday house…), with its own plan, terrain and edits; the card shows one home, chosen with its `home` option.
3. Add the card to a dashboard (`type: custom:house-view-card`).
4. Open ⚙ in the card (administrators only) to import your plan (Sweet Home 3D, IFC or SVG) or draw a simple one, then fetch the terrain (cartes.gouv.fr in France, worldwide open data elsewhere: see [Terrain sources by country](#terrain-sources-by-country)) or load a terrain `.json`.

The version of the card is printed in the browser console when it loads (`🏠 HOUSE VIEW v0.x.y`). Cleaning by rooms and the icon of the integration need Home Assistant 2026.3 or later.

The built card is not committed: `release.yml` builds it at each release and publishes `house_view.zip`, which the Marketplace installs. For development: `cd card && npm install && npm run build`. A card built again (or a release that only changes the card) is served at the next refresh of the browser, without restarting Home Assistant: the dashboards load a small loader that names the bundle by its fingerprint of the moment, and the open pages are told (a reload button, or an automatic reload with `auto_reload`). A change in the Python of the integration still needs a restart.

## Card configuration

The options are set in the visual editor of the card (edit the dashboard, then *Edit* on the card), in four sections: time and weather, display, lights, robot vacuum. The plan, the terrain and everything placed in the view are set in the card itself (✎ and ⚙). In YAML:

```yaml
type: custom:house-view-card
home: 01JXYZ…                         # optional, several homes: the entry shown (chosen in the visual editor); the first one by default
weather_entity: weather.home          # live weather (optional)
rain_entity: binary_sensor.rain       # optional: rain detector or rain rate sensor (mm/h) of your weather station
wind_speed_entity: sensor.wind_speed   # optional: wind speed sensor (weather station or internet weather service)
wind_bearing_entity: sensor.wind_dir  # optional: wind direction sensor (degrees or compass points)
temperature_entity: sensor.garden_temp  # optional: outdoor thermometer (it takes over the temperature of the weather entity)
mode: live                            # live (real time) | simulation (time / date / weather sliders)
view: Vue générale                    # starting view (optional): the name shown on its button
show_views: true                      # camera view buttons
show_levels: true                     # roof / level buttons (+ 🌡 when room temperatures are known)
tap_action: zoom                      # tap on a room: zoom (second tap = lights) | toggle_lights | none
show_entities: true                   # entities placed in the editor
show_alarms: true                     # central alarm badge (top right)
show_airing: true                     # airing alerts of Window Airing, on the windows
show_alarm_banner: true               # banner for the critical alarms
co2_alarm: 1500                       # CO₂ (ppm) over which a room is a critical alarm (0: never)
room_alarm_blink: true                # the floor of a room in alarm flashes red
room_panel: true                      # zoomed on a room: switch the whole room, its entities by kind
room_power_domains: [light]           # what the button of the room switches (light, switch, fan, media_player, climate, cover)
show_people: true                     # followed objects (phones, keys…) and pets
show_frigate: true                    # people and animals seen by Frigate, at their place on the plan
show_radar: true                      # targets of the presence radars placed in the editor
show_ble: true                        # equipment to find again located by the Bluetooth scanners
show_festive: true                    # decorations of the feasts: Christmas, Halloween, Easter, fireworks
vacuum_entity: vacuum.robot           # optional: the first vacuum.* found by default
vacuum_poll: 15                       # seconds between two position readings (Roborock: cloud action, min 5)
vacuum_show_floor: false              # true = while cleaning, show the floor of the robot from above
vacuum_rate: 1                        # m²/min, for the estimated path of a robot without position
vacuum_progress_entity: sensor.xxx    # optional: progress (%); found automatically for Roborock
movable_camera: true                  # movable camera (orbit, zoom, pan); false = fixed on the views
touch_gestures: orbit                 # touch screen: orbit = one finger turns, two move and zoom | map = one finger moves, two zoom, turn and tilt
height: fill                          # fill (screen height below the top of the card) | aspect (16/10) | 600 | "70vh"
min_height: 320                       # minimum height in fill mode (px)
fps_cap: 30                           # frames per second limit (wall screens, tablets)
quality: auto                         # auto (lighter while the camera moves if the display is slow) | low (Raspberry Pi, wall tablet) | high (never lightened)
keep_scene: 10                        # minutes the scene stays ready once the card left the screen (another dashboard): coming back is immediate; 0 = released at once
auto_reload: false                    # true = the page reloads by itself when the card is updated (wall display); otherwise a button offers it
year_seconds: 10                      # 📅 button: plays the seasons of a whole year in this many seconds (5 to 60)
toolbar_buttons: [preview]            # tools kept in the toolbar (find, voice, energy, replay, summary, network, guest, preview, year, camera, sim, edit, setup); the others are in the ⋮ menu
hide_menu: false                      # true: no ⋮ menu for the users who are not administrators (wall screen)
adaptive_resolution: true             # the still picture follows the measured frame rate (not in high quality)
max_pixel_ratio: 0.75                 # cap of the resolution (pixels per screen pixel), e.g. on a wall tablet
show_fps: false                       # frame rate, resolution and browser id in a corner of the view
allow_edit: true                      # false: no editor ✎ nor setup ⚙, even for administrators (view only)
hidden_tools: [demo]                  # tools taken out of the toolbar and of the ⋮ menu (find, voice, energy, replay, summary, network, guest, preview, year, camera, sim, demo, edit, setup)
browsers:                             # options per browser: id (or pattern with *) → options; name a browser with ?browser_id=… in the address or in the card editor
  "tablette-*": { allow_edit: false, max_pixel_ratio: 0.75, hidden_tools: [year, demo] }
guest_mode: false                     # true: always in guest mode (tablet of the guest room)
guest_allow: [lights, covers, climate, media, scenes]  # what a guest may switch (also switches, vacuum)
kiosk_idle: 0                         # wall tablet: back to the view of the card after this many seconds without a touch (0: never)
kiosk_orbit: false                    # once idle, turn slowly around the house
night_dim: 0                          # dim the view at night (%), once idle; a touch lights it up again
night_from: "22:00"                   # night from… to… (left out: from sunset to sunrise)
night_to: "07:00"
light_entities: [light.living, ...]   # optional: restricts the lights taken into account
```

## Live view

- **Toolbar** (top right): the alarm badge, the robot vacuums and the ⋮ menu, which holds the occasional tools (season / weather / time preview, simulate a year, camera lock, simulation, demo) and, for administrators, the editor ✎ and the setup ⚙. The option `toolbar_buttons` keeps some of them in the toolbar; `hide_menu` hides the menu from the users who are not administrators.
- **Latitude, longitude, time zone**: those of the home (set when it is added; the Home Assistant configuration by default). The seasons of the vegetation and of the grass follow the climate of the latitude: four seasons in temperate lands; from 50° toward the poles, a winter that grows longer and a short summer (still winter at the end of April at 68°); between the tropics, no winter but a wet and a dry season (the trees keep their leaves, the grass yellows a little in the dry season, less near the equator), which the season preview offers instead of the four seasons. Everything is reversed in the southern hemisphere.
- **Rooms ↔ areas**: a room of the plan is linked to the Home Assistant area of the same name (accents and case ignored). ⚙ lists the rooms without a matching area; ✎ → *Rooms ↔ Home Assistant areas* lets you pick another area, or none, room by room.
- **Lights**: state, colour and brightness of the `light.*` entities of the area of each room.
- **Weather**: the weather entity `weather_entity` decides the weather shown: rain (`rainy`, `pouring`, `hail`), snow (`snowy`, `snowy-rainy`), thunderstorm (`lightning`, `lightning-rainy`), fog, clouds; its temperature, wind and cloud cover are used when provided. With `rain_entity` (a rain detector `binary_sensor`, or a rain rate sensor in mm/h), the rain follows what really falls at your place: rain on the sensor → rain, heavier or lighter with the measured rate; the weather service says rain but the sensor is dry → overcast sky without rain (thunderstorm: lightning without rain). Snow and thunderstorms stay with the weather service, since a rain gauge cannot tell them apart; a cumulated amount ("rain today" in mm) is ignored, as it does not say whether it is raining now.
- **Wind and rain intensity**: rain and snow fall at a slant when the wind blows, leaning the way it blows: the stronger the wind, the more they lean (calm → vertical, 60 km/h and more → about 50°). The direction follows the north of the plan, so a west wind pushes the rain toward the east side of your house. Wind speed and direction come from the weather entity (`wind_speed`, `wind_bearing`), or from sensors of your own with `wind_speed_entity` (km/h, m/s, mph, kn, ft/s, Beaufort) and `wind_bearing_entity` (degrees, or compass points such as `NW`): a weather station, or the sensors of an internet weather service. The amount of rain sets how the rain looks: a drizzle is sparse, slow and short, a downpour dense, fast and long. It comes from the rate of `rain_entity` (mm/h; 8 mm/h and more is a downpour), else from the weather entity (`pouring` is heavier than `rainy`). A sensor that is unavailable leaves the weather entity in charge.
- **Frost on the water**: a pond or a pool freezes over when it has stayed under −2 °C for two days, and thaws when it turns mild again; one cold night is not enough. The view reads the temperatures of the last seven days kept by Home Assistant: those of `temperature_entity`, a thermometer of your own in the garden, else those of the weather entity. Under the ice nothing moves — the water, a waterfall, the fish lying on the bottom — and an aerator that runs keeps a hole of open water. A spa is kept warm and never freezes.
- **Zoom on a room**: a tap zooms on the room (roof and upper floors hidden); a second tap on the same room toggles its lights; *← room* goes back to the previous view.
- **Preview** (weather button): forces a season (spring, summer, autumn, winter), a weather (clear, cloudy, rain, thunderstorm, snow, fog) or a moment (morning, noon, dusk, night), which can be combined; back to live with the *Preview … ✕* button, or automatically after 3 minutes. In simulation mode these are shortcuts to the sliders.
- **Camera**: the button at the top right unlocks or locks the camera without touching the configuration.
- **Temperatures**: the temperature sensor of the area (set on the area in Home Assistant), else the first `sensor.*` with `device_class: temperature` of the area; shown on hover and as a layer (🌡).
- **Simulation mode**: ☀ opens time (with playback), date, weather preset, clouds, precipitation, wind (strength and direction), temperature, snow and ice on the basins.
- **Roads**: drawn as asphalt on the relief (can be switched off in ⚙).
- **Performance**: rendering stops when the card is not visible; the light volumes are only rebuilt when a useful state changes.

## Robot vacuum

- **Cleaning by rooms**: when a `vacuum.*` entity exists, its icon appears at the top right. A tap opens the room selection (the floor of the robot is shown from above): each room tapped, when linked to an area, is highlighted, then *Clean* calls `vacuum.clean_area` with the chosen areas (generic action of Home Assistant 2026.3+; the mapping between the rooms of the robot and the areas is done once in the settings of the vacuum entity). *Start*, *Pause* and *Dock* too.
- **Following the cleaning** (✎ → *Robot vacuum*): a 3D robot (colour of your choice, white by default) moves on the plan, the room being cleaned is tinted (colour of your choice) with its percentage, the rooms still to come are tinted lighter, a finished room sparkles for one minute, and a circular gauge around the robot icon gives the overall progress. On an error (`error`), the room and the robot blink red with a ⚠ sign.
- **Dock**: *Place the dock*, then tap the floor; it is the reference point between the map of the robot and the plan. Its **direction** is set in degrees (0° = facing the top of the plan, 90° to the right, the default), by quarter turns (⟲ / ⟳) or with *Aim with a tap*: tap in front of the dock, where the robot comes out. The idle robot parks in front of the dock, facing the same way.
- **Robot position**: *Roborock* (official action `roborock.get_vacuum_current_position`, dock at 25500 / 25500; it goes through the cloud, hence one reading every `vacuum_poll` seconds, slowed down after an error), *attributes of an entity* (`vacuum_position {x, y}` and `charger`, as map extractors provide), or *none*: the robot then follows an estimated path (back and forth, room by room), marked "estimated position".
- **Calibration**: rotation, mirror and scale; *Calibrate with a tap* computes the rotation when you tap the real position of the robot once out of its dock; *remember* stores the coordinates of the dock for other brands.
- **Lining up with the map of the robot**: *Show the map of the robot over the plan* lays the picture the robot draws of the floor (an `image.*` or `camera.*` entity of its device) over the floor of the dock, half transparent, the floors above being hidden. The dock is the fixed point: turn the picture with the rotation slider until its walls follow those of the plan; the rotation found is the one applied to the robot. When the entity gives `calibration_points` (map extractors, *Roborock Custom Map*), the picture places itself. Otherwise (image entities of the official Roborock integration), tap where the picture draws the dock (*The dock is here on the map*), move it by steps of 5 cm, and set the size of a pixel if the rooms are too large or too small (12.5 mm by default for Roborock, 50 mm otherwise).
- **Percentage of a room**: share of the floor covered by the robot (estimate: 80 % of the floor is assumed reachable); the overall progress comes from the sensor of the robot when there is one (Roborock: `cleaning_progress`).
- **View the rooms are picked from**: the view the map goes to when the button of the robot is tapped — from above, rooms are easier to pick — coming back where it stood once the choice is made; left unset, the camera does not move.
- *Test the animation* plays an accelerated cleaning (with or without an error) without starting the robot.
- **Several robots**: each `vacuum.*` has its own button in the toolbar, its own room selection and its own 3D robot, path and room colours. In ✎ → *Robot vacuum*, the *Robot* list chooses the one being set up (dock, position, calibration, map are kept per robot); *Show this robot* hides one from the view and the toolbar (a robot of another home, for example).

## Catalog: trees and objects

The trees and the pieces of furniture are not built into the card: they come from the [house catalog](https://github.com/Elwinmage/house-catalog), where adding a species or an object is a pull request, not a new version of this integration.

- **Trees**: each species has up to four renderings, one per season: colour and density of the foliage, blossom, fruits, leaves on the ground. The view blends from one season to the next, day after day (oak, pine, yew, cherry tree and apricot tree to start with, then Japanese cherry, elder, apple, pear, eucalyptus and weeping willow, then date, Canary Island date and coconut palms, silver fir and Norway spruce). A species can have colour **varieties** (red, yellow or green apples), offered as `Apple tree - Gala (red)` in the planting list. They are the species offered when you plant a tree in the editor, within the heights the catalog gives. The list is searched by typing a few letters: of the name, whatever the case and the accents, of the botanical name or of the name in another language. The plants of the water are species too: the **water lily**, whose leaves lie on the water, and the **lotus**, held over it on its stalks. They are planted on the water of a basin, as wide as you like and with a blossom of the colour you choose (any tree in blossom can take a colour of its own the same way), and they follow the seasons: nothing in winter, out of the water and growing in spring, in bloom in summer, shrinking back in autumn. While the view is edited they are drawn as in summer, full grown and in blossom, whatever the season (see-through when the season shows nothing of them): their place, their spread and the colour of their blossom can be chosen in winter as well.
- **Objects**: a piece of furniture of the plan whose name holds a keyword of a catalog object (`Chaise`, `Chair`, `Stuhl`…) is drawn with it, at the place and size of the piece, instead of a plain box; when the plan gives the piece a colour, the object takes it on its tinted parts. Likewise a plant of the plan named after a tree of the catalog (`Cerisier`, `Yew`) is drawn as that tree.
- **Fish**: the fish of the ponds (koi carp to start with), each with its colour varieties; the card draws them itself, seen from above.
- **Paths, terraces, walls and fences**: what a path or a terrace is covered with, what a low wall is faced and capped with and the kinds of fences are entries of the catalog too. Each one is a painted surface described by a few numbers (colour, grain, size of the boards, tiles or stones, joints) that the card paints itself, so a covering, a facing or a fence added to the catalog is offered in the editor with its picture, without updating the card. The card keeps a few of its own to work before the catalog is read.
- **Updates**: the integration downloads the catalog from GitHub in the background (the card never calls the network) and works offline with the copy it ships. The device *House view catalog* has an update entity per section (trees, objects, pond fish, paths, terraces, walls, fences), an *Automatic update* switch (on by default) and an *Update now* button.
- **Your own entries**: with the [catalog editor](https://github.com/Elwinmage/catalog-editor), a tree or an object you save is used by the view at once, before (or without) proposing it to the catalog.

## Editor (✎)

For administrators. The editor is a menu of sections: a section opens in its own window over the menu, and an item of a list (a watering line, a zone, an entity of the general panel, a door…) opens its editing window over the section; the arrow ← of a window goes back to the one underneath. The cross ✕, always in sight at the top of the menu and of every window, closes the editor at once. Opened while zoomed on a room, a pool or a pond, the editor goes straight to it: the layer of entities of the room, the settings of the pool or pond. Everything is saved in the edits file, apart from the plan and the terrain; Escape cancels the drawing in progress.

- **Placed entities** (sensors, lights, switches, selects…): placed with a tap, then moved by dragging their label (editor open). Fixed to the floor (default: the label stays in its room whatever the angle), to a wall (room side, hidden when the wall is seen from behind) or free in height; a label hidden by an upper floor or the roof is not shown, except a label *shown over the roof*; while *Placed entities* is open in the editor, every label shows (dimmed when the house hides it), so an entity can be placed and dragged anywhere, rooms included. Badge (icon + value) or icon only; colour, label, icon (Home Assistant icon picker with preview); shown in the general view (always, or on the view of its floor; *Shown over the roof* lets the temperature of a room be read from afar); an entity of a room can also be ticked *Shown in the general view too*, and it then stays visible outside the zoom; tap = more-info, toggle or nothing. In the editor the list is folded: only the chosen entity is unfolded. Entities are chosen from those of the current room, grouped by device (the whole house one tick away, with a search); icons are shown while one types their name. The mount can also be **the roof**: the label is stuck to the slope, follows it and is hidden with the roof in a cut-away view. Or **the screen** (*On the screen (HUD)*): the label then holds a place of the view rather than a place of the plan and stays there whatever the camera does, like a chip of the general panel but placed freely — dragged with the editor open or typed in percent, always whole inside the view, in the general view or in the view of its room only; with *New entities* set to *On the screen (HUD)*, the entities added go straight there. A **link badge** (*Add a link*) carries no entity at all: placed and drawn like the others, its tap opens a dashboard or an address full screen, or any Lovelace card (as a link of the clickable zones does); its label and its icon are optional (no label: the icon alone, such as `mdi:lightning-bolt` on the *Energy* page to reach it from the view). A placed entity can do the same with tap = *Open the link*: the badge then shows its value and the tap goes to the dashboard.
- **General panel** (left, under the level buttons): sensors and actuators of the whole house (outdoor temperature, alarm panel…), in the order chosen, with their label and icon; a tap toggles what can be toggled and opens the dialog of the others (or as chosen: toggle, dialog, nothing).
- **Alarms**: a badge at the top right, green with a tick when all is well, red with a bell and the count in brackets when alarms are raised; a tap opens their list (tap one = its dialog). Found automatically: problem, smoke, gas, carbon monoxide, water leak, heat, cold and tamper sensors and triggered alarm panels (reeftank alarms included); entities can be added by hand, and an alarm can be left out from the list itself (bell crossed out) or from the editor. Each room with raised alarms (room linked to a Home Assistant area) also shows a red bell with their count; a tap opens the list of that room (*All* goes back to the whole house); these room badges can be switched off in the editor. Option `show_alarms`.
- **Airing alerts** (with the [Window Airing](https://github.com/Elwinmage/ha-window-airing) integration): the window to close flashes red, under a red open-window pictogram (a rain one for a window open in the rain); a tap on the pictogram opens the room sensor of the integration. Each room names its windows; with a version of Window Airing that does not yet, every open window of the room in alert is shown. These alerts are not counted on the alarm badge (`show_airing: false` hides them, and gives the rain alert back to the badge).
- **Clickable zones**: a media player on a piece of furniture of the plan (tap it in the editor) or on a rectangle laid on a wall or a floor; an aquarium of reeftank on a rectangle at the size of the tank (its front on a wall, its top on a floor). A tap opens the player, or the view of the aquarium of ha-reef-card in a window; the rectangle of an aquarium shows that view live, fish moving (option per zone), in the view of the aquarium chosen for the zone (its default view otherwise). While placing, the wall or floor under the pointer is lit and the rectangle drawn on it; a zone is moved by dragging it on its surface. Width, height, height of the centre (wall) or rotation (floor) can be adjusted. A **link** (*Add a link*) opens one of three things. A **dashboard** of Home Assistant, picked in the list of the dashboards and then among its views: the view opens over the whole window, without the menu of Home Assistant, under a bar with a back arrow and the tabs of the dashboard. Its cards work as they do there, a card that leads to another view of a dashboard stays in that window, and the back of the browser or of a phone closes it like the arrow. A dashboard that Home Assistant generates by itself (*Overview*, a built-in strategy) and the other pages (*Energy*, *Settings*, a path typed by hand) are opened by Home Assistant, with its menu. An **address** (`https://…`, `http://…`, or a path of the server such as `/local/plan.html`) opens the same way, full screen in a frame under the back arrow, with a button that opens it in a tab for the pages that refuse to be framed; a plain `http` address cannot be shown inside a Home Assistant opened in `https` (the browser blocks it), and the tab is offered instead. Or any **Lovelace card** (its configuration as JSON, e.g. `{"type": "picture-entity", "entity": "camera.garden"}`), in a window over the view. On a rectangle the link shows as a tile with its icon and name (icon and tile optional). The links set with an earlier version keep working: the path of a dashboard opens it this way, a full address opens as an address.
- **Appliances**: a 3D printer, a washing machine or a dishwasher placed on the floor, with what says its state, its progress, the time it has left and its problems — found by themselves for a printer, from Moonraker, OctoPrint, Bambu Lab or PrusaLink — the cameras watching it, and how long the finished piece stays on the plate. A machine can stand on the floor or be lifted onto a piece of furniture.
- **Vehicles**: a car parked with one tap, with its silhouette (city car, hatchback, saloon, estate, SUV, coupé, convertible — the `vehicles` section of the catalog), its colour and what says its presence, its problems, its fuel or its battery with an alert level, its lights, its locking and its roof — found by themselves from a single entity, by their names for BavarianData (BMW), by their kind for any other integration.
- **Cameras**: a camera placed like a label, with the entities that say what it sees — filled in by themselves when their names follow the one of the camera, as Frigate names them — and how long a detection stays shown. A tap opens its stream, with a button to fill the screen. A light of the place can be linked, switched on by itself at night and switched by hand from the window.
- **Solar panels**: a field of panels placed with a tap on a roof face, which holds it with its slope, then set as a grid — rows, columns, gap, turn on the roof, module standing or lying down — among the common module formats with their nominal power. A place of the grid can be left empty (a chimney, a roof window), and every panel is linked to the power sensor of its microinverter, by hand or by its serial number. *Import from Enphase* reads the layout drawn in Enlighten — the gateway itself keeps none — and fills the grid with its rows, its columns and the serial number of every panel; the Enlighten account goes in the options of the integration, and nothing is read without being asked for. The editor shows the slope and the direction the panels look; in the view a tap on a panel opens its sensor. The module formats come from the house catalog (`solar` section): the generic ones, and any named model added to the catalog. A field can also be given the **production of the whole field**, for panels with no sensor of their own (one inverter for the string, no Enphase), and a field laid on a roof is dragged by one of its panels, as many fields per roof face as wanted. What each panel gives can be **written on it in the view**, and the search by serial number looks for the microinverter first, then the module, keeping the entity that reads a power. A long press on a field in the view turns what is written round: nothing, the power now, the energy of the day — which Home Assistant leaves switched off and a button of the editor asks for.
- **Placed lights**: a placed `light.*` becomes a light source at that spot of the room (spot, pendant, lamp, strip or invisible; height and reach adjustable; on a wall: a wall lamp at the height tapped), driven by its own state and colour. The other lights of the area keep lighting the whole room.
- **Entities of a room**: zoomed on a room, only the entities of that room show; those of the general view disappear (the robot vacuum still moves if it is there). In the editor, a tap on a room zooms on it and the editing becomes that of the room (red banner at the top): the entities added then are placed on its floor, on a wall or in the air, and belong to that room only. They disappear when another room is chosen or back to the general view. An entity of the general view standing in a room moves into that room with its *Its room only* setting.
- **Doors and windows** (*Doors and windows*): the openings of the plan (Sweet Home 3D, IFC), listed by level and room, or picked with a tap on the view (the opening under the pointer is lit). Each can be linked to an open / closed sensor (`binary_sensor`), a motorised opener (`cover` of the window) and, for windows and patio doors, a roller shutter (`cover`). A room with a single window is linked on its own to the window sensor, the opener and the shutter of its area when there is one of each; a room with a single door to its door sensor; a link set by hand wins, and an automatic link can be removed. In the view the casements (one, two past 1.10 m) open inward, a patio door slides, a door leaf turns (an inner door gets its leaf once linked), and the roller shutter comes down on the outer face to the position of the `cover` (`current_position`, smoothly). In the view, a **tap on a window or a door** opens or closes its roller shutter — failing that the motorised opener or the garage door — and a **long press** (half a second) opens the more-info dialog of that entity, or of the open / closed sensor when nothing moves. With nothing linked to move, the tap goes to the room behind the opening, which zooms as usual.
- **Rooms** (*Rooms*): beside the Home Assistant area of each room, the windows, doors and garage doors it holds are listed under its name; a tap opens the very editor described below, so a room is set up without leaving it. Hovering one lights it on the view. A tap on a room of the view zooms on it and the editor follows: *Place entities* — where that tap lands — lists the openings of the room under its entities, and *Rooms* and *Doors and windows* work on that room alone, until you come back to the whole view.
- **Garage doors** (same panel): a wide door of the plan, one named after a garage or one in a room called a garage is read as a garage door, and any opening can be made one (or unmade) with a tick. Six ways of opening are offered and shown: **sectional** (the panels run up the rails and lie flat under the ceiling), **up-and-over** (one rigid panel swinging out), **roller** (a curtain winding into its drum), **side-hinged** (two leaves opening outward), **sliding** (one panel along the inner wall) and **folding** (narrow panels gathering to one side). It follows its motor — a `cover` of device class `garage`, position included — or its `binary_sensor`, and a garage whose area holds a single one of each is linked on its own. The travel takes about eleven seconds, as it does at home; a door linked to nothing simply stays closed. *Try the animation* holds it open while the editor is on, whatever its entity says, to watch it move and compare the six ways. Several garages, several doors.
- **Pools and ponds** (*Pools and ponds*): drawn from above, as a rectangle (two opposite corners) or a free shape (point by point, *Finish*), with a name, a water colour and a depth (0.2 to 6 m). The ground is dug: a pool has vertical walls, a flat bottom and a coping, a pond a sloping bottom and a pebble bank; the ground around is levelled and the water moves. A cleaning robot can be linked to an entity (`binary_sensor`, `switch`, `input_boolean`, `vacuum`, `light`, `fan`, `sensor`, or any other entity typed by its id): it travels the bottom while it is on, and stays parked otherwise. **Lamps** can be sunk in the wall of a side (place along the side, depth, one entity each): a coloured light gives its own colour, a plug the colour chosen in the editor, and the lamps that are on tint the water and the basin, all the more at night. One or several **waterfalls** can pour into the basin: each one has a side and a place along it, the **length** of its sheet, the **height** it falls from, and a **colour**; the water streams down and foams where it lands. Left without an entity it pours all the time, linked to a pump it pours while that pump runs. **Aerators** bubble in the water: *＋ Aerator*, then a tap on the water lays its air stone on the bottom, and its point is dragged in the view like a corner of the basin. Linked to the plug of its air pump (or to anything that tells the pump runs), it bubbles while that entity is on, and a tap on its bubbles in the view switches it on or off. A **roller cover** unrolls its slats over the water from a side, with its roller on the deck or sunk in the water, following a `cover` (its position) or anything that says open or closed; a tap on the sheet in the view opens or closes it. With the cover rolled up, the roller answers the tap. A pool or a pond counts as a **room**: a tap zooms the camera on it (view savable like a room's), entities and links can be placed in it (layer of the room), and it can be linked to a Home Assistant area (by name or in the area mapping). Opening the editor while zoomed on it lands on its placed entities, as for a room; its settings stay in *Pools and ponds*, unfolded on it. The pool of the imported plan stays as it is. A pond can hold **islands** (drawn like the outline: the ground stays a little above the water, with a pebble bank; trees and entities go on them) and **fish** of the house catalog: groups of a fish (koi carp to start with), a variety (kohaku red and white, benigoi red, yamabuki ogon yellow, showa…) or colours of one's own (body, patches, pattern, shiny scales), a count and a size: 3 red, 1 red and white, 2 yellow is three groups. Each fish has a robe of its own, wanders in the water around the islands, takes the colour of the water the deeper it is, and goes down to the bottom when the water is cold: lively all summer, the fish hardly move all winter.
- **Saved views**: in the editor, the *Views* section lists the general views and then the rooms; 📷 next to a name makes the current camera its default view, ↺ puts the original one back, and ✎ renames a general view — left unnamed, the views of the plan follow the language of the interface. For a room, zoom on it first: a tap on that room then opens this view instead of the automatic zoom.
- **Fences** (*Fences*): each side has its type (mesh, wood, rendered, stone or brick wall, wrought iron, rigid panels, picket fence, reed screen, composite slats, gabions, nine hedges by species — cherry laurel, thuja, Leyland cypress, hornbeam, photinia, privet, bamboo, box, mixed country hedge — or open where there is no fence) and its height. The types come from the [house catalog](https://github.com/Elwinmage/house-catalog) (a stone wall, a brick wall and a picket fence came with it): the palette shows a picture of each one beside the colour that marks its sides on the view while the fence is edited, and a wire mesh, a welded panel or a railing is drawn with its wires or bars, a wooden or stone fence with its boards or stones. Two ways to create one: *Fence from the cadastre* (the parcels of the house are preselected, tap to add or remove the neighbouring parcels of the same property; the outline of the whole is fenced) or *Draw a fence* (successive taps, the "Dessus" top view is recommended; each side takes the type chosen in the palette, one colour per type). *Edit the sides*: change the type of a side with a tap, cut a side in two (one part as a wall, the other as mesh), remove a point. A **wall** or a **brick wall** can carry a **coping** (flat stones, bricks on edge, tiles, slate, folded sheet…), in its own colour or yours: it is chosen in the palette, under the height, and laid side by side like the type; it covers the corner between two capped sides and juts out a little past the ends of the wall.
- **Gates** (*Gates*): *Add a gate*, then tap a fence where it goes: the fence opens up under it by itself. Any number of gates, on any fence; *Move* then a tap on another spot slides one, *Delete* removes it (the fence closes again). Settings: opening (swing with 1 or 2 leaves, sliding with 1 or 2 leaves), fill (bars, solid, mixed), top (straight or arched), width, height, colour, pillars, **the side of the fence it opens toward** and, for one leaf, the end where it is hinged or slides. A `cover` (position) or a `binary_sensor` (on = open) moves it, in 6 s; *Try the animation* shows it open without any entity.
- **Flower beds** (*Flower beds*): draw an area point by point, then choose the **number of flowers** and a **list of colours with weights** (3 red for 1 white gives three red flowers for each white one). The flowers are planted at random but always the same way (*Plant again* draws another); the bloom follows the season: none in winter, three quarters in spring, all in summer, a third in autumn.
- **Drives and paths** (*Drives and paths*): *Draw a drive or path*, then tap along the middle of it; the strip is rounded through the points and follows the relief. Choose its **width** and what it is **made of**, with or without **kerbs**: an unbroken surface (asphalt, gravel, concrete, pavers, large slabs, old cobbles, brick, decking in plain or exotic wood, bark, self-binding gravel, pebbles, crushed slate, a grass track with wheel ruts) or elements set one after another with the ground showing between them (stepping stones, landscape sleepers, log rounds, spaced slabs). The list comes from the [house catalog](https://github.com/Elwinmage/house-catalog), so a kind added there shows up here without updating the card; *Extend* goes on from its last point, *Draw again* starts it over. Snow and rain cover it like the roads. A path drawn along a retaining wall stops at the face of the wall: what its width takes past the line of the wall is cut off, and an end drawn a little through a wall stops there, so the strip never climbs the wall. Tick *As a flight of steps* to turn a path into **outdoor steps**: the steps climb from the ground at the first point of the line to the ground at the last one, in as many steps as the height calls for (16 cm each) or in the number you type, with the surface of the path on the treads and a cheek wall on each side. The ground is opened under the flight, which digs into a bank or stands in front of a wall, and a retaining wall it goes through is cut there. The steps are counted from what one walks on at each end — the top of a terrace as well as the ground — and the top tread goes on 30 cm as a landing, which covers the thickness of a wall the flight ends on.
- **Terraces** (*Terraces*): *Draw a terrace* as a **rectangle** (two opposite corners) or a **free shape** (point by point, *Finish*). A terrace is a flat slab with a thickness, laid at an altitude you can change: the ground is levelled under it and blends back to the relief over the distance you give, and a pool drawn inside it is cut out of it. Choose its **covering** from pictures (wood, exotic wood or composite decking, porcelain, beige or terracotta tiles, travertine or slate paving, crazy paving, block paving, concrete slab, or a plain colour), a **colour** of your own over it (the grain and the joints stay) and the **laying direction** of the boards or tiles. The outline stays editable: ✥ *Move* drags a point or the whole terrace, *Add a point* and *Remove a point* work with a tap on a side or on a point, a rectangle takes a length, a width and an orientation typed in, and *Draw the outline again* starts it over. The coverings come from the [house catalog](https://github.com/Elwinmage/house-catalog); snow and rain cover a terrace like a path.
- **Watering** (*Watering*):
  - **Drip lines**: one line per valve (`switch`, `valve`, `input_boolean`), drawn point by point and rounded when rendered; black, brown, green or hidden pipe. When the valve is open the line turns blue, glints run along it, a drop swells and shrinks in a loop under each emitter (30 cm apart by default, slightly out of step from one emitter to the next: the line twinkles) and a wet spot grows until it forms a strip. The width of the spot follows the Schwartzman & Zur (1986) model, from the emitter flow, the opening time and the soil type; it fades within 30 minutes after closing.
  - **Sprinklers**: one circuit per valve, with one or several sprinklers (catalogue model: Hunter Pro-Spray PSU-04 8A to 17A, SRM-04, PGJ-04, PGP Ultra, MP Rotator, or generic; minimum / maximum distance, direction and angle prefilled and editable; *Aim* with a tap). When the valve is open the estimated watered sector is shown and the jet is animated (sweeping for a rotor, fan for a spray nozzle). The models are those of the house catalog (section `sprinklers`): adding one is a pull request there, not a new release of the card.
  - *Test the animation* plays 30 seconds of accelerated watering (30 s = 1 h 30) on every line and circuit, without opening any valve: the wet spot grows, the jets turn, then everything goes back to the real state. The *Test* button of a line or a circuit does the same for it alone; closing the editor stops the test.
- **Roofs** (*Roofs*): a roof too intricate to draw in the plan (hips, valleys, several slopes) is read from the surface model of the terrain, where the source provides one (IGN LiDAR HD in France). Give its outline seen from above — *Draw the outline of a roof* point by point, *Take the outline of the house (plan)* for the outer face of the walls pushed out by the **eaves** you give (where the walls step back under the roof — an entrance set in the facade, a porch — the outline goes straight across, as the roof does), or *Take the outline of the building (map)*, widened to the walls of the plan where they stand out of it — and the card finds the slopes inside it: each one is a plane fitted on what was measured, their limits are the lines where two planes cross (ridges, hips, valleys), and the roof is cut exactly on the outline. The panel tells how many slopes were found, their mean pitch and the height of the ridge above the edges. The points of the outline are dragged in the view, added or removed, so the roof can cover a part of the house only: the roof of the plan gives way where they cover more than half of it and stays everywhere else (a flat roof over a terrace, say). A plan that carries no roof at all is given one over its top storey; *Automatic roof of the plan* leaves it out when the roofs read from the terrain are enough. The roof stands at the height that was measured, the walls where the plan puts them: under the roof the walls are carried up to it, so that it never floats over them, and where it oversails them its sides come down to the top of the walls — *Open sides (carport)* leaves them open, for a carport or the front of a porch; *Seat on the walls* brings it down onto the highest of them, and *Height correction* adjusts it by hand; the colour is the one of the plan unless you pick another one. It is shown, hidden, covered with snow and wet by the rain with the rest of the roof. Several roofs at different heights in one outline — a storey over a wing, a lean-to — are read apart, one entry each — each with the outline of what it covers, which is its own: its points are dragged, added, removed and *Bring square* gives back its right angles without touching the others — and the lower one is carried under the eaves of the higher; what is not a roof of the house is not read at all (the crown of a tree over it, a carport the plan knows nothing about). Where nothing can be read — a shed under the trees, an annex too small for the survey, a terrain without a surface model — the roof is drawn: choose its **shape** (flat, one, two or four slopes), its slope and the way it faces, and it stands by itself on the walls of the plan. An annex drawn as a level of its own (a shed, a pool house) gets one with a single tap: *Roof over “name of the level”*.
- **Ground corrections** (*Ground corrections*): redraw the relief where the LiDAR is wrong or where the garden was reshaped. *Select* outlines every correction already in place on the view, each with its name, and a tap on one selects it in the list below, ready to be adjusted, moved (✥) or deleted; a retaining wall also shows a short tick pointing at its high side. *Retaining wall* and *Platform* (a levelled area left bare: for a covered one, see *Terraces*) are drawn point by point, the segment still to close following the pointer with its length. A wall has a **facing** chosen from pictures (smooth render, roughcast, dry stone, dressed stone, rubble stone, irregular stones laid dry or pointed, brick, concrete blocks, shuttered concrete, timber sleepers, Corten steel, gabions — from the [house catalog](https://github.com/Elwinmage/house-catalog) — or the plain masonry), a colour of your own and, with *Top and foot differ between the start and the end*, altitudes of its own at its first point (A) and at its last one (B): the wall and the ground on each side then slope from one to the other. The three brushes (flatten to an altitude, raise / lower, smooth) show, before the click, the circle of their radius and the relief they would leave: green where the ground rises, orange where it falls, with the altitude read under the pointer and the change it would make. **Shift + wheel** over the view sizes the brush. *Terrain cross-section* draws the profile of the ground between two points (original DTM, corrected ground, surface model). A tool that draws one kind of correction shows the corrections of that kind alone, the others being in the way on a busy ground; *Shown on the view* brings them back, or keeps a single kind while they are picked. The corrections are applied in the order they were drawn: where two of them meet, the last one has the last word. A wall has no hold on the ground behind another wall, the blend around a platform stops at a wall — and when the outline of a platform, drawn along a wall by hand, goes a little past its line, that strip is left to the wall — and the earth never comes up through a terrace, except on the high side of a wall standing on it (a planter). A wall is capped with the **coping** of its facing, when it has one, or with one of your choice (*Coping of the wall*): none, stone slabs, bricks on edge, terracotta tiles, a concrete capping, slate, a timber board, or a folded aluminium, zinc or Corten sheet — from the house catalog —, in a colour of your own.
- **Moving points**: the points of what is being edited — the path, terrace, flower bed, drip line, pool or ground correction unfolded in its section, the fence whose sides are being edited — show as dots in the view and are **dragged right away**, without a tool to pick first; a tap on a point still goes to the tool in use (remove a point, change a side). *✥ Move* adds the handle that moves the object as a whole, and the tap-then-tap mode for touch screens. *＋ Add a point* and *− Remove a point*, at the top of the section, put a point on the side clicked or take away the point clicked: on a path, a flower bed, a drip line, a pool (the ＋ and − beside an island for its own outline) or a ground correction. A fence and a terrace have their own tools for that.
- **Undo and redo**: **Ctrl+Z** undoes the last change made in the editor, whatever the section (a side of a fence, a point moved, a terrace deleted, a tree planted…), and **Ctrl+Y** (or Ctrl+Shift+Z) does it again; while a shape is being drawn, Ctrl+Z first takes back the last point. On a touch screen, the two arrows ↶ ↷ at the top of each window of the editor do the same. The simple plan builder has them too. In a field being typed in, Ctrl+Z stays the one of the field; the history starts afresh when the documents are read again (page reloaded, import, registration).
- **Other tools**: outdoor objects (hide, height, offset, rotation), levels of the plan (an annex drawn with its own walls — a shed, a plant room — put back on the terrain: height and east-west / north-south place, the rest of the plan left alone, with the ground under the annex and the height of its floor read out), pool level, trees (remove, add with species and height, undo, restore all), views.

## Setup (⚙)

- **Demo** (to film or present the view without showing your house or where it is; hidden by default, see *Show the demo* below): *Load the demo* adds a home "Démo" with a fictitious two-storey house (the Sweet Home 3D file `custom_components/house_view/demo/demo-maison.sh3d` can be opened and reworked), a terrain of three plateaus with an orchard, a pool, a pond, a fence, watering, a robot vacuum and shutters, at a fictitious place (45° N). Your homes are left alone. Its entities are simulated by the card (nothing is created in Home Assistant, and nothing of your home is shown): a scenario of the day, at 1 h every 2 s, opens and closes the shutters, switches the lights, waters at dawn, runs the vacuum in the morning and the pool robot in the afternoon, raises a water leak before dinner… The 🎬 button of the toolbar pauses it, sets the hour and triggers an event by hand (shutters, lights, vacuum, watering, robots, leak, smoke, forgotten window); a tap on a simulated entity switches it. *Reset the demo* puts it back as shipped, *Leave the demo* comes back to your home; the demo home can be removed like any other entry. Your real aquariums (reeftank) can still be placed in it. The files are generated by `npm run demo` in `card/`. The demo home starts empty and flat, to be filmed from the start: import `demo-maison.sh3d` (*Download demo-maison.sh3d* in ⚙) with *Import a .sh3d*, then *Fetch the terrain*: the fetch goes through its steps and brings the terrain of the demo, without any network access.
- **Plan**: *Import a plan* reads, in the browser, a Sweet Home 3D file (`.sh3d`), an IFC file (`.ifc`, BIM: ArchiCAD, Revit, FreeCAD, BlenderBIM: storeys, spaces, walls, doors and windows) or an SVG plan (`.svg`, as drawn for ha-floorplan or with Inkscape: each named shape is a room, an Inkscape layer a level; *Scale: SVG units per meter* corrects the size), and lists what was found. Without a plan file: *Create a simple plan* opens a builder of rectangular rooms, level by level (drag a room to move it, its handles to resize it, the edges stick to the neighbouring rooms; name and Home Assistant area, doors, windows and patio doors clicked on a wall with their width, height and sill; ceiling height per level, a new level copies the outline of the one below; roof automatic, gable or flat), the 3D view updating behind. *Plan from the robot's map* starts one from the rooms of a robot vacuum's map (map extractors listing `rooms`). An SVG of rectangles and the robot's rooms open in the simple plan, to add doors and windows. Each room gets a ceiling light lit by the lights of its area. The furniture of a Sweet Home 3D plan is drawn with its own 3D models (OBJ models of the file, kept light: a few thousand triangles at most, one colour per material, the mean colour of a texture), at its size, turned and mirrored like in the plan; *Furniture drawn with the 3D models of the plan* goes back to plain shapes.
- **Fetching the terrain** (*Terrain (DTM)*): the integration fetches the relief and its surroundings itself, around the coordinates of Home Assistant (editable). The source follows the country of the Home Assistant configuration (*Automatic*), or is forced in the form:
  - **France: cartes.gouv.fr (IGN)**: LiDAR HD ground at 0.5 m (RGE ALTI at 1 m otherwise), surface model (automatic registration, trees), buildings, roads and cadastre (BD TOPO, parcels), aerial photo or IGN map draped on the ground. When the IGN has no data for the place, the worldwide sources take over;
  - **World: Mapterhorn + OpenStreetMap**: relief from the [Mapterhorn](https://mapterhorn.com) tiles (open LiDAR of many countries, 30 m elsewhere; failing that, the coarser Terrain Tiles of Mapzen hosted by AWS), buildings and roads from OpenStreetMap. No surface model, cadastre or aerial photo: trees are placed with the editor, the fence is drawn by hand.

  In both cases: optional snapping to the nearest building (the location of Home Assistant is often approximate), automatic registration of the plan at the end, and the source shown under the form.
- **Corrected terrain**: ⚙ → *Edits file* → *Export the corrected terrain* saves the relief as the view shows it — the ground corrections of the editor, the levelling under the terraces and around the pools applied at every point of the grid — as a terrain file (`.json`, the format of *Load a terrain .json*), for another tool or as an archive. It comes on top of the export of the edits and of the GitHub backup, which are unchanged: the corrections stay in the edits, where they can still be moved or undone, and the file is marked so that the card warns you if it is loaded back as the terrain of a home (its corrections would be applied a second time). A step at a retaining wall is no sharper than the grid in it, and the basins themselves are not dug.
- **GitHub backup**: options of the integration, *GitHub backup* menu (private repository `owner/name`, fine-grained token with *Contents: read and write*, branch, folder); *Back up to GitHub* / *Restore from GitHub* buttons in ⚙. Only the changed files are committed; a public repository is refused (it holds the plan of your house). Nothing is ever sent or restored on its own: only when you press a button. An orange cloud in the toolbar (administrators) and a dot on *GitHub backup* show when the home differs from the backup, document by document (↻ compares again). *Backups…* lists the backups by date: *Restore* brings every document back as it was then (a document that backup did not hold is kept); a second click confirms.
- **Edit protection**: only Home Assistant administrators can change the view. To also avoid changes made by mistake (a shared screen left logged in with an administrator account), a password can be asked before the editor ✎ and the setup ⚙ open:
  - it is set in the options of the integration (Settings → Devices & services → House View → Configure → *Edit protection*): 4 characters or more, empty field to keep the current one, a checkbox to remove the protection. It is kept as a salted hash, never in clear text;
  - the card asks for it when ✎ or ⚙ opens (the pencil then carries a padlock), then again after 10 minutes without any change, after a page reload or a restart of Home Assistant. The 🔒 button at the top of the panel locks again at once;
  - the check is done by the integration: without a valid password every write is refused (HTTP code 423), even outside the card. After 5 wrong passwords you have to wait 1 minute;
  - forgotten password: change or remove it in the options of the integration;
  - looking at the view, zooming, driving the lights or the vacuum and the season / weather preview stay free.
- **Show the demo**: it is hidden by default. Integration options → *Demo* → uncheck *Hide the demo* to get the *Load the demo* section in the setup of the card (a demo home already loaded keeps its own buttons either way).

## Terrain sources by country

France uses the services of the IGN. Everywhere else the relief comes from [Mapterhorn](https://mapterhorn.com), which lays the open national LiDAR surveys over a global 30 m model, and the buildings and roads come from [OpenStreetMap](https://www.openstreetmap.org). The resolution given is the one announced by Mapterhorn in November 2026; it improves with each version of the project (up-to-date coverage map on mapterhorn.com).

| | Country | Relief | Buildings, roads | Cadastre, aerial photo | Tested |
|---|---|---|---|---|---|
| 🇫🇷 | France | IGN LiDAR HD 0.5 m (RGE ALTI 1 m otherwise) | IGN BD TOPO | IGN (parcels, aerial photo or map) | ✅ |
| 🇦🇹 | Austria | Mapterhorn: 1 m | OpenStreetMap | — | ❌ |
| 🇧🇪 | Belgium | Mapterhorn: 0.5 m (Wallonia) | OpenStreetMap | — | ❌ |
| 🇩🇰 | Denmark | Mapterhorn: 0.4 m | OpenStreetMap | — | ❌ |
| 🇪🇪 | Estonia | Mapterhorn: 1 m | OpenStreetMap | — | ❌ |
| 🇩🇪 | Germany | Mapterhorn: 0.25 m (Baden-Württemberg), 1 m (most states) | OpenStreetMap | — | ❌ |
| 🇮🇹 | Italy | Mapterhorn: LiDAR in Sicily and part of Sardinia | OpenStreetMap | — | ❌ |
| 🇱🇺 | Luxembourg | Mapterhorn: 0.5 m | OpenStreetMap | — | ❌ |
| 🇳🇱 | Netherlands | Mapterhorn: national LiDAR | OpenStreetMap | — | ❌ |
| 🇳🇴 | Norway | Mapterhorn: 1 m | OpenStreetMap | — | ❌ |
| 🇵🇱 | Poland | Mapterhorn: national LiDAR | OpenStreetMap | — | ❌ |
| 🇵🇹 | Portugal | Mapterhorn: 0.5 m (partial coverage) | OpenStreetMap | — | ❌ |
| 🇷🇴 | Romania | Mapterhorn: 0.5 m (partial coverage) | OpenStreetMap | — | ❌ |
| 🇸🇰 | Slovakia | Mapterhorn: 1 m | OpenStreetMap | — | ❌ |
| 🇸🇮 | Slovenia | Mapterhorn: 0.5 m | OpenStreetMap | — | ❌ |
| 🇪🇸 | Spain | Mapterhorn: 0.5 m (partial coverage) | OpenStreetMap | — | ❌ |
| 🇸🇪 | Sweden | Mapterhorn: 1 m | OpenStreetMap | — | ❌ |
| 🇨🇭 | Switzerland | Mapterhorn: 0.25 m (canton of Zurich), 0.5 m (partial coverage) | OpenStreetMap | — | ❌ |
| 🇬🇧 | United Kingdom | Mapterhorn: 1 m (England, Scotland, Wales) | OpenStreetMap | — | ❌ |
| 🌍 | Rest of the world | Mapterhorn: 30 m (Copernicus GLO-30); failing that, Terrain Tiles (Mapzen / AWS) | OpenStreetMap | — | ❌ |

> **Not tested outside France.** The worldwide sources were written from their documentation and checked on simulated data, without a chance to try them for real. If the fetch fails or gives an inconsistent relief at your place, please [open an issue](https://github.com/elwinmage/ha-house-view-component/issues) with the country, the source chosen and the message shown under the form. Good news is welcome too: it lets the country be marked as tested.

With a 30 m model the terrain is only a tilted plane: the ground corrections of the editor (✎) let you redraw terraces and banks. Cadastre and aerial photos only exist country by country; they can be added on request, one issue per country.

## HTTP API (used by the card)

| Route | GET | POST | DELETE |
|---|---|---|---|
| `/api/house_view/homes` | homes set up: `[{id, title}]` | | |
| `/api/house_view/demo` | plan of the demo house (admin) | creates the demo home or puts it back as shipped → `{home}` (admin) | |
| `/api/house_view/info` | state, name and location of the home | | |
| `/api/house_view/scene` | plan | replaces (admin) | |
| `/api/house_view/terrain` | height grid | replaces (admin) | removes (admin) |
| `/api/house_view/edits` | edits | replaces (admin) | removes (admin) |
| `/api/house_view/ortho` | ground photo / map | replaces (admin) | removes (admin) |
| `/api/house_view/fetch` | state of the fetch | starts fetching the terrain, `provider`: `auto` \| `ign` \| `world` (admin) | |
| `/api/house_view/github` | | `{"action": "backup" \| "restore"}` (admin) | |
| `/api/house_view/unlock` | `{locked, unlocked}` | `{"password"}` → token (admin) | locks again |

With several homes, every route takes `?home=<entry id>` (the first home without it).

When an edit password is set, the writes (POST / DELETE above) also need the `X-House-View-Unlock` header with the token returned by `/unlock`; otherwise they answer 423.

Each document is validated (`validate.py`) and kept in `.storage/house_view.<key>` (home set up before version 0.2) or `.storage/house_view.<home id>.<key>`; each write fires the `house_view_updated` event (`key`, `updated`, `home`). Removing a home removes its documents. The documents are large (a terrain is several MB): they travel over HTTP (Home Assistant limit of 16 MB per request), not over the websocket.

## Development and tests

```bash
pip install pre-commit
# (optional) cd card && npm install to run the build and the tests by hand
pre-commit install            # ruff, prettier, vitest, translations, pytest (100 % coverage); pre-commit manages the dependencies of the hooks
pre-commit run --all-files
```

- **Integration**: `pytest` (real Home Assistant HTTP server through `pytest-homeassistant-custom-component`, 100 % coverage required).
- **Card**: `cd card && npm test` (vitest); `npm run build` writes `custom_components/house_view/frontend/house-view-card.js`; `npm run format` (prettier). `npm run shots` takes the pictures of the documentation again (`doc/images/demo-*.jpg`): it loads the card with the demo home in a Chrome without a window and saves what it draws — nothing of a real home is involved. It needs a Chrome or Chromium on the machine (`CHROME_PATH` names another one).
- **Translations**: `scripts/check_translations.py` checks that every language of the integration (en, fr, it, de, es, pl, pt, nl) and of the card (`card/src/i18n.js`) has exactly the keys of English. This README exists in the same eight languages (`doc/<language>/README.<language>.md`).
- **Test page without Home Assistant**: `python3 card/test/harness/server.py` (fake API server), then http://localhost:8765/card/test/harness/index.html
- **Brand images**: `custom_components/house_view/brand/` (icon and logo, light and dark), served by Home Assistant 2026.3+ without going through the `home-assistant/brands` repository. Vector sources in `assets/brand/`; `scripts/build_brand.sh` rebuilds the PNG files (`rsvg-convert`, ImageMagick, Inter font).
- **CI** (`.github/workflows/`): `validate.yml` (hassfest + HACS), `tests.yml` (pre-commit, pytest, vitest + build), `release.yml` (started by hand with the version: updates `manifest.json` and `card/package.json`, builds the card, tags, publishes the release with `house_view.zip`). `videos.yml` (every day and after a release) writes the *Videos* section of the READMEs from the YouTube channel, with `scripts/readme_videos.py`: that section is not edited by hand.
- **Catalog client**: `catalog_pack.py` and `catalog_runtime.py` are copies of `reeftech-catalog/client/` (the client only knows its own sections: `catalog.py` declares the ones of the house to it); `house_catalog_sections.py` and `catalog_builtin*/` are copies of the description and of the entries of `house-catalog`. All are written by the `scripts/sync_client.py` of those repositories: change them there, never here.

`card/src/engine.js` is the 3D engine (one instance per card, no dependency on Home Assistant); `card/src/ha-bridge.js` turns the state of Home Assistant into data for the engine; `card/src/engine/` holds the modules of the prototype (geometry, vegetation, terrain, lights…). What Home Assistant creates is a thin shell (`card/src/card-shell.js`): the card itself lives inside it and waits in a reserve (`card/src/scene-reserve.js`) when the dashboard is left, to be taken back by the next card configured alike. The editors keep the state of the corrections after each change (`card/src/history.js`): undoing puts the previous state back into the live document, in place.

## Roadmap

1. ✅ Phase 1: integration + card, plan import, terrain, registration, live lights and weather.
2. ✅ Editors in the card: outdoor objects, trees, ground corrections, custom views.
3. ✅ Terrain fetched by the integration for France (IGN), roads, ground photo, fences, placed entities, robot vacuum, room zoom, season / weather preview, GitHub backup.
4. ✅ Other countries: Mapterhorn relief, OpenStreetMap buildings and roads (to be confirmed country by country). Next: cadastre and aerial photo of the countries that publish them as open data.
5. ✅ Catalog (four-season trees, objects) read from `house-catalog` and edited with `catalog_editor`. Next: more species and objects, sprinkler models.
6. ✅ Several homes, several robot vacuums, entities of a room when zoomed, doors / windows / roller shutters linked to Home Assistant, pools and ponds dug in the ground, editor in windows.

## License

Code under the [MIT](LICENSE) license © Elwinmage. The icon and the logo (`assets/brand/`) are original creations of the project, under the same license.

- **Libraries bundled in the built card**: [three.js](https://threejs.org) (MIT), [Lit](https://lit.dev) (BSD-3-Clause) and [fflate](https://github.com/101arrowz/fflate) (MIT); their license notices are kept at the end of the built file.
- **Data**: the repository holds no map data; each user downloads the data of their own property, and the source is recalled in ⚙ → *Terrain (DTM)*. When publishing a screenshot, credit that source:
  - France: services of the IGN (cartes.gouv.fr), under the [Licence Ouverte Etalab 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/);
  - relief outside France: [Mapterhorn](https://mapterhorn.com/attribution) and the open datasets it assembles, or the [Terrain Tiles](https://registry.opendata.aws/terrain-tiles) of Mapzen;
  - buildings and roads outside France: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, under the ODbL license.
- Brand names (Hunter, Roborock, Sweet Home 3D…) belong to their owners and are only mentioned to describe compatibility.
