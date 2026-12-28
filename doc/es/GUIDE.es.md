# House View: guía de instalación, configuración y uso

House View muestra su casa en 3D en Home Assistant. El plano dibujado en Sweet Home 3D se coloca sobre el relieve real del terreno y lo ilumina el sol del momento. La vista muestra también el tiempo, las estaciones de la vegetación, las luces de cada habitación y el estado de sus aparatos (persianas, ventanas, robot aspirador, riego, piscina, alarmas…).

Todas las imágenes de esta guía se tomaron en la **vivienda de demostración** que viene con la integración: una casa, un terreno y unas entidades ficticios. Muestran la interfaz francesa de la tarjeta. La tarjeta existe en francés y en inglés: los textos de la tarjeta citados abajo son los de la interfaz inglesa; los de Home Assistant, en español.

![Vista general de la casa de demostración](../images/06-vue-generale.jpg)

> [!TIP]
> **¿Un fallo? ¿Una idea?** House View mejora gracias a sus comentarios.
>
> 🐞 [Informar de un fallo](https://github.com/Elwinmage/ha-house-view-component/issues/new?template=bug_report.yml) · 💡 [Proponer una función](https://github.com/Elwinmage/ha-house-view-component/discussions/new?category=ideas) · 💬 [Hacer una pregunta o mostrar su casa](https://github.com/Elwinmage/ha-house-view-component/discussions)

## Índice

1. [Lo que necesita](#1-lo-que-necesita)
2. [Instalación](#2-instalación)
3. [Añadir la tarjeta a un panel](#3-añadir-la-tarjeta-a-un-panel)
4. [Primera puesta en marcha: el plano y el terreno](#4-primera-puesta-en-marcha-el-plano-y-el-terreno)
5. [Usar la vista](#5-usar-la-vista)
6. [El editor](#6-el-editor)
7. [La configuración (⚙)](#7-la-configuración-)
8. [Varias viviendas](#8-varias-viviendas)
9. [El modo demo](#9-el-modo-demo)
10. [Opciones de la tarjeta](#10-opciones-de-la-tarjeta)
11. [Preguntas frecuentes](#11-preguntas-frecuentes)
12. [Comentarios e ideas](#12-comentarios-e-ideas)

---

## 1. Lo que necesita

- **Home Assistant 2026.3 o posterior**. La limpieza por habitaciones y el icono de la integración lo necesitan; lo demás funciona con versiones anteriores.
- **Un plano de la casa**. El más completo es un plano de **Sweet Home 3D** (`.sh3d`, guardado con la versión 5.3 o posterior); un archivo **IFC** (ArchiCAD, Revit, FreeCAD…) o un plano **SVG** también sirven, y sin ningún archivo la tarjeta dibuja uno simple ([4.2](#42-crear-un-plano-simple)). En un plano de Sweet Home 3D, lo que cuenta:
  - un **nivel por planta** (planta baja, primera planta, sótano…);
  - las **paredes**;
  - las **habitaciones**, dibujadas con la herramienta *Crear habitaciones* y **con nombre**: el nombre sirve para enlazarlas con las áreas de Home Assistant;
  - las **puertas y ventanas** del catálogo (recortan las paredes y se pueden animar);
  - la **brújula** ajustada a su latitud y al norte (el sol y las estaciones dependen de ella);
  - opcional: los muebles, las luces, los árboles y los objetos del jardín (caseta, portón, piscina…).
- **Áreas en Home Assistant** para sus habitaciones, con sus luces, sensores y persianas asignados a ellas: así sabe la vista qué mostrar y dónde.

No tiene que aportar el terreno (relieve, edificios vecinos, carreteras, catastro, foto aérea): la integración lo descarga ella misma (véase [4.4](#44-descargar-el-terreno)).

## 2. Instalación

### 2.1 Instalar la integración

**Desde el Marketplace** (recomendado): House View está en su catálogo, no hay ningún repositorio que añadir.

1. Abra el repositorio en el Marketplace con este botón: [![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Elwinmage&repository=ha-house-view-component&category=integration), o busque **House View** en *Ajustes → Marketplace*.
2. Pulse «Instalar».

En un Home Assistant anterior a 2026.11, los mismos pasos funcionan en HACS; reinicie después Home Assistant.

**A mano**: descomprima `house_view.zip` de la última versión publicada (contiene la tarjeta compilada) en `config/custom_components/house_view/` y reinicie.

> La tarjeta (el archivo JavaScript) viene con la integración y se carga sola en todos los paneles: **no hay ningún recurso de Lovelace que añadir** a mano.

### 2.2 Añadir la vivienda

1. *Ajustes → Dispositivos y servicios → Añadir integración →* **House View**.
2. Dé un **nombre** a la vivienda (por ejemplo «Casa») y compruebe su **ubicación** en el mapa: por defecto es la de Home Assistant. Mueva el marcador sobre la casa si hace falta: sirve para el sol, las estaciones y la descarga del terreno.
3. Confirme.

Cada vivienda es una entrada de la integración; para una segunda casa, véase [Varias viviendas](#8-varias-viviendas).

## 3. Añadir la tarjeta a un panel

1. Abra un panel, pase al modo edición, *Añadir tarjeta* y busque **House View**.
2. Las opciones se ajustan en el editor visual de la tarjeta (véase [Opciones de la tarjeta](#10-opciones-de-la-tarjeta)). Al principio, solo la entidad meteorológica es útil.

En YAML, lo mínimo es:

```yaml
type: custom:house-view-card
weather_entity: weather.casa
```

**Para verla en grande**, coloque la tarjeta en una vista de tipo **Secciones** y póngala a **ancho completo**: en el editor de la tarjeta, pestaña *Diseño*, active el ancho completo. Con la opción `height: fill` (por defecto), ocupa entonces todo el ancho y el alto disponibles. Una vista de tipo *Panel* (una sola tarjeta) también da la pantalla completa.

Mientras no se haya importado ningún plano, la tarjeta muestra un mensaje y un botón **⚙ Setup** (visible solo para los administradores).

![Tarjeta vacía, antes de importar el plano](../images/01-carte-vide.jpg)

## 4. Primera puesta en marcha: el plano y el terreno

Abra ⚙ **Setup** (botón de la tarjeta vacía, o **menú ⋮ → Setup**).

![El panel de configuración de una tarjeta vacía](../images/02-configuration-vide.jpg)

### 4.1 Importar el plano

En **Plan of the house**, pulse *Import a plan* y elija su archivo: Sweet Home 3D (`.sh3d`), IFC (`.ifc`) o SVG (`.svg`). El plano se lee en el navegador (solo se guarda la estructura: niveles, paredes, habitaciones, aberturas, luces, muebles, vegetación) y un **informe** enumera lo encontrado, con posibles observaciones (nivel sin habitaciones, brújula sin ajustar…).

![El plano importado y su informe](../images/04-plan-importe.jpg)

La casa aparece enseguida sobre un suelo plano. Los muebles se dibujan con sus **propios modelos 3D**, los del archivo de Sweet Home 3D (aligerados, un color por material, el color medio de una textura); la casilla *Furniture drawn with the 3D models of the plan* vuelve a formas simples. Un mueble cuyo modelo está en otro formato que OBJ sigue siendo una caja, o el objeto del catálogo que lleva su nombre.

> **Consejo**: si una habitación no tiene un área de Home Assistant con el mismo nombre, la configuración lo indica. Podrá enlazarla a mano en el editor ([6.5](#65-habitaciones--áreas-de-home-assistant)).

**Los formatos**:

- **Sweet Home 3D**: niveles, paredes, habitaciones, puertas y ventanas, luces, muebles y vegetación.
- **IFC** (exportado por ArchiCAD, Revit, FreeCAD, BlenderBIM…): las plantas se convierten en niveles y los espacios (`IfcSpace`) en habitaciones, con las paredes, las puertas y las ventanas. Acuérdese de exportar los espacios: sin ellos no hay habitaciones, y por tanto ni luces ni enlace con las áreas.
- **SVG** (plano dibujado para ha-floorplan, o con Inkscape): cada forma cerrada con nombre (su id, su etiqueta de Inkscape o un `<title>`) es una habitación; el id `area.salon` da «Salon». Las capas de Inkscape que contienen habitaciones se convierten en niveles. Corrija la **escala** (*Scale: SVG units per meter*) si el tamaño indicado no coincide. Un SVG hecho de rectángulos se abre en el plano simple, para añadir puertas y ventanas.
- **NeonPlan 3D** (beta, `.json`): el archivo de *Exportar plano* de NeonPlan, su copia de seguridad completa (plano principal) o su formato de importación simple. Se recuperan las plantas, las habitaciones con su área, los tabiques, las puertas y ventanas con sus sensores (contacto, persiana), las lámparas vinculadas a una luz, los muebles (objetos del catálogo cuando lo hay), las cámaras y demás dispositivos colocados; no las zonas exteriores ni el tejado por secciones. Importar de nuevo el plano sustituye lo que añadió una importación anterior; el resto de sus cambios se conserva. En el otro sentido, *Exportar a NeonPlan* da un archivo para cargar en NeonPlan con *Copia de seguridad → Importar…* (con entidades), y *Exportar al formato de importación de NeonPlan* el formato simple, sin entidades. El terreno, el jardín, la piscina, los vehículos y los paneles solares se quedan en la vista.

Con un plano IFC, SVG o simple, cada habitación recibe una luz de techo encendida por las luces de su área.

### 4.2 Crear un plano simple

¿No tiene plano? *Create a simple plan* (en **Plan of the house**) abre un editor de habitaciones rectangulares; la vista 3D se actualiza detrás.

![El plano simple: habitaciones, puertas y ventanas, y la vista 3D detrás](../images/35-plan-simple.jpg)

- **Habitaciones**: *＋ Room* añade una junto a la anterior, con el nombre de un área de Home Assistant aún no usada. Arrastre una habitación para moverla y sus tiradores para cambiar su tamaño: los bordes se pegan a las habitaciones vecinas, que comparten entonces su pared. Los campos de la habitación seleccionada ajustan su nombre, su **área de HA**, su ancho, su fondo y su posición.
- **Puertas y ventanas**: elija *＋ Window*, *＋ Patio door* o *＋ Door* y pulse en la pared de la habitación donde va. Arrástrela a lo largo de la pared y ajuste su ancho, su alto y su antepecho.
- **Niveles**: *＋ Level* añade una planta que copia el contorno de las habitaciones de abajo, para renombrar y volver a dividir; la altura del techo se ajusta por nivel. El contorno del nivel de abajo sigue visible en línea discontinua.
- **Tejado y orientación**: tejado automático, a dos aguas o plano; ángulo del norte (el ajuste sobre el terreno lo corrige después).

El plano se guarda solo y se vuelve a abrir con *Edit the simple plan*. Un plano simple sustituye a un plano importado, previa confirmación; las entidades colocadas, el riego, las vallas… se conservan. **Ctrl+Z** y las flechas **↶ ↷** en lo alto del panel deshacen y rehacen los cambios del plano.

### 4.3 Partir del mapa del robot

Si un robot aspirador ha cartografiado la casa y un extractor de mapa (Xiaomi Cloud Map Extractor, Roborock Custom Map…) da sus habitaciones (atributo `rooms`), el botón *Plan from the robot's map* crea un plano simple con esas habitaciones, con su tamaño y su lugar. Son rectángulos aproximados, y solo los del nivel del robot: ajústelos y añada después puertas, ventanas y otros niveles en el plano simple.

### 4.4 Descargar el terreno

El terreno no hay que medirlo ni dibujarlo: la integración lo descarga de datos públicos y gratuitos, tomados desde aviones (láser LiDAR y fotografías aéreas del IGN en Francia, levantamientos LiDAR abiertos de muchos países) o desde satélites (modelo mundial Copernicus de 30 m).

![Un jardín en pendiente reconstruido en la tarjeta: muros de contención, escaleras, terrazas, acceso, vallas y portones, piscina, estanque y aspersores, sobre el relieve real](../images/vitrine.jpg)

En **Terrain (DTM)**:

1. **Source**: *Automatic (by country)* elige los servicios del IGN en Francia y los datos abiertos mundiales en otros lugares (Mapterhorn para el relieve, OpenStreetMap para los edificios y las carreteras).
2. **Latitud / longitud**: tomadas de la ubicación de la vivienda, es decir, de la configuración de Home Assistant (*Ajustes → Sistema → General*), salvo que la haya cambiado al añadir la vivienda. Puede modificarlas aquí.
3. **Size**: tamaño del terreno alrededor de la casa (120 m por defecto).
4. Opciones (Francia): modelo de superficie (árboles y ajuste automático), edificios, carreteras y catastro, foto aérea o mapa del IGN sobre el suelo; ajuste sobre el edificio más cercano (la ubicación de Home Assistant suele ser aproximada).
5. Pulse **Fetch the terrain**. Los pasos aparecen bajo el formulario (localización, relieve, superficie, edificios y carreteras, foto).

![Descarga del terreno en curso](../images/05-terrain-recuperation.jpg)

Al final, el plano se **ajusta automáticamente** al terreno (rotación, desplazamiento, altura), se plantan los árboles detectados y aparecen el relieve, las carreteras y la foto.

También puede cargar un archivo de terreno (*Load a terrain .json*) o retocar el ajuste a mano (rotación, desplazamiento, altura) en la misma sección.

Alrededor de la casa, el terreno se detiene en la cara exterior de los muros y queda bajo los suelos, sea cual sea la altura que le dé: un sótano, o una planta medio enterrada en una pendiente, conserva sus habitaciones libres de la tierra que se apoya contra sus muros. Esto sigue las habitaciones del plano y los muros que las rodean, planta por planta; cuando el sótano solo ocupa una parte de la casa, el terreno se mantiene bajo el resto de la planta baja.

## 5. Usar la vista

![La vista general](../images/06-vue-generale.jpg)

### 5.1 Moverse

- **Arrastrar** para girar, **rueda o pellizco** para hacer zoom, **clic derecho / dos dedos** para desplazar.
- El zoom se hace **donde está el puntero, o entre los dedos**, y el suelo sigue a los dedos al desplazar. En una pantalla táctil, **un dedo mantenido** sobre la vista lleva ese punto al centro.
- En una pantalla táctil, la opción `touch_gestures: map` invierte los papeles, como en un mapa: **un dedo** desplaza, **dos dedos** acercan, giran (girando uno alrededor del otro) e inclinan (deslizándose juntos hacia arriba o hacia abajo).
- Las **vistas** de abajo (Vista general, Sin tejado, una sección por planta, Desde arriba) recolocan la cámara. Puede guardar las suyas en el editor ([6.11](#611-árboles-objetos-exteriores-y-correcciones-del-suelo)).
- Los **niveles** arriba a la izquierda (Roof, Ground floor, First floor) muestran u ocultan el tejado y cada planta; 🌡 colorea las habitaciones según su temperatura.

![Los botones de niveles y de vistas](../images/34-vues-niveaux.jpg)

| Corte de la planta baja | Vista desde arriba |
|---|---|
| ![Corte de la planta baja](../images/07-coupe-rez-de-chaussee.jpg) | ![Vista desde arriba](../images/08-vue-dessus.jpg) |

### 5.2 Las habitaciones

- Un **toque en una habitación** hace zoom sobre ella (el tejado y las plantas superiores desaparecen). Un **segundo toque** enciende o apaga sus luces. El botón **← Room** vuelve a la vista anterior.
- Con el zoom sobre una habitación, solo se muestran **las entidades de esa habitación** (las de la vista general desaparecen); el robot aspirador sigue visible si está allí.

![Zoom sobre el salón: humedad, CO₂, persiana y TV de la habitación](../images/09-zoom-sejour.jpg)

### 5.3 La columna izquierda: el panel general

Bajo los niveles, el **panel general** reúne los sensores y mandos de toda la casa (temperatura exterior, alarma, bomba, riego…). Un toque conmuta lo que se puede conmutar y abre la ficha de lo demás.

### 5.4 La barra y el menú ⋮

Arriba a la derecha:

- la **insignia de alarma**: verde cuando todo va bien, roja con el número de alarmas activas;
- un botón por **robot aspirador**;
- el menú **⋮**, que reúne las herramientas ocasionales y la administración.

![El menú ⋮](../images/10-menu.jpg)

| Entrada | Función |
|---|---|
| Preview | Forzar una estación, un tiempo o un momento del día |
| Simulate a year | Pasar las estaciones de un año en unos segundos |
| Lock the camera | Fijar la cámara en las vistas (pantalla de pared) |
| Simulation | Ajustes del modo simulación (si la tarjeta está en modo simulación) |
| Demo | Panel de la vivienda de demostración |
| Editor ✎ | Colocar entidades, riego, vallas… (administradores) |
| Setup ⚙ | Plano, terreno, copia de seguridad, protección (administradores) |

Las herramientas que usa a menudo pueden quedarse en la barra (opción *Buttons in the toolbar*), y el menú se puede ocultar a quienes no son administradores (opción *Hide the ⋮ menu*).

### 5.5 Las alarmas

Los sensores de humo, gas, monóxido de carbono, fuga de agua, problema, calor, frío y manipulación, y los paneles de alarma disparados, se detectan solos. Cuando salta una alarma, la insignia se pone roja y la **habitación afectada** muestra una campana roja con el número de alarmas. Un toque abre la lista; un toque en una alarma abre su ficha; la campana tachada la ignora.

![Una fuga de agua en el lavadero](../images/13-alarmes.jpg)

### 5.6 Tiempo, sol y estaciones

- El **sol** sigue la hora y la fecha de la vivienda; las **sombras** giran a lo largo del día.
- El **tiempo** viene de la entidad meteorológica (lluvia, nieve, tormenta, niebla, nubes, viento). Un pluviómetro o sensores de viento propios pueden corregirlo (véanse las opciones).
- La **vegetación** y el **césped** siguen las estaciones del clima de la latitud: cuatro estaciones en zona templada, invierno largo y verano corto cerca de los polos, estación de lluvias y estación seca entre los trópicos. Todo se invierte en el hemisferio sur.
- **Preview** (menú ⋮): fuerce una estación, un tiempo o un momento, combinables; vuelta al directo con *Preview… ✕* o al cabo de 3 minutos.

| Preview: invierno bajo la nieve | Simulate a year: el otoño |
|---|---|
| ![Vista previa de invierno y nieve](../images/11-apercu-hiver-neige.jpg) | ![Simular un año, en otoño](../images/12-annee-automne.jpg) |

**Simulate a year** pasa un año entero (10 s por defecto, de 5 a 60 s) a partir de la fecha mostrada; una etiqueta indica la fecha. Al final, la vista vuelve a la fecha de antes.

<p align="center"><img src="../images/anim-journee.webp" alt="Sol y sombras" width="290"> <img src="../images/anim-saisons.webp" alt="Estaciones" width="290"> <img src="../images/anim-meteo.webp" alt="Tiempo" width="290"></p>

### 5.7 Luces, persianas y ventanas

Las luces de cada habitación iluminan la habitación y sus ventanas. Las **persianas enrollables** bajan hasta su posición real, las **ventanas** se abren, los **ventanales** se deslizan, las **puertas** giran.

Un **clic en una ventana o una puerta** abre o cierra su persiana enrollable —en su defecto, el motor de apertura o la puerta de garaje— y una **pulsación larga** (medio segundo) abre la ficha de esa entidad, o la del sensor de abierto / cerrado cuando no hay nada que mover. Si no hay nada móvil vinculado, el clic pasa a la habitación que hay detrás, que hace zoom como de costumbre.

![Por la noche: persianas cerradas y luces encendidas](../images/14-soiree-volets-lumieres.jpg)

<p align="center"><img src="../images/anim-lumieres.webp" alt="Luces" width="290"> <img src="../images/anim-volets.webp" alt="Persianas" width="290"> <img src="../images/anim-fenetres.webp" alt="Ventanas" width="290"></p>

Con la integración [Window Airing](https://github.com/Elwinmage/ha-window-airing), una **ventana que hay que cerrar** parpadea en rojo bajo un pictograma rojo de ventana abierta, y una ventana abierta bajo la lluvia bajo un pictograma de lluvia; un toque en el pictograma abre el sensor de la habitación de la integración. Estas alertas quedan fuera de la insignia de alarmas.

<p align="center"><img src="../images/anim-aeration.webp" alt="Una ventana que hay que cerrar" width="290"></p>

### 5.8 El robot aspirador

Un toque en el botón del robot abre la selección de habitaciones: elíjalas en el plano y luego *Clean* (también *Start*, *Pause*, *Dock*). Durante la limpieza, un robot 3D se desplaza, la habitación en curso se colorea con su porcentaje, las habitaciones pendientes se tiñen, una habitación terminada destella y un anillo alrededor del botón da el avance global. En caso de error, la habitación y el robot parpadean en rojo. En los ajustes del robot, *View the rooms are picked from* lleva el mapa a una vista elegida —desde arriba, por ejemplo— mientras se eligen, y luego lo devuelve donde estaba.

> **Antes de limpiar por habitación**: la tarjeta envía al robot las **áreas** de Home Assistant de las habitaciones elegidas (acción `vacuum.clean_area`). Por eso deben existir tres vínculos; si no, el robot rechaza la orden, no limpia nada o limpia la habitación equivocada:
> 1. las habitaciones están **declaradas en la integración del robot** (habitaciones con nombre de su mapa, creadas en la app del fabricante y leídas por la integración);
> 2. cada una de esas habitaciones está **vinculada a un área de Home Assistant** en los ajustes de la entidad aspiradora (*Ajustes → Dispositivos y servicios*, entidad del robot, correspondencia de sus habitaciones con las áreas);
> 3. cada habitación del plano está **vinculada a esa misma área** (§ 6.5).
>
> Una habitación del plano sin área no se puede elegir; una habitación vinculada a un área que el robot no conoce es rechazada por la integración, cuyo mensaje aparece bajo los botones.

![El robot en plena limpieza](../images/15-aspirateur.jpg)

<p align="center"><img src="../images/anim-aspirateur.webp" alt="Robot aspirador" width="440"></p>

### 5.9 Riego, piscina y estanque

Cuando se abre una válvula, los **goteros** se iluminan en azul y crece una mancha húmeda; los **aspersores** muestran su chorro y su sector. El robot de la piscina recorre el fondo mientras su entidad está activa; el agua se mueve. Las lámparas de la piscina colorean el agua por la noche y la cubierta de persiana se desenrolla sobre el agua; un clic la abre o la cierra.

| Aspersores al amanecer | Piscina y estanque |
|---|---|
| ![Aspersores al amanecer](../images/16-arrosage.jpg) | ![Piscina y estanque](../images/17-piscine-etang.jpg) |

<p align="center"><img src="../images/anim-arrosage.webp" alt="Riego" width="290"> <img src="../images/anim-piscine.webp" alt="Piscina" width="290"> <img src="../images/anim-etang.webp" alt="Estanque" width="290"></p>

### 5.10 Mapas de las estancias

![Mapas de las estancias](../images/demo-cartes-pieces.jpg)

El termómetro entre los botones de los niveles muestra un **mapa de las estancias**: cada toque pasa a la medida siguiente — temperatura, humedad, CO₂ — y luego vuelve a los suelos normales. Cada estancia toma el color de su valor; la leyenda de la columna izquierda da la escala. Una estancia toma el sensor que nombra su área de Home Assistant (los sensores de temperatura y humedad de un área), si no el primer sensor de ese tipo del área. Solo se ofrecen las medidas que tiene alguna estancia; la información de una estancia las da todas.

### 5.11 Alarmas que le llevan allí

![Alarmas que le llevan allí](../images/demo-alarme-bandeau.jpg)

Cuando salta una alarma (humo, fuga, gas, intrusión, un coche con avería, una nevera abierta…), el suelo de su habitación **parpadea en rojo** y cuenta en la insignia. La **banda** en medio de la vista se reserva a las alarmas **críticas**: incendio, gas, monóxido de carbono, fuga de agua, calor o helada, nevera o congelador abierto o demasiado caliente, **CO₂** por encima de `co2_alarm` (1500 ppm por defecto, 0 para nunca), **ventana abierta bajo la lluvia** (la lluvia que muestra la vista: `weather_entity`, corregida por `rain_entity`), **alguien visto por una cámara con la casa vacía** (todos fuera, o la alarma armada en ausente) y la alarma de la casa que suena. Dice qué ha saltado, por qué y en qué habitación. **Ver la habitación** hace zoom en ella; ✓ oculta la banda (la alarma sigue contada en la insignia), ✓✓ oculta todas las alarmas nuevas. Una alarma que vuelve a saltar más tarde vuelve a mostrar su banda. Las opciones `show_alarm_banner` y `room_alarm_blink` desactivan una u otra.

### 5.12 El panel de una estancia

![El panel de una estancia](../images/demo-panneau-piece.jpg)

Con el zoom sobre una estancia ligada a un área, la columna izquierda lleva su **panel**, sobre un fondo transparente: el botón ⏻ conmuta **toda la estancia** — apaga si algo está encendido, enciende si no (las luces, o lo que nombra `room_power_domains`) — y las entidades del área esperan en **listas plegables por tipo**: luces, interruptores, persianas, clima, multimedia, seguridad, aparatos y escenas, detectores, sensores. Un toque conmuta lo que se puede conmutar, lanza una escena o un script, y abre el diálogo del resto; ⋯ siempre lo abre.

### 5.13 Objetos seguidos y mascotas

![Las personas en casa](../images/demo-personnes.jpg)

Lo que se lleva encima — un **teléfono**, unas **llaves** con una baliza, un **reloj**, un bolso — se marca con un pequeño objeto luminoso sobre un halo, en la habitación donde está, con su nombre encima (✎ → *Objetos seguidos*). No se dibuja ninguna silueta: la vista muestra lo que se encontró, no una persona supuesta. Las **mascotas** (✎ → *Mascotas*) se marcan donde una cámara las vio por última vez — en el centro de su campo de visión — con hace cuánto («Minou · 23 min»); un toque en el nombre abre esa cámara.

### 5.14 ¿Dónde está…? y comandos de voz

![¿Dónde está…? y comandos de voz](../images/demo-ou-est.jpg)

🔍 en el menú ⋮ (o en la barra con `toolbar_buttons: [find]`) abre la **búsqueda**: estancias, personas, **cosas que encontrar** (✎ → *Cosas que encontrar*: llaves con baliza, un mando, un teléfono), entidades, objetos, máquinas, coches y cámaras colocados, por su nombre en cualquier idioma. Un resultado hace zoom sobre su estancia y un **anillo amarillo** late en el sitio. Lo que puede sonar lleva una 🔔.

🎤 (`voice` en `toolbar_buttons`) abre los **comandos de voz**: el micrófono del navegador si lo tiene (si no, escriba). La vista hace sola «muestra la cocina», «¿dónde está Léa?», «haz sonar mi teléfono», en los ocho idiomas de la tarjeta; lo demás va a **Assist**, cuya respuesta se escribe en la ventana.

### 5.15 Volver atrás en el tiempo

🕘 en el menú ⋮ reproduce las **últimas 24 horas** o los **últimos 7 días**: luces, persianas, puertas y ventanas, personas, alarmas y el sol toman el estado que tenían, leído del historial de Home Assistant. La barra de abajo lleva el cursor, reproducir / pausa y la velocidad (×60, ×600, ×3600). **Eventos** lista puertas y ventanas abiertas, cerraduras, alarmas, idas y venidas — un toque va a ese momento — y **Mientras no estaba** los de la última vez que no había nadie. Nada se puede accionar en el pasado; ✕ vuelve a ahora.

### 5.16 El flujo de energía

![El flujo de energía](../images/demo-energie.jpg)

⚡ en el menú ⋮ muestra el **flujo de energía** en una esquina: el sol, la red, la batería y la casa, con trazos que corren por lo que va de uno a otro — más rápido cuanta más potencia. Los sensores de potencia vienen del **panel de Energía** de Home Assistant; ✎ → *Flujo de energía* elige otros, dice si la red o la batería cuentan al revés y si el flujo se muestra al abrir la vista.

### 5.17 Tabletas de pared (quiosco)

La sección *Tableta de pared* de las opciones: tras **kiosk_idle** segundos sin tocar, la vista sale de la estancia y vuelve a la vista de la tarjeta, puede **girar despacio alrededor de la casa** (`kiosk_orbit`) y se **oscurece de noche** (`night_dim`, de la puesta a la salida del sol, o entre `night_from` y `night_to`). Un toque lo devuelve todo.

### 5.18 Lo que ve Frigate

![Lo que ve Frigate](../images/demo-frigate-plan.jpg)

Con [Frigate](https://frigate.video) y MQTT, una **persona**, un **gato**, un **perro** (o un coche, una bicicleta…) vistos por una cámara colocada en el plano aparecen **en su lugar**, bajo un alfiler con su icono, seguidos de un **rastro** del último minuto. La integración escucha `frigate/events` y lee el tamaño de las imágenes de detección en la configuración de Frigate: nada que ajustar allí. La posición sale de la parte baja del cuadro de detección — donde los pies tocan el suelo: sin calibración se estima por la orientación y la inclinación de la cámara; con la cámara **calibrada** (✎ → *Cámaras*, ver más abajo) cae a pocas decenas de centímetros. Un gato visto por Frigate también coloca al animal de ✎ → *Animales*. `show_frigate: false` los oculta.

### 5.19 Resumen del día y «¿cuándo…?»

![Resumen del día y «¿cuándo…?»](../images/demo-resume-journee.jpg)

📄 en el menú ⋮ resume las **últimas 24 horas** a partir del historial: cuánto tiempo estuvo vacía la casa, quién salió y volvió y cuándo, las alarmas y su duración, lo que vieron los detectores de las cámaras, las puertas y ventanas abiertas y cuántas veces. *Contarlo con Assist* hace que el agente de conversación de Home Assistant lo reformule en unas frases (el de la opción `summary_agent` si se da). En los comandos de voz, «¿**cuándo** se abrió la puerta del garaje?», «¿cuándo volvió Léa?» se responden con los últimos momentos de la semana, en los ocho idiomas.

### 5.20 La red Zigbee

🖧 en el menú ⋮ abre la **red**, dos filtros que marcar: **Dispositivos sin conexión** marca en rojo, en el plano, los que no están disponibles ahora, y lista los **más inestables** de la semana (cuántas veces cayeron) — un toque lleva al dispositivo; **Malla y calidad de los enlaces** traza los enlaces entre dispositivos, verdes, naranjas o rojos según su calidad. Los enlaces vienen de ZHA; con Zigbee2MQTT solo se muestra la calidad que recibe cada dispositivo (`linkquality`). Un dispositivo se coloca donde está una de sus entidades, si no en el centro de la habitación de su área.

### 5.21 El precio de la electricidad

![El precio de la electricidad](../images/demo-prix-tempo.jpg)

El flujo de energía (⚡) muestra también el **precio actual** y si es barato, medio o caro (frente a los precios del día, o según las horas valle), los **colores Tempo** de hoy y mañana, y **cuándo poner un electrodoméstico grande** para dos horas de marcha: el mínimo de los precios por venir cuando el sensor los da (Nordpool, Octopus, EPEX Spot, Tibber…), si no el inicio de las próximas horas valle. Un día rojo, en horas punta, un aviso lo recuerda. Sin sensor de potencia, el botón ⚡ solo muestra el precio.

### 5.22 El modo invitado

👤 en el menú ⋮ (`guest` en `toolbar_buttons`) pone la tarjeta en **modo invitado** en este navegador: la vista sigue viva, pero solo se acciona lo que permite `guest_allow` — luces, persianas, calefacción, tele y escenas por defecto. **Cerraduras, alarma, garaje y portón** nunca, y desaparecen el editor, la configuración, los comandos de voz, la vuelta atrás en el tiempo, el resumen del día y la red. Salir pide la **contraseña del editor** cuando la hay (⚙) — sin contraseña, cualquiera puede salir. `guest_mode: true` (para una tableta, con `browsers`) lo impone sin salida.

### 5.23 Localizar por Bluetooth

Un objeto de «¿Dónde está…?» cuya entidad es un **teléfono** de Private BLE Device (su clave IRK), el **iBeacon** de la app Companion o un **dispositivo Bluetooth** (etiqueta, sensor) se coloca en el plano según la fuerza con que lo oyen los escáneres: los **Shelly** Gen2 y posteriores, los **proxys ESPHome**, el adaptador de Home Assistant. Cada escáner está donde está colocado su dispositivo — un Shelly tras el interruptor de una luz o el motor de una persiana ya está en su sitio. Con tres escáneres o más en la planta, el objeto tiene una posición; la **mancha** alrededor muestra hasta dónde puede estar (la señal Bluetooth es ruidosa: cuente 2 a 3 m); con uno o dos, es sobre todo la habitación. «¿Dónde está…?» lleva allí. `show_ble: false` lo desactiva.

### 5.24 Las fiestas

La vista se decora sola en su época:

<p align="center"><img src="../images/anim-fetes.webp" alt="Fiestas" width="660"></p>

- **Navidad** (del 1 de diciembre al 6 de enero): guirnaldas en los tejados, las vallas y las coníferas del jardín, encendidas al anochecer, árbol y regalos junto a la entrada, coronas en las puertas; un muñeco de nieve aparece cuando nieva o hiela.
- **Halloween** (del 15 de octubre al 1 de noviembre): calabazas en la entrada y telarañas; de noche, niebla, murciélagos y un fantasma que pasa de vez en cuando ante una ventana.
- **Pascua** (desde 7 días antes hasta el lunes): unos conejos salen de su madriguera, corren por el jardín y esconden huevos de chocolate junto a los árboles, los muros y las vallas. **Toque un huevo para encontrarlo**: el contador de arriba sigue la búsqueda, propia de cada navegador; ↻ vuelve a empezar cuando están todos.
- **Fuegos artificiales**: al anochecer en la **fiesta nacional** (según el país de Home Assistant, con los colores de la bandera), a medianoche en **Año Nuevo** y en las fechas que añada. Iluminan la casa y se reflejan en la piscina y el estanque.

| Navidad | Halloween |
|---|---|
| ![Navidad](../images/demo-fete-noel.jpg) | ![Halloween](../images/demo-fete-halloween.jpg) |
| **Pascua** | **Fuegos artificiales** |
| ![Pascua](../images/demo-fete-paques.jpg) | ![Fuegos artificiales](../images/demo-fete-feu-artifice.jpg) |

La vista previa (menú ⋮) muestra una fiesta en cualquier momento. Una alarma en el centro de la vista suspende las animaciones. `show_festive: false` lo quita todo de un panel.

## 6. El editor

Solo para administradores: **menú ⋮ → Editor**. El editor es un **menú de secciones**. Una sección se abre en su propia ventana, encima del menú; un elemento de una lista (una línea de goteo, una zona, una entidad…) se abre encima de la sección. La flecha **←** vuelve a la ventana de debajo. Todo se guarda solo; **Esc** cancela el trazado en curso. Los puntos de lo que se está editando aparecen como puntos en la vista: **arrastre uno para moverlo**. **Ctrl+Z** deshace el último cambio, sea cual sea la sección, y **Ctrl+Y** lo rehace (durante un trazado, Ctrl+Z quita primero el último punto); en una tableta, las flechas **↶ ↷** en lo alto de cada ventana hacen lo mismo.

![El menú del editor](../images/18-editeur.jpg)

### 6.1 Entidades colocadas

Para colocar una entidad en la vista (temperatura, luz, interruptor, persiana…):

1. *Add an entity*: la lista propone primero las entidades de la habitación actual, agrupadas por dispositivo (toda la casa con un toque, con búsqueda).
2. Toque el lugar deseado en la vista. La etiqueta se **desplaza luego arrastrándola** (con el editor abierto).
3. Ajústela: **Mount** (en el suelo, en una pared, libre en altura, en el tejado, en pantalla), **Display** (pastilla con el valor, o solo el icono), etiqueta, icono, color, acción al tocar (ficha, conmutar, nada). Con el tejado visible, un toque o un arrastre sobre el tejado pega la entidad a él — también una cámara — y recupera su fijación en cuanto se arrastra fuera del tejado.

Las entidades se ordenan en **capas**:

- **Vista general**: se muestran en la vista general (o solo en la vista de su planta). La casilla *Shown over the roof* permite leer de lejos, por ejemplo, la temperatura de una habitación.
- **Habitación**: se muestran solo con el zoom sobre su habitación, salvo si se marca la casilla *Shown in the general view too*, y entonces siguen también en la vista general (con *Shown over the roof* si el tejado las tapa).

![Las entidades de la vista general](../images/19-entites-vue-generale.jpg)

Para editar **las entidades de una habitación**, toque la habitación en la vista con el editor abierto: se hace zoom sobre ella y una **franja roja** indica que se edita esa habitación. Las entidades añadidas entonces solo pertenecen a esa habitación; colóquelas en el suelo, en una pared o en el aire.

![Edición de las entidades del salón, franja roja](../images/20-entites-piece.jpg)

> Una entidad de la vista general ya colocada en una habitación pasa a esa habitación con *Visible → Its room only*.

Una **luz** colocada se convierte en una verdadera fuente de luz en ese punto (foco, colgante, lámpara, tira o invisible; altura y alcance ajustables; en una pared: un aplique).

Una entidad también puede colocarse **en pantalla** en lugar de en el plano (fijación *On the screen (HUD)*): su etiqueta ocupa entonces un lugar de la vista — arriba a la izquierda, abajo en el centro… — y permanece allí haga lo que haga la cámara, como una pastilla del panel general pero colocada libremente. Arrástrela con el editor abierto, o escriba su *Position (%)* (0 = a la izquierda o arriba, 100 = a la derecha o abajo); siempre queda entera dentro de la vista. Sigue las capas como las demás: una entidad de una habitación solo se muestra con el zoom sobre esa habitación (o también en la vista general, si se marca la casilla), una entidad de la vista general solo en la vista general. Para añadir varias, ponga *New entities* en *On the screen (HUD)*: van directamente a la pantalla, una debajo de otra, sin tocar el plano — también un distintivo de enlace. Una luz colocada en pantalla deja de ser una fuente de luz del plano, y una cámara no puede colocarse allí.

La fijación puede ser también **en el tejado**: la etiqueta queda pegada a la pendiente, la sigue y se oculta con el tejado en una vista en corte. Un **distintivo de enlace** (*Add a link*) no lleva ninguna entidad: se coloca y se dibuja como los demás, y al pulsarlo abre un panel o una dirección a pantalla completa, o cualquier tarjeta Lovelace (como un enlace de las zonas pulsables); su texto y su icono son opcionales (sin texto, solo el icono, por ejemplo `mdi:lightning-bolt` en la página *Energy* para llegar a ella desde la vista). Una entidad colocada puede hacer lo mismo con pulsación = *Open the link*: el distintivo muestra entonces su valor y la pulsación lleva al panel.

### 6.2 Panel general

Los sensores y mandos de la columna izquierda, en el orden que desee, con su etiqueta, su icono y la acción al tocar (automática, conmutar, ficha, nada).

![El panel general: la bomba de la piscina](../images/21-panneau-general.jpg)

### 6.3 Alarmas

Detección automática activada o no, campanas en las habitaciones, entidades añadidas a mano, entidades ignoradas. Cada alarma de la lista lleva una baliza: encendida, pasa a la banda (crítica); apagada, se queda en la insignia. Un toque cambia esa elección, alarma por alarma.

![Ajustes de las alarmas](../images/22-alarmes-editeur.jpg)

### 6.4 Zonas clicables

Un **reproductor multimedia** colocado sobre un mueble del plano (tóquelo) o sobre un rectángulo pegado a una pared o al suelo; un **acuario** de la integración [reeftank](https://github.com/Elwinmage/ha-reeftank-component) sobre un rectángulo del tamaño del tanque. Un toque abre el reproductor, o la vista del acuario de la tarjeta [ha-reef-card](https://github.com/Elwinmage/ha-reef-card); el rectángulo de un acuario muestra esa vista en directo, peces incluidos, sin deformarla nunca. Durante la colocación, la superficie apuntada se ilumina; una zona se desplaza arrastrándola. Un **enlace** (*Add a link*) abre una de estas tres cosas. Un **panel** de Home Assistant, elegido en la lista de paneles y luego entre sus vistas: la vista se abre sobre toda la ventana, sin el menú de Home Assistant, bajo una barra con una flecha de retorno y las pestañas del panel. Sus tarjetas funcionan como en el panel, una tarjeta que lleva a otra vista de un panel permanece en esa ventana, y el botón atrás del navegador o del teléfono la cierra igual que la flecha. Un panel que Home Assistant genera por sí mismo (*Overview*, una estrategia integrada) y las demás páginas (*Energy*, *Settings*, una ruta escrita a mano) las abre Home Assistant, con su menú. Una **dirección** (`https://…`, `http://…`, o una ruta del servidor como `/local/plan.html`) se abre del mismo modo, a pantalla completa en un marco bajo la flecha de retorno, con un botón que la abre en una pestaña para las páginas que se niegan a mostrarse en un marco; una dirección `http` no puede mostrarse dentro de un Home Assistant abierto en `https` (el navegador la bloquea), y entonces se ofrece la pestaña. O cualquier **tarjeta Lovelace** (su configuración en JSON, p. ej. `{"type": "picture-entity", "entity": "camera.garden"}`), en una ventana sobre la vista. Sobre un rectángulo el enlace se muestra como una baldosa con su icono y su nombre (icono y baldosa opcionales). Los enlaces configurados con una versión anterior siguen funcionando: la ruta de un panel lo abre de este modo, una dirección completa se abre como dirección.

![Zonas clicables](../images/29-zones.jpg)

### 6.5 Habitaciones ↔ áreas de Home Assistant

Cada habitación del plano se enlaza con el área de Home Assistant **del mismo nombre** (sin tener en cuenta acentos ni mayúsculas). Esta sección permite elegir otra área, o ninguna, habitación por habitación.

![Habitaciones y áreas de Home Assistant](../images/23-pieces-zones-ha.jpg)

### 6.6 Puertas y ventanas

Las aberturas del plano, por nivel y por habitación; **Pick on the view** permite tocar directamente una ventana (se ilumina al pasar por encima). Cada una puede enlazarse con:

- un **sensor abierto / cerrado** (`binary_sensor`);
- un **abridor motorizado** (`cover` de la ventana);
- una **persiana enrollable** (`cover`), para ventanas y ventanales.

Una habitación que **solo tiene una ventana** se enlaza sola con el sensor de ventana, el abridor y la persiana de su área (cuando hay uno de cada); una habitación que solo tiene una puerta, con su sensor de puerta. Un enlace elegido a mano prevalece; un enlace automático se puede quitar.

![El ventanal del salón y sus enlaces](../images/24-portes-fenetres.jpg)

<p align="center"><img src="../images/anim-porte.webp" alt="Puertas" width="300"> <img src="../images/anim-garage.webp" alt="Puertas de garaje" width="660"></p>

### 6.7 Piscinas y estanques

*＋ Pool* o *＋ Pond*, y luego dibuje el contorno visto desde arriba: **Rectangle** (dos esquinas opuestas) o **Free shape** (punto a punto, y luego *Finish*). Ajuste el nombre, el color del agua, la profundidad (0,2 a 6 m) y, si tiene uno, el **robot limpiador** (`binary_sensor`, `switch`, `input_boolean`, `vacuum`, `light`, `fan` o `sensor` — y cualquier otra entidad escribiendo su id en el selector; un valor mayor que cero cuenta como activo). El terreno se excava: paredes verticales, fondo plano y borde para una piscina; fondo en pendiente y orilla de guijarros para un estanque.

**Lámparas en el agua**: *＋ Lamp* añade un foco encastrado en la pared del lado elegido (posición a lo largo del lado y profundidad ajustables), ligado a una luz o a un enchufe. Una luz de color da la suya, si no se usa el color elegido en el editor; las lámparas encendidas tiñen el agua y el vaso, más aún de noche.

**Cubierta de persiana**: *＋ Roller cover* añade una lona de lamas que se desenrolla sobre el agua desde el lado elegido, con su enrollador sobre el borde o sumergido. Una entidad `cover` da su posición (0 a 100 %), una entidad `switch`, `input_boolean` o `binary_sensor` solo dice abierto o cerrado (activo = cerrado, *Swap* invierte la lectura). Un clic en la lona en la vista abre o cierra la cubierta. Un clic en una lámpara la enciende o la apaga igual. En el editor estos clics no mandan nada: abren la piscina en cuestión y enmarcan en el panel la lámpara o la cubierta apuntada. Con la cubierta enrollada, el enrollador responde al clic.

Para ambos, el botón 🎯 junto a la lista de lados los enciende en el suelo: el lado en uso está en amarillo, y el siguiente clic en la vista toma el más cercano. *Probar* (💡 para una lámpara, ▶ para la cubierta) muestra el resultado sin tocar las entidades: la lámpara se enciende sola, sea la hora que sea, y la cubierta se cierra y se vuelve a abrir, a su velocidad real. Un segundo clic en el botón termina la vista previa, que también termina al cerrar la ventana de la piscina.

**Cubierta colocada**: *＋ Laid sheet* añade una cubierta sin enrollador — una **cubierta de burbujas** o una **cubierta de invierno**, del color que se quiera — que se coloca sobre toda la piscina o se retira, con un fundido. Cualquier entidad abierto / cerrado la coloca (activo = colocada, *Swap* invierte la lectura). Vinculada a la integración [Pool Cover Detection](https://github.com/Elwinmage/ha-pool-cover-component), que dice por cámara qué cubierta está sobre el agua, la vista dibuja la correcta en una piscina cerrada de dos maneras: dé su sensor *Cover type* (o su binary sensor *Cover deployed*) a la persiana y a la cubierta; la persiana solo se cierra cuando la cámara ve la persiana, la cubierta solo cuando ve su tipo.

**Detección de la cubierta**: si la integración [Pool Cover Detection](https://github.com/Elwinmage/ha-pool-cover-component) está instalada, la ventana de una piscina o de un spa propone sus dispositivos (uno por cámara que vigila un vaso). Basta con elegir el del vaso: su estado (cubierto o no) y su tipo (persiana, cubierta de burbujas, cubierta de invierno) controlan la persiana enrollable y la cubierta colocada que no tienen entidad propia. Una persiana (o una cubierta sin tipo) cierra la persiana; una cubierta de burbujas o de invierno coloca la cubierta, dibujada con el aspecto y el color de ese tipo; sin persiana dibujada, una persiana vista por la cámara se coloca plana, con sus lamas. Una cubierta con entidad propia (una persiana motorizada y su posición, por ejemplo) la conserva. Lo que ve la cámara se recuerda bajo la lista.

![Una piscina dibujada](../images/25-piscines-editeur.jpg)

> La piscina dibujada en Sweet Home 3D, si la hay, se conserva tal cual.

**Aireadores**: *＋ Aerator*, luego toque el agua del vaso: allí se posa un difusor de aire en el fondo (📍 para colocarlo en otro sitio con un toque; mientras el vaso está abierto en el editor, su punto también se arrastra en la vista como una esquina del contorno, sin salir del agua). Vincúlelo al enchufe de su bomba de aire — o a lo que indica que funciona: un contacto, la potencia del enchufe — y ajuste la anchura del burbujeo. Burbujea mientras su entidad está activa; un toque en sus burbujas en la vista lo enciende o lo apaga (una entidad que no se puede conmutar abre su ventana de información). ▶ lo muestra en marcha sin tocar la entidad.

**Islas** (estanque): *＋ Island (Rectangle)* o *＋ Island (Free shape)*, y dibújela en el agua como el contorno. El suelo se conserva allí, un poco por encima del agua, con una orilla de guijarros: se puede plantar un árbol (sección **Árboles**) y colocar entidades.

**Peces** (estanque): los peces vienen del catálogo de la casa (la carpa koi para empezar). Añada un **grupo** por variedad, con su número y su tamaño: para 3 carpas rojas, 1 roja y blanca y 2 amarillas, haga tres grupos (Benigoi × 3, Kohaku × 1, Yamabuki ogon × 2). *Colours of my own* permite elegir el color del cuerpo, el de las manchas, el motivo (liso, manchas grandes, medianas o pequeñas) y escamas brillantes. Cada pez tiene su propio dibujo, siempre el mismo; nada por el agua evitando las orillas y las islas, toma el color del agua al bajar y sigue las estaciones: vivaz todo el verano, se vuelve más lento en otoño y pasa el invierno en el fondo, casi inmóvil; una ola de frío también lo frena el resto del año.

**Plantas acuáticas**: el **nenúfar** y el **loto** se plantan desde la sección **Árboles**, con un toque en el agua de un estanque. Desaparecen en invierno, salen del agua y crecen en primavera, florecen en verano y se reducen en otoño. Mientras se edita la vista se muestran como en verano, crecidos y en flor, sea cual sea la estación (translúcidos cuando la estación no muestra nada de ellos): así su lugar, su extensión y el color de sus flores se eligen también en invierno.

**Hielo**: cuando ha hecho menos de −2 °C durante dos días, el agua de los estanques y de las piscinas se hiela (nunca la de un spa): la cubre una capa de hielo agrietada, debajo ya nada se mueve, y un aireador en marcha mantiene un agujero de agua libre. Se deshiela cuando el tiempo se suaviza. Las temperaturas de los últimos siete días vienen del historial de Home Assistant: las del termómetro exterior de la tarjeta (`temperature_entity`), o si no las de la entidad meteorológica.

![Un estanque con su isla, su cerezo y sus carpas koi](../images/36-etang-ile-carpes.jpg)

### 6.8 Robot aspirador

Para cada robot (lista *Robot*):

- **Place the dock** y toque el suelo; ajuste su **dirección** (o *Aim with a tap*);
- **Robot position**: Roborock (acción oficial), atributos de una entidad (extractores de mapa), o ninguna (trayecto estimado);
- **Calibración**: rotación, espejo, escala; *Calibrate with a tap* cuando el robot ha salido de su base;
- **Mapa del robot** colocado sobre el plano para alinearlo: con un extractor de mapa (puntos de calibración) se coloca solo; con la integración oficial de Roborock, indique la base con un toque (*The dock is here on the map*);
- colores del robot y de la habitación en curso, *Show this robot on the view*, *Test the animation*.

![Ajustes del robot aspirador](../images/30-aspirateur-reglages.jpg)

### 6.9 Riego

- **Drip lines** (goteo): una línea por válvula (`switch`, `valve`, `input_boolean`), trazada punto a punto, con el color del tubo, el caudal y la separación de los goteros.
- **Sprinklers** (aspersores): un circuito por válvula, con uno o varios aspersores del catálogo (Hunter PSU, SRM, PGJ, PGP, MP Rotator o genérico), su alcance, su dirección y su ángulo (*Aim* con un toque). Los modelos vienen del catálogo de la casa (sección `sprinklers`): uno nuevo se añade allí, sin una carta nueva.
- Una misma válvula puede mandar **varias líneas o circuitos**: elija la misma entidad para cada uno; se encienden juntos.
- **Test the animation**: 30 s de riego acelerado sin abrir ninguna válvula.

![El editor de riego](../images/26-arrosage-editeur.jpg)

### 6.10 Vallas

*Fence from the cadastre* (las parcelas de la casa vienen preseleccionadas; **solo en Francia**, ya que el catastro viene de los servicios del IGN: en otros lugares, trace la valla a mano) o *Draw a fence* punto a punto. Cada lado tiene su tipo (malla, madera, muro, seto, o abierto donde no hay valla; un portón se añade en *Gates* y abre la valla por sí solo) y su altura; *Edit the sides* cambia un lado, lo corta en dos o quita un punto. Los tipos vienen del catálogo de la casa: la paleta muestra una vista previa de cada uno junto al color que marca sus lados en la vista durante la edición. Un muro o un muro de ladrillo puede llevar una **albardilla** (piedra, ladrillos a sardinel, tejas, chapa plegada…), en su propio color: se elige en la paleta, debajo de la altura, y se coloca lado a lado.

![Vallas](../images/27-clotures.jpg)

<p align="center"><img src="../images/anim-portails.webp" alt="Portones" width="440"></p>

### 6.11 Árboles, objetos exteriores y correcciones del suelo

- **Árboles**: borrar los detectados por error, plantar otros (especie del catálogo y altura), deshacer, restablecer todos. Las especies se encuentran escribiendo en el campo de búsqueda sobre su lista: unas letras del nombre, sin importar mayúsculas ni acentos, del nombre latino o del nombre en otro idioma; Intro toma la primera encontrada. Una especie con flores puede recibir un color de flores propio. Las plantas acuáticas (nenúfar, loto) se colocan con un toque en el agua de un estanque, con su extensión en lugar de la altura.
- **Objetos exteriores** (caseta, portón…): ocultar, altura, desplazamiento, rotación.
- **Niveles del plano**: un anexo dibujado con sus propias paredes (cobertizo, cuarto técnico) se recoloca en el terreno —altura, posición este-oeste y norte-sur—, sin que el resto del plano se mueva. El suelo bajo el anexo y la altura de su piso se indican para ponerlos de acuerdo. Lo que se ha colocado en la vista (entidades, zonas, trazados) no lo sigue.
- **Terrazas** (*Terraces*): dibuje un rectángulo o una forma libre y elija su revestimiento con vista previa (madera, baldosas, piedra, hormigón, color liso), un color propio, su altitud y su grosor. El suelo se nivela debajo, una piscina en su interior queda recortada y sus puntos siguen siendo modificables (mover, añadir, quitar).
- **Escaleras exteriores** (*Drives and paths* → *As a flight of steps*): un camino trazado entre un punto bajo y uno alto se convierte en una escalera con el revestimiento del camino; el terreno se abre debajo y un muro de contención atravesado se corta.
- **Tejados**: un tejado demasiado complicado para el plano se lee en el modelo de superficie del terreno. Indique su contorno (trazado punto a punto, tomado de los muros del plano con su alero, o del edificio del mapa) y los faldones se encuentran dentro, cortados a lo largo de sus cumbreras, limatesas y limahoyas; mueva, añada o quite puntos del contorno para cubrir solo una parte de la casa: el tejado del plano se mantiene en el resto. Varios tejados a alturas distintas dentro de un mismo contorno —una planta sobre un ala, un cobertizo adosado— se leen por separado, uno por nivel: cada uno pasa a ser una entrada de la lista, con su color y su corrección de altura, y el más bajo se prolonga bajo el alero del más alto. Lo que no es un tejado de la casa no se lee: la copa de un árbol que está por encima, un carport que el plano ignora. Un plano que no trae tejado recibe uno: una losa por cada habitación de su último nivel, cada una a la altura de sus propios muros, y ninguna sobre una habitación rodeada de pretiles: una terraza se queda al aire libre. Donde no se puede leer nada — un cobertizo bajo los árboles, un anexo demasiado pequeño para el levantamiento, un terreno sin modelo de superficie — el tejado se dibuja: elija su **forma** (plano, a un agua, a dos o a cuatro aguas), su pendiente y su orientación, y se asienta por sí solo sobre los muros del plano. Un anexo dibujado como un nivel aparte (cobertizo, cuarto técnico) recibe el suyo con un clic: *Tejado sobre «nombre del nivel»*.
- **Correcciones del suelo**: cada corrección colocada aparece contorneada y con su nombre en la vista, y una pulsación la selecciona en la lista. Muro de contención — con un paramento elegido con vista previa (enlucido, piedra, ladrillo…), un color, y una coronación y un pie que pueden ser distintos en sus dos extremos —, plataforma sin revestir, pinceles (subir, excavar, alisar) cuyo efecto se muestra antes de pulsar, corte del terreno. Una herramienta que traza un tipo solo muestra ese tipo (*Shown on the view* hace volver los demás). Se aplican en el orden en que se trazaron; un muro no actúa detrás de otro muro, y una plataforma trazada a lo largo de un muro se queda en su lado. Un muro lleva la albardilla que elija (losas de piedra, ladrillos a sardinel, tejas, chapa plegada…) en su color, y *＋ Add a point* / *− Remove a point*, en la parte superior de una sección, retocan una línea o un contorno libre.
- **Vistas**: la lista de las vistas generales y después la de las habitaciones. 📷 junto a un nombre convierte la cámara actual en su vista predeterminada y ↺ restablece la original; una vista general se añade con un nombre nuevo y se borra. Para una habitación, haga zoom en ella primero: entonces aparece su 📷. ✎ renombra una vista general; sin nombre propio, las vistas del plano siguen el idioma de la interfaz, y una sección lleva el nombre que su planta tiene en el plano.

![Árboles](../images/28-arbres.jpg)

### 6.12 El catálogo de árboles y objetos

Las especies de árboles (con su aspecto en cada estación), los objetos del jardín o los muebles dibujados en lugar de simples cajas, y los peces de los estanques vienen del [catálogo de la casa](https://github.com/Elwinmage/house-catalog). Lo mismo ocurre con los revestimientos de los caminos y de las terrazas, los paramentos de los muros y los tipos de vallas, cada uno con su vista previa allí donde se elige. La integración lo actualiza sola desde GitHub (dispositivo *House view catalog*: una entidad de actualización por sección, un interruptor de actualización automática y un botón para actualizar ya) y funciona sin conexión con la copia que incluye.

Para crear **su propio árbol u objeto**, use el [editor de catálogo](https://github.com/Elwinmage/catalog-editor): una tarjeta de Home Assistant donde se ajustan la forma, los colores y las estaciones viendo el resultado. Lo que guarde lo usa la vista enseguida, y luego puede proponerlo al catálogo común (una solicitud de incorporación en GitHub) para que todos lo aprovechen.

### 6.13 Paneles solares

![Dos campos de paneles en el mismo faldón del tejado de la casa de demostración](../images/demo-solaire-vue.jpg)

Un **campo de paneles** es una cuadrícula de módulos pegada a un faldón: toma su pendiente y se oculta con el tejado en una vista en corte.

1. *Añadir un campo de paneles*, luego **Colocar en un tejado**: toque el tejado en el lugar del centro del campo (el tejado debe estar visible). Toque de nuevo para moverlo.
2. Ajuste la cuadrícula: **módulo** (los formatos del catálogo de la casa: los genéricos, un modelo con nombre en cuanto el catálogo lo contenga, cada uno con su potencia nominal), **filas**, **columnas**, **separación**, **giro sobre el tejado** y **tumbado** para módulos de lado. La pendiente del tejado y la dirección a la que miran los paneles aparecen junto al nombre del campo.
3. **Paneles**: toque un sitio de la cuadrícula para vincularlo al **sensor de potencia** de su microinversor, escribir su **número de serie** o indicar que no hay **ningún panel en ese sitio** (una chimenea, una ventana de tejado).
4. **Producción del campo**: la potencia de todo el campo, para paneles sin sensor propio —un inversor para la cadena, cualquier instalación que no sea Enphase—. Cada panel muestra entonces la misma parte de la potencia nominal, y ninguno se declara averiado (un solo sensor no dice nada de un panel).

Un campo ya colocado en un tejado se **mueve arrastrando uno de sus paneles**: ese panel queda bajo el puntero y el campo toma la pendiente del tejado donde se suelta. Un faldón puede llevar tantos campos como quiera.

**Importar desde Enphase** lee la disposición dibujada en Enlighten y rellena la cuadrícula con sus filas, sus columnas y el número de serie de cada panel, y luego vincula los paneles cuyo número de serie se encuentra en un solo sensor (*Vincular por número de serie* lo repite en cualquier momento). Un sistema con varios campos da **un campo por conjunto**: el que se está editando toma el mayor, los demás se añaden a la lista, cada uno esperando ser colocado en su tejado. La pasarela (Envoy / IQ Gateway) no guarda ninguna disposición, de ahí el paso por la cuenta Enlighten, que se indica en las opciones de la integración (*Ajustes → Dispositivos y servicios → House View → Configurar → Disposición de los paneles Enphase*); nunca se lee nada sin pedirlo. El lugar del campo en la casa sigue siendo el que usted colocó en el tejado: Enlighten solo conoce un dibujo. Si Enlighten rechaza la cuenta o se cae, el mensaje bajo el campo muestra su respuesta tal cual, seleccionable: un error 502 viene de su pasarela y suele resolverse solo al cabo de unos minutos. Cada conjunto pasa a ser un campo aparte: el mensaje de la importación los nombra uno a uno, con su rejilla y su número de paneles, y la lista de campos vuelve al frente cuando una importación ha creado varios. Un campo todavía sin colocar recuerda la inclinación y el azimut de su dibujo, lo que dice en qué faldón va, y los huecos que el dibujo deja vacíos quedan vacíos: el campo tiene la forma del conjunto, no la de su rectángulo.

![El ajuste de un campo: módulo, rejilla, producción y colocación en el tejado](../images/demo-solaire-editeur.jpg)

![Tras una importación Enphase: cada conjunto pasa a ser un campo, nombrado en la lista](../images/demo-solaire-import.jpg)

**Escribir en cada panel** elige lo que se inscribe en él en la vista: nada, la producción instantánea (W) o la producción del día (Wh). Solo se anotan los paneles que tienen el sensor correspondiente, y las cifras desaparecen en cuanto la vista se aleja lo bastante para que se solapen. En la vista, una **pulsación larga sobre un campo** hace girar las tres hasta que se vuelva a abrir la página; el editor conserva la elección de partida. Home Assistant entrega desactivada la energía del día de cada microinversor: el botón **Activar la energía del día de los paneles** la activa para los números de serie del campo, y luego basta con relanzar la búsqueda por número de serie. Ojo: se sabe que las cifras del día de un Envoy se ponen a cero tarde o se desvían.

![El mismo campo tras una pulsación larga: la producción del día, panel por panel](../images/demo-solaire-jour.jpg)

Una pulsación sobre un panel abre la ficha de su sensor, en su defecto la de la producción del campo; si no hay nada vinculado, una pequeña ventana da lo que la vista sabe del campo (número de paneles, potencia pico) y dice qué falta. *Buscar las entidades por número de serie* busca primero el número del microinversor (es el que Home Assistant pone en sus entidades por panel), luego el del módulo; cuando varias entidades llevan el mismo número — potencia, último informe, energía del día — se queda con la que lee una potencia en vatios.

En la vista, cada panel toma el color de lo que da su microinversor —oscuro en reposo, hasta el oro del pleno sol—, recoge un reflejo del sol cuando el ojo está en el rayo reflejado y **parpadea en rojo** cuando produce mucho menos que los demás paneles de su campo (una sombra, un microinversor averiado). Una pulsación sobre un panel abre su sensor.

### 6.14 Cámaras

Una **cámara** se coloca en el plano como una etiqueta —un ojo donde está atornillada, en una pared por omisión— y dice lo que ve.

1. *Añadir una cámara*, luego **Colocar en el plano**: toque la pared de la que cuelga. Después, arrastre el ojo para moverlo.
2. **Cámara**: la entidad `camera.*` de Home Assistant. Lo que dice lo que ve se rellena entonces solo cuando los nombres siguen al de la cámara (Frigate: `binary_sensor.<cámara>_person_occupancy`, `sensor.<cámara>_person`); *Buscar las entidades* vuelve a mirar, y ambas se pueden indicar a mano.
3. **Persona vista** y **Coche visto**: un número o un simple sí. **Se mantiene visible durante** es la X de «vista hace menos de X minutos».
4. **Luz del lugar**: la lámpara (o el enchufe) que ilumina lo que la cámara vigila. **Encenderla sola de noche** hace que la vista la encienda al abrir la ventana cuando el sol se ha puesto.

Mientras se vea algo, el ojo se pone en rojo y aparecen distintivos a su lado —una persona, un coche, con el número entre paréntesis si hay más de uno—. Un distintivo permanece todo el tiempo indicado después de que el último se haya ido, y luego desaparece solo, sin esperar a que ocurra nada más.

Una pulsación sobre la cámara abre su flujo encima de la vista, con un botón para pasar a pantalla completa. Si la tarjeta **Advanced Camera Card** (la antigua tarjeta Frigate) está instalada, la ventana la usa; si no, Home Assistant dibuja él mismo la imagen en directo.

Cuando hay una luz vinculada, la ventana lleva una bombilla, encendida en amarillo mientras la luz está encendida: una pulsación la enciende o la apaga a mano. De noche, si *Encenderla sola de noche* está marcado, la vista la enciende al abrir la ventana y la vuelve a apagar al cerrarla: solo apaga lo que ella misma encendió, nunca lo que usted encendió. La hora que cuenta es la que muestra la vista, incluida la de una tarde previsualizada.

**Reolink y Frigate.** Los detectores de una cámara también se rellenan a partir de **su dispositivo**: una Reolink da los suyos (persona, vehículo, animal, paquete…) se llamen como se llamen sus entidades, incluso renombradas, y los sufijos de sus flujos (`_fluent`, `_clear`, `_lens_0`…) se ignoran. Cuando **Frigate** también vigila cámaras, **Detección por** propone usar sus detecciones (a menudo mejores para personas, coches y animales): la cámara de Frigate del mismo nombre se elige sola, otra se elige en la lista, y *la propia cámara* vuelve a los detectores del dispositivo. **Alarma crítica si se ve a alguien con la casa vacía** (marcada por defecto) convierte a una persona vista en alarma crítica cuando todas las personas de Home Assistant están fuera, o cuando la alarma está armada en ausente.

### 6.15 Electrodomésticos

![La impresora 3D colocada en un estante del garaje, con su tiempo restante](../images/demo-imprimante-vue.jpg)

Los **electrodomésticos** son las máquinas que trabajan solas: una **impresora 3D**, una **lavadora**, un **lavavajillas**. Cada una es un pequeño modelo en el suelo —apagado en reposo, encendido en marcha, animado mientras trabaja— con el tiempo restante escrito encima.

1. *Añadir una impresora 3D* (o una lavadora, o un lavavajillas), luego **Colocar en el suelo**: toque el suelo donde está la máquina. **Giro** elige hacia dónde mira, y **Elevación** la levanta sobre ese suelo —una impresora sobre un mueble, una lavadora sobre un zócalo—.
2. Vincule lo que dice: **Estado**, **Avance**, **Tiempo restante** y **Anomalía**. Para una impresora, *Buscar las entidades* las rellena a partir de cualquiera de ellas —Moonraker, OctoPrint, Bambu Lab y PrusaLink nombran las suyas según la impresora, así que basta una—. **El tiempo restante está en** fuerza segundos o minutos cuando el sensor da un número desnudo.
3. **Cámaras que la miran**: una o varias entidades de cámara, mostradas en la ventana que abre una pulsación sobre la máquina, junto con su estado, su avance y su tiempo restante.

Mientras trabaja, el modelo se anima: el cabezal recorre su pórtico y el pórtico sube con la impresión, el tambor de la lavadora gira detrás de su ojo de buey. En caso de anomalía, la máquina parpadea en rojo y un pictograma de advertencia se alza encima.

Para una impresora, **Imagen de la pieza** es la miniatura que hizo el laminador (la cámara de miniatura de Moonraker, la imagen de portada de Bambu Lab). Su contorno se lee y se levanta en 3D sobre la bandeja, y crece con la impresión. Una vez terminada, la pieza brilla en verde; desaparece sola al cabo de **La pieza terminada permanece**, cuando empieza la siguiente impresión, o cuando usted la pulsa —entonces se eleva, da una vuelta y desaparece—.

![La ventana que abre una pulsación sobre la impresora: estado, avance y tiempo restante](../images/demo-imprimante-fenetre.jpg)

![La lavadora en marcha en el lavadero](../images/demo-lave-linge.jpg)

![El lavavajillas en marcha en la cocina](../images/demo-lave-vaisselle.jpg)

### 6.16 Vehículos

![El coche fuera durante el día: su contorno en el garaje, su distancia y su pastilla en el borde de la vista](../images/demo-voiture-sortie.jpg)

Los **vehículos** son los coches de la casa, dibujados donde duermen: en el garaje, en la entrada. Cada uno es un pequeño modelo hecho a partir de una **silueta** del catálogo (urbano, compacto, berlina, familiar, SUV, cupé, descapotable), con su color.

1. *Añadir un vehículo*, luego elija **una** de sus entidades (su rastreador, su nivel de combustible…): las demás se buscan en el mismo dispositivo — presencia, anomalía, combustible o batería, luces, cierre, techo, imagen —, junto con su nombre y su silueta. Las entidades de **BavarianData** (BMW) se reconocen por su nombre; las de cualquier otra integración, por su tipo. *Buscar sus entidades* lo repite en cualquier momento, sin tocar lo que ya está rellenado.
2. **Aparcar**: toque el lugar del coche cuando está en casa. **Giro** lo orienta, **Altura** lo sube o lo baja (una losa, una rampa que el terreno no conoce). En una habitación se apoya en el suelo y se oculta con su nivel; fuera sigue el terreno. Mientras la sección está abierta, arrastre el coche en la vista para moverlo; su silueta se elige por su miniatura.
3. **Color**: el que anuncia el coche (la pintura que da BavarianData), si no el de su silueta — o el suyo. **Alerta por debajo de** fija el nivel bajo el cual el depósito está bajo (15 % u 8 L por defecto, según la unidad del sensor), y **Pictograma** impone el surtidor o la batería.

Con el coche **fuera** (su rastreador ha salido de la zona *home*), el modelo deja paso a su **contorno** punteado, con su distancia y el tiempo transcurrido desde su salida, y una **pastilla** se coloca en el borde de la vista, del lado donde está el coche. En caso de **anomalía**, la carrocería parpadea en rojo bajo un triángulo de aviso y la anomalía cuenta en la insignia de alarmas; cuando el **depósito** (o la batería) baja de su umbral, un pictograma naranja parpadea. Con el coche fuera, estas señales permanecen en su contorno y en su pastilla. Las luces se encienden con las del coche, y la capota de un descapotable se pliega cuando está abierta. Un toque en el coche o en su pastilla abre su ventana: dónde está, qué señala, su nivel, su cierre.

![El coche señala una anomalía y su depósito está bajo](../images/demo-voiture-alerte.jpg)

### 6.17 Muebles y objetos

Además de los muebles del plano, los objetos del [catálogo de la casa](https://github.com/Elwinmage/house-catalog) (asientos, mesas, camas, almacenaje, muebles de cocina, electrodomésticos, baño, decoración, muebles de jardín) se colocan donde quiera, en un suelo o fuera en el terreno.

- **Añadir un objeto**: elíjalo en la lista de imágenes (la búsqueda acepta los nombres en todos los idiomas, *silla*, *cocina*…), y haga clic en un suelo o en el terreno donde va.
- **Moverlo**: con la sección abierta, arrástrelo en la vista; un toque lo despliega en el panel. **Copiar** coloca otro igual (una fila de sillas).
- **Tamaño y rotación**: cada lado en cm (*Tamaño del catálogo* vuelve al suyo), la rotación en grados.
- **Materiales**: las partes de un mismo color forman un material (la madera de las patas, el tejido del asiento…); cada uno toma un color propio y/o una textura de la sección `materials` del catálogo (maderas, tejidos, cueros, piedras, metales…). Un color tiñe la textura: un terciopelo en cualquier color. ↺ vuelve al catálogo.
- **Entidad vinculada** (opcional): un toque en el objeto abre entonces la ventana de la entidad, o la conmuta; mientras está encendida, el objeto se ilumina del color de su luz (lámpara, televisor…).
- Un objeto cuya entrada ha salido del catálogo se dibuja como una caja gris, y su ventana lo indica.

Los objetos del catálogo también sustituyen a los muebles de un plano de Sweet Home 3D cuyo nombre contiene una de sus palabras clave, cuando el plano los dibuja como cajas (§ 6.12).

### 6.18 Objetos seguidos

Los **objetos** que se llevan encima, marcados en la habitación donde están. *Buscar los objetos seguidos* añade cada `person.*` de Home Assistant con el sensor de habitación de su teléfono, y cada dispositivo que sigue **Bermuda** (`sensor.<dispositivo>_area`: teléfono, reloj, baliza…), adivinando qué es por su nombre. Para cada uno: **Persona o rastreador** (opcional; ausente, el objeto no se muestra), **Sensor de la habitación** (su estado es el nombre o id de un área, o de una habitación del plano; sin él se lee el atributo `area` de la entidad), **Objeto** (teléfono, llaves, reloj, baliza, cartera, bolso — su dibujo y su icono), un **color** y **Hacer sonar** (ver más abajo). La línea de cada objeto dice dónde lo coloca la vista ahora.

### 6.19 Cosas que encontrar

Lo que la búsqueda puede encontrar y hacer sonar: una baliza en las llaves, un mando, un teléfono. **Entidad**: su rastreador o cualquier entidad del área donde está; su estancia es la del área, si no la que indican sus atributos (Bermuda, ESPresense).

**Hacer sonar**, para una persona o una cosa:
- **Teléfono Android**: la app Companion ajusta el volumen de las alarmas y luego dice el **mensaje** por el canal de alarmas a todo volumen, incluso en silencio — lo que hace la automatización `command_volume_level` + `TTS`.
- **iPhone**: una notificación crítica, que suena incluso en silencio.
- **Un servicio de notificación**: el mensaje se le envía.
- **Un script, un botón, una sirena…**: un script recibe el mensaje en su variable `message`, un botón se pulsa, lo demás se enciende.

### 6.20 Flujo de energía

Los sensores de potencia del esquema (W o kW): el sol, la red (+ compra, − venta), la batería (+ descarga, − carga), la casa y la carga de la batería. Los del panel de Energía se toman solos; un sensor elegido aquí sustituye al suyo. La casa se calcula a partir de los demás cuando ningún sensor la indica.

### 6.21 Cámaras: su modelo y su campo de visión

![Cámaras: su modelo y su campo de visión](../images/demo-camera-champ.jpg)

En la ventana de una cámara (✎ → *Cámaras*): **Modelo** elige su modelo en el catálogo — bala, domo, torreta, timbre, motorizada, ojo de pez, o una Reolink RLC-810A, RLC-510A, RLC-520A, Video Doorbell… — y *Buscar el modelo según su dispositivo* lee el modelo que conoce Home Assistant. El modelo dibuja la cámara en su pared y da su **ángulo de visión** y su **alcance**; ambos se ajustan a mano. **Orientación** la gira, **Inclinación hacia abajo** baja su mirada. *Dibujar su campo de visión* lo pone delante: azul pálido, rojo y latiendo mientras ve algo. Además de **Persona** y **Coche**, *Otras detecciones* toma camión, moto, bicicleta, perro, gato, pájaro, animal, paquete (los nombres de Frigate y Reolink se encuentran solos). Fuera del editor, el campo de visión solo se dibuja mientras la cámara ve algo: el resto del tiempo solo aparece la cámara.

### 6.22 Frigoríficos y congeladores

Colocado desde el catálogo como cualquier objeto (✎ → *Objetos*: frigorífico, frigorífico americano, congelador vertical, arcones en tres tamaños, vinoteca), un frigorífico tiene una **vigilancia**: su **sensor de puerta** abre la puerta (o levanta la tapa) en la vista, y salta una **alarma** cuando la puerta queda abierta más que el retraso o cuando su **temperatura** supera el umbral (el del catálogo por defecto: 8 °C un frigorífico, −15 °C un congelador). En alarma parpadea en rojo, un icono dice por qué, y la alarma cuenta en la insignia. Los aparatos (✎ → *Aparatos*) incluyen también **secadora** y **horno**, y un halo en el suelo muestra una máquina en marcha.

### 6.23 Mascotas

El gato, el perro: *Añadir una mascota*, su **nombre**, su **especie** (gato, perro, otro animal) y su **color**. La mascota se marca donde una cámara la vio por última vez, en el centro de lo que mira en el suelo, con hace cuánto: para un gato, el detector de gatos de la cámara (Frigate: `cat`), si no su detector de animales (Reolink: `animal`); igual para un perro. **Cámaras que pueden verlo** limita la búsqueda a algunas cámaras (el gato del vecino pasa por la verja…). La hora es la del momento en que el detector dejó de verla, o ahora si aún la ve.

### 6.24 Cámaras: posición de las detecciones de Frigate

En la ventana de una cámara, *Posición en el plano (Frigate)*: el **nombre de la cámara en Frigate** (el de la entidad por defecto), el **tamaño de la imagen de detección** cuando la integración no lo encuentra, y **Calibrar**: se abre la imagen de la cámara, pulse **4 puntos del suelo** bien repartidos (las esquinas de una terraza, de una losa, el pie de un portón…), y luego **los mismos 4 puntos en el plano**. Las detecciones caen entonces en su sitio, incluso con una cámara gran angular inclinada. *Borrar la calibración* vuelve a la estimación por la orientación.

### 6.25 Radares de presencia

Un radar mmWave que sigue varios objetivos (HLK-LD2450, Aqara FP2, Everything Presence…): *Añadir un radar*, colóquelo en su pared como una cámara — mirando a la habitación — y elija el sensor **X** de su primer objetivo; los demás (Y, objetivos 2 y 3) se encuentran por su nombre. Se reconocen distancias en mm o cm; *Invertir izquierda y derecha* corrige un radar montado al revés. Cada objetivo es un puntito que se mueve en la habitación; `show_radar: false` los oculta.

### 6.26 Cámara en una pantalla

Un televisor, una pantalla o una tableta colocados desde el catálogo (✎ → *Objetos*) pueden mostrar la **imagen de una cámara**: *Cámara en la pantalla*, la cámara y cuándo mostrarla — siempre, o **cuando un sensor se activa** (el timbre, un detector de movimiento) y durante cuántos segundos. La imagen se actualiza cada dos segundos, un punto rojo parpadea en la esquina.

### 6.27 Simulación de presencia

La integración crea un interruptor **Simulación de presencia**. Encendido, y mientras **no hay nadie** (todas las personas de Home Assistant fuera, o la alarma armada en ausencia o vacaciones — o siempre si se elige), cada minuto devuelve las **luces y persianas elegidas** al estado que tenían **hace 7 días** (de 1 a 28), leído del historial, con un desfase aleatorio de unos minutos, distinto cada día. Son luces, interruptores, ventiladores, booleanos y persianas; no se toca nada si ya está como debe. La sección *Simulación de presencia* del editor los elige (*Añadir los del plano* toma las luces y persianas colocadas), enciende o apaga el interruptor, y *Ver el día repetido* lanza la vuelta atrás en el tiempo sobre el día que se repetirá. Como lo hace la integración, la tarjeta no necesita estar abierta; el interruptor también puede encenderlo una automatización.

### 6.28 Precio de la electricidad

En ✎ → *Flujo de energía*: el **sensor de precio** (€/kWh; sus precios por venir se leen en sus atributos cuando los tiene: Nordpool, Octopus, EPEX Spot, Tibber…), los **colores Tempo** de hoy y mañana (integración RTE Tempo: azul, blanco, rojo) y las **horas valle**: un sensor encendido durante ellas, u horarios como `22:00-06:00, 12:00-14:00`.

### 6.29 Bluetooth

La sección *Bluetooth* lista cada escáner con su estado: **activo**, **mudo** (nada oído desde hace 5 minutos), **desactivado** — el ajuste por defecto de un Shelly en Home Assistant: *Activar (pasivo)* lo ajusta sin pasar por sus opciones, el modo pasivo basta —, configurado pero **no funciona**, firmware demasiado antiguo o **Gen1** (sin Bluetooth). También dice dónde está: colocado (donde está una de las entidades de su dispositivo), en el centro de la habitación de su área, o sin colocar; 📍 lo coloca a mano. *Señal a 1 m* y *Atenuación de paredes* ajustan la conversión de la señal en distancia: si los objetos parecen demasiado lejos de los escáneres, baje la atenuación.

### 6.30 Fiestas

La sección *Fiestas* activa o quita cada fiesta y ajusta sus fechas y decoraciones; 👁 *Ver* la muestra al instante. Los lugares se deducen del plano, junto a la puerta que enseña la primera vista: 📍 *Colocar* pone el árbol o el muñeco de nieve en otro sitio. *Las guirnaldas siguen a* las vincula a una luz o un enchufe reales.

![La sección Fiestas](../images/demo-fete-editeur.jpg)

Sus propias decoraciones se colocan desde ✎ → *Muebles y objetos* (árbol, regalos, muñeco de nieve, reno luminoso, calabaza, cesta de huevos): solo aparecen durante su fiesta, y siempre mientras esa sección está abierta.

Una automatización puede lanzar una fiesta cuando quiera en las tarjetas abiertas: `event` es `fireworks`, `christmas`, `halloween` o `easter`, `duration` va en segundos, `config_entry_id` la limita a una vivienda.

```yaml
action: house_view.play_event
data:
  event: fireworks
  duration: 60
```

## 7. La configuración (⚙)

![La configuración](../images/33-configuration.jpg)

- **Demo**: véase [El modo demo](#9-el-modo-demo).
- **Plano** y **terreno**: véase [la puesta en marcha](#4-primera-puesta-en-marcha-el-plano-y-el-terreno).
- **GitHub backup**: configure un repositorio **privado** en las opciones de la integración (*Ajustes → Dispositivos y servicios → House View → Configurar → copia de seguridad en GitHub*: repositorio `propietario/nombre`, token *fine-grained* con *Contents: read and write*, rama, carpeta), y luego *Back up to GitHub* / *Restore from GitHub*. Un repositorio público se rechaza: contendría el plano de su casa. Encima de los dos botones, **Guardado en Home Assistant** enumera lo que tiene la integración (plano, terreno, modificaciones, foto aérea) con la fecha de la última escritura: la copia solo puede enviar lo que figura ahí, y su mensaje dice qué se escribió, qué ya estaba al día, qué no está guardado aquí y qué rechazó GitHub. Las modificaciones pendientes se guardan antes de la copia.
- **Edit protection**: se puede pedir una contraseña antes de abrir el editor y la configuración (opciones de la integración → protección de la edición). La tarjeta la vuelve a pedir tras 10 minutos sin cambios; el botón 🔒 bloquea al instante. Mirar la vista, hacer zoom, mandar las luces o el aspirador sigue siendo libre.
- **Edits file**: exportar o importar todas sus ediciones (entidades, riego, vallas…) en un archivo JSON. *Export the corrected terrain* guarda además el relieve tal como lo muestra la vista, con las correcciones del suelo aplicadas, en un archivo de terreno para otra herramienta: las correcciones siguen en las ediciones, así que no lo cargue como terreno de esta casa.

## 8. Varias viviendas

Una casa de vacaciones, un chalé… Cada vivienda es una **entrada** de la integración, con su propio plano, su terreno y sus ediciones.

1. *Ajustes → Dispositivos y servicios → House View → Añadir entrada*.
2. Dele un nombre (distinto de los demás) y su ubicación.
3. En la tarjeta (editor visual), elija la **vivienda** mostrada: la lista aparece en cuanto hay dos. En YAML: `home: <id de la entrada>`.
4. Importe su plano y descargue su terreno como en el [capítulo 4](#4-primera-puesta-en-marcha-el-plano-y-el-terreno).

Borrar una entrada borra sus documentos; las demás viviendas no se tocan.

## 9. El modo demo

Para grabar o presentar la vista **sin mostrar su casa ni su ubicación**.

La demo está **oculta por defecto**. Actívela primero: *Ajustes → Dispositivos y servicios → House View → Configurar → Demo*, desmarque *Ocultar la demo*; la sección **Demo** aparece entonces en ⚙.

1. ⚙ → **Demo** → *Load the demo*: se añade una vivienda «Démo», con una ubicación ficticia (45° N); sus viviendas no se tocan. Empieza **vacía y plana**, para grabarla desde el principio.

   ![La vivienda de demostración, vacía](../images/03-demo-chargee.jpg)

2. Importe `demo-maison.sh3d` (*Download demo-maison.sh3d* en ⚙) con *Import a plan*.
3. *Fetch the terrain*: la descarga pasa por sus pasos y trae un terreno ficticio en tres mesetas (huerto, casa, jardín con piscina y estanque), sin ningún acceso a la red.

Las entidades de la demo están **simuladas por la tarjeta**: no se crea nada en Home Assistant y no aparece nada de su casa. Un **escenario del día** (1 h cada 2 s) da vida a la casa: persianas abiertas por la mañana, riego al amanecer, aspirador por la mañana, robot de piscina por la tarde, ventanas abiertas para ventilar, fuga de agua antes de la cena, luces encendidas y persianas cerradas por la noche. Los paneles solares producen al compás del sol, la lavadora funciona por la mañana, el lavavajillas después de comer y la impresora 3D del garaje por la tarde.

El botón **🎬 Demo** (menú ⋮) pone el escenario en pausa, ajusta la hora y dispara un evento a mano (persianas, luces, aspirador, riego, robot de piscina, fuga, humo, ventana olvidada). Un toque en una entidad simulada la conmuta; ese cambio dura hasta el siguiente movimiento del escenario.

![El panel de la demo](../images/31-demo-panneau.jpg)

*Reset the demo* la deja como venía; *Leave the demo* vuelve a su vivienda. La vivienda Démo se borra como cualquier otra entrada de la integración.

## 10. Opciones de la tarjeta

Se ajustan en el editor visual de la tarjeta (panel en modo edición → *Editar* en la tarjeta), por secciones.

| Opción | Función | Por defecto |
|---|---|---|
| `home` | Vivienda mostrada (varias viviendas) | la primera |
| `mode` | `live` (tiempo real) o `simulation` (deslizadores de hora, fecha y tiempo) | `live` |
| `weather_entity` | Entidad meteorológica | — |
| `rain_entity` | Detector de lluvia o sensor de intensidad de lluvia (mm/h) | — |
| `wind_speed_entity`, `wind_bearing_entity` | Sensores de viento propios | — |
| `temperature_entity` | Termómetro exterior: sustituye la temperatura de la entidad meteorológica e indica si los estanques se hielan | — |
| `view` | Vista inicial (su identificador o su nombre) | — |
| `show_views`, `show_levels` | Botones de vistas, de niveles | sí |
| `show_entities` | Entidades colocadas | sí |
| `show_alarms` | Insignia de alarma | sí |
| `show_airing` | Alertas de ventilación en las ventanas (Window Airing) | sí |
| `show_alarm_banner`, `room_alarm_blink` | Aviso de una alarma nueva; suelo de una estancia en alarma parpadeando en rojo | sí |
| `co2_alarm` | Un sensor de CO2 por encima de este nivel es una alarma crítica (0: nunca). | 1500 |
| `room_panel`, `room_power_domains` | Panel de la estancia con zoom; qué conmuta su botón | sí, `light` |
| `show_people` | Objetos seguidos (teléfonos, llaves…) y mascotas | sí |
| `show_frigate` | Personas y animales vistos por Frigate, en su lugar en el plano (cámaras calibradas) | sí |
| `show_radar` | Objetivos de los radares de presencia | sí |
| `show_ble` | Objetos a encontrar localizados por los escáneres Bluetooth (Shelly, proxys) | sí |
| `show_festive` | Decoraciones de las fiestas: Navidad, Halloween, Pascua, fuegos artificiales | sí |
| `kiosk_idle`, `kiosk_orbit` | Tableta de pared: volver a la vista tras tantos segundos sin tocar (0: nunca); luego girar alrededor de la casa | 0, no |
| `night_dim`, `night_from`, `night_to` | Oscurecer de noche (%), de la puesta a la salida del sol o entre las dos horas | 0 |
| `tap_action` | Toque en una habitación: `zoom`, `toggle_lights`, `none` | `zoom` |
| `movable_camera` | Cámara móvil | sí |
| `touch_gestures` | Gestos en pantalla táctil: `orbit` (un dedo gira, dos dedos desplazan y acercan), `map` (un dedo desplaza, dos dedos acercan, giran e inclinan) | `orbit` |
| `height`, `min_height` | Altura de la tarjeta (`fill`, `aspect`, en px o en `vh`) | `fill`, 320 |
| `fps_cap` | Máximo de imágenes por segundo (tableta de pared) | 30 |
| `quality` | Calidad de la imagen: `auto` (más ligera mientras la cámara se mueve si la pantalla no da abasto), `low` (pantalla poco potente), `high` (nunca aligerada) | `auto` |
| `keep_scene` | Minutos durante los cuales la escena sigue lista cuando la tarjeta sale de la pantalla (0: se libera enseguida) | 10 |
| `auto_reload` | Recargar la página sola cuando se actualiza la tarjeta, en cuanto nadie la usa (pantalla mural); sin ella, un botón lo propone | `false` |
| `year_seconds` | Duración de «Simulate a year» (5 a 60 s) | 10 |
| `toolbar_buttons` | Herramientas que se quedan en la barra (`find`, `voice`, `energy`, `replay`, `summary`, `network`, `guest`, `preview`, `year`, `camera`, `sim`, `edit`, `setup`) | ninguna |
| `hide_menu` | Ocultar el menú ⋮ a quienes no son administradores | no |
| `adaptive_resolution` | Mide la fluidez y baja la resolución de la imagen quieta cuando la pantalla no da abasto (salvo con `quality: high`) | sí |
| `max_pixel_ratio` | Tope de resolución, en píxeles por píxel de pantalla (p. ej. `0.75` en una tableta de pared) | pantalla |
| `show_fps` | Fluidez, resolución e identificador del navegador en una esquina de la vista | no |
| `allow_edit` | `false`: ni editor ✎ ni configuración ⚙, ni siquiera para administradores: solo se puede usar la vista | sí |
| `hidden_tools` | Herramientas quitadas de la barra y del menú ⋮ (`find`, `voice`, `energy`, `replay`, `summary`, `network`, `guest`, `preview`, `year`, `camera`, `sim`, `demo`, `edit`, `setup`) | ninguna |
| `browsers` | Opciones por navegador: un identificador, o un patrón con `*`, asociado a las opciones que cambia. Un navegador se nombra una vez con `?browser_id=<nombre>` en la dirección del panel, o en el editor de la tarjeta (que muestra también las entradas aplicadas); sin nombre, se usa el identificador de browser_mod o uno generado | ninguna |
| `guest_mode` | Siempre en modo invitado, sin salida (tableta de la habitación de invitados) | no |
| `guest_allow` | Lo que un invitado puede accionar: `lights`, `covers`, `climate`, `media`, `switches`, `scenes`, `vacuum` | `lights`, `covers`, `climate`, `media`, `scenes` |
| `light_entities` | Limitar las luces tenidas en cuenta | todas |
| `vacuum_entity`, `vacuum_poll`, `vacuum_rate`, `vacuum_show_floor`, `vacuum_progress_entity` | Robot aspirador | — |

En modo **simulación**, el panel *Simulation* (menú ⋮) ajusta la hora (con reproducción), la fecha, el tiempo, las nubes, la lluvia, el viento, la temperatura, la nieve y el hielo en los estanques.

![El panel de simulación](../images/32-simulation.jpg)

## 11. Preguntas frecuentes

**Una habitación se queda a oscuras, sus luces no aparecen.**
Compruebe que está enlazada con un área de Home Assistant ([6.5](#65-habitaciones--áreas-de-home-assistant)) y que sus luces están asignadas a esa área.

**El sol o las estaciones no coinciden.**
La brújula del plano de Sweet Home 3D debe estar ajustada (latitud y norte), y la ubicación de la vivienda debe ser la correcta (opciones de la entrada House View).

**La casa flota o se hunde en el terreno.**
Retoque la altura en ⚙ → *Terrain (DTM)*, o vuelva a lanzar el ajuste automático.

**Una etiqueta no aparece.**
Una etiqueta tapada por el tejado o por una planta no se muestra (salvo con *Shown over the roof*), y una etiqueta de habitación solo aparece con el zoom sobre su habitación. Con el editor abierto en *Placed entities*, se muestran todas las etiquetas de la capa (atenuadas cuando están tapadas).

**El mapa del robot no está alineado.**
Con la integración oficial de Roborock, indique la base en el mapa con un toque y luego ajuste la rotación. Con un extractor de mapa (Roborock Custom Map, Xiaomi Cloud Map Extractor), elija su entidad: el mapa se coloca solo.

**No hay foto aérea en el suelo.**
En ⚙ → *Terrain (DTM)*, compruebe que *Aerial photo on the ground* está marcada. Si la descarga indica «ground texture unavailable», el motivo entre paréntesis viene del servicio del IGN; vuelva a intentarlo más tarde.

**Quiero mostrar la vista sin mostrar mi casa.**
Use el [modo demo](#9-el-modo-demo).

**La vista va a saltos en una Raspberry Pi o en una tableta de pared.**
En las opciones de la tarjeta, ponga *Rendering quality* (`quality`) en `low` y baje `fps_cap`; reducir la resolución de la pantalla también ayuda. Con `auto`, la imagen ya se aligera sola mientras la cámara se mueve cuando la pantalla no da abasto, y recupera todo su detalle en reposo.

**La vista se vuelve a cargar cuando vuelvo de otro panel.**
La escena sigue lista diez minutos después de salir de la pantalla y luego se libera su memoria: pasado ese tiempo, se vuelve a leer y a construir al volver. Aumente `keep_scene` (en minutos) para conservarla más tiempo.

**Tras una actualización, ¿la tarjeta en pantalla es la nueva?**
Sí: la tarjeta se carga siempre bajo la huella del archivo que está en el servidor, así que basta con actualizar el navegador (sin vaciar la caché). Las páginas que quedaron abiertas muestran un botón azul *Nueva versión de la tarjeta* en la barra; con la opción `auto_reload`, una tableta mural se recarga sola cuando nadie la usa. Reinicie Home Assistant cuando lo pida tras una actualización de la integración; una tarjeta solo recompilada (desarrollo) no lo necesita.

## 12. Comentarios e ideas

Cada comentario cuenta. Al informar de un fallo, el formulario pide las versiones de la tarjeta y de Home Assistant, el navegador y el tipo de plano; una captura de pantalla y los mensajes de la consola del navegador (F12) permiten corregirlo mucho más rápido. Las ideas y las preguntas van a las Discussions, donde todos pueden comentarlas y votarlas.

🐞 [Informar de un fallo](https://github.com/Elwinmage/ha-house-view-component/issues/new?template=bug_report.yml) · 💡 [Proponer una función](https://github.com/Elwinmage/ha-house-view-component/discussions/new?category=ideas) · 💬 [Hacer una pregunta o mostrar su casa](https://github.com/Elwinmage/ha-house-view-component/discussions)
