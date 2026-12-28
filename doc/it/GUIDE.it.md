# House View: guida all'installazione, alla configurazione e all'uso

House View mostra la vostra casa in 3D in Home Assistant. La pianta disegnata in Sweet Home 3D poggia sul rilievo reale del terreno ed è illuminata dal sole del momento. La vista mostra anche il meteo, le stagioni della vegetazione, le luci di ogni stanza e lo stato dei vostri dispositivi (tapparelle, finestre, robot aspirapolvere, irrigazione, piscina, allarmi…).

Tutte le immagini di questa guida sono state prese sull'**abitazione dimostrativa** fornita con l'integrazione: una casa, un terreno e delle entità fittizi. Mostrano l'interfaccia francese della scheda. La scheda esiste in francese e in inglese: i testi della scheda citati qui sotto sono quelli dell'interfaccia inglese; quelli di Home Assistant, in italiano.

![Vista generale della casa dimostrativa](../images/06-vue-generale.jpg)

> [!TIP]
> **Trovato un bug? Avete un'idea?** House View cresce grazie ai vostri riscontri.
>
> 🐞 [Segnalare un bug](https://github.com/Elwinmage/ha-house-view-component/issues/new?template=bug_report.yml) · 💡 [Proporre una funzionalità](https://github.com/Elwinmage/ha-house-view-component/discussions/new?category=ideas) · 💬 [Fare una domanda o mostrare la vostra casa](https://github.com/Elwinmage/ha-house-view-component/discussions)

## Indice

1. [Cosa serve](#1-cosa-serve)
2. [Installazione](#2-installazione)
3. [Aggiungere la scheda a una plancia](#3-aggiungere-la-scheda-a-una-plancia)
4. [Prima messa in opera: la pianta e il terreno](#4-prima-messa-in-opera-la-pianta-e-il-terreno)
5. [Usare la vista](#5-usare-la-vista)
6. [L'editor](#6-leditor)
7. [La configurazione (⚙)](#7-la-configurazione-)
8. [Più abitazioni](#8-più-abitazioni)
9. [La modalità demo](#9-la-modalità-demo)
10. [Opzioni della scheda](#10-opzioni-della-scheda)
11. [Domande frequenti](#11-domande-frequenti)
12. [Riscontri e idee](#12-riscontri-e-idee)

---

## 1. Cosa serve

- **Home Assistant 2026.3 o successivo**. La pulizia per stanze e l'icona dell'integrazione ne hanno bisogno; il resto funziona anche con versioni precedenti.
- **Una pianta della casa**. La più completa è una pianta di **Sweet Home 3D** (`.sh3d`, salvata con la versione 5.3 o successiva); vanno bene anche un file **IFC** (ArchiCAD, Revit, FreeCAD…) o una pianta **SVG**, e senza alcun file la scheda ne disegna una semplice ([4.2](#42-creare-una-pianta-semplice)). In una pianta di Sweet Home 3D, quello che conta:
  - un **livello per piano** (piano terra, primo piano, cantina…);
  - i **muri**;
  - le **stanze**, disegnate con lo strumento *Crea stanze* e **con un nome**: il nome serve a collegarle alle aree di Home Assistant;
  - le **porte e finestre** del catalogo (ritagliano i muri e possono essere animate);
  - la **bussola** regolata sulla vostra latitudine e sul nord (il sole e le stagioni ne dipendono);
  - facoltativo: mobili, luci, alberi e oggetti del giardino (casetta, cancello, piscina…).
- **Delle aree in Home Assistant** per le vostre stanze, con luci, sensori e tapparelle assegnati: è così che la vista sa cosa mostrare e dove.

Il terreno (rilievo, edifici vicini, strade, catasto, foto aerea) non va fornito: l'integrazione lo scarica da sola (vedi [4.4](#44-scaricare-il-terreno)).

## 2. Installazione

### 2.1 Installare l'integrazione

**Dal Marketplace** (consigliato): House View è nel suo catalogo, non c'è nessun repository da aggiungere.

1. Aprite il repository nel Marketplace con questo pulsante: [![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Elwinmage&repository=ha-house-view-component&category=integration), oppure cercate **House View** in *Impostazioni → Marketplace*.
2. Fate clic su «Installa».

Su un Home Assistant precedente a 2026.11, gli stessi passaggi funzionano in HACS; riavviate poi Home Assistant.

**A mano**: estraete `house_view.zip` dell'ultima versione pubblicata (contiene la scheda compilata) in `config/custom_components/house_view/`, poi riavviate.

> La scheda (il file JavaScript) arriva con l'integrazione e viene caricata da sola su tutte le plance: **non c'è nessuna risorsa Lovelace da aggiungere** a mano.

### 2.2 Aggiungere l'abitazione

1. *Impostazioni → Dispositivi e servizi → Aggiungi integrazione →* **House View**.
2. Date un **nome** all'abitazione (per esempio «Casa») e controllate la sua **posizione** sulla mappa: per impostazione predefinita è quella di Home Assistant. Spostate il segnaposto sulla casa se serve: è usata per il sole, le stagioni e lo scaricamento del terreno.
3. Confermate.

Ogni abitazione è una voce dell'integrazione; per una seconda casa, vedi [Più abitazioni](#8-più-abitazioni).

## 3. Aggiungere la scheda a una plancia

1. Aprite una plancia, passate in modalità modifica, *Aggiungi scheda*, poi cercate **House View**.
2. Le opzioni si regolano nell'editor visuale della scheda (vedi [Opzioni della scheda](#10-opzioni-della-scheda)). All'inizio è utile solo l'entità meteo.

In YAML, il minimo è:

```yaml
type: custom:house-view-card
weather_entity: weather.casa
```

**Per averla in grande**, mettete la scheda in una vista di tipo **Sezioni** e impostatela a **larghezza piena**: nell'editor della scheda, scheda *Layout*, attivate la larghezza piena. Con l'opzione `height: fill` (predefinita), occupa allora tutta la larghezza e l'altezza disponibili. Anche una vista di tipo *Pannello* (una sola scheda) dà lo schermo intero.

Finché nessuna pianta è importata, la scheda mostra un messaggio e un pulsante **⚙ Setup** (visibile solo agli amministratori).

![Scheda vuota, prima dell'importazione della pianta](../images/01-carte-vide.jpg)

## 4. Prima messa in opera: la pianta e il terreno

Aprite ⚙ **Setup** (pulsante della scheda vuota, oppure **menu ⋮ → Setup**).

![Il pannello di configurazione di una scheda vuota](../images/02-configuration-vide.jpg)

### 4.1 Importare la pianta

In **Plan of the house**, cliccate *Import a plan* e scegliete il vostro file: Sweet Home 3D (`.sh3d`), IFC (`.ifc`) o SVG (`.svg`). La pianta viene letta nel browser (si tiene solo la struttura: livelli, muri, stanze, aperture, luci, mobili, vegetazione) e un **rapporto** elenca ciò che è stato trovato, con eventuali osservazioni (livello senza stanze, bussola non regolata…).

![La pianta importata e il suo rapporto](../images/04-plan-importe.jpg)

La casa compare subito su un terreno piatto. I mobili sono disegnati con i loro **modelli 3D**, quelli del file di Sweet Home 3D (alleggeriti, un colore per materiale, il colore medio di una texture); la casella *Furniture drawn with the 3D models of the plan* torna a forme semplici. Un mobile il cui modello è in un formato diverso da OBJ resta una scatola, o l'oggetto del catalogo con il suo nome.

> **Consiglio**: se una stanza non ha un'area di Home Assistant con lo stesso nome, la configurazione lo segnala. Potrete collegarla a mano nell'editor ([6.5](#65-stanze--aree-di-home-assistant)).

**I formati**:

- **Sweet Home 3D**: livelli, muri, stanze, porte e finestre, luci, mobili e vegetazione.
- **IFC** (esportato da ArchiCAD, Revit, FreeCAD, BlenderBIM…): i piani diventano livelli e gli spazi (`IfcSpace`) stanze, con i muri, le porte e le finestre. Ricordate di esportare gli spazi: senza di loro non ci sono stanze, quindi né luci né collegamento con le aree.
- **SVG** (pianta disegnata per ha-floorplan, o con Inkscape): ogni forma chiusa con un nome (il suo id, la sua etichetta Inkscape o un `<title>`) è una stanza; l'id `area.soggiorno` dà «Soggiorno». I livelli di Inkscape che contengono stanze diventano piani. Correggete la **scala** (*Scale: SVG units per meter*) se la dimensione indicata non corrisponde. Un SVG fatto di rettangoli si apre nella pianta semplice, per aggiungere porte e finestre.
- **NeonPlan 3D** (beta, `.json`): il file di *Esporta pianta* di NeonPlan, il suo backup completo (pianta principale) o il suo formato di importazione semplice. Vengono ripresi piani, stanze con la loro area, tramezzi, porte e finestre con i loro sensori (contatto, tapparella), lampade collegate a una luce, mobili (oggetti del catalogo quando esistono), telecamere e altri dispositivi posizionati; non le aree esterne né il tetto a sezioni. Reimportare la pianta sostituisce ciò che un import precedente aveva aggiunto, il resto delle modifiche resta. Nell'altro senso, *Esporta verso NeonPlan* produce un file da caricare in NeonPlan con *Backup → Importa…* (entità comprese) e *Esporta nel formato di importazione NeonPlan* il formato semplice, senza entità. Terreno, giardino, piscina, veicoli e pannelli solari restano nella vista.

Con una pianta IFC, SVG o semplice, ogni stanza riceve una luce a soffitto accesa dalle luci della sua area.

### 4.2 Creare una pianta semplice

Nessuna pianta? *Create a simple plan* (in **Plan of the house**) apre un editor di stanze rettangolari; la vista 3D si aggiorna dietro.

![La pianta semplice: stanze, porte e finestre, e la vista 3D dietro](../images/35-plan-simple.jpg)

- **Stanze**: *＋ Room* ne aggiunge una accanto alla precedente, con il nome di un'area di Home Assistant non ancora usata. Trascinate una stanza per spostarla e le sue maniglie per ridimensionarla: i bordi si attaccano alle stanze vicine, che condividono allora il muro. I campi della stanza selezionata regolano nome, **area HA**, larghezza, profondità e posizione.
- **Porte e finestre**: scegliete *＋ Window*, *＋ Patio door* o *＋ Door*, poi cliccate sul muro della stanza dove va. Trascinatela lungo il muro e regolate larghezza, altezza e davanzale.
- **Livelli**: *＋ Level* aggiunge un piano che riprende il contorno delle stanze sotto, da rinominare e ridividere; l'altezza si regola per livello. Il contorno del livello sotto resta visibile tratteggiato.
- **Tetto e orientamento**: tetto automatico, a due falde o piano; angolo del nord (l'allineamento sul terreno lo corregge poi).

La pianta si salva da sola e si riapre con *Edit the simple plan*. Una pianta semplice sostituisce una pianta importata, dopo conferma; entità posizionate, irrigazione, recinzioni… vengono mantenute. **Ctrl+Z** e le frecce **↶ ↷** in alto nel pannello annullano e ripetono le modifiche della pianta.

### 4.3 Partire dalla mappa del robot

Se un robot aspirapolvere ha mappato la casa e un estrattore di mappa (Xiaomi Cloud Map Extractor, Roborock Custom Map…) fornisce le sue stanze (attributo `rooms`), il pulsante *Plan from the robot's map* crea una pianta semplice con quelle stanze, nella loro dimensione e posizione. Sono rettangoli approssimativi, e solo quelli del livello del robot: regolateli, poi aggiungete porte, finestre e altri livelli nella pianta semplice.

### 4.4 Scaricare il terreno

Il terreno non va né misurato né disegnato: l'integrazione lo scarica da dati pubblici e gratuiti, rilevati da aerei (laser LiDAR e fotografie aeree dell'IGN in Francia, rilievi LiDAR aperti di molti paesi) o da satelliti (modello mondiale Copernicus a 30 m).

![Un giardino in pendenza ricostruito nella scheda: muri di sostegno, scale, terrazze, viale, recinzioni e cancelli, piscina, laghetto e irrigatori, sul rilievo reale](../images/vitrine.jpg)

In **Terrain (DTM)**:

1. **Source**: *Automatic (by country)* sceglie i servizi dell'IGN in Francia e i dati aperti mondiali altrove (Mapterhorn per il rilievo, OpenStreetMap per edifici e strade).
2. **Latitudine / longitudine**: riprese dalla posizione dell'abitazione, cioè dalla configurazione di Home Assistant (*Impostazioni → Sistema → Generale*), a meno che non l'abbiate cambiata aggiungendo l'abitazione. Si possono modificare qui.
3. **Size**: dimensione del terreno intorno alla casa (120 m per impostazione predefinita).
4. Opzioni (Francia): modello di superficie (alberi e allineamento automatico), edifici, strade e catasto, foto aerea o mappa IGN sul terreno; allineamento sull'edificio più vicino (la posizione in Home Assistant è spesso approssimativa).
5. Cliccate **Fetch the terrain**. I passaggi compaiono sotto il modulo (localizzazione, rilievo, superficie, edifici e strade, foto).

![Scaricamento del terreno in corso](../images/05-terrain-recuperation.jpg)

Alla fine, la pianta viene **allineata automaticamente** al terreno (rotazione, spostamento, altezza), gli alberi trovati vengono piantati e compaiono il rilievo, le strade e la foto.

Potete anche caricare un file di terreno (*Load a terrain .json*) o ritoccare l'allineamento a mano (rotazione, spostamento, altezza) nella stessa sezione.

Attorno alla casa, il terreno si ferma alla faccia esterna dei muri e resta sotto i pavimenti, qualunque altezza gli diate: una cantina, o un piano seminterrato in un pendio, mantiene le sue stanze libere dalla terra che si appoggia ai suoi muri. Questo segue le stanze della pianta e i muri che le circondano, piano per piano; quando la cantina occupa solo una parte della casa, il terreno è mantenuto sotto il resto del piano terra.

## 5. Usare la vista

![La vista generale](../images/06-vue-generale.jpg)

### 5.1 Muoversi

- **Trascinare** per ruotare, **rotella o pizzico** per lo zoom, **clic destro / due dita** per spostare.
- Lo zoom avviene **dove si trova il puntatore, o tra le dita**, e il terreno segue le dita quando si sposta. Su uno schermo tattile, **un dito tenuto** sulla vista porta quel punto al centro.
- Su uno schermo tattile, l'opzione `touch_gestures: map` inverte i ruoli, come su una mappa: **un dito** sposta, **due dita** ingrandiscono, ruotano (girando l'una attorno all'altra) e inclinano (scorrendo insieme verso l'alto o verso il basso).
- Le **viste** in basso (Vista generale, Senza tetto, una sezione per piano, Dall’alto) riposizionano la telecamera. Le vostre si salvano nell'editor ([6.11](#611-alberi-oggetti-esterni-e-correzioni-del-terreno)).
- I **livelli** in alto a sinistra (Roof, Ground floor, First floor) mostrano o nascondono il tetto e ogni piano; 🌡 colora le stanze secondo la loro temperatura.

![I pulsanti dei livelli e delle viste](../images/34-vues-niveaux.jpg)

| Sezione del piano terra | Vista dall'alto |
|---|---|
| ![Sezione del piano terra](../images/07-coupe-rez-de-chaussee.jpg) | ![Vista dall'alto](../images/08-vue-dessus.jpg) |

### 5.2 Le stanze

- Un **tocco su una stanza** la ingrandisce (il tetto e i piani superiori spariscono). Un **secondo tocco** accende o spegne le sue luci. Il pulsante **← Room** torna alla vista precedente.
- Con lo zoom su una stanza, si vedono solo **le entità di quella stanza** (quelle della vista generale spariscono); il robot aspirapolvere resta visibile se è lì.

![Zoom sul soggiorno: umidità, CO₂, tapparella e TV della stanza](../images/09-zoom-sejour.jpg)

### 5.3 La colonna di sinistra: il pannello generale

Sotto i livelli, il **pannello generale** raccoglie i sensori e i comandi di tutta la casa (temperatura esterna, allarme, pompa, irrigazione…). Un tocco commuta ciò che si può commutare e apre la scheda di dettaglio degli altri.

### 5.4 La barra e il menu ⋮

In alto a destra:

- il **distintivo d'allarme**: verde quando va tutto bene, rosso con il numero di allarmi attivi;
- un pulsante per ogni **robot aspirapolvere**;
- il menu **⋮**, che raccoglie gli strumenti occasionali e l'amministrazione.

![Il menu ⋮](../images/10-menu.jpg)

| Voce | Funzione |
|---|---|
| Preview | Forzare una stagione, un meteo o un momento della giornata |
| Simulate a year | Far scorrere le stagioni di un anno in pochi secondi |
| Lock the camera | Bloccare la telecamera sulle viste (schermo a parete) |
| Simulation | Impostazioni della modalità simulazione (se la scheda è in modalità simulazione) |
| Demo | Pannello dell'abitazione dimostrativa |
| Editor ✎ | Posizionare entità, irrigazione, recinzioni… (amministratori) |
| Setup ⚙ | Pianta, terreno, backup, protezione (amministratori) |

Gli strumenti che usate spesso possono restare nella barra (opzione *Buttons in the toolbar*), e il menu si può nascondere a chi non è amministratore (opzione *Hide the ⋮ menu*).

### 5.5 Gli allarmi

I sensori di fumo, gas, monossido di carbonio, perdita d'acqua, problema, calore, freddo e manomissione, e le centrali d'allarme scattate, vengono rilevati da soli. Quando scatta un allarme, il distintivo diventa rosso e la **stanza interessata** mostra una campana rossa con il numero di allarmi. Un tocco apre l'elenco; un tocco su un allarme apre la sua scheda; la campana barrata lo ignora.

![Una perdita d'acqua nella lavanderia](../images/13-alarmes.jpg)

### 5.6 Meteo, sole e stagioni

- Il **sole** segue l'ora e la data dell'abitazione; le **ombre** ruotano nel corso della giornata.
- Il **meteo** viene dall'entità meteo (pioggia, neve, temporale, nebbia, nuvole, vento). Un pluviometro o sensori di vento propri possono correggerlo (vedi le opzioni).
- La **vegetazione** e il **prato** seguono le stagioni del clima della latitudine: quattro stagioni nelle zone temperate, inverno lungo ed estate breve vicino ai poli, stagione delle piogge e stagione secca tra i tropici. Tutto è invertito nell'emisfero sud.
- **Preview** (menu ⋮): forzate una stagione, un meteo o un momento, combinabili; ritorno alla diretta con *Preview… ✕* o dopo 3 minuti.

| Preview: inverno sotto la neve | Simulate a year: l'autunno |
|---|---|
| ![Anteprima inverno e neve](../images/11-apercu-hiver-neige.jpg) | ![Simulare un anno, in autunno](../images/12-annee-automne.jpg) |

**Simulate a year** fa scorrere un anno intero (10 s per impostazione predefinita, da 5 a 60 s) a partire dalla data mostrata; un'etichetta indica la data. Alla fine, la vista torna alla data di prima.

<p align="center"><img src="../images/anim-journee.webp" alt="Sole e ombre" width="290"> <img src="../images/anim-saisons.webp" alt="Stagioni" width="290"> <img src="../images/anim-meteo.webp" alt="Meteo" width="290"></p>

### 5.7 Luci, tapparelle e finestre

Le luci di ogni stanza illuminano la stanza e le sue finestre. Le **tapparelle** scendono fino alla loro posizione reale, le **finestre** si aprono, le **porte scorrevoli** scorrono, le **porte** ruotano.

Un **clic su una finestra o una porta** apre o chiude la sua tapparella — altrimenti il motore di apertura o la porta del garage — e una **pressione prolungata** (mezzo secondo) apre la scheda di quell'entità, o quella del sensore aperto / chiuso quando non c'è nulla da muovere. Se non è collegato nulla di mobile, il clic passa alla stanza dietro l'apertura, che si ingrandisce come al solito.

![La sera: tapparelle chiuse e luci accese](../images/14-soiree-volets-lumieres.jpg)

<p align="center"><img src="../images/anim-lumieres.webp" alt="Luci" width="290"> <img src="../images/anim-volets.webp" alt="Tapparelle" width="290"> <img src="../images/anim-fenetres.webp" alt="Finestre" width="290"></p>

Con l'integrazione [Window Airing](https://github.com/Elwinmage/ha-window-airing), una **finestra da chiudere** lampeggia in rosso sotto un pittogramma rosso di finestra aperta, e una finestra aperta sotto la pioggia sotto un pittogramma di pioggia; un tocco sul pittogramma apre il sensore della stanza dell'integrazione. Questi avvisi restano fuori dal badge degli allarmi.

<p align="center"><img src="../images/anim-aeration.webp" alt="Una finestra da chiudere" width="290"></p>

### 5.8 Il robot aspirapolvere

Un tocco sul pulsante del robot apre la selezione delle stanze: sceglietele sulla pianta, poi *Clean* (anche *Start*, *Pause*, *Dock*). Durante la pulizia, un robot 3D si sposta, la stanza in corso è colorata con la sua percentuale, le stanze ancora da fare sono tinte, una stanza finita scintilla e un anello intorno al pulsante dà l'avanzamento globale. In caso di errore, la stanza e il robot lampeggiano in rosso. Nelle impostazioni del robot, *View the rooms are picked from* porta la mappa a una vista scelta — dall'alto, per esempio — durante la scelta, e poi la riporta dov'era.

> **Prima di pulire per stanza**: la scheda invia al robot le **aree** di Home Assistant delle stanze scelte (azione `vacuum.clean_area`). Devono quindi esserci tre collegamenti, altrimenti il robot rifiuta l'ordine, non pulisce nulla o pulisce la stanza sbagliata:
> 1. le stanze sono **dichiarate nell'integrazione del robot** (stanze con nome della sua mappa, create nell'app del produttore e lette dall'integrazione);
> 2. ognuna di queste stanze è **collegata a un'area di Home Assistant** nelle impostazioni dell'entità aspirapolvere (*Impostazioni → Dispositivi e servizi*, entità del robot, corrispondenza delle sue stanze con le aree);
> 3. ogni stanza della planimetria è **collegata alla stessa area** (§ 6.5).
>
> Una stanza della planimetria senza area non si può scegliere; una stanza collegata a un'area che il robot non conosce viene rifiutata dall'integrazione, il cui messaggio compare sotto i pulsanti.

![Il robot in piena pulizia](../images/15-aspirateur.jpg)

<p align="center"><img src="../images/anim-aspirateur.webp" alt="Robot aspirapolvere" width="440"></p>

### 5.9 Irrigazione, piscina e laghetto

Quando una valvola si apre, le **linee a goccia** si accendono in blu e cresce una macchia bagnata; gli **irrigatori** mostrano il getto e il settore. Il robot della piscina percorre il fondo finché la sua entità è attiva; l'acqua si muove. Le lampade della piscina colorano l'acqua la sera e la tapparella si srotola sull'acqua; un clic la apre o la chiude.

| Irrigatori all'alba | Piscina e laghetto |
|---|---|
| ![Irrigatori all'alba](../images/16-arrosage.jpg) | ![Piscina e laghetto](../images/17-piscine-etang.jpg) |

<p align="center"><img src="../images/anim-arrosage.webp" alt="Irrigazione" width="290"> <img src="../images/anim-piscine.webp" alt="Piscina" width="290"> <img src="../images/anim-etang.webp" alt="Laghetto" width="290"></p>

### 5.10 Mappe delle stanze

![Mappe delle stanze](../images/demo-cartes-pieces.jpg)

Il termometro tra i pulsanti dei livelli mostra una **mappa delle stanze**: ogni tocco passa alla misura successiva — temperatura, umidità, CO₂ — poi torna ai pavimenti normali. Ogni stanza prende il colore del suo valore; la legenda nella colonna di sinistra dà la scala. Una stanza prende il sensore che nomina la sua area di Home Assistant, altrimenti il primo sensore di quel tipo nell'area. Sono proposte solo le misure che almeno una stanza ha.

### 5.11 Allarmi che ti ci portano

![Allarmi che ti ci portano](../images/demo-alarme-bandeau.jpg)

Quando scatta un allarme (fumo, perdita, gas, intrusione, un'auto in avaria, un frigo rimasto aperto…), il pavimento della sua stanza **lampeggia in rosso** e conta sul badge. Il **banner** al centro della vista è riservato agli allarmi **critici**: incendio, gas, monossido di carbonio, perdita d'acqua, caldo o gelo, frigo o congelatore aperto o troppo caldo, **CO₂** sopra `co2_alarm` (1500 ppm di default, 0 per mai), **finestra aperta sotto la pioggia** (la pioggia che mostra la vista: `weather_entity`, corretta da `rain_entity`), **qualcuno visto da una telecamera mentre la casa è vuota** (tutti fuori, o l'allarme inserito fuori casa) e l'allarme della casa che suona. Dice cosa è scattato, perché e in quale stanza. **Vai alla stanza** la ingrandisce; ✓ nasconde il banner (l'allarme resta contato sul badge), ✓✓ nasconde tutti i nuovi allarmi. Un allarme che scatta di nuovo più tardi mostra di nuovo il suo banner. Le opzioni `show_alarm_banner` e `room_alarm_blink` disattivano l'uno o l'altro.

### 5.12 Il pannello di una stanza

![Il pannello di una stanza](../images/demo-panneau-piece.jpg)

Inquadrata una stanza collegata a un'area, la colonna di sinistra porta il suo **pannello** su sfondo trasparente: il pulsante ⏻ comanda **tutta la stanza** — spegne se qualcosa è acceso, altrimenti accende (le luci, o ciò che nomina `room_power_domains`) — e le entità dell'area attendono in **elenchi pieghevoli per tipo**: luci, interruttori, tapparelle, clima, multimedia, sicurezza, dispositivi e scene, rilevatori, sensori. Un tocco commuta ciò che si può, avvia una scena o uno script, e apre la finestra del resto; ⋯ la apre sempre.

### 5.13 Oggetti seguiti e animali

![Le persone in casa](../images/demo-personnes.jpg)

Ciò che si porta con sé — un **telefono**, delle **chiavi** con un tag, un **orologio**, una borsa — è segnato da un piccolo oggetto luminoso sopra un alone, nella stanza in cui si trova, con il nome sopra (✎ → *Oggetti seguiti*). Nessuna sagoma è disegnata: la vista mostra ciò che è stato trovato, non una persona supposta. Gli **animali** (✎ → *Animali*) sono segnati dove una telecamera li ha visti per l'ultima volta — al centro del suo campo visivo — con da quanto tempo («Minou · 23 min»); un tocco sul nome apre quella telecamera.

### 5.14 Dov'è…? e comandi vocali

![Dov'è…? e comandi vocali](../images/demo-ou-est.jpg)

🔍 nel menu ⋮ (o nella barra con `toolbar_buttons: [find]`) apre la **ricerca**: stanze, persone, **oggetti da ritrovare** (✎ → *Oggetti da ritrovare*: chiavi con un tag, un telecomando, un telefono), entità, oggetti, macchine, auto e telecamere posizionati, per nome in ogni lingua. Un risultato inquadra la sua stanza e un **anello giallo** pulsa nel punto. Ciò che può suonare porta una 🔔.

🎤 (`voice` in `toolbar_buttons`) apre i **comandi vocali**: il microfono del browser se c'è (altrimenti scrivi). La vista fa da sé «mostra la cucina», «dov'è Léa?», «fai suonare il mio telefono», nelle otto lingue della scheda; il resto va ad **Assist**, la cui risposta è scritta nella finestra.

### 5.15 Ritorno nel tempo

🕘 nel menu ⋮ rigioca le **ultime 24 ore** o gli **ultimi 7 giorni**: luci, tapparelle, porte e finestre, persone, allarmi e sole riprendono lo stato che avevano, letto dalla cronologia di Home Assistant. La barra in basso porta il cursore, play / pausa e la velocità (×60, ×600, ×3600). **Eventi** elenca porte e finestre aperte, serrature, allarmi, andate e venute — un tocco va a quel momento — e **Mentre eri via** quelli dell'ultima assenza. Nel passato non si comanda nulla; ✕ torna ad adesso.

### 5.16 Il flusso di energia

![Il flusso di energia](../images/demo-energie.jpg)

⚡ nel menu ⋮ mostra il **flusso di energia** in un angolo: sole, rete, batteria e casa, con trattini che corrono lungo ciò che va dall'uno all'altro — più veloci quanta più potenza. I sensori vengono dalla **dashboard Energia** di Home Assistant; ✎ → *Flusso di energia* ne sceglie altri, dice se rete o batteria contano al contrario e se il flusso compare all'apertura.

### 5.17 Tablet a parete (chiosco)

La sezione *Tablet a parete* delle opzioni: dopo **kiosk_idle** secondi senza tocchi la vista lascia la stanza e torna alla vista della scheda, può **ruotare lentamente intorno alla casa** (`kiosk_orbit`) ed è **scurita di notte** (`night_dim`, dal tramonto all'alba o tra `night_from` e `night_to`). Un tocco riporta tutto.

### 5.18 Ciò che vede Frigate

![Ciò che vede Frigate](../images/demo-frigate-plan.jpg)

Con [Frigate](https://frigate.video) e MQTT, una **persona**, un **gatto**, un **cane** (o un’auto, una bici…) visti da una telecamera posizionata sulla pianta compaiono **al loro posto**, sotto uno spillo con la loro icona, seguiti da una **traccia** dell’ultimo minuto. L’integrazione ascolta `frigate/events` e legge la dimensione delle immagini di rilevamento nella configurazione di Frigate: niente da regolare lì. La posizione viene dal fondo del riquadro di rilevamento — dove i piedi toccano il suolo: senza calibrazione è stimata dall’orientamento e dall’inclinazione della telecamera; con la telecamera **calibrata** (✎ → *Telecamere*, vedi sotto) cade a poche decine di centimetri. Un gatto visto da Frigate posiziona anche l’animale di ✎ → *Animali*. `show_frigate: false` li nasconde.

### 5.19 Riepilogo della giornata e «quando…?»

![Riepilogo della giornata e «quando…?»](../images/demo-resume-journee.jpg)

📄 nel menu ⋮ riassume le **ultime 24 ore** dalla cronologia: quanto è rimasta vuota la casa, chi è uscito e rientrato e quando, gli allarmi e la loro durata, ciò che hanno visto i rilevatori delle telecamere, le porte e finestre aperte e quante volte. *Raccontalo con Assist* lo fa riformulare in poche frasi dall’agente di conversazione di Home Assistant (quello dell’opzione `summary_agent` se indicato). Nei comandi vocali, «**quando** si è aperta la porta del garage?», «quando è rientrata Léa?» ricevono gli ultimi momenti della settimana, nelle otto lingue.

### 5.20 La rete Zigbee

🖧 nel menu ⋮ apre la **rete**, due filtri da spuntare: **Dispositivi offline** segna in rosso, sulla pianta, quelli non disponibili ora, ed elenca i **più instabili** della settimana (quante volte sono caduti) — un tocco porta al dispositivo; **Maglia e qualità dei collegamenti** traccia i collegamenti tra dispositivi, verdi, arancioni o rossi secondo la qualità. I collegamenti vengono da ZHA; con Zigbee2MQTT viene mostrata solo la qualità ricevuta da ciascun dispositivo (`linkquality`). Un dispositivo è posto dove si trova una delle sue entità, altrimenti al centro della stanza della sua area.

### 5.21 Il prezzo dell’elettricità

![Il prezzo dell’elettricità](../images/demo-prix-tempo.jpg)

Il flusso di energia (⚡) mostra anche il **prezzo attuale** e se è conveniente, medio o caro (rispetto ai prezzi della giornata, o secondo le fasce fuori punta), i **colori Tempo** di oggi e domani, e **quando avviare un grande elettrodomestico** per due ore di funzionamento: il minimo dei prezzi a venire quando il sensore li fornisce (Nordpool, Octopus, EPEX Spot, Tibber…), altrimenti l’inizio della prossima fascia fuori punta. In un giorno rosso, nelle ore di punta, un avviso lo ricorda. Senza sensore di potenza, il pulsante ⚡ mostra solo il prezzo.

### 5.22 La modalità ospite

👤 nel menu ⋮ (`guest` in `toolbar_buttons`) mette la scheda in **modalità ospite** su questo browser: la vista resta viva, ma si comanda solo ciò che permette `guest_allow` — luci, tapparelle, riscaldamento, TV e scene per impostazione predefinita. **Serrature, allarme, garage e cancello** mai, e spariscono l’editor, la configurazione, i comandi vocali, il ritorno nel tempo, il riepilogo della giornata e la rete. Uscirne chiede la **password dell’editor** quando c’è (⚙) — senza password, chiunque può uscirne. `guest_mode: true` (per un tablet, con `browsers`) la impone senza via d’uscita.

### 5.23 Localizzare via Bluetooth

Un oggetto di «Dov’è…?» la cui entità è un **telefono** di Private BLE Device (la sua chiave IRK), l’**iBeacon** dell’app Companion o un **dispositivo Bluetooth** (tag, sensore) viene posizionato sulla pianta in base a quanto forte lo sentono gli scanner: gli **Shelly** Gen2 e successivi, i **proxy ESPHome**, l’adattatore di Home Assistant. Ogni scanner sta dove è posizionato il suo dispositivo — uno Shelly dietro l’interruttore di una luce o il motore di una tapparella è già al suo posto. Con tre scanner o più al piano l’oggetto ha una posizione; la **macchia** intorno mostra fin dove può essere (il segnale Bluetooth è rumoroso: contate 2-3 m); con uno o due è soprattutto la stanza. «Dov’è…?» porta lì. `show_ble: false` lo disattiva.

### 5.24 Le feste

La vista si decora da sola nel periodo giusto:

<p align="center"><img src="../images/anim-fetes.webp" alt="Feste" width="660"></p>

- **Natale** (dal 1° dicembre al 6 gennaio): luminarie lungo i tetti, le recinzioni e le conifere del giardino, accese al crepuscolo, albero e regali vicino all'ingresso, ghirlande sulle porte; un pupazzo di neve compare quando nevica o gela.
- **Halloween** (dal 15 ottobre al 1° novembre): zucche all'ingresso e ragnatele; di notte nebbia, pipistrelli e un fantasma che passa ogni tanto davanti a una finestra.
- **Pasqua** (da 7 giorni prima al lunedì): dei conigli escono dalla tana, corrono in giardino e nascondono uova di cioccolato ai piedi di alberi, muri e recinzioni. **Toccate un uovo per trovarlo**: il contatore in alto segue la caccia, propria di ogni browser; ↻ ricomincia quando sono tutte trovate.
- **Fuochi d'artificio**: al calar della notte nella **festa nazionale** (secondo il paese di Home Assistant, nei colori della bandiera), a mezzanotte a **Capodanno** e nelle date che aggiungete. Illuminano la casa e si riflettono nella piscina e nello stagno.

| Natale | Halloween |
|---|---|
| ![Natale](../images/demo-fete-noel.jpg) | ![Halloween](../images/demo-fete-halloween.jpg) |
| **Pasqua** | **Fuochi d'artificio** |
| ![Pasqua](../images/demo-fete-paques.jpg) | ![Fuochi d'artificio](../images/demo-fete-feu-artifice.jpg) |

L'anteprima (menu ⋮) mostra una festa in qualsiasi momento. Un allarme al centro della vista sospende le animazioni. `show_festive: false` toglie tutto da una dashboard.

## 6. L'editor

Riservato agli amministratori: **menu ⋮ → Editor**. L'editor è un **menu di sezioni**. Una sezione si apre nella propria finestra, sopra il menu; un elemento di un elenco (una linea a goccia, una zona, un'entità…) si apre sopra la sezione. La freccia **←** torna alla finestra sottostante. Tutto viene salvato da solo; **Esc** annulla il tracciato in corso. I punti di ciò che si sta modificando appaiono come pallini nella vista: **trascinatene uno per spostarlo**. **Ctrl+Z** annulla l'ultima modifica, qualunque sia la sezione, e **Ctrl+Y** la ripete (durante un tracciato, Ctrl+Z toglie prima l'ultimo punto); su un tablet, le frecce **↶ ↷** in alto in ogni finestra fanno lo stesso.

![Il menu dell'editor](../images/18-editeur.jpg)

### 6.1 Entità posizionate

Per posizionare un'entità nella vista (temperatura, luce, interruttore, tapparella…):

1. *Add an entity*: l'elenco propone prima le entità della stanza corrente, raggruppate per dispositivo (tutta la casa con un tocco, con ricerca).
2. Toccate il punto voluto nella vista. L'etichetta si **sposta poi trascinandola** (con l'editor aperto).
3. Regolatela: **Mount** (sul pavimento, su un muro, libera in altezza, sul tetto, sullo schermo), **Display** (pastiglia con il valore, o solo l'icona), etichetta, icona, colore, azione al tocco (scheda di dettaglio, commuta, niente). Con il tetto visibile, un tocco o un trascinamento sul tetto vi attacca l'entità — anche una telecamera — e questa ritrova il suo fissaggio appena viene trascinata fuori dal tetto.

Le entità sono ordinate in **livelli di visualizzazione**:

- **Vista generale**: mostrate nella vista generale (o solo nella vista del loro piano). La casella *Shown over the roof* permette di leggere da lontano, per esempio, la temperatura di una stanza.
- **Stanza**: mostrate solo con lo zoom sulla loro stanza, a meno che non sia spuntata la casella *Shown in the general view too*, e allora restano anche nella vista generale (con *Shown over the roof* se il tetto le copre).

![Le entità della vista generale](../images/19-entites-vue-generale.jpg)

Per modificare **le entità di una stanza**, toccate la stanza nella vista con l'editor aperto: viene ingrandita e una **fascia rossa** indica che state modificando quella stanza. Le entità aggiunte allora appartengono solo a quella stanza; posizionatele sul pavimento, su un muro o in aria.

![Modifica delle entità del soggiorno, fascia rossa](../images/20-entites-piece.jpg)

> Un'entità della vista generale già posizionata in una stanza passa in quella stanza con *Visible → Its room only*.

Una **luce** posizionata diventa una vera sorgente luminosa in quel punto (faretto, sospensione, lampada, striscia o invisibile; altezza e portata regolabili; su un muro: un applique).

Un'entità può anche essere posata **sullo schermo** anziché sulla pianta (fissaggio *On the screen (HUD)*): la sua etichetta occupa allora un posto della vista — in alto a sinistra, in basso al centro… — e vi resta qualunque cosa faccia la telecamera, come una pastiglia del pannello generale ma collocata liberamente. Trascinatela a editor aperto, oppure digitate la sua *Position (%)* (0 = a sinistra o in alto, 100 = a destra o in basso); resta sempre intera dentro la vista. Segue i livelli come le altre: un'entità di una stanza compare solo con lo zoom su quella stanza (o anche nella vista generale, se la casella è spuntata), un'entità della vista generale solo nella vista generale. Per aggiungerne più d'una, impostate *New entities* su *On the screen (HUD)*: vanno direttamente sullo schermo, una sotto l'altra, senza toccare la pianta — anche una pastiglia di collegamento. Una luce posata sullo schermo non è più una sorgente di luce della pianta, e una telecamera non può esservi posata.

Il fissaggio può essere anche **sul tetto**: l'etichetta è incollata alla falda, ne segue la pendenza e si nasconde con il tetto in una vista in sezione. Una **pastiglia di collegamento** (*Add a link*) non porta alcuna entità: posata e disegnata come le altre, al tocco apre una dashboard o un indirizzo a schermo intero, o qualsiasi scheda Lovelace (come un collegamento delle zone toccabili); etichetta e icona sono facoltative (senza etichetta, la sola icona, per esempio `mdi:lightning-bolt` sulla pagina *Energy* per raggiungerla dalla vista). Un'entità posata può fare lo stesso con azione al tocco = *Open the link*: la pastiglia mostra allora il suo valore e il tocco porta alla dashboard.

### 6.2 Pannello generale

I sensori e i comandi della colonna di sinistra, nell'ordine voluto, con etichetta, icona e azione al tocco (automatica, commuta, scheda di dettaglio, niente).

![Il pannello generale: la pompa della piscina](../images/21-panneau-general.jpg)

### 6.3 Allarmi

Rilevamento automatico attivo o no, campane nelle stanze, entità aggiunte a mano, entità ignorate. Ogni allarme della lista porta un lampeggiante: acceso, va nel banner (critico); spento, resta sul badge. Un tocco cambia questa scelta, allarme per allarme.

![Impostazioni degli allarmi](../images/22-alarmes-editeur.jpg)

### 6.4 Zone cliccabili

Un **lettore multimediale** posato su un mobile della pianta (toccatelo) o su un rettangolo contro un muro o sul pavimento; un **acquario** dell'integrazione [reeftank](https://github.com/Elwinmage/ha-reeftank-component) su un rettangolo delle dimensioni della vasca. Un tocco apre il lettore, o la vista dell'acquario della scheda [ha-reef-card](https://github.com/Elwinmage/ha-reef-card); il rettangolo di un acquario mostra quella vista in diretta, pesci compresi, senza mai deformarla. Durante il posizionamento, la superficie puntata si illumina; una zona si sposta trascinandola. Un **collegamento** (*Add a link*) apre una di queste tre cose. Una **dashboard** di Home Assistant, scelta nell'elenco delle dashboard e poi tra le sue viste: la vista si apre su tutta la finestra, senza il menu di Home Assistant, sotto una barra con una freccia indietro e le linguette delle viste. Le sue schede funzionano come sulla dashboard, una scheda che porta a un'altra vista di una dashboard resta in quella finestra, e il tasto indietro del browser o del telefono la chiude come la freccia. Una dashboard che Home Assistant genera da sé (*Overview*, una strategia integrata) e le altre pagine (*Energy*, *Settings*, un percorso scritto a mano) sono aperte da Home Assistant, con il suo menu. Un **indirizzo** (`https://…`, `http://…`, o un percorso del server come `/local/plan.html`) si apre allo stesso modo, a schermo intero in un riquadro sotto la freccia indietro, con un pulsante che lo apre in una scheda del browser per le pagine che rifiutano di essere incorniciate; un indirizzo `http` non può essere mostrato dentro un Home Assistant aperto in `https` (il browser lo blocca), e viene allora proposta la scheda del browser. Oppure una qualsiasi **scheda Lovelace** (la sua configurazione in JSON, ad es. `{"type": "picture-entity", "entity": "camera.garden"}`), in una finestra sopra la vista. Su un rettangolo il collegamento appare come una tessera con la sua icona e il suo nome (icona e tessera facoltative). I collegamenti impostati con una versione precedente continuano a funzionare: il percorso di una dashboard la apre in questo modo, un indirizzo completo si apre come indirizzo.

![Zone cliccabili](../images/29-zones.jpg)

### 6.5 Stanze ↔ aree di Home Assistant

Ogni stanza della pianta è collegata all'area di Home Assistant **con lo stesso nome** (accenti e maiuscole ignorati). Questa sezione permette di scegliere un'altra area, o nessuna, stanza per stanza.

![Stanze e aree di Home Assistant](../images/23-pieces-zones-ha.jpg)

### 6.6 Porte e finestre

Le aperture della pianta, per livello e per stanza; **Pick on the view** permette di toccare direttamente una finestra (si illumina al passaggio). Ognuna può essere collegata a:

- un **sensore aperto / chiuso** (`binary_sensor`);
- un **motore di apertura** della finestra (`cover`);
- una **tapparella** (`cover`), per finestre e porte scorrevoli.

Una stanza che ha **una sola finestra** viene collegata da sola al sensore della finestra, all'apertura motorizzata e alla tapparella della sua area (quando ce n'è uno di ciascuno); una stanza con una sola porta, al suo sensore di porta. Un collegamento scelto a mano prevale; un collegamento automatico si può rimuovere.

![La porta scorrevole del soggiorno e i suoi collegamenti](../images/24-portes-fenetres.jpg)

<p align="center"><img src="../images/anim-porte.webp" alt="Porte" width="300"> <img src="../images/anim-garage.webp" alt="Porte del garage" width="660"></p>

### 6.7 Piscine e laghetti

*＋ Pool* o *＋ Pond*, poi disegnate il contorno visto dall'alto: **Rectangle** (due angoli opposti) o **Free shape** (punto per punto, poi *Finish*). Regolate il nome, il colore dell'acqua, la profondità (da 0,2 a 6 m) e, se ne avete uno, il **robot pulitore** (`binary_sensor`, `switch`, `input_boolean`, `vacuum`, `light`, `fan` o `sensor` — e qualunque altra entità digitando il suo id nel selettore; un valore maggiore di zero conta come attivo). Il terreno viene scavato: pareti verticali, fondo piatto e bordo per una piscina; fondo in pendenza e sponda di ciottoli per un laghetto.

**Lampade nell'acqua** : *＋ Lamp* aggiunge un faro incassato nella parete del lato scelto (posizione lungo il lato e profondità regolabili), collegato a una luce o a una presa. Una luce colorata dà il proprio colore, altrimenti viene usato il colore scelto nell'editor; le lampade accese tingono l'acqua e la vasca, tanto più di notte.

**Tapparella** : *＋ Roller cover* aggiunge un telo di lamelle che si srotola sull'acqua dal lato scelto, con l'avvolgitore sul bordo o immerso. Un'entità `cover` dà la sua posizione (da 0 a 100 %), un'entità `switch`, `input_boolean` o `binary_sensor` dice solo aperto o chiuso (attivo = chiuso, *Swap* rovescia la lettura). Un clic sul telo nella vista apre o chiude la tapparella. Un clic su una lampada la accende o la spegne allo stesso modo. Nell'editor questi clic non comandano nulla: aprono la piscina in questione e incorniciano nel pannello la lampada o la tapparella mirata. A tapparella arrotolata, risponde l'avvolgitore.

Per entrambi, il pulsante 🎯 accanto all'elenco dei lati li accende sul terreno: il lato in uso è in giallo, e il clic successivo nella vista prende il più vicino. *Provare* (💡 per una lampada, ▶ per la tapparella) mostra il risultato senza toccare le entità: la lampada si accende da sola, a qualunque ora, e la tapparella si chiude e si riapre, alla sua vera velocità. Un secondo clic sul pulsante ferma l'anteprima, che si ferma anche chiudendo la finestra della piscina.

**Telo steso** : *＋ Laid sheet* aggiunge una copertura senza avvolgitore — una **copertura a bolle** o una **copertura invernale**, del colore che si vuole — stesa su tutta la vasca o tolta, in dissolvenza. Qualsiasi entità aperto / chiuso la stende (attivo = stesa, *Swap* rovescia la lettura). Collegata all'integrazione [Pool Cover Detection](https://github.com/Elwinmage/ha-pool-cover-component), che dice tramite telecamera quale copertura è sull'acqua, la vista disegna quella giusta su una vasca chiusa in due modi: date il suo sensore *Cover type* (o il suo binary sensor *Cover deployed*) sia alla tapparella sia al telo; la tapparella si chiude solo quando la telecamera vede la tapparella, il telo solo quando vede il suo tipo.

**Rilevamento della copertura**: se l'integrazione [Pool Cover Detection](https://github.com/Elwinmage/ha-pool-cover-component) è installata, la finestra di una piscina o di una spa propone i suoi dispositivi (uno per telecamera che osserva una vasca). Basta scegliere quello della vasca: il suo stato (coperta o no) e il suo tipo (tapparella, telo a bolle, copertura invernale) comandano la tapparella avvolgibile e il telo posato che non hanno un'entità propria. Una tapparella (o una copertura senza tipo) chiude la tapparella; un telo a bolle o invernale posa il telo, disegnato con l'aspetto e il colore di quel tipo; senza tapparella disegnata, una tapparella vista dalla telecamera viene posata piatta, con le sue doghe. Una copertura con un'entità propria (una tapparella motorizzata e la sua posizione, per esempio) la mantiene. Ciò che vede la telecamera è ricordato sotto l'elenco.

![Una piscina disegnata](../images/25-piscines-editeur.jpg)

> La piscina eventualmente disegnata in Sweet Home 3D viene mantenuta così com'è.

**Aeratori**: *＋ Aerator*, poi toccare l'acqua della vasca: lì viene posato sul fondo un diffusore d'aria (📍 per posarlo altrove con un tocco; finché la vasca è aperta nell'editor, il suo punto si trascina anche nella vista come un angolo del contorno, senza uscire dall'acqua). Collegatelo alla presa della sua pompa d'aria — o a ciò che dice che gira: un contatto, la potenza della presa — e regolate la larghezza del ribollio. Fa le bolle finché la sua entità è attiva; un tocco sulle sue bolle nella vista lo accende o lo spegne (un'entità che non si può commutare apre la sua finestra di informazioni). ▶ lo mostra in funzione senza toccare l'entità.

**Isole** (laghetto): *＋ Island (Rectangle)* o *＋ Island (Free shape)*, poi disegnatela nell'acqua come il contorno. Il terreno vi resta, un po' sopra l'acqua, con una sponda di ciottoli: vi si può piantare un albero (sezione **Alberi**) e posizionare entità.

**Pesci** (laghetto): i pesci vengono dal catalogo della casa (la carpa koi per cominciare). Aggiungete un **gruppo** per varietà, con il suo numero e la sua taglia: per 3 carpe rosse, 1 rossa e bianca e 2 gialle, fate tre gruppi (Benigoi × 3, Kohaku × 1, Yamabuki ogon × 2). *Colours of my own* permette di scegliere il colore del corpo, quello delle macchie, il motivo (uniforme, macchie grandi, medie o piccole) e squame lucide. Ogni pesce ha la propria livrea, sempre la stessa; nuota nell'acqua evitando sponde e isole, prende il colore dell'acqua scendendo e segue le stagioni: vivace per tutta l'estate, rallenta in autunno e passa l'inverno sul fondo, quasi immobile; un'ondata di freddo lo rallenta anche nel resto dell'anno.

**Piante acquatiche**: la **ninfea** e il **loto** si piantano dalla sezione **Alberi**, con un tocco sull'acqua di una vasca. In inverno scompaiono, in primavera escono dall'acqua e crescono, in estate fioriscono e in autunno si riducono. Durante la modifica della vista sono mostrati come in estate, cresciuti e in fiore, qualunque sia la stagione (in trasparenza quando la stagione non ne mostra nulla): così il loro posto, la loro estensione e il colore dei loro fiori si scelgono anche in inverno.

**Ghiaccio**: quando la temperatura è rimasta sotto −2 °C per due giorni, l'acqua dei laghetti e delle piscine gela (mai quella di una spa): la copre una lastra di ghiaccio screpolata, sotto non si muove più nulla, e un aeratore in funzione tiene aperto un foro d'acqua libera. Si scioglie quando il tempo si fa più mite. Le temperature degli ultimi sette giorni vengono dalla cronologia di Home Assistant: quelle del termometro esterno della scheda (`temperature_entity`), altrimenti quelle dell'entità meteo.

![Un laghetto con la sua isola, il suo ciliegio e le sue carpe koi](../images/36-etang-ile-carpes.jpg)

### 6.8 Robot aspirapolvere

Per ogni robot (elenco *Robot*):

- **Place the dock** poi toccate il pavimento; regolate la sua **direzione** (o *Aim with a tap*);
- **Robot position**: Roborock (azione ufficiale), attributi di un'entità (estrattori di mappa), o nessuna (percorso stimato);
- **Calibrazione**: rotazione, specchio, scala; *Calibrate with a tap* quando il robot è uscito dalla base;
- **Mappa del robot** sovrapposta alla pianta per allinearla: con un estrattore di mappa (punti di calibrazione) si posiziona da sola; con l'integrazione ufficiale Roborock, indicate la base con un tocco (*The dock is here on the map*);
- colori del robot e della stanza in corso, *Show this robot on the view*, *Test the animation*.

![Impostazioni del robot aspirapolvere](../images/30-aspirateur-reglages.jpg)

### 6.9 Irrigazione

- **Drip lines** (linee a goccia): una linea per valvola (`switch`, `valve`, `input_boolean`), tracciata punto per punto, con il colore del tubo, la portata e la distanza tra i gocciolatori.
- **Sprinklers** (irrigatori): un circuito per valvola, con uno o più irrigatori del catalogo (Hunter PSU, SRM, PGJ, PGP, MP Rotator o generico), la loro gittata, direzione e angolo (*Aim* con un tocco). I modelli vengono dal catalogo della casa (sezione `sprinklers`): uno nuovo si aggiunge lì, senza una nuova scheda.
- Una stessa valvola può comandare **più linee o circuiti**: scegliete la stessa entità per ciascuno, si accendono insieme.
- **Test the animation**: 30 s di irrigazione accelerata senza aprire nessuna valvola.

![L'editor dell'irrigazione](../images/26-arrosage-editeur.jpg)

### 6.10 Recinzioni

*Fence from the cadastre* (le particelle della casa sono preselezionate; **solo in Francia**, poiché il catasto viene dai servizi dell'IGN: altrove, tracciate la recinzione a mano) o *Draw a fence* punto per punto. Ogni lato ha il suo tipo (rete, legno, muro, siepe, o aperto dove non c'è recinzione; un cancello si aggiunge in *Gates* e apre la recinzione da solo) e la sua altezza; *Edit the sides* cambia un lato, lo divide in due o rimuove un punto. I tipi vengono dal catalogo della casa: la tavolozza mostra un'anteprima di ciascuno accanto al colore che ne contrassegna i lati nella vista durante la modifica. Un muro o un muro in mattoni può portare una **copertina** (pietra, mattoni di coltello, tegole, lamiera piegata…), nel vostro colore: si sceglie nella tavolozza, sotto l'altezza, e si posa lato per lato.

![Recinzioni](../images/27-clotures.jpg)

<p align="center"><img src="../images/anim-portails.webp" alt="Cancelli" width="440"></p>

### 6.11 Alberi, oggetti esterni e correzioni del terreno

- **Alberi**: eliminare quelli rilevati per errore, piantarne altri (specie del catalogo e altezza), annullare, ripristinare tutti. Le specie si trovano digitando nel campo di ricerca sopra il loro elenco: qualche lettera del nome, senza badare a maiuscole e accenti, del nome latino o del nome in un'altra lingua; Invio prende la prima trovata. Una specie che fiorisce può ricevere un colore dei fiori tutto suo. Le piante acquatiche (ninfea, loto) si posano con un tocco sull'acqua di una vasca, con la loro estensione al posto dell'altezza.
- **Oggetti esterni** (casetta, cancello…): nascondere, altezza, spostamento, rotazione.
- **Livelli della pianta**: un annesso disegnato con i suoi muri (casotto, locale tecnico) viene rimesso sul terreno — quota, posizione est-ovest e nord-sud — senza che il resto della pianta si muova. Il terreno sotto l'annesso e la quota del suo pavimento sono indicati per metterli d'accordo. Ciò che è stato posato sulla vista (entità, zone, tracciati) non la segue.
- **Terrazze** (*Terraces*): disegnate un rettangolo o una forma libera, poi scegliete il rivestimento dalle anteprime (legno, piastrelle, pietra, calcestruzzo, tinta unita), un colore vostro, l'altitudine e lo spessore. Il terreno viene livellato sotto, una piscina al suo interno viene ritagliata e i suoi punti restano modificabili (spostare, aggiungere, rimuovere).
- **Scale esterne** (*Drives and paths* → *As a flight of steps*): un viale tracciato tra un punto basso e uno alto diventa una scala nel rivestimento del viale; il terreno viene aperto sotto e un muro di sostegno attraversato viene tagliato.
- **Tetti**: un tetto troppo complicato per la pianta viene letto dal modello di superficie del terreno. Indicate il suo contorno (tracciato punto per punto, ripreso dai muri della pianta con il suo sporto, o dall'edificio della mappa) e le falde vengono trovate all'interno, tagliate lungo colmi, displuvi e compluvi; spostate, aggiungete o togliete i punti del contorno per coprire solo una parte della casa: il tetto della pianta resta ovunque altrove. Più tetti a quote diverse in uno stesso contorno — un piano sopra un'ala, una tettoia — vengono letti separatamente, uno per livello: ognuno diventa una voce dell'elenco, con il suo colore e la sua correzione di quota, e quello più basso prosegue sotto lo sporto di quello più alto. Ciò che non è un tetto della casa non viene letto: la chioma di un albero che gli sta sopra, un posto auto coperto che la pianta ignora. Una pianta che non porta alcun tetto ne riceve uno: una soletta per ogni stanza del suo ultimo livello, ciascuna all'altezza dei propri muri, e nessuna sopra una stanza circondata da parapetti — una terrazza resta a cielo aperto. Dove non si può leggere nulla — un capanno sotto gli alberi, un annesso troppo piccolo per il rilievo, un terreno senza modello di superficie — il tetto viene disegnato: scegliete la sua **forma** (piano, a una, a due o a quattro falde), la pendenza e l'orientamento, e si posa da solo sui muri della pianta. Un annesso disegnato come un livello a parte (capanno, locale tecnico) riceve il suo con un clic: *Tetto su «nome del livello»*.
- **Correzioni del terreno**: ogni correzione presente è contornata e nominata nella vista, e un tocco la seleziona nell'elenco. Muro di sostegno — con un paramento scelto dalle anteprime (intonaco, pietra, mattone…), un colore, e una sommità e un piede che possono differire alle due estremità —, piano nudo, pennelli (alzare, scavare, levigare) il cui effetto appare prima del clic, sezione del terreno. Uno strumento che traccia un tipo mostra solo quel tipo (*Shown on the view* fa tornare gli altri). Si applicano nell'ordine in cui sono state tracciate; un muro non agisce dietro un altro muro, e un piano tracciato lungo un muro resta dal suo lato. Un muro prende la copertina che scegliete (lastre di pietra, mattoni di coltello, tegole, lamiera piegata…) nel vostro colore, e *＋ Add a point* / *− Remove a point*, in cima a una sezione, ritoccano una linea o un contorno libero.
- **Viste**: l'elenco delle viste generali e poi quello delle stanze. 📷 accanto a un nome rende la telecamera attuale la sua vista predefinita e ↺ ripristina quella originale; una vista generale si aggiunge con un nuovo nome e si elimina. Per una stanza, faccia prima lo zoom su di essa: appare allora il suo 📷. ✎ rinomina una vista generale; senza un nome proprio, le viste della pianta seguono la lingua dell’interfaccia e una sezione porta il nome che il suo piano ha nella pianta.

![Alberi](../images/28-arbres.jpg)

### 6.12 Il catalogo di alberi e oggetti

Le specie di alberi (con il loro aspetto in ogni stagione), gli oggetti del giardino o i mobili disegnati al posto di semplici scatole, e i pesci dei laghetti vengono dal [catalogo della casa](https://github.com/Elwinmage/house-catalog). Lo stesso vale per i rivestimenti dei viali e delle terrazze, i paramenti dei muri e i tipi di recinzione, ciascuno mostrato con la sua anteprima là dove lo si sceglie. L'integrazione lo aggiorna da sola da GitHub (dispositivo *House view catalog*: un'entità di aggiornamento per sezione, un interruttore di aggiornamento automatico, un pulsante per aggiornare subito) e funziona offline con la copia che porta con sé.

Per creare **il vostro albero o oggetto**, usate l'[editor di catalogo](https://github.com/Elwinmage/catalog-editor): una scheda di Home Assistant in cui si regolano forma, colori e stagioni vedendo il risultato. Ciò che salvate viene usato subito dalla vista, e potete poi proporlo al catalogo comune (una pull request su GitHub), perché tutti ne approfittino.

### 6.13 Pannelli solari

![Due campi di pannelli sulla stessa falda del tetto della casa dimostrativa](../images/demo-solaire-vue.jpg)

Un **campo di pannelli** è una griglia di moduli incollata a una falda: ne prende la pendenza e si nasconde con il tetto in una vista in sezione.

1. *Aggiungi un campo di pannelli*, poi **Posare su un tetto**: toccate il tetto nel punto del centro del campo (il tetto deve essere visibile). Toccate di nuovo per spostarlo.
2. Regolate la griglia: **modulo** (i formati del catalogo della casa: quelli generici, un modello con un nome appena il catalogo lo contiene, ciascuno con la sua potenza nominale), **righe**, **colonne**, **distanza**, **rotazione sul tetto** e **coricato** per moduli di fianco. La pendenza del tetto e la direzione verso cui guardano i pannelli compaiono accanto al nome del campo.
3. **Pannelli**: toccate un posto della griglia per collegarlo al **sensore di potenza** del suo microinverter, scrivervi il suo **numero di serie**, o indicare che non c'è **nessun pannello in quel posto** (un camino, una finestra da tetto).
4. **Produzione del campo**: la potenza di tutto il campo, per pannelli senza sensore proprio — un inverter per la stringa, qualsiasi impianto che non sia Enphase. Ogni pannello mostra allora la stessa parte della potenza nominale, e nessuno viene dichiarato guasto (un solo sensore non dice nulla di un pannello).

Un campo già posato su un tetto si **sposta trascinando uno dei suoi pannelli**: quel pannello resta sotto il puntatore e il campo prende la pendenza del tetto dove viene lasciato. Una falda può portare quanti campi volete.

**Importa da Enphase** legge la disposizione disegnata in Enlighten e riempie la griglia con le sue righe, le sue colonne e il numero di serie di ogni pannello, poi collega i pannelli il cui numero di serie si trova in un solo sensore (*Collega per numero di serie* lo rifà in qualsiasi momento). Un impianto con più campi dà **un campo per sottocampo**: quello in corso di modifica prende il più grande, gli altri vengono aggiunti alla lista, ognuno in attesa di essere posato sul suo tetto. Il gateway (Envoy / IQ Gateway) non conserva alcuna disposizione, da cui il passaggio dall'account Enlighten, che si indica nelle opzioni dell'integrazione (*Impostazioni → Dispositivi e servizi → House View → Configura → Disposizione dei pannelli Enphase*); nulla viene mai letto senza che lo si chieda. Il posto del campo sulla casa resta quello che avete posato sul tetto: Enlighten conosce solo un disegno. Se Enlighten rifiuta o va in avaria, il messaggio sotto il campo riporta la sua risposta così com'è, selezionabile: un errore 502 viene dal suo gateway e di solito si risolve da sé dopo qualche minuto. Ogni array diventa un campo a parte: il messaggio dell'importazione li nomina uno per uno, con la loro griglia e il numero di pannelli, e l'elenco dei campi torna in primo piano quando un'importazione ne ha creati più di uno. Un campo non ancora posato ricorda la pendenza e l'azimut del suo disegno, che dice su quale falda va, e i posti che il disegno lascia vuoti restano vuoti: il campo ha la forma dell'array, non quella del suo rettangolo.

![La regolazione di un campo: modulo, griglia, produzione e posa sul tetto](../images/demo-solaire-editeur.jpg)

![Dopo un'importazione Enphase: ogni array diventa un campo, nominato nell'elenco](../images/demo-solaire-import.jpg)

**Scrivere su ogni pannello** sceglie cosa viene riportato nella vista: niente, la produzione istantanea (W) o la produzione del giorno (Wh). Sono annotati solo i pannelli che hanno il sensore giusto, e le cifre spariscono appena la vista si allontana al punto da farle sovrapporre. Nella vista una **pressione lunga su un campo** fa ruotare le tre, fino alla riapertura della pagina: l'editor conserva la scelta di partenza. Home Assistant consegna spenta l'energia del giorno di ogni microinverter: il pulsante **Attivare l'energia del giorno dei pannelli** la attiva per i numeri di serie del campo, poi basta rilanciare la ricerca per numero di serie. Attenzione: i valori del giorno di un Envoy sono noti per azzerarsi in ritardo o per sbandare.

![Lo stesso campo dopo una pressione lunga: la produzione del giorno, pannello per pannello](../images/demo-solaire-jour.jpg)

Un tocco su un pannello apre la scheda del suo sensore, altrimenti quella della produzione del campo; se non è collegato nulla, una piccola finestra dà ciò che la vista sa del campo (numero di pannelli, potenza di picco) e dice cosa manca. *Trova le entità dal numero di serie* cerca prima il numero del microinverter (è quello che Home Assistant mette nelle sue entità per pannello), poi quello del modulo; quando più entità portano lo stesso numero — potenza, ultimo rapporto, energia del giorno — resta quella che legge una potenza in watt.

Nella vista ogni pannello prende il colore di quanto dà il suo microinverter — scuro a riposo, fino all'oro del pieno sole —, cattura un riflesso del sole quando l'occhio è nel raggio riflesso, e **lampeggia in rosso** quando produce molto meno degli altri pannelli del suo campo (un'ombra, un microinverter guasto). Un tocco su un pannello apre il suo sensore.

### 6.14 Telecamere

Una **telecamera** si posa sulla pianta come un'etichetta — un occhio dove è avvitata, su un muro per impostazione predefinita — e dice ciò che vede.

1. *Aggiungi una telecamera*, poi **Posare sulla pianta**: toccate il muro a cui è appesa. Poi trascinate l'occhio per spostarlo.
2. **Telecamera**: l'entità `camera.*` di Home Assistant. Ciò che dice quanto vede si compila allora da sé quando i nomi seguono quello della telecamera (Frigate: `binary_sensor.<telecamera>_person_occupancy`, `sensor.<telecamera>_person`); *Trova le entità* cerca di nuovo, ed entrambe si indicano anche a mano.
3. **Persona vista** e **Auto vista**: un numero o un semplice sì. **Resta visibile per** è la X di «vista da meno di X minuti».
4. **Luce del luogo**: la lampada (o la presa) che illumina ciò che la telecamera guarda. **Accenderla da sola di notte** fa sì che la vista la accenda all'apertura della finestra quando il sole è calato.

Finché qualcosa è visto, l'occhio diventa rosso e accanto compaiono delle pastiglie — una persona, un'auto, con il numero tra parentesi se ce n'è più di una. Una pastiglia resta per tutta la durata dopo che l'ultimo è andato, poi se ne va da sola, senza attendere che accada altro.

Un tocco sulla telecamera apre il suo flusso sopra la vista, con un pulsante per passare a schermo intero. Se la scheda **Advanced Camera Card** (la vecchia scheda Frigate) è installata, la finestra la usa; altrimenti Home Assistant disegna da sé l'immagine dal vivo.

Quando una luce è collegata, la finestra porta una lampadina, accesa in giallo finché la luce è accesa: un tocco la accende o la spegne a mano. Di notte, se *Accenderla da sola di notte* è spuntato, la vista la accende all'apertura della finestra e la rispegne alla chiusura: spegne solo ciò che ha acceso lei, mai ciò che hai acceso tu. L'ora che conta è quella mostrata dalla vista, compresa quella di una serata in anteprima.

**Reolink e Frigate.** I rilevatori di una telecamera si compilano anche dal **suo dispositivo**: una Reolink dà i propri (persona, veicolo, animale, pacco…) comunque si chiamino le sue entità, anche rinominate, e i suffissi dei suoi flussi (`_fluent`, `_clear`, `_lens_0`…) sono ignorati. Quando anche **Frigate** sorveglia delle telecamere, **Rilevamento da** propone di usare piuttosto i suoi rilevamenti (spesso migliori per persone, auto e animali): la telecamera Frigate con lo stesso nome è scelta da sola, un'altra si sceglie nell'elenco, e *la telecamera stessa* torna ai rilevatori del dispositivo. **Allarme critico se qualcuno è visto mentre la casa è vuota** (spuntato di default) rende una persona vista un allarme critico quando tutte le persone di Home Assistant sono fuori, o quando l'allarme è inserito fuori casa.

### 6.15 Elettrodomestici

![La stampante 3D posata su uno scaffale del garage, con il tempo che le resta](../images/demo-imprimante-vue.jpg)

Gli **elettrodomestici** sono le macchine che lavorano da sole: una **stampante 3D**, una **lavatrice**, una **lavastoviglie**. Ognuna è un piccolo modello posato a terra — spento a riposo, acceso in funzione, animato al lavoro — con il tempo rimanente scritto sopra.

1. *Aggiungi una stampante 3D* (o una lavatrice, o una lavastoviglie), poi **Posare a terra**: toccate il pavimento dove si trova la macchina. **Rotazione** sceglie da che parte guarda, ed **Elevazione** la solleva rispetto a quel pavimento — una stampante su un mobile, una lavatrice su uno zoccolo.
2. Collegate ciò che dice: **Stato**, **Avanzamento**, **Tempo rimanente** e **Anomalia**. Per una stampante, *Trova le entità* le compila a partire da una qualsiasi di esse — Moonraker, OctoPrint, Bambu Lab e PrusaLink nominano le loro in base alla stampante, quindi una sola basta. **Il tempo rimanente è in** forza i secondi o i minuti quando il sensore dà un numero nudo.
3. **Telecamere che la guardano**: una o più entità telecamera, mostrate nella finestra che apre un tocco sulla macchina, insieme allo stato, all'avanzamento e al tempo rimanente.

Durante il lavoro il modello si anima: la testa di stampa attraversa il suo portale e il portale sale con la stampa, il cesto della lavatrice gira dietro il suo vetro. In caso di anomalia la macchina lampeggia in rosso e un pittogramma di avvertimento si erge sopra.

Per una stampante, **Immagine del pezzo** è la miniatura prodotta dallo slicer (la telecamera miniatura di Moonraker, l'immagine di copertina di Bambu Lab). Il suo contorno viene letto e alzato in 3D sul piano, e cresce con la stampa. A stampa finita il pezzo brilla di verde; se ne va da solo dopo **Il pezzo finito resta**, quando parte la stampa successiva, o quando lo toccate — allora si solleva, fa un giro su sé stesso e scompare.

![La finestra che apre un tocco sulla stampante: stato, avanzamento e tempo restante](../images/demo-imprimante-fenetre.jpg)

![La lavatrice al lavoro in lavanderia](../images/demo-lave-linge.jpg)

![La lavastoviglie al lavoro in cucina](../images/demo-lave-vaisselle.jpg)

### 6.16 Veicoli

![L'auto fuori per la giornata: il suo contorno nel garage, la sua distanza e la sua pastiglia sul bordo della vista](../images/demo-voiture-sortie.jpg)

I **veicoli** sono le auto della casa, disegnate dove dormono: nel garage, sul vialetto. Ognuna è un piccolo modello ricavato da una **sagoma** del catalogo (citycar, compatta, berlina, station wagon, SUV, coupé, cabriolet), con il suo colore.

1. *Aggiungi un veicolo*, poi scegliete **una** delle sue entità (il suo tracker, il livello del carburante…): le altre vengono cercate sullo stesso dispositivo — presenza, anomalia, carburante o batteria, luci, chiusura, tetto, immagine —, insieme al nome e alla sagoma. Le entità di **BavarianData** (BMW) sono riconosciute dal nome; quelle di qualsiasi altra integrazione, dal tipo. *Trova le sue entità* lo rifà in qualsiasi momento, senza toccare ciò che è già compilato.
2. **Parcheggia**: toccate il posto dell'auto quando è a casa. **Rotazione** la orienta, **Altezza** la alza o la abbassa (una soletta, una rampa che il terreno non conosce). In una stanza poggia sul pavimento e si nasconde con il suo livello; fuori segue il terreno. Finché la sezione è aperta, trascinate l'auto nella vista per spostarla; la sua sagoma si sceglie dalla miniatura.
3. **Colore**: quello che l'auto annuncia (la vernice fornita da BavarianData), altrimenti quello della sagoma — o il vostro. **Avviso sotto** fissa il livello sotto il quale il serbatoio è basso (15 % o 8 L per impostazione predefinita, secondo l'unità del sensore), e **Pittogramma** impone la pompa o la batteria.

Con l'auto **fuori** (il suo tracker ha lasciato la zona *home*), il modello lascia il posto al suo **contorno** tratteggiato, con la distanza e il tempo trascorso dalla partenza, e una **pastiglia** si posa sul bordo della vista, dal lato in cui si trova l'auto. In caso di **anomalia**, la carrozzeria lampeggia in rosso sotto un triangolo di avviso e l'anomalia conta nel badge degli allarmi; quando il **serbatoio** (o la batteria) scende sotto la soglia, un pittogramma arancione lampeggia. Con l'auto fuori, questi segni restano sul suo contorno e sulla sua pastiglia. Le luci si accendono con quelle dell'auto, e la capote di una cabriolet si ripiega quando è aperta. Un tocco sull'auto o sulla sua pastiglia apre la sua finestra: dov'è, cosa segnala, il suo livello, la sua chiusura.

![L'auto segnala un'anomalia e il suo serbatoio è basso](../images/demo-voiture-alerte.jpg)

### 6.17 Mobili e oggetti

Oltre ai mobili della planimetria, gli oggetti del [catalogo della casa](https://github.com/Elwinmage/house-catalog) (sedute, tavoli, letti, contenitori, mobili da cucina, elettrodomestici, bagno, decorazione, arredo da giardino) si posano dove si vuole, su un pavimento o fuori sul terreno.

- **Aggiungere un oggetto**: sceglierlo nell’elenco di immagini (la ricerca accetta i nomi in tutte le lingue, *sedia*, *cucina*…), poi fare clic su un pavimento o sul terreno dove va.
- **Spostarlo**: con la sezione aperta, trascinarlo nella vista; un tocco lo apre nel pannello. **Copia** ne posa un altro uguale (una fila di sedie).
- **Dimensioni e rotazione**: ogni lato in cm (*Dimensioni del catalogo* torna alle sue), la rotazione in gradi.
- **Materiali**: le parti di uno stesso colore formano un materiale (il legno delle gambe, il tessuto della seduta…); ognuno prende un colore a scelta e/o una texture della sezione `materials` del catalogo (legni, tessuti, pelli, pietre, metalli…). Un colore tinge la texture: un velluto in ogni colore. ↺ torna al catalogo.
- **Entità collegata** (facoltativa): un tocco sull’oggetto apre allora la finestra dell’entità, o la commuta; quando è accesa, l’oggetto si illumina del colore della sua luce (lampada, televisore…).
- Un oggetto la cui voce ha lasciato il catalogo è disegnato come una scatola grigia, e la sua finestra lo segnala.

Gli oggetti del catalogo sostituiscono anche i mobili di una planimetria Sweet Home 3D il cui nome contiene una delle loro parole chiave, quando la planimetria li disegna come scatole (§ 6.12).

### 6.18 Oggetti seguiti

Gli **oggetti** che si portano con sé, segnati nella stanza in cui si trovano. *Trova gli oggetti seguiti* aggiunge ogni `person.*` di Home Assistant con il sensore di stanza del suo telefono, e ogni dispositivo seguito da **Bermuda** (`sensor.<dispositivo>_area`: telefono, orologio, tag…), indovinando cosa sia dal nome. Per ognuno: **Persona o tracker** (facoltativo; fuori casa l'oggetto non è mostrato), **Sensore della stanza** (il suo stato è il nome o l'id di un'area, o di una stanza della pianta; senza, si legge l'attributo `area` dell'entità), **Oggetto** (telefono, chiavi, orologio, tag, portafoglio, borsa — disegno e icona), un **colore** e **Fai squillare** (vedi sotto). La riga di ogni oggetto dice dove la vista lo mette in questo momento.

### 6.19 Oggetti da ritrovare

Ciò che la ricerca può trovare e far suonare: un tag sulle chiavi, un telecomando, un telefono. **Entità**: il suo tracker o un'entità dell'area dove si trova; la sua stanza è quella dell'area, altrimenti quella indicata dai suoi attributi (Bermuda, ESPresense).

**Fai suonare**, per una persona o un oggetto:
- **Telefono Android**: l'app Companion regola il volume degli allarmi, poi pronuncia il **messaggio** sul canale degli allarmi al massimo, anche in silenzioso — come l'automazione `command_volume_level` + `TTS`.
- **iPhone**: una notifica critica, che suona anche in silenzioso.
- **Un servizio di notifica**: gli viene inviato il messaggio.
- **Uno script, un pulsante, una sirena…**: uno script riceve il messaggio nella variabile `message`, un pulsante viene premuto, il resto acceso.

### 6.20 Flusso di energia

I sensori di potenza dello schema (W o kW): sole, rete (+ prelievo, − immissione), batteria (+ scarica, − carica), casa e carica della batteria. Quelli della dashboard Energia sono presi da soli; un sensore scelto qui sostituisce il suo. La casa è calcolata dagli altri quando nessun sensore la indica.

### 6.21 Telecamere: modello e campo visivo

![Telecamere: modello e campo visivo](../images/demo-camera-champ.jpg)

Nella finestra di una telecamera (✎ → *Telecamere*): **Modello** sceglie il suo modello nel catalogo — bullet, dome, turret, campanello, motorizzata, fisheye, o una Reolink RLC-810A, RLC-510A, RLC-520A, Video Doorbell… — e *Trova il modello dal dispositivo* legge il modello noto a Home Assistant. Il modello disegna la telecamera sul suo muro e dà **angolo di visione** e **portata**; entrambi regolabili a mano. **Orientamento** la ruota, **Inclinazione verso il basso** abbassa lo sguardo. *Disegna il campo visivo* lo pone davanti: azzurro, rosso e pulsante finché vede qualcosa. Oltre a **Persona** e **Auto**, *Altri rilevamenti* prende camion, moto, bici, cane, gatto, uccello, animale, pacco. Fuori dall'editor, il campo visivo è disegnato solo mentre la telecamera vede qualcosa: il resto del tempo appare solo la telecamera.

### 6.22 Frigoriferi e congelatori

Posizionato dal catalogo come ogni oggetto (✎ → *Oggetti*: frigorifero, frigorifero americano, congelatore verticale, congelatori a pozzetto in tre misure, cantinetta), un frigorifero ha un **controllo**: il suo **sensore della porta** apre la porta (o alza il coperchio) nella vista, e scatta un **allarme** quando la porta resta aperta oltre il ritardo o la **temperatura** supera la soglia (quella del catalogo per default: 8 °C un frigo, −15 °C un congelatore). In allarme lampeggia in rosso, un segno dice perché, e l'allarme conta nel badge. Gli apparecchi (✎ → *Apparecchi*) comprendono anche **asciugatrice** e **forno**, e un alone sul pavimento mostra una macchina al lavoro.

### 6.23 Animali

Il gatto, il cane: *Aggiungi un animale*, il suo **nome**, la sua **specie** (gatto, cane, altro animale) e il suo **colore**. L'animale è segnato dove una telecamera l'ha visto per l'ultima volta, al centro di ciò che guarda a terra, con da quanto tempo: per un gatto il rilevatore di gatti della telecamera (Frigate: `cat`), altrimenti il suo rilevatore di animali (Reolink: `animal`); lo stesso per un cane. **Telecamere che possono vederlo** limita la ricerca ad alcune telecamere (il gatto del vicino passa davanti al cancello…). L'ora è quella in cui il rilevatore ha smesso di vederlo, o adesso se lo vede ancora.

### 6.24 Telecamere: posizione dei rilevamenti Frigate

Nella finestra di una telecamera, *Posizione sulla pianta (Frigate)*: il **nome della telecamera in Frigate** (quello dell’entità per impostazione predefinita), la **dimensione dell’immagine di rilevamento** quando l’integrazione non la trova, e **Calibra**: si apre l’immagine della telecamera, clicca **4 punti a terra** ben distribuiti (gli angoli di una terrazza, di una lastra, il piede di un cancello…), poi **gli stessi 4 punti sulla pianta**. I rilevamenti cadono allora al loro posto, anche con una grandangolare inclinata. *Cancella la calibrazione* torna alla stima dall’orientamento.

### 6.25 Radar di presenza

Un radar mmWave che segue più bersagli (HLK-LD2450, Aqara FP2, Everything Presence…): *Aggiungi un radar*, posizionalo sulla sua parete come una telecamera — rivolto verso la stanza — e scegli il sensore **X** del suo primo bersaglio; gli altri (Y, bersagli 2 e 3) vengono trovati dal nome. Le distanze in mm o cm sono riconosciute; *Inverti sinistra e destra* corregge un radar montato al contrario. Ogni bersaglio è un puntino che si muove nella stanza; `show_radar: false` li nasconde.

### 6.26 Telecamera su uno schermo

Un televisore, uno schermo o un tablet posizionati dal catalogo (✎ → *Oggetti*) possono mostrare l’**immagine di una telecamera**: *Telecamera sullo schermo*, la telecamera e quando mostrarla — sempre, o **quando un sensore scatta** (il campanello, un rilevatore di movimento) e per quanti secondi. L’immagine è aggiornata ogni due secondi, un punto rosso lampeggia nell’angolo.

### 6.27 Simulazione di presenza

L’integrazione crea un interruttore **Simulazione di presenza**. Acceso, e finché **non c’è nessuno** (tutte le persone di Home Assistant fuori, o l’allarme inserito in assenza o vacanza — o sempre se scelto), ogni minuto riporta le **luci e tapparelle scelte** allo stato che avevano **7 giorni fa** (da 1 a 28), letto dalla cronologia, con uno scarto casuale di qualche minuto, diverso ogni giorno. Sono luci, interruttori, ventilatori, booleani e tapparelle; nulla viene toccato se è già come deve. La sezione *Simulazione di presenza* dell’editor li sceglie (*Aggiungi quelli della pianta* prende le luci e tapparelle posizionate), accende o spegne l’interruttore, e *Vedi la giornata ripetuta* avvia il ritorno nel tempo sulla giornata che sarà ripetuta. Poiché lo fa l’integrazione, la scheda non deve essere aperta; l’interruttore può anche essere acceso da un’automazione.

### 6.28 Prezzo dell’elettricità

In ✎ → *Flusso di energia*: il **sensore di prezzo** (€/kWh; i suoi prezzi a venire sono letti nei suoi attributi quando ne ha: Nordpool, Octopus, EPEX Spot, Tibber…), i **colori Tempo** di oggi e domani (integrazione RTE Tempo: blu, bianco, rosso) e le **fasce fuori punta**: un sensore acceso durante esse, o orari come `22:00-06:00, 12:00-14:00`.

### 6.29 Bluetooth

La sezione *Bluetooth* elenca ogni scanner con il suo stato: **attivo**, **muto** (niente sentito da 5 minuti), **disattivato** — l’impostazione predefinita di uno Shelly in Home Assistant: *Attiva (passivo)* lo imposta senza passare dalle sue opzioni, il passivo basta —, impostato ma **non attivo**, firmware troppo vecchio o **Gen1** (niente Bluetooth). Dice anche dove si trova: posizionato (dove è posizionata una delle entità del suo dispositivo), al centro della stanza della sua area, o non posizionato; 📍 lo posiziona a mano. *Segnale a 1 m* e *Attenuazione dei muri* regolano la conversione del segnale in distanza: se gli oggetti sembrano troppo lontani dagli scanner, abbassate l’attenuazione.

### 6.30 Feste

La sezione *Feste* attiva o toglie ogni festa e ne imposta date e decorazioni; 👁 *Mostra* la fa vedere subito. I posti sono trovati dal piano, vicino alla porta che mostra la prima vista: 📍 *Posiziona* mette altrove l'albero o il pupazzo di neve. *Le luci seguono* le collega a una luce o a una presa reali.

![La sezione Feste](../images/demo-fete-editeur.jpg)

Le vostre decorazioni si mettono da ✎ → *Mobili e oggetti* (albero, regali, pupazzo di neve, renna luminosa, zucca, cestino di uova): appaiono solo durante la loro festa, e sempre finché quella sezione è aperta.

Un'automazione può avviare una festa quando vuole sulle schede aperte: `event` vale `fireworks`, `christmas`, `halloween` o `easter`, `duration` è in secondi, `config_entry_id` la limita a un'abitazione.

```yaml
action: house_view.play_event
data:
  event: fireworks
  duration: 60
```

## 7. La configurazione (⚙)

![La configurazione](../images/33-configuration.jpg)

- **Demo**: vedi [La modalità demo](#9-la-modalità-demo).
- **Pianta** e **terreno**: vedi [la prima messa in opera](#4-prima-messa-in-opera-la-pianta-e-il-terreno).
- **GitHub backup**: impostate un repository **privato** nelle opzioni dell'integrazione (*Impostazioni → Dispositivi e servizi → House View → Configura → backup su GitHub*: repository `proprietario/nome`, token *fine-grained* con *Contents: read and write*, ramo, cartella), poi *Back up to GitHub* / *Restore from GitHub*. Un repository pubblico viene rifiutato: conterrebbe la pianta della vostra casa. Sopra i due pulsanti, **Salvato in Home Assistant** elenca ciò che l'integrazione detiene (pianta, terreno, modifiche, foto aerea) con la data dell'ultima scrittura: il backup può inviare solo ciò che è elencato lì, e il suo messaggio dice cosa è stato scritto, cosa era già aggiornato, cosa non è salvato qui e cosa GitHub ha rifiutato. Le modifiche ancora in sospeso vengono salvate prima del backup.
- **Edit protection**: si può chiedere una password prima di aprire l'editor e la configurazione (opzioni dell'integrazione → protezione della modifica). La scheda la richiede dopo 10 minuti senza modifiche; il pulsante 🔒 blocca subito. Guardare la vista, zoomare, comandare le luci o l'aspirapolvere restano liberi.
- **Edits file**: esportare o importare tutte le vostre modifiche (entità, irrigazione, recinzioni…) in un file JSON. *Export the corrected terrain* salva inoltre il rilievo come lo mostra la vista, con le correzioni del suolo applicate, in un file di terreno per un altro strumento: le correzioni restano nelle modifiche, quindi non ricaricatelo come terreno di questa casa.

## 8. Più abitazioni

Una casa per le vacanze, uno chalet… Ogni abitazione è una **voce** dell'integrazione, con la propria pianta, il proprio terreno e le proprie modifiche.

1. *Impostazioni → Dispositivi e servizi → House View → Aggiungi voce*.
2. Datele un nome (diverso dagli altri) e la sua posizione.
3. Nella scheda (editor visuale), scegliete l'**abitazione** mostrata: l'elenco compare appena ce ne sono due. In YAML: `home: <id della voce>`.
4. Importate la sua pianta e scaricate il suo terreno come nel [capitolo 4](#4-prima-messa-in-opera-la-pianta-e-il-terreno).

Eliminare una voce elimina i suoi documenti; le altre abitazioni non vengono toccate.

## 9. La modalità demo

Per filmare o presentare la vista **senza mostrare la vostra casa né la vostra posizione**.

La demo è **nascosta per impostazione predefinita**. Attivatela prima: *Impostazioni → Dispositivi e servizi → House View → Configura → Demo*, deselezionate *Nascondi la demo*; la sezione **Demo** compare allora in ⚙.

1. ⚙ → **Demo** → *Load the demo*: viene aggiunta un'abitazione «Démo», con una posizione fittizia (45° N); le vostre abitazioni non vengono toccate. Parte **vuota e piatta**, per essere filmata dall'inizio.

   ![L'abitazione dimostrativa, vuota](../images/03-demo-chargee.jpg)

2. Importate `demo-maison.sh3d` (*Download demo-maison.sh3d* in ⚙) con *Import a plan*.
3. *Fetch the terrain*: lo scaricamento passa per i suoi passaggi e porta un terreno fittizio su tre terrazze (frutteto, casa, giardino con piscina e laghetto), senza alcun accesso alla rete.

Le entità della demo sono **simulate dalla scheda**: niente viene creato in Home Assistant e niente della vostra casa compare. Uno **scenario della giornata** (1 h ogni 2 s) anima la casa: tapparelle aperte al mattino, irrigazione all'alba, aspirapolvere in mattinata, robot della piscina nel pomeriggio, finestre aperte per arieggiare, perdita d'acqua prima di cena, luci accese e tapparelle chiuse la sera. I pannelli solari producono seguendo il sole, la lavatrice gira al mattino, la lavastoviglie dopo pranzo e la stampante 3D del garage nel pomeriggio.

Il pulsante **🎬 Demo** (menu ⋮) mette in pausa lo scenario, regola l'ora e fa scattare un evento a mano (tapparelle, luci, aspirapolvere, irrigazione, robot della piscina, perdita, fumo, finestra dimenticata). Un tocco su un'entità simulata la commuta; il cambiamento dura fino al movimento successivo dello scenario.

![Il pannello della demo](../images/31-demo-panneau.jpg)

*Reset the demo* la riporta come consegnata; *Leave the demo* torna alla vostra abitazione. L'abitazione Démo si elimina come qualsiasi altra voce dell'integrazione.

## 10. Opzioni della scheda

Si regolano nell'editor visuale della scheda (plancia in modalità modifica → *Modifica* sulla scheda), per sezioni.

| Opzione | Funzione | Predefinito |
|---|---|---|
| `home` | Abitazione mostrata (più abitazioni) | la prima |
| `mode` | `live` (tempo reale) o `simulation` (cursori di ora, data e meteo) | `live` |
| `weather_entity` | Entità meteo | — |
| `rain_entity` | Rilevatore di pioggia o sensore di intensità di pioggia (mm/h) | — |
| `wind_speed_entity`, `wind_bearing_entity` | Sensori di vento propri | — |
| `temperature_entity` | Termometro esterno: sostituisce la temperatura dell'entità meteo e dice se le vasche gelano | — |
| `view` | Vista iniziale (il suo identificatore o il suo nome) | — |
| `show_views`, `show_levels` | Pulsanti delle viste, dei livelli | sì |
| `show_entities` | Entità posizionate | sì |
| `show_alarms` | Distintivo d'allarme | sì |
| `show_airing` | Avvisi di aerazione sulle finestre (Window Airing) | sì |
| `show_alarm_banner`, `room_alarm_blink` | Banner di un nuovo allarme; pavimento di una stanza in allarme che lampeggia in rosso | sì |
| `co2_alarm` | Un sensore di CO2 sopra questo livello è un allarme critico (0: mai). | 1500 |
| `room_panel`, `room_power_domains` | Pannello della stanza inquadrata; cosa comanda il suo pulsante | sì, `light` |
| `show_people` | Oggetti seguiti (telefoni, chiavi…) e animali | sì |
| `show_frigate` | Persone e animali visti da Frigate, al loro posto sulla pianta (telecamere calibrate) | sì |
| `show_radar` | Bersagli dei radar di presenza | sì |
| `show_ble` | Oggetti da ritrovare localizzati dagli scanner Bluetooth (Shelly, proxy) | sì |
| `show_festive` | Decorazioni delle feste: Natale, Halloween, Pasqua, fuochi d'artificio | sì |
| `kiosk_idle`, `kiosk_orbit` | Tablet a parete: torna alla vista dopo tanti secondi senza tocchi (0: mai); poi ruota intorno alla casa | 0, no |
| `night_dim`, `night_from`, `night_to` | Scurisci di notte (%), dal tramonto all'alba o tra i due orari | 0 |
| `tap_action` | Tocco su una stanza: `zoom`, `toggle_lights`, `none` | `zoom` |
| `movable_camera` | Telecamera mobile | sì |
| `touch_gestures` | Gesti su schermo tattile: `orbit` (un dito ruota, due dita spostano e ingrandiscono), `map` (un dito sposta, due dita ingrandiscono, ruotano e inclinano) | `orbit` |
| `height`, `min_height` | Altezza della scheda (`fill`, `aspect`, in px o `vh`) | `fill`, 320 |
| `fps_cap` | Massimo di immagini al secondo (tablet a parete) | 30 |
| `quality` | Qualità dell'immagine: `auto` (più leggera mentre la telecamera si muove se lo schermo non tiene il passo), `low` (schermo poco potente), `high` (mai alleggerita) | `auto` |
| `keep_scene` | Minuti durante i quali la scena resta pronta quando la scheda esce dallo schermo (0: liberata subito) | 10 |
| `auto_reload` | Ricaricare la pagina da sola quando la scheda viene aggiornata, appena nessuno la usa (schermo a parete); altrimenti lo propone un pulsante | `false` |
| `year_seconds` | Durata di «Simulate a year» (da 5 a 60 s) | 10 |
| `toolbar_buttons` | Strumenti che restano nella barra (`find`, `voice`, `energy`, `replay`, `summary`, `network`, `guest`, `preview`, `year`, `camera`, `sim`, `edit`, `setup`) | nessuno |
| `hide_menu` | Nascondere il menu ⋮ a chi non è amministratore | no |
| `adaptive_resolution` | Misura la fluidità e abbassa la risoluzione dell'immagine ferma quando lo schermo non regge (non con `quality: high`) | sì |
| `max_pixel_ratio` | Tetto di risoluzione, in pixel per pixel dello schermo (es. `0.75` su un tablet a parete) | schermo |
| `show_fps` | Fluidità, risoluzione e identificativo del browser in un angolo della vista | no |
| `allow_edit` | `false`: né editor ✎ né configurazione ⚙, neanche per gli amministratori: la vista si può solo usare | sì |
| `hidden_tools` | Strumenti tolti dalla barra e dal menu ⋮ (`find`, `voice`, `energy`, `replay`, `summary`, `network`, `guest`, `preview`, `year`, `camera`, `sim`, `demo`, `edit`, `setup`) | nessuno |
| `browsers` | Opzioni per browser: un identificativo, o un modello con `*`, associato alle opzioni che cambia. Un browser si nomina una volta con `?browser_id=<nome>` nell'indirizzo della dashboard, o nell'editor della scheda (che mostra anche le voci applicate); senza nome, si usa l'identificativo di browser_mod o uno generato | nessuno |
| `guest_mode` | Sempre in modalità ospite, senza via d’uscita (tablet della camera degli ospiti) | no |
| `guest_allow` | Cosa può comandare un ospite: `lights`, `covers`, `climate`, `media`, `switches`, `scenes`, `vacuum` | `lights`, `covers`, `climate`, `media`, `scenes` |
| `light_entities` | Limitare le luci prese in considerazione | tutte |
| `vacuum_entity`, `vacuum_poll`, `vacuum_rate`, `vacuum_show_floor`, `vacuum_progress_entity` | Robot aspirapolvere | — |

In modalità **simulazione**, il pannello *Simulation* (menu ⋮) regola l'ora (con riproduzione), la data, il meteo, le nuvole, la pioggia, il vento, la temperatura, la neve e il ghiaccio sulle vasche.

![Il pannello di simulazione](../images/32-simulation.jpg)

## 11. Domande frequenti

**Una stanza resta buia, le sue luci non compaiono.**
Verificate che sia collegata a un'area di Home Assistant ([6.5](#65-stanze--aree-di-home-assistant)) e che le sue luci siano assegnate a quell'area.

**Il sole o le stagioni non corrispondono.**
La bussola della pianta di Sweet Home 3D deve essere regolata (latitudine e nord), e la posizione dell'abitazione deve essere giusta (opzioni della voce House View).

**La casa galleggia o sprofonda nel terreno.**
Ritoccate l'altezza in ⚙ → *Terrain (DTM)*, o rilanciate l'allineamento automatico.

**Un'etichetta non compare.**
Un'etichetta nascosta dal tetto o da un piano non viene mostrata (salvo con *Shown over the roof*), e un'etichetta di stanza compare solo con lo zoom sulla sua stanza. Con l'editor aperto su *Placed entities*, si vedono tutte le etichette del livello (attenuate quando nascoste).

**La mappa del robot non è allineata.**
Con l'integrazione ufficiale Roborock, indicate la base sulla mappa con un tocco, poi regolate la rotazione. Con un estrattore di mappa (Roborock Custom Map, Xiaomi Cloud Map Extractor), scegliete la sua entità: la mappa si posiziona da sola.

**Non c'è la foto aerea sul terreno.**
In ⚙ → *Terrain (DTM)*, verificate che *Aerial photo on the ground* sia spuntata. Se lo scaricamento indica «ground texture unavailable», il motivo tra parentesi viene dal servizio dell'IGN; riprovate più tardi.

**Voglio mostrare la vista senza mostrare la mia casa.**
Usate la [modalità demo](#9-la-modalità-demo).

**La vista va a scatti su un Raspberry Pi o su un tablet a parete.**
Nelle opzioni della scheda, impostate *Rendering quality* (`quality`) su `low` e abbassate `fps_cap`; anche ridurre la risoluzione dello schermo aiuta. Con `auto`, l'immagine si alleggerisce già da sola mentre la telecamera si muove quando lo schermo non tiene il passo, e ritrova tutti i dettagli da ferma.

**La vista si ricarica quando torno da un'altra plancia.**
La scena resta pronta per dieci minuti dopo aver lasciato lo schermo, poi la sua memoria viene liberata: oltre questo tempo viene riletta e ricostruita al ritorno. Aumentate `keep_scene` (in minuti) per tenerla più a lungo.

**Dopo un aggiornamento, la scheda a schermo è quella nuova?**
Sì: la scheda viene sempre caricata con l'impronta del file presente sul server, quindi basta aggiornare il browser (nessuna cache da svuotare). Le pagine rimaste aperte mostrano nella barra un pulsante blu *Nuova versione della scheda*; con l'opzione `auto_reload`, un tablet a parete si ricarica da solo quando nessuno lo usa. Riavviate Home Assistant quando lo chiede dopo un aggiornamento dell'integrazione; una scheda soltanto ricompilata (sviluppo) non ne ha bisogno.

## 12. Riscontri e idee

Ogni segnalazione è preziosa. Quando segnalate un bug, il modulo chiede le versioni della scheda e di Home Assistant, il browser e il tipo di planimetria; uno screenshot e i messaggi della console del browser (F12) permettono di correggerlo molto più in fretta. Le idee e le domande vanno nelle Discussions, dove tutti possono commentarle e votarle.

🐞 [Segnalare un bug](https://github.com/Elwinmage/ha-house-view-component/issues/new?template=bug_report.yml) · 💡 [Proporre una funzionalità](https://github.com/Elwinmage/ha-house-view-component/discussions/new?category=ideas) · 💬 [Fare una domanda o mostrare la vostra casa](https://github.com/Elwinmage/ha-house-view-component/discussions)
