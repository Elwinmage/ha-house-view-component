# House View : guide d'installation, de configuration et d'utilisation

House View affiche votre maison en 3D dans Home Assistant : le plan de votre maison (Sweet Home 3D, IFC ou SVG, ou un plan simple dessiné dans la carte), posé sur le vrai relief du terrain, éclairé par le soleil du moment, avec la météo, les saisons de la végétation, les lumières de chaque pièce et l'état de vos appareils (volets, fenêtres, robot aspirateur, arrosage, piscine, alarmes…).

Toutes les images de ce guide ont été prises sur le **logement de démonstration** fourni avec l'intégration : une maison, un terrain et des entités fictifs.

![Vue générale de la maison de démonstration](../images/06-vue-generale.jpg)

> [!TIP]
> **Un bug ? Une idée ?** House View progresse grâce à vos retours.
>
> 🐞 [Signaler un bug](https://github.com/Elwinmage/ha-house-view-component/issues/new?template=bug_report.yml) · 💡 [Proposer une fonctionnalité](https://github.com/Elwinmage/ha-house-view-component/discussions/new?category=ideas) · 💬 [Poser une question ou montrer votre maison](https://github.com/Elwinmage/ha-house-view-component/discussions)

## Sommaire

1. [Ce qu'il faut](#1-ce-quil-faut)
2. [Installation](#2-installation)
3. [Ajouter la carte à un tableau de bord](#3-ajouter-la-carte-à-un-tableau-de-bord)
4. [Première mise en place : le plan et le terrain](#4-première-mise-en-place--le-plan-et-le-terrain)
5. [Utiliser la vue](#5-utiliser-la-vue)
6. [L'éditeur](#6-léditeur)
7. [La configuration (⚙)](#7-la-configuration-)
8. [Plusieurs logements](#8-plusieurs-logements)
9. [Le mode démo](#9-le-mode-démo)
10. [Options de la carte](#10-options-de-la-carte)
11. [Questions fréquentes](#11-questions-fréquentes)
12. [Retours et idées](#12-retours-et-idées)

---

## 1. Ce qu'il faut

- **Home Assistant 2026.3 ou plus récent** (le nettoyage par pièces de l'aspirateur et l'icône de l'intégration en ont besoin ; le reste fonctionne avec des versions plus anciennes).
- **Un plan de la maison**. Le plus complet est un plan **Sweet Home 3D** (`.sh3d`, enregistré avec la version 5.3 ou plus récente) ; un fichier **IFC** (ArchiCAD, Revit, FreeCAD…) ou un plan **SVG** conviennent aussi, et sans aucun fichier la carte en dessine un simple ([4.2](#42-créer-un-plan-simple)). Dans un plan Sweet Home 3D, ce qui compte :
  - un **niveau par étage** (rez-de-chaussée, étage, sous-sol…) ;
  - les **murs** ;
  - les **pièces**, tracées avec l'outil *Créer des pièces*, et **nommées** : le nom sert à les relier aux zones (areas) de Home Assistant ;
  - les **portes et fenêtres** du catalogue (elles découpent les murs et deviennent animables) ;
  - la **boussole** réglée sur votre latitude et le nord (le soleil et les saisons en dépendent) ;
  - facultatif : les meubles, les lumières, les arbres et les objets du jardin (abri, portail, piscine…).
- **Des zones (areas) dans Home Assistant** pour vos pièces, avec vos lumières, capteurs et volets rangés dedans : c'est ce qui permet à la vue de savoir quoi afficher où.

Le terrain (relief, bâtiments voisins, routes, cadastre, photo aérienne) n'est pas à fournir : l'intégration le récupère elle-même (voir [4.4](#44-récupérer-le-terrain)).

## 2. Installation

### 2.1 Installer l'intégration

**Depuis la Marketplace** (recommandé) : House View est dans son catalogue, il n'y a aucun dépôt à ajouter.

1. Ouvrez le dépôt dans la Marketplace avec ce bouton : [![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Elwinmage&repository=ha-house-view-component&category=integration), ou cherchez **House View** dans *Paramètres → Marketplace*.
2. Cliquez sur « Installer ».

Sur un Home Assistant antérieur à 2026.11, les mêmes étapes fonctionnent dans HACS ; redémarrez ensuite Home Assistant.

**À la main** : décompressez `house_view.zip` de la dernière version publiée (il contient la carte compilée) dans `config/custom_components/house_view/`, puis redémarrez.

> La carte (le fichier JavaScript) est livrée avec l'intégration et chargée automatiquement sur tous les tableaux de bord : il n'y a **pas de ressource Lovelace à ajouter** à la main.

### 2.2 Ajouter le logement

1. *Paramètres → Appareils et services → Ajouter une intégration →* **House View**.
2. Donnez un **nom** au logement (par exemple « Maison ») et vérifiez sa **position** sur la carte : par défaut c'est celle de Home Assistant. Déplacez le repère sur la maison si besoin : elle sert au soleil, aux saisons et au téléchargement du terrain.
3. Validez.

Chaque logement est une entrée de l'intégration ; pour une deuxième maison, voir [Plusieurs logements](#8-plusieurs-logements).

## 3. Ajouter la carte à un tableau de bord

1. Ouvrez un tableau de bord, passez en mode édition, *Ajouter une carte*, puis cherchez **House View**.
2. Les options se règlent dans l'éditeur visuel de la carte (voir [Options de la carte](#10-options-de-la-carte)). Au départ, seule l'entité météo est utile.

En YAML, le minimum est :

```yaml
type: custom:house-view-card
weather_entity: weather.maison
```

**Pour l'avoir en grand**, placez la carte dans une vue de type **Sections** et réglez-la en **pleine largeur** : dans l'éditeur de la carte, onglet *Disposition*, activez *Pleine largeur*. Avec l'option `height: fill` (par défaut), elle prend alors toute la largeur et la hauteur disponibles. Une vue de type *Panneau* (une seule carte) donne aussi le plein écran.

Tant qu'aucun plan n'est importé, la carte affiche un message et un bouton **⚙ Configuration** (visible des administrateurs seulement).

![Carte vide, avant l'import du plan](../images/01-carte-vide.jpg)

## 4. Première mise en place : le plan et le terrain

Ouvrez ⚙ **Configuration** (bouton de la carte vide, ou menu **⋮ → Configuration**).

![Le panneau de configuration d'une carte vide](../images/02-configuration-vide.jpg)

### 4.1 Importer le plan

Dans **Plan de la maison**, cliquez *Importer un plan* et choisissez votre fichier : Sweet Home 3D (`.sh3d`), IFC (`.ifc`) ou SVG (`.svg`). Le plan est lu dans le navigateur (seule la structure est gardée : niveaux, murs, pièces, ouvertures, lumières, meubles, végétation) et un **rapport** liste ce qui a été trouvé, avec d'éventuelles remarques (niveau sans pièce, boussole non réglée…).

![Le plan importé et son rapport](../images/04-plan-importe.jpg)

La maison apparaît aussitôt sur un sol plat. Les meubles sont dessinés avec leurs **propres modèles 3D**, ceux du fichier Sweet Home 3D (allégés, une couleur par matériau, la couleur moyenne d'une texture) ; la case *Meubles dessinés avec leurs modèles 3D du plan* revient à des formes simples. Un meuble au modèle dans un autre format qu'OBJ reste une boîte, ou l'objet du catalogue qui porte son nom.

> **Conseil** : si une pièce n'a pas de zone Home Assistant du même nom, la configuration la signale. Vous pourrez la relier à la main dans l'éditeur ([6.5](#65-pièces--zones-home-assistant)).

**Les formats** :

- **Sweet Home 3D** : niveaux, murs, pièces, portes et fenêtres, lumières, meubles et végétation.
- **IFC** (exporté par ArchiCAD, Revit, FreeCAD, BlenderBIM…) : les étages deviennent des niveaux et les espaces (`IfcSpace`) des pièces, avec les murs, les portes et les fenêtres. Pensez à exporter les espaces : sans eux, pas de pièces, donc ni lumières ni lien avec les zones.
- **SVG** (plan dessiné pour ha-floorplan, ou avec Inkscape) : chaque forme fermée qui porte un nom (son id, son libellé Inkscape ou un `<title>`) est une pièce ; l'id `area.sejour` donne « Sejour ». Les calques Inkscape qui contiennent des pièces deviennent des niveaux. Corrigez l'**échelle** (*Échelle : unités SVG par mètre*) si la taille annoncée ne correspond pas. Un SVG fait de rectangles s'ouvre dans le plan simple, pour y ajouter portes et fenêtres.
- **NeonPlan 3D** (bêta, `.json`) : le fichier de *Exporter le plan* de NeonPlan, sa sauvegarde complète (plan principal) ou son format d'import simple. Étages, pièces avec leur zone, cloisons, portes et fenêtres avec leurs capteurs (contact, volet), lampes liées à une lumière, meubles (objets du catalogue quand il en a un), caméras et autres appareils placés sont repris ; les zones extérieures et le toit en sections ne le sont pas. Réimporter le plan remplace ce qu'un import précédent avait ajouté, le reste de vos modifications est gardé. Dans l'autre sens, *Exporter vers NeonPlan* donne un fichier à charger dans NeonPlan avec *Sauvegarde → Importer…* (entités comprises), et *Exporter au format d'import NeonPlan* le format simple, sans entités. Le terrain, le jardin, la piscine, les véhicules et les panneaux solaires restent dans la vue.

Avec un plan IFC, SVG ou simple, chaque pièce reçoit un plafonnier allumé par les lumières de sa zone.

### 4.2 Créer un plan simple

Pas de plan ? *Créer un plan simple* (dans **Plan de la maison**) ouvre un éditeur de pièces rectangulaires ; la vue 3D se met à jour derrière.

![Le plan simple : pièces, portes et fenêtres, et la vue 3D derrière](../images/35-plan-simple.jpg)

- **Pièces** : *＋ Pièce* en ajoute une à côté de la précédente, nommée d'après une zone Home Assistant pas encore utilisée. Glissez une pièce pour la déplacer et ses poignées pour la redimensionner : les bords se collent aux pièces voisines, qui partagent alors leur mur. Les champs de la pièce sélectionnée règlent son nom, sa **zone HA**, sa largeur, sa profondeur et sa position.
- **Portes et fenêtres** : choisissez *＋ Fenêtre*, *＋ Baie vitrée* ou *＋ Porte*, puis cliquez sur le mur de la pièce où la placer. Faites-la glisser le long du mur, et réglez sa largeur, sa hauteur et son allège.
- **Niveaux** : *＋ Niveau* ajoute un étage qui reprend le contour des pièces du dessous, à renommer et à redécouper ; la hauteur sous plafond se règle par niveau. Le contour du niveau du dessous reste affiché en pointillés.
- **Toit et orientation** : toit automatique, à deux pans ou plat ; angle du nord (le calage sur le terrain le corrige ensuite).

Le plan s'enregistre tout seul et se rouvre avec *Modifier le plan simple*. Un plan simple remplace un plan importé, après confirmation ; les entités placées, l'arrosage, les clôtures… sont gardés. **Ctrl+Z** et les flèches **↶ ↷** en haut du panneau annulent et rétablissent les modifications du plan.

### 4.3 Partir de la carte du robot

Si un robot aspirateur a cartographié la maison et qu'un extracteur de carte (Xiaomi Cloud Map Extractor, Roborock Custom Map…) donne ses pièces (attribut `rooms`), le bouton *Plan depuis la carte du robot* crée un plan simple avec ces pièces, à leur taille et à leur place. Ce sont des rectangles approximatifs, et seulement ceux du niveau du robot : ajustez-les, puis ajoutez portes, fenêtres et autres niveaux dans le plan simple.

### 4.4 Récupérer le terrain

Le terrain n'est ni à mesurer ni à dessiner : l'intégration le télécharge depuis des données publiques et gratuites, relevées par avion (laser LiDAR et photographies aériennes de l'IGN en France, relevés LiDAR ouverts de nombreux pays) ou par satellite (modèle mondial Copernicus à 30 m).

![Un jardin en pente reconstruit dans la carte : murs de soutènement, escaliers, terrasses, allée, clôtures et portails, piscine, bassin et arroseurs, sur le relief réel](../images/vitrine.jpg)

Dans **Terrain (MNT)** :

1. **Source** : *Automatique* choisit les services de l'IGN en France, les données ouvertes mondiales ailleurs (Mapterhorn pour le relief, OpenStreetMap pour les bâtiments et les routes).
2. **Latitude / longitude** : reprises de la position du logement, c'est-à-dire de la configuration de Home Assistant (*Paramètres → Système → Général*) sauf si vous l'avez changée à l'ajout du logement. Vous pouvez les modifier ici.
3. **Taille** du terrain autour de la maison (120 m par défaut).
4. Options (France) : modèle de surface (arbres et calage automatique), bâtiments, routes et cadastre, photo aérienne ou plan IGN plaqué au sol ; recalage sur le bâtiment le plus proche (la position de Home Assistant est souvent approximative).
5. Cliquez **Récupérer le terrain**. Les étapes s'affichent sous le formulaire (localisation, relief, surface, bâtiments et routes, photo).

![Récupération du terrain en cours](../images/05-terrain-recuperation.jpg)

À la fin, le plan est **calé automatiquement** sur le terrain (rotation, décalage, hauteur), les arbres détectés sont plantés, et le relief, les routes et la photo apparaissent.

Vous pouvez aussi charger un fichier de terrain `.json` (*Charger un terrain .json*) ou retoucher le calage à la main (rotation, décalage, hauteur) dans la même section.

Autour de la maison, le terrain s'arrête au nu extérieur des murs et reste sous les planchers, quelle que soit la hauteur que vous lui donnez : un sous-sol, ou un niveau à demi enterré dans une pente, garde ses pièces dégagées de la terre qui s'appuie contre ses murs. Cela suit les pièces du plan et les murs qui les entourent, niveau par niveau ; quand le sous-sol n'occupe qu'une partie de la maison, le terrain est gardé sous le reste du rez-de-chaussée.

## 5. Utiliser la vue

![La vue générale](../images/06-vue-generale.jpg)

### 5.1 Se déplacer

- **Glisser** pour tourner, **molette ou pincement** pour zoomer, **clic droit / deux doigts** pour déplacer.
- Le zoom se fait **là où est le pointeur, ou entre les doigts**, et le sol suit les doigts quand on déplace. Sur un écran tactile, **un doigt maintenu** sur la vue amène ce point au centre.
- Sur un écran tactile, l'option `touch_gestures: map` inverse les rôles, comme sur une carte : **un doigt** déplace, **deux doigts** zooment, tournent (en pivotant l'un autour de l'autre) et inclinent (en glissant ensemble vers le haut ou le bas).
- Les **vues** en bas (Vue générale, Sans toit, une coupe par niveau, Dessus) replacent la caméra. Vous pouvez enregistrer les vôtres dans l'éditeur ([6.11](#611-arbres-objets-extérieurs-et-corrections-du-sol)).
- Les **niveaux** en haut à gauche (Toit, Rez-de-chaussée, Étage) affichent ou masquent le toit et chaque étage ; 🌡 colore les pièces selon leur température.

![Les boutons des niveaux et des vues](../images/34-vues-niveaux.jpg)

| Coupe du rez-de-chaussée | Vue de dessus |
|---|---|
| ![Coupe du rez-de-chaussée](../images/07-coupe-rez-de-chaussee.jpg) | ![Vue de dessus](../images/08-vue-dessus.jpg) |

### 5.2 Les pièces

- Un **clic sur une pièce** zoome dessus (le toit et les étages au-dessus disparaissent). Un **deuxième clic** allume ou éteint ses lumières. Le bouton **← Pièce** revient à la vue d'avant.
- En zoom sur une pièce, seules **les entités de cette pièce** s'affichent (celles de la vue générale disparaissent) ; le robot aspirateur reste visible s'il est là.

![Zoom sur le séjour : humidité, CO₂, volet et TV de la pièce](../images/09-zoom-sejour.jpg)

### 5.3 La colonne de gauche : le panneau général

Sous les niveaux, le **panneau général** regroupe les capteurs et commandes de toute la maison (température extérieure, alarme, pompe, arrosage…). Un clic bascule ce qui peut l'être et ouvre la fiche des autres.

### 5.4 La barre et le menu ⋮

En haut à droite :

- le **badge d'alarme** : vert quand tout va bien, rouge avec le nombre d'alarmes levées ;
- un bouton par **robot aspirateur** ;
- le menu **⋮**, qui regroupe les outils occasionnels et l'administration.

![Le menu ⋮](../images/10-menu.jpg)

| Entrée | Rôle |
|---|---|
| Aperçu | Forcer une saison, une météo ou un moment de la journée |
| Simuler une année | Faire défiler les saisons d'une année en quelques secondes |
| Bloquer la caméra | Figer la caméra sur les vues (écran mural) |
| Simulation | Réglages du mode simulation (si la carte est en mode simulation) |
| Démo | Panneau du logement de démonstration |
| Éditeur ✎ | Placer les entités, l'arrosage, les clôtures… (administrateurs) |
| Configuration ⚙ | Plan, terrain, sauvegarde, protection (administrateurs) |

Les outils que vous utilisez souvent peuvent rester dans la barre (option *Boutons dans la barre*), et le menu peut être masqué aux non-administrateurs (option *Masquer le menu*).

### 5.5 Les alarmes

Les capteurs de fumée, gaz, monoxyde de carbone, fuite d'eau, problème, chaleur, froid, sabotage et les alarmes déclenchées sont détectés tout seuls. Quand une alarme se lève, le badge devient rouge et la **pièce concernée** affiche une cloche rouge avec le nombre d'alarmes. Un clic ouvre la liste ; un clic sur une alarme ouvre sa fiche ; la cloche barrée l'ignore.

![Une fuite d'eau dans la buanderie](../images/13-alarmes.jpg)

### 5.6 Météo, soleil et saisons

- Le **soleil** suit l'heure et la date du logement ; les **ombres** tournent dans la journée.
- La **météo** vient de l'entité météo (pluie, neige, orage, brouillard, nuages, vent). Un pluviomètre ou des capteurs de vent personnels peuvent la corriger (voir les options).
- La **végétation** et l'**herbe** suivent les saisons du climat de la latitude : quatre saisons en zone tempérée, hiver long et été court vers les pôles, saison des pluies et saison sèche entre les tropiques. Tout s'inverse dans l'hémisphère sud.
- **Aperçu** (menu ⋮) : forcez une saison, une météo ou un moment, combinables ; retour au direct avec *Aperçu… ✕* ou au bout de 3 minutes.

| Aperçu : hiver sous la neige | Simuler une année : l'automne |
|---|---|
| ![Aperçu hiver et neige](../images/11-apercu-hiver-neige.jpg) | ![Simuler une année, en automne](../images/12-annee-automne.jpg) |

**Simuler une année** fait défiler une année entière (10 s par défaut, de 5 à 60 s) à partir de la date affichée ; une pastille indique la date. À la fin, la vue revient à la date d'avant.

<p align="center"><img src="../images/anim-journee.webp" alt="Soleil et ombres" width="290"> <img src="../images/anim-saisons.webp" alt="Saisons" width="290"> <img src="../images/anim-meteo.webp" alt="Météo" width="290"></p>

### 5.7 Lumières, volets et fenêtres

Les lumières de chaque pièce éclairent la pièce et ses fenêtres. Les **volets roulants** descendent jusqu'à leur position réelle, les **fenêtres** s'ouvrent, les **baies** coulissent, les **portes** pivotent.

Un **clic sur une fenêtre ou une porte** ouvre ou ferme son volet roulant — à défaut son ouvrant motorisé ou sa porte de garage — et un **appui long** (une demi-seconde) ouvre la fiche de cette entité, ou celle du capteur ouvert / fermé quand rien ne bouge. Quand rien de mobile n'y est lié, le clic revient à la pièce derrière l'ouverture, qui zoome comme d'habitude.

![En soirée : volets fermés et lumières allumées](../images/14-soiree-volets-lumieres.jpg)

<p align="center"><img src="../images/anim-lumieres.webp" alt="Lumières" width="290"> <img src="../images/anim-volets.webp" alt="Volets roulants" width="290"> <img src="../images/anim-fenetres.webp" alt="Fenêtres" width="290"></p>

Avec l'intégration [Window Airing](https://github.com/Elwinmage/ha-window-airing), une **fenêtre à refermer** clignote en rouge sous un pictogramme de fenêtre ouverte rouge, et une fenêtre ouverte sous la pluie sous un pictogramme de pluie ; un clic sur le pictogramme ouvre le capteur de la pièce de l'intégration. Ces alertes restent hors de la pastille des alarmes.

<p align="center"><img src="../images/anim-aeration.webp" alt="Une fenêtre à refermer" width="290"></p>

### 5.8 Le robot aspirateur

Un clic sur le bouton du robot ouvre la sélection des pièces : choisissez-les sur le plan puis *Nettoyer* (ainsi que *Démarrer*, *Pause*, *Base*). Pendant le nettoyage, un robot 3D se déplace, la pièce en cours est colorée avec son pourcentage, les pièces à venir sont teintées, une pièce terminée scintille, et une jauge autour du bouton donne l'avancement global. En cas d'erreur, la pièce et le robot clignotent en rouge. Dans les réglages du robot, *Vue pour choisir les pièces* amène la carte à une vue donnée — de dessus, par exemple — le temps de la sélection, puis la ramène d'où elle venait.

> **Avant de nettoyer par pièce** : la carte envoie au robot les **areas** Home Assistant des pièces choisies (action `vacuum.clean_area`). Trois liens doivent donc être en place, sinon le robot refuse l'ordre, ne nettoie rien ou nettoie la mauvaise pièce :
> 1. les pièces sont **déclarées dans l'intégration du robot** (pièces nommées de sa carte, créées dans l'application du fabricant puis lues par l'intégration) ;
> 2. chacune de ces pièces est **liée à une area Home Assistant** dans les réglages de l'entité aspirateur (*Paramètres → Appareils et services*, entité du robot, correspondance de ses pièces avec les areas) ;
> 3. chaque pièce du plan est **liée à cette même area** (§ 6.5).
>
> Une pièce du plan sans area ne peut pas être choisie (*Cette pièce n'est liée à aucune area HA*) ; une pièce liée à une area que le robot ne connaît pas est refusée par l'intégration, dont le message s'affiche sous les boutons.

![Le robot en plein nettoyage](../images/15-aspirateur.jpg)

<p align="center"><img src="../images/anim-aspirateur.webp" alt="Robot aspirateur" width="440"></p>

### 5.9 Arrosage, piscine et étang

Quand une vanne s'ouvre, les **goutte-à-goutte** s'allument en bleu et une tache humide grandit ; les **arroseurs** montrent leur jet et leur secteur. Le robot de piscine parcourt le fond tant que son entité est active ; l'eau bouge. Les lampes de la piscine colorent l'eau le soir et le volet roulant se déroule sur l'eau, qu'un clic ouvre ou ferme.

| Arroseurs à l'aube | Piscine et étang |
|---|---|
| ![Arroseurs à l'aube](../images/16-arrosage.jpg) | ![Piscine et étang](../images/17-piscine-etang.jpg) |

<p align="center"><img src="../images/anim-arrosage.webp" alt="Arrosage" width="290"> <img src="../images/anim-piscine.webp" alt="Piscine" width="290"> <img src="../images/anim-etang.webp" alt="Bassin" width="290"></p>

### 5.10 Cartes des pièces

![Cartes des pièces](../images/demo-cartes-pieces.jpg)

Le thermomètre parmi les boutons des niveaux affiche une **carte des pièces** : chaque appui passe à la mesure suivante — température, humidité, CO₂ — puis revient aux sols normaux. Chaque pièce prend la couleur de sa valeur, la légende de la colonne de gauche donne l'échelle. Une pièce prend le capteur que nomme sa zone Home Assistant (les capteurs de température et d'humidité d'une zone), sinon le premier capteur de ce type de la zone. Seules les mesures qu'au moins une pièce possède sont proposées ; l'infobulle d'une pièce les donne toutes.

### 5.11 Des alarmes qui vous y mènent

![Des alarmes qui vous y mènent](../images/demo-alarme-bandeau.jpg)

Quand une alarme se déclenche (fumée, fuite, gaz, intrusion, voiture en défaut, frigo resté ouvert…), le sol de sa pièce **clignote en rouge** et elle compte sur la pastille. Le **bandeau** au milieu de la vue est réservé aux alarmes **critiques** : incendie, gaz, monoxyde de carbone, fuite d'eau, chaleur ou gel, frigo ou congélateur ouvert ou trop chaud, **CO₂** au-dessus de `co2_alarm` (1500 ppm par défaut, 0 pour jamais), **fenêtre ouverte sous la pluie** (la pluie que montre la vue : `weather_entity`, corrigée par `rain_entity`), **quelqu'un vu par une caméra alors que la maison est vide** (toutes les personnes absentes, ou l'alarme armée en absence), et l'alarme de la maison qui sonne. Il dit ce qui s'est déclenché, pourquoi et dans quelle pièce. **Voir la pièce** zoome dessus ; ✓ masque le bandeau (l'alarme reste comptée sur la pastille), ✓✓ masque toutes les nouvelles alarmes. Une alarme qui se redéclenche plus tard réaffiche son bandeau. Les options `show_alarm_banner` et `room_alarm_blink` désactivent l'un ou l'autre.

### 5.12 Le panneau d'une pièce

![Le panneau d'une pièce](../images/demo-panneau-piece.jpg)

Zoomé sur une pièce liée à une zone, la colonne de gauche porte son **panneau**, sur un fond transparent : le bouton ⏻ commande **toute la pièce** — il éteint si quelque chose est allumé, allume sinon (les lumières, ou ce que nomme `room_power_domains`) — et les entités de la zone attendent dans des **listes repliables par type** : lumières, interrupteurs, volets, climat, multimédia, sécurité, appareils et scènes, détecteurs, capteurs. Un appui commute ce qui peut l'être, lance une scène ou un script, et ouvre la fenêtre du reste ; ⋯ l'ouvre toujours. Les réglages et diagnostics des appareils sont laissés de côté.

### 5.13 Objets suivis et animaux

![Les personnes présentes](../images/demo-personnes.jpg)

Ce que l'on porte sur soi — un **téléphone**, des **clés** avec une balise, une **montre**, un sac — est marqué par un petit objet lumineux au-dessus d'un halo, dans la pièce où il se trouve, son nom au-dessus (✎ → *Objets suivis*). Aucune silhouette n'est dessinée : la vue montre ce qui a été trouvé, pas une personne supposée. Les **animaux** (✎ → *Animaux*) sont marqués là où une caméra les a vus en dernier — au milieu de son champ de vision — avec depuis combien de temps (« Minou · 23 min ») ; un appui sur le nom ouvre cette caméra.

### 5.14 Où est… ? et commandes vocales

![Où est… ? et commandes vocales](../images/demo-ou-est.jpg)

🔍 dans le menu ⋮ (ou dans la barre avec `toolbar_buttons: [find]`) ouvre la **recherche** : les pièces, les personnes, les **objets à retrouver** (✎ → *Objets à retrouver* : des clés avec une balise, une télécommande, un téléphone), les entités, objets, machines, voitures et caméras placés, par leur nom dans toutes les langues. Un résultat zoome sur sa pièce et un **anneau jaune** pulse à l'endroit. Une personne ou un objet qui peut sonner porte une 🔔 : un appui le fait sonner.

🎤 (`voice` dans `toolbar_buttons`) ouvre les **commandes vocales** : le micro du navigateur quand il en a un (sinon tapez la commande). La vue fait elle-même « montre la cuisine », « où est Léa ? », « fais sonner mon téléphone » — dans les huit langues de la carte ; le reste part à **Assist**, l'assistant vocal de Home Assistant, dont la réponse s'écrit dans la fenêtre.

### 5.15 Retour dans le temps

🕘 dans le menu ⋮ rejoue les **dernières 24 heures** ou les **7 derniers jours** : lumières, volets, portes et fenêtres, personnes, alarmes et soleil reprennent l'état qu'ils avaient, lu dans l'historique de Home Assistant. La barre du bas porte le curseur, lecture / pause et la vitesse (×60, ×600, ×3600). **Événements** liste les portes et fenêtres ouvertes, les serrures, les alarmes, les allées et venues — un appui va à ce moment — et **Pendant votre absence** garde ceux de la dernière fois où personne n'était là. Rien ne peut être commandé tant que la vue est dans le passé ; ✕ revient à maintenant.

### 5.16 Le flux d'énergie

![Le flux d'énergie](../images/demo-energie.jpg)

⚡ dans le menu ⋮ affiche le **flux d'énergie** dans un coin de la vue : le soleil, le réseau, la batterie et la maison, avec des tirets qui courent le long de ce qui va de l'un à l'autre — d'autant plus vite que la puissance est grande. Les capteurs de puissance viennent du **tableau de bord Énergie** de Home Assistant ; ✎ → *Flux d'énergie* en choisit d'autres, dit si le réseau ou la batterie comptent à l'envers, et si le flux s'affiche à l'ouverture de la vue.

### 5.17 Tablettes murales (kiosque)

La section *Tablette murale* des options de la carte : après **kiosk_idle** secondes sans contact, la vue quitte la pièce sélectionnée et revient à la vue de la carte, peut alors **tourner lentement autour de la maison** (`kiosk_orbit`), et est **assombrie la nuit** (`night_dim`, la nuit allant du coucher au lever du soleil, ou de `night_from` à `night_to`). Un contact ramène tout. Avec les options par navigateur (`browsers`), une tablette peut ne faire qu'afficher et être touchée.

### 5.18 Ce que voit Frigate

![Ce que voit Frigate](../images/demo-frigate-plan.jpg)

Avec [Frigate](https://frigate.video) et MQTT, une **personne**, un **chat**, un **chien** (ou une voiture, un vélo…) vus par une caméra placée sur le plan apparaissent **à leur place**, sous une épingle avec leur icône, suivis d'une **trace** de la dernière minute. L'intégration écoute `frigate/events` et lit la taille des images de détection dans la configuration de Frigate : rien à régler de ce côté. La position vient du bas de la boîte de détection — là où les pieds touchent le sol : sans calibration, elle est estimée depuis l'orientation et l'inclinaison de la caméra ; une fois la caméra **calibrée** (✎ → *Caméras*, voir plus bas), elle tombe à quelques dizaines de centimètres près. Un chat vu par Frigate place aussi l'animal de ✎ → *Animaux*. `show_frigate: false` les masque.

### 5.19 Résumé de la journée et « quand… ? »

![Résumé de la journée et « quand… ? »](../images/demo-resume-journee.jpg)

📄 dans le menu ⋮ résume les **dernières 24 heures** à partir de l'historique : combien de temps la maison est restée vide, qui est parti et rentré quand, les alarmes et leur durée, ce qu'ont vu les détecteurs des caméras, les portes et fenêtres ouvertes et combien de fois. *Le raconter avec Assist* le fait reformuler en quelques phrases par l'agent de conversation de Home Assistant (celui de l'option `summary_agent` s'il est donné). Dans les commandes vocales, « **quand** la porte du garage s'est-elle ouverte ? », « quand est-ce que Léa est rentrée ? » répondent avec les derniers moments de la semaine, dans les huit langues.

### 5.20 Le réseau Zigbee

🖧 dans le menu ⋮ ouvre le **réseau**, deux filtres à cocher : **Appareils hors ligne** marque en rouge, sur le plan, ceux qui sont indisponibles en ce moment, et liste les **plus instables** de la semaine (combien de fois ils sont tombés) — un appui va à l'appareil ; **Maillage et qualité des liens** trace les liens entre appareils, verts, orange ou rouges selon leur qualité. Les liens viennent de ZHA ; avec Zigbee2MQTT, seule la qualité reçue par chaque appareil (`linkquality`) est montrée. Un appareil est placé là où est placée l'une de ses entités, sinon au milieu de la pièce de sa zone.

### 5.21 Le prix de l'électricité

![Le prix de l'électricité](../images/demo-prix-tempo.jpg)

Le flux d'énergie (⚡) montre aussi le **prix du moment** et s'il est bon marché, moyen ou cher (par rapport aux prix de la journée, ou selon les heures creuses), les **couleurs Tempo** du jour et du lendemain, et **l'heure à laquelle lancer un gros appareil** pour deux heures de marche : le creux des prix à venir quand le capteur les donne (Nordpool, Octopus, EPEX Spot, Tibber…), sinon le début des prochaines heures creuses. Un jour rouge, en heures pleines, un avertissement le rappelle. Sans capteur de puissance, le bouton ⚡ ne montre que le prix.

### 5.22 Le mode invité

👤 dans le menu ⋮ (`guest` dans `toolbar_buttons`) passe la carte en **mode invité** sur ce navigateur : la vue reste vivante, mais seul ce que permet `guest_allow` se commande — lumières, volets, chauffage, télé et scènes par défaut. Les **serrures, l'alarme, le garage et le portail** ne le sont jamais, et l'éditeur, la configuration, les commandes vocales, le retour dans le temps, le résumé de la journée et le réseau disparaissent. En sortir demande le **mot de passe de l'éditeur** quand il y en a un (⚙) — sans mot de passe, n'importe qui peut en sortir. `guest_mode: true` (pour une tablette, avec `browsers`) l'impose sans moyen d'en sortir.

### 5.23 Localiser par Bluetooth

Un objet de « Où est… ? » dont l'entité est un **téléphone** de Private BLE Device (sa clé IRK), l'**iBeacon** de l'application Companion ou un **appareil Bluetooth** (tag, capteur) est placé sur le plan d'après la force avec laquelle les scanners l'entendent : les **Shelly** Gen2 et plus, les **proxys ESPHome**, l'adaptateur de Home Assistant. Chaque scanner se trouve là où son appareil est placé — un Shelly derrière l'interrupteur d'une lumière ou le moteur d'un volet est déjà à sa place. Avec trois scanners ou plus à l'étage, l'objet a une position ; la **tache** autour montre jusqu'où il peut être (le signal Bluetooth est bruité : compter 2 à 3 m) ; avec un ou deux, c'est surtout la pièce. « Où est… ? » emmène là. `show_ble: false` le désactive.

### 5.24 Les fêtes

La vue se décore toute seule à la bonne période :

<p align="center"><img src="../images/anim-fetes.webp" alt="Fêtes" width="660"></p>

- **Noël** (du 1ᵉʳ décembre au 6 janvier) : guirlandes le long des toits, des clôtures et des conifères du jardin, allumées à la tombée de la nuit, sapin et cadeaux près de l'entrée, couronnes sur les portes ; un bonhomme de neige apparaît quand il neige ou qu'il gèle.
- **Halloween** (du 15 octobre au 1ᵉʳ novembre) : citrouilles à l'entrée, toiles d'araignée aux ouvertures ; la nuit, brume, chauves-souris, et un fantôme qui passe de temps en temps devant une fenêtre.
- **Pâques** (de 7 jours avant au lundi) : des lapins sortent de leur terrier, courent dans le jardin et cachent des œufs en chocolat au pied des arbres, des murs et des clôtures. **Touchez un œuf pour le trouver** : le compteur en haut de la vue suit la chasse, propre à chaque navigateur ; ↻ recommence quand ils sont tous trouvés.
- **Feu d'artifice** : à la nuit tombée le jour de la **fête nationale** (d'après le pays de Home Assistant, aux couleurs du drapeau), à minuit au **Nouvel An**, et aux dates que vous ajoutez. Les fusées éclairent la maison et se reflètent dans la piscine et l'étang.

| Noël | Halloween |
|---|---|
| ![Noël](../images/demo-fete-noel.jpg) | ![Halloween](../images/demo-fete-halloween.jpg) |
| **Pâques** | **Feu d'artifice** |
| ![Pâques](../images/demo-fete-paques.jpg) | ![Feu d'artifice](../images/demo-fete-feu-artifice.jpg) |

*Aperçu* (menu ⋮) montre une fête à tout moment. Une alarme sur le bandeau au centre de la vue suspend les animations et le feu d'artifice. `show_festive: false` retire tout d'un tableau de bord.

## 6. L'éditeur

Réservé aux administrateurs : menu **⋮ → Éditeur**. L'éditeur est un **menu de sections**. Une section s'ouvre dans sa propre fenêtre, par-dessus le menu ; un élément d'une liste (une ligne d'arrosage, une zone, une entité…) s'ouvre par-dessus la section. La flèche **←** revient à la fenêtre du dessous. Tout est enregistré automatiquement ; **Échap** annule le tracé en cours. Les points de ce qui est en cours d'édition apparaissent en pastilles sur la vue : **faites-en glisser un pour le déplacer**. **Ctrl+Z** annule la dernière modification, quelle que soit la section, et **Ctrl+Y** la rétablit (pendant un tracé, Ctrl+Z retire d'abord le dernier point) ; sur une tablette, les flèches **↶ ↷** en haut de chaque fenêtre font la même chose.

![Le menu de l'éditeur](../images/18-editeur.jpg)

### 6.1 Entités placées

Pour poser une entité dans la vue (température, lumière, interrupteur, volet…) :

1. *Ajouter une entité* : la liste propose d'abord les entités de la pièce courante, groupées par appareil (toute la maison en un clic, avec une recherche).
2. Cliquez à l'endroit voulu dans la vue. L'étiquette se **déplace ensuite en la glissant** (éditeur ouvert).
3. Réglez-la : **Fixation** (au sol, sur un mur, libre en hauteur, sur le toit, à l'écran), **Affichage** (pastille avec la valeur, ou icône seule), libellé, icône, couleur, action au clic (fiche, bascule, rien). Toit affiché, un clic ou un glisser sur le toit y colle l'entité — une caméra aussi — et elle retrouve sa fixation dès qu'on la glisse hors du toit.

Les entités sont rangées en **couches** :

- **Vue générale** : affichées dans la vue générale (ou seulement sur la vue de leur étage). La case *Visible par-dessus le toit* permet de lire de loin, par exemple, la température d'une pièce.
- **Pièce** : affichées seulement en zoom sur leur pièce — sauf si la case *Visible aussi dans la vue générale* est cochée, et alors elles restent aussi dans la vue générale (avec *Visible par-dessus le toit* si le toit les cache).

![Les entités de la vue générale](../images/19-entites-vue-generale.jpg)

Pour éditer **les entités d'une pièce**, cliquez la pièce dans la vue, éditeur ouvert : elle passe en zoom et un **bandeau rouge** indique que l'édition est celle de la pièce. Les entités ajoutées alors n'appartiennent qu'à cette pièce ; placez-les sur le sol, sur un mur ou en l'air.

![Édition des entités du séjour, bandeau rouge](../images/20-entites-piece.jpg)

> Une entité de la vue générale déjà posée dans une pièce passe dans cette pièce avec le réglage *Portée → Sa pièce seulement*.

Une **lumière** placée devient une vraie source de lumière à cet endroit (spot, suspension, lampe, ruban ou invisible ; hauteur et portée réglables ; sur un mur : une applique).

Une entité peut aussi être posée **à l'écran** plutôt que sur le plan (fixation *À l'écran (HUD)*) : son étiquette tient alors une place de la vue — en haut à gauche, en bas au centre… — et y reste quoi que fasse la caméra, comme une pastille du panneau général mais placée librement. Glissez-la, éditeur ouvert, ou saisissez sa *Position (%)* (0 = à gauche ou en haut, 100 = à droite ou en bas) ; elle reste toujours entière dans la vue. Elle suit les couches comme les autres : une entité d'une pièce ne s'affiche qu'en zoom sur cette pièce (ou aussi dans la vue générale, si la case est cochée), une entité de la vue générale seulement dans la vue générale. Pour en ajouter plusieurs, réglez *Nouvelles entités* sur *À l'écran (HUD)* : elles vont directement à l'écran, l'une sous l'autre, sans clic sur le plan — une pastille de lien aussi. Une lumière posée à l'écran n'est plus une source de lumière du plan, et une caméra ne peut pas y être posée.

La fixation peut aussi être **sur le toit** : l'étiquette est collée à la pente, la suit et se cache avec le toit dans une vue en coupe. Une **pastille de lien** (*Ajouter un lien*) ne porte aucune entité : posée et dessinée comme les autres, son clic ouvre un tableau de bord ou une adresse en plein écran, ou n'importe quelle carte Lovelace (comme un lien des zones cliquables) ; son libellé et son icône sont facultatifs (sans libellé, l'icône seule, par exemple `mdi:lightning-bolt` sur la page *Énergie* pour l'atteindre depuis la vue). Une entité posée peut faire de même avec clic = *Ouvrir le lien* : la pastille montre alors sa valeur et le clic va au tableau de bord.

### 6.2 Panneau général

Les capteurs et commandes de la colonne de gauche, dans l'ordre voulu, avec leur libellé, leur icône et l'action au clic (automatique, bascule, fiche, rien).

![Le panneau général : la pompe de la piscine](../images/21-panneau-general.jpg)

### 6.3 Alarmes

Détection automatique activée ou non, cloches dans les pièces, entités ajoutées à la main, entités ignorées. Chaque alarme de la liste porte un gyrophare : allumé, elle passe dans le bandeau (critique) ; éteint, elle reste sur la pastille. Un appui change ce choix, alarme par alarme.

![Réglages des alarmes](../images/22-alarmes-editeur.jpg)

### 6.4 Zones cliquables

Un **lecteur multimédia** posé sur un meuble du plan (cliquez-le) ou sur un rectangle collé à un mur ou au sol ; un **aquarium** de l'intégration [reeftank](https://github.com/Elwinmage/ha-reeftank-component) sur un rectangle à la taille de la cuve. Un clic ouvre le lecteur, ou la vue de l'aquarium de la carte [ha-reef-card](https://github.com/Elwinmage/ha-reef-card) ; le rectangle d'un aquarium montre cette vue en direct, poissons compris, sans jamais être déformé. Pendant le placement, la surface visée s'allume ; une zone se déplace en la glissant. Un **lien** (*Ajouter un lien*) ouvre l'une de ces trois choses. Un **tableau de bord** de Home Assistant, choisi dans la liste des tableaux de bord puis parmi ses vues : la vue s'ouvre sur toute la fenêtre, sans le menu de Home Assistant, sous une barre avec une flèche de retour et les onglets du tableau de bord. Ses cartes fonctionnent comme sur le tableau de bord, une carte qui mène à une autre vue d'un tableau de bord reste dans cette fenêtre, et le retour du navigateur ou du téléphone la ferme comme la flèche. Un tableau de bord que Home Assistant génère lui-même (*Vue d'ensemble*, une stratégie intégrée) et les autres pages (*Énergie*, *Paramètres*, un chemin saisi à la main) sont ouverts par Home Assistant, avec son menu. Une **adresse** (`https://…`, `http://…`, ou un chemin du serveur comme `/local/plan.html`) s'ouvre de la même façon, en plein écran dans un cadre sous la flèche de retour, avec un bouton qui l'ouvre dans un onglet pour les pages qui refusent d'être encadrées ; une adresse en `http` ne peut pas être affichée dans un Home Assistant ouvert en `https` (le navigateur la bloque), et l'onglet est alors proposé. Ou n'importe quelle **carte Lovelace** (sa configuration en JSON, p. ex. `{"type": "picture-entity", "entity": "camera.garden"}`), dans une fenêtre par-dessus la vue. Sur un rectangle, le lien apparaît comme une tuile avec son icône et son nom (icône et tuile facultatives). Les liens réglés avec une version précédente continuent de fonctionner : le chemin d'un tableau de bord l'ouvre de cette façon, une adresse complète s'ouvre comme une adresse.

![Zones cliquables](../images/29-zones.jpg)

### 6.5 Pièces ↔ zones Home Assistant

Chaque pièce du plan est reliée à la zone Home Assistant **du même nom** (accents et majuscules ignorés). Cette section permet de choisir une autre zone, ou aucune, pièce par pièce.

![Pièces et zones Home Assistant](../images/23-pieces-zones-ha.jpg)

### 6.6 Portes et fenêtres

Les ouvertures du plan, par niveau et par pièce ; **Choisir sur la vue** permet de cliquer directement une fenêtre (elle s'allume au survol). Chacune peut être liée à :

- un **capteur ouvert / fermé** (`binary_sensor`) ;
- un **ouvrant motorisé** (`cover` de la fenêtre) ;
- un **volet roulant** (`cover`), pour les fenêtres et baies.

Une pièce qui n'a **qu'une fenêtre** est liée toute seule au capteur de fenêtre, à l'ouvrant et au volet de sa zone (quand il y en a un de chaque) ; une pièce qui n'a qu'une porte, à son capteur de porte. Un lien choisi à la main l'emporte ; un lien automatique peut être retiré.

![La baie vitrée du séjour, ses liens](../images/24-portes-fenetres.jpg)

<p align="center"><img src="../images/anim-porte.webp" alt="Portes" width="300"> <img src="../images/anim-garage.webp" alt="Portes de garage" width="660"></p>

### 6.7 Piscines et étangs

*＋ Piscine* ou *＋ Étang*, puis dessinez le contour vu de dessus : **Rectangle** (deux coins opposés) ou **Forme libre** (point par point, puis *Terminer*). Réglez le nom, la couleur de l'eau, la profondeur (0,2 à 6 m) et, si vous en avez un, le **robot nettoyeur** (`binary_sensor`, `switch`, `input_boolean`, `vacuum`, `light`, `fan` ou `sensor` — et n'importe quelle autre entité en tapant son identifiant dans le sélecteur ; une valeur supérieure à zéro compte comme actif). Le terrain est creusé : parois verticales, fond plat et margelle pour une piscine ; fond en pente et berge de galets pour un étang. Une piscine ou un étang compte comme une **pièce** : un clic zoome la caméra dessus (la vue peut être enregistrée comme celle d'une pièce), on peut y placer des entités et des liens, et le relier à une zone Home Assistant comme une pièce du plan. Ouvrir l'éditeur pendant le zoom dessus mène à ses **entités placées**, comme pour une pièce ; ses réglages restent dans *Piscines et étangs*, déjà dépliés sur lui.

**Lampes dans l'eau** : *＋ Lampe* ajoute un projecteur encastré dans la paroi du côté choisi (position le long du côté et profondeur réglables), lié à une lumière ou à une prise. Une lumière de couleur donne la sienne, sinon la couleur choisie dans l'éditeur est utilisée ; les lampes allumées teintent l'eau et le bassin, d'autant plus la nuit.

**Volet roulant** : *＋ Volet roulant* ajoute un tablier de lames qui se déroule sur l'eau depuis le côté choisi, avec son enrouleur sur la plage ou immergé. Une entité `cover` donne sa position (0 à 100 %), une entité `switch`, `input_boolean` ou `binary_sensor` dit seulement ouvert ou fermé (actif = fermé, *Inverser* retourne la lecture). Un clic sur le tablier dans la vue ouvre ou ferme le volet. Un clic sur une lampe l'allume ou l'éteint de la même façon. Dans l'éditeur, ces clics ne commandent rien : ils ouvrent la piscine concernée et encadrent la lampe ou le volet visé dans le panneau. Volet ouvert, c'est l'enrouleur qui répond au clic.

Pour l'une comme pour l'autre, le bouton 🎯 à côté de la liste des côtés les allume sur le sol : le côté en service est en jaune, et le clic suivant dans la vue prend le plus proche. *Tester* (💡 pour une lampe, ▶ pour le volet) montre le résultat sans toucher aux entités : la lampe s'allume seule, quelle que soit l'heure, et le volet se ferme puis se rouvre, à sa vraie vitesse. Un deuxième clic sur le bouton arrête l'aperçu, qui s'arrête aussi en fermant la fenêtre de la piscine.

**Bâche posée** : *＋ Bâche posée* ajoute une couverture sans enrouleur — une **bâche à bulles** ou une **bâche d'hiver**, de la couleur de son choix — posée sur tout le bassin ou retirée, en fondu. N'importe quelle entité ouvert / fermé la pose (actif = posée, *Inverser* retourne la lecture). Liée à l'intégration [Pool Cover Detection](https://github.com/Elwinmage/ha-pool-cover-component), qui dit par caméra quelle couverture est sur l'eau, la vue dessine la bonne sur un bassin fermé de deux façons : donnez son capteur *Type de couverture* (ou son binary sensor *Bâche déployée*) au volet roulant et à la bâche ; le volet ne se ferme que quand la caméra voit le volet, la bâche que quand elle voit son type.

**Détection de la couverture** : si l'intégration [Pool Cover Detection](https://github.com/Elwinmage/ha-pool-cover-component) est installée, la fenêtre d'une piscine ou d'un spa propose ses appareils (un par caméra qui regarde un bassin). Choisir celui du bassin suffit : son état (couvert ou non) et son type (volet, bâche à bulles, bâche d'hiver) pilotent le volet roulant et la bâche posée qui n'ont pas d'entité à eux. Un volet (ou une couverture sans type) ferme le volet roulant ; une bâche à bulles ou d'hiver pose la bâche, dessinée avec l'aspect et la couleur de ce type ; sans volet roulant dessiné, un volet vu par la caméra est posé à plat, avec ses lames. Une couverture qui a sa propre entité (un volet motorisé et sa position, par exemple) la garde. Ce que voit la caméra est rappelé sous la liste.

![Une piscine dessinée](../images/25-piscines-editeur.jpg)

> La piscine éventuellement dessinée dans Sweet Home 3D est gardée telle quelle.

**Bulleurs** : *＋ Bulleur*, puis cliquez sur l'eau du bassin : un diffuseur d'air est posé au fond à cet endroit (📍 pour le reposer ailleurs d'un clic ; tant que le bassin est ouvert dans l'éditeur, son point se glisse aussi dans la vue comme un coin du contour, sans sortir de l'eau). Liez-le à la prise de sa pompe à air — ou à ce qui dit qu'elle tourne : un contact, la puissance de la prise — et réglez la largeur du bouillonnement. Il fait des bulles tant que son entité est active ; un clic sur ses bulles dans la vue l'allume ou l'éteint (une entité qui ne se commande pas ouvre sa fenêtre d'information). ▶ le montre en marche sans toucher à l'entité.

**Îles** (étang) : *＋ Île (Rectangle)* ou *＋ Île (Forme libre)*, puis dessinez-la dans l'eau comme le contour. Le sol y est gardé, un peu au-dessus de l'eau, avec une berge de galets : on peut y planter un arbre (section **Arbres**) ou y poser des entités.

**Poissons** (étang) : les poissons viennent du catalogue de la maison (la carpe koï pour commencer). Ajoutez un **groupe** par variété, avec son nombre et sa taille : pour 3 carpes rouges, 1 rouge et blanche et 2 jaunes, faites trois groupes (Benigoi × 3, Kohaku × 1, Yamabuki ogon × 2). *Couleurs personnalisées* permet de choisir la couleur du corps, celle des taches, le motif (uni, grandes taches, taches moyennes, petites taches) et des écailles brillantes. Chaque poisson a sa propre robe, toujours la même ; il se promène dans l'eau en évitant les berges et les îles, prend la couleur de l'eau quand il descend, et suit les saisons : vif tout l'été, il ralentit à l'automne et passe l'hiver au fond, presque immobile ; un coup de froid le ralentit aussi le reste de l'année.

**Plantes aquatiques** : le **nénuphar** et le **lotus** se plantent depuis la section **Arbres**, d'un clic sur l'eau d'un bassin. Ils disparaissent en hiver, sortent de l'eau et grandissent au printemps, fleurissent en été et se réduisent en automne. Pendant l'édition de la vue, ils sont montrés tels qu'en été, à leur taille et en fleurs, quelle que soit la saison (en transparence quand la saison n'en montre rien) : leur place, leur étendue et la couleur de leurs fleurs se choisissent ainsi en hiver aussi.

**Gel** : quand il a fait moins de −2 °C pendant deux jours, l'eau des étangs et des piscines gèle (jamais celle d'un spa) : une glace craquelée la recouvre, plus rien ne bouge dessous, et un bulleur en marche y garde un trou d'eau libre. Elle fond quand le temps se radoucit. Les températures des sept derniers jours viennent de l'historique de Home Assistant : celles du thermomètre extérieur de la carte (`temperature_entity`), sinon celles de l'entité météo.

![Un étang avec son île, son cerisier et ses carpes koï](../images/36-etang-ile-carpes.jpg)

### 6.8 Robot aspirateur

Pour chaque robot (liste *Robot*) :

- **Placer la base** puis cliquer le sol ; régler sa **direction** (ou *Viser d'un clic*) ;
- **Position du robot** : Roborock (action officielle), attributs d'une entité (extracteurs de carte), ou aucune (trajet estimé) ;
- **Calibrage** : rotation, miroir, échelle ; *Calibrer d'un clic* quand le robot est sorti de sa base ;
- **Carte du robot** posée sur le plan pour l'aligner : avec un extracteur de carte (points de calibration) elle se place seule ; avec l'intégration Roborock officielle, indiquez la base d'un clic (*La base est ici sur la carte*) ;
- couleurs du robot et de la pièce en cours, *Afficher ce robot*, *Tester l'animation*.

![Réglages du robot aspirateur](../images/30-aspirateur-reglages.jpg)

### 6.9 Arrosage

- **Goutte-à-goutte** : une ligne par vanne (`switch`, `valve`, `input_boolean`), tracée point par point, avec la couleur du tuyau, le débit et l'espacement des goutteurs.
- **Arroseurs** : un circuit par vanne, avec un ou plusieurs arroseurs du catalogue (Hunter PSU, SRM, PGJ, PGP, MP Rotator ou générique), leur portée, leur direction et leur angle (*Viser* d'un clic). Les modèles viennent du catalogue de la maison (section `sprinklers`) : un nouveau s'y ajoute, sans nouvelle carte.
- Une même vanne peut commander **plusieurs lignes ou circuits** : choisissez la même entité pour chacun, ils s'allument ensemble.
- **Tester l'animation** : 30 s d'arrosage accéléré sans ouvrir de vanne.

![L'éditeur d'arrosage](../images/26-arrosage-editeur.jpg)

### 6.10 Clôtures

*Clôturer d'après le cadastre* (les parcelles de la maison sont présélectionnées ; **en France seulement**, le cadastre venant des services de l'IGN : ailleurs, tracez la clôture à la main) ou *Tracer une clôture* point par point. Chaque côté a son type (grillage, bois, mur, haie, ou ouvert là où il n'y a pas de clôture ; un portail s'ajoute dans *Portails* et ouvre la clôture tout seul) et sa hauteur ; *Modifier les côtés* change un côté, le coupe en deux ou retire un point. Les types viennent du catalogue de la maison : la palette montre un aperçu de chacun à côté de la couleur qui repère ses côtés sur la vue pendant l'édition. Un mur ou un mur en briques peut recevoir une **couvertine** (pierre, briques posées de chant, tuiles, tôle pliée…), dans votre couleur : elle se choisit dans la palette, sous la hauteur, et se pose côté par côté.

![Clôtures](../images/27-clotures.jpg)

<p align="center"><img src="../images/anim-portails.webp" alt="Portails" width="440"></p>

### 6.11 Arbres, objets extérieurs et corrections du sol

- **Arbres** : supprimer ceux détectés à tort, en planter (espèce du catalogue et hauteur), annuler, tout rétablir. Les espèces se trouvent en tapant dans le champ de recherche au-dessus de leur liste : quelques lettres du nom, sans se soucier des majuscules ni des accents, du nom latin ou du nom dans une autre langue ; Entrée prend la première trouvée. Une espèce à fleurs peut recevoir une couleur de fleurs à elle. Les plantes aquatiques (nénuphar, lotus) se posent d'un clic sur l'eau d'un bassin, avec leur étendue à la place de la hauteur.
- **Objets extérieurs** (abri, portail…) : masquer, hauteur, décalage, rotation.
- **Niveaux du plan** : une annexe dessinée avec ses propres murs (cabanon, local technique) se recale sur le terrain — altitude, position est-ouest et nord-sud —, le reste du plan ne bougeant pas. Le sol sous l'annexe et la hauteur de son plancher sont affichés pour les mettre d'accord. Ce qui a été posé sur la vue (entités, zones, tracés) ne suit pas.
- **Terrasses** (*Terrasses*) : dessinez un rectangle ou une forme libre, puis choisissez son revêtement sur aperçu (bois, carrelage, pierre, béton, couleur unie), une couleur à vous, son altitude et son épaisseur. Le sol est aplani dessous, une piscine à l'intérieur y est découpée, et ses points restent modifiables (déplacer, ajouter, supprimer).
- **Escaliers extérieurs** (*Allées et chemins* → *En escalier*) : un chemin tracé entre un point bas et un point haut devient un escalier dans le revêtement du chemin ; le terrain est ouvert dessous et un muret de soutènement traversé est coupé.
- **Toits** : un toit trop compliqué pour le plan est lu dans le modèle de surface du terrain. Donnez son contour (tracé point par point, repris des murs du plan avec son débord, ou du bâtiment de la carte), et les pans sont trouvés à l'intérieur, coupés le long de leurs faîtages, arêtiers et noues ; déplacez, ajoutez ou retirez les points du contour pour ne couvrir qu'une partie de la maison, le toit du plan restant partout ailleurs. Plusieurs toits à des hauteurs différentes dans un même contour — un étage posé sur une aile, un appentis — sont lus séparément, un par niveau : chacun devient une entrée de la liste, avec sa couleur et sa correction de hauteur, et le plus bas passe sous le débord du plus haut. Ce qui n'est pas un toit de la maison n'est pas lu : le houppier d'un arbre au-dessus de lui, un carport que le plan ignore. Un plan qui n'apporte aucun toit en reçoit un : une dalle par pièce de son dernier niveau, chacune à la hauteur de ses propres murs, et aucune au-dessus d'une pièce entourée de murets — une terrasse reste à ciel ouvert. Là où rien ne peut être lu — un abri sous les arbres, une annexe trop petite pour le relevé, un terrain sans modèle de surface — le toit est dessiné : choisissez sa **forme** (plat, une, deux ou quatre pentes), sa pente et son sens, et il se pose de lui-même sur les murs du plan. Une annexe dessinée comme un niveau à part (cabanon, local technique) reçoit le sien d'un clic : *Toit sur « nom du niveau »*.
- **Corrections du sol** : chaque correction en place est détourée et nommée sur la vue, et un clic la sélectionne dans la liste. Muret de soutènement — avec un parement choisi sur aperçu (enduit, pierre, brique…), une couleur, et un haut et un pied qui peuvent différer entre ses deux extrémités —, plateau nu, pinceaux (monter, creuser, lisser) dont l'effet s'affiche avant le clic, coupe du terrain. Un outil qui trace un type n'affiche que ce type (*Affichées sur la vue* fait revenir les autres). Elles s'appliquent dans l'ordre où elles ont été tracées ; un muret n'a pas de prise derrière un autre muret, et un plateau tracé le long d'un muret reste de son côté. Un muret prend la couvertine de votre choix (dalles de pierre, briques posées de chant, tuiles, tôle pliée…) dans votre couleur, et *＋ Ajouter un point* / *− Supprimer un point*, en haut d'une section, retouchent une ligne ou un contour libre.
- **Vues** : la liste des vues générales, puis celle des pièces. 📷 à côté d'un nom fait de la caméra actuelle sa vue par défaut, ↺ rétablit la vue d'origine ; une vue générale s'ajoute sous un nouveau nom et se supprime. Pour une pièce, zoomez dessus d'abord : son 📷 apparaît alors. ✎ renomme une vue générale ; laissées sans nom, les vues du plan suivent la langue de l'interface, et une coupe porte le nom que son niveau a dans le plan.

![Arbres](../images/28-arbres.jpg)

### 6.12 Le catalogue des arbres et des objets

Les espèces d'arbres (avec leur aspect à chaque saison), les objets du jardin ou les meubles dessinés à la place des simples boîtes, et les poissons des étangs viennent du [catalogue de la maison](https://github.com/Elwinmage/house-catalog). Il en va de même des revêtements des allées et des terrasses, des parements des murets et des types de clôtures, chacun montré avec son aperçu là où on le choisit. L'intégration le met à jour toute seule depuis GitHub (appareil *House view catalog* : une entité de mise à jour par section, un interrupteur *Mise à jour automatique*, un bouton *Mettre à jour*) et fonctionne hors ligne avec la copie qu'elle embarque.

Pour créer **votre propre arbre ou objet**, utilisez l'[éditeur de catalogue](https://github.com/Elwinmage/catalog-editor) : une carte Home Assistant où l'on règle la forme, les couleurs et les saisons en voyant le résultat. Ce que vous enregistrez est utilisé tout de suite par la vue, et vous pouvez ensuite le proposer au catalogue commun (une demande de fusion sur GitHub), pour que tout le monde en profite.

### 6.13 La mer

Pour une maison en bord de mer ou d'océan, la section *Mer* de l'éditeur ajoute une mer animée au terrain (le relief est celui récupéré : les données du terrain incluent le fond marin).

- **Mer** activée ou non, et **niveau** de l'eau en mètres (l'aide indique le point le plus bas du terrain et le niveau de la maison ; la mer remplit tout ce qui est sous le niveau, les maisons restent au sec).
- **Plage** : sable, galets, corail, roche ou aucune ; le sol près de l'eau est teinté en conséquence (bande de sable mouillé, écume sur le rivage).
- **Vagues** : la houle grandit avec le vent de la météo et se propage dans la direction d'où il vient ; le curseur règle la hauteur de base.
- **Marée** : amplitude en mètres en vives-eaux (0 = aucune). La marée suit le **calendrier réel** : deux pleines mers par jour qui reculent d'environ 50 minutes chaque jour, fortes à la nouvelle et pleine lune, faibles aux quartiers. Pour la caler sur votre port, saisissez dans *Pleine mer observée* l'heure d'une vraie pleine mer (annuaire des marées, SHOM…) : les jours suivants restent à quelques dizaines de minutes des tables. Sans cela la marée n'est qu'approximative. Le modèle n'a pas de table harmonique du lieu (ni effets locaux, ni surcote de pression ou de vent).
- **Clarté** : eau turquoise limpide ou eau trouble.
- **Bruit du ressac** : son d'ambiance qui suit les vagues (les navigateurs exigent un premier clic ou toucher sur la page avant tout son).

Les réglages sont enregistrés dans la clé `sea` des modifications. Limites connues : un seul niveau d'eau pour tout le terrain (une rivière ou un étang à un autre niveau n'est pas dessiné), et la couleur saisonnière de l'herbe est remplacée par la teinte de plage tant que la mer est active.

### 6.14 Panneaux solaires

![Deux champs de panneaux posés sur le même pan de toit, de la maison de démonstration](../images/demo-solaire-vue.jpg)

Un **champ de panneaux** est une grille de modules collée à un pan de toit : il prend sa pente, et il se cache avec le toit dans une vue en coupe.

1. *Ajouter un champ de panneaux*, puis **Poser sur un toit** : cliquez le toit à l'endroit du milieu du champ (le toit doit être affiché). Cliquez de nouveau pour le déplacer.
2. Réglez la grille : **module** (les formats du catalogue de la maison : les génériques, un modèle nommé dès que le catalogue en contient, chacun avec sa puissance nominale), **rangées**, **colonnes**, **écart**, **rotation sur le toit** et **couché** pour des modules sur le côté. La pente du toit et la direction où regardent les panneaux s'affichent à côté du nom du champ.
3. **Panneaux** : cliquez une place de la grille pour la lier au **capteur de puissance** de son micro-onduleur, y écrire son **numéro de série**, ou indiquer qu'il n'y a **pas de panneau à cette place** (une souche de cheminée, une fenêtre de toit).
4. **Production du champ** : la puissance de tout le champ, pour des panneaux sans capteur propre — un onduleur pour la chaîne, toute installation qui n'est pas Enphase. Chaque panneau affiche alors la même part de la puissance nominale, et aucun n'est déclaré en défaut (un seul capteur ne dit rien d'un panneau).

Un champ déjà posé sur un toit se **déplace en glissant l'un de ses panneaux** : ce panneau reste sous le pointeur, et le champ prend la pente du toit où il est lâché. Un pan de toit peut porter autant de champs que vous voulez.

**Importer depuis Enphase** lit la disposition dessinée dans Enlighten et remplit la grille avec ses rangées, ses colonnes et le numéro de série de chaque panneau, puis lie les panneaux dont le numéro de série se retrouve dans un seul capteur (*Lier par numéro de série* le refait à tout moment). Un système qui compte plusieurs champs donne **un champ par tableau** : celui en cours d'édition prend le plus grand, les autres sont ajoutés à la liste, chacun en attente d'être posé sur son toit. La passerelle (Envoy / IQ Gateway) ne garde aucune disposition, d'où le passage par le compte Enlighten, qui se renseigne dans les options de l'intégration (*Paramètres → Appareils et services → House View → Configurer → Disposition des panneaux Enphase*) ; rien n'est jamais lu sans qu'on le demande. L'endroit du champ sur la maison reste celui que vous avez posé sur le toit : Enlighten ne connaît qu'un dessin. Si Enlighten refuse ou tombe en panne, le message sous le champ reprend sa réponse telle quelle, sélectionnable : une erreur 502 vient de sa passerelle et se règle le plus souvent d'elle-même au bout de quelques minutes. Chaque tableau devient un champ à part : le message de l'import les nomme un à un, avec leur grille et leur nombre de panneaux, et la liste des champs revient au premier plan quand l'import en a créé plusieurs. Un champ pas encore posé rappelle la pente et l'azimut de son dessin, de quoi savoir sur quel pan le mettre, et les emplacements que le dessin laisse vides restent vides : le champ a la forme du tableau, pas celle de son rectangle.

![Le réglage d'un champ : module, grille, production et pose sur le toit](../images/demo-solaire-editeur.jpg)

![Après un import Enphase : chaque tableau devient un champ, nommé dans la liste](../images/demo-solaire-import.jpg)

**Écrire sur chaque panneau** choisit ce qui s'inscrit dessus dans la vue : rien, la production instantanée (W) ou la production du jour (Wh). Seuls les panneaux qui ont le capteur voulu sont annotés, et les chiffres disparaissent quand on s'éloigne assez pour qu'ils se chevauchent. Dans la vue, un **appui long sur un champ** fait tourner les trois, jusqu'à la prochaine ouverture de la page — l'éditeur garde le choix de départ. Home Assistant livre l'énergie du jour de chaque micro-onduleur désactivée : le bouton **Activer l'énergie du jour des panneaux** l'active pour les numéros de série du champ, puis il suffit de relancer la recherche par numéro de série. Attention, les valeurs du jour d'un Envoy sont connues pour se remettre à zéro en retard ou partir de travers.

![Le même champ après un appui long : la production du jour, panneau par panneau](../images/demo-solaire-jour.jpg)

Un clic sur un panneau ouvre la fiche de son capteur, à défaut celle de la production du champ ; si rien n'est lié, une petite fenêtre donne ce que la vue sait du champ (nombre de panneaux, puissance crête) et dit ce qui manque. *Trouver les entités par numéro de série* cherche d'abord le numéro du micro-onduleur (c'est lui que Home Assistant met dans ses entités par panneau), puis celui du module ; quand plusieurs entités portent le même numéro — puissance, dernier rapport, énergie du jour — c'est celle qui lit une puissance en watts qui est retenue.

Dans la vue, chaque panneau prend la couleur de ce que donne son micro-onduleur — sombre au repos, jusqu'à l'or du plein soleil —, accroche un reflet du soleil quand l'œil est dans le rayon réfléchi, et **clignote en rouge** quand il produit bien moins que les autres panneaux de son champ (une ombre, un micro-onduleur en panne). Un clic sur un panneau ouvre son capteur.

### 6.15 Caméras

Une **caméra** se pose sur le plan comme une étiquette — un œil là où elle est vissée, sur un mur par défaut — et elle dit ce qu'elle voit.

1. *Ajouter une caméra*, puis **Poser sur le plan** : cliquez le mur où elle est accrochée. Ensuite, faites glisser l'œil pour le déplacer.
2. **Caméra** : l'entité `camera.*` de Home Assistant. Ce qui dit ce qu'elle voit se remplit alors tout seul quand les noms suivent celui de la caméra (Frigate : `binary_sensor.<caméra>_person_occupancy`, `sensor.<caméra>_person`) ; *Trouver les entités* recherche de nouveau, et les deux se renseignent aussi à la main.
3. **Personne vue** et **Voiture vue** : un nombre, ou un simple oui. **Gardé affiché pendant** est le X de « vue depuis moins de X minutes ».
4. **Lumière du lieu** : la lampe (ou la prise) qui éclaire ce que la caméra regarde. **Allumer tout seul la nuit** la fait allumer par la vue à l'ouverture de la fenêtre quand le soleil est couché.

Tant que quelque chose est vu, l'œil passe au rouge et des pastilles s'affichent à côté — une personne, une voiture, avec le nombre entre parenthèses s'il y en a plus d'une. Une pastille reste toute la durée après le départ du dernier, puis s'en va d'elle-même, sans attendre qu'autre chose se passe.

Un clic sur la caméra ouvre son flux par-dessus la vue, avec un bouton pour passer en plein écran. Si la carte **Advanced Camera Card** (l'ancienne carte Frigate) est installée, la fenêtre l'utilise ; sinon Home Assistant dessine lui-même l'image en direct.

Quand une lumière est liée, la fenêtre porte une ampoule, allumée en jaune tant que la lumière est allumée : un clic l'allume ou l'éteint à la main. La nuit, si *Allumer tout seul la nuit* est coché, la vue l'allume en ouvrant la fenêtre et la rééteint en la refermant — elle ne rééteint que ce qu'elle a allumé, jamais ce que vous avez allumé vous-même. L'heure prise en compte est celle que montre la vue, aperçu d'une soirée compris.

**Reolink et Frigate.** Les détecteurs d'une caméra se remplissent aussi à partir de **son appareil** : une Reolink donne les siens (personne, véhicule, animal, colis…) quel que soit le nom de ses entités, même renommées, et les suffixes de ses flux (`_fluent`, `_clear`, `_lens_0`…) sont ignorés. Quand **Frigate** surveille aussi des caméras, **Détection par** propose d'utiliser plutôt ses détections (souvent plus fiables pour les personnes, voitures et animaux) : la caméra Frigate de même nom est choisie d'elle-même, une autre se choisit dans la liste, et *la caméra elle-même* revient aux détecteurs de l'appareil. **Alarme critique si quelqu'un est vu alors que la maison est vide** (cochée par défaut) fait d'une personne vue une alarme critique quand toutes les personnes de Home Assistant sont absentes, ou quand l'alarme est armée en absence.

### 6.16 Appareils

![L'imprimante 3D posée sur une étagère du garage, avec son temps restant](../images/demo-imprimante-vue.jpg)

Les **appareils** sont les machines qui travaillent toutes seules : une **imprimante 3D**, un **lave-linge**, un **lave-vaisselle**. Chacune est un petit modèle posé au sol — éteint à l'arrêt, allumé en marche, animé au travail — avec le temps restant écrit au-dessus.

1. *Ajouter une imprimante 3D* (ou un lave-linge, ou un lave-vaisselle), puis **Poser au sol** : cliquez le sol où se trouve la machine. **Rotation** choisit le côté vers lequel elle regarde, et **Élévation** la surélève par rapport à ce sol — une imprimante sur un meuble, un lave-linge sur un socle.
2. Liez ce qu'elle dit : **État**, **Avancement**, **Temps restant** et **Anomalie**. Pour une imprimante, *Trouver les entités* les remplit à partir de n'importe laquelle d'entre elles — Moonraker, OctoPrint, Bambu Lab et PrusaLink nomment toutes les leurs d'après l'imprimante, une seule suffit donc. **Le temps restant est en** force les secondes ou les minutes quand le capteur donne un nombre nu.
3. **Caméras qui la regardent** : une ou plusieurs entités caméra, affichées dans la fenêtre qu'ouvre un clic sur la machine, avec son état, son avancement et son temps restant.

Pendant le travail, le modèle s'anime : la tête d'impression traverse son portique et le portique monte avec l'impression, le tambour du lave-linge tourne derrière son hublot. En cas d'anomalie, la machine clignote en rouge et un pictogramme d'avertissement se dresse au-dessus.

Pour une imprimante, **Image de la pièce** est la miniature produite par le trancheur (la caméra miniature de Moonraker, l'image de couverture de Bambu Lab). Son contour est lu et dressé en 3D sur le plateau, et grandit avec l'impression. Une fois l'impression finie, la pièce brille en vert ; elle s'en va d'elle-même au bout de **La pièce finie reste**, quand l'impression suivante démarre, ou quand vous cliquez dessus — elle s'élève alors, fait un tour sur elle-même et disparaît.


![La fenêtre qu'ouvre un clic sur l'imprimante : son état, son avancement et son temps restant](../images/demo-imprimante-fenetre.jpg)

![Le lave-linge en marche dans la buanderie](../images/demo-lave-linge.jpg)

![Le lave-vaisselle en marche dans la cuisine](../images/demo-lave-vaisselle.jpg)

### 6.17 Véhicules

![La voiture sortie pour la journée : son contour dans le garage, sa distance, et sa pastille au bord de la vue](../images/demo-voiture-sortie.jpg)

Les **véhicules** sont les voitures de la maison, dessinées là où elles dorment : dans le garage, sur l'allée. Chacune est un petit modèle tiré d'une **silhouette** du catalogue (citadine, compacte, berline, break, SUV, coupé, cabriolet), à sa couleur.

1. *Ajouter un véhicule*, puis choisissez **une** de ses entités (son traceur, son niveau de carburant…) : les autres sont cherchées sur le même appareil — présence, anomalie, carburant ou batterie, feux, verrouillage, toit, image —, avec son nom et sa silhouette. Les entités de **BavarianData** (BMW) sont reconnues à leur nom ; celles de toute autre intégration, à leur nature. *Trouver ses entités* le refait à tout moment, sans toucher à ce qui est déjà rempli.
2. **Garer** : cliquez la place de la voiture quand elle est à la maison. **Rotation** l'oriente, **Hauteur** la monte ou la descend (une dalle, une rampe que le terrain ne connaît pas). Dans une pièce elle tient sur le sol et se cache avec son niveau ; dehors elle suit le terrain. Tant que la section est ouverte, faites glisser la voiture dans la vue pour la déplacer ; sa silhouette se choisit sur sa miniature.
3. **Couleur** : celle que la voiture annonce (la peinture donnée par BavarianData), sinon celle de sa silhouette — ou la vôtre. **Alerte sous** fixe le niveau sous lequel le réservoir est bas (15 % ou 8 L par défaut, selon l'unité du capteur), et **Pictogramme** impose la pompe ou la batterie.

Voiture **sortie** (son traceur a quitté la zone *home*), le modèle laisse place à son **contour** en pointillés, avec sa distance et le temps écoulé depuis son départ, et une **pastille** se pose au bord de la vue, du côté où se trouve la voiture. En cas d'**anomalie**, la carrosserie clignote en rouge sous un triangle d'avertissement et l'anomalie compte dans le badge d'alarmes ; quand le **réservoir** (ou la batterie) passe sous son seuil, un pictogramme orange clignote. Voiture sortie, ces signes restent sur son contour et sur sa pastille. Les feux s'allument avec ceux de la voiture, et la capote d'un cabriolet se replie quand elle est ouverte. Un clic sur la voiture ou sur sa pastille ouvre sa fenêtre : où elle est, ce qu'elle signale, son niveau, son verrouillage.

![La voiture signale une anomalie et son réservoir est bas](../images/demo-voiture-alerte.jpg)

### 6.18 Meubles et objets

En plus des meubles du plan, les objets du [catalogue de la maison](https://github.com/Elwinmage/house-catalog) (sièges, tables, lits, rangements, meubles de cuisine, électroménager, salle de bain, décoration, salon de jardin) se posent où vous voulez, sur un sol ou dehors sur le terrain.

- **Ajouter un objet** : choisissez-le dans la liste d’images (la recherche prend les noms dans toutes les langues, *chaise*, *cuisinière*…), puis cliquez sur un sol ou sur le terrain à son emplacement.
- **Le déplacer** : section ouverte, glissez-le dans la vue ; un appui le déplie dans le panneau. **Copier** en pose un autre identique (une rangée de chaises).
- **Taille et rotation** : chaque côté en cm (*Taille du catalogue* revient à la sienne), la rotation en degrés.
- **Matières** : les parties d’une même couleur de l’objet forment une matière (le bois des pieds, le tissu de l’assise…) ; chacune prend une couleur de votre choix et/ou une texture de la section `materials` du catalogue (bois, tissus, cuirs, pierres, métaux…). Une couleur teinte la texture : un velours se décline dans toutes les couleurs. ↺ revient au catalogue.
- **Entité liée** (facultatif) : un appui sur l’objet ouvre alors la fenêtre de l’entité, ou la bascule ; quand elle est allumée, l’objet s’illumine de la couleur de sa lumière (lampe, télévision…).
- Un objet dont l’entrée a quitté le catalogue est dessiné comme une boîte grise, et sa fenêtre le signale.

Les objets du catalogue remplacent aussi les meubles d’un plan Sweet Home 3D dont le nom contient un de leurs mots-clés, quand le plan les dessine comme des boîtes (§ 6.12).

### 6.19 Objets suivis

Les **objets** que l'on porte, marqués dans la pièce où ils se trouvent. *Trouver les objets suivis* ajoute chaque `person.*` de Home Assistant avec le capteur de pièce de son téléphone, et chaque appareil que suit **Bermuda** (`sensor.<appareil>_area` : téléphone, montre, balise…), en devinant ce qu'il est d'après son nom. Pour chacun : **Personne ou traceur** (facultatif ; absent, l'objet n'est pas montré), **Capteur de la pièce** (son état est le nom ou l'identifiant d'une zone, ou d'une pièce du plan ; sans lui, c'est l'attribut `area` de l'entité qui est lu), **Objet** (téléphone, clés, montre, balise, portefeuille, sac — son dessin et son icône), une **couleur**, et **Faire sonner** (voir plus bas). La ligne de chaque objet dit où la vue le place en ce moment.

### 6.20 Objets à retrouver

Ce que la recherche peut trouver et faire sonner : une balise sur les clés, une télécommande, un téléphone. **Entité** : son traceur, ou n'importe quelle entité de la zone où il se trouve ; sa pièce est celle de la zone, sinon celle de la zone que donnent ses attributs (Bermuda, ESPresense).

**Faire sonner**, pour une personne ou un objet :
- **Téléphone Android** : l'application compagnon règle le volume des alarmes, puis prononce le **message** sur le flux des alarmes au volume maximal, même en silencieux — ce que fait l'automatisation `command_volume_level` + `TTS`.
- **iPhone** : une notification critique, qui sonne même en silencieux (autorisez les notifications critiques dans l'application).
- **Un service de notification** : le message lui est envoyé.
- **Un script, un bouton, une sirène…** : un script est lancé avec le message dans sa variable `message`, un bouton est pressé, le reste est allumé.

### 6.21 Flux d'énergie

Les capteurs de puissance du schéma (W ou kW) : le soleil, le réseau (+ achat, − revente), la batterie (+ décharge, − charge), la maison, et la charge de la batterie. Ceux du tableau de bord Énergie de Home Assistant sont pris d'eux-mêmes ; un capteur choisi ici remplace le sien. La maison est calculée à partir des autres quand aucun capteur ne la donne. Cochez les cases quand un compteur compte à l'envers, et **Affiché à l'ouverture de la vue** pour l'avoir sans le bouton ⚡.

### 6.22 Caméras : leur modèle et leur champ de vision

![Caméras : leur modèle et leur champ de vision](../images/demo-camera-champ.jpg)

Dans la fenêtre d'une caméra (✎ → *Caméras*) : **Modèle** choisit son modèle dans le catalogue — tube, dôme, tourelle, sonnette, motorisée, fisheye, ou une Reolink RLC-810A, RLC-510A, RLC-520A, Video Doorbell… — et *Trouver le modèle d'après l'appareil* lit le modèle que connaît Home Assistant. Le modèle dessine la caméra sur son mur et donne son **angle de vision** et sa **portée** ; les deux se règlent aussi à la main. **Orientation** la tourne depuis l'axe de son mur, **Inclinaison vers le bas** baisse son regard. *Dessiner son champ de vision* le pose devant la caméra : bleu pâle, rouge et pulsant tant que quelque chose est vu. En plus de **Personne vue** et **Voiture vue**, *Autres détections* prend un camion, une moto, un vélo, un chien, un chat, un oiseau, un animal, un colis (les noms de Frigate et de Reolink sont trouvés d'eux-mêmes) ; le picot au-dessus de la caméra dit ce qui a été vu. Hors de l'éditeur, le champ de vision n'est dessiné que lorsque la caméra voit quelque chose : le reste du temps, seule la caméra apparaît.

### 6.23 Réfrigérateurs et congélateurs

Posé depuis le catalogue comme tout objet (✎ → *Objets* : réfrigérateur, réfrigérateur américain, congélateur armoire, congélateurs coffre en trois tailles, cave à vin), un réfrigérateur a une **Surveillance du froid** : son **capteur de porte** ouvre sa porte (ou lève son couvercle) dans la vue, et une **alarme** se déclenche quand la porte reste ouverte plus longtemps que le délai, ou quand sa **température** dépasse le seuil (celui du catalogue par défaut : 8 °C pour un réfrigérateur, −15 °C pour un congélateur). En alarme, il clignote en rouge, un picot dit pourquoi (un appui ouvre le capteur), et l'alarme compte dans la pastille, sa pièce clignote et le bandeau s'affiche. Les appareils (✎ → *Appareils*) prennent aussi un **sèche-linge** et un **four**, et un halo au sol montre de loin une machine au travail.

### 6.24 Animaux

Le chat, le chien : *Ajouter un animal*, son **nom**, son **espèce** (chat, chien, autre animal) et sa **couleur**. L'animal est marqué là où une caméra l'a vu en dernier, au milieu de ce qu'elle regarde au sol, avec depuis combien de temps : pour un chat, le détecteur de chats de la caméra (Frigate : `cat`), sinon son détecteur d'animaux (Reolink : `animal`) ; pour un chien, de même. **Caméras qui peuvent le voir** limite la recherche à certaines caméras (le chat du voisin passe devant le portail…). L'heure est celle où le détecteur s'est arrêté de le voir, ou maintenant s'il le voit encore.

### 6.25 Caméras : position des détections Frigate

Dans la fenêtre d'une caméra, *Position sur le plan (Frigate)* : le **nom de la caméra dans Frigate** (pris du nom de l'entité par défaut), la **taille de l'image de détection** quand l'intégration ne la trouve pas, et **Calibrer** : l'image de la caméra s'ouvre, cliquez **4 points au sol** bien répartis (les coins d'une terrasse, d'une dalle, le pied d'un portail…), puis les **4 mêmes points sur le plan**. Les détections tombent alors à leur place, même avec une caméra grand angle inclinée. *Effacer la calibration* revient à l'estimation par l'orientation.

### 6.26 Radars de présence

Un radar mmWave qui suit plusieurs cibles (HLK-LD2450, Aqara FP2, Everything Presence…) : *Ajouter un radar*, posez-le sur son mur comme une caméra — tourné vers la pièce — et choisissez le capteur **X** de sa première cible ; les autres (Y, cibles 2 et 3) sont trouvés par leur nom. Les distances en mm ou en cm sont reconnues ; *Inverser gauche et droite* corrige un radar monté à l'envers. Chaque cible est un petit point qui bouge dans la pièce ; `show_radar: false` les masque.

### 6.27 Caméra sur un écran

Une télévision, un écran ou une tablette posés depuis le catalogue (✎ → *Objets*) peuvent afficher l'**image d'une caméra** : *Caméra à l'écran*, la caméra, et quand l'afficher — tout le temps, ou **quand un capteur se déclenche** (la sonnette, un détecteur de mouvement) et pendant combien de secondes. L'image est rafraîchie toutes les deux secondes, un point rouge clignote dans le coin.

### 6.28 Simulation de présence

L'intégration crée un interrupteur **Simulation de présence**. Allumé, et tant que **personne n'est là** (toutes les personnes de Home Assistant absentes, ou l'alarme armée en absence ou en vacances — ou tout le temps si on le choisit), il remet chaque minute les **lumières et volets choisis** dans l'état qu'ils avaient **il y a 7 jours** (de 1 à 28), lu dans l'historique, avec un décalage au hasard de quelques minutes, différent chaque jour. Ce sont les lumières, interrupteurs, ventilateurs, booléens et volets ; rien n'est touché quand l'état est déjà le bon. La section *Simulation de présence* de l'éditeur les choisit (*Ajouter ceux du plan* prend les lumières et volets placés), allume ou éteint l'interrupteur, et *Voir la journée rejouée* lance le retour dans le temps sur la journée qui sera rejouée. Comme c'est l'intégration qui joue, la carte n'a pas besoin d'être ouverte ; l'interrupteur peut aussi être allumé par une automatisation.

### 6.29 Prix de l'électricité

Dans ✎ → *Flux d'énergie* : le **capteur de prix** (€/kWh ; ses prix à venir sont lus dans ses attributs quand il en a : Nordpool, Octopus, EPEX Spot, Tibber…), les **couleurs Tempo** du jour et du lendemain (intégration RTE Tempo : bleu, blanc, rouge), et les **heures creuses** : un capteur allumé pendant celles-ci, ou des horaires comme `22:00-06:00, 12:00-14:00`.

### 6.30 Bluetooth

La section *Bluetooth* liste chaque scanner avec son état : **actif**, **muet** (rien entendu depuis 5 minutes), **désactivé** — c'est le réglage par défaut d'un Shelly dans Home Assistant : *Activer (passif)* le règle sans passer par ses options, le mode passif suffit —, réglé mais **ne tourne pas**, firmware trop ancien, ou **Gen1** (pas de Bluetooth). Elle dit aussi où il se trouve : placé (là où l'une des entités de son appareil est placée), au milieu de la pièce de sa zone, ou pas placé ; 📍 le place à la main. *Signal à 1 m* et *Atténuation des murs* ajustent la conversion du signal en distance : si les objets semblent trop loin des scanners, baissez l'atténuation.

### 6.31 Fêtes

La section *Fêtes* active ou retire chaque fête et règle ses dates et ses décors ; 👁 *Voir* la montre aussitôt. Les places sont trouvées d'après le plan, près de la porte que montre la première vue : 📍 *Placer* pose le sapin ou le bonhomme de neige ailleurs. *Guirlandes pilotées par* les lie à une lumière ou une prise : elles suivent alors vos vraies guirlandes.

![La section Fêtes](../images/demo-fete-editeur.jpg)

Vos propres décors se posent depuis ✎ → *Meubles et objets* (sapin, cadeaux, bonhomme de neige, renne lumineux, citrouille, panier d'œufs) : ils n'apparaissent que pendant leur fête, et tout le temps tant que cette section est ouverte.

Une automatisation peut lancer une fête quand elle veut — un anniversaire, un but — sur les cartes ouvertes : `event` vaut `fireworks`, `christmas`, `halloween` ou `easter`, `duration` est en secondes, `config_entry_id` limite à un logement.

```yaml
action: house_view.play_event
data:
  event: fireworks
  duration: 60
```

## 7. La configuration (⚙)

![La configuration](../images/33-configuration.jpg)

- **Démo** (masquée par défaut, à activer dans les options de l'intégration) : voir [Le mode démo](#9-le-mode-démo).
- **Plan** et **Terrain** : voir [la mise en place](#4-première-mise-en-place--le-plan-et-le-terrain).
- **Sauvegarde GitHub** : réglez un dépôt **privé** dans les options de l'intégration (*Paramètres → Appareils et services → House View → Configurer → Sauvegarde GitHub* : dépôt `propriétaire/nom`, jeton *fine-grained* avec *Contents : read and write*, branche, dossier), puis *Sauvegarder sur GitHub* / *Restaurer depuis GitHub*. Un dépôt public est refusé : il contiendrait le plan de votre maison. Au-dessus des deux boutons, **Enregistré dans Home Assistant** liste ce que l'intégration détient (plan, terrain, modifications, photo aérienne) avec la date du dernier enregistrement : la sauvegarde ne peut envoyer que ce qui est listé là, et son message dit ce qui a été écrit, ce qui était déjà à jour, ce qui n'est pas enregistré ici et ce que GitHub a refusé. Les modifications encore en attente sont enregistrées avant la sauvegarde.
- **Protection de l'édition** : un mot de passe peut être demandé avant d'ouvrir l'éditeur et la configuration (options de l'intégration → *Protection de l'édition*). La carte le redemande après 10 minutes sans modification ; le bouton 🔒 reverrouille tout de suite. Regarder la vue, zoomer, commander les lumières ou l'aspirateur restent libres.
- **Fichier d'éditions** : exporter ou importer toutes vos éditions (entités, arrosage, clôtures…) dans un fichier JSON. *Exporter le terrain corrigé* enregistre en plus le relief tel que la vue le montre, corrections du sol appliquées, dans un fichier de terrain pour un autre outil : les corrections restent dans les éditions, ne le rechargez donc pas comme terrain de cette maison.

## 8. Plusieurs logements

Une maison de vacances, un chalet… Chaque logement est une **entrée** de l'intégration, avec son propre plan, son terrain et ses éditions.

1. *Paramètres → Appareils et services → House View → Ajouter une entrée*.
2. Donnez-lui un nom (différent des autres) et sa position.
3. Dans la carte (éditeur visuel), choisissez le **Logement** affiché : la liste apparaît dès qu'il y en a deux. En YAML : `home: <id de l'entrée>`.
4. Importez son plan et récupérez son terrain comme au [chapitre 4](#4-première-mise-en-place--le-plan-et-le-terrain).

Supprimer une entrée supprime ses documents ; les autres logements ne sont pas touchés.

## 9. Le mode démo

Pour filmer ou présenter la vue **sans montrer votre maison ni votre emplacement**.

La démo est **masquée par défaut**. Activez-la d'abord : *Paramètres → Appareils et services → House View → Configurer → Démo*, décochez *Masquer la démo* ; la section **Démo** apparaît alors dans ⚙.

1. ⚙ → **Démo** → *Charger la démo* : un logement « Démo » est ajouté, avec un emplacement fictif (45° N) ; vos logements ne sont pas touchés. Il démarre **vide et plat**, pour être filmé depuis le début.

   ![Le logement de démonstration, vide](../images/03-demo-chargee.jpg)

2. Importez `demo-maison.sh3d` (*Télécharger demo-maison.sh3d* dans ⚙) avec *Importer un plan*.
3. *Récupérer le terrain* : la récupération passe par ses étapes et apporte un terrain fictif en trois plateaux (verger, maison, jardin avec piscine et étang), sans aucun accès réseau.

Les entités de la démo sont **simulées par la carte** : rien n'est créé dans Home Assistant et rien de votre maison n'apparaît. Un **scénario de la journée** (1 h toutes les 2 s) fait vivre la maison : volets ouverts le matin, arrosage à l'aube, aspirateur dans la matinée, robot de piscine l'après-midi, fenêtres aérées, fuite d'eau avant le dîner, lumières et volets fermés le soir. Les panneaux solaires produisent au fil du soleil, le lave-linge tourne le matin, le lave-vaisselle après le déjeuner et l'imprimante 3D du garage l'après-midi.

Le bouton **🎬 Démo** (menu ⋮) met le scénario en pause, règle l'heure et déclenche un événement à la main (volets, lumières, aspirateur, arrosage, robot de piscine, fuite, fumée, fenêtre oubliée). Un clic sur une entité simulée la bascule ; ce changement tient jusqu'au prochain mouvement du scénario.

![Le panneau de la démo](../images/31-demo-panneau.jpg)

*Remettre la démo à zéro* la remet comme livrée ; *Quitter la démo* revient à votre logement. Le logement Démo se supprime comme une autre entrée de l'intégration.

## 10. Options de la carte

Elles se règlent dans l'éditeur visuel de la carte (mode édition du tableau de bord → *Modifier* sur la carte), en sections.

| Option | Rôle | Défaut |
|---|---|---|
| `home` | Logement affiché (plusieurs logements) | le premier |
| `mode` | `live` (temps réel) ou `simulation` (curseurs d'heure, de date, de météo) | `live` |
| `weather_entity` | Entité météo | — |
| `rain_entity` | Détecteur de pluie ou capteur de pluviométrie (mm/h) | — |
| `wind_speed_entity`, `wind_bearing_entity` | Capteurs de vent personnels | — |
| `temperature_entity` | Thermomètre extérieur : remplace la température de l'entité météo, et dit si les bassins gèlent | — |
| `view` | Vue de départ (son identifiant, ou son nom) | — |
| `show_views`, `show_levels` | Boutons des vues, des niveaux | oui |
| `show_entities` | Entités placées | oui |
| `show_alarms` | Badge d'alarme | oui |
| `show_airing` | Alertes d'aération sur les fenêtres (Window Airing) | oui |
| `show_alarm_banner`, `room_alarm_blink` | Bandeau d'une nouvelle alarme ; le sol d'une pièce en alarme qui clignote en rouge | oui |
| `co2_alarm` | Un capteur de CO2 au-dessus de ce niveau est une alarme critique (0 : jamais). | 1500 |
| `room_panel`, `room_power_domains` | Panneau de la pièce sélectionnée ; ce que commande son bouton | oui, `light` |
| `show_people` | Objets suivis (téléphones, clés…) et animaux | oui |
| `show_frigate` | Personnes et animaux vus par Frigate, à leur place sur le plan (caméras calibrées) | oui |
| `show_radar` | Cibles des radars de présence | oui |
| `show_ble` | Objets à retrouver localisés par les scanners Bluetooth (Shelly, proxys) | oui |
| `show_festive` | Décors des fêtes : Noël, Halloween, Pâques, feux d'artifice | oui |
| `kiosk_idle`, `kiosk_orbit` | Tablette murale : retour à la vue après tant de secondes sans contact (0 : jamais) ; puis tourner autour de la maison | 0, non |
| `night_dim`, `night_from`, `night_to` | Assombrir la vue la nuit (%), du coucher au lever du soleil ou entre les deux heures | 0 |
| `tap_action` | Clic sur une pièce : `zoom`, `toggle_lights`, `none` | `zoom` |
| `movable_camera` | Caméra mobile | oui |
| `touch_gestures` | Gestes sur écran tactile : `orbit` (un doigt tourne, deux doigts déplacent et zooment), `map` (un doigt déplace, deux doigts zooment, tournent et inclinent) | `orbit` |
| `height`, `min_height` | Hauteur de la carte (`fill`, `aspect`, en px ou en `vh`) | `fill`, 320 |
| `fps_cap` | Images par seconde maximum (tablette murale) | 30 |
| `quality` | Qualité du rendu : `auto` (allégé pendant les mouvements de caméra si l'écran ne suit pas), `low` (écran peu puissant), `high` (jamais allégé) | `auto` |
| `keep_scene` | Minutes pendant lesquelles la scène reste prête une fois la carte sortie de l'écran (0 : libérée aussitôt) | 10 |
| `auto_reload` | Recharger la page toute seule quand la carte est mise à jour, dès que personne ne s'en sert (écran mural) ; sans cela, un bouton le propose | `false` |
| `year_seconds` | Durée de « Simuler une année » (5 à 60 s) | 10 |
| `toolbar_buttons` | Outils gardés dans la barre (`find`, `voice`, `energy`, `replay`, `summary`, `network`, `guest`, `preview`, `year`, `camera`, `sim`, `edit`, `setup`) | aucun |
| `hide_menu` | Masquer le menu ⋮ aux non-administrateurs | non |
| `adaptive_resolution` | Mesure la fluidité et baisse la résolution de l'image à l'arrêt quand l'écran ne suit pas (sauf avec `quality: high`) | oui |
| `max_pixel_ratio` | Plafond de résolution, en pixels par pixel d'écran (ex. `0.75` sur une tablette murale) | écran |
| `show_fps` | Fluidité, résolution et identifiant du navigateur dans un coin de la vue | non |
| `allow_edit` | `false` : ni éditeur ✎ ni configuration ⚙, même pour les administrateurs : on ne peut qu'utiliser la vue | oui |
| `hidden_tools` | Outils retirés de la barre et du menu ⋮ (`find`, `voice`, `energy`, `replay`, `summary`, `network`, `guest`, `preview`, `year`, `camera`, `sim`, `demo`, `edit`, `setup`) | aucun |
| `browsers` | Options par navigateur : un identifiant, ou un motif avec `*`, associé aux options qu'il change. Un navigateur se nomme une fois avec `?browser_id=<nom>` dans l'adresse du tableau de bord, ou dans l'éditeur de la carte (qui montre aussi les entrées appliquées) ; sans nom, l'identifiant browser_mod ou un identifiant généré est utilisé | aucun |
| `guest_mode` | Toujours en mode invité, sans moyen d'en sortir (tablette de la chambre d'amis) | non |
| `guest_allow` | Ce qu'un invité peut commander : `lights`, `covers`, `climate`, `media`, `switches`, `scenes`, `vacuum` | `lights`, `covers`, `climate`, `media`, `scenes` |
| `light_entities` | Restreindre les lumières prises en compte | toutes |
| `vacuum_entity`, `vacuum_poll`, `vacuum_rate`, `vacuum_show_floor`, `vacuum_progress_entity` | Robot aspirateur | — |

En mode **simulation**, le panneau *Simulation* (menu ⋮) règle l'heure (avec défilement), la date, la météo, les nuages, la pluie, le vent, la température, la neige et la glace sur les bassins.

![Le panneau de simulation](../images/32-simulation.jpg)

## 11. Questions fréquentes

**Une pièce reste sombre, ses lumières ne s'affichent pas.**
Vérifiez qu'elle est reliée à une zone Home Assistant ([6.5](#65-pièces--zones-home-assistant)) et que ses lumières sont rangées dans cette zone.

**Le soleil ou les saisons ne correspondent pas.**
La boussole du plan Sweet Home 3D doit être réglée (latitude et nord), et la position du logement doit être la bonne (options de l'entrée House View).

**La maison flotte ou s'enfonce dans le terrain.**
Retouchez la hauteur dans ⚙ → *Terrain*, ou relancez le calage automatique.

**Une étiquette n'apparaît pas.**
Une étiquette cachée par le toit ou un étage n'est pas affichée (sauf avec *Visible par-dessus le toit*), et une étiquette de pièce n'apparaît qu'en zoom sur sa pièce. Éditeur ouvert sur *Entités placées*, toutes les étiquettes de la couche s'affichent (estompées quand elles sont cachées).

**La carte du robot n'est pas alignée.**
Avec l'intégration Roborock officielle, indiquez la base sur la carte d'un clic, puis réglez la rotation. Avec un extracteur de carte (Roborock Custom Map, Xiaomi Cloud Map Extractor), choisissez son entité : la carte se place seule.

**Il n'y a pas de photo aérienne au sol.**
Dans ⚙ → *Terrain*, vérifiez que *Photo aérienne au sol* est cochée. Si la récupération indique « ground texture unavailable », la raison donnée entre parenthèses vient du service de l'IGN ; relancez la récupération plus tard.

**Je veux montrer la vue sans montrer ma maison.**
Utilisez le [mode démo](#9-le-mode-démo).

**La vue est saccadée sur un Raspberry Pi ou une tablette murale.**
Dans les options de la carte, passez *Qualité du rendu* (`quality`) sur `low` et baissez `fps_cap` ; réduire la résolution de l'écran aide aussi. En `auto`, l'image est déjà allégée d'elle-même pendant que la caméra bouge quand l'écran ne suit pas, et retrouve toute sa finesse à l'arrêt.

**La vue se recharge quand je reviens d'un autre tableau de bord.**
La scène reste prête dix minutes après avoir quitté l'écran, puis sa mémoire est libérée : au-delà, elle est relue et reconstruite au retour. Augmentez `keep_scene` (en minutes) pour la garder plus longtemps.

**Après une mise à jour, la carte affichée est-elle la nouvelle ?**
Oui : la carte est toujours chargée sous l'empreinte du fichier présent sur le serveur, un simple rafraîchissement du navigateur suffit (pas de cache à vider). Les pages restées ouvertes affichent un bouton bleu *Nouvelle version de la carte* dans la barre ; avec l'option `auto_reload`, une tablette murale se recharge seule quand personne ne s'en sert. Redémarrez Home Assistant quand il le demande après une mise à jour de l'intégration ; une carte seulement recompilée (développement) n'en a pas besoin.

## 12. Retours et idées

Chaque retour compte. Quand vous signalez un bug, le formulaire demande les versions de la carte et de Home Assistant, le navigateur et le type de plan ; une capture d'écran et les messages de la console du navigateur (F12) permettent de le corriger bien plus vite. Les idées et les questions vont dans les Discussions, où chacun peut les commenter et voter pour elles.

🐞 [Signaler un bug](https://github.com/Elwinmage/ha-house-view-component/issues/new?template=bug_report.yml) · 💡 [Proposer une fonctionnalité](https://github.com/Elwinmage/ha-house-view-component/discussions/new?category=ideas) · 💬 [Poser une question ou montrer votre maison](https://github.com/Elwinmage/ha-house-view-component/discussions)
