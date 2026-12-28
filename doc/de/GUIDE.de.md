# House View: Anleitung zu Installation, Einrichtung und Bedienung

House View zeigt Ihr Haus in 3D in Home Assistant. Der in Sweet Home 3D gezeichnete Plan liegt auf dem echten Geländerelief und wird von der Sonne des Augenblicks beleuchtet. Die Ansicht zeigt außerdem das Wetter, die Jahreszeiten der Pflanzen, die Lichter jedes Raums und den Zustand Ihrer Geräte (Rollläden, Fenster, Saugroboter, Bewässerung, Pool, Alarme…).

Alle Bilder dieser Anleitung wurden im **Demo-Zuhause** aufgenommen, das mit der Integration geliefert wird: ein erfundenes Haus, Gelände und erfundene Entitäten. Sie zeigen die französische Oberfläche der Karte. Die Karte gibt es auf Französisch und Englisch: die unten zitierten Beschriftungen der Karte sind die der englischen Oberfläche, die von Home Assistant auf Deutsch.

![Gesamtansicht des Demo-Hauses](../images/06-vue-generale.jpg)

> [!TIP]
> **Einen Fehler gefunden? Eine Idee?** House View lebt von Ihren Rückmeldungen.
>
> 🐞 [Fehler melden](https://github.com/Elwinmage/ha-house-view-component/issues/new?template=bug_report.yml) · 💡 [Funktion vorschlagen](https://github.com/Elwinmage/ha-house-view-component/discussions/new?category=ideas) · 💬 [Frage stellen oder Ihr Haus zeigen](https://github.com/Elwinmage/ha-house-view-component/discussions)

## Inhalt

1. [Was Sie brauchen](#1-was-sie-brauchen)
2. [Installation](#2-installation)
3. [Die Karte zu einem Dashboard hinzufügen](#3-die-karte-zu-einem-dashboard-hinzufügen)
4. [Erste Einrichtung: Plan und Gelände](#4-erste-einrichtung-plan-und-gelände)
5. [Die Ansicht benutzen](#5-die-ansicht-benutzen)
6. [Der Editor](#6-der-editor)
7. [Die Einrichtung (⚙)](#7-die-einrichtung-)
8. [Mehrere Wohnorte](#8-mehrere-wohnorte)
9. [Der Demo-Modus](#9-der-demo-modus)
10. [Optionen der Karte](#10-optionen-der-karte)
11. [Häufige Fragen](#11-häufige-fragen)
12. [Rückmeldungen und Ideen](#12-rückmeldungen-und-ideen)

---

## 1. Was Sie brauchen

- **Home Assistant 2026.3 oder neuer**. Die Reinigung nach Räumen und das Symbol der Integration brauchen es; der Rest läuft auch mit älteren Versionen.
- **Einen Plan des Hauses**. Am vollständigsten ist ein **Sweet-Home-3D**-Plan (`.sh3d`, gespeichert mit Version 5.3 oder neuer); eine **IFC**-Datei (ArchiCAD, Revit, FreeCAD…) oder ein **SVG**-Plan gehen auch, und ganz ohne Datei zeichnet die Karte einen einfachen ([4.2](#42-einen-einfachen-plan-erstellen)). In einem Sweet-Home-3D-Plan sind wichtig:
  - eine **Ebene pro Geschoss** (Erdgeschoss, Obergeschoss, Keller…);
  - die **Wände**;
  - die **Räume**, gezeichnet mit dem Werkzeug *Räume erstellen*, und **benannt**: über den Namen werden sie mit den Bereichen von Home Assistant verknüpft;
  - die **Türen und Fenster** aus dem Katalog (sie schneiden die Wände aus und lassen sich animieren);
  - der **Kompass**, eingestellt auf Ihren Breitengrad und auf Norden (Sonne und Jahreszeiten hängen davon ab);
  - optional: Möbel, Lichter, Bäume und Gartenobjekte (Gartenhaus, Tor, Pool…).
- **Bereiche in Home Assistant** für Ihre Räume, mit den Lichtern, Sensoren und Rollläden darin: so weiß die Ansicht, was sie wo zeigen soll.

Das Gelände (Relief, Nachbargebäude, Straßen, Kataster, Luftbild) müssen Sie nicht liefern: die Integration lädt es selbst herunter (siehe [4.4](#44-das-gelände-abrufen)).

## 2. Installation

### 2.1 Die Integration installieren

**Aus dem Marketplace** (empfohlen): House View steht in dessen Katalog, es muss kein Repository hinzugefügt werden.

1. Das Repository mit dieser Schaltfläche im Marketplace öffnen: [![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Elwinmage&repository=ha-house-view-component&category=integration), oder in *Einstellungen → Marketplace* nach **House View** suchen.
2. Auf „Installieren“ klicken.

Bei einem Home Assistant vor 2026.11 funktionieren dieselben Schritte in HACS; danach Home Assistant neu starten.

**Von Hand**: `house_view.zip` der neuesten Version (es enthält die gebaute Karte) nach `config/custom_components/house_view/` entpacken, dann neu starten.

> Die Karte (die JavaScript-Datei) kommt mit der Integration und wird auf allen Dashboards von selbst geladen: es ist **keine Lovelace-Ressource** von Hand hinzuzufügen.

### 2.2 Das Zuhause hinzufügen

1. *Einstellungen → Geräte & Dienste → Integration hinzufügen →* **House View**.
2. Geben Sie dem Zuhause einen **Namen** (zum Beispiel „Haus“) und prüfen Sie seinen **Standort** auf der Karte: standardmäßig der von Home Assistant. Verschieben Sie die Markierung bei Bedarf auf das Haus: er dient für Sonne, Jahreszeiten und den Abruf des Geländes.
3. Bestätigen.

Jedes Zuhause ist ein Eintrag der Integration; für ein zweites Haus siehe [Mehrere Wohnorte](#8-mehrere-wohnorte).

## 3. Die Karte zu einem Dashboard hinzufügen

1. Ein Dashboard öffnen, in den Bearbeitungsmodus wechseln, *Karte hinzufügen*, dann nach **House View** suchen.
2. Die Optionen werden im visuellen Editor der Karte eingestellt (siehe [Optionen der Karte](#10-optionen-der-karte)). Am Anfang ist nur die Wetter-Entität nützlich.

In YAML genügt:

```yaml
type: custom:house-view-card
weather_entity: weather.haus
```

**Für eine große Darstellung** legen Sie die Karte in eine Ansicht vom Typ **Abschnitte** und stellen sie auf **volle Breite**: im Editor der Karte, Reiter *Layout*, die volle Breite einschalten. Mit der Option `height: fill` (Standard) nimmt sie dann die ganze verfügbare Breite und Höhe ein. Eine Ansicht vom Typ *Panel* (eine einzige Karte) ergibt ebenfalls Vollbild.

Solange kein Plan importiert ist, zeigt die Karte eine Meldung und eine Schaltfläche **⚙ Setup** (nur für Administratoren sichtbar).

![Leere Karte, vor dem Import des Plans](../images/01-carte-vide.jpg)

## 4. Erste Einrichtung: Plan und Gelände

Öffnen Sie ⚙ **Setup** (Schaltfläche der leeren Karte oder **Menü ⋮ → Setup**).

![Das Einrichtungsfenster einer leeren Karte](../images/02-configuration-vide.jpg)

### 4.1 Den Plan importieren

Klicken Sie unter **Plan of the house** auf *Import a plan* und wählen Sie Ihre Datei: Sweet Home 3D (`.sh3d`), IFC (`.ifc`) oder SVG (`.svg`). Der Plan wird im Browser gelesen (nur die Struktur bleibt: Ebenen, Wände, Räume, Öffnungen, Lichter, Möbel, Pflanzen), und ein **Bericht** listet auf, was gefunden wurde, mit eventuellen Hinweisen (Ebene ohne Räume, Kompass nicht eingestellt…).

![Der importierte Plan und sein Bericht](../images/04-plan-importe.jpg)

Das Haus erscheint sofort auf flachem Boden. Die Möbel werden mit ihren **eigenen 3D-Modellen** aus der Sweet-Home-3D-Datei gezeichnet (verschlankt, eine Farbe pro Material, die mittlere Farbe einer Textur); das Kästchen *Furniture drawn with the 3D models of the plan* kehrt zu einfachen Formen zurück. Ein Möbelstück, dessen Modell nicht im OBJ-Format ist, bleibt ein Kasten oder wird zum gleichnamigen Objekt des Katalogs.

> **Tipp**: hat ein Raum keinen Home-Assistant-Bereich mit demselben Namen, meldet die Einrichtung das. Sie können ihn im Editor von Hand verknüpfen ([6.5](#65-räume--bereiche-von-home-assistant)).

**Die Formate**:

- **Sweet Home 3D**: Ebenen, Wände, Räume, Türen und Fenster, Lichter, Möbel und Pflanzen.
- **IFC** (exportiert von ArchiCAD, Revit, FreeCAD, BlenderBIM…): die Geschosse werden Ebenen und die Räume (`IfcSpace`) Räume, mit den Wänden, Türen und Fenstern. Exportieren Sie die Räume mit: ohne sie gibt es keine Räume, also weder Lichter noch eine Verknüpfung mit den Bereichen.
- **SVG** (für ha-floorplan oder mit Inkscape gezeichneter Plan): jede geschlossene Form mit einem Namen (ihre id, ihr Inkscape-Label oder ein `<title>`) ist ein Raum; die id `area.wohnzimmer` ergibt „Wohnzimmer“. Inkscape-Ebenen mit Räumen werden Geschosse. Korrigieren Sie den **Maßstab** (*Scale: SVG units per meter*), wenn die angegebene Größe nicht stimmt. Ein SVG aus Rechtecken öffnet sich im einfachen Plan, um Türen und Fenster hinzuzufügen.
- **NeonPlan 3D** (Beta, `.json`): die Datei aus *Plan exportieren* von NeonPlan, seine Vollsicherung (Hauptplan) oder sein einfaches Importformat. Übernommen werden Etagen, Räume mit ihrem Bereich, Trennwände, Türen und Fenster mit ihren Sensoren (Kontakt, Rollladen), mit einem Licht verknüpfte Lampen, Möbel (Katalogobjekte, wo es eines gibt), Kameras und andere platzierte Geräte; Außenbereiche und Dächer aus Abschnitten nicht. Ein erneuter Import ersetzt, was ein früherer hinzugefügt hat, Ihre übrigen Änderungen bleiben. Umgekehrt liefert *Nach NeonPlan exportieren* eine Datei, die in NeonPlan über *Sicherung → Importieren…* geladen wird (mit Entitäten), und *Im NeonPlan-Importformat exportieren* das einfache Format ohne Entitäten. Gelände, Garten, Pool, Fahrzeuge und Solarmodule bleiben in der Ansicht.

Bei einem IFC-, SVG- oder einfachen Plan erhält jeder Raum eine Deckenleuchte, die von den Lichtern seines Bereichs geschaltet wird.

### 4.2 Einen einfachen Plan erstellen

Kein Plan? *Create a simple plan* (unter **Plan of the house**) öffnet einen Editor rechteckiger Räume; die 3D-Ansicht aktualisiert sich dahinter.

![Der einfache Plan: Räume, Türen und Fenster, dahinter die 3D-Ansicht](../images/35-plan-simple.jpg)

- **Räume**: *＋ Room* fügt einen neben dem vorigen hinzu, benannt nach einem noch nicht benutzten Home-Assistant-Bereich. Ziehen Sie einen Raum, um ihn zu verschieben, und seine Griffe, um seine Größe zu ändern: die Kanten haften an den Nachbarräumen, die sich dann ihre Wand teilen. Die Felder des gewählten Raums stellen Name, **HA-Bereich**, Breite, Tiefe und Lage ein.
- **Türen und Fenster**: wählen Sie *＋ Window*, *＋ Patio door* oder *＋ Door* und klicken Sie dann auf die Wand des Raums, an die sie kommt. Ziehen Sie sie entlang der Wand und stellen Sie Breite, Höhe und Brüstung ein.
- **Ebenen**: *＋ Level* fügt ein Geschoss hinzu, das den Umriss der Räume darunter übernimmt, zum Umbenennen und neu Aufteilen; die Raumhöhe wird pro Ebene eingestellt. Der Umriss der Ebene darunter bleibt gestrichelt sichtbar.
- **Dach und Ausrichtung**: Dach automatisch, Satteldach oder flach; Winkel von Norden (die Ausrichtung auf das Gelände korrigiert ihn danach).

Der Plan speichert sich selbst und öffnet sich wieder mit *Edit the simple plan*. Ein einfacher Plan ersetzt einen importierten Plan nach einer Bestätigung; platzierte Entitäten, Bewässerung, Zäune… bleiben erhalten. **Strg+Z** und die Pfeile **↶ ↷** oben im Panel machen die Änderungen am Plan rückgängig und stellen sie wieder her.

### 4.3 Von der Karte des Roboters ausgehen

Hat ein Saugroboter das Haus kartiert und liefert ein Kartenextraktor (Xiaomi Cloud Map Extractor, Roborock Custom Map…) seine Räume (Attribut `rooms`), erstellt die Schaltfläche *Plan from the robot's map* einen einfachen Plan mit diesen Räumen, in ihrer Größe und an ihrer Stelle. Es sind grobe Rechtecke, und nur die der Ebene des Roboters: passen Sie sie an und fügen Sie dann Türen, Fenster und weitere Ebenen im einfachen Plan hinzu.

### 4.4 Das Gelände abrufen

Das Gelände müssen Sie weder vermessen noch zeichnen: Die Integration lädt es aus öffentlichen, kostenlosen Daten, die vom Flugzeug aus (LiDAR-Laserscanning und Luftbilder des IGN in Frankreich, offene LiDAR-Vermessungen vieler Länder) oder von Satelliten (weltweites Copernicus-Modell mit 30 m) erfasst wurden.

![Ein Hanggarten, in der Karte nachgebaut: Stützmauern, Treppen, Terrassen, Zufahrt, Zäune und Tore, Pool, Teich und Regner, auf dem echten Relief](../images/vitrine.jpg)

Unter **Terrain (DTM)**:

1. **Source**: *Automatic (by country)* wählt in Frankreich die Dienste des IGN, anderswo die weltweiten offenen Daten (Mapterhorn für das Relief, OpenStreetMap für Gebäude und Straßen).
2. **Breite / Länge**: vom Standort des Zuhauses übernommen, also aus der Konfiguration von Home Assistant (*Einstellungen → System → Allgemein*), sofern Sie ihn beim Hinzufügen des Zuhauses nicht geändert haben. Sie können sie hier ändern.
3. **Size**: Größe des Geländes um das Haus (standardmäßig 120 m).
4. Optionen (Frankreich): Oberflächenmodell (Bäume und automatische Ausrichtung), Gebäude, Straßen und Kataster, Luftbild oder IGN-Karte auf dem Boden; Ausrichtung auf das nächste Gebäude (der Standort in Home Assistant ist oft ungenau).
5. Klicken Sie auf **Fetch the terrain**. Die Schritte erscheinen unter dem Formular (Lokalisierung, Relief, Oberfläche, Gebäude und Straßen, Foto).

![Abruf des Geländes](../images/05-terrain-recuperation.jpg)

Am Ende wird der Plan **automatisch auf das Gelände ausgerichtet** (Drehung, Versatz, Höhe), die gefundenen Bäume werden gepflanzt, und Relief, Straßen und Foto erscheinen.

Sie können auch eine Geländedatei laden (*Load a terrain .json*) oder die Ausrichtung im selben Abschnitt von Hand anpassen (Drehung, Versatz, Höhe).

Rund um das Haus endet das Gelände an der Außenseite der Wände und bleibt unter den Böden, gleich welche Höhe Sie ihm geben: Ein Keller oder ein halb im Hang liegendes Geschoss behält seine Räume frei von der Erde, die an seinen Wänden ansteht. Das richtet sich nach den Räumen des Plans und den Wänden um sie herum, Ebene für Ebene; liegt der Keller nur unter einem Teil des Hauses, bleibt das Gelände unter dem übrigen Erdgeschoss erhalten.

## 5. Die Ansicht benutzen

![Die Gesamtansicht](../images/06-vue-generale.jpg)

### 5.1 Sich bewegen

- **Ziehen** zum Drehen, **Mausrad oder Zwei-Finger-Zoom** zum Zoomen, **Rechtsklick / zwei Finger** zum Verschieben.
- Gezoomt wird **dort, wo der Mauszeiger steht oder zwischen den Fingern**, und beim Verschieben folgt der Boden den Fingern. Auf einem Touchscreen holt **ein gehaltener Finger** diesen Punkt in die Mitte der Ansicht.
- Auf einem Touchscreen tauscht die Option `touch_gestures: map` die Rollen, wie bei einer Karte: **ein Finger** verschiebt, **zwei Finger** zoomen, drehen (indem sie umeinander kreisen) und neigen (indem sie gemeinsam nach oben oder unten gleiten).
- Die **Ansichten** unten (Gesamtansicht, Ohne Dach, ein Schnitt je Geschoss, Von oben) setzen die Kamera neu. Eigene speichern Sie im Editor ([6.11](#611-bäume-außenobjekte-und-bodenkorrekturen)).
- Die **Ebenen** oben links (Roof, Ground floor, First floor) blenden das Dach und jedes Geschoss ein oder aus; 🌡 färbt die Räume nach ihrer Temperatur.

![Die Schaltflächen der Ebenen und Ansichten](../images/34-vues-niveaux.jpg)

| Schnitt durch das Erdgeschoss | Draufsicht |
|---|---|
| ![Schnitt durch das Erdgeschoss](../images/07-coupe-rez-de-chaussee.jpg) | ![Draufsicht](../images/08-vue-dessus.jpg) |

### 5.2 Die Räume

- Ein **Tippen auf einen Raum** zoomt hinein (das Dach und die Geschosse darüber verschwinden). Ein **zweites Tippen** schaltet seine Lichter ein oder aus. Die Schaltfläche **← Room** kehrt zur vorherigen Ansicht zurück.
- Im Zoom auf einen Raum werden nur **die Entitäten dieses Raums** gezeigt (die der Gesamtansicht verschwinden); der Saugroboter bleibt sichtbar, wenn er dort ist.

![Zoom auf das Wohnzimmer: Feuchte, CO₂, Rollladen und Fernseher des Raums](../images/09-zoom-sejour.jpg)

### 5.3 Die linke Spalte: das allgemeine Panel

Unter den Ebenen sammelt das **allgemeine Panel** die Sensoren und Schalter des ganzen Hauses (Außentemperatur, Alarm, Pumpe, Bewässerung…). Ein Tippen schaltet um, was sich umschalten lässt, und öffnet bei den anderen den Detaildialog.

### 5.4 Die Leiste und das Menü ⋮

Oben rechts:

- das **Alarm-Abzeichen**: grün, wenn alles in Ordnung ist, rot mit der Zahl der ausgelösten Alarme;
- eine Schaltfläche pro **Saugroboter**;
- das Menü **⋮**, das die gelegentlich genutzten Werkzeuge und die Verwaltung bündelt.

![Das Menü ⋮](../images/10-menu.jpg)

| Eintrag | Zweck |
|---|---|
| Preview | Eine Jahreszeit, ein Wetter oder eine Tageszeit erzwingen |
| Simulate a year | Die Jahreszeiten eines Jahres in wenigen Sekunden abspielen |
| Lock the camera | Die Kamera auf den Ansichten festhalten (Wandbildschirm) |
| Simulation | Einstellungen des Simulationsmodus (wenn die Karte im Simulationsmodus ist) |
| Demo | Panel des Demo-Zuhauses |
| Editor ✎ | Entitäten, Bewässerung, Zäune… platzieren (Administratoren) |
| Setup ⚙ | Plan, Gelände, Sicherung, Schutz (Administratoren) |

Häufig genutzte Werkzeuge können in der Leiste bleiben (Option *Buttons in the toolbar*), und das Menü lässt sich für Nicht-Administratoren ausblenden (Option *Hide the ⋮ menu*).

### 5.5 Die Alarme

Rauch-, Gas-, Kohlenmonoxid-, Wasserleck-, Problem-, Hitze-, Kälte- und Sabotagesensoren sowie ausgelöste Alarmanlagen werden von selbst erkannt. Wird ein Alarm ausgelöst, wird das Abzeichen rot und der **betroffene Raum** zeigt eine rote Glocke mit der Zahl der Alarme. Ein Tippen öffnet die Liste; ein Tippen auf einen Alarm öffnet seinen Detaildialog; die durchgestrichene Glocke ignoriert ihn.

![Ein Wasserleck in der Waschküche](../images/13-alarmes.jpg)

### 5.6 Wetter, Sonne und Jahreszeiten

- Die **Sonne** folgt der Uhrzeit und dem Datum des Zuhauses; die **Schatten** wandern im Lauf des Tages.
- Das **Wetter** kommt von der Wetter-Entität (Regen, Schnee, Gewitter, Nebel, Wolken, Wind). Ein Regenmesser oder eigene Windsensoren können es korrigieren (siehe Optionen).
- Die **Pflanzen** und der **Rasen** folgen den Jahreszeiten des Klimas der Breite: vier Jahreszeiten in gemäßigten Zonen, langer Winter und kurzer Sommer nahe den Polen, Regen- und Trockenzeit zwischen den Wendekreisen. Auf der Südhalbkugel ist alles umgekehrt.
- **Preview** (Menü ⋮): eine Jahreszeit, ein Wetter oder eine Tageszeit erzwingen, kombinierbar; zurück zum Live-Bild mit *Preview… ✕* oder nach 3 Minuten.

| Preview: Winter im Schnee | Simulate a year: der Herbst |
|---|---|
| ![Vorschau Winter und Schnee](../images/11-apercu-hiver-neige.jpg) | ![Ein Jahr simulieren, im Herbst](../images/12-annee-automne.jpg) |

**Simulate a year** spielt ein ganzes Jahr ab (standardmäßig 10 s, 5 bis 60 s), ab dem angezeigten Datum; ein Etikett zeigt das Datum. Am Ende kehrt die Ansicht zum vorherigen Datum zurück.

<p align="center"><img src="../images/anim-journee.webp" alt="Sonne und Schatten" width="290"> <img src="../images/anim-saisons.webp" alt="Jahreszeiten" width="290"> <img src="../images/anim-meteo.webp" alt="Wetter" width="290"></p>

### 5.7 Lichter, Rollläden und Fenster

Die Lichter jedes Raums beleuchten den Raum und seine Fenster. **Rollläden** fahren bis zu ihrer echten Position herunter, **Fenster** öffnen sich, **Schiebetüren** gleiten, **Türen** schwenken.

Ein **Klick auf ein Fenster oder eine Tür** öffnet oder schließt deren Rollladen – sonst den motorisierten Fensterantrieb oder das Garagentor – und ein **langer Druck** (eine halbe Sekunde) öffnet den Dialog dieser Entität oder den des Öffnungssensors, wenn sich nichts bewegt. Ist nichts Bewegliches verknüpft, geht der Klick an den Raum hinter der Öffnung, der wie gewohnt heranzoomt.

![Am Abend: Rollläden zu, Lichter an](../images/14-soiree-volets-lumieres.jpg)

<p align="center"><img src="../images/anim-lumieres.webp" alt="Lichter" width="290"> <img src="../images/anim-volets.webp" alt="Rollläden" width="290"> <img src="../images/anim-fenetres.webp" alt="Fenster" width="290"></p>

Mit der Integration [Window Airing](https://github.com/Elwinmage/ha-window-airing) blinkt ein **zu schließendes Fenster** rot unter einem roten Piktogramm eines offenen Fensters, und ein bei Regen offenes Fenster unter einem Regen-Piktogramm; ein Tippen auf das Piktogramm öffnet den Raumsensor der Integration. Diese Warnungen bleiben außerhalb des Alarm-Abzeichens.

<p align="center"><img src="../images/anim-aeration.webp" alt="Ein zu schließendes Fenster" width="290"></p>

### 5.8 Der Saugroboter

Ein Tippen auf die Schaltfläche des Roboters öffnet die Raumauswahl: Räume auf dem Plan wählen, dann *Clean* (außerdem *Start*, *Pause*, *Dock*). Während der Reinigung fährt ein 3D-Roboter, der aktuelle Raum wird mit seinem Prozentsatz eingefärbt, die noch anstehenden Räume werden getönt, ein fertiger Raum funkelt, und ein Ring um die Schaltfläche zeigt den Gesamtfortschritt. Bei einem Fehler blinken Raum und Roboter rot. In den Einstellungen des Roboters bringt *View the rooms are picked from* die Karte für die Auswahl in eine gewählte Ansicht – etwa von oben – und danach wieder zurück.

> **Vor der Reinigung nach Räumen**: Die Karte schickt dem Roboter die Home-Assistant-**Bereiche** der gewählten Räume (Aktion `vacuum.clean_area`). Drei Verknüpfungen müssen daher stehen, sonst lehnt der Roboter den Auftrag ab, reinigt nichts oder den falschen Raum:
> 1. die Räume sind **in der Integration des Roboters angelegt** (benannte Räume seiner Karte, in der Hersteller-App erstellt und von der Integration gelesen);
> 2. jeder dieser Räume ist in den Einstellungen der Staubsauger-Entität **mit einem Home-Assistant-Bereich verknüpft** (*Einstellungen → Geräte & Dienste*, Entität des Roboters, Zuordnung seiner Räume zu Bereichen);
> 3. jeder Raum des Plans ist **mit demselben Bereich verknüpft** (§ 6.5).
>
> Ein Raum des Plans ohne Bereich kann nicht gewählt werden; ein Raum, dessen Bereich der Roboter nicht kennt, wird von der Integration abgelehnt, deren Meldung unter den Schaltflächen erscheint.

![Der Roboter bei der Reinigung](../images/15-aspirateur.jpg)

<p align="center"><img src="../images/anim-aspirateur.webp" alt="Saugroboter" width="440"></p>

### 5.9 Bewässerung, Pool und Teich

Öffnet ein Ventil, leuchten die **Tropfleitungen** blau auf und ein nasser Fleck wächst; die **Regner** zeigen ihren Strahl und ihren Sektor. Der Poolroboter fährt über den Boden, solange seine Entität aktiv ist; das Wasser bewegt sich. Die Lampen des Pools färben abends das Wasser, und die Rollabdeckung rollt über das Wasser; ein Klick öffnet oder schließt sie.

| Regner im Morgengrauen | Pool und Teich |
|---|---|
| ![Regner im Morgengrauen](../images/16-arrosage.jpg) | ![Pool und Teich](../images/17-piscine-etang.jpg) |

<p align="center"><img src="../images/anim-arrosage.webp" alt="Bewässerung" width="290"> <img src="../images/anim-piscine.webp" alt="Pool" width="290"> <img src="../images/anim-etang.webp" alt="Teich" width="290"></p>

### 5.10 Raumkarten

![Raumkarten](../images/demo-cartes-pieces.jpg)

Das Thermometer bei den Ebenen-Schaltflächen zeigt eine **Raumkarte**: jedes Tippen geht zur nächsten Messgröße — Temperatur, Luftfeuchtigkeit, CO₂ — und dann zurück zu den normalen Böden. Jeder Raum nimmt die Farbe seines Werts an, die Legende in der linken Spalte gibt die Skala. Ein Raum nimmt den Sensor, den sein Home-Assistant-Bereich nennt (Temperatur- und Feuchtigkeitssensor eines Bereichs), sonst den ersten Sensor dieser Art im Bereich. Angeboten werden nur Größen, die mindestens ein Raum hat; der Tooltip eines Raums zeigt alle.

### 5.11 Alarme, die dorthin führen

![Alarme, die dorthin führen](../images/demo-alarme-bandeau.jpg)

Wenn ein Alarm ausgelöst wird (Rauch, Leck, Gas, Einbruch, ein Auto mit Störung, ein offen gebliebener Kühlschrank…), **blinkt der Boden seines Raums rot** und er zählt auf dem Abzeichen. Das **Banner** in der Mitte der Ansicht ist den **kritischen** Alarmen vorbehalten: Feuer, Gas, Kohlenmonoxid, Wasserleck, Hitze oder Frost, Kühl- oder Gefriergerät offen oder zu warm, **CO₂** über `co2_alarm` (standardmäßig 1500 ppm, 0 für nie), **Fenster bei Regen offen** (der Regen, den die Ansicht zeigt: `weather_entity`, korrigiert durch `rain_entity`), **jemand von einer Kamera gesehen, während das Haus leer ist** (alle abwesend oder Alarmanlage auf Abwesend) und die auslösende Alarmanlage des Hauses. Es sagt, was ausgelöst hat, warum und in welchem Raum. **Zum Raum** zoomt darauf; ✓ blendet das Banner aus (der Alarm bleibt auf dem Abzeichen gezählt), ✓✓ blendet alle neuen Alarme aus. Ein später erneut ausgelöster Alarm zeigt sein Banner wieder. Die Optionen `show_alarm_banner` und `room_alarm_blink` schalten das eine oder andere ab.

### 5.12 Das Bedienfeld eines Raums

![Das Bedienfeld eines Raums](../images/demo-panneau-piece.jpg)

Beim Zoom auf einen Raum mit Bereich trägt die linke Spalte sein **Bedienfeld** auf durchsichtigem Grund: die Taste ⏻ schaltet **den ganzen Raum** — aus, wenn etwas an ist, sonst an (die Lichter oder was `room_power_domains` nennt) — und die Entitäten des Bereichs warten in **aufklappbaren Listen nach Art**: Lichter, Schalter, Rollläden, Klima, Medien, Sicherheit, Geräte und Szenen, Melder, Sensoren. Ein Tippen schaltet, was geschaltet werden kann, startet eine Szene oder ein Skript und öffnet sonst den Dialog; ⋯ öffnet ihn immer. Einstellungen und Diagnosen der Geräte bleiben außen vor.

### 5.13 Verfolgte Gegenstände und Haustiere

![Die Anwesenden](../images/demo-personnes.jpg)

Was man bei sich trägt — ein **Handy**, **Schlüssel** mit Tracker, eine **Uhr**, eine Tasche — wird durch einen kleinen leuchtenden Gegenstand über einem Lichtkreis in seinem Raum markiert, mit seinem Namen darüber (✎ → *Verfolgte Gegenstände*). Es wird keine Figur gezeichnet: Die Ansicht zeigt, was gefunden wurde, keine vermutete Person. Die **Haustiere** (✎ → *Haustiere*) werden dort markiert, wo eine Kamera sie zuletzt gesehen hat — in der Mitte ihres Sichtfelds — mit der vergangenen Zeit („Minou · 23 min“); ein Tippen auf den Namen öffnet diese Kamera.

### 5.14 Wo ist …? und Sprachbefehle

![Wo ist …? und Sprachbefehle](../images/demo-ou-est.jpg)

🔍 im Menü ⋮ (oder in der Leiste mit `toolbar_buttons: [find]`) öffnet die **Suche**: Räume, Personen, **Dinge zum Wiederfinden** (✎ → *Dinge zum Wiederfinden*: Schlüssel mit Tag, Fernbedienung, Telefon), platzierte Entitäten, Objekte, Maschinen, Autos und Kameras, nach ihrem Namen in jeder Sprache. Ein Treffer zoomt auf seinen Raum und ein **gelber Ring** pulsiert an der Stelle. Was klingeln kann, trägt eine 🔔.

🎤 (`voice` in `toolbar_buttons`) öffnet die **Sprachbefehle**: das Mikrofon des Browsers, wo vorhanden (sonst tippen). „Zeige die Küche“, „wo ist Léa?“, „lass mein Telefon klingeln“ erledigt die Ansicht selbst, in den acht Sprachen der Karte; alles andere geht an **Assist**, dessen Antwort im Fenster steht.

### 5.15 Zeitreise

🕘 im Menü ⋮ spielt die **letzten 24 Stunden** oder **7 Tage** noch einmal ab: Lichter, Rollläden, Türen und Fenster, Personen, Alarme und die Sonne nehmen ihren damaligen Zustand an, aus dem Verlauf von Home Assistant. Die Leiste unten trägt den Schieberegler, Wiedergabe / Pause und die Geschwindigkeit (×60, ×600, ×3600). **Ereignisse** listet geöffnete Türen und Fenster, Schlösser, Alarme, Kommen und Gehen — ein Tippen springt dorthin — und **Während Sie weg waren** die der letzten Abwesenheit. In der Vergangenheit lässt sich nichts schalten; ✕ kehrt zu jetzt zurück.

### 5.16 Der Energiefluss

![Der Energiefluss](../images/demo-energie.jpg)

⚡ im Menü ⋮ zeigt den **Energiefluss** in einer Ecke: Sonne, Netz, Batterie und Haus, mit Strichen, die entlang dessen laufen, was von einem zum anderen fließt — umso schneller, je mehr Leistung. Die Leistungssensoren kommen aus dem **Energie-Dashboard** von Home Assistant; ✎ → *Energiefluss* wählt andere, sagt, ob Netz oder Batterie umgekehrt zählen, und ob der Fluss beim Öffnen angezeigt wird.

### 5.17 Wandtablets (Kiosk)

Der Abschnitt *Wandtablet* der Kartenoptionen: nach **kiosk_idle** Sekunden ohne Berührung verlässt die Ansicht den gezoomten Raum und kehrt zur Ansicht der Karte zurück, kann dann **langsam um das Haus kreisen** (`kiosk_orbit`) und wird **nachts abgedunkelt** (`night_dim`, nachts von Sonnenuntergang bis -aufgang oder zwischen `night_from` und `night_to`). Eine Berührung bringt alles zurück.

### 5.18 Was Frigate sieht

![Was Frigate sieht](../images/demo-frigate-plan.jpg)

Mit [Frigate](https://frigate.video) und MQTT erscheinen eine **Person**, eine **Katze**, ein **Hund** (oder ein Auto, ein Fahrrad…), die eine auf dem Plan platzierte Kamera sieht, **an ihrer Stelle**, unter einer Nadel mit ihrem Symbol, gefolgt von einer **Spur** der letzten Minute. Die Integration hört `frigate/events` ab und liest die Größe der Erkennungsbilder aus der Frigate-Konfiguration: dort ist nichts einzustellen. Die Position kommt vom unteren Rand des Erkennungsrahmens — wo die Füße den Boden berühren: ohne Kalibrierung aus Ausrichtung und Neigung der Kamera geschätzt; ist die Kamera **kalibriert** (✎ → *Kameras*, siehe unten), liegt sie auf wenige Dezimeter genau. Eine von Frigate gesehene Katze platziert auch das Tier aus ✎ → *Haustiere*. `show_frigate: false` blendet sie aus.

### 5.19 Tageszusammenfassung und „wann…?“

![Tageszusammenfassung und „wann…?“](../images/demo-resume-journee.jpg)

📄 im Menü ⋮ fasst die **letzten 24 Stunden** aus dem Verlauf zusammen: wie lange das Haus leer war, wer wann ging und zurückkam, Alarme und ihre Dauer, was die Kameradetektoren sahen, geöffnete Türen und Fenster und wie oft. *Mit Assist erzählen* lässt es vom Konversationsagenten von Home Assistant in wenigen Sätzen umformulieren (dem der Option `summary_agent`, falls angegeben). In den Sprachbefehlen werden „**wann** ging das Garagentor auf?“, „wann kam Léa zurück?“ mit den letzten Momenten der Woche beantwortet, in den acht Sprachen.

### 5.20 Das Zigbee-Netz

🖧 im Menü ⋮ öffnet das **Netz**, zwei Filter zum Ankreuzen: **Offline-Geräte** markiert die gerade nicht verfügbaren rot auf dem Plan und listet die **instabilsten** der Woche (wie oft sie ausfielen) — ein Tippen führt zum Gerät; **Vermaschung und Verbindungsqualität** zeichnet die Verbindungen zwischen Geräten, grün, orange oder rot je nach Qualität. Die Verbindungen kommen von ZHA; mit Zigbee2MQTT wird nur die von jedem Gerät empfangene Qualität (`linkquality`) gezeigt. Ein Gerät steht dort, wo eine seiner Entitäten platziert ist, sonst in der Mitte des Raums seines Bereichs.

### 5.21 Der Strompreis

![Der Strompreis](../images/demo-prix-tempo.jpg)

Der Energiefluss (⚡) zeigt auch den **aktuellen Preis** und ob er günstig, mittel oder teuer ist (gegenüber den Preisen des Tages oder nach Nebenzeiten), die **Tempo-Farben** von heute und morgen und **wann ein Großgerät** für zwei Stunden Laufzeit zu starten ist: das Tief der kommenden Preise, wenn der Sensor sie liefert (Nordpool, Octopus, EPEX Spot, Tibber…), sonst der Beginn der nächsten Nebenzeit. An einem roten Tag erinnert in der Hauptzeit eine Warnung daran. Ohne Leistungssensor zeigt die Schaltfläche ⚡ nur den Preis.

### 5.22 Der Gastmodus

👤 im Menü ⋮ (`guest` in `toolbar_buttons`) versetzt die Karte in diesem Browser in den **Gastmodus**: die Ansicht bleibt lebendig, aber nur was `guest_allow` erlaubt, lässt sich schalten — standardmäßig Lichter, Rollläden, Heizung, Fernseher und Szenen. **Schlösser, Alarm, Garage und Tor** nie, und Editor, Einrichtung, Sprachbefehle, Zeitreise, Tageszusammenfassung und Netz verschwinden. Zum Verlassen wird das **Editor-Passwort** verlangt, wenn eines gesetzt ist (⚙) — ohne Passwort kann ihn jeder verlassen. `guest_mode: true` (für ein Tablet, mit `browsers`) erzwingt ihn ohne Ausweg.

### 5.23 Per Bluetooth orten

Ein Ding aus „Wo ist…?“, dessen Entität ein **Telefon** von Private BLE Device (sein IRK-Schlüssel), das **iBeacon** der Companion-App oder ein **Bluetooth-Gerät** (Anhänger, Sensor) ist, wird danach auf dem Plan platziert, wie laut die Scanner es hören: die **Shellys** ab Gen2, die **ESPHome-Proxys**, der Adapter von Home Assistant. Jeder Scanner steht dort, wo sein Gerät platziert ist — ein Shelly hinter dem Lichtschalter oder am Rollladenmotor steht schon an seinem Platz. Mit drei oder mehr Scannern auf der Etage hat das Ding eine Position; der **Fleck** darum zeigt, wie weit es sein kann (das Bluetooth-Signal ist verrauscht: 2 bis 3 m rechnen); mit einem oder zwei ist es vor allem der Raum. „Wo ist…?“ führt dorthin. `show_ble: false` schaltet es ab.

### 5.24 Die Feste

Die Ansicht schmückt sich zur passenden Zeit von selbst:

<p align="center"><img src="../images/anim-fetes.webp" alt="Feste" width="660"></p>

- **Weihnachten** (1. Dezember bis 6. Januar): Lichterketten an Dächern, Zäunen und den Nadelbäumen im Garten, die in der Dämmerung angehen, Baum und Geschenke am Eingang, Kränze an den Türen; bei Schnee oder Frost erscheint ein Schneemann.
- **Halloween** (15. Oktober bis 1. November): Kürbisse am Eingang, Spinnweben; nachts Nebel, Fledermäuse und ab und zu ein Gespenst vor einem Fenster.
- **Ostern** (7 Tage vorher bis Montag): Hasen kommen aus ihrem Bau, laufen durch den Garten und verstecken Schokoladeneier an Bäumen, Mauern und Zäunen. **Tippen Sie ein Ei an, um es zu finden**: Der Zähler oben folgt der Suche, je Browser für sich; ↻ beginnt neu, wenn alle gefunden sind.
- **Feuerwerk**: bei Einbruch der Nacht am **Nationalfeiertag** (nach dem Land von Home Assistant, in den Farben der Flagge), um Mitternacht zu **Neujahr** und an den Tagen, die Sie hinzufügen. Es beleuchtet das Haus und spiegelt sich in Pool und Teich.

| Weihnachten | Halloween |
|---|---|
| ![Weihnachten](../images/demo-fete-noel.jpg) | ![Halloween](../images/demo-fete-halloween.jpg) |
| **Ostern** | **Feuerwerk** |
| ![Ostern](../images/demo-fete-paques.jpg) | ![Feuerwerk](../images/demo-fete-feu-artifice.jpg) |

Die Vorschau (Menü ⋮) zeigt ein Fest jederzeit. Ein Alarm in der Mitte der Ansicht hält die Animationen an. `show_festive: false` entfernt alles von einem Dashboard.

## 6. Der Editor

Nur für Administratoren: **Menü ⋮ → Editor**. Der Editor ist ein **Menü aus Abschnitten**. Ein Abschnitt öffnet sich in einem eigenen Fenster über dem Menü; ein Element einer Liste (eine Tropfleitung, eine Zone, eine Entität…) öffnet sich über dem Abschnitt. Der Pfeil **←** führt zum Fenster darunter zurück. Alles wird von selbst gespeichert; **Esc** bricht das laufende Zeichnen ab. Die Punkte dessen, was gerade bearbeitet wird, erscheinen als Punkte in der Ansicht: **Ziehen Sie einen, um ihn zu verschieben**. **Strg+Z** macht die letzte Änderung rückgängig, gleich in welchem Abschnitt, und **Strg+Y** stellt sie wieder her (beim Zeichnen nimmt Strg+Z zuerst den letzten Punkt zurück); auf einem Tablet tun die Pfeile **↶ ↷** oben in jedem Fenster dasselbe.

![Das Menü des Editors](../images/18-editeur.jpg)

### 6.1 Platzierte Entitäten

Um eine Entität in der Ansicht zu platzieren (Temperatur, Licht, Schalter, Rollladen…):

1. *Add an entity*: die Liste bietet zuerst die Entitäten des aktuellen Raums an, nach Gerät gruppiert (das ganze Haus mit einem Tippen, mit Suche).
2. Tippen Sie in der Ansicht auf die gewünschte Stelle. Das Etikett lässt sich danach **durch Ziehen verschieben** (bei geöffnetem Editor).
3. Einstellen: **Mount** (auf dem Boden, an einer Wand, frei in der Höhe, auf dem Dach, auf dem Bildschirm), **Display** (Etikett mit Wert oder nur Symbol), Beschriftung, Symbol, Farbe, Aktion beim Tippen (Detaildialog, umschalten, nichts). Ist das Dach eingeblendet, heftet ein Tipp oder ein Ziehen auf das Dach die Entität daran — auch eine Kamera —, und sie nimmt ihre eigene Befestigung wieder an, sobald sie vom Dach gezogen wird.

Die Entitäten sind in **Ebenen** geordnet:

- **Gesamtansicht**: in der Gesamtansicht gezeigt (oder nur in der Ansicht ihres Geschosses). Mit dem Kästchen *Shown over the roof* lässt sich zum Beispiel die Temperatur eines Raums von Weitem ablesen.
- **Raum**: nur im Zoom auf ihren Raum gezeigt – außer wenn das Kästchen *Shown in the general view too* angekreuzt ist, dann bleiben sie auch in der Gesamtansicht (mit *Shown over the roof*, falls das Dach sie verdeckt).

![Die Entitäten der Gesamtansicht](../images/19-entites-vue-generale.jpg)

Um **die Entitäten eines Raums** zu bearbeiten, tippen Sie bei geöffnetem Editor auf den Raum in der Ansicht: er wird herangezoomt und ein **rotes Band** zeigt, dass Sie diesen Raum bearbeiten. Die dann hinzugefügten Entitäten gehören nur zu diesem Raum; platzieren Sie sie auf dem Boden, an einer Wand oder in der Luft.

![Bearbeitung der Entitäten des Wohnzimmers, rotes Band](../images/20-entites-piece.jpg)

> Eine bereits in einem Raum platzierte Entität der Gesamtansicht wechselt mit *Visible → Its room only* in diesen Raum.

Ein platziertes **Licht** wird an dieser Stelle zu einer echten Lichtquelle (Spot, Pendelleuchte, Lampe, Lichtband oder unsichtbar; Höhe und Reichweite einstellbar; an einer Wand: eine Wandleuchte).

Eine Entität kann auch **auf dem Bildschirm** statt auf dem Plan liegen (Befestigung *On the screen (HUD)*): ihr Etikett hält dann einen Platz der Ansicht — oben links, unten in der Mitte… — und bleibt dort, was auch immer die Kamera tut, wie eine Plakette des allgemeinen Panels, aber frei platziert. Ziehen Sie es bei geöffnetem Editor oder geben Sie seine *Position (%)* ein (0 = links oder oben, 100 = rechts oder unten); es bleibt immer ganz innerhalb der Ansicht. Es folgt den Ebenen wie die anderen: eine Entität eines Raums erscheint nur im Zoom auf diesen Raum (oder auch in der Gesamtansicht, wenn angekreuzt), eine Entität der Gesamtansicht nur in der Gesamtansicht. Um mehrere hinzuzufügen, stellen Sie *New entities* auf *On the screen (HUD)*: sie kommen direkt auf den Bildschirm, eine unter der anderen, ohne Tipp auf den Plan — auch ein Link-Abzeichen. Ein Licht auf dem Bildschirm ist keine Lichtquelle des Plans mehr, und eine Kamera lässt sich dort nicht ablegen.

Die Befestigung kann auch **auf dem Dach** sein: das Etikett klebt an der Dachfläche, folgt ihrer Neigung und wird mit dem Dach in einer Schnittansicht ausgeblendet. Ein **Link-Abzeichen** (*Add a link*) trägt überhaupt keine Entität: wie die anderen platziert und gezeichnet, öffnet es beim Tippen ein Dashboard oder eine Adresse im Vollbild oder eine beliebige Lovelace-Karte (wie ein Link der antippbaren Zonen); Beschriftung und Symbol sind optional (ohne Beschriftung nur das Symbol, etwa `mdi:lightning-bolt` auf der Seite *Energy*, um sie aus der Ansicht zu erreichen). Eine platzierte Entität kann dasselbe mit Aktion beim Tippen = *Open the link*: das Abzeichen zeigt dann ihren Wert, und das Tippen führt zum Dashboard.

### 6.2 Allgemeines Panel

Die Sensoren und Schalter der linken Spalte, in der gewünschten Reihenfolge, mit Beschriftung, Symbol und Aktion beim Tippen (automatisch, umschalten, Detaildialog, nichts).

![Das allgemeine Panel: die Poolpumpe](../images/21-panneau-general.jpg)

### 6.3 Alarme

Automatische Erkennung ein oder aus, Glocken in den Räumen, von Hand hinzugefügte Entitäten, ignorierte Entitäten. Jeder Alarm der Liste trägt eine Rundumleuchte: an, er erscheint im Banner (kritisch); aus, er bleibt auf dem Abzeichen. Ein Tippen ändert diese Wahl, Alarm für Alarm.

![Einstellungen der Alarme](../images/22-alarmes-editeur.jpg)

### 6.4 Klickbare Zonen

Ein **Mediaplayer** auf einem Möbelstück des Plans (antippen) oder auf einem Rechteck an einer Wand oder auf dem Boden; ein **Aquarium** der Integration [reeftank](https://github.com/Elwinmage/ha-reeftank-component) auf einem Rechteck in der Größe des Beckens. Ein Tippen öffnet den Player oder die Aquariumansicht der Karte [ha-reef-card](https://github.com/Elwinmage/ha-reef-card); das Rechteck eines Aquariums zeigt diese Ansicht live, Fische inklusive, nie verzerrt. Beim Platzieren leuchtet die anvisierte Fläche auf; eine Zone wird durch Ziehen verschoben. Ein **Link** (*Add a link*) öffnet eines von drei Dingen. Ein **Dashboard** von Home Assistant, in der Liste der Dashboards und dann unter seinen Ansichten gewählt: Die Ansicht öffnet sich über das ganze Fenster, ohne das Menü von Home Assistant, unter einer Leiste mit einem Zurück-Pfeil und den Tabs des Dashboards. Seine Karten funktionieren wie dort, eine Karte, die zu einer anderen Ansicht eines Dashboards führt, bleibt in diesem Fenster, und das Zurück des Browsers oder des Telefons schließt es wie der Pfeil. Ein Dashboard, das Home Assistant selbst erzeugt (*Overview*, eine eingebaute Strategie), und die anderen Seiten (*Energy*, *Settings*, ein von Hand eingegebener Pfad) öffnet Home Assistant selbst, mit seinem Menü. Eine **Adresse** (`https://…`, `http://…` oder ein Pfad des Servers wie `/local/plan.html`) öffnet sich genauso, im Vollbild in einem Rahmen unter dem Zurück-Pfeil, mit einer Schaltfläche, die sie in einem Tab öffnet, für Seiten, die sich nicht einrahmen lassen; eine `http`-Adresse kann in einem über `https` geöffneten Home Assistant nicht angezeigt werden (der Browser blockiert sie), dann wird der Tab angeboten. Oder eine beliebige **Lovelace-Karte** (ihre Konfiguration als JSON, z. B. `{"type": "picture-entity", "entity": "camera.garden"}`), in einem Fenster über der Ansicht. Auf einem Rechteck erscheint der Link als Kachel mit Symbol und Name (Symbol und Kachel optional). Links aus einer früheren Version funktionieren weiter: Der Pfad eines Dashboards öffnet es auf diese Weise, eine vollständige Adresse öffnet sich als Adresse.

![Klickbare Zonen](../images/29-zones.jpg)

### 6.5 Räume ↔ Bereiche von Home Assistant

Jeder Raum des Plans wird mit dem Home-Assistant-Bereich **gleichen Namens** verknüpft (Akzente und Groß-/Kleinschreibung werden ignoriert). In diesem Abschnitt wählen Sie Raum für Raum einen anderen Bereich oder keinen.

![Räume und Bereiche von Home Assistant](../images/23-pieces-zones-ha.jpg)

### 6.6 Türen und Fenster

Die Öffnungen des Plans, nach Ebene und Raum; mit **Pick on the view** tippen Sie ein Fenster direkt an (es leuchtet beim Überfahren auf). Jede Öffnung lässt sich verknüpfen mit:

- einem **Offen/Geschlossen-Sensor** (`binary_sensor`);
- einem **motorisierten Öffner** (`cover` des Fensters);
- einem **Rollladen** (`cover`), für Fenster und Schiebetüren.

Ein Raum mit **nur einem Fenster** wird von selbst mit dem Fenstersensor, dem Öffner und dem Rollladen seines Bereichs verknüpft (wenn es von jedem genau einen gibt); ein Raum mit nur einer Tür mit seinem Türsensor. Eine von Hand gewählte Verknüpfung hat Vorrang; eine automatische lässt sich entfernen.

![Die Schiebetür des Wohnzimmers und ihre Verknüpfungen](../images/24-portes-fenetres.jpg)

<p align="center"><img src="../images/anim-porte.webp" alt="Türen" width="300"> <img src="../images/anim-garage.webp" alt="Garagentore" width="660"></p>

### 6.7 Pools und Teiche

*＋ Pool* oder *＋ Pond*, dann den Umriss von oben gesehen zeichnen: **Rectangle** (zwei gegenüberliegende Ecken) oder **Free shape** (Punkt für Punkt, dann *Finish*). Stellen Sie Namen, Wasserfarbe, Tiefe (0,2 bis 6 m) und, falls vorhanden, den **Reinigungsroboter** ein (`binary_sensor`, `switch`, `input_boolean`, `vacuum`, `light`, `fan` oder `sensor` — und jede andere Entität, indem Sie ihre ID in die Auswahl eintippen; ein Wert über null zählt als aktiv). Das Gelände wird ausgehoben: senkrechte Wände, flacher Boden und Beckenrand beim Pool; abfallender Boden und Kieselufer beim Teich.

**Lampen im Wasser**: *＋ Lamp* fügt einen Scheinwerfer in der Wand der gewählten Seite hinzu (Stelle entlang der Seite und Tiefe einstellbar), verbunden mit einem Licht oder einer Steckdose. Ein farbiges Licht gibt seine eigene Farbe, sonst wird die im Editor gewählte Farbe genommen; eingeschaltete Lampen färben Wasser und Becken, nachts umso mehr.

**Rollabdeckung**: *＋ Roller cover* fügt eine Lamellenabdeckung hinzu, die von der gewählten Seite über das Wasser rollt, mit der Wickelwelle auf dem Beckenrand oder im Wasser versenkt. Eine `cover`-Entität gibt ihre Position (0 bis 100 %), eine `switch`-, `input_boolean`- oder `binary_sensor`-Entität sagt nur offen oder geschlossen (aktiv = geschlossen, *Swap* dreht die Lesart um). Ein Klick auf die Abdeckung in der Ansicht öffnet oder schließt sie. Ein Klick auf eine Lampe schaltet sie ebenso. Im Editor schalten diese Klicks nichts: sie öffnen den betreffenden Pool und umrahmen im Panel die angezielte Lampe oder Abdeckung. Bei aufgerollter Abdeckung antwortet die Wickelwelle auf den Klick.

Für beide zeigt die Schaltfläche 🎯 neben der Seitenliste die Seiten auf dem Boden: die benutzte Seite ist gelb, und der nächste Klick in der Ansicht nimmt die nächstgelegene. *Testen* (💡 für eine Lampe, ▶ für die Abdeckung) zeigt das Ergebnis, ohne die Entitäten anzurühren: die Lampe leuchtet allein, zu jeder Stunde, und die Abdeckung schließt und öffnet sich wieder, in ihrem wirklichen Tempo. Ein zweiter Klick beendet die Vorschau, die auch endet, wenn das Fenster des Pools geschlossen wird.

**Aufgelegte Plane**: *＋ Laid sheet* fügt eine Abdeckung ohne Wickelwelle hinzu — eine **Luftpolsterfolie** oder eine **Winterabdeckung**, in eigener Farbe —, die über das ganze Becken gelegt oder abgenommen wird und dabei ein- und ausblendet. Jede Entität offen / geschlossen legt sie auf (aktiv = aufgelegt, *Swap* dreht die Lesart um). Mit der Integration [Pool Cover Detection](https://github.com/Elwinmage/ha-pool-cover-component) verknüpft, die per Kamera erkennt, welche Abdeckung auf dem Wasser liegt, zeichnet die Ansicht bei einem auf zwei Arten geschlossenen Becken die richtige: ihren Sensor *Cover type* (oder ihren Binary Sensor *Cover deployed*) sowohl der Rollabdeckung als auch der Plane geben; die Rollabdeckung schließt sich nur, wenn die Kamera die Lamellen sieht, die Plane nur bei ihrer eigenen Art.

**Abdeckungserkennung**: Ist die Integration [Pool Cover Detection](https://github.com/Elwinmage/ha-pool-cover-component) installiert, bietet das Fenster eines Pools oder Spas ihre Geräte an (eines pro Kamera, die ein Becken beobachtet). Es genügt, das des Beckens zu wählen: sein Zustand (abgedeckt oder nicht) und sein Typ (Rollladen, Luftpolsterplane, Winterabdeckung) steuern Rollladen und aufgelegte Plane ohne eigene Entität. Ein Rollladen (oder eine Abdeckung ohne Typ) schließt den Rollladen; eine Luftpolster- oder Winterplane legt die Plane auf, im Aussehen und in der Farbe dieses Typs; ohne gezeichneten Rollladen wird ein von der Kamera gesehener Rollladen flach mit seinen Lamellen aufgelegt. Eine Abdeckung mit eigener Entität (etwa ein motorisierter Rollladen mit seiner Position) behält sie. Was die Kamera sieht, steht unter der Liste.

![Ein gezeichneter Pool](../images/25-piscines-editeur.jpg)

> Ein in Sweet Home 3D gezeichneter Pool bleibt, wie er ist.

**Belüfter**: *＋ Aerator*, dann auf das Wasser des Beckens tippen: Dort wird ein Sprudelstein auf den Grund gelegt (📍, um ihn mit einem Tipp woanders hinzulegen; solange das Becken im Editor geöffnet ist, lässt sich sein Punkt auch in der Ansicht ziehen wie eine Ecke des Umrisses, ohne das Wasser zu verlassen). Verknüpfen Sie ihn mit der Steckdose seiner Luftpumpe — oder mit dem, was meldet, dass sie läuft: ein Kontakt, die Leistung der Steckdose — und stellen Sie die Breite des Sprudelns ein. Er sprudelt, solange seine Entität aktiv ist; ein Tipp auf seine Blasen in der Ansicht schaltet ihn ein oder aus (eine Entität, die sich nicht schalten lässt, öffnet ihr Informationsfenster). ▶ zeigt ihn in Betrieb, ohne die Entität anzurühren.

**Inseln** (Teich): *＋ Island (Rectangle)* oder *＋ Island (Free shape)*, dann wie den Umriss ins Wasser zeichnen. Der Boden bleibt dort erhalten, etwas über dem Wasser, mit einem Kieselufer: darauf lässt sich ein Baum pflanzen (Abschnitt **Bäume**) oder eine Entität platzieren.

**Fische** (Teich): die Fische kommen aus dem Hauskatalog (zuerst der Koi-Karpfen). Fügen Sie pro Sorte eine **Gruppe** mit Anzahl und Größe hinzu: für 3 rote Koi, 1 rot-weißen und 2 gelbe sind es drei Gruppen (Benigoi × 3, Kohaku × 1, Yamabuki Ogon × 2). Mit *Colours of my own* wählen Sie die Farbe des Körpers, die der Flecken, das Muster (einfarbig, große, mittlere oder kleine Flecken) und glänzende Schuppen. Jeder Fisch hat seine eigene, immer gleiche Zeichnung; er schwimmt durchs Wasser, weicht Ufern und Inseln aus, nimmt beim Abtauchen die Farbe des Wassers an und folgt den Jahreszeiten: den ganzen Sommer lebhaft, wird er im Herbst langsamer und verbringt den Winter fast reglos am Grund; ein Kälteeinbruch bremst ihn auch im übrigen Jahr.

**Wasserpflanzen**: Die **Seerose** und die **Lotosblume** werden im Abschnitt **Bäume** gepflanzt, mit einem Tipp auf das Wasser eines Beckens. Im Winter sind sie verschwunden, im Frühling wachsen sie aus dem Wasser, im Sommer blühen sie und im Herbst gehen sie zurück. Während die Ansicht bearbeitet wird, werden sie unabhängig von der Jahreszeit wie im Sommer gezeigt, ausgewachsen und in Blüte (durchscheinend, wenn die Jahreszeit nichts von ihnen zeigt): So lassen sich ihr Platz, ihre Ausdehnung und die Farbe ihrer Blüten auch im Winter wählen.

**Eis**: War es zwei Tage lang kälter als −2 °C, friert das Wasser der Teiche und Pools zu (nie das eines Whirlpools): Eine rissige Eisschicht bedeckt es, darunter bewegt sich nichts mehr, und ein laufender Belüfter hält ein Loch offen. Es taut, wenn es wieder mild wird. Die Temperaturen der letzten sieben Tage stammen aus dem Verlauf von Home Assistant: die des Außenthermometers der Karte (`temperature_entity`), sonst die der Wetter-Entität.

![Ein Teich mit Insel, Kirschbaum und Koi](../images/36-etang-ile-carpes.jpg)

### 6.8 Saugroboter

Für jeden Roboter (Liste *Robot*):

- **Place the dock**, dann auf den Boden tippen; seine **Richtung** einstellen (oder *Aim with a tap*);
- **Robot position**: Roborock (offizielle Aktion), Attribute einer Entität (Kartenextraktoren) oder keine (geschätzter Weg);
- **Kalibrierung**: Drehung, Spiegelung, Maßstab; *Calibrate with a tap*, wenn der Roboter seine Station verlassen hat;
- **Karte des Roboters** über dem Plan, um sie auszurichten: mit einem Kartenextraktor (Kalibrierpunkte) legt sie sich selbst; mit der offiziellen Roborock-Integration zeigen Sie die Station mit einem Tippen (*The dock is here on the map*);
- Farben des Roboters und des aktuellen Raums, *Show this robot on the view*, *Test the animation*.

![Einstellungen des Saugroboters](../images/30-aspirateur-reglages.jpg)

### 6.9 Bewässerung

- **Drip lines** (Tropfleitungen): eine Leitung pro Ventil (`switch`, `valve`, `input_boolean`), Punkt für Punkt gezeichnet, mit Schlauchfarbe, Durchfluss und Tropferabstand.
- **Sprinklers** (Regner): ein Kreis pro Ventil, mit einem oder mehreren Regnern aus dem Katalog (Hunter PSU, SRM, PGJ, PGP, MP Rotator oder generisch), ihrer Reichweite, Richtung und ihrem Winkel (*Aim* mit einem Tippen). Die Modelle stammen aus dem Hauskatalog (Abschnitt `sprinklers`): ein neues kommt dort hinzu, ohne neue Karte.
- Ein Ventil kann **mehrere Leitungen oder Kreise** steuern: wählen Sie für jede dieselbe Entität, sie schalten gemeinsam ein.
- **Test the animation**: 30 s beschleunigte Bewässerung, ohne ein Ventil zu öffnen.

![Der Editor der Bewässerung](../images/26-arrosage-editeur.jpg)

### 6.10 Zäune

*Fence from the cadastre* (die Flurstücke des Hauses sind vorausgewählt; **nur in Frankreich**, da das Kataster von den Diensten des IGN kommt: anderswo zeichnen Sie den Zaun von Hand) oder *Draw a fence* Punkt für Punkt. Jede Seite hat ihren Typ (Maschendraht, Holz, Mauer, Hecke oder offen, wo kein Zaun steht; ein Tor wird unter *Gates* hinzugefügt und öffnet den Zaun von selbst) und ihre Höhe; *Edit the sides* ändert eine Seite, teilt sie oder entfernt einen Punkt. Die Typen stammen aus dem Hauskatalog: Die Palette zeigt von jedem eine Vorschau neben der Farbe, die seine Seiten beim Bearbeiten in der Ansicht kennzeichnet. Eine Mauer oder eine Ziegelmauer kann eine **Abdeckung** tragen (Stein, hochkant gesetzte Ziegel, Dachziegel, gekantetes Blech…), in Ihrer eigenen Farbe: Sie wird in der Palette unter der Höhe gewählt und Seite für Seite verlegt.

![Zäune](../images/27-clotures.jpg)

<p align="center"><img src="../images/anim-portails.webp" alt="Tore" width="440"></p>

### 6.11 Bäume, Außenobjekte und Bodenkorrekturen

- **Bäume**: fälschlich erkannte löschen, neue pflanzen (Art aus dem Katalog und Höhe), rückgängig machen, alle wiederherstellen. Die Arten findet man durch Tippen im Suchfeld über ihrer Liste: einige Buchstaben des Namens, ohne auf Großschreibung und Akzente zu achten, des lateinischen Namens oder des Namens in einer anderen Sprache; die Eingabetaste nimmt die erste gefundene. Eine blühende Art kann eine eigene Blütenfarbe bekommen. Wasserpflanzen (Seerose, Lotosblume) werden mit einem Tipp auf das Wasser eines Beckens gesetzt, mit ihrer Ausdehnung statt der Höhe.
- **Außenobjekte** (Gartenhaus, Tor…): ausblenden, Höhe, Versatz, Drehung.
- **Ebenen des Plans**: ein mit eigenen Wänden gezeichneter Anbau (Gartenhaus, Technikraum) wird im Gelände neu gesetzt – Höhe, Lage in Ost-West- und Nord-Süd-Richtung –, während der übrige Plan stehen bleibt. Der Boden unter dem Anbau und die Höhe seines Fußbodens werden angezeigt, um beide in Übereinstimmung zu bringen. Was auf der Ansicht platziert wurde (Entitäten, Zonen, Linien), folgt nicht.
- **Terrassen** (*Terraces*): ein Rechteck oder eine freie Form zeichnen, dann den Belag anhand von Vorschaubildern wählen (Holz, Fliesen, Stein, Beton, einfarbig), eine eigene Farbe, die Höhe und die Dicke. Der Boden wird darunter eingeebnet, ein Pool darin wird ausgespart, und die Punkte bleiben änderbar (verschieben, hinzufügen, entfernen).
- **Außentreppen** (*Drives and paths* → *As a flight of steps*): Ein zwischen einem tiefen und einem hohen Punkt gezeichneter Weg wird zur Treppe im Belag des Wegs; der Boden wird darunter geöffnet und eine durchquerte Stützmauer unterbrochen.
- **Dächer**: Ein für den Plan zu aufwendiges Dach wird aus dem Oberflächenmodell des Geländes gelesen. Geben Sie seinen Umriss an (Punkt für Punkt gezeichnet, von den Wänden des Plans mit Dachüberstand oder vom Gebäude der Karte übernommen), und die Dachflächen werden darin gefunden, entlang ihrer Firste, Grate und Kehlen geschnitten; verschieben, ergänzen oder entfernen Sie Punkte des Umrisses, um nur einen Teil des Hauses zu decken – das Dach des Plans bleibt überall sonst. Mehrere Dächer auf verschiedenen Höhen in einem Umriss – ein Geschoss über einem Flügel, ein Anbau – werden getrennt gelesen, eines je Ebene: Jedes wird ein Eintrag der Liste, mit eigener Farbe und eigener Höhenkorrektur, und das untere wird unter den Dachüberstand des oberen geführt. Was kein Dach des Hauses ist, wird nicht gelesen: die Krone eines Baums darüber, ein Carport, von dem der Plan nichts weiß. Ein Plan ohne Dach bekommt eines: eine Platte je Raum seiner obersten Ebene, jede auf der Höhe ihrer eigenen Wände, und keine über einem Raum, den nur eine Brüstung umgibt – eine Terrasse bleibt offen. Wo sich nichts lesen lässt — ein Schuppen unter Bäumen, ein Anbau, der für die Vermessung zu klein ist, ein Gelände ohne Oberflächenmodell — wird das Dach gezeichnet: Wählen Sie seine **Form** (flach, Pult-, Sattel- oder Walmdach), seine Neigung und seine Ausrichtung, und es setzt sich von selbst auf die Wände des Plans. Ein Anbau, der als eigene Ebene gezeichnet ist (Schuppen, Technikraum), bekommt seines mit einem Klick: *Dach über „Name der Ebene“*.
- **Bodenkorrekturen**: Jede vorhandene Korrektur ist in der Ansicht umrandet und benannt, und ein Tippen wählt sie in der Liste aus. Stützmauer — mit einer anhand von Vorschaubildern gewählten Verkleidung (Putz, Stein, Ziegel…), einer Farbe sowie Krone und Fuß, die an beiden Enden verschieden sein können —, unbedecktes Plateau, Pinsel (anheben, ausheben, glätten), deren Wirkung vor dem Klick sichtbar ist, Geländeschnitt. Ein Werkzeug, das eine Art zeichnet, zeigt nur diese Art (*Shown on the view* holt die anderen zurück). Sie gelten in der Reihenfolge, in der sie gezeichnet wurden; eine Mauer hat keinen Einfluss hinter einer anderen Mauer, und ein entlang einer Mauer gezeichnetes Plateau bleibt auf seiner Seite. Eine Mauer erhält die Abdeckung Ihrer Wahl (Steinplatten, Ziegel-Rollschicht, Ziegel, gekantetes Blech…) in Ihrer Farbe, und *＋ Add a point* / *− Remove a point* oben in einem Abschnitt formen eine freie Linie oder einen freien Umriss um.
- **Ansichten**: die Liste der allgemeinen Ansichten und dann die der Räume. 📷 neben einem Namen macht die aktuelle Kamera zu seiner Standardansicht, ↺ stellt die ursprüngliche wieder her; eine allgemeine Ansicht lässt sich unter einem neuen Namen hinzufügen und löschen. Bei einem Raum zuerst darauf zoomen: Dann erscheint sein 📷. ✎ benennt eine allgemeine Ansicht um; ohne eigenen Namen folgen die Ansichten des Plans der Sprache der Oberfläche, und ein Schnitt trägt den Namen, den sein Geschoss im Plan hat.

![Bäume](../images/28-arbres.jpg)

### 6.12 Der Katalog der Bäume und Objekte

Die Baumarten (mit ihrem Aussehen in jeder Jahreszeit), die Gartenobjekte oder Möbel, die statt einfacher Kästen gezeichnet werden, und die Fische der Teiche kommen aus dem [Hauskatalog](https://github.com/Elwinmage/house-catalog). Dasselbe gilt für die Beläge der Wege und Terrassen, die Verkleidungen der Stützmauern und die Zaunarten, jeweils mit Vorschau dort, wo man sie auswählt. Die Integration aktualisiert ihn von selbst über GitHub (Gerät *House view catalog*: eine Update-Entität pro Abschnitt, ein Schalter für automatische Updates, eine Schaltfläche für ein sofortiges Update) und funktioniert offline mit der mitgelieferten Kopie.

Um **einen eigenen Baum oder ein eigenes Objekt** zu erstellen, benutzen Sie den [Katalog-Editor](https://github.com/Elwinmage/catalog-editor): eine Home-Assistant-Karte, in der Form, Farben und Jahreszeiten mit sichtbarem Ergebnis eingestellt werden. Was Sie speichern, nutzt die Ansicht sofort, und Sie können es danach dem gemeinsamen Katalog vorschlagen (ein Pull Request auf GitHub), damit alle davon profitieren.

### 6.13 Solarmodule

![Zwei Modulfelder auf derselben Dachfläche des Demo-Hauses](../images/demo-solaire-vue.jpg)

Ein **Modulfeld** ist ein Raster von Modulen auf einer Dachfläche: es nimmt ihre Neigung an und wird mit dem Dach in einer Schnittansicht ausgeblendet.

1. *Modulfeld hinzufügen*, dann **Auf ein Dach legen**: Tippen Sie auf das Dach an der Stelle der Feldmitte (das Dach muss angezeigt werden). Erneut tippen, um es zu verschieben.
2. Stellen Sie das Raster ein: **Modul** (die Formate des Hauskatalogs: die generischen, ein benanntes Modell sobald der Katalog es enthält, jedes mit seiner Nennleistung), **Reihen**, **Spalten**, **Abstand**, **Drehung auf dem Dach** und **liegend** für Module auf der Seite. Die Dachneigung und die Richtung, in die die Module schauen, stehen neben dem Namen des Feldes.
3. **Module**: Tippen Sie auf einen Platz des Rasters, um ihn mit dem **Leistungssensor** seines Mikro-Wechselrichters zu verbinden, seine **Seriennummer** einzutragen oder anzugeben, dass dort **kein Modul** liegt (ein Kamin, ein Dachfenster).
4. **Erzeugung des Feldes**: die Leistung des ganzen Feldes, für Module ohne eigenen Sensor – ein Wechselrichter für den String, jede Anlage, die nicht Enphase ist. Jedes Modul zeigt dann den gleichen Anteil der Nennleistung, und keines wird als defekt gemeldet (ein einziger Sensor sagt nichts über ein Modul).

Ein Feld, das schon auf einem Dach liegt, wird **an einem seiner Module gezogen**: dieses Modul bleibt unter dem Zeiger, und das Feld nimmt die Neigung des Dachs an, auf dem es losgelassen wird. Eine Dachfläche kann beliebig viele Felder tragen.

**Aus Enphase importieren** liest die in Enlighten gezeichnete Anordnung, füllt das Raster mit seinen Reihen, seinen Spalten und der Seriennummer jedes Moduls und verbindet dann die Module, deren Seriennummer in genau einem Sensor vorkommt (*Über die Seriennummer verbinden* tut das jederzeit erneut). Eine Anlage mit mehreren Feldern ergibt **ein Feld pro Teilfeld**: das bearbeitete nimmt das größte, die anderen kommen in die Liste und warten darauf, auf ihr Dach gelegt zu werden. Das Gateway (Envoy / IQ Gateway) speichert keine Anordnung, daher der Weg über das Enlighten-Konto, das in den Optionen der Integration eingetragen wird (*Einstellungen → Geräte & Dienste → House View → Konfigurieren → Enphase-Panel-Anordnung*); es wird nie etwas ohne Aufforderung gelesen. Wo das Feld am Haus sitzt, bleibt das, was Sie auf dem Dach platziert haben: Enlighten kennt nur eine Zeichnung. Weist Enlighten ab oder fällt aus, zeigt die Meldung unter dem Feld die Antwort unverändert und markierbar: Ein HTTP 502 kommt von seinem Gateway und erledigt sich meist nach einigen Minuten von selbst. Jedes Array wird ein eigenes Feld: Die Meldung des Imports nennt sie einzeln mit ihrem Raster und ihrer Modulzahl, und die Liste der Felder kommt wieder nach vorn, wenn ein Import mehrere angelegt hat. Ein noch nicht gelegtes Feld nennt Neigung und Ausrichtung seiner Zeichnung, was sagt, auf welche Dachfläche es gehört, und die Plätze, die die Zeichnung frei lässt, bleiben frei: Ein Feld hat die Form seines Arrays, nicht die seines Rechtecks.

![Ein Feld einstellen: Modul, Raster, Produktion und Legen auf das Dach](../images/demo-solaire-editeur.jpg)

![Nach einem Enphase-Import: Jedes Array wird ein Feld, in der Liste benannt](../images/demo-solaire-import.jpg)

**Auf jedes Modul schreiben** wählt, was in der Ansicht daraufkommt: nichts, was es gerade liefert (W) oder was es heute geliefert hat (Wh). Beschrieben werden nur Module mit dem jeweiligen Sensor, und die Zahlen verschwinden, sobald die Ansicht so weit weg ist, dass sie sich überlagern würden. In der Ansicht dreht ein **langer Druck auf ein Feld** die drei weiter, bis die Seite neu geöffnet wird – der Editor behält die Ausgangswahl. Home Assistant liefert die Tagesenergie jedes Mikrowechselrichters ausgeschaltet aus: Die Schaltfläche **Tagesenergie der Module einschalten** schaltet sie für die Seriennummern des Feldes ein, danach findet die Suche über die Seriennummer sie. Bedenken Sie, dass die Tageswerte eines Envoy bekanntlich zu spät zurückgesetzt werden oder entgleisen.

![Dasselbe Feld nach einem langen Druck: was jedes Modul heute geliefert hat](../images/demo-solaire-jour.jpg)

Ein Tippen auf ein Modul öffnet den Dialog seines Sensors, sonst den der Produktion des Feldes; ist nichts verknüpft, zeigt ein kleines Fenster, was die Ansicht vom Feld weiß (Anzahl der Module, Spitzenleistung), und sagt, was fehlt. *Entitäten über die Seriennummer finden* sucht zuerst die Nummer des Mikrowechselrichters (die setzt Home Assistant in seine Entitäten je Modul), dann die des Moduls; tragen mehrere Entitäten dieselbe Nummer – Leistung, letzte Meldung, Energie des Tages –, wird die genommen, die eine Leistung in Watt liest.

In der Ansicht nimmt jedes Modul die Farbe dessen an, was sein Mikro-Wechselrichter liefert – dunkel in Ruhe, bis zum Gold der vollen Sonne –, fängt die Sonne als Reflex ein, wenn das Auge im gespiegelten Strahl liegt, und **blinkt rot**, wenn es viel weniger liefert als die anderen Module seines Feldes (ein Schatten, ein defekter Mikro-Wechselrichter). Ein Tippen auf ein Modul öffnet seinen Sensor.

### 6.14 Kameras

Eine **Kamera** wird wie ein Etikett auf dem Plan platziert – ein Auge dort, wo sie angeschraubt ist, standardmäßig an einer Wand – und sie sagt, was sie sieht.

1. *Kamera hinzufügen*, dann **Auf dem Plan platzieren**: Tippen Sie auf die Wand, an der sie hängt. Später ziehen Sie das Auge, um es zu verschieben.
2. **Kamera**: die `camera.*`-Entität von Home Assistant. Was sagt, was sie sieht, wird dann von selbst eingetragen, wenn die Namen dem der Kamera folgen (Frigate: `binary_sensor.<kamera>_person_occupancy`, `sensor.<kamera>_person`); *Entitäten finden* sucht erneut, und beide lassen sich auch von Hand setzen.
3. **Person gesehen** und **Auto gesehen**: eine Anzahl oder ein einfaches Ja. **Bleibt sichtbar für** ist das X von „vor weniger als X Minuten gesehen“.
4. **Licht des Ortes**: die Lampe (oder die Steckdose), die das beleuchtet, was die Kamera beobachtet. **Nachts von selbst einschalten** lässt die Ansicht es beim Öffnen des Fensters einschalten, sobald die Sonne untergegangen ist.

Solange etwas gesehen wird, wird das Auge rot und daneben stehen Abzeichen – eine Person, ein Auto, mit der Anzahl in Klammern, wenn es mehr als eines ist. Ein Abzeichen bleibt die ganze Dauer, nachdem das Letzte gegangen ist, und verschwindet dann von selbst, ohne auf etwas anderes zu warten.

Ein Tippen auf die Kamera öffnet ihren Stream über der Ansicht, mit einer Schaltfläche für Vollbild. Ist die **Advanced Camera Card** (die frühere Frigate-Karte) installiert, nutzt das Fenster sie; andernfalls zeichnet Home Assistant das Livebild selbst.

Ist ein Licht verknüpft, trägt das Fenster eine Glühbirne, gelb erleuchtet, solange das Licht an ist: ein Tippen schaltet es von Hand ein oder aus. Nachts schaltet die Ansicht es beim Öffnen des Fensters ein und beim Schließen wieder aus, wenn *Nachts von selbst einschalten* angehakt ist – sie löscht nur, was sie selbst eingeschaltet hat, nie das, was Sie eingeschaltet haben. Maßgeblich ist die Uhrzeit, die die Ansicht zeigt, auch die eines vorgeschauten Abends.

**Reolink und Frigate.** Die Detektoren einer Kamera werden auch aus **ihrem Gerät** ausgefüllt: Eine Reolink liefert ihre eigenen (Person, Fahrzeug, Tier, Paket…), wie ihre Entitäten auch heißen, selbst umbenannt, und die Endungen ihrer Streams (`_fluent`, `_clear`, `_lens_0`…) werden ignoriert. Wenn **Frigate** ebenfalls Kameras überwacht, bietet **Erkennung durch** an, stattdessen seine Erkennungen zu nutzen (oft die besseren für Personen, Autos und Tiere): Die Frigate-Kamera gleichen Namens wird von selbst gewählt, eine andere lässt sich in der Liste wählen, und *die Kamera selbst* kehrt zu den Detektoren des Geräts zurück. **Kritischer Alarm, wenn jemand gesehen wird, während das Haus leer ist** (standardmäßig angehakt) macht eine gesehene Person zum kritischen Alarm, wenn alle Personen von Home Assistant abwesend sind oder die Alarmanlage auf Abwesend steht.

### 6.15 Geräte

![Der 3D-Drucker auf einem Regal der Garage, mit seiner Restzeit](../images/demo-imprimante-vue.jpg)

**Geräte** sind die Maschinen, die allein arbeiten: ein **3D-Drucker**, eine **Waschmaschine**, ein **Geschirrspüler**. Jede ist ein kleines Modell auf dem Boden – dunkel im Ruhezustand, erleuchtet im Betrieb, in Bewegung bei der Arbeit – mit der Restzeit darüber.

1. *3D-Drucker hinzufügen* (oder eine Waschmaschine, oder einen Geschirrspüler), dann **Auf dem Boden platzieren**: Tippen Sie auf den Boden, auf dem die Maschine steht. **Drehung** bestimmt, wohin sie schaut, und **Höhe** hebt sie über diesen Boden – ein Drucker auf einer Arbeitsplatte, eine Waschmaschine auf einem Sockel.
2. Verbinden Sie, was sie sagt: **Zustand**, **Fortschritt**, **Restzeit** und **Störung**. Bei einem Drucker füllt *Entitäten finden* sie von einer beliebigen aus – Moonraker, OctoPrint, Bambu Lab und PrusaLink benennen ihre alle nach dem Drucker, eine genügt also. **Die Restzeit ist in** erzwingt Sekunden oder Minuten, wenn der Sensor eine nackte Zahl liefert.
3. **Kameras, die sie beobachten**: eine oder mehrere Kamera-Entitäten, gezeigt im Fenster, das ein Tippen auf die Maschine öffnet, zusammen mit Zustand, Fortschritt und Restzeit.

Während der Arbeit bewegt sich das Modell: der Druckkopf fährt über sein Portal und das Portal steigt mit dem Druck, die Trommel der Waschmaschine dreht sich hinter ihrem Glas. Bei einer Störung blinkt die Maschine rot und ein Warnzeichen steht darüber.

Bei einem Drucker ist **Bild des Teils** die Vorschau des Slicers (die Thumbnail-Kamera von Moonraker, das Cover-Bild von Bambu Lab). Ihr Umriss wird gelesen und auf der Platte in 3D aufgerichtet und wächst mit dem Druck. Ist der Druck fertig, leuchtet das Teil grün; es verschwindet von selbst nach **Fertiges Teil bleibt**, wenn der nächste Druck beginnt, oder wenn Sie darauf tippen – dann steigt es auf, dreht sich einmal und ist fort.

![Das Fenster, das ein Tippen auf den Drucker öffnet: Zustand, Fortschritt und Restzeit](../images/demo-imprimante-fenetre.jpg)

![Die Waschmaschine bei der Arbeit in der Waschküche](../images/demo-lave-linge.jpg)

![Der Geschirrspüler bei der Arbeit in der Küche](../images/demo-lave-vaisselle.jpg)

### 6.16 Fahrzeuge

![Das Auto ist tagsüber unterwegs: sein Umriss in der Garage, seine Entfernung und sein Chip am Rand der Ansicht](../images/demo-voiture-sortie.jpg)

Die **Fahrzeuge** sind die Autos des Hauses, dort gezeichnet, wo sie stehen: in der Garage, in der Einfahrt. Jedes ist ein kleines Modell aus einer **Silhouette** des Katalogs (Kleinwagen, Kompaktwagen, Limousine, Kombi, SUV, Coupé, Cabrio), in seiner Farbe.

1. *Fahrzeug hinzufügen*, dann **eine** seiner Entitäten wählen (seinen Tracker, seinen Tankstand…): Die anderen werden auf demselben Gerät gesucht — Anwesenheit, Störung, Kraftstoff oder Batterie, Licht, Verriegelung, Verdeck, Bild —, samt Name und Silhouette. Die Entitäten von **BavarianData** (BMW) werden an ihrem Namen erkannt, die jeder anderen Integration an ihrer Art. *Seine Entitäten finden* wiederholt das jederzeit, ohne bereits Ausgefülltes anzutasten.
2. **Parken**: Tippen Sie auf den Platz des Autos, wenn es zu Hause ist. **Drehung** richtet es aus, **Höhe** hebt oder senkt es (eine Platte, eine Rampe, die das Gelände nicht kennt). In einem Raum steht es auf dem Boden und verschwindet mit seiner Ebene; draußen folgt es dem Gelände. Solange der Abschnitt geöffnet ist, ziehen Sie das Auto in der Ansicht, um es zu verschieben; seine Silhouette wird über ihre Miniatur gewählt.
3. **Farbe**: die vom Auto gemeldete (der Lack, den BavarianData liefert), sonst die der Silhouette — oder Ihre eigene. **Warnung unter** legt fest, ab wann der Tank als niedrig gilt (standardmäßig 15 % oder 8 L, je nach Einheit des Sensors), und **Symbol** erzwingt Zapfsäule oder Batterie.

Ist das Auto **unterwegs** (sein Tracker hat die Zone *home* verlassen), weicht das Modell seinem gestrichelten **Umriss**, mit Entfernung und Dauer der Abwesenheit, und ein **Chip** steht am Rand der Ansicht, auf der Seite, auf der sich das Auto befindet. Bei einer **Störung** blinkt die Karosserie rot unter einem Warndreieck, und die Störung zählt im Alarm-Badge; fällt der **Tank** (oder die Batterie) unter die Schwelle, blinkt ein oranges Symbol. Ist das Auto unterwegs, bleiben diese Zeichen auf seinem Umriss und auf seinem Chip. Die Lampen leuchten mit denen des Autos, und das Verdeck eines Cabrios klappt ein, wenn es offen ist. Ein Tipp auf das Auto oder seinen Chip öffnet sein Fenster: wo es ist, was es meldet, sein Füllstand, seine Verriegelung.

![Das Auto meldet eine Störung und sein Tank ist fast leer](../images/demo-voiture-alerte.jpg)

### 6.17 Möbel und Gegenstände

Neben den Möbeln des Plans werden die Gegenstände des [Hauskatalogs](https://github.com/Elwinmage/house-catalog) (Sitzmöbel, Tische, Betten, Stauraum, Küchenmöbel, Haushaltsgeräte, Bad, Dekoration, Gartenmöbel) frei platziert, auf einem Boden oder draußen auf dem Gelände.

- **Gegenstand hinzufügen**: in der Bilderliste wählen (die Suche kennt die Namen in allen Sprachen, *Stuhl*, *Herd*…), dann auf einen Boden oder das Gelände klicken, wo er hin soll.
- **Verschieben**: bei geöffnetem Abschnitt in der Ansicht ziehen; ein Tippen klappt ihn im Panel auf. **Kopieren** stellt einen gleichen ab (eine Reihe Stühle).
- **Größe und Drehung**: jede Seite in cm (*Größe des Katalogs* stellt seine eigene wieder her), die Drehung in Grad.
- **Materialien**: die Teile einer Farbe bilden ein Material (das Holz der Beine, der Stoff des Sitzes…); jedes erhält eine eigene Farbe und/oder eine Textur aus dem Abschnitt `materials` des Katalogs (Hölzer, Stoffe, Leder, Steine, Metalle…). Eine Farbe tönt die Textur: ein Samt in jeder Farbe. ↺ stellt den Katalog wieder her.
- **Verknüpfte Entität** (optional): ein Tippen auf den Gegenstand öffnet dann das Fenster der Entität oder schaltet sie; solange sie an ist, leuchtet der Gegenstand in der Farbe ihres Lichts (Lampe, Fernseher…).
- Ein Gegenstand, dessen Eintrag nicht mehr im Katalog ist, wird als graue Box gezeichnet, und sein Fenster sagt es.

Die Gegenstände des Katalogs ersetzen auch Möbel eines Sweet-Home-3D-Plans, deren Name eines ihrer Schlüsselwörter enthält, wenn der Plan sie als Boxen zeichnet (§ 6.12).

### 6.18 Verfolgte Gegenstände

Die **Gegenstände**, die man bei sich trägt, in ihrem Raum markiert. *Verfolgte Gegenstände finden* fügt jede `person.*` von Home Assistant mit dem Raumsensor ihres Handys hinzu, und jedes Gerät, das **Bermuda** verfolgt (`sensor.<gerät>_area`: Handy, Uhr, Tracker…), wobei aus dem Namen erraten wird, was es ist. Für jeden: **Person oder Tracker** (optional; abwesend wird der Gegenstand nicht gezeigt), **Raumsensor** (sein Zustand ist Name oder ID eines Bereichs oder eines Raums des Plans; ohne ihn wird das Attribut `area` der Entität gelesen), **Gegenstand** (Handy, Schlüssel, Uhr, Tracker, Geldbörse, Tasche — Zeichnung und Symbol), eine **Farbe** und **Klingeln lassen** (siehe unten). Die Zeile jedes Gegenstands sagt, wo die Ansicht ihn gerade platziert.

### 6.19 Dinge zum Wiederfinden

Was die Suche finden und klingeln lassen kann: ein Tag am Schlüssel, eine Fernbedienung, ein Telefon. **Entität**: sein Tracker oder eine Entität seines Bereichs; sein Raum ist der des Bereichs, sonst der aus seinen Attributen (Bermuda, ESPresense).

**Klingeln lassen**, für eine Person oder ein Ding:
- **Android-Telefon**: die Companion-App stellt die Alarmlautstärke ein und spricht dann die **Nachricht** über den Alarmkanal mit voller Lautstärke, auch stummgeschaltet — wie die Automatisierung `command_volume_level` + `TTS`.
- **iPhone**: eine kritische Mitteilung, die auch stummgeschaltet klingelt.
- **Ein Benachrichtigungsdienst**: die Nachricht geht an ihn.
- **Ein Skript, eine Taste, eine Sirene …**: ein Skript erhält die Nachricht in seiner Variablen `message`, eine Taste wird gedrückt, alles andere eingeschaltet.

### 6.20 Energiefluss

Die Leistungssensoren des Schemas (W oder kW): Sonne, Netz (+ Bezug, − Einspeisung), Batterie (+ Entladung, − Ladung), Haus und Ladestand der Batterie. Die des Energie-Dashboards werden von selbst übernommen; ein hier gewählter Sensor ersetzt seinen. Das Haus wird aus den anderen berechnet, wenn kein Sensor es angibt.

### 6.21 Kameras: Modell und Sichtfeld

![Kameras: Modell und Sichtfeld](../images/demo-camera-champ.jpg)

Im Fenster einer Kamera (✎ → *Kameras*): **Modell** wählt ihr Modell im Katalog — Bullet, Dome, Turret, Türklingel, Schwenk-Neige, Fisheye oder eine Reolink RLC-810A, RLC-510A, RLC-520A, Video Doorbell … — und *Modell anhand des Geräts finden* liest das Modell, das Home Assistant kennt. Das Modell zeichnet die Kamera an ihrer Wand und gibt **Bildwinkel** und **Reichweite**; beides lässt sich von Hand einstellen. **Ausrichtung** dreht sie, **Neigung nach unten** senkt den Blick. *Sichtfeld zeichnen* legt es vor die Kamera: hellblau, rot und pulsierend, solange etwas erkannt wird. Neben **Person** und **Auto** nehmen *Weitere Erkennungen* Lkw, Motorrad, Fahrrad, Hund, Katze, Vogel, Tier, Paket (die Namen von Frigate und Reolink werden von selbst gefunden). Außerhalb des Editors wird das Sichtfeld nur gezeichnet, solange die Kamera etwas sieht: sonst ist nur die Kamera zu sehen.

### 6.22 Kühl- und Gefriergeräte

Wie jedes Objekt aus dem Katalog platziert (✎ → *Objekte*: Kühlschrank, Side-by-Side, Gefrierschrank, Gefriertruhen in drei Größen, Weinkühlschrank), hat ein Kühlgerät eine **Überwachung**: sein **Türsensor** öffnet in der Ansicht die Tür (oder den Deckel), und ein **Alarm** wird ausgelöst, wenn die Tür länger als die Frist offen bleibt oder die **Temperatur** die Schwelle übersteigt (standardmäßig die des Katalogs: 8 °C für einen Kühlschrank, −15 °C für ein Gefriergerät). Im Alarm blinkt es rot, ein Symbol nennt den Grund, und der Alarm zählt im Badge. Die Geräte (✎ → *Geräte*) kennen auch **Wäschetrockner** und **Backofen**, und ein Halo am Boden zeigt eine arbeitende Maschine.

### 6.23 Haustiere

Die Katze, der Hund: *Haustier hinzufügen*, sein **Name**, seine **Art** (Katze, Hund, anderes Tier) und seine **Farbe**. Das Tier wird dort markiert, wo eine Kamera es zuletzt gesehen hat, in der Mitte dessen, was sie am Boden sieht, mit der vergangenen Zeit: für eine Katze der Katzendetektor der Kamera (Frigate: `cat`), sonst ihr Tierdetektor (Reolink: `animal`); für einen Hund ebenso. **Kameras, die es sehen können** beschränkt die Suche auf bestimmte Kameras (die Katze der Nachbarn läuft am Tor vorbei…). Die Zeit ist die, zu der der Detektor aufhörte, es zu sehen, oder jetzt, solange er es noch sieht.

### 6.24 Kameras: Position der Frigate-Erkennungen

Im Fenster einer Kamera, *Position auf dem Plan (Frigate)*: der **Name der Kamera in Frigate** (standardmäßig der Name der Entität), die **Größe des Erkennungsbilds**, wenn die Integration sie nicht findet, und **Kalibrieren**: das Kamerabild öffnet sich, klicken Sie **4 gut verteilte Bodenpunkte** (Ecken einer Terrasse, einer Platte, Fuß eines Tors…), dann **dieselben 4 Punkte auf dem Plan**. Die Erkennungen landen dann an ihrer Stelle, auch bei einer geneigten Weitwinkelkamera. *Kalibrierung löschen* kehrt zur Schätzung aus der Ausrichtung zurück.

### 6.25 Präsenzradare

Ein mmWave-Radar, das mehrere Ziele verfolgt (HLK-LD2450, Aqara FP2, Everything Presence…): *Radar hinzufügen*, setzen Sie es wie eine Kamera an seine Wand — zum Raum gerichtet — und wählen Sie den **X**-Sensor seines ersten Ziels; die anderen (Y, Ziele 2 und 3) werden über ihre Namen gefunden. Entfernungen in mm oder cm werden erkannt; *Links und rechts tauschen* korrigiert ein umgekehrt montiertes Radar. Jedes Ziel ist ein kleiner Punkt, der sich im Raum bewegt; `show_radar: false` blendet sie aus.

### 6.26 Kamera auf einem Bildschirm

Ein Fernseher, ein Bildschirm oder ein Tablet aus dem Katalog (✎ → *Objekte*) kann das **Bild einer Kamera** zeigen: *Kamera auf dem Bildschirm*, die Kamera und wann sie gezeigt wird — immer oder **wenn ein Sensor auslöst** (die Türklingel, ein Bewegungsmelder) und wie viele Sekunden lang. Das Bild wird alle zwei Sekunden aktualisiert, ein roter Punkt blinkt in der Ecke.

### 6.27 Anwesenheitssimulation

Die Integration legt einen Schalter **Anwesenheitssimulation** an. Eingeschaltet und solange **niemand zu Hause ist** (alle Personen von Home Assistant abwesend oder der Alarm auf Abwesend oder Urlaub — oder immer, wenn gewählt), versetzt er jede Minute die **gewählten Lichter und Rollläden** in den Zustand von **vor 7 Tagen** (1 bis 28), aus dem Verlauf gelesen, um ein paar Minuten zufällig verschoben, jeden Tag anders. Es sind Lichter, Schalter, Ventilatoren, Booleans und Rollläden; nichts wird geändert, wenn der Zustand schon stimmt. Der Abschnitt *Anwesenheitssimulation* des Editors wählt sie (*Die des Plans hinzufügen* nimmt die platzierten Lichter und Rollläden), schaltet den Schalter und *Den wiederholten Tag ansehen* startet die Zeitreise auf dem Tag, der wiederholt wird. Da die Integration abspielt, muss die Karte nicht offen sein; der Schalter kann auch von einer Automatisierung eingeschaltet werden.

### 6.28 Strompreis

In ✎ → *Energiefluss*: der **Preissensor** (€/kWh; seine kommenden Preise werden aus seinen Attributen gelesen, wenn vorhanden: Nordpool, Octopus, EPEX Spot, Tibber…), die **Tempo-Farben** von heute und morgen (RTE-Tempo-Integration: blau, weiß, rot) und die **Nebenzeiten**: ein Sensor, der währenddessen an ist, oder Zeiten wie `22:00-06:00, 12:00-14:00`.

### 6.29 Bluetooth

Der Abschnitt *Bluetooth* listet jeden Scanner mit seinem Zustand: **aktiv**, **stumm** (seit 5 Minuten nichts gehört), **aus** — die Standardeinstellung eines Shelly in Home Assistant: *Einschalten (passiv)* stellt es ein, ohne über seine Optionen zu gehen, passiv genügt —, eingestellt, aber **läuft nicht**, Firmware zu alt oder **Gen1** (kein Bluetooth). Er zeigt auch, wo er steht: platziert (wo eine Entität seines Geräts platziert ist), in der Mitte des Raums seines Bereichs oder nicht platziert; 📍 platziert ihn von Hand. *Signal bei 1 m* und *Wanddämpfung* stimmen die Umrechnung des Signals in eine Entfernung ab: wirken die Dinge zu weit von den Scannern, die Dämpfung senken.

### 6.30 Feste

Der Abschnitt *Feste* schaltet jedes Fest ein oder aus und stellt Zeitraum und Schmuck ein; 👁 *Zeigen* zeigt es sofort. Die Plätze werden aus dem Plan ermittelt, an der Tür, die die erste Ansicht zeigt: 📍 *Platzieren* stellt Baum oder Schneemann woandershin. *Lichterketten folgen* verknüpft sie mit einem echten Licht oder einer Steckdose.

![Der Abschnitt Feste](../images/demo-fete-editeur.jpg)

Eigener Schmuck kommt aus ✎ → *Möbel und Gegenstände* (Baum, Geschenke, Schneemann, Leuchtrentier, Kürbis, Osterkorb): Er erscheint nur während seines Festes, und immer, solange dieser Abschnitt offen ist.

Eine Automation kann jederzeit ein Fest auf den geöffneten Karten starten: `event` ist `fireworks`, `christmas`, `halloween` oder `easter`, `duration` in Sekunden, `config_entry_id` beschränkt es auf einen Wohnort.

```yaml
action: house_view.play_event
data:
  event: fireworks
  duration: 60
```

## 7. Die Einrichtung (⚙)

![Die Einrichtung](../images/33-configuration.jpg)

- **Demo**: siehe [Der Demo-Modus](#9-der-demo-modus).
- **Plan** und **Gelände**: siehe [die erste Einrichtung](#4-erste-einrichtung-plan-und-gelände).
- **GitHub backup**: richten Sie in den Optionen der Integration ein **privates** Repository ein (*Einstellungen → Geräte & Dienste → House View → Konfigurieren → GitHub-Sicherung*: Repository `besitzer/name`, *fine-grained* Token mit *Contents: read and write*, Branch, Ordner), dann *Back up to GitHub* / *Restore from GitHub*. Ein öffentliches Repository wird abgelehnt: es enthielte den Plan Ihres Hauses. Über den beiden Schaltflächen listet **In Home Assistant gespeichert** auf, was die Integration hält (Plan, Gelände, Änderungen, Luftbild), mit dem Datum des letzten Schreibens: eine Sicherung kann nur senden, was dort steht, und ihre Meldung sagt, was geschrieben wurde, was schon aktuell war, was hier nicht gespeichert ist und was GitHub abgelehnt hat. Noch offene Änderungen werden vor der Sicherung gespeichert.
- **Edit protection**: vor dem Öffnen von Editor und Einrichtung kann ein Passwort verlangt werden (Optionen der Integration → Bearbeitungsschutz). Die Karte fragt nach 10 Minuten ohne Änderung erneut; die Schaltfläche 🔒 sperrt sofort. Ansehen, Zoomen, Lichter oder Sauger steuern bleiben frei.
- **Edits file**: alle Ihre Bearbeitungen (Entitäten, Bewässerung, Zäune…) als JSON-Datei exportieren oder importieren. *Export the corrected terrain* speichert zusätzlich das Relief, wie die Ansicht es zeigt, mit angewendeten Bodenkorrekturen, als Geländedatei für ein anderes Werkzeug: Die Korrekturen bleiben in den Bearbeitungen, laden Sie die Datei also nicht als Gelände dieses Hauses.

## 8. Mehrere Wohnorte

Ein Ferienhaus, ein Chalet… Jedes Zuhause ist ein **Eintrag** der Integration, mit eigenem Plan, Gelände und eigenen Bearbeitungen.

1. *Einstellungen → Geräte & Dienste → House View → Eintrag hinzufügen*.
2. Geben Sie ihm einen Namen (verschieden von den anderen) und seinen Standort.
3. Wählen Sie in der Karte (visueller Editor) das angezeigte **Zuhause**: die Liste erscheint, sobald es zwei gibt. In YAML: `home: <ID des Eintrags>`.
4. Importieren Sie seinen Plan und rufen Sie sein Gelände ab wie in [Kapitel 4](#4-erste-einrichtung-plan-und-gelände).

Das Löschen eines Eintrags löscht seine Dokumente; die anderen Wohnorte bleiben unberührt.

## 9. Der Demo-Modus

Um die Ansicht zu filmen oder vorzuführen, **ohne Ihr Haus oder Ihren Standort zu zeigen**.

Die Demo ist **standardmäßig ausgeblendet**. Schalten Sie sie zuerst ein: *Einstellungen → Geräte & Dienste → House View → Konfigurieren → Demo*, Haken bei *Demo ausblenden* entfernen; der Abschnitt **Demo** erscheint dann in ⚙.

1. ⚙ → **Demo** → *Load the demo*: ein Zuhause „Démo“ wird hinzugefügt, mit einem erfundenen Standort (45° N); Ihre Wohnorte bleiben unberührt. Es beginnt **leer und flach**, damit es von Anfang an gefilmt werden kann.

   ![Das Demo-Zuhause, leer](../images/03-demo-chargee.jpg)

2. Importieren Sie `demo-maison.sh3d` (*Download demo-maison.sh3d* in ⚙) mit *Import a plan*.
3. *Fetch the terrain*: der Abruf durchläuft seine Schritte und bringt ein erfundenes Gelände auf drei Terrassen (Obstgarten, Haus, Garten mit Pool und Teich), ohne jeden Netzzugriff.

Die Entitäten der Demo werden **von der Karte simuliert**: in Home Assistant wird nichts angelegt und nichts von Ihrem Haus erscheint. Ein **Tagesszenario** (1 h alle 2 s) belebt das Haus: Rollläden morgens auf, Bewässerung im Morgengrauen, Sauger am Vormittag, Poolroboter am Nachmittag, Fenster zum Lüften geöffnet, Wasserleck vor dem Abendessen, abends Lichter an und Rollläden zu. Die Solarmodule liefern, was die Sonne hergibt, die Waschmaschine läuft morgens, der Geschirrspüler nach dem Mittagessen und der 3D-Drucker der Garage am Nachmittag.

Die Schaltfläche **🎬 Demo** (Menü ⋮) pausiert das Szenario, stellt die Uhrzeit ein und löst ein Ereignis von Hand aus (Rollläden, Lichter, Sauger, Bewässerung, Poolroboter, Leck, Rauch, vergessenes Fenster). Ein Tippen auf eine simulierte Entität schaltet sie um; diese Änderung hält bis zur nächsten Bewegung des Szenarios.

![Das Panel der Demo](../images/31-demo-panneau.jpg)

*Reset the demo* setzt sie in den Lieferzustand zurück; *Leave the demo* kehrt zu Ihrem Zuhause zurück. Das Zuhause Démo wird wie jeder andere Eintrag der Integration gelöscht.

## 10. Optionen der Karte

Sie werden im visuellen Editor der Karte eingestellt (Dashboard im Bearbeitungsmodus → *Bearbeiten* auf der Karte), in Abschnitten.

| Option | Zweck | Standard |
|---|---|---|
| `home` | Angezeigtes Zuhause (mehrere Wohnorte) | das erste |
| `mode` | `live` (Echtzeit) oder `simulation` (Regler für Uhrzeit, Datum und Wetter) | `live` |
| `weather_entity` | Wetter-Entität | — |
| `rain_entity` | Regendetektor oder Sensor der Regenintensität (mm/h) | — |
| `wind_speed_entity`, `wind_bearing_entity` | Eigene Windsensoren | — |
| `temperature_entity` | Außenthermometer: ersetzt die Temperatur der Wetter-Entität und sagt, ob die Becken zufrieren | — |
| `view` | Startansicht (ihre Kennung oder ihr Name) | — |
| `show_views`, `show_levels` | Schaltflächen der Ansichten, der Ebenen | ja |
| `show_entities` | Platzierte Entitäten | ja |
| `show_alarms` | Alarm-Abzeichen | ja |
| `show_airing` | Lüftungswarnungen an den Fenstern (Window Airing) | ja |
| `show_alarm_banner`, `room_alarm_blink` | Banner eines neuen Alarms; rot blinkender Boden eines Raums mit Alarm | ja |
| `co2_alarm` | Ein CO2-Sensor über diesem Wert ist ein kritischer Alarm (0: nie). | 1500 |
| `room_panel`, `room_power_domains` | Bedienfeld des gezoomten Raums; was seine Taste schaltet | ja, `light` |
| `show_people` | Verfolgte Gegenstände (Handys, Schlüssel…) und Haustiere | ja |
| `show_frigate` | Von Frigate gesehene Personen und Tiere an ihrer Stelle auf dem Plan (kalibrierte Kameras) | ja |
| `show_radar` | Ziele der Präsenzradare | ja |
| `show_ble` | Wiederzufindende Dinge, von den Bluetooth-Scannern geortet (Shellys, Proxys) | ja |
| `show_festive` | Festtagsschmuck: Weihnachten, Halloween, Ostern, Feuerwerk | ja |
| `kiosk_idle`, `kiosk_orbit` | Wandtablet: nach so vielen Sekunden ohne Berührung zurück (0: nie); dann um das Haus kreisen | 0, nein |
| `night_dim`, `night_from`, `night_to` | Nachts abdunkeln (%), von Sonnenuntergang bis -aufgang oder zwischen den zwei Zeiten | 0 |
| `tap_action` | Tippen auf einen Raum: `zoom`, `toggle_lights`, `none` | `zoom` |
| `movable_camera` | Bewegliche Kamera | ja |
| `touch_gestures` | Gesten auf dem Touchscreen: `orbit` (ein Finger dreht, zwei Finger verschieben und zoomen), `map` (ein Finger verschiebt, zwei Finger zoomen, drehen und neigen) | `orbit` |
| `height`, `min_height` | Höhe der Karte (`fill`, `aspect`, in px oder `vh`) | `fill`, 320 |
| `fps_cap` | Höchstzahl Bilder pro Sekunde (Wandtablet) | 30 |
| `quality` | Darstellungsqualität: `auto` (leichter bei Kamerabewegung, wenn der Bildschirm nicht mitkommt), `low` (schwacher Bildschirm), `high` (nie reduziert) | `auto` |
| `keep_scene` | Minuten, in denen die Szene bereit bleibt, nachdem die Karte den Bildschirm verlassen hat (0: sofort freigegeben) | 10 |
| `auto_reload` | Seite von selbst neu laden, wenn die Karte aktualisiert wird, sobald niemand sie benutzt (Wanddisplay); sonst bietet eine Schaltfläche es an | `false` |
| `year_seconds` | Dauer von „Simulate a year“ (5 bis 60 s) | 10 |
| `toolbar_buttons` | Werkzeuge, die in der Leiste bleiben (`find`, `voice`, `energy`, `replay`, `summary`, `network`, `guest`, `preview`, `year`, `camera`, `sim`, `edit`, `setup`) | keine |
| `hide_menu` | Das Menü ⋮ vor Nicht-Administratoren verbergen | nein |
| `adaptive_resolution` | Misst die Bildrate und senkt die Auflösung des ruhenden Bildes, wenn der Bildschirm nicht mitkommt (nicht mit `quality: high`) | ja |
| `max_pixel_ratio` | Obergrenze der Auflösung in Pixeln pro Bildschirmpixel (z. B. `0.75` auf einem Wandtablet) | Bildschirm |
| `show_fps` | Bildrate, Auflösung und Browser-Kennung in einer Ecke der Ansicht | nein |
| `allow_edit` | `false`: weder Editor ✎ noch Einrichtung ⚙, auch nicht für Administratoren: die Ansicht kann nur bedient werden | ja |
| `hidden_tools` | Aus Leiste und Menü ⋮ entfernte Werkzeuge (`find`, `voice`, `energy`, `replay`, `summary`, `network`, `guest`, `preview`, `year`, `camera`, `sim`, `demo`, `edit`, `setup`) | keine |
| `browsers` | Optionen pro Browser: eine Kennung oder ein Muster mit `*`, zugeordnet zu den geänderten Optionen. Ein Browser wird einmal mit `?browser_id=<Name>` in der Adresse des Dashboards benannt, oder im Karteneditor (der auch die angewendeten Einträge zeigt); ohne Namen gilt die browser_mod-Kennung oder eine erzeugte | keine |
| `guest_mode` | Immer im Gastmodus, ohne Ausweg (Tablet im Gästezimmer) | nein |
| `guest_allow` | Was ein Gast schalten darf: `lights`, `covers`, `climate`, `media`, `switches`, `scenes`, `vacuum` | `lights`, `covers`, `climate`, `media`, `scenes` |
| `light_entities` | Die berücksichtigten Lichter einschränken | alle |
| `vacuum_entity`, `vacuum_poll`, `vacuum_rate`, `vacuum_show_floor`, `vacuum_progress_entity` | Saugroboter | — |

Im **Simulationsmodus** stellt das Panel *Simulation* (Menü ⋮) Uhrzeit (mit Abspielen), Datum, Wetter, Wolken, Regen, Wind, Temperatur, Schnee und Eis auf den Becken ein.

![Das Simulationspanel](../images/32-simulation.jpg)

## 11. Häufige Fragen

**Ein Raum bleibt dunkel, seine Lichter erscheinen nicht.**
Prüfen Sie, ob er mit einem Home-Assistant-Bereich verknüpft ist ([6.5](#65-räume--bereiche-von-home-assistant)) und ob seine Lichter diesem Bereich zugeordnet sind.

**Sonne oder Jahreszeiten stimmen nicht.**
Der Kompass des Sweet-Home-3D-Plans muss eingestellt sein (Breite und Norden), und der Standort des Zuhauses muss stimmen (Optionen des House-View-Eintrags).

**Das Haus schwebt oder versinkt im Gelände.**
Passen Sie die Höhe in ⚙ → *Terrain (DTM)* an oder starten Sie die automatische Ausrichtung erneut.

**Ein Etikett erscheint nicht.**
Ein vom Dach oder einem Geschoss verdecktes Etikett wird nicht gezeigt (außer mit *Shown over the roof*), und ein Raumetikett erscheint nur im Zoom auf seinen Raum. Bei geöffnetem Editor unter *Placed entities* werden alle Etiketten der Ebene gezeigt (blass, wenn verdeckt).

**Die Karte des Roboters ist nicht ausgerichtet.**
Mit der offiziellen Roborock-Integration zeigen Sie die Station mit einem Tippen auf der Karte und stellen dann die Drehung ein. Mit einem Kartenextraktor (Roborock Custom Map, Xiaomi Cloud Map Extractor) wählen Sie seine Entität: die Karte legt sich selbst.

**Es gibt kein Luftbild auf dem Boden.**
Prüfen Sie in ⚙ → *Terrain (DTM)*, ob *Aerial photo on the ground* angehakt ist. Meldet der Abruf „ground texture unavailable“, stammt der Grund in Klammern vom Dienst des IGN; versuchen Sie es später erneut.

**Ich möchte die Ansicht zeigen, ohne mein Haus zu zeigen.**
Nutzen Sie den [Demo-Modus](#9-der-demo-modus).

**Die Ansicht ruckelt auf einem Raspberry Pi oder einem Wandtablet.**
Stellen Sie in den Optionen der Karte *Rendering quality* (`quality`) auf `low` und senken Sie `fps_cap`; eine geringere Bildschirmauflösung hilft ebenfalls. Mit `auto` wird das Bild bereits von selbst leichter, solange sich die Kamera bewegt und der Bildschirm nicht mitkommt, und erhält im Stand seine volle Schärfe zurück.

**Die Ansicht lädt neu, wenn ich von einem anderen Dashboard zurückkomme.**
Die Szene bleibt zehn Minuten bereit, nachdem sie den Bildschirm verlassen hat, dann wird ihr Speicher freigegeben: danach wird sie bei der Rückkehr neu gelesen und aufgebaut. Erhöhen Sie `keep_scene` (in Minuten), um sie länger zu behalten.

**Ist nach einem Update die angezeigte Karte die neue?**
Ja: Die Karte wird immer unter dem Fingerabdruck der Datei geladen, die auf dem Server liegt; ein einfaches Aktualisieren des Browsers genügt (kein Cache zu leeren). Offen gebliebene Seiten zeigen in der Leiste eine blaue Schaltfläche *Neue Version der Karte*; mit der Option `auto_reload` lädt sich ein Wandtablet von selbst neu, wenn niemand es benutzt. Starten Sie Home Assistant neu, wenn es nach einem Update der Integration danach fragt; eine nur neu gebaute Karte (Entwicklung) braucht das nicht.

## 12. Rückmeldungen und Ideen

Jede Rückmeldung hilft. Wenn Sie einen Fehler melden, fragt das Formular nach den Versionen der Karte und von Home Assistant, dem Browser und der Art des Plans; ein Bildschirmfoto und die Meldungen der Browserkonsole (F12) machen die Behebung viel schneller. Ideen und Fragen gehören in die Discussions, wo alle sie kommentieren und für sie abstimmen können.

🐞 [Fehler melden](https://github.com/Elwinmage/ha-house-view-component/issues/new?template=bug_report.yml) · 💡 [Funktion vorschlagen](https://github.com/Elwinmage/ha-house-view-component/discussions/new?category=ideas) · 💬 [Frage stellen oder Ihr Haus zeigen](https://github.com/Elwinmage/ha-house-view-component/discussions)
