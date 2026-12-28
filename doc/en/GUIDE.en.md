# House View: installation, setup and user guide

House View shows your house in 3D in Home Assistant. Your plan (Sweet Home 3D, IFC or SVG, or a simple plan drawn in the card) is laid on the real relief of the ground and lit by the sun of the moment. The view also shows the weather, the seasons of the plants, the lights of each room and the state of your devices (shutters, windows, robot vacuum, watering, pool, alarms…).

All the pictures of this guide were taken on the **demo home** that comes with the integration: a fictitious house, terrain and entities. They show the French interface of the card; the card is also in English, and the labels quoted below are the English ones.

![General view of the demo house](../images/06-vue-generale.jpg)

> [!TIP]
> **Found a bug? Have an idea?** House View grows with your feedback.
>
> 🐞 [Report a bug](https://github.com/Elwinmage/ha-house-view-component/issues/new?template=bug_report.yml) · 💡 [Suggest a feature](https://github.com/Elwinmage/ha-house-view-component/discussions/new?category=ideas) · 💬 [Ask a question or share your house](https://github.com/Elwinmage/ha-house-view-component/discussions)

## Contents

1. [What you need](#1-what-you-need)
2. [Installation](#2-installation)
3. [Adding the card to a dashboard](#3-adding-the-card-to-a-dashboard)
4. [First setup: the plan and the terrain](#4-first-setup-the-plan-and-the-terrain)
5. [Using the view](#5-using-the-view)
6. [The editor](#6-the-editor)
7. [The setup (⚙)](#7-the-setup-)
8. [Several homes](#8-several-homes)
9. [Demo mode](#9-demo-mode)
10. [Card options](#10-card-options)
11. [Frequently asked questions](#11-frequently-asked-questions)
12. [Feedback and ideas](#12-feedback-and-ideas)

---

## 1. What you need

- **Home Assistant 2026.3 or later**. Cleaning by rooms and the icon of the integration need it; the rest works with older versions.
- **A plan of the house**. The most complete one is a **Sweet Home 3D** plan (`.sh3d`, saved with version 5.3 or later); an **IFC** file (ArchiCAD, Revit, FreeCAD…) or an **SVG** plan work too, and without any file the card draws a simple one ([4.2](#42-creating-a-simple-plan)). In a Sweet Home 3D plan, what matters:
  - one **level per floor** (ground floor, first floor, basement…);
  - the **walls**;
  - the **rooms**, drawn with the *Create rooms* tool and **named**: the name links them to the areas of Home Assistant;
  - the **doors and windows** of the catalog (they cut the walls and can be animated);
  - the **compass** set to your latitude and to the north (the sun and the seasons depend on it);
  - optional: furniture, lights, trees and garden objects (shed, gate, pool…).
- **Areas in Home Assistant** for your rooms, with your lights, sensors and shutters assigned to them: this is how the view knows what to show where.

You do not provide the terrain (relief, neighbouring buildings, roads, cadastre, aerial photo): the integration fetches it itself (see [4.4](#44-fetching-the-terrain)).

## 2. Installation

### 2.1 Installing the integration

**From the Marketplace** (recommended): House View is in its catalog, there is no repository to add.

1. Open the repository in the Marketplace with this button: [![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Elwinmage&repository=ha-house-view-component&category=integration), or search for **House View** in *Settings → Marketplace*.
2. Click "Install".

On a Home Assistant older than 2026.11, the same steps work in HACS; restart Home Assistant afterwards.

**By hand**: unzip `house_view.zip` of the latest release (it holds the built card) into `config/custom_components/house_view/`, then restart.

> The card (the JavaScript file) comes with the integration and is loaded on every dashboard on its own: there is **no Lovelace resource to add** by hand.

### 2.2 Adding the home

1. *Settings → Devices & services → Add integration →* **House View**.
2. Give the home a **name** (for example "Home") and check its **location** on the map: by default it is the one of Home Assistant. Move the marker onto the house if needed: it is used for the sun, the seasons and the download of the terrain.
3. Submit.

Each home is an entry of the integration; for a second house, see [Several homes](#8-several-homes).

## 3. Adding the card to a dashboard

1. Open a dashboard, enter edit mode, *Add card*, then search for **House View**.
2. The options are set in the visual editor of the card (see [Card options](#10-card-options)). To start with, only the weather entity is useful.

In YAML, the minimum is:

```yaml
type: custom:house-view-card
weather_entity: weather.home
```

**To get it large**, put the card in a **Sections** view and make it **full width**: in the editor of the card, *Layout* tab, turn on *Full width card*. With the option `height: fill` (the default), it then takes all the width and height available. A *Panel* view (a single card) also gives a full screen.

As long as no plan is imported, the card shows a message and a **⚙ Setup** button (visible to administrators only).

![Empty card, before the plan is imported](../images/01-carte-vide.jpg)

## 4. First setup: the plan and the terrain

Open ⚙ **Setup** (button of the empty card, or **⋮ menu → Setup**).

![The setup panel of an empty card](../images/02-configuration-vide.jpg)

### 4.1 Importing the plan

In **Plan of the house**, click *Import a plan* and choose your file: Sweet Home 3D (`.sh3d`), IFC (`.ifc`) or SVG (`.svg`). The plan is read in the browser (only the structure is kept: levels, walls, rooms, openings, lights, furniture, plants), and a **report** lists what was found, with remarks if any (level without rooms, compass not set…).

![The imported plan and its report](../images/04-plan-importe.jpg)

The house shows up at once on flat ground. The furniture is drawn with its **own 3D models**, those of the Sweet Home 3D file (made lighter, one colour per material, the mean colour of a texture); the *Furniture drawn with the 3D models of the plan* box goes back to plain shapes. A piece whose model is in another format than OBJ stays a box, or the object of the catalog named like it.

> **Tip**: if a room has no Home Assistant area of the same name, the setup says so. You can link it by hand in the editor ([6.5](#65-rooms--home-assistant-areas)).

**The formats**:

- **Sweet Home 3D**: levels, walls, rooms, doors and windows, lights, furniture and plants.
- **IFC** (exported by ArchiCAD, Revit, FreeCAD, BlenderBIM…): the storeys become levels and the spaces (`IfcSpace`) rooms, with the walls, doors and windows. Remember to export the spaces: without them there are no rooms, so no lights and no link with the areas.
- **SVG** (plan drawn for ha-floorplan, or with Inkscape): each closed shape that has a name (its id, its Inkscape label or a `<title>`) is a room; the id `area.living_room` gives "Living room". Inkscape layers holding rooms become levels. Correct the **scale** (*Scale: SVG units per meter*) if the size given does not match. An SVG made of rectangles opens in the simple plan, to add doors and windows.
- **NeonPlan 3D** (beta, `.json`): the file of NeonPlan's *Export plan*, its full backup (main plan) or its simple import format. Floors, rooms with their area, partitions, doors and windows with their sensors (contact, blind), lamps linked to a light, furniture (catalog objects where there is one), cameras and other placed devices come across; outdoor areas and sectioned roofs do not. Importing the plan again replaces what a former import added, the rest of your edits stays. The other way round, *Export to NeonPlan* gives a file to load in NeonPlan with *Backup → Import…* (entities included), and *Export to the NeonPlan import format* the simple format, without entities. The terrain, garden, pool, vehicles and solar panels stay in the view.

With an IFC, SVG or simple plan, each room gets a ceiling light lit by the lights of its area.

### 4.2 Creating a simple plan

No plan? *Create a simple plan* (in **Plan of the house**) opens an editor of rectangular rooms; the 3D view updates behind it.

![The simple plan: rooms, doors and windows, and the 3D view behind](../images/35-plan-simple.jpg)

- **Rooms**: *＋ Room* adds one next to the previous one, named after a Home Assistant area not used yet. Drag a room to move it and its handles to resize it: the edges stick to the neighbouring rooms, which then share their wall. The fields of the selected room set its name, its **HA area**, its width, its depth and its position.
- **Doors and windows**: choose *＋ Window*, *＋ Patio door* or *＋ Door*, then click the wall of the room where it goes. Drag it along the wall, and set its width, height and sill.
- **Levels**: *＋ Level* adds a floor that copies the outline of the rooms below, to rename and to cut up again; the ceiling height is set per level. The outline of the level below stays shown dashed.
- **Roof and orientation**: automatic, gable or flat roof; angle of north (the registration on the terrain corrects it afterwards).

The plan saves itself and opens again with *Edit the simple plan*. A simple plan replaces an imported plan, after a confirmation; placed entities, watering, fences… are kept. **Ctrl+Z** and the **↶ ↷** arrows at the top of the panel undo and redo the changes of the plan.

### 4.3 Starting from the robot's map

If a robot vacuum has mapped the house and a map extractor (Xiaomi Cloud Map Extractor, Roborock Custom Map…) gives its rooms (`rooms` attribute), the *Plan from the robot's map* button creates a simple plan with these rooms, at their size and place. They are rough rectangles, and only those of the robot's level: adjust them, then add doors, windows and other levels in the simple plan.

### 4.4 Fetching the terrain

The terrain is neither measured nor drawn by you: the integration downloads it from public, free data, surveyed from aircraft (the LiDAR laser scanning and the aerial photographs of the IGN in France, the open LiDAR surveys of many countries) or from satellites (the worldwide Copernicus 30 m model).

![A sloping garden rebuilt in the card: retaining walls, steps, terraces, drive, fences and gates, pool, pond and sprinklers, on the real relief](../images/vitrine.jpg)

In **Terrain (DTM)**:

1. **Source**: *Automatic (by country)* chooses the services of the IGN in France, and the open worldwide data elsewhere (Mapterhorn for the relief, OpenStreetMap for buildings and roads).
2. **Latitude / longitude**: taken from the location of the home, that is from the configuration of Home Assistant (*Settings → System → General*) unless you changed it when adding the home. You can change them here.
3. **Size** of the terrain around the house (120 m by default).
4. Options (France): surface model (trees and auto-registration), buildings, roads and cadastre, aerial photo or IGN map draped on the ground; snapping to the nearest building (the location in Home Assistant is often approximate).
5. Click **Fetch the terrain**. The steps show under the form (locating, relief, surface, buildings and roads, photo).

![Fetching the terrain](../images/05-terrain-recuperation.jpg)

At the end, the plan is **registered on the terrain automatically** (rotation, offset, height), the trees found are planted, and the relief, the roads and the photo appear.

You can also load a terrain file (*Load a terrain .json*) or adjust the registration by hand (rotation, offset, height) in the same section.

Around the house, the ground stops at the outer face of the walls and stays under the floors, whatever the height you give it: a basement, or a level half sunk in a slope, keeps its rooms clear of the earth that stands against its walls. This follows the rooms of the plan and the walls around them, level by level; where the basement lies under a part of the house only, the ground is kept under the rest of the ground floor.

## 5. Using the view

![The general view](../images/06-vue-generale.jpg)

### 5.1 Moving around

- **Drag** to rotate, **wheel or pinch** to zoom, **right click / two fingers** to pan.
- The zoom happens **where the pointer is, or between the fingers**, and the ground follows the fingers when you pan. On a touch screen, **a finger held** on the view brings that point to the middle.
- On a touch screen, the option `touch_gestures: map` swaps the roles, as on a map: **one finger** pans, **two fingers** zoom, turn (turning around each other) and tilt (sliding up or down together).
- The **views** at the bottom (General view, No roof, one section per level, From above) move the camera. You can save your own in the editor ([6.11](#611-trees-outdoor-objects-and-ground-corrections)).
- The **levels** at the top left (Roof, Ground floor, First floor) show or hide the roof and each floor; 🌡 colours the rooms by their temperature.

![The level and view buttons](../images/34-vues-niveaux.jpg)

| Cut of the ground floor | Top view |
|---|---|
| ![Cut of the ground floor](../images/07-coupe-rez-de-chaussee.jpg) | ![Top view](../images/08-vue-dessus.jpg) |

### 5.2 Rooms

- A **tap on a room** zooms on it (the roof and the floors above disappear). A **second tap** turns its lights on or off. The **← Room** button goes back to the previous view.
- Zoomed on a room, only **the entities of that room** are shown (those of the general view disappear); the robot vacuum stays visible if it is there.

![Zoom on the living room: humidity, CO₂, shutter and TV of the room](../images/09-zoom-sejour.jpg)

### 5.3 The left column: the general panel

Under the levels, the **general panel** gathers the sensors and controls of the whole house (outdoor temperature, alarm, pump, watering…). A tap toggles what can be toggled and opens the more-info dialog of the others.

### 5.4 The toolbar and the ⋮ menu

At the top right:

- the **alarm badge**: green when all is well, red with the number of raised alarms;
- one button per **robot vacuum**;
- the **⋮** menu, which gathers the occasional tools and the administration.

![The ⋮ menu](../images/10-menu.jpg)

| Entry | Use |
|---|---|
| Preview | Force a season, a weather or a time of day |
| Simulate a year | Play the seasons of a year in a few seconds |
| Lock the camera | Keep the camera on the views (wall screen) |
| Simulation | Settings of simulation mode (when the card is in simulation mode) |
| Demo | Panel of the demo home |
| Editor ✎ | Place entities, watering, fences… (administrators) |
| Setup ⚙ | Plan, terrain, backup, protection (administrators) |

The tools you use often can stay in the toolbar (option *Buttons in the toolbar*), and the menu can be hidden from non-administrators (option *Hide the ⋮ menu*).

### 5.5 Alarms

Smoke, gas, carbon monoxide, water leak, problem, heat, cold and tamper sensors, and triggered alarm panels, are found on their own. When an alarm is raised, the badge turns red and the **room concerned** shows a red bell with the number of alarms. A tap opens the list; a tap on an alarm opens its more-info dialog; the crossed-out bell ignores it.

![A water leak in the laundry](../images/13-alarmes.jpg)

### 5.6 Weather, sun and seasons

- The **sun** follows the time and date of the home; the **shadows** turn during the day.
- The **weather** comes from the weather entity (rain, snow, storm, fog, clouds, wind). A rain gauge or wind sensors of your own can correct it (see the options).
- The **plants** and the **grass** follow the seasons of the climate of the latitude: four seasons in temperate areas, a long winter and a short summer near the poles, a wet season and a dry season between the tropics. Everything is reversed in the southern hemisphere.
- **Preview** (⋮ menu): force a season, a weather or a time of day, which can be combined; back to live with *Preview… ✕* or after 3 minutes.

| Preview: winter under snow | Simulate a year: autumn |
|---|---|
| ![Preview of winter and snow](../images/11-apercu-hiver-neige.jpg) | ![Simulate a year, in autumn](../images/12-annee-automne.jpg) |

**Simulate a year** plays a whole year (10 s by default, 5 to 60 s) from the date shown; a chip shows the date. At the end, the view goes back to the date before.

<p align="center"><img src="../images/anim-journee.webp" alt="Sun and shadows" width="290"> <img src="../images/anim-saisons.webp" alt="Seasons" width="290"> <img src="../images/anim-meteo.webp" alt="Weather" width="290"></p>

### 5.7 Lights, shutters and windows

The lights of each room light the room and its windows. **Roller shutters** go down to their real position, **windows** open, **patio doors** slide, **doors** swing.

A **tap on a window or a door** opens or closes its roller shutter — failing that the motorised opener or the garage door — and a **long press** (half a second) opens the more-info dialog of that entity, or of the open / closed sensor when nothing moves. With nothing linked to move, the tap goes to the room behind the opening, which zooms as usual.

![In the evening: shutters closed and lights on](../images/14-soiree-volets-lumieres.jpg)

<p align="center"><img src="../images/anim-lumieres.webp" alt="Lights" width="290"> <img src="../images/anim-volets.webp" alt="Roller shutters" width="290"> <img src="../images/anim-fenetres.webp" alt="Windows" width="290"></p>

With the [Window Airing](https://github.com/Elwinmage/ha-window-airing) integration, a **window to close** flashes red under a red open-window pictogram, and a window open in the rain under a rain pictogram; a tap on the pictogram opens the room sensor of the integration. These alerts stay out of the alarm badge.

<p align="center"><img src="../images/anim-aeration.webp" alt="A window to close" width="290"></p>

### 5.8 Robot vacuum

A tap on the button of the robot opens the room selection: choose the rooms on the plan, then *Clean* (also *Start*, *Pause*, *Dock*). While it cleans, a 3D robot moves, the room being cleaned is coloured with its percentage, the rooms still to do are tinted, a finished room sparkles, and a ring around the button gives the overall progress. On an error, the room and the robot blink in red. In the settings of the robot, *View the rooms are picked from* takes the map to a view of your choice — from above, say — while they are being chosen, and brings it back afterwards.

> **Before cleaning by room**: the card sends the robot the Home Assistant **areas** of the rooms chosen (`vacuum.clean_area` action). Three links must therefore be in place, otherwise the robot refuses the order, cleans nothing or cleans the wrong room:
> 1. the rooms are **declared in the integration of the robot** (named rooms of its map, made in the app of the maker then read by the integration);
> 2. each of these rooms is **linked to a Home Assistant area** in the settings of the vacuum entity (*Settings → Devices & services*, entity of the robot, mapping of its rooms to areas);
> 3. each room of the plan is **linked to that same area** (§ 6.5).
>
> A room of the plan with no area cannot be chosen (*This room is not linked to any HA area*); a room linked to an area the robot does not know is refused by the integration, whose message is shown under the buttons.

![The robot cleaning](../images/15-aspirateur.jpg)

<p align="center"><img src="../images/anim-aspirateur.webp" alt="Robot vacuum" width="440"></p>

### 5.9 Watering, pool and pond

When a valve opens, the **drip lines** light up in blue and a wet patch grows; the **sprinklers** show their jet and their sector. The pool robot travels the bottom while its entity is on; the water moves. The lamps of the pool colour the water in the evening and the roller cover unrolls over the water, which a tap opens or closes.

| Sprinklers at dawn | Pool and pond |
|---|---|
| ![Sprinklers at dawn](../images/16-arrosage.jpg) | ![Pool and pond](../images/17-piscine-etang.jpg) |

<p align="center"><img src="../images/anim-arrosage.webp" alt="Watering" width="290"> <img src="../images/anim-piscine.webp" alt="Pool" width="290"> <img src="../images/anim-etang.webp" alt="Pond" width="290"></p>

### 5.10 Maps of the rooms

![Maps of the rooms](../images/demo-cartes-pieces.jpg)

The thermometer among the level buttons shows a **map of the rooms**: each tap goes to the next measure — temperature, humidity, CO₂ — then back to the plain floors. Every room takes the colour of its value, the legend in the left column gives the scale. A room takes the sensor its Home Assistant area names (the temperature and humidity sensors of an area), else the first sensor of that kind in the area. Only the measures some room has are offered; the tooltip of a room gives them all.

### 5.11 Alarms that lead you there

![Alarms that lead you there](../images/demo-alarme-bandeau.jpg)

When an alarm goes off (smoke, leak, gas, intrusion, a car in trouble, a fridge left open…), the floor of its room **flashes red** and it counts on the badge. The **banner** in the middle of the view is kept for the **critical** alarms: fire, gas, carbon monoxide, water leak, heat or frost, a fridge or freezer open or too warm, **CO₂** above `co2_alarm` (1500 ppm by default, 0 for never), a **window open in the rain** (the rain the view shows: `weather_entity`, corrected by `rain_entity`), **someone seen by a camera while the home is empty** (everybody away, or the alarm armed away), and the alarm of the house going off. It says what went off, why and in which room. **Go to the room** zooms on it; ✓ hides the banner (the alarm stays counted on the badge), ✓✓ hides all the new alarms. An alarm that goes off again later shows its banner again. The options `show_alarm_banner` and `room_alarm_blink` switch either off.

### 5.12 The panel of a room

![The panel of a room](../images/demo-panneau-piece.jpg)

Zoomed on a room linked to an area, the left column holds its **panel**, over a see-through background: the ⏻ button switches **the whole room** — off when anything is on, on otherwise (the lights, or what `room_power_domains` names) — and the entities of the area wait in **folding lists by kind**: lights, switches, shutters, climate, media, security, devices and scenes, detectors, sensors. A tap switches what can be switched, runs a scene or a script, and opens the dialog of the rest; ⋯ always opens it. The settings and diagnostics of the devices are left out.

### 5.13 Followed objects and pets

![The people at home](../images/demo-personnes.jpg)

What people carry — a **phone**, **keys** with a tag, a **watch**, a bag — is marked by a small glowing object over a halo, in the room it is in, its name over it (✎ → *Followed objects*). No figure is drawn: the view shows what was found, not a guessed person. The **pets** (✎ → *Pets*) are marked where a camera last saw them — in the middle of its field of view — with how long ago (“Minou · 23 min”); a tap on the name opens that camera.

### 5.14 Where is…? and voice commands

![Where is…? and voice commands](../images/demo-ou-est.jpg)

🔍 in the ⋮ menu (or in the toolbar with `toolbar_buttons: [find]`) opens the **search**: the rooms, the people, the **things to find again** (✎ → *Things to find again*: keys with a tag, a remote, a phone), the placed entities, objects, machines, cars and cameras, by their name in any language. A result zooms on its room and a **yellow ring** pulses where it is. A person or a thing that can ring carries a 🔔: a tap makes it ring.

🎤 (`voice` in `toolbar_buttons`) opens the **voice commands**: the microphone of the browser where it has one (else type the command). The view does itself “show the kitchen”, “where is Léa?”, “make my phone ring” — in the eight languages of the card; anything else goes to **Assist**, the voice assistant of Home Assistant, whose answer is written in the box.

### 5.15 Back in time

🕘 in the ⋮ menu plays again the **last 24 hours** or the **last 7 days**: lights, shutters, doors and windows, people, alarms and the sun take the state they had, read from the history Home Assistant kept. The bar at the bottom holds the slider, play / pause and the speed (×60, ×600, ×3600). **Events** lists the doors and windows that opened, the locks, the alarms, the people coming and going — a tap goes to that moment — and **While you were away** keeps those of the last time nobody was home. Nothing can be switched while the view is in the past; ✕ comes back to now.

### 5.16 The flow of energy

![The flow of energy](../images/demo-energie.jpg)

⚡ in the ⋮ menu shows the **flow of energy** in a corner of the view: the sun, the grid, the battery and the house, with dashes running along what goes from one to another — faster the more power goes. The power sensors come from the **energy dashboard** of Home Assistant; ✎ → *Flow of energy* chooses others, says whether the grid or the battery count the other way round, and whether the flow is shown when the view opens.

### 5.17 Wall tablets (kiosk)

The *Wall tablet* section of the options of the card: after **kiosk_idle** seconds without a touch the view leaves the room it zoomed on and goes back to the view of the card, may then **turn slowly around the house** (`kiosk_orbit`), and is **dimmed at night** (`night_dim`, at night from sunset to sunrise, or between `night_from` and `night_to`). A touch brings everything back. Together with the options per browser (`browsers`), a tablet can only show and be touched.

### 5.18 What Frigate sees

![What Frigate sees](../images/demo-frigate-plan.jpg)

With [Frigate](https://frigate.video) and MQTT, a **person**, a **cat**, a **dog** (or a car, a bicycle…) seen by a camera placed on the plan show **at their place**, under a pin with their icon, followed by a **trail** of the last minute. The integration listens to `frigate/events` and reads the size of the detect pictures in the configuration of Frigate: nothing to set on that side. The position comes from the bottom of the detection box — where the feet touch the ground: without calibration it is guessed from the aim and the tilt of the camera; once the camera is **calibrated** (✎ → *Cameras*, see below) it falls within a few tens of centimetres. A cat seen by Frigate also places the pet of ✎ → *Pets*. `show_frigate: false` hides them.

### 5.19 Summary of the day and “when…?”

![Summary of the day and “when…?”](../images/demo-resume-journee.jpg)

📄 in the ⋮ menu sums up the **last 24 hours** from the history: how long the home stayed empty, who left and came back when, the alarms and how long they lasted, what the detectors of the cameras saw, the doors and windows opened and how many times. *Tell it with Assist* has the conversation agent of Home Assistant reword it in a few sentences (the one of the `summary_agent` option if given). In the voice commands, “**when** did the garage door open?”, “when did Léa come back?” are answered with the last moments of the week, in the eight languages.

### 5.20 The Zigbee network

🖧 in the ⋮ menu opens the **network**, two filters to tick: **Offline devices** marks in red, on the plan, those unavailable right now, and lists the **flakiest** of the week (how many times they dropped) — a tap goes to the device; **Mesh and link quality** draws the links between devices, green, orange or red by their quality. The links come from ZHA; with Zigbee2MQTT only the quality each device receives (`linkquality`) is shown. A device is placed where one of its entities is placed, else in the middle of the room of its area.

### 5.21 The price of electricity

![The price of electricity](../images/demo-prix-tempo.jpg)

The flow of energy (⚡) also shows the **price now** and whether it is cheap, average or expensive (against the prices of the day, or by the off-peak hours), the **Tempo colours** of today and tomorrow, and **when to start a big appliance** for two hours of running: the low of the prices to come when the sensor gives them (Nordpool, Octopus, EPEX Spot, Tibber…), else the start of the next off-peak hours. On a red day, in peak hours, a warning says so. Without a power sensor, the ⚡ button shows the price only.

### 5.22 Guest mode

👤 in the ⋮ menu (`guest` in `toolbar_buttons`) puts the card in **guest mode** on this browser: the view stays alive, but only what `guest_allow` allows can be switched — lights, shutters, heating, TV and scenes by default. **Locks, the alarm, the garage and the gate** never can, and the editor, the setup, the voice commands, back in time, the summary of the day and the network go away. Leaving it asks the **password of the editor** when there is one (⚙) — without a password anyone can leave it. `guest_mode: true` (for a tablet, with `browsers`) forces it with no way out.

### 5.23 Located by Bluetooth

An equipment of “Where is…?” whose entity is a **phone** of Private BLE Device (its IRK key), the **iBeacon** of the Companion app or a **Bluetooth device** (tag, sensor) is placed on the plan from how loud the scanners hear it: the **Shellys** Gen2 and later, the **ESPHome proxies**, the adapter of Home Assistant. Each scanner stands where its device is placed — a Shelly behind the switch of a light or the motor of a shutter is already in place. With three scanners or more on the floor the thing has a position; the **patch** around it shows how far it may be (the Bluetooth signal is noisy: count 2 to 3 m); with one or two it is mostly the room. “Where is…?” leads there. `show_ble: false` turns it off.

### 5.24 The feasts

The view decorates itself at the right time of the year:

<p align="center"><img src="../images/anim-fetes.webp" alt="Feasts" width="660"></p>

- **Christmas** (1 December to 6 January): string lights along the roofs, the fences and the conifers of the garden, lit at dusk, a tree and presents by the door, wreaths on the doors; a snowman appears when it snows or freezes.
- **Halloween** (15 October to 1 November): pumpkins by the door, spider webs on the openings; at night, mist, bats, and a ghost passing now and then in front of a window.
- **Easter** (from 7 days before to the Monday): rabbits come out of their burrow, run across the garden and hide chocolate eggs at the foot of the trees, the walls and the fences. **Tap an egg to find it**: the counter at the top of the view follows the hunt, each browser its own; ↻ starts again once they are all found.
- **Fireworks**: at nightfall on the **national day** (from the country of Home Assistant, in the colours of its flag), at midnight for the **New Year**, and on the dates you add. The shells light the house up and are mirrored in the pool and the pond.

| Christmas | Halloween |
|---|---|
| ![Christmas](../images/demo-fete-noel.jpg) | ![Halloween](../images/demo-fete-halloween.jpg) |
| **Easter** | **Fireworks** |
| ![Easter](../images/demo-fete-paques.jpg) | ![Fireworks](../images/demo-fete-feu-artifice.jpg) |

*Preview* (⋮ menu) shows a feast at any time. An alarm on the banner in the middle of the view suspends the animations and the fireworks. `show_festive: false` takes everything off a dashboard.

## 6. The editor

For administrators only: **⋮ menu → Editor**. The editor is a **menu of sections**. A section opens in its own window, over the menu; an item of a list (a drip line, a zone, an entity…) opens over the section. The **←** arrow goes back to the window below. Everything is saved on its own; **Esc** cancels the drawing in progress. The points of what is being edited show as dots in the view: **drag one to move it**. **Ctrl+Z** undoes the last change, whatever the section, and **Ctrl+Y** does it again (while a shape is being drawn, Ctrl+Z first takes back the last point); on a tablet, the **↶ ↷** arrows at the top of each window do the same.

![The editor menu](../images/18-editeur.jpg)

### 6.1 Placed entities

To place an entity in the view (temperature, light, switch, shutter…):

1. *Add an entity*: the list first offers the entities of the current room, grouped by device (the whole house in one tap, with a search).
2. Tap the place you want in the view. The label can then be **moved by dragging it** (editor open).
3. Set it up: **Mount** (on the floor, on a wall, free at a height, on the roof, on the screen), **Display** (chip with the value, or icon only), label, icon, colour, tap action (more-info, toggle, nothing). With the roof shown, a tap or a drag on the roof sticks the entity to it — a camera too — and it goes back to its own mount as soon as it is dragged off the roof.

The entities are sorted into **layers**:

- **General view**: shown in the general view (or only in the view of their floor). The *Shown over the roof* box lets you read, for example, the temperature of a room from afar.
- **Room**: shown only when zoomed on their room — unless the *Shown in the general view too* box is ticked, which keeps them in the general view as well (with *Shown over the roof* if the roof hides them).

![The entities of the general view](../images/19-entites-vue-generale.jpg)

To edit **the entities of a room**, tap the room in the view with the editor open: it zooms in and a **red banner** says that you are editing that room. The entities added then belong to that room only; place them on the floor, on a wall or in the air.

![Editing the entities of the living room, red banner](../images/20-entites-piece.jpg)

> An entity of the general view already placed in a room moves into that room with *Visible → Its room only*.

A placed **light** becomes a real light source at that spot (spot, pendant, lamp, strip or invisible; height and reach can be set; on a wall: a wall lamp).

An entity can also be put **on the screen** rather than on the plan (mount *On the screen (HUD)*): its label then holds a place of the view — top left, bottom centre… — and stays there whatever the camera does, like a chip of the general panel but placed freely. Drag it with the editor open, or type its *Position (%)* (0 = left or top, 100 = right or bottom); it always stays whole inside the view. It follows the layers like the others: an entity of a room shows only when zoomed on that room (or in the general view too, when ticked), an entity of the general view only in the general view. To add several, set *New entities* to *On the screen (HUD)*: they go straight to the screen, one under the other, with no tap on the plan — a link badge too. A light put on the screen is no longer a light source of the plan, and a camera cannot be put there.

The mount can also be **the roof**: the label is stuck to the slope, follows it and is hidden with the roof in a cut-away view. A **link badge** (*Add a link*) carries no entity at all: placed and drawn like the others, its tap opens a dashboard or an address full screen, or any Lovelace card (as a link of the clickable zones does); its label and its icon are optional (no label: the icon alone, such as `mdi:lightning-bolt` on the *Energy* page to reach it from the view). A placed entity can do the same with tap = *Open the link*: the badge then shows its value and the tap goes to the dashboard.

### 6.2 General panel

The sensors and controls of the left column, in the order you want, with their label, icon and tap action (automatic, toggle, more-info, nothing).

![The general panel: the pool pump](../images/21-panneau-general.jpg)

### 6.3 Alarms

Automatic detection on or off, bells in the rooms, entities added by hand, ignored entities. Each alarm of the list carries a beacon: lit, it goes on the banner (critical); off, it stays on the badge. A tap changes that choice, alarm by alarm.

![Alarm settings](../images/22-alarmes-editeur.jpg)

### 6.4 Clickable zones

A **media player** laid on a piece of furniture of the plan (tap it) or on a rectangle against a wall or on a floor; an **aquarium** of the [reeftank](https://github.com/Elwinmage/ha-reeftank-component) integration on a rectangle the size of the tank. A tap opens the player, or the aquarium view of the [ha-reef-card](https://github.com/Elwinmage/ha-reef-card) card; the rectangle of an aquarium shows that view live, fish included, never stretched. While placing, the surface aimed at lights up; a zone is moved by dragging it. A **link** (*Add a link*) opens one of three things. A **dashboard** of Home Assistant, picked in the list of the dashboards and then among its views: the view opens over the whole window, without the menu of Home Assistant, under a bar with a back arrow and the tabs of the dashboard. Its cards work as they do there, a card that leads to another view of a dashboard stays in that window, and the back of the browser or of a phone closes it like the arrow. A dashboard that Home Assistant generates by itself (*Overview*, a built-in strategy) and the other pages (*Energy*, *Settings*, a path typed by hand) are opened by Home Assistant, with its menu. An **address** (`https://…`, `http://…`, or a path of the server such as `/local/plan.html`) opens the same way, full screen in a frame under the back arrow, with a button that opens it in a tab for the pages that refuse to be framed; a plain `http` address cannot be shown inside a Home Assistant opened in `https` (the browser blocks it), and the tab is offered instead. Or any **Lovelace card** (its configuration as JSON, e.g. `{"type": "picture-entity", "entity": "camera.garden"}`), in a window over the view. On a rectangle the link shows as a tile with its icon and name (icon and tile optional). The links set with an earlier version keep working: the path of a dashboard opens it this way, a full address opens as an address.

![Clickable zones](../images/29-zones.jpg)

### 6.5 Rooms ↔ Home Assistant areas

Each room of the plan is linked to the Home Assistant area **with the same name** (accents and case ignored). This section lets you choose another area, or none, room by room.

![Rooms and Home Assistant areas](../images/23-pieces-zones-ha.jpg)

### 6.6 Doors and windows

The openings of the plan, by level and by room; **Pick on the view** lets you tap a window directly (it lights up under the pointer). Each one can be linked to:

- an **open / closed sensor** (`binary_sensor`);
- a **motorised opener** (`cover` of the window);
- a **roller shutter** (`cover`), for windows and patio doors.

A room with **only one window** is linked on its own to the window sensor, the opener and the shutter of its area (when there is one of each); a room with only one door, to its door sensor. A link chosen by hand wins; an automatic link can be removed.

![The patio door of the living room and its links](../images/24-portes-fenetres.jpg)

<p align="center"><img src="../images/anim-porte.webp" alt="Doors" width="300"> <img src="../images/anim-garage.webp" alt="Garage doors" width="660"></p>

### 6.7 Pools and ponds

*＋ Pool* or *＋ Pond*, then draw the outline seen from above: **Rectangle** (two opposite corners) or **Free shape** (point by point, then *Finish*). Set the name, the water colour, the depth (0.2 to 6 m) and, if you have one, the **cleaning robot** (`binary_sensor`, `switch`, `input_boolean`, `vacuum`, `light`, `fan` or `sensor` — and any other entity by typing its id in the picker; a reading above zero counts as on). The terrain is dug: vertical walls, flat bottom and coping for a pool; sloping bottom and a pebble bank for a pond. A pool or a pond counts as a **room**: a tap zooms the camera on it (the view can be saved like that of a room), entities and links can be placed in it, and it can be linked to a Home Assistant area like a room of the plan. Opening the editor while zoomed on it lands on its **placed entities**, as for a room; its settings stay in *Pools and ponds*, already unfolded on it.

**Lamps in the water**: *＋ Lamp* adds a projector sunk in the wall of the chosen side (its place along the side and its depth can be set), linked to a light or to a plug. A coloured light gives its own colour, otherwise the colour chosen in the editor is used; the lamps that are on tint the water and the basin, all the more at night.

**Roller cover**: *＋ Roller cover* adds a sheet of slats unrolling over the water from the chosen side, its roller on the deck or sunk in the water. A `cover` entity gives its position (0 to 100 %), a `switch`, `input_boolean` or `binary_sensor` entity only says open or closed (on = closed, *Swap* turns the reading around). A tap on the sheet in the view opens or closes the cover. A tap on a lamp switches it the same way. In the editor these taps command nothing: they open the pool concerned and frame the lamp or the cover aimed at in the panel. With the cover rolled up, the roller answers the tap.

For both of them, the 🎯 button beside the list of sides lights them up on the ground: the side in use is yellow, and the next click in the view takes the nearest one. *Test* (💡 for a lamp, ▶ for the cover) shows the result without touching the entities: the lamp lights on its own, whatever the hour, and the cover closes then opens again, at its real speed. A second click on the button ends the preview, which also ends when the window of the pool is closed.

**Laid sheet**: *＋ Laid sheet* adds a cover with no roller — a **bubble cover** or a **winter cover**, in a colour of one's own — that is laid over the whole basin or taken off, fading in and out. Any open / closed entity lays it (on = laid, *Swap* turns the reading around). Linked to the [Pool Cover Detection](https://github.com/Elwinmage/ha-pool-cover-component) integration, which tells from a camera which cover lies on the water, the view draws the right one on a pool closed two ways: give its *Cover type* sensor (or its *Cover deployed* binary sensor) to both the roller cover and the sheet; the roller closes only when the camera sees the shutter, the sheet only when it sees its own kind.

**Cover detection**: when the [Pool Cover Detection](https://github.com/Elwinmage/ha-pool-cover-component) integration is installed, the window of a pool or a spa offers its devices (one per camera watching a basin). Choosing the basin's one is enough: its state (covered or not) and its type (shutter, bubble cover, winter cover) drive the roller cover and the laid sheet that have no entity of their own. A shutter (or a cover with no type) closes the roller cover; a bubble or winter cover lays the sheet, drawn with the look and colour of that kind; with no roller cover drawn, a shutter seen by the camera is laid flat, with its slats. A cover that has an entity of its own (a motorised shutter and its position, for instance) keeps it. What the camera sees is shown under the list.

![A drawn pool](../images/25-piscines-editeur.jpg)

> A pool drawn in Sweet Home 3D, if any, is kept as it is.

**Aerators**: *＋ Aerator*, then tap the water of the basin: an air stone is laid on the bottom there (📍 to put it elsewhere with a tap; while the basin is open in the editor, its point is also dragged in the view like a corner of the outline, without leaving the water). Link it to the plug of its air pump — or to whatever tells the pump runs: a contact, the power of the plug — and set how wide the water bubbles. It bubbles while its entity is on; a tap on its bubbles in the view switches it on or off (an entity that cannot be switched opens its information window). ▶ shows it running without touching the entity.

**Islands** (pond): *＋ Island (Rectangle)* or *＋ Island (Free shape)*, then draw it in the water like the outline. The ground is kept there, a little above the water, with a pebble bank: a tree can be planted on it (**Trees** section) and entities placed on it.

**Fish** (pond): the fish come from the house catalog (koi carp to start with). Add a **group** per variety, with its count and size: for 3 red koi, 1 red and white and 2 yellow, make three groups (Benigoi × 3, Kohaku × 1, Yamabuki ogon × 2). *Colours of my own* lets you choose the colour of the body, of the patches, the pattern (plain, large patches, medium patches, small spots) and shiny scales. Each fish has a robe of its own, always the same; it wanders in the water away from the banks and the islands, takes the colour of the water as it goes down, and follows the seasons: lively all summer, it slows down in autumn and spends the winter at the bottom, hardly moving; a cold snap slows it down the rest of the year too.

**Water plants**: the **water lily** and the **lotus** are planted from the **Trees** section, with a tap on the water of a basin. They are gone in winter, come out of the water and grow in spring, bloom in summer and shrink back in autumn. While the view is edited they are drawn as in summer, full grown and in blossom, whatever the season (see-through when the season shows nothing of them): their place, their spread and the colour of their blossom can be chosen in winter as well.

**Frost**: when it has stayed under −2 °C for two days, the water of the ponds and pools freezes (never that of a spa): a cracked sheet of ice covers it, nothing moves under it, and an aerator that runs keeps a hole of open water. It melts when it turns mild again. The temperatures of the last seven days come from the history of Home Assistant: those of the outdoor thermometer of the card (`temperature_entity`), else those of the weather entity.

![A pond with its island, its cherry tree and its koi](../images/36-etang-ile-carpes.jpg)

### 6.8 Robot vacuum

For each robot (*Robot* list):

- **Place the dock** then tap the floor; set its **direction** (or *Aim with a tap*);
- **Robot position**: Roborock (official action), attributes of an entity (map extractors), or none (estimated path);
- **Calibration**: rotation, mirror, scale; *Calibrate with a tap* when the robot is away from its dock;
- **Map of the robot** laid over the plan to line it up: with a map extractor (calibration points) it places itself; with the official Roborock integration, show the dock with a tap (*The dock is here on the map*);
- colours of the robot and of the room being cleaned, *Show this robot on the view*, *Test the animation*.

![Robot vacuum settings](../images/30-aspirateur-reglages.jpg)

### 6.9 Watering

- **Drip lines**: one line per valve (`switch`, `valve`, `input_boolean`), drawn point by point, with the colour of the pipe, the flow and the spacing of the drippers.
- **Sprinklers**: one circuit per valve, with one or more sprinklers of the catalog (Hunter PSU, SRM, PGJ, PGP, MP Rotator or generic), their range, direction and angle (*Aim* with a tap). The models come from the house catalog (section `sprinklers`): a new one is added there, without a new card.
- One valve can drive **several lines or circuits**: choose the same entity for each, they come on together.
- **Test the animation**: 30 s of sped-up watering without opening any valve.

![The watering editor](../images/26-arrosage-editeur.jpg)

### 6.10 Fences

*Fence from the cadastre* (the parcels of the house are preselected; **in France only**, as the cadastre comes from the services of the IGN: elsewhere, draw the fence by hand) or *Draw a fence* point by point. Each side has its type (wire mesh, wood, wall, hedge, or open where there is no fence; a gate is added in *Gates* and opens the fence by itself) and its height; *Edit the sides* changes a side, cuts it in two or removes a point. The types come from the house catalog: the palette shows a picture of each one beside the colour that marks its sides on the view while the fence is edited. A wall or a brick wall can carry a **coping** (stone, bricks on edge, tiles, folded sheet…), in your own colour: it is chosen in the palette, under the height, and laid side by side.

![Fences](../images/27-clotures.jpg)

<p align="center"><img src="../images/anim-portails.webp" alt="Gates" width="440"></p>

### 6.11 Trees, outdoor objects and ground corrections

- **Trees**: delete those found by mistake, plant some (species of the catalog and height), undo, restore all. The species are found by typing in the search field over their list: a few letters of the name, whatever the case and the accents, of the Latin name or of the name in another language; Enter takes the first one found. A species that flowers can be given a colour of its own for its blossom. Water plants (water lily, lotus) are put with a tap on the water of a basin, with their spread in place of the height.
- **Outdoor objects** (shed, gate…): hide, height, offset, rotation.
- **Levels of the plan**: an annex drawn with its own walls (a shed, a plant room) is put back on the terrain — height, east-west and north-south place — while the rest of the plan stays put. The ground under the annex and the height of its floor are read out, to bring the two together. What was placed on the view (entities, zones, outlines) does not follow.
- **Terraces** (*Terraces*): draw a rectangle or a free shape, then choose its covering from pictures (wood, tiles, stone, concrete, a plain colour), a colour of your own, its altitude and its thickness. The ground is levelled under it, a pool inside it is cut out, and its points stay editable (move, add, remove).
- **Outdoor steps** (*Drives and paths* → *As a flight of steps*): a path drawn between a low point and a high one becomes a flight of steps in the surface of the path; the ground is opened under it and a retaining wall it goes through is cut.
- **Roofs**: a roof too intricate for the plan is read from the surface model of the terrain. Give its outline (drawn point by point, taken from the walls of the plan with its eaves, or from the building of the map), and the slopes are found inside it, cut along their ridges, hips and valleys; move, add or remove the points of the outline to cover only a part of the house, the roof of the plan staying everywhere else. Several roofs at different heights in one outline — a storey over a wing, a lean-to — are read apart, one per level: each becomes an entry of the list, with its own colour and height correction, and the lower one is carried under the eaves of the higher. What is not a roof of the house is not read at all: the crown of a tree standing over it, a carport the plan knows nothing about. A plan that brings no roof is given one: a slab over each room of its top level, each at the height of its own walls, and none over a room walled by a parapet — a terrace stays open to the sky. Where nothing can be read — a shed under the trees, an annex too small for the survey, a terrain without a surface model — the roof is drawn: choose its **shape** (flat, one, two or four slopes), its slope and the way it faces, and it stands by itself on the walls of the plan. An annex drawn as a level of its own (a shed, a pool house) gets one with a single tap: *Roof over “name of the level”*.
- **Ground corrections**: every correction in place is outlined and named on the view, and a tap selects it in the list. Retaining wall — with a facing chosen from pictures (render, stone, brick…), a colour, and a top and a foot that can differ between its two ends —, bare platform, brushes (raise, dig, smooth) whose effect shows before the click, cross-section of the terrain. A tool that draws one kind shows that kind alone (*Shown on the view* brings the others back). They apply in the order they were drawn; a wall has no hold behind another wall, and a platform drawn along a wall keeps to its side. A wall takes the coping you choose (stone slabs, bricks on edge, tiles, a folded metal sheet…) in your own colour, and *＋ Add a point* / *− Remove a point*, at the top of a section, reshape a free line or outline.
- **Views**: the list of the general views, then the one of the rooms. 📷 next to a name makes the current camera its default view, ↺ puts the original one back; a general view can be added under a new name and deleted. For a room, zoom on it first: its 📷 then shows up. ✎ renames a general view; the views of the plan, left unnamed, follow the language of the interface, and a section carries the name its level has in the plan.

![Trees](../images/28-arbres.jpg)

### 6.12 The catalog of trees and objects

The species of trees (with their look in each season), the garden objects or pieces of furniture drawn instead of plain boxes, and the fish of the ponds come from the [house catalog](https://github.com/Elwinmage/house-catalog). So do the coverings of the paths and terraces, the facings of the retaining walls and the types of fences, each shown with its picture where it is chosen. The integration updates it on its own from GitHub (device *House view catalog*: one update entity per section, an *Automatic update* switch, an *Update now* button) and works offline with the copy it ships.

To create **your own tree or object**, use the [catalog editor](https://github.com/Elwinmage/catalog-editor): a Home Assistant card where you set the shape, the colours and the seasons while seeing the result. What you save is used by the view at once, and you can then propose it to the shared catalog (a pull request on GitHub), so that everyone benefits.

### 6.13 The sea

For a house by the sea or an ocean, the *Sea* section of the editor adds a moving sea to the terrain (the shape of the ground is the one fetched: the terrain data includes the sea bed).

- **Sea** on/off, and the **level** of the water in metres (the hint shows the lowest ground and the level of the house; the sea fills everything below the level, and the houses stay dry).
- **Beach**: sand, pebbles, coral, rock or none; the ground close to the water is tinted accordingly (a strip of wet sand, foam on the shore).
- **Waves**: the swell grows with the wind of the weather and travels in the direction it comes from; the slider sets the base height.
- **Tide**: amplitude in metres at spring tides (0 = none). The tide follows the **real calendar**: two high waters a day that slide by about 50 minutes each day, strong at new and full moon, weak at the quarters. To fit your harbour, enter in *Observed high water* the time of one real high water (tide tables, SHOM…): the following days then stay within a few tens of minutes of the tables. Without it the tide is only approximate. The model has no harmonic table of the place (no local effects, no pressure or wind surge).
- **Clarity**: clear turquoise water or murky water.
- **Sound of the surf**: ambient sound that follows the waves (browsers require a first click or tap on the page before any sound).

The settings are saved in the `sea` key of the edits. Known limits: a single water level for the whole terrain (a river or a pond at another level is not drawn), and the seasonal colour of the grass is replaced by the beach tinting while the sea is on.

### 6.14 Solar panels

![Two fields of panels on the same roof pitch, in the demo home](../images/demo-solaire-vue.jpg)

A **field of panels** is a grid of modules stuck on a roof face: it takes its slope, and it is hidden with the roof in a cut-away view.

1. *Add a field of panels*, then **Place on a roof**: tap the roof where the middle of the field goes (the roof has to be shown). Tap again to move it.
2. Set the grid: **module** (the formats of the house catalog: the generic ones, a named model once the catalog holds it, each with its nominal power), **rows**, **columns**, **gap**, **turn on the roof** and **lying down** for modules on their side. The slope of the roof and the direction the panels look are shown next to the name of the field.
3. **Panels**: tap a place of the grid to link it to the **power sensor** of its microinverter, to write its **serial number**, or to say that there is **no panel at this place** (a chimney, a roof window).
4. **Production of the field**: the power of the whole field, for panels with no sensor of their own — one inverter for the string, any installation that is not Enphase. Every panel then shows the same share of the nominal power, and none is called faulty (one sensor says nothing about one panel).

A field already laid on a roof is **dragged by one of its panels**: that panel stays under the pointer, and the field takes the slope of the roof it is dropped on. A roof face can carry as many fields as you like.

**Import from Enphase** reads the layout drawn in Enlighten and fills the grid with its rows, its columns and the serial number of every panel, then links the panels whose serial number is found in exactly one sensor (*Link by serial number* does that again at any time). A system holding several arrays gives **one field per array**: the field being edited takes the biggest one, the others are added to the list, each waiting to be placed on its roof. The gateway (Envoy / IQ Gateway) keeps no layout of its own, so this goes through the Enlighten account, which is set in the options of the integration (*Settings → Devices & services → House View → Configure → Enphase panel layout*); nothing is ever read without being asked for. Where the field sits on the house stays what you placed on the roof: Enlighten only knows a drawing. When Enlighten refuses or breaks down, the message under the field carries its answer as it came, ready to be selected: an HTTP 502 comes from its gateway and usually clears up by itself after a few minutes. Every array becomes a field of its own: the message of the import names them one by one, with their grid and how many panels they carry, and the list of fields comes back to the front when an import made more than one. A field not placed yet recalls the slope and the heading of its drawing, which says what pitch it goes on, and the slots the drawing leaves empty stay empty: a field has the shape of its array, not that of its rectangle.

![Setting a field: module, grid, production and placing on the roof](../images/demo-solaire-editeur.jpg)

![After an Enphase import: every array becomes a field, named in the list](../images/demo-solaire-import.jpg)

**Write on each panel** chooses what goes on it in the view: nothing, what it gives now (W) or what it gave today (Wh). Only the panels that have the sensor are written on, and the figures drop out once the view is far enough for them to overlap. In the view a **long press on a field** turns the three round, until the page is opened again — the editor keeps the starting choice. Home Assistant ships the energy of the day of each microinverter switched off: the **Switch on the energy of the day of the panels** button asks for the ones carrying a serial number of the field, and the search by serial number then picks them up. Mind that the day figures of an Envoy are known to reset late or to go astray.

![The same field after a long press: what each panel gave today](../images/demo-solaire-jour.jpg)

A tap on a panel opens the dialog of its sensor, failing that the one of the production of the field; when nothing is linked, a small window gives what the view knows of the field (how many panels, peak power) and says what is missing. *Find the entities by serial number* looks for the serial of the microinverter first (that is the one Home Assistant puts in its per-panel entities), then for the one of the module; when several entities carry the same number — power, last report, energy of the day — the one that reads a power in watts is kept.

In the view, every panel takes the colour of what its microinverter gives — dark when it rests, up to the gold of full sun — catches the sun as a glint when the eye is on the reflected ray, and **flashes red** when it produces far less than the other panels of its field (a shadow, a microinverter in trouble). A tap on a panel opens its sensor.

### 6.15 Cameras

A **camera** is placed on the plan like a label — an eye where it is screwed, on a wall by default — and it says what it sees.

1. *Add a camera*, then **Place on the plan**: tap the wall it hangs on. Drag the eye later to move it.
2. **Camera**: the `camera.*` entity of Home Assistant. What says what it sees is then filled in by itself when the names follow the one of the camera (Frigate: `binary_sensor.<camera>_person_occupancy`, `sensor.<camera>_person`); *Find the entities* looks again, and both can be set by hand.
3. **Person seen** and **Car seen**: a count, or a plain yes. **Kept shown for** is the X of "seen less than X minutes ago".
4. **Light of the place**: the lamp (or the plug) that lights what the camera watches. **Switch it on by itself at night** lets the view switch it on as the window opens once the sun is down.

While something is seen the eye turns red and badges stand next to it — a person, a car, with how many in brackets when there is more than one. A badge stays for the whole window after the last one has gone, then leaves on its own, without waiting for anything else to happen.

A tap on the camera opens its stream over the view, with a button to fill the screen. When the **Advanced Camera Card** (the former Frigate card) is installed, the window uses it; otherwise Home Assistant draws the live picture itself.

When a light is linked, the window carries a bulb, lit in yellow as long as the light is on: a tap switches it on or off by hand. At night, when *Switch it on by itself at night* is ticked, the view switches it on as the window opens and puts it back out as the window closes — it only puts out what it put on, never what you switched on yourself. The hour it goes by is the one the view shows, a previewed evening included.

**Reolink and Frigate.** The detectors of a camera are also filled in from **its device**: a Reolink gives its own (person, vehicle, animal, parcel…) whatever its entities are called, even renamed, and the suffixes of its streams (`_fluent`, `_clear`, `_lens_0`…) are ignored. When **Frigate** watches cameras too, **Detection by** offers to use its detections instead (often the better ones for people, cars and animals): the Frigate camera of the same name is picked by itself, another one can be chosen in the list, and *the camera itself* goes back to the detectors of the device. **Critical alarm when someone is seen while the home is empty** (ticked by default) makes a person seen a critical alarm when every person of Home Assistant is away, or when the alarm is armed away.

### 6.16 Appliances

![The 3D printer on a shelf of the garage, with the time it has left](../images/demo-imprimante-vue.jpg)

**Appliances** are the machines that work on their own: a **3D printer**, a **washing machine**, a **dishwasher**. Each one is a small model standing on the floor — dark when it is off, lit when it is on, moving while it works — with the time it has left written over it.

1. *Add a 3D printer* (or a washing machine, or a dishwasher), then **Place on the floor**: tap the floor where the machine stands. **Turn** sets which way it faces, and **Elevation** lifts it over that floor — a printer on a bench, a washing machine on a plinth.
2. Link what it says: **State**, **Progress**, **Time left** and **Problem**. For a printer, *Find the entities* fills them in from any one of them — Moonraker, OctoPrint, Bambu Lab and PrusaLink all name theirs after the printer, so one is enough. **Time left is in** forces seconds or minutes when the sensor gives a bare number.
3. **Cameras watching it**: one or more camera entities, shown in the window a tap on the machine opens, along with its state, its progress and the time it has left.

While a machine works its model moves: the print head crosses its gantry and the gantry climbs with the print, the drum of the washing machine turns behind its glass. In trouble, the machine flashes red and a warning sign stands over it.

For a printer, **Picture of the piece** is the thumbnail the slicer made (Moonraker's thumbnail camera, Bambu Lab's cover image). Its outline is read and raised in 3D on the plate, growing with the print. Once the print is done the piece shines green; it leaves on its own after **Finished piece stays**, when the next print starts, or when you tap it — it then rises, turns once and is gone.


![The window a tap on the printer opens: its state, its progress and the time it has left](../images/demo-imprimante-fenetre.jpg)

![The washing machine at work in the laundry](../images/demo-lave-linge.jpg)

![The dishwasher at work in the kitchen](../images/demo-lave-vaisselle.jpg)

### 6.17 Vehicles

![The car gone for the day: its outline in the garage, how far it is, and its chip at the edge of the view](../images/demo-voiture-sortie.jpg)

The **vehicles** are the cars of the home, drawn where they sleep: in the garage, on the drive. Each one is a small model made from a **silhouette** of the catalog (city car, hatchback, saloon, estate, SUV, coupé, convertible), in its own colour.

1. *Add a vehicle*, then choose **one** of its entities (its tracker, its fuel level…): the others are looked for on the same device — presence, problem, fuel or battery, lights, locking, roof, picture — along with its name and its silhouette. The entities of **BavarianData** (BMW) are known by their names; those of any other integration by their kind. *Find its entities* does it again at any time, without touching what is already filled in.
2. **Park it**: tap the place of the car when it is at home. **Turn** points it, **Height** raises or sinks it (a slab, a ramp the ground does not know). In a room it stands on the floor and hides with its level; outside it follows the ground. While the section is open, drag the car in the view to move it; its silhouette is chosen from its miniature.
3. **Colour**: the one the car reports (the paint BavarianData gives), else the one of its silhouette — or yours. **Alert under** sets the level under which the tank is low (15 % or 8 L by default, by the unit of the sensor), and **Sign shown** forces the pump or the battery.

When the car is **away** (its tracker has left the *home* zone), the model gives way to its dashed **outline**, with how far it is and for how long it has been gone, and a **chip** stands at the edge of the view, on the side the car is. When it reports a **problem**, the body flashes red under a warning sign and the problem counts in the alarm badge; when the **tank** (or the battery) goes under its level, an orange sign blinks. With the car away, these signs stay on its outline and on its chip. The lamps light with those of the car, and the top of a convertible folds when it is open. A tap on the car or on its chip opens its window: where it is, what it reports, its level, its locking.

![The car reports a problem and its tank is low](../images/demo-voiture-alerte.jpg)

### 6.18 Furniture and objects

Besides the furniture of the plan, the objects of the [house catalog](https://github.com/Elwinmage/house-catalog) (seats, tables, beds, storage, kitchen units, appliances, bathroom, decoration, garden furniture) are put wherever you like, on a floor or outside on the ground.

- **Add an object**: choose it in the list of pictures (the search field takes the names in every language, *chair*, *cooker*…), then click on a floor or on the ground where it goes.
- **Move it**: while the section is open, drag it in the view; a tap on it unfolds it in the panel. **Copy** puts down another one of the same (a row of chairs).
- **Size and rotation**: each side in cm (*Size of the catalog* goes back to its own), the rotation in degrees.
- **Materials**: the parts of one colour of the object form a material (the wood of the legs, the fabric of the seat…); each one takes a colour of your own and/or a texture of the `materials` section of the catalog (woods, fabrics, leathers, stones, metals…). A colour tints the texture: a velvet can be had in any colour. ↺ goes back to the catalog.
- **Linked entity** (optional): a tap on the object then opens the window of the entity, or switches it; while it is on, the object lights up in the colour of its light (a lamp, a television…).
- An object whose entry has left the catalog is drawn as a grey box, and says so in its window.

The objects of the catalog also stand for the pieces of furniture of a Sweet Home 3D plan whose name holds one of their keywords, when the plan draws them as boxes (§ 6.12).

### 6.19 Followed objects

The **objects** people carry, marked in the room they are in. *Find the followed objects* adds each `person.*` of Home Assistant with the room sensor of its phone, and each device **Bermuda** follows (`sensor.<device>_area`: phone, watch, tag…), guessing what it is from its name. For each: **Person or tracker** (optional; when away, the object is not shown), **Sensor of the room** (its state is the name or id of an area, or of a room of the plan; without it, the `area` attribute of the entity is read), **Object** (phone, keys, watch, tag, wallet, bag — its drawing and its icon), a **colour**, and **Make it ring** (see below). The line of each object says where the view puts it right now.

### 6.20 Things to find again

What the search can find and make ring: a tag on the keys, a remote, a phone. **Entity**: its tracker, or any entity of the area it is in; its room is that of the area, else of the area its attributes say (Bermuda, ESPresense).

**Make it ring**, for a person or a thing:
- **Android phone**: the companion app sets the volume of the alarms, then speaks the **message** on the stream of the alarms at full volume, even silenced — what the automation `command_volume_level` + `TTS` does.
- **iPhone**: a critical notification, which rings even silenced (allow critical notifications in the app).
- **A notify service**: the message is sent to it.
- **A script, a button, a siren…**: a script is run with the message in its variable `message`, a button is pressed, anything else is switched on.

### 6.21 Flow of energy

The power sensors of the diagram (W or kW): the sun, the grid (+ bought, − sold), the battery (+ given back, − charging), the house, and the charge of the battery. Those of the energy dashboard of Home Assistant are taken by themselves; a sensor chosen here replaces its own. The house is worked out from the others when no sensor says it. Tick the boxes when a meter counts the other way round, and **Shown when the view opens** to have it on without the ⚡ button.

### 6.22 Cameras: their model and their field of view

![Cameras: their model and their field of view](../images/demo-camera-champ.jpg)

In the window of a camera (✎ → *Cameras*): **Model** chooses its model in the catalog — a bullet, a dome, a turret, a doorbell, a pan-tilt, a fisheye, or a Reolink RLC-810A, RLC-510A, RLC-520A, Video Doorbell… — and *Find the model from its device* reads the model Home Assistant knows. The model draws the camera on its wall and gives its **angle of view** and its **reach**; both can be set by hand. **Turned by** turns it from straight out of its wall, **Tilted down** lowers its eye. *Draw its field of view* lays it in front of the camera: pale blue, red and breathing while something is seen. Besides **Person seen** and **Car seen**, *Other detections* takes a truck, a motorbike, a bicycle, a dog, a cat, a bird, an animal, a parcel (the names of Frigate and of Reolink are found by themselves); the pin over the camera says what was seen. Outside the editor, the field of view is only drawn while the camera sees something: the rest of the time, the camera alone is shown.

### 6.23 Fridges and freezers

Placed from the catalog like any object (✎ → *Objects*: fridge, American fridge, upright freezer, chest freezers in three sizes, wine cooler), a fridge has a **Fridge or freezer watch**: its **door sensor** opens its door (or lifts its lid) in the view, and an **alarm** goes off when the door stays open longer than the delay, or when its **temperature** goes over the threshold (the one of the catalog by default: 8 °C for a fridge, −15 °C for a freezer). In alarm it flashes red, a pin says why (a tap opens the sensor), and the alarm counts in the badge, its room flashes and the banner shows. The appliances (✎ → *Appliances*) also take a **tumble dryer** and an **oven**, and a halo on the floor shows from afar a machine at work.

### 6.24 Pets

The cat, the dog: *Add a pet*, its **name**, its **kind** (cat, dog, other animal) and its **colour**. The pet is marked where a camera last saw it, in the middle of what it looks at on the ground, with how long ago: for a cat, the cat detector of the camera (Frigate: `cat`), else its animal detector (Reolink: `animal`); the same for a dog. **Cameras that may see it** limits the search to some cameras (the cat of the neighbours walks by the gate…). The time is when the detector stopped seeing it, or now while it still does.

### 6.25 Cameras: position of the Frigate detections

In the window of a camera, *Position on the plan (Frigate)*: the **name of the camera in Frigate** (the name of the entity by default), the **size of the detect picture** when the integration does not find it, and **Calibrate**: the picture of the camera opens, click **4 points on the ground** well spread out (the corners of a terrace, a slab, the foot of a gate…), then the **same 4 points on the plan**. The detections then fall at their place, even with a tilted wide-angle camera. *Clear the calibration* goes back to the guess from the aim.

### 6.26 Presence radars

An mmWave radar that follows several targets (HLK-LD2450, Aqara FP2, Everything Presence…): *Add a radar*, set it on its wall like a camera — facing the room — and choose the **X** sensor of its first target; the others (Y, targets 2 and 3) are found by their names. Distances in mm or cm are understood; *Swap left and right* fixes a radar mounted upside down. Every target is a small dot moving in the room; `show_radar: false` hides them.

### 6.27 Camera on a screen

A TV, a screen or a tablet placed from the catalog (✎ → *Objects*) can show the **picture of a camera**: *Camera on the screen*, the camera, and when to show it — all the time, or **when a sensor triggers** (the doorbell, a motion detector) and for how many seconds. The picture is refreshed every two seconds, a red dot blinks in the corner.

### 6.28 Presence simulation

The integration creates a **Presence simulation** switch. On, and as long as **nobody is home** (every person of Home Assistant away, or the alarm armed away or on vacation — or all the time if chosen), it puts every minute the **chosen lights and shutters** back in the state they had **7 days ago** (1 to 28), read from the history, shifted at random by a few minutes, differently every day. These are lights, switches, fans, booleans and covers; nothing is touched when it is already as wanted. The *Presence simulation* section of the editor chooses them (*Add those of the plan* takes the lights and shutters placed), turns the switch on or off, and *See the day played again* starts back in time on the day that will be played. As the integration plays it, the card need not be open; the switch can also be turned on by an automation.

### 6.29 Price of electricity

In ✎ → *Flow of energy*: the **price sensor** (€/kWh; its prices to come are read from its attributes when it has them: Nordpool, Octopus, EPEX Spot, Tibber…), the **Tempo colours** of today and tomorrow (RTE Tempo integration: blue, white, red), and the **off-peak hours**: a sensor on during them, or times such as `22:00-06:00, 12:00-14:00`.

### 6.30 Bluetooth

The *Bluetooth* section lists every scanner with its state: **working**, **silent** (nothing heard for 5 minutes), **off** — the default setting of a Shelly in Home Assistant: *Turn on (passive)* sets it without going through its options, passive is enough —, set but **not running**, firmware too old, or **Gen1** (no Bluetooth). It also tells where it stands: placed (where one of the entities of its device is placed), in the middle of the room of its area, or not placed; 📍 places it by hand. *Signal at 1 m* and *Wall attenuation* tune the conversion of the signal into a distance: if things seem too far from the scanners, lower the attenuation.

### 6.31 Feasts

The *Feasts* section turns each feast on or off and sets its dates and decorations; 👁 *See it* shows it at once. The places are found from the plan, by the door the first view shows: 📍 *Place* puts the tree or the snowman elsewhere. *String lights follow* links them to a light or a plug: they then follow your real string lights.

![The Feasts section](../images/demo-fete-editeur.jpg)

Decorations of your own are placed from ✎ → *Furniture and objects* (tree, presents, snowman, reindeer of light, pumpkin, basket of eggs): they only show during their feast, and all the time while that section is open.

An automation can start a feast whenever it wants — a birthday, a goal — on the cards that are open: `event` is `fireworks`, `christmas`, `halloween` or `easter`, `duration` is in seconds, `config_entry_id` keeps it to one home.

```yaml
action: house_view.play_event
data:
  event: fireworks
  duration: 60
```

## 7. The setup (⚙)

![The setup](../images/33-configuration.jpg)

- **Demo** (hidden by default, to switch on in the integration options): see [Demo mode](#9-demo-mode).
- **Plan** and **Terrain**: see [the first setup](#4-first-setup-the-plan-and-the-terrain).
- **GitHub backup**: set a **private** repository in the integration options (*Settings → Devices & services → House View → Configure → GitHub backup*: repository `owner/name`, *fine-grained* token with *Contents: read and write*, branch, folder), then *Back up to GitHub* / *Restore from GitHub*. A public repository is refused: it would hold the plan of your house. Above the two buttons, **Stored in Home Assistant** lists what the integration holds (plan, terrain, edits, aerial photo) with the date of the last write: a backup can only send what is listed there, and its message says what was written, what was already up to date, what is not stored here and what GitHub refused. Edits still pending are saved before the backup.
- **Edit protection**: a password can be asked before the editor and the setup open (integration options → *Edit protection*). The card asks for it again after 10 minutes without any change; the 🔒 button locks at once. Looking at the view, zooming, controlling the lights or the vacuum stay free.
- **Edits file**: export or import all your edits (entities, watering, fences…) as a JSON file. *Export the corrected terrain* also saves the relief as the view shows it, ground corrections applied, as a terrain file for another tool: the corrections stay in the edits, so do not load it back as the terrain of this home.

## 8. Several homes

A holiday home, a chalet… Each home is an **entry** of the integration, with its own plan, terrain and edits.

1. *Settings → Devices & services → House View → Add entry*.
2. Give it a name (different from the others) and its location.
3. In the card (visual editor), choose the **Home** shown: the list appears as soon as there are two. In YAML: `home: <entry id>`.
4. Import its plan and fetch its terrain as in [chapter 4](#4-first-setup-the-plan-and-the-terrain).

Deleting an entry deletes its documents; the other homes are not touched.

## 9. Demo mode

To film or present the view **without showing your house or where it is**.

The demo is **hidden by default**. Switch it on first: *Settings → Devices & services → House View → Configure → Demo*, uncheck *Hide the demo*; the **Demo** section then shows in ⚙.

1. ⚙ → **Demo** → *Load the demo*: a "Démo" home is added, with a fictitious location (45° N); your homes are left alone. It starts **empty and flat**, to be filmed from the start.

   ![The demo home, empty](../images/03-demo-chargee.jpg)

2. Import `demo-maison.sh3d` (*Download demo-maison.sh3d* in ⚙) with *Import a plan*.
3. *Fetch the terrain*: the fetch goes through its steps and brings a fictitious terrain on three plateaus (orchard, house, garden with pool and pond), without any network access.

The entities of the demo are **simulated by the card**: nothing is created in Home Assistant and nothing of your house shows. A **scenario of the day** (1 h every 2 s) brings the house to life: shutters open in the morning, watering at dawn, vacuum in the morning, pool robot in the afternoon, windows opened to air the rooms, water leak before dinner, lights on and shutters closed in the evening. The solar panels give what the sun gives, the washing machine runs in the morning, the dishwasher after lunch and the 3D printer of the garage in the afternoon.

The **🎬 Demo** button (⋮ menu) pauses the scenario, sets the time and triggers an event by hand (shutters, lights, vacuum, watering, pool robot, leak, smoke, forgotten window). A tap on a simulated entity toggles it; that change stays until the scenario moves it again.

![The demo panel](../images/31-demo-panneau.jpg)

*Reset the demo* puts it back as shipped; *Leave the demo* goes back to your home. The Démo home is deleted like any other entry of the integration.

## 10. Card options

They are set in the visual editor of the card (dashboard in edit mode → *Edit* on the card), in sections.

| Option | Use | Default |
|---|---|---|
| `home` | Home shown (several homes) | the first one |
| `mode` | `live` (real time) or `simulation` (time, date and weather sliders) | `live` |
| `weather_entity` | Weather entity | — |
| `rain_entity` | Rain detector or rain rate sensor (mm/h) | — |
| `wind_speed_entity`, `wind_bearing_entity` | Wind sensors of your own | — |
| `temperature_entity` | Outdoor thermometer: takes over the temperature of the weather entity, and tells whether the basins freeze | — |
| `view` | Starting view (its id, or its name) | — |
| `show_views`, `show_levels` | View buttons, level buttons | yes |
| `show_entities` | Placed entities | yes |
| `show_alarms` | Alarm badge | yes |
| `show_airing` | Airing alerts on the windows (Window Airing) | yes |
| `show_alarm_banner`, `room_alarm_blink` | Banner of a new alarm; the floor of a room in alarm flashing red | yes |
| `co2_alarm` | A CO2 sensor over this level is a critical alarm (0: never). | 1500 |
| `room_panel`, `room_power_domains` | Panel of the room zoomed on; what its button switches | yes, `light` |
| `show_people` | Followed objects (phones, keys…) and pets | yes |
| `show_frigate` | People and animals seen by Frigate, at their place on the plan (calibrated cameras) | yes |
| `show_radar` | Targets of the presence radars | yes |
| `show_ble` | Equipment to find again located by the Bluetooth scanners (Shellys, proxies) | yes |
| `show_festive` | Decorations of the feasts: Christmas, Halloween, Easter, fireworks | yes |
| `kiosk_idle`, `kiosk_orbit` | Wall tablet: back to the view after so many seconds without a touch (0: never); then turn around the house | 0, no |
| `night_dim`, `night_from`, `night_to` | Dim the view at night (%), at night from sunset to sunrise or between the two times | 0 |
| `tap_action` | Tap on a room: `zoom`, `toggle_lights`, `none` | `zoom` |
| `movable_camera` | Movable camera | yes |
| `touch_gestures` | Gestures on a touch screen: `orbit` (one finger turns, two fingers move and zoom), `map` (one finger moves, two fingers zoom, turn and tilt) | `orbit` |
| `height`, `min_height` | Height of the card (`fill`, `aspect`, in px or `vh`) | `fill`, 320 |
| `fps_cap` | Maximum frames per second (wall tablet) | 30 |
| `quality` | Rendering quality: `auto` (lighter while the camera moves if the display cannot keep up), `low` (slow display), `high` (never lightened) | `auto` |
| `keep_scene` | Minutes the scene stays ready once the card left the screen (0: released at once) | 10 |
| `auto_reload` | Reload the page by itself when the card is updated, as soon as nobody is using it (wall display); without it, a button offers it | `false` |
| `year_seconds` | Length of "Simulate a year" (5 to 60 s) | 10 |
| `toolbar_buttons` | Tools kept in the toolbar (`find`, `voice`, `energy`, `replay`, `summary`, `network`, `guest`, `preview`, `year`, `camera`, `sim`, `edit`, `setup`) | none |
| `hide_menu` | Hide the ⋮ menu from non-administrators | no |
| `adaptive_resolution` | Measure the frame rate and lower the resolution of the still picture when the display cannot keep up (not with `quality: high`) | yes |
| `max_pixel_ratio` | Cap of the resolution, in pixels per screen pixel (e.g. `0.75` on a wall tablet) | screen |
| `show_fps` | Frame rate, resolution and browser id in a corner of the view | no |
| `allow_edit` | `false`: no editor ✎ nor setup ⚙, even for administrators: the view can only be used | yes |
| `hidden_tools` | Tools taken out of the toolbar and of the ⋮ menu (`find`, `voice`, `energy`, `replay`, `summary`, `network`, `guest`, `preview`, `year`, `camera`, `sim`, `demo`, `edit`, `setup`) | none |
| `browsers` | Options per browser: an id, or a pattern with `*`, mapped to the options it changes. A browser is named once with `?browser_id=<name>` in the address of the dashboard, or in the editor of the card (which also shows which entries apply); without a name, the browser_mod id or a made-up one is used | none |
| `guest_mode` | Always in guest mode, with no way out (tablet of the guest room) | no |
| `guest_allow` | What a guest may switch: `lights`, `covers`, `climate`, `media`, `switches`, `scenes`, `vacuum` | `lights`, `covers`, `climate`, `media`, `scenes` |
| `light_entities` | Restrict the lights taken into account | all |
| `vacuum_entity`, `vacuum_poll`, `vacuum_rate`, `vacuum_show_floor`, `vacuum_progress_entity` | Robot vacuum | — |

In **simulation** mode, the *Simulation* panel (⋮ menu) sets the time (with playback), the date, the weather, the clouds, the rain, the wind, the temperature, the snow and the ice on the basins.

![The simulation panel](../images/32-simulation.jpg)

## 11. Frequently asked questions

**A room stays dark, its lights do not show.**
Check that it is linked to a Home Assistant area ([6.5](#65-rooms--home-assistant-areas)) and that its lights are assigned to that area.

**The sun or the seasons do not match.**
The compass of the Sweet Home 3D plan must be set (latitude and north), and the location of the home must be right (options of the House View entry).

**The house floats or sinks into the terrain.**
Adjust the height in ⚙ → *Terrain (DTM)*, or run the auto-registration again.

**A label does not show.**
A label hidden by the roof or a floor is not shown (unless *Shown over the roof*), and a room label shows only when zoomed on its room. With the editor open on *Placed entities*, all the labels of the layer are shown (faded when hidden).

**The map of the robot is not lined up.**
With the official Roborock integration, show the dock on the map with a tap, then set the rotation. With a map extractor (Roborock Custom Map, Xiaomi Cloud Map Extractor), choose its entity: the map places itself.

**There is no aerial photo on the ground.**
In ⚙ → *Terrain (DTM)*, check that *Aerial photo on the ground* is ticked. If the fetch says "ground texture unavailable", the reason given in brackets comes from the IGN service; fetch again later.

**I want to show the view without showing my house.**
Use [demo mode](#9-demo-mode).

**The view is jerky on a Raspberry Pi or a wall tablet.**
In the options of the card, set *Rendering quality* (`quality`) to `low` and lower `fps_cap`; a lower screen resolution helps too. With `auto`, the picture is already lightened on its own while the camera moves when the display cannot keep up, and gets all its detail back when it rests.

**The view loads again when I come back from another dashboard.**
The scene stays ready for ten minutes after it left the screen, then its memory is released: past that delay it is read and built again on the way back. Raise `keep_scene` (minutes) to keep it longer.

**After an update, is the card on screen the new one?**
Yes: the card is always loaded under the fingerprint of the file that is on the server, so a plain refresh of the browser is enough (no cache to clear). The pages left open show a blue *New version of the card* button in the toolbar; with the `auto_reload` option, a wall tablet reloads by itself when nobody is using it. Restart Home Assistant when it asks to after an update of the integration; a card that was only built again (development) does not need it.

## 12. Feedback and ideas

Every report helps. When you open a bug, the form asks for the versions of the card and of Home Assistant, your browser and the kind of plan; a screenshot and the messages of the browser console (F12) make it much faster to fix. Ideas and questions go to the Discussions, where everyone can comment and vote for them.

🐞 [Report a bug](https://github.com/Elwinmage/ha-house-view-component/issues/new?template=bug_report.yml) · 💡 [Suggest a feature](https://github.com/Elwinmage/ha-house-view-component/discussions/new?category=ideas) · 💬 [Ask a question or share your house](https://github.com/Elwinmage/ha-house-view-component/discussions)
