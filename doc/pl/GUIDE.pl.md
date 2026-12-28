# House View: przewodnik po instalacji, konfiguracji i użytkowaniu

House View pokazuje Twój dom w 3D w Home Assistant. Plan narysowany w Sweet Home 3D leży na prawdziwej rzeźbie terenu i jest oświetlony przez słońce w danej chwili. Widok pokazuje też pogodę, pory roku roślinności, światła w każdym pomieszczeniu i stan urządzeń (rolety, okna, robot sprzątający, nawadnianie, basen, alarmy…).

Wszystkie obrazy w tym przewodniku wykonano w **domu demonstracyjnym** dostarczanym z integracją: fikcyjny dom, teren i encje. Pokazują francuski interfejs karty. Karta istnieje po francusku i po angielsku: cytowane niżej napisy karty pochodzą z interfejsu angielskiego, a napisy Home Assistant są po polsku.

![Widok ogólny domu demonstracyjnego](../images/06-vue-generale.jpg)

> [!TIP]
> **Znalazłeś błąd? Masz pomysł?** House View rozwija się dzięki Twoim opiniom.
>
> 🐞 [Zgłoś błąd](https://github.com/Elwinmage/ha-house-view-component/issues/new?template=bug_report.yml) · 💡 [Zaproponuj funkcję](https://github.com/Elwinmage/ha-house-view-component/discussions/new?category=ideas) · 💬 [Zadaj pytanie lub pokaż swój dom](https://github.com/Elwinmage/ha-house-view-component/discussions)

## Spis treści

1. [Czego potrzebujesz](#1-czego-potrzebujesz)
2. [Instalacja](#2-instalacja)
3. [Dodanie karty do pulpitu](#3-dodanie-karty-do-pulpitu)
4. [Pierwsze uruchomienie: plan i teren](#4-pierwsze-uruchomienie-plan-i-teren)
5. [Korzystanie z widoku](#5-korzystanie-z-widoku)
6. [Edytor](#6-edytor)
7. [Konfiguracja (⚙)](#7-konfiguracja-)
8. [Kilka domów](#8-kilka-domów)
9. [Tryb demo](#9-tryb-demo)
10. [Opcje karty](#10-opcje-karty)
11. [Częste pytania](#11-częste-pytania)
12. [Opinie i pomysły](#12-opinie-i-pomysły)

---

## 1. Czego potrzebujesz

- **Home Assistant 2026.3 lub nowszy**. Wymagają go sprzątanie według pomieszczeń i ikona integracji; reszta działa ze starszymi wersjami.
- **Plan domu**. Najpełniejszy jest plan **Sweet Home 3D** (`.sh3d`, zapisany w wersji 5.3 lub nowszej); nadaje się też plik **IFC** (ArchiCAD, Revit, FreeCAD…) lub plan **SVG**, a bez żadnego pliku karta rysuje prosty plan ([4.2](#42-tworzenie-prostego-planu)). W planie Sweet Home 3D liczy się:
  - jeden **poziom na kondygnację** (parter, piętro, piwnica…);
  - **ściany**;
  - **pomieszczenia**, narysowane narzędziem *Utwórz pomieszczenia* i **nazwane**: nazwa łączy je z obszarami Home Assistant;
  - **drzwi i okna** z katalogu (wycinają ściany i mogą być animowane);
  - **kompas** ustawiony na Twoją szerokość geograficzną i na północ (zależą od niego słońce i pory roku);
  - opcjonalnie: meble, światła, drzewa i obiekty ogrodowe (szopa, brama, basen…).
- **Obszary w Home Assistant** dla Twoich pomieszczeń, z przypisanymi światłami, czujnikami i roletami: dzięki temu widok wie, co gdzie pokazać.

Terenu (rzeźba, sąsiednie budynki, drogi, kataster, zdjęcie lotnicze) nie musisz dostarczać: integracja pobiera go sama (zob. [4.4](#44-pobieranie-terenu)).

## 2. Instalacja

### 2.1 Instalacja integracji

**Z Marketplace** (zalecane): House View jest w jego katalogu, nie trzeba dodawać żadnego repozytorium.

1. Otwórz repozytorium w Marketplace tym przyciskiem: [![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Elwinmage&repository=ha-house-view-component&category=integration), albo wyszukaj **House View** w *Ustawienia → Marketplace*.
2. Kliknij „Zainstaluj”.

W Home Assistant starszym niż 2026.11 te same kroki działają w HACS; potem uruchom ponownie Home Assistant.

**Ręcznie**: rozpakuj `house_view.zip` z najnowszego wydania (zawiera zbudowaną kartę) do `config/custom_components/house_view/`, a potem uruchom ponownie.

> Karta (plik JavaScript) jest dostarczana z integracją i ładuje się sama na wszystkich pulpitach: **nie trzeba ręcznie dodawać zasobu Lovelace**.

### 2.2 Dodanie domu

1. *Ustawienia → Urządzenia oraz usługi → Dodaj integrację →* **House View**.
2. Nadaj domowi **nazwę** (na przykład „Dom”) i sprawdź jego **lokalizację** na mapie: domyślnie jest to lokalizacja Home Assistant. W razie potrzeby przesuń znacznik na dom: służy do słońca, pór roku i pobierania terenu.
3. Zatwierdź.

Każdy dom to wpis integracji; drugi dom opisuje rozdział [Kilka domów](#8-kilka-domów).

## 3. Dodanie karty do pulpitu

1. Otwórz pulpit, włącz tryb edycji, *Dodaj kartę*, a następnie wyszukaj **House View**.
2. Opcje ustawia się w edytorze wizualnym karty (zob. [Opcje karty](#10-opcje-karty)). Na początek przydatna jest tylko encja pogody.

W YAML wystarczy:

```yaml
type: custom:house-view-card
weather_entity: weather.dom
```

**Aby była duża**, umieść kartę w widoku typu **Sekcje** i ustaw ją na **pełną szerokość**: w edytorze karty, karta *Układ*, włącz pełną szerokość. Z opcją `height: fill` (domyślną) zajmuje wtedy całą dostępną szerokość i wysokość. Widok typu *Panel* (jedna karta) również daje pełny ekran.

Dopóki nie zaimportowano planu, karta pokazuje komunikat i przycisk **⚙ Setup** (widoczny tylko dla administratorów).

![Pusta karta przed importem planu](../images/01-carte-vide.jpg)

## 4. Pierwsze uruchomienie: plan i teren

Otwórz ⚙ **Setup** (przycisk pustej karty albo **menu ⋮ → Setup**).

![Panel konfiguracji pustej karty](../images/02-configuration-vide.jpg)

### 4.1 Import planu

W sekcji **Plan of the house** kliknij *Import a plan* i wybierz plik: Sweet Home 3D (`.sh3d`), IFC (`.ifc`) lub SVG (`.svg`). Plan jest odczytywany w przeglądarce (zachowana zostaje tylko struktura: poziomy, ściany, pomieszczenia, otwory, światła, meble, roślinność), a **raport** wymienia, co znaleziono, z ewentualnymi uwagami (poziom bez pomieszczeń, nieustawiony kompas…).

![Zaimportowany plan i jego raport](../images/04-plan-importe.jpg)

Dom od razu pojawia się na płaskim gruncie. Meble są rysowane z ich **własnymi modelami 3D** z pliku Sweet Home 3D (odchudzonymi, jeden kolor na materiał, średni kolor tekstury); pole *Furniture drawn with the 3D models of the plan* przywraca proste kształty. Mebel z modelem w innym formacie niż OBJ zostaje prostopadłościanem lub obiektem katalogu o tej samej nazwie.

> **Wskazówka**: jeśli pomieszczenie nie ma obszaru Home Assistant o tej samej nazwie, konfiguracja to zgłasza. Możesz je połączyć ręcznie w edytorze ([6.5](#65-pomieszczenia--obszary-home-assistant)).

**Formaty**:

- **Sweet Home 3D**: poziomy, ściany, pomieszczenia, drzwi i okna, światła, meble i roślinność.
- **IFC** (eksportowany z ArchiCAD, Revit, FreeCAD, BlenderBIM…): kondygnacje stają się poziomami, a przestrzenie (`IfcSpace`) pomieszczeniami, wraz ze ścianami, drzwiami i oknami. Pamiętaj o eksporcie przestrzeni: bez nich nie ma pomieszczeń, a więc ani świateł, ani połączenia z obszarami.
- **SVG** (plan rysowany dla ha-floorplan lub w Inkscape): każdy zamknięty kształt z nazwą (jego id, etykieta Inkscape lub `<title>`) to pomieszczenie; id `area.salon` daje „Salon”. Warstwy Inkscape zawierające pomieszczenia stają się poziomami. Popraw **skalę** (*Scale: SVG units per meter*), jeśli podany rozmiar się nie zgadza. SVG złożony z prostokątów otwiera się w prostym planie, aby dodać drzwi i okna.
- **NeonPlan 3D** (beta, `.json`): plik z *Eksportuj plan* w NeonPlan, jego pełna kopia zapasowa (plan główny) lub prosty format importu. Przejmowane są piętra, pomieszczenia z obszarem, ścianki działowe, drzwi i okna z czujnikami (kontaktron, roleta), lampy powiązane ze światłem, meble (obiekty katalogu, jeśli istnieją), kamery i inne umieszczone urządzenia; nie są przejmowane strefy zewnętrzne ani dach z sekcji. Ponowny import zastępuje to, co dodał poprzedni, pozostałe zmiany zostają. W drugą stronę *Eksportuj do NeonPlan* daje plik do wczytania w NeonPlan przez *Kopia zapasowa → Importuj…* (z encjami), a *Eksportuj do formatu importu NeonPlan* prosty format bez encji. Teren, ogród, basen, pojazdy i panele słoneczne zostają w widoku.

W planie IFC, SVG lub prostym każde pomieszczenie dostaje lampę sufitową zapalaną przez światła jego obszaru.

### 4.2 Tworzenie prostego planu

Nie masz planu? *Create a simple plan* (w sekcji **Plan of the house**) otwiera edytor prostokątnych pomieszczeń; widok 3D aktualizuje się za nim.

![Prosty plan: pomieszczenia, drzwi i okna, a za nimi widok 3D](../images/35-plan-simple.jpg)

- **Pomieszczenia**: *＋ Room* dodaje pomieszczenie obok poprzedniego, nazwane według jeszcze nieużytego obszaru Home Assistant. Przeciągnij pomieszczenie, aby je przesunąć, a jego uchwyty, aby zmienić rozmiar: krawędzie przyklejają się do sąsiednich pomieszczeń, które dzielą wtedy ścianę. Pola wybranego pomieszczenia ustawiają jego nazwę, **obszar HA**, szerokość, głębokość i położenie.
- **Drzwi i okna**: wybierz *＋ Window*, *＋ Patio door* lub *＋ Door*, a potem kliknij ścianę pomieszczenia, na której ma się znaleźć. Przeciągnij je wzdłuż ściany i ustaw szerokość, wysokość i wysokość parapetu.
- **Poziomy**: *＋ Level* dodaje kondygnację kopiującą obrys pomieszczeń poniżej, do przemianowania i ponownego podziału; wysokość ustawia się dla każdego poziomu. Obrys poziomu poniżej pozostaje widoczny jako linia przerywana.
- **Dach i orientacja**: dach automatyczny, dwuspadowy lub płaski; kąt północy (dopasowanie do terenu poprawia go później).

Plan zapisuje się sam i otwiera ponownie przyciskiem *Edit the simple plan*. Prosty plan zastępuje zaimportowany plan po potwierdzeniu; umieszczone encje, nawadnianie, ogrodzenia… zostają zachowane. **Ctrl+Z** i strzałki **↶ ↷** u góry panelu cofają i ponawiają zmiany planu.

### 4.3 Start od mapy robota

Jeśli robot sprzątający zmapował dom, a ekstraktor map (Xiaomi Cloud Map Extractor, Roborock Custom Map…) podaje jego pomieszczenia (atrybut `rooms`), przycisk *Plan from the robot's map* tworzy prosty plan z tymi pomieszczeniami, w ich rozmiarze i miejscu. To przybliżone prostokąty, i tylko z poziomu robota: dopasuj je, a potem dodaj drzwi, okna i inne poziomy w prostym planie.

### 4.4 Pobieranie terenu

Terenu nie trzeba ani mierzyć, ani rysować: integracja pobiera go z publicznych, bezpłatnych danych, zebranych z samolotów (skaning laserowy LiDAR i zdjęcia lotnicze IGN we Francji, otwarte pomiary LiDAR wielu krajów) lub z satelitów (światowy model Copernicus 30 m).

![Ogród na zboczu odtworzony w karcie: mury oporowe, schody, tarasy, podjazd, ogrodzenia i bramy, basen, staw i zraszacze, na prawdziwej rzeźbie terenu](../images/vitrine.jpg)

W sekcji **Terrain (DTM)**:

1. **Source**: *Automatic (by country)* wybiera usługi IGN we Francji, a gdzie indziej otwarte dane światowe (Mapterhorn dla rzeźby, OpenStreetMap dla budynków i dróg).
2. **Szerokość / długość**: przejęte z lokalizacji domu, czyli z konfiguracji Home Assistant (*Ustawienia → System → Ogólne*), chyba że zmieniono ją przy dodawaniu domu. Można je tu zmienić.
3. **Size**: wielkość terenu wokół domu (domyślnie 120 m).
4. Opcje (Francja): model powierzchni (drzewa i automatyczne dopasowanie), budynki, drogi i kataster, zdjęcie lotnicze lub mapa IGN na gruncie; dopasowanie do najbliższego budynku (lokalizacja w Home Assistant bywa przybliżona).
5. Kliknij **Fetch the terrain**. Kroki pojawiają się pod formularzem (lokalizacja, rzeźba, powierzchnia, budynki i drogi, zdjęcie).

![Pobieranie terenu](../images/05-terrain-recuperation.jpg)

Na koniec plan jest **automatycznie dopasowany** do terenu (obrót, przesunięcie, wysokość), znalezione drzewa zostają posadzone, a rzeźba, drogi i zdjęcie się pojawiają.

Możesz też wczytać plik terenu (*Load a terrain .json*) albo ręcznie poprawić dopasowanie (obrót, przesunięcie, wysokość) w tej samej sekcji.

Wokół domu teren kończy się na zewnętrznym licu ścian i pozostaje pod podłogami, niezależnie od nadanej mu wysokości: piwnica albo kondygnacja na wpół zagłębiona w zboczu ma pomieszczenia wolne od ziemi, która opiera się o jej ściany. Wynika to z pomieszczeń planu i otaczających je ścian, kondygnacja po kondygnacji; gdy piwnica zajmuje tylko część domu, teren zostaje pod resztą parteru.

## 5. Korzystanie z widoku

![Widok ogólny](../images/06-vue-generale.jpg)

### 5.1 Poruszanie się

- **Przeciągnij**, aby obrócić, **kółko lub uszczypnięcie**, aby powiększyć, **prawy przycisk / dwa palce**, aby przesunąć.
- Powiększenie następuje **tam, gdzie jest wskaźnik, albo między palcami**, a przy przesuwaniu grunt podąża za palcami. Na ekranie dotykowym **przytrzymany palec** przenosi ten punkt na środek widoku.
- Na ekranie dotykowym opcja `touch_gestures: map` zamienia role, jak na mapie: **jeden palec** przesuwa, **dwa palce** przybliżają, obracają (krążąc wokół siebie) i pochylają (przesuwając się razem w górę lub w dół).
- **Widoki** na dole (Widok ogólny, Bez dachu, jeden przekrój na kondygnację, Z góry) ustawiają kamerę. Własne zapisujesz w edytorze ([6.11](#611-drzewa-obiekty-zewnętrzne-i-poprawki-gruntu)).
- **Poziomy** w lewym górnym rogu (Roof, Ground floor, First floor) pokazują lub ukrywają dach i każdą kondygnację; 🌡 koloruje pomieszczenia według temperatury.

![Przyciski poziomów i widoków](../images/34-vues-niveaux.jpg)

| Przekrój parteru | Widok z góry |
|---|---|
| ![Przekrój parteru](../images/07-coupe-rez-de-chaussee.jpg) | ![Widok z góry](../images/08-vue-dessus.jpg) |

### 5.2 Pomieszczenia

- **Dotknięcie pomieszczenia** przybliża je (dach i wyższe kondygnacje znikają). **Drugie dotknięcie** włącza lub wyłącza jego światła. Przycisk **← Room** wraca do poprzedniego widoku.
- Po przybliżeniu pomieszczenia widać tylko **jego encje** (encje widoku ogólnego znikają); robot sprzątający pozostaje widoczny, jeśli tam jest.

![Przybliżenie salonu: wilgotność, CO₂, roleta i telewizor pomieszczenia](../images/09-zoom-sejour.jpg)

### 5.3 Lewa kolumna: panel ogólny

Pod poziomami **panel ogólny** zbiera czujniki i sterowanie całego domu (temperatura na zewnątrz, alarm, pompa, nawadnianie…). Dotknięcie przełącza to, co da się przełączyć, a dla pozostałych otwiera okno szczegółów.

### 5.4 Pasek i menu ⋮

W prawym górnym rogu:

- **plakietka alarmu**: zielona, gdy wszystko w porządku, czerwona z liczbą aktywnych alarmów;
- przycisk dla każdego **robota sprzątającego**;
- menu **⋮**, które zbiera rzadziej używane narzędzia i administrację.

![Menu ⋮](../images/10-menu.jpg)

| Pozycja | Zastosowanie |
|---|---|
| Preview | Wymuszenie pory roku, pogody lub pory dnia |
| Simulate a year | Przewinięcie pór roku całego roku w kilka sekund |
| Lock the camera | Zablokowanie kamery na widokach (ekran ścienny) |
| Simulation | Ustawienia trybu symulacji (gdy karta jest w trybie symulacji) |
| Demo | Panel domu demonstracyjnego |
| Editor ✎ | Rozmieszczanie encji, nawadniania, ogrodzeń… (administratorzy) |
| Setup ⚙ | Plan, teren, kopia zapasowa, ochrona (administratorzy) |

Często używane narzędzia mogą zostać na pasku (opcja *Buttons in the toolbar*), a menu można ukryć przed osobami, które nie są administratorami (opcja *Hide the ⋮ menu*).

### 5.5 Alarmy

Czujniki dymu, gazu, tlenku węgla, wycieku wody, problemu, ciepła, zimna i sabotażu oraz uruchomione centrale alarmowe są wykrywane same. Gdy pojawi się alarm, plakietka robi się czerwona, a **dane pomieszczenie** pokazuje czerwony dzwonek z liczbą alarmów. Dotknięcie otwiera listę; dotknięcie alarmu otwiera jego szczegóły; przekreślony dzwonek go ignoruje.

![Wyciek wody w pralni](../images/13-alarmes.jpg)

### 5.6 Pogoda, słońce i pory roku

- **Słońce** podąża za godziną i datą domu; **cienie** obracają się w ciągu dnia.
- **Pogoda** pochodzi z encji pogody (deszcz, śnieg, burza, mgła, chmury, wiatr). Deszczomierz lub własne czujniki wiatru mogą ją poprawić (zob. opcje).
- **Roślinność** i **trawa** podążają za porami roku klimatu danej szerokości: cztery pory roku w strefie umiarkowanej, długa zima i krótkie lato przy biegunach, pora deszczowa i sucha między zwrotnikami. Na półkuli południowej wszystko jest odwrócone.
- **Preview** (menu ⋮): wymuś porę roku, pogodę lub porę dnia, łącząc je dowolnie; powrót na żywo przez *Preview… ✕* lub po 3 minutach.

| Preview: zima pod śniegiem | Simulate a year: jesień |
|---|---|
| ![Podgląd zimy i śniegu](../images/11-apercu-hiver-neige.jpg) | ![Symulacja roku, jesień](../images/12-annee-automne.jpg) |

**Simulate a year** przewija cały rok (domyślnie 10 s, od 5 do 60 s) od wyświetlanej daty; etykieta pokazuje datę. Na koniec widok wraca do wcześniejszej daty.

<p align="center"><img src="../images/anim-journee.webp" alt="Słońce i cienie" width="290"> <img src="../images/anim-saisons.webp" alt="Pory roku" width="290"> <img src="../images/anim-meteo.webp" alt="Pogoda" width="290"></p>

### 5.7 Światła, rolety i okna

Światła każdego pomieszczenia oświetlają je i jego okna. **Rolety** opuszczają się do swojego rzeczywistego położenia, **okna** się otwierają, **drzwi przesuwne** się przesuwają, **drzwi** obracają się na zawiasach.

**Kliknięcie okna lub drzwi** otwiera lub zamyka ich roletę — w przeciwnym razie silnik otwierający okno albo bramę garażową — a **długie przytrzymanie** (pół sekundy) otwiera okno informacyjne tej encji lub czujnika otwarcia / zamknięcia, gdy nic się nie porusza. Jeśli nie powiązano niczego ruchomego, kliknięcie trafia do pomieszczenia za otworem, które przybliża się jak zwykle.

![Wieczorem: rolety zamknięte, światła włączone](../images/14-soiree-volets-lumieres.jpg)

<p align="center"><img src="../images/anim-lumieres.webp" alt="Światła" width="290"> <img src="../images/anim-volets.webp" alt="Rolety" width="290"> <img src="../images/anim-fenetres.webp" alt="Okna" width="290"></p>

Z integracją [Window Airing](https://github.com/Elwinmage/ha-window-airing) **okno do zamknięcia** miga na czerwono pod czerwonym piktogramem otwartego okna, a okno otwarte podczas deszczu pod piktogramem deszczu; dotknięcie piktogramu otwiera czujnik pomieszczenia tej integracji. Te alerty pozostają poza znacznikiem alarmów.

<p align="center"><img src="../images/anim-aeration.webp" alt="Okno do zamknięcia" width="290"></p>

### 5.8 Robot sprzątający

Dotknięcie przycisku robota otwiera wybór pomieszczeń: wybierz je na planie, potem *Clean* (także *Start*, *Pause*, *Dock*). Podczas sprzątania porusza się robot 3D, bieżące pomieszczenie jest kolorowane wraz z procentem, pomieszczenia oczekujące są lekko zabarwione, skończone pomieszczenie migocze, a pierścień wokół przycisku pokazuje ogólny postęp. Przy błędzie pomieszczenie i robot migają na czerwono. W ustawieniach robota *View the rooms are picked from* przenosi mapę na wybrany widok — na przykład z góry — na czas wyboru, a potem wraca tam, gdzie była.

> **Przed sprzątaniem według pomieszczeń**: karta wysyła robotowi **obszary** Home Assistant wybranych pomieszczeń (akcja `vacuum.clean_area`). Muszą więc istnieć trzy powiązania, inaczej robot odrzuci polecenie, nic nie posprząta albo posprząta złe pomieszczenie:
> 1. pomieszczenia są **zadeklarowane w integracji robota** (nazwane pomieszczenia jego mapy, utworzone w aplikacji producenta i odczytane przez integrację);
> 2. każde z tych pomieszczeń jest **powiązane z obszarem Home Assistant** w ustawieniach encji odkurzacza (*Ustawienia → Urządzenia i usługi*, encja robota, przypisanie jego pomieszczeń do obszarów);
> 3. każde pomieszczenie planu jest **powiązane z tym samym obszarem** (§ 6.5).
>
> Pomieszczenia planu bez obszaru nie można wybrać; pomieszczenie powiązane z obszarem, którego robot nie zna, zostaje odrzucone przez integrację, a jej komunikat pojawia się pod przyciskami.

![Robot w trakcie sprzątania](../images/15-aspirateur.jpg)

<p align="center"><img src="../images/anim-aspirateur.webp" alt="Robot odkurzający" width="440"></p>

### 5.9 Nawadnianie, basen i oczko wodne

Gdy zawór się otwiera, **linie kroplujące** świecą na niebiesko i rośnie mokra plama; **zraszacze** pokazują strumień i sektor. Robot basenowy jeździ po dnie, dopóki jego encja jest aktywna; woda się porusza. Lampy basenu barwią wieczorem wodę, a roleta rozwija się nad wodą; klik ją otwiera lub zamyka.

| Zraszacze o świcie | Basen i oczko wodne |
|---|---|
| ![Zraszacze o świcie](../images/16-arrosage.jpg) | ![Basen i oczko wodne](../images/17-piscine-etang.jpg) |

<p align="center"><img src="../images/anim-arrosage.webp" alt="Podlewanie" width="290"> <img src="../images/anim-piscine.webp" alt="Basen" width="290"> <img src="../images/anim-etang.webp" alt="Staw" width="290"></p>

### 5.10 Mapy pomieszczeń

![Mapy pomieszczeń](../images/demo-cartes-pieces.jpg)

Termometr wśród przycisków poziomów pokazuje **mapę pomieszczeń**: każde dotknięcie przechodzi do następnej wielkości — temperatura, wilgotność, CO₂ — i wraca do zwykłych podłóg. Każde pomieszczenie przyjmuje kolor swojej wartości; legenda w lewej kolumnie podaje skalę. Pomieszczenie bierze czujnik wskazany przez jego obszar Home Assistant, a w razie braku pierwszy czujnik danego rodzaju w obszarze.

### 5.11 Alarmy, które tam prowadzą

![Alarmy, które tam prowadzą](../images/demo-alarme-bandeau.jpg)

Gdy włącza się alarm (dym, wyciek, gaz, włamanie, usterka samochodu, otwarta lodówka…), podłoga jego pomieszczenia **miga na czerwono** i jest liczony na plakietce. **Baner** na środku widoku jest zarezerwowany dla alarmów **krytycznych**: pożar, gaz, tlenek węgla, wyciek wody, upał lub mróz, lodówka albo zamrażarka otwarta lub zbyt ciepła, **CO₂** powyżej `co2_alarm` (domyślnie 1500 ppm, 0 – nigdy), **okno otwarte w deszczu** (deszcz, który pokazuje widok: `weather_entity`, poprawiony przez `rain_entity`), **ktoś widziany przez kamerę, gdy dom jest pusty** (wszyscy poza domem lub alarm uzbrojony w trybie nieobecności) oraz włączony alarm domu. Mówi, co się włączyło, dlaczego i w którym pomieszczeniu. **Przejdź do pomieszczenia** przybliża je; ✓ ukrywa baner (alarm pozostaje policzony na plakietce), ✓✓ ukrywa wszystkie nowe alarmy. Alarm, który włączy się ponownie później, znów pokazuje baner. Opcje `show_alarm_banner` i `room_alarm_blink` wyłączają jedno lub drugie.

### 5.12 Panel pomieszczenia

![Panel pomieszczenia](../images/demo-panneau-piece.jpg)

Po przybliżeniu pomieszczenia powiązanego z obszarem lewa kolumna zawiera jego **panel** na przezroczystym tle: przycisk ⏻ przełącza **całe pomieszczenie** — wyłącza, gdy coś jest włączone, w przeciwnym razie włącza (światła albo to, co wskazuje `room_power_domains`) — a encje obszaru czekają w **zwijanych listach według rodzaju**: światła, przełączniki, rolety, klimat, multimedia, bezpieczeństwo, urządzenia i sceny, czujniki stanu, czujniki. Dotknięcie przełącza, uruchamia scenę lub skrypt, a pozostałym otwiera okno; ⋯ zawsze je otwiera.

### 5.13 Śledzone przedmioty i zwierzęta

![Domownicy](../images/demo-personnes.jpg)

To, co nosi się przy sobie — **telefon**, **klucze** z lokalizatorem, **zegarek**, torba — jest oznaczone małym świecącym przedmiotem nad świetlistym kręgiem, w pomieszczeniu, w którym się znajduje, z nazwą nad nim (✎ → *Śledzone przedmioty*). Nie jest rysowana żadna postać: widok pokazuje to, co zostało znalezione, a nie domniemaną osobę. **Zwierzęta** (✎ → *Zwierzęta*) są oznaczone tam, gdzie kamera widziała je ostatnio — na środku jej pola widzenia — z informacją, jak dawno („Minou · 23 min”); dotknięcie nazwy otwiera tę kamerę.

### 5.14 Gdzie jest…? i polecenia głosowe

![Gdzie jest…? i polecenia głosowe](../images/demo-ou-est.jpg)

🔍 w menu ⋮ (lub na pasku z `toolbar_buttons: [find]`) otwiera **wyszukiwanie**: pomieszczenia, osoby, **rzeczy do odnalezienia** (✎ → *Rzeczy do odnalezienia*: klucze ze znacznikiem, pilot, telefon), umieszczone encje, obiekty, maszyny, samochody i kamery, po nazwie w każdym języku. Wynik przybliża pomieszczenie, a w miejscu pulsuje **żółty pierścień**. To, co może dzwonić, ma 🔔.

🎤 (`voice` w `toolbar_buttons`) otwiera **polecenia głosowe**: mikrofon przeglądarki, jeśli jest (inaczej wpisz). Widok sam wykonuje „pokaż kuchnię”, „gdzie jest Léa?”, „zadzwoń na mój telefon”, w ośmiu językach karty; resztę obsługuje **Assist**, którego odpowiedź pojawia się w oknie.

### 5.15 Cofnięcie w czasie

🕘 w menu ⋮ odtwarza **ostatnie 24 godziny** lub **7 dni**: światła, rolety, drzwi i okna, osoby, alarmy i słońce przyjmują ówczesny stan z historii Home Assistant. Pasek na dole ma suwak, odtwarzanie / pauzę i prędkość (×60, ×600, ×3600). **Zdarzenia** wymienia otwarte drzwi i okna, zamki, alarmy, przyjścia i wyjścia — dotknięcie przechodzi do tej chwili — a **Podczas nieobecności** te z ostatniej nieobecności. W przeszłości nic nie można przełączyć; ✕ wraca do teraz.

### 5.16 Przepływ energii

![Przepływ energii](../images/demo-energie.jpg)

⚡ w menu ⋮ pokazuje **przepływ energii** w rogu widoku: słońce, sieć, baterię i dom, z kreskami biegnącymi wzdłuż tego, co płynie — tym szybciej, im większa moc. Czujniki mocy pochodzą z **panelu Energia** Home Assistant; ✎ → *Przepływ energii* wybiera inne, mówi, czy sieć lub bateria liczą odwrotnie, i czy przepływ pokazuje się po otwarciu.

### 5.17 Tablety ścienne (kiosk)

Sekcja *Tablet ścienny* opcji karty: po **kiosk_idle** sekundach bez dotyku widok opuszcza pomieszczenie i wraca do widoku karty, może **powoli krążyć wokół domu** (`kiosk_orbit`) i jest **przyciemniany w nocy** (`night_dim`, od zachodu do wschodu słońca lub między `night_from` a `night_to`). Dotyk przywraca wszystko.

### 5.18 To, co widzi Frigate

![To, co widzi Frigate](../images/demo-frigate-plan.jpg)

Z [Frigate](https://frigate.video) i MQTT **osoba**, **kot**, **pies** (albo samochód, rower…) widziani przez kamerę umieszczoną na planie pojawiają się **na swoim miejscu**, pod szpilką ze swoją ikoną, ze **śladem** z ostatniej minuty. Integracja nasłuchuje `frigate/events` i odczytuje rozmiar obrazów detekcji z konfiguracji Frigate: nic tam nie trzeba ustawiać. Pozycja pochodzi z dołu ramki wykrycia — tam, gdzie stopy dotykają ziemi: bez kalibracji jest szacowana z kierunku i nachylenia kamery; po **skalibrowaniu** kamery (✎ → *Kamery*, patrz niżej) trafia z dokładnością do kilkudziesięciu centymetrów. Kot widziany przez Frigate umieszcza też zwierzę z ✎ → *Zwierzęta*. `show_frigate: false` je ukrywa.

### 5.19 Podsumowanie dnia i „kiedy…?”

![Podsumowanie dnia i „kiedy…?”](../images/demo-resume-journee.jpg)

📄 w menu ⋮ podsumowuje **ostatnie 24 godziny** z historii: jak długo dom był pusty, kto wyszedł i wrócił i kiedy, alarmy i ich czas trwania, co widziały detektory kamer, otwarte drzwi i okna i ile razy. *Opowiedz to z Assist* każe agentowi konwersacji Home Assistant ująć to w kilku zdaniach (temu z opcji `summary_agent`, jeśli podano). W komendach głosowych „**kiedy** otworzyła się brama garażowa?”, „kiedy wróciła Léa?” dostają odpowiedź z ostatnimi chwilami tygodnia, w ośmiu językach.

### 5.20 Sieć Zigbee

🖧 w menu ⋮ otwiera **sieć**, dwa filtry do zaznaczenia: **Urządzenia offline** zaznacza na czerwono na planie te, które są teraz niedostępne, i wymienia **najbardziej niestabilne** w tygodniu (ile razy padły) — dotknięcie prowadzi do urządzenia; **Siatka i jakość połączeń** rysuje połączenia między urządzeniami, zielone, pomarańczowe lub czerwone według jakości. Połączenia pochodzą z ZHA; z Zigbee2MQTT pokazywana jest tylko jakość odbierana przez każde urządzenie (`linkquality`). Urządzenie stoi tam, gdzie umieszczono jedną z jego encji, w przeciwnym razie na środku pokoju jego obszaru.

### 5.21 Cena prądu

![Cena prądu](../images/demo-prix-tempo.jpg)

Przepływ energii (⚡) pokazuje też **aktualną cenę** i czy jest tania, średnia czy droga (w porównaniu z cenami dnia albo według godzin pozaszczytowych), **kolory Tempo** na dziś i jutro oraz **kiedy uruchomić duże urządzenie** na dwie godziny pracy: dołek nadchodzących cen, gdy czujnik je podaje (Nordpool, Octopus, EPEX Spot, Tibber…), w przeciwnym razie początek najbliższych godzin pozaszczytowych. W czerwony dzień, w godzinach szczytu, przypomina o tym ostrzeżenie. Bez czujnika mocy przycisk ⚡ pokazuje tylko cenę.

### 5.22 Tryb gościa

👤 w menu ⋮ (`guest` w `toolbar_buttons`) przełącza kartę w **tryb gościa** w tej przeglądarce: widok pozostaje żywy, ale sterować można tylko tym, na co pozwala `guest_allow` — domyślnie światłami, roletami, ogrzewaniem, telewizorem i scenami. **Zamki, alarm, garaż i brama** nigdy, a edytor, konfiguracja, komendy głosowe, powrót w czasie, podsumowanie dnia i sieć znikają. Wyjście wymaga **hasła edytora**, jeśli jest ustawione (⚙) — bez hasła każdy może wyjść. `guest_mode: true` (dla tabletu, z `browsers`) wymusza go bez wyjścia.

### 5.23 Lokalizacja przez Bluetooth

Przedmiot z „Gdzie jest…?”, którego encją jest **telefon** z Private BLE Device (jego klucz IRK), **iBeacon** aplikacji Companion lub **urządzenie Bluetooth** (brelok, czujnik), jest umieszczany na planie według tego, jak głośno słyszą go skanery: **Shelly** Gen2 i nowsze, **proxy ESPHome**, adapter Home Assistant. Każdy skaner stoi tam, gdzie umieszczono jego urządzenie — Shelly za włącznikiem światła lub przy silniku rolety jest już na miejscu. Z trzema lub więcej skanerami na piętrze przedmiot ma pozycję; **plama** wokół pokazuje, jak daleko może być (sygnał Bluetooth jest zaszumiony: licz 2–3 m); z jednym lub dwoma to głównie pokój. „Gdzie jest…?” prowadzi tam. `show_ble: false` to wyłącza.

### 5.24 Święta

Widok sam się dekoruje we właściwym czasie:

<p align="center"><img src="../images/anim-fetes.webp" alt="Święta" width="660"></p>

- **Boże Narodzenie** (od 1 grudnia do 6 stycznia): lampki na dachach, ogrodzeniach i iglakach w ogrodzie, zapalane o zmierzchu, choinka i prezenty przy wejściu, wieńce na drzwiach; gdy pada śnieg lub jest mróz, pojawia się bałwan.
- **Halloween** (od 15 października do 1 listopada): dynie przy wejściu i pajęczyny; nocą mgła, nietoperze i duch przemykający czasem przed oknem.
- **Wielkanoc** (od 7 dni przed do poniedziałku): króliki wychodzą z nory, biegają po ogrodzie i chowają czekoladowe jajka przy drzewach, murach i ogrodzeniach. **Dotknij jajka, aby je znaleźć**: licznik u góry śledzi poszukiwania, osobno w każdej przeglądarce; ↻ zaczyna od nowa, gdy znaleziono wszystkie.
- **Fajerwerki**: po zmroku w **święto narodowe** (według kraju z Home Assistant, w barwach flagi), o północy w **Nowy Rok** i w dodanych przez Ciebie dniach. Oświetlają dom i odbijają się w basenie i stawie.

| Boże Narodzenie | Halloween |
|---|---|
| ![Boże Narodzenie](../images/demo-fete-noel.jpg) | ![Halloween](../images/demo-fete-halloween.jpg) |
| **Wielkanoc** | **Fajerwerki** |
| ![Wielkanoc](../images/demo-fete-paques.jpg) | ![Fajerwerki](../images/demo-fete-feu-artifice.jpg) |

Podgląd (menu ⋮) pokazuje święto w dowolnej chwili. Alarm na środku widoku wstrzymuje animacje. `show_festive: false` usuwa wszystko z pulpitu.

## 6. Edytor

Tylko dla administratorów: **menu ⋮ → Editor**. Edytor to **menu sekcji**. Sekcja otwiera się we własnym oknie, nad menu; element listy (linia kroplująca, strefa, encja…) otwiera się nad sekcją. Strzałka **←** wraca do okna pod spodem. Wszystko zapisuje się samo; **Esc** anuluje bieżące rysowanie. Punkty tego, co jest właśnie edytowane, pojawiają się w widoku jako kropki: **przeciągnij jeden, aby go przesunąć**. **Ctrl+Z** cofa ostatnią zmianę, w dowolnej sekcji, a **Ctrl+Y** ją ponawia (podczas rysowania Ctrl+Z najpierw zabiera ostatni punkt); na tablecie to samo robią strzałki **↶ ↷** u góry każdego okna.

![Menu edytora](../images/18-editeur.jpg)

### 6.1 Umieszczone encje

Aby umieścić encję w widoku (temperatura, światło, przełącznik, roleta…):

1. *Add an entity*: lista najpierw proponuje encje bieżącego pomieszczenia, pogrupowane według urządzenia (cały dom jednym dotknięciem, z wyszukiwaniem).
2. Dotknij wybranego miejsca w widoku. Etykietę można potem **przesuwać, przeciągając ją** (przy otwartym edytorze).
3. Ustaw: **Mount** (na podłodze, na ścianie, swobodnie na wysokości, na dachu, na ekranie), **Display** (plakietka z wartością lub sama ikona), etykietę, ikonę, kolor, akcję dotknięcia (szczegóły, przełączenie, nic). Gdy dach jest widoczny, dotknięcie lub przeciągnięcie na dach przykleja do niego encję — także kamerę — a po przeciągnięciu poza dach wraca ona do swojego mocowania.

Encje są ułożone w **warstwy**:

- **Widok ogólny**: pokazywane w widoku ogólnym (lub tylko w widoku swojej kondygnacji). Pole *Shown over the roof* pozwala na przykład odczytać z daleka temperaturę pomieszczenia.
- **Pomieszczenie**: pokazywane tylko po przybliżeniu ich pomieszczenia — chyba że zaznaczono pole *Shown in the general view too*, wtedy pozostają także w widoku ogólnym (z *Shown over the roof*, jeśli zasłania je dach).

![Encje widoku ogólnego](../images/19-entites-vue-generale.jpg)

Aby edytować **encje pomieszczenia**, dotknij go w widoku przy otwartym edytorze: zostaje przybliżone, a **czerwony pasek** informuje, że edytujesz to pomieszczenie. Dodane wtedy encje należą tylko do niego; umieść je na podłodze, na ścianie lub w powietrzu.

![Edycja encji salonu, czerwony pasek](../images/20-entites-piece.jpg)

> Encja widoku ogólnego umieszczona już w pomieszczeniu przechodzi do niego po ustawieniu *Visible → Its room only*.

Umieszczone **światło** staje się w tym miejscu prawdziwym źródłem światła (reflektor, lampa wisząca, lampa, taśma lub niewidoczne; wysokość i zasięg do ustawienia; na ścianie: kinkiet).

Encję można też umieścić **na ekranie** zamiast na planie (mocowanie *On the screen (HUD)*): jej etykieta zajmuje wtedy miejsce widoku — u góry po lewej, na dole pośrodku… — i pozostaje tam niezależnie od ruchów kamery, jak plakietka panelu ogólnego, ale ustawiona swobodnie. Przeciągnij ją przy otwartym edytorze albo wpisz jej *Position (%)* (0 = z lewej lub u góry, 100 = z prawej lub na dole); zawsze pozostaje w całości wewnątrz widoku. Podlega warstwom jak pozostałe: encja pomieszczenia pojawia się tylko po przybliżeniu tego pomieszczenia (albo także w widoku ogólnym, jeśli zaznaczono pole), encja widoku ogólnego tylko w widoku ogólnym. Aby dodać kilka, ustaw *New entities* na *On the screen (HUD)*: trafiają od razu na ekran, jedna pod drugą, bez dotykania planu — także plakietka łącza. Światło umieszczone na ekranie nie jest już źródłem światła na planie, a kamery nie można tam umieścić.

Mocowanie może być także **na dachu**: etykieta przykleja się do połaci, podąża za jej nachyleniem i ukrywa się razem z dachem w widoku przekroju. **Plakietka łącza** (*Add a link*) nie nosi żadnej encji: umieszcza się ją i rysuje jak pozostałe, a jej dotknięcie otwiera pulpit lub adres na pełnym ekranie albo dowolną kartę Lovelace (jak łącze stref do dotknięcia); etykieta i ikona są opcjonalne (bez etykiety sama ikona, na przykład `mdi:lightning-bolt` na stronie *Energy*, aby otworzyć ją z widoku). Umieszczona encja może zrobić to samo przy akcji dotknięcia = *Open the link*: plakietka pokazuje wtedy swoją wartość, a dotknięcie prowadzi do pulpitu.

### 6.2 Panel ogólny

Czujniki i sterowanie lewej kolumny, w wybranej kolejności, z etykietą, ikoną i akcją dotknięcia (automatyczna, przełączenie, szczegóły, nic).

![Panel ogólny: pompa basenu](../images/21-panneau-general.jpg)

### 6.3 Alarmy

Automatyczne wykrywanie włączone lub nie, dzwonki w pomieszczeniach, encje dodane ręcznie, encje ignorowane. Każdy alarm na liście ma kogut: zapalony – trafia na baner (krytyczny); zgaszony – zostaje na plakietce. Dotknięcie zmienia ten wybór, alarm po alarmie.

![Ustawienia alarmów](../images/22-alarmes-editeur.jpg)

### 6.4 Strefy klikalne

**Odtwarzacz multimedialny** położony na meblu z planu (dotknij go) lub na prostokącie przy ścianie albo na podłodze; **akwarium** integracji [reeftank](https://github.com/Elwinmage/ha-reeftank-component) na prostokącie o wymiarach zbiornika. Dotknięcie otwiera odtwarzacz albo widok akwarium karty [ha-reef-card](https://github.com/Elwinmage/ha-reef-card); prostokąt akwarium pokazuje ten widok na żywo, z rybami, nigdy nie zniekształcony. Podczas umieszczania wskazana powierzchnia się podświetla; strefę przesuwa się, przeciągając ją. **Łącze** (*Add a link*) otwiera jedną z trzech rzeczy. **Pulpit** Home Assistant, wybrany z listy pulpitów, a potem spośród jego widoków: widok otwiera się na całe okno, bez menu Home Assistant, pod paskiem ze strzałką wstecz i zakładkami widoków pulpitu. Jego karty działają jak na pulpicie, karta prowadząca do innego widoku pulpitu zostaje w tym oknie, a przycisk wstecz przeglądarki lub telefonu zamyka je tak jak strzałka. Pulpit, który Home Assistant generuje sam (*Overview*, wbudowana strategia), oraz pozostałe strony (*Energy*, *Settings*, ścieżka wpisana ręcznie) otwiera Home Assistant, ze swoim menu. **Adres** (`https://…`, `http://…` lub ścieżka serwera, np. `/local/plan.html`) otwiera się tak samo, na pełnym ekranie w ramce pod strzałką wstecz, z przyciskiem otwierającym go w karcie przeglądarki dla stron, które nie pozwalają się osadzić w ramce; adresu `http` nie da się pokazać w Home Assistant otwartym przez `https` (przeglądarka go blokuje), wtedy proponowana jest karta przeglądarki. Albo dowolna **karta Lovelace** (jej konfiguracja w JSON, np. `{"type": "picture-entity", "entity": "camera.garden"}`), w okienku nad widokiem. Na prostokącie łącze widać jako kafelek z ikoną i nazwą (ikona i kafelek opcjonalne). Łącza ustawione we wcześniejszej wersji działają dalej: ścieżka pulpitu otwiera go w ten sposób, pełny adres otwiera się jako adres.

![Strefy klikalne](../images/29-zones.jpg)

### 6.5 Pomieszczenia ↔ obszary Home Assistant

Każde pomieszczenie planu jest połączone z obszarem Home Assistant **o tej samej nazwie** (bez względu na akcenty i wielkość liter). Ta sekcja pozwala wybrać inny obszar lub żaden, pomieszczenie po pomieszczeniu.

![Pomieszczenia i obszary Home Assistant](../images/23-pieces-zones-ha.jpg)

### 6.6 Drzwi i okna

Otwory planu, według poziomu i pomieszczenia; **Pick on the view** pozwala dotknąć okna bezpośrednio (podświetla się po najechaniu). Każdy można połączyć z:

- **czujnikiem otwarcia** (`binary_sensor`);
- **napędem okna** (`cover` okna);
- **roletą** (`cover`), dla okien i drzwi przesuwnych.

Pomieszczenie, które ma **tylko jedno okno**, samo łączy się z czujnikiem okna, napędem i roletą swojego obszaru (gdy jest po jednym z każdego); pomieszczenie z tylko jednymi drzwiami — z czujnikiem drzwi. Połączenie wybrane ręcznie ma pierwszeństwo; połączenie automatyczne można usunąć.

![Drzwi przesuwne salonu i ich połączenia](../images/24-portes-fenetres.jpg)

<p align="center"><img src="../images/anim-porte.webp" alt="Drzwi" width="300"> <img src="../images/anim-garage.webp" alt="Bramy garażowe" width="660"></p>

### 6.7 Baseny i oczka wodne

*＋ Pool* lub *＋ Pond*, potem narysuj obrys widziany z góry: **Rectangle** (dwa przeciwległe narożniki) lub **Free shape** (punkt po punkcie, potem *Finish*). Ustaw nazwę, kolor wody, głębokość (0,2 do 6 m) i, jeśli masz, **robota czyszczącego** (`binary_sensor`, `switch`, `input_boolean`, `vacuum`, `light`, `fan` lub `sensor` — a także dowolną inną encję, wpisując jej identyfikator w selektorze; wartość powyżej zera liczy się jako aktywna). Teren zostaje wykopany: pionowe ściany, płaskie dno i obrzeże dla basenu; opadające dno i brzeg z kamyków dla oczka.

**Lampy w wodzie**: *＋ Lamp* dodaje reflektor wpuszczony w ścianę wybranego boku (położenie wzdłuż boku i głębokość są regulowane), powiązany ze światłem albo z gniazdkiem. Kolorowe światło daje własny kolor, w przeciwnym razie używany jest kolor wybrany w edytorze; zapalone lampy barwią wodę i nieckę, tym bardziej nocą.

**Roleta basenowa**: *＋ Roller cover* dodaje pokrywę z lameli, która rozwija się nad wodą od wybranego boku, ze zwijaczem na obrzeżu albo zanurzonym. Encja `cover` podaje swoje położenie (0 do 100 %), encja `switch`, `input_boolean` lub `binary_sensor` mówi tylko otwarte albo zamknięte (aktywne = zamknięte, *Swap* odwraca odczyt). Klik na pokrywie w widoku otwiera ją lub zamyka. Klik na lampie włącza ją lub wyłącza tak samo. W edytorze te kliknięcia niczym nie sterują: otwierają dany basen i obramowują w panelu wskazaną lampę albo roletę. Gdy roleta jest zwinięta, na klik odpowiada zwijacz.

Dla obu przycisk 🎯 obok listy boków podświetla je na ziemi: używany bok jest żółty, a następny klik w widoku bierze najbliższy. *Testuj* (💡 dla lampy, ▶ dla rolety) pokazuje wynik bez ruszania encji: lampa zapala się sama, o dowolnej porze, a roleta zamyka się i znów otwiera, w swoim prawdziwym tempie. Drugi klik kończy podgląd, który kończy się także po zamknięciu okna basenu.

**Położona plandeka**: *＋ Laid sheet* dodaje przykrycie bez zwijacza — **plandekę bąbelkową** albo **plandekę zimową**, w wybranym kolorze — kładzioną na cały basen albo zdejmowaną, z płynnym przejściem. Każda encja otwarte / zamknięte ją kładzie (aktywne = położona, *Swap* odwraca odczyt). Powiązana z integracją [Pool Cover Detection](https://github.com/Elwinmage/ha-pool-cover-component), która z kamery rozpoznaje, które przykrycie leży na wodzie, widok rysuje właściwe na basenie zamykanym na dwa sposoby: podaj jej sensor *Cover type* (albo binary sensor *Cover deployed*) zarówno rolecie, jak i plandece; roleta zamyka się tylko, gdy kamera widzi roletę, plandeka tylko przy swoim rodzaju.

**Wykrywanie przykrycia**: gdy zainstalowana jest integracja [Pool Cover Detection](https://github.com/Elwinmage/ha-pool-cover-component), okno basenu lub spa proponuje jej urządzenia (jedno na kamerę obserwującą basen). Wystarczy wybrać urządzenie basenu: jego stan (przykryty lub nie) i typ (roleta, plandeka bąbelkowa, plandeka zimowa) sterują roletą zwijaną i położoną plandeką, które nie mają własnej encji. Roleta (lub przykrycie bez typu) zamyka roletę; plandeka bąbelkowa lub zimowa kładzie plandekę o wyglądzie i kolorze tego typu; bez narysowanej rolety roleta widziana przez kamerę jest kładziona płasko, z lamelami. Przykrycie z własną encją (np. roleta z napędem i jej pozycja) ją zachowuje. To, co widzi kamera, jest pokazane pod listą.

![Narysowany basen](../images/25-piscines-editeur.jpg)

> Basen narysowany w Sweet Home 3D, jeśli jest, zostaje bez zmian.

**Napowietrzacze**: *＋ Aerator*, potem dotknij wody niecki: w tym miejscu na dnie zostaje położony kamień napowietrzający (📍, aby położyć go gdzie indziej dotknięciem; dopóki niecka jest otwarta w edytorze, jego punkt przeciąga się też w widoku jak narożnik obrysu, bez wychodzenia z wody). Powiąż go z gniazdkiem pompki powietrza — albo z tym, co mówi, że ona pracuje: stykiem, mocą gniazdka — i ustaw szerokość bąbelkowania. Bąbelkuje, dopóki jego encja jest aktywna; dotknięcie jego bąbelków w widoku włącza go lub wyłącza (encja, której nie da się przełączyć, otwiera swoje okno informacji). ▶ pokazuje go w działaniu bez ruszania encji.

**Wyspy** (oczko): *＋ Island (Rectangle)* lub *＋ Island (Free shape)*, a potem narysuj ją w wodzie jak obrys. Grunt zostaje tam zachowany, nieco nad wodą, z brzegiem z kamyków: można na niej posadzić drzewo (sekcja **Drzewa**) i umieścić encje.

**Ryby** (oczko): ryby pochodzą z katalogu domu (na początek karp koi). Dodaj **grupę** dla każdej odmiany, z liczbą i rozmiarem: dla 3 czerwonych karpi, 1 czerwono-białego i 2 żółtych utwórz trzy grupy (Benigoi × 3, Kohaku × 1, Yamabuki ogon × 2). *Colours of my own* pozwala wybrać kolor ciała, kolor plam, wzór (jednolity, duże, średnie lub małe plamy) i błyszczące łuski. Każda ryba ma własny, zawsze ten sam wzór; pływa w wodzie, omijając brzegi i wyspy, im głębiej, tym bardziej przybiera kolor wody, i podąża za porami roku: żwawa przez całe lato, jesienią zwalnia, a zimę spędza niemal nieruchomo przy dnie; fala chłodu spowalnia ją także w pozostałej części roku.

**Rośliny wodne**: **lilię wodną** i **lotos** sadzi się z sekcji **Drzewa**, dotknięciem wody zbiornika. Zimą znikają, wiosną wychodzą z wody i rosną, latem kwitną, a jesienią się kurczą. Podczas edycji widoku są pokazywane jak latem, wyrośnięte i w kwiatach, niezależnie od pory roku (półprzezroczyste, gdy o tej porze roku nic z nich nie widać): dzięki temu ich miejsce, rozpiętość i kolor kwiatów można wybrać także zimą.

**Lód**: gdy przez dwa dni było poniżej −2 °C, woda w stawach i basenach zamarza (nigdy w spa): pokrywa ją spękana tafla lodu, pod nią nic się już nie rusza, a pracujący napowietrzacz utrzymuje przerębel. Topnieje, gdy znów robi się cieplej. Temperatury z ostatnich siedmiu dni pochodzą z historii Home Assistant: z termometru zewnętrznego karty (`temperature_entity`), a w razie jego braku z encji pogody.

![Oczko z wyspą, czereśnią i karpiami koi](../images/36-etang-ile-carpes.jpg)

### 6.8 Robot sprzątający

Dla każdego robota (lista *Robot*):

- **Place the dock**, potem dotknij podłogi; ustaw jej **kierunek** (lub *Aim with a tap*);
- **Robot position**: Roborock (oficjalna akcja), atrybuty encji (ekstraktory map) lub brak (szacowana trasa);
- **Kalibracja**: obrót, lustro, skala; *Calibrate with a tap*, gdy robot opuścił stację;
- **Mapa robota** nałożona na plan, aby ją wyrównać: z ekstraktorem map (punkty kalibracji) układa się sama; z oficjalną integracją Roborock wskaż stację dotknięciem (*The dock is here on the map*);
- kolory robota i bieżącego pomieszczenia, *Show this robot on the view*, *Test the animation*.

![Ustawienia robota sprzątającego](../images/30-aspirateur-reglages.jpg)

### 6.9 Nawadnianie

- **Drip lines** (linie kroplujące): jedna linia na zawór (`switch`, `valve`, `input_boolean`), rysowana punkt po punkcie, z kolorem rury, przepływem i rozstawem emiterów.
- **Sprinklers** (zraszacze): jeden obwód na zawór, z jednym lub kilkoma zraszaczami z katalogu (Hunter PSU, SRM, PGJ, PGP, MP Rotator lub ogólny), ich zasięgiem, kierunkiem i kątem (*Aim* dotknięciem). Modele pochodzą z katalogu domu (sekcja `sprinklers`): nowy dodaje się tam, bez nowej karty.
- Jeden zawór może sterować **kilkoma liniami lub obwodami**: wybierz dla każdego tę samą encję, włączają się razem.
- **Test the animation**: 30 s przyspieszonego nawadniania bez otwierania żadnego zaworu.

![Edytor nawadniania](../images/26-arrosage-editeur.jpg)

### 6.10 Ogrodzenia

*Fence from the cadastre* (działki domu są wstępnie zaznaczone; **tylko we Francji**, bo kataster pochodzi z usług IGN: gdzie indziej narysuj ogrodzenie ręcznie) lub *Draw a fence* punkt po punkcie. Każdy bok ma swój typ (siatka, drewno, mur, żywopłot lub otwarty tam, gdzie nie ma ogrodzenia; bramę dodaje się w *Gates*, a ogrodzenie otwiera się samo) i wysokość; *Edit the sides* zmienia bok, dzieli go na dwa lub usuwa punkt. Typy pochodzą z katalogu domu: paleta pokazuje podgląd każdego z nich obok koloru, który oznacza jego boki w widoku podczas edycji. Mur lub mur ceglany może dostać **zwieńczenie** (kamień, cegły na rąb, dachówki, gięta blacha…), w Twoim kolorze: wybiera się je w palecie, pod wysokością, i układa bok po boku.

![Ogrodzenia](../images/27-clotures.jpg)

<p align="center"><img src="../images/anim-portails.webp" alt="Bramy" width="440"></p>

### 6.11 Drzewa, obiekty zewnętrzne i poprawki gruntu

- **Drzewa**: usuń błędnie wykryte, posadź nowe (gatunek z katalogu i wysokość), cofnij, przywróć wszystkie. Gatunki wyszukuje się, pisząc w polu wyszukiwania nad ich listą: kilka liter nazwy, bez względu na wielkość liter i znaki diakrytyczne, nazwy łacińskiej albo nazwy w innym języku; Enter wybiera pierwszy znaleziony. Kwitnący gatunek może dostać własny kolor kwiatów. Rośliny wodne (lilia wodna, lotos) kładzie się dotknięciem wody zbiornika, z rozpiętością zamiast wysokości.
- **Obiekty zewnętrzne** (szopa, brama…): ukrycie, wysokość, przesunięcie, obrót.
- **Poziomy planu**: przybudówka narysowana z własnymi ścianami (szopa, pomieszczenie techniczne) zostaje ustawiona na terenie — wysokość, położenie wschód-zachód i północ-południe — podczas gdy reszta planu się nie rusza. Podawany jest grunt pod przybudówką i wysokość jej podłogi, aby je ze sobą uzgodnić. To, co umieszczono na widoku (encje, strefy, obrysy), nie podąża za nią.
- **Tarasy** (*Terraces*): narysuj prostokąt lub dowolny kształt, a następnie wybierz nawierzchnię na podstawie podglądów (drewno, płytki, kamień, beton, jednolity kolor), własny kolor, wysokość i grubość. Grunt pod tarasem jest wyrównywany, basen w jego wnętrzu zostaje wycięty, a punkty pozostają edytowalne (przesuwanie, dodawanie, usuwanie).
- **Schody zewnętrzne** (*Drives and paths* → *As a flight of steps*): ścieżka narysowana między punktem niskim a wysokim staje się schodami w nawierzchni ścieżki; grunt pod nimi jest otwierany, a mur oporowy, przez który przechodzą, zostaje przerwany.
- **Dachy**: dach zbyt złożony dla planu jest odczytywany z modelu powierzchni terenu. Podaj jego obrys (narysowany punkt po punkcie, wzięty ze ścian planu z okapem albo z budynku na mapie), a połacie zostaną w nim znalezione i przycięte wzdłuż kalenic, naroży i koszy; przesuwaj, dodawaj lub usuwaj punkty obrysu, aby przykryć tylko część domu — dach z planu zostaje wszędzie indziej. Kilka dachów na różnych wysokościach w jednym obrysie — piętro nad skrzydłem, przybudówka — odczytuje się osobno, po jednym na poziom: każdy staje się pozycją listy, z własnym kolorem i własną poprawką wysokości, a niższy wchodzi pod okap wyższego. To, co nie jest dachem domu, nie jest odczytywane: korona drzewa nad nim, wiata na samochód, o której plan nic nie wie. Plan bez dachu dostaje go: po jednej płycie na każde pomieszczenie najwyższego poziomu, każda na wysokości własnych ścian, i żadnej nad pomieszczeniem otoczonym attyką — taras zostaje pod gołym niebem. Tam, gdzie nic nie da się odczytać — szopa pod drzewami, przybudówka zbyt mała dla pomiaru, teren bez modelu powierzchni — dach jest rysowany: wybierz jego **kształt** (płaski, jedno-, dwu- lub czterospadowy), nachylenie i kierunek, a sam oprze się na ścianach planu. Przybudówka narysowana jako osobny poziom (szopa, pomieszczenie techniczne) dostaje swój jednym kliknięciem: *Dach nad „nazwa poziomu”*.
- **Poprawki gruntu**: każda istniejąca poprawka jest obrysowana i podpisana w widoku, a dotknięcie zaznacza ją na liście. Mur oporowy — z okładziną wybieraną na podstawie podglądów (tynk, kamień, cegła…), kolorem oraz koroną i podstawą, które mogą się różnić na obu końcach —, niepokryta platforma, pędzle (podnieś, wykop, wygładź), których efekt widać przed kliknięciem, przekrój terenu. Narzędzie rysujące jeden rodzaj pokazuje tylko ten rodzaj (*Shown on the view* przywraca pozostałe). Obowiązują w kolejności, w jakiej zostały narysowane; mur nie działa za innym murem, a platforma narysowana wzdłuż muru zostaje po swojej stronie. Mur dostaje wybrane zwieńczenie (płyty kamienne, cegły na rąb, dachówki, gięta blacha…) w Twoim kolorze, a *＋ Add a point* / *− Remove a point* u góry sekcji zmieniają kształt dowolnej linii lub obrysu.
- **Widoki**: lista widoków ogólnych, a następnie lista pomieszczeń. 📷 obok nazwy czyni z obecnej kamery jej widok domyślny, a ↺ przywraca pierwotny; widok ogólny dodaje się pod nową nazwą i usuwa. W przypadku pomieszczenia najpierw je przybliż: wtedy pojawia się jego 📷. ✎ zmienia nazwę widoku ogólnego; bez własnej nazwy widoki planu podążają za językiem interfejsu, a przekrój nosi nazwę, jaką jego kondygnacja ma w planie.

![Drzewa](../images/28-arbres.jpg)

### 6.12 Katalog drzew i obiektów

Gatunki drzew (z wyglądem w każdej porze roku), obiekty ogrodowe i meble rysowane zamiast zwykłych prostopadłościanów oraz ryby oczek pochodzą z [katalogu domu](https://github.com/Elwinmage/house-catalog). To samo dotyczy nawierzchni ścieżek i tarasów, okładzin murów oraz rodzajów ogrodzeń — każdy z podglądem tam, gdzie się go wybiera. Integracja aktualizuje go sama z GitHuba (urządzenie *House view catalog*: jedna encja aktualizacji na sekcję, przełącznik automatycznej aktualizacji, przycisk natychmiastowej aktualizacji) i działa offline z dołączoną kopią.

Aby stworzyć **własne drzewo lub obiekt**, użyj [edytora katalogu](https://github.com/Elwinmage/catalog-editor): karty Home Assistant, w której ustawia się kształt, kolory i pory roku, widząc wynik. To, co zapiszesz, widok wykorzystuje od razu, a potem możesz to zaproponować do wspólnego katalogu (pull request na GitHubie), aby wszyscy mogli z tego korzystać.

### 6.13 Panele słoneczne

![Dwa pola paneli na tej samej połaci dachu domu pokazowego](../images/demo-solaire-vue.jpg)

**Pole paneli** to siatka modułów przyklejona do połaci dachu: przyjmuje jej nachylenie i ukrywa się razem z dachem w widoku przekroju.

1. *Dodaj pole paneli*, potem **Położyć na dachu**: dotknij dachu w miejscu środka pola (dach musi być widoczny). Dotknij ponownie, aby je przesunąć.
2. Ustaw siatkę: **moduł** (formaty katalogu domu: ogólne, model z nazwą gdy katalog go zawiera, każdy z mocą nominalną), **rzędy**, **kolumny**, **odstęp**, **obrót na dachu** oraz **leżąco** dla modułów na boku. Nachylenie dachu i kierunek, w który patrzą panele, widać obok nazwy pola.
3. **Panele**: dotknij miejsca w siatce, aby powiązać je z **czujnikiem mocy** jego mikrofalownika, wpisać jego **numer seryjny** albo wskazać, że **nie ma tam panelu** (komin, okno dachowe).
4. **Produkcja pola**: moc całego pola, dla paneli bez własnego czujnika — jeden falownik na łańcuch, każda instalacja inna niż Enphase. Każdy panel pokazuje wtedy tę samą część mocy nominalnej i żaden nie jest zgłaszany jako uszkodzony (jeden czujnik nic nie mówi o pojedynczym panelu).

Pole już położone na dachu **przesuwa się, przeciągając jeden z jego paneli**: ten panel pozostaje pod wskaźnikiem, a pole przyjmuje nachylenie dachu, na którym je puścisz. Połać może nieść dowolnie wiele pól.

**Importuj z Enphase** wczytuje rozkład narysowany w Enlighten i wypełnia siatkę jej rzędami, kolumnami oraz numerem seryjnym każdego panelu, a potem wiąże panele, których numer seryjny występuje w dokładnie jednym czujniku (*Powiąż po numerze seryjnym* robi to w każdej chwili ponownie). Instalacja z kilkoma polami daje **jedno pole na podpole**: edytowane bierze największe, pozostałe trafiają na listę i czekają na położenie na swoim dachu. Brama (Envoy / IQ Gateway) nie przechowuje żadnego rozkładu, stąd droga przez konto Enlighten, które wpisuje się w opcjach integracji (*Ustawienia → Urządzenia oraz usługi → House View → Konfiguruj → Rozkład paneli Enphase*); nic nie jest nigdy wczytywane bez polecenia. Miejsce pola na domu pozostaje tym, które położyłeś na dachu: Enlighten zna tylko rysunek. Jeśli Enlighten odmówi albo przestanie działać, komunikat pod polem pokazuje jego odpowiedź bez zmian i można ją zaznaczyć: błąd 502 pochodzi z jego bramy i zwykle mija sam po kilku minutach. Każda macierz staje się osobnym polem: komunikat importu wymienia je po kolei, z ich siatką i liczbą paneli, a lista pól wraca na pierwszy plan, gdy import utworzył więcej niż jedno. Pole jeszcze nieumieszczone przypomina nachylenie i azymut swojego rysunku, co mówi, na którą połać je położyć, a miejsca, które rysunek pozostawia puste, zostają puste: pole ma kształt macierzy, a nie swojego prostokąta.

![Ustawienia pola: moduł, siatka, produkcja i położenie na dachu](../images/demo-solaire-editeur.jpg)

![Po imporcie z Enphase: każda macierz staje się polem, nazwanym na liście](../images/demo-solaire-import.jpg)

**Pisać na każdym panelu** wybiera, co się na nim pojawia w widoku: nic, moc chwilowa (W) albo produkcja dzienna (Wh). Opisywane są tylko panele, które mają dany czujnik, a liczby znikają, gdy widok oddali się na tyle, że zaczęłyby na siebie nachodzić. W widoku **długie przyciśnięcie pola** przełącza te trzy, aż do ponownego otwarcia strony — edytor zachowuje wybór wyjściowy. Home Assistant dostarcza energię dzienną każdego mikroinwertera wyłączoną: przycisk **Włącz energię dzienną paneli** włącza ją dla numerów seryjnych pola, potem wystarczy ponowić wyszukiwanie po numerze seryjnym. Uwaga: dzienne wartości Envoy bywają zerowane z opóźnieniem albo rozjeżdżają się.

![To samo pole po długim przyciśnięciu: produkcja dzienna, panel po panelu](../images/demo-solaire-jour.jpg)

Dotknięcie panelu otwiera kartę jego czujnika, a w jej braku kartę produkcji pola; gdy nic nie jest powiązane, małe okno pokazuje, co widok wie o polu (liczba paneli, moc szczytowa), i mówi, czego brakuje. *Znajdź encje po numerze seryjnym* szuka najpierw numeru mikroinwertera (to jego Home Assistant wstawia do encji poszczególnych paneli), potem numeru modułu; gdy ten sam numer nosi kilka encji — moc, ostatni raport, energia dnia — zostaje ta, która odczytuje moc w watach.

W widoku każdy panel przyjmuje barwę tego, co daje jego mikrofalownik — ciemny w spoczynku, aż do złota pełnego słońca — chwyta odblask słońca, gdy oko znajduje się w odbitym promieniu, i **miga na czerwono**, gdy produkuje znacznie mniej niż pozostałe panele swojego pola (cień, uszkodzony mikrofalownik). Dotknięcie panelu otwiera jego czujnik.

### 6.14 Kamery

**Kamerę** kładzie się na planie jak etykietę — oko tam, gdzie jest przykręcona, domyślnie na ścianie — i mówi ona, co widzi.

1. *Dodaj kamerę*, potem **Połóż na planie**: dotknij ściany, na której wisi. Później przeciągnij oko, aby je przesunąć.
2. **Kamera**: encja `camera.*` Home Assistanta. To, co mówi, co widzi, wypełnia się wtedy samo, gdy nazwy odpowiadają nazwie kamery (Frigate: `binary_sensor.<kamera>_person_occupancy`, `sensor.<kamera>_person`); *Znajdź encje* szuka ponownie, a obie można też wpisać ręcznie.
3. **Widziana osoba** i **Widziany samochód**: liczba albo samo „tak”. **Pozostaje widoczne przez** to X z „widziano mniej niż X minut temu”.
4. **Światło miejsca**: lampa (lub gniazdko), która oświetla to, co obserwuje kamera. **Włączaj samo w nocy** sprawia, że widok włącza je przy otwarciu okna, gdy słońce już zaszło.

Dopóki coś jest widziane, oko staje się czerwone, a obok pojawiają się plakietki — osoba, samochód, z liczbą w nawiasie, gdy jest ich więcej niż jedna. Plakietka pozostaje przez cały czas po odejściu ostatniego, a potem znika sama, nie czekając na nic innego.

Dotknięcie kamery otwiera jej obraz nad widokiem, z przyciskiem pełnego ekranu. Jeśli zainstalowana jest karta **Advanced Camera Card** (dawna karta Frigate), okno z niej korzysta; w przeciwnym razie Home Assistant sam rysuje obraz na żywo.

Gdy światło jest powiązane, okno nosi żarówkę, świecącą na żółto, dopóki światło jest włączone: dotknięcie włącza je lub gasi ręcznie. W nocy, jeśli zaznaczono *Włączaj samo w nocy*, widok włącza je przy otwarciu okna i gasi przy zamknięciu — gasi tylko to, co sam włączył, nigdy tego, co włączyłeś sam. Liczy się godzina pokazywana przez widok, także z podglądu wieczoru.

**Reolink i Frigate.** Detektory kamery są też wypełniane z **jej urządzenia**: Reolink podaje własne (osoba, pojazd, zwierzę, paczka…) niezależnie od nazw jej encji, nawet zmienionych, a końcówki jej strumieni (`_fluent`, `_clear`, `_lens_0`…) są pomijane. Gdy **Frigate** również obserwuje kamery, **Wykrywanie przez** proponuje użycie jego wykryć (często lepszych dla osób, samochodów i zwierząt): kamera Frigate o tej samej nazwie jest wybierana sama, inną można wybrać z listy, a *samą kamerę* przywraca detektory urządzenia. **Alarm krytyczny, gdy ktoś jest widziany, a dom jest pusty** (domyślnie zaznaczone) czyni widzianą osobę alarmem krytycznym, gdy wszystkie osoby z Home Assistant są poza domem lub alarm jest uzbrojony w trybie nieobecności.

### 6.15 Urządzenia

![Drukarka 3D na półce w garażu, z pozostałym czasem](../images/demo-imprimante-vue.jpg)

**Urządzenia** to maszyny, które pracują same: **drukarka 3D**, **pralka**, **zmywarka**. Każda jest małym modelem na podłodze — ciemnym w spoczynku, rozświetlonym w ruchu, animowanym przy pracy — z pozostałym czasem napisanym nad nim.

1. *Dodaj drukarkę 3D* (albo pralkę, albo zmywarkę), potem **Połóż na podłodze**: dotknij podłogi, na której stoi maszyna. **Obrót** wybiera, w którą stronę patrzy, a **Wysokość** podnosi ją nad tę podłogę — drukarka na meblu, pralka na podstawie.
2. Powiąż to, co mówi: **Stan**, **Postęp**, **Pozostały czas** i **Awaria**. Dla drukarki *Znajdź encje* wypełnia je na podstawie którejkolwiek z nich — Moonraker, OctoPrint, Bambu Lab i PrusaLink nazywają swoje według drukarki, więc jedna wystarczy. **Pozostały czas jest w** wymusza sekundy albo minuty, gdy czujnik podaje samą liczbę.
3. **Kamery, które ją obserwują**: jedna lub więcej encji kamer, pokazywanych w okienku, które otwiera dotknięcie maszyny, razem z jej stanem, postępem i pozostałym czasem.

Przy pracy model się animuje: głowica przejeżdża po swojej bramie, a brama wznosi się wraz z drukiem; bęben pralki obraca się za szybą. W razie awarii maszyna miga na czerwono, a nad nią staje piktogram ostrzeżenia.

Dla drukarki **Obraz elementu** to miniatura wykonana przez slicer (kamera miniatury Moonrakera, obraz okładki Bambu Lab). Jej kontur jest wczytywany i wznoszony w 3D na stole, rosnąc wraz z drukiem. Po zakończeniu druku element świeci na zielono; odchodzi sam po czasie **Gotowy element pozostaje**, gdy zaczyna się kolejny druk, albo gdy go dotkniesz — wtedy wznosi się, obraca raz i znika.

![Okno otwierane dotknięciem drukarki: stan, postęp i pozostały czas](../images/demo-imprimante-fenetre.jpg)

![Pralka w trakcie prania w pralni](../images/demo-lave-linge.jpg)

![Zmywarka w trakcie zmywania w kuchni](../images/demo-lave-vaisselle.jpg)

### 6.16 Pojazdy

![Samochód poza domem w ciągu dnia: jego obrys w garażu, odległość i plakietka na krawędzi widoku](../images/demo-voiture-sortie.jpg)

**Pojazdy** to samochody domu, narysowane tam, gdzie nocują: w garażu, na podjeździe. Każdy jest małym modelem zbudowanym z **sylwetki** z katalogu (miejski, kompakt, sedan, kombi, SUV, coupé, kabriolet), w swoim kolorze.

1. *Dodaj pojazd*, a potem wybierz **jedną** z jego encji (jego tracker, poziom paliwa…): pozostałe są szukane na tym samym urządzeniu — obecność, awaria, paliwo lub akumulator, światła, zamek, dach, obraz — razem z nazwą i sylwetką. Encje **BavarianData** (BMW) są rozpoznawane po nazwie; encje każdej innej integracji po rodzaju. *Znajdź jego encje* powtarza to w dowolnej chwili, nie ruszając tego, co już wypełnione.
2. **Zaparkuj**: dotknij miejsca samochodu, gdy jest w domu. **Obrót** go ustawia, **Wysokość** podnosi go lub opuszcza (płyta, rampa, której teren nie zna). W pomieszczeniu stoi na podłodze i chowa się ze swoim poziomem; na zewnątrz podąża za terenem. Dopóki sekcja jest otwarta, przeciągnij samochód w widoku, aby go przesunąć; jego sylwetkę wybiera się z miniatury.
3. **Kolor**: ten, który zgłasza samochód (lakier podawany przez BavarianData), w przeciwnym razie kolor sylwetki — albo twój. **Alarm poniżej** ustala poziom, poniżej którego w baku jest mało (domyślnie 15 % lub 8 L, zależnie od jednostki czujnika), a **Piktogram** wymusza dystrybutor lub akumulator.

Gdy samochód jest **poza domem** (jego tracker opuścił strefę *home*), model ustępuje miejsca przerywanemu **obrysowi**, z odległością i czasem od wyjazdu, a **plakietka** staje na krawędzi widoku, po tej stronie, po której jest samochód. Przy **awarii** karoseria miga na czerwono pod trójkątem ostrzegawczym, a awaria liczy się w plakietce alarmów; gdy **bak** (lub akumulator) spada poniżej progu, miga pomarańczowy piktogram. Gdy samochodu nie ma, znaki te zostają na jego obrysie i na plakietce. Światła zapalają się razem ze światłami samochodu, a dach kabrioletu składa się, gdy jest otwarty. Dotknięcie samochodu lub jego plakietki otwiera jego okno: gdzie jest, co zgłasza, jego poziom, jego zamek.

![Samochód zgłasza awarię, a w jego baku jest mało](../images/demo-voiture-alerte.jpg)

### 6.17 Meble i przedmioty

Oprócz mebli z planu przedmioty z [katalogu domu](https://github.com/Elwinmage/house-catalog) (siedziska, stoły, łóżka, przechowywanie, meble kuchenne, AGD, łazienka, dekoracje, meble ogrodowe) stawia się gdziekolwiek, na podłodze lub na zewnątrz na terenie.

- **Dodaj przedmiot**: wybierz go z listy obrazków (wyszukiwanie zna nazwy we wszystkich językach, *krzesło*, *kuchenka*…), potem kliknij podłogę lub teren w jego miejscu.
- **Przesuń go**: przy otwartej sekcji przeciągnij go w widoku; dotknięcie rozwija go w panelu. **Kopiuj** stawia drugi taki sam (rząd krzeseł).
- **Rozmiar i obrót**: każdy bok w cm (*Rozmiar z katalogu* przywraca jego własny), obrót w stopniach.
- **Materiały**: części jednego koloru tworzą materiał (drewno nóg, tkanina siedziska…); każdy dostaje własny kolor i/lub teksturę z sekcji `materials` katalogu (drewno, tkaniny, skóry, kamienie, metale…). Kolor barwi teksturę: welur w dowolnym kolorze. ↺ wraca do katalogu.
- **Powiązana encja** (opcjonalnie): dotknięcie przedmiotu otwiera wtedy okno encji lub ją przełącza; gdy jest włączona, przedmiot świeci kolorem jej światła (lampa, telewizor…).
- Przedmiot, którego wpisu nie ma już w katalogu, jest rysowany jako szare pudełko, a jego okno o tym mówi.

Przedmioty katalogu zastępują też meble planu Sweet Home 3D, których nazwa zawiera jedno z ich słów kluczowych, gdy plan rysuje je jako pudełka (§ 6.12).

### 6.18 Śledzone przedmioty

**Przedmioty** noszone przy sobie, oznaczone w pomieszczeniu, w którym się znajdują. *Znajdź śledzone przedmioty* dodaje każdą `person.*` z Home Assistant z czujnikiem pomieszczenia jej telefonu oraz każde urządzenie śledzone przez **Bermuda** (`sensor.<urządzenie>_area`: telefon, zegarek, lokalizator…), zgadując z nazwy, czym jest. Dla każdego: **Osoba lub lokalizator** (opcjonalnie; poza domem przedmiot nie jest pokazywany), **Czujnik pomieszczenia** (jego stan to nazwa lub id obszaru albo pomieszczenia planu; bez niego czytany jest atrybut `area` encji), **Przedmiot** (telefon, klucze, zegarek, lokalizator, portfel, torba — rysunek i ikona), **kolor** i **Zadzwoń** (patrz niżej). Wiersz każdego przedmiotu mówi, gdzie widok go teraz umieszcza.

### 6.19 Rzeczy do odnalezienia

To, co wyszukiwanie może znaleźć i wywołać dźwiękiem: znacznik przy kluczach, pilot, telefon. **Encja**: jej lokalizator lub dowolna encja obszaru, w którym jest; jej pomieszczenie to obszar, a w razie braku obszar z atrybutów (Bermuda, ESPresense).

**Wywołaj dźwięk**, dla osoby lub rzeczy:
- **Telefon z Androidem**: aplikacja Companion ustawia głośność alarmów, a potem odczytuje **wiadomość** kanałem alarmów na pełnej głośności, nawet wyciszony — jak automatyzacja `command_volume_level` + `TTS`.
- **iPhone**: powiadomienie krytyczne, które dzwoni nawet przy wyciszeniu.
- **Usługa powiadomień**: wiadomość trafia do niej.
- **Skrypt, przycisk, syrena…**: skrypt dostaje wiadomość w zmiennej `message`, przycisk jest naciskany, resztę się włącza.

### 6.20 Przepływ energii

Czujniki mocy schematu (W lub kW): słońce, sieć (+ pobór, − oddawanie), bateria (+ rozładowanie, − ładowanie), dom i naładowanie baterii. Te z panelu Energia są brane same; czujnik wybrany tutaj zastępuje swój. Dom jest liczony z pozostałych, gdy żaden czujnik go nie podaje.

### 6.21 Kamery: model i pole widzenia

![Kamery: model i pole widzenia](../images/demo-camera-champ.jpg)

W oknie kamery (✎ → *Kamery*): **Model** wybiera jej model w katalogu — tubowa, kopułkowa, turret, wideodzwonek, obrotowa, rybie oko lub Reolink RLC-810A, RLC-510A, RLC-520A, Video Doorbell… — a *Znajdź model na podstawie urządzenia* czyta model znany Home Assistant. Model rysuje kamerę na ścianie i podaje **kąt widzenia** i **zasięg**; oba można ustawić ręcznie. **Obrót** ją obraca, **Pochylenie w dół** obniża spojrzenie. *Rysuj pole widzenia* kładzie je przed kamerą: bladoniebieskie, czerwone i pulsujące, gdy coś widzi. Poza **Osobą** i **Samochodem** *Inne wykrycia* obejmują ciężarówkę, motocykl, rower, psa, kota, ptaka, zwierzę, paczkę. Poza edytorem pole widzenia jest rysowane tylko wtedy, gdy kamera coś widzi: w pozostałym czasie widać tylko kamerę.

### 6.22 Lodówki i zamrażarki

Umieszczona z katalogu jak każdy obiekt (✎ → *Obiekty*: lodówka, lodówka side by side, zamrażarka szufladowa, zamrażarki skrzyniowe w trzech rozmiarach, chłodziarka do wina), lodówka ma **nadzór**: jej **czujnik drzwi** otwiera w widoku drzwi (lub unosi pokrywę), a **alarm** włącza się, gdy drzwi pozostają otwarte dłużej niż opóźnienie lub gdy **temperatura** przekracza próg (domyślnie z katalogu: 8 °C lodówka, −15 °C zamrażarka). W alarmie miga na czerwono, ikona mówi dlaczego, a alarm liczy się w plakietce. Urządzenia (✎ → *Urządzenia*) obejmują też **suszarkę** i **piekarnik**, a poświata na podłodze pokazuje pracującą maszynę.

### 6.23 Zwierzęta

Kot, pies: *Dodaj zwierzę*, jego **nazwa**, **gatunek** (kot, pies, inne zwierzę) i **kolor**. Zwierzę jest oznaczone tam, gdzie kamera widziała je ostatnio, na środku tego, na co patrzy na ziemi, z informacją, jak dawno: dla kota detektor kotów kamery (Frigate: `cat`), w przeciwnym razie jej detektor zwierząt (Reolink: `animal`); dla psa tak samo. **Kamery, które mogą je widzieć** ogranicza wyszukiwanie do niektórych kamer (kot sąsiada przechodzi przy bramie…). Czas to moment, w którym detektor przestał je widzieć, albo teraz, jeśli wciąż je widzi.

### 6.24 Kamery: pozycja wykryć Frigate

W oknie kamery, *Pozycja na planie (Frigate)*: **nazwa kamery we Frigate** (domyślnie nazwa encji), **rozmiar obrazu detekcji**, gdy integracja go nie znajdzie, oraz **Kalibruj**: otwiera się obraz kamery, kliknij **4 dobrze rozłożone punkty na ziemi** (rogi tarasu, płyty, podstawa bramy…), a potem **te same 4 punkty na planie**. Wykrycia trafiają wtedy na swoje miejsce, nawet przy nachylonej kamerze szerokokątnej. *Usuń kalibrację* wraca do szacowania z kierunku.

### 6.25 Radary obecności

Radar mmWave śledzący kilka celów (HLK-LD2450, Aqara FP2, Everything Presence…): *Dodaj radar*, umieść go na ścianie jak kamerę — skierowany do pokoju — i wybierz czujnik **X** jego pierwszego celu; pozostałe (Y, cele 2 i 3) zostaną znalezione po nazwach. Odległości w mm lub cm są rozpoznawane; *Zamień lewo i prawo* poprawia radar zamontowany odwrotnie. Każdy cel to mała kropka poruszająca się w pokoju; `show_radar: false` je ukrywa.

### 6.26 Kamera na ekranie

Telewizor, ekran lub tablet postawiony z katalogu (✎ → *Obiekty*) może pokazywać **obraz kamery**: *Kamera na ekranie*, kamera i kiedy ją pokazywać — cały czas albo **gdy czujnik się uruchomi** (dzwonek, czujnik ruchu) i przez ile sekund. Obraz jest odświeżany co dwie sekundy, w rogu miga czerwona kropka.

### 6.27 Symulacja obecności

Integracja tworzy przełącznik **Symulacja obecności**. Włączony, i dopóki **nikogo nie ma** (wszystkie osoby Home Assistant poza domem lub alarm uzbrojony w trybie nieobecności lub urlopu — albo zawsze, jeśli wybrano), co minutę przywraca **wybrane światła i rolety** do stanu sprzed **7 dni** (od 1 do 28), odczytanego z historii, z losowym przesunięciem o kilka minut, innym każdego dnia. Są to światła, przełączniki, wentylatory, booleany i rolety; nic nie jest zmieniane, jeśli stan już się zgadza. Sekcja *Symulacja obecności* edytora je wybiera (*Dodaj te z planu* bierze umieszczone światła i rolety), włącza lub wyłącza przełącznik, a *Zobacz odtwarzany dzień* uruchamia powrót w czasie na dniu, który będzie odtwarzany. Ponieważ odtwarza to integracja, karta nie musi być otwarta; przełącznik może też włączyć automatyzacja.

### 6.28 Cena prądu

W ✎ → *Przepływ energii*: **czujnik ceny** (€/kWh; jego nadchodzące ceny są odczytywane z atrybutów, gdy je ma: Nordpool, Octopus, EPEX Spot, Tibber…), **kolory Tempo** na dziś i jutro (integracja RTE Tempo: niebieski, biały, czerwony) oraz **godziny pozaszczytowe**: czujnik włączony w ich trakcie lub godziny takie jak `22:00-06:00, 12:00-14:00`.

### 6.29 Bluetooth

Sekcja *Bluetooth* wymienia każdy skaner z jego stanem: **aktywny**, **milczy** (nic nie słyszał od 5 minut), **wyłączony** — domyślne ustawienie Shelly w Home Assistant: *Włącz (pasywny)* ustawia go bez wchodzenia w jego opcje, tryb pasywny wystarcza —, ustawiony, ale **nie działa**, firmware zbyt stary lub **Gen1** (brak Bluetooth). Mówi też, gdzie stoi: umieszczony (tam, gdzie jedna z encji jego urządzenia), na środku pokoju jego obszaru lub nieumieszczony; 📍 umieszcza go ręcznie. *Sygnał przy 1 m* i *Tłumienie ścian* dostrajają przeliczanie sygnału na odległość: jeśli przedmioty wydają się zbyt daleko od skanerów, obniż tłumienie.

### 6.30 Święta

Sekcja *Święta* włącza lub wyłącza każde święto oraz ustawia jego daty i dekoracje; 👁 *Pokaż* pokazuje je od razu. Miejsca są wyznaczane z planu, przy drzwiach widocznych w pierwszym widoku: 📍 *Umieść* stawia choinkę lub bałwana gdzie indziej. *Lampki podążają za* łączy je z prawdziwym światłem lub gniazdkiem.

![Sekcja Święta](../images/demo-fete-editeur.jpg)

Własne dekoracje ustawia się w ✎ → *Meble i przedmioty* (choinka, prezenty, bałwan, świecący renifer, dynia, koszyk z pisankami): widać je tylko w czasie ich święta oraz zawsze, gdy ta sekcja jest otwarta.

Automatyzacja może w dowolnej chwili uruchomić święto na otwartych kartach: `event` to `fireworks`, `christmas`, `halloween` lub `easter`, `duration` w sekundach, `config_entry_id` ogranicza do jednego domu.

```yaml
action: house_view.play_event
data:
  event: fireworks
  duration: 60
```

## 7. Konfiguracja (⚙)

![Konfiguracja](../images/33-configuration.jpg)

- **Demo**: zob. [Tryb demo](#9-tryb-demo).
- **Plan** i **teren**: zob. [pierwsze uruchomienie](#4-pierwsze-uruchomienie-plan-i-teren).
- **GitHub backup**: ustaw **prywatne** repozytorium w opcjach integracji (*Ustawienia → Urządzenia oraz usługi → House View → Konfiguruj → kopia zapasowa GitHub*: repozytorium `właściciel/nazwa`, token *fine-grained* z *Contents: read and write*, gałąź, folder), potem *Back up to GitHub* / *Restore from GitHub*. Repozytorium publiczne jest odrzucane: zawierałoby plan Twojego domu. Nad dwoma przyciskami **Zapisane w Home Assistant** wymienia to, co ma integracja (plan, teren, zmiany, zdjęcie lotnicze) z datą ostatniego zapisu: kopia może wysłać tylko to, co jest tam wymienione, a jej komunikat mówi, co zostało zapisane, co było już aktualne, czego tu nie ma i co odrzucił GitHub. Zmiany wciąż oczekujące są zapisywane przed kopią.
- **Edit protection**: przed otwarciem edytora i konfiguracji może być wymagane hasło (opcje integracji → ochrona edycji). Karta prosi o nie ponownie po 10 minutach bez zmian; przycisk 🔒 blokuje od razu. Oglądanie, przybliżanie, sterowanie światłami czy odkurzaczem pozostają wolne.
- **Edits file**: eksport lub import wszystkich edycji (encje, nawadnianie, ogrodzenia…) w pliku JSON. *Export the corrected terrain* zapisuje dodatkowo rzeźbę terenu taką, jaką pokazuje widok, z zastosowanymi poprawkami gruntu, jako plik terenu dla innego narzędzia: poprawki pozostają w edycjach, więc nie wczytuj go jako terenu tego domu.

## 8. Kilka domów

Dom wakacyjny, domek w górach… Każdy dom to **wpis** integracji, z własnym planem, terenem i edycjami.

1. *Ustawienia → Urządzenia oraz usługi → House View → Dodaj wpis*.
2. Nadaj mu nazwę (inną niż pozostałe) i lokalizację.
3. W karcie (edytor wizualny) wybierz wyświetlany **dom**: lista pojawia się, gdy są co najmniej dwa. W YAML: `home: <id wpisu>`.
4. Zaimportuj jego plan i pobierz teren jak w [rozdziale 4](#4-pierwsze-uruchomienie-plan-i-teren).

Usunięcie wpisu usuwa jego dokumenty; pozostałe domy nie są ruszane.

## 9. Tryb demo

Aby nagrać lub zaprezentować widok **bez pokazywania swojego domu ani lokalizacji**.

Demo jest **domyślnie ukryte**. Najpierw je włącz: *Ustawienia → Urządzenia oraz usługi → House View → Konfiguruj → Demo*, odznacz *Ukryj demo*; sekcja **Demo** pojawi się wtedy w ⚙.

1. ⚙ → **Demo** → *Load the demo*: dodany zostaje dom „Démo” z fikcyjną lokalizacją (45° N); Twoje domy nie są ruszane. Zaczyna się **pusty i płaski**, aby można go było nagrywać od początku.

   ![Dom demonstracyjny, pusty](../images/03-demo-chargee.jpg)

2. Zaimportuj `demo-maison.sh3d` (*Download demo-maison.sh3d* w ⚙) przez *Import a plan*.
3. *Fetch the terrain*: pobieranie przechodzi przez swoje kroki i przynosi fikcyjny teren na trzech tarasach (sad, dom, ogród z basenem i oczkiem), bez żadnego dostępu do sieci.

Encje demo są **symulowane przez kartę**: w Home Assistant nic nie powstaje i nic z Twojego domu się nie pojawia. **Scenariusz dnia** (1 h co 2 s) ożywia dom: rano rolety w górę, nawadnianie o świcie, odkurzacz przed południem, robot basenowy po południu, okna otwarte do wietrzenia, wyciek wody przed kolacją, wieczorem światła włączone i rolety zamknięte. Panele słoneczne produkują wraz ze słońcem, pralka pierze rano, zmywarka po obiedzie, a drukarka 3D w garażu po południu.

Przycisk **🎬 Demo** (menu ⋮) wstrzymuje scenariusz, ustawia godzinę i ręcznie wywołuje zdarzenie (rolety, światła, odkurzacz, nawadnianie, robot basenowy, wyciek, dym, zapomniane okno). Dotknięcie symulowanej encji ją przełącza; zmiana trwa do następnego ruchu scenariusza.

![Panel demo](../images/31-demo-panneau.jpg)

*Reset the demo* przywraca stan początkowy; *Leave the demo* wraca do Twojego domu. Dom Démo usuwa się jak każdy inny wpis integracji.

## 10. Opcje karty

Ustawia się je w edytorze wizualnym karty (pulpit w trybie edycji → *Edytuj* na karcie), w sekcjach.

| Opcja | Zastosowanie | Domyślnie |
|---|---|---|
| `home` | Wyświetlany dom (kilka domów) | pierwszy |
| `mode` | `live` (czas rzeczywisty) lub `simulation` (suwaki godziny, daty i pogody) | `live` |
| `weather_entity` | Encja pogody | — |
| `rain_entity` | Czujnik deszczu lub natężenia opadu (mm/h) | — |
| `wind_speed_entity`, `wind_bearing_entity` | Własne czujniki wiatru | — |
| `temperature_entity` | Termometr zewnętrzny: zastępuje temperaturę z encji pogody i mówi, czy zbiorniki zamarzają | — |
| `view` | Widok początkowy (jego identyfikator lub nazwa) | — |
| `show_views`, `show_levels` | Przyciski widoków, poziomów | tak |
| `show_entities` | Umieszczone encje | tak |
| `show_alarms` | Plakietka alarmu | tak |
| `show_airing` | Alerty wietrzenia na oknach (Window Airing) | tak |
| `show_alarm_banner`, `room_alarm_blink` | Baner nowego alarmu; podłoga pomieszczenia z alarmem migająca na czerwono | tak |
| `co2_alarm` | Czujnik CO2 powyżej tego poziomu to alarm krytyczny (0: nigdy). | 1500 |
| `room_panel`, `room_power_domains` | Panel przybliżonego pomieszczenia; co przełącza jego przycisk | tak, `light` |
| `show_people` | Śledzone przedmioty (telefony, klucze…) i zwierzęta | tak |
| `show_frigate` | Osoby i zwierzęta widziane przez Frigate, na swoim miejscu na planie (skalibrowane kamery) | tak |
| `show_radar` | Cele radarów obecności | tak |
| `show_ble` | Przedmioty do odnalezienia zlokalizowane przez skanery Bluetooth (Shelly, proxy) | tak |
| `show_festive` | Dekoracje świąteczne: Boże Narodzenie, Halloween, Wielkanoc, fajerwerki | tak |
| `kiosk_idle`, `kiosk_orbit` | Tablet ścienny: powrót po tylu sekundach bez dotyku (0: nigdy); potem krążenie wokół domu | 0, nie |
| `night_dim`, `night_from`, `night_to` | Przyciemnianie w nocy (%), od zachodu do wschodu słońca lub między dwiema godzinami | 0 |
| `tap_action` | Dotknięcie pomieszczenia: `zoom`, `toggle_lights`, `none` | `zoom` |
| `movable_camera` | Ruchoma kamera | tak |
| `touch_gestures` | Gesty na ekranie dotykowym: `orbit` (jeden palec obraca, dwa palce przesuwają i przybliżają), `map` (jeden palec przesuwa, dwa palce przybliżają, obracają i pochylają) | `orbit` |
| `height`, `min_height` | Wysokość karty (`fill`, `aspect`, w px lub `vh`) | `fill`, 320 |
| `fps_cap` | Maksymalna liczba klatek na sekundę (tablet ścienny) | 30 |
| `quality` | Jakość obrazu: `auto` (lżejszy podczas ruchu kamery, gdy ekran nie nadąża), `low` (słaby ekran), `high` (nigdy nie obniżany) | `auto` |
| `keep_scene` | Minuty, przez które scena pozostaje gotowa po zniknięciu karty z ekranu (0: zwalniana od razu) | 10 |
| `auto_reload` | Przeładuj stronę samoczynnie po aktualizacji karty, gdy tylko nikt z niej nie korzysta (ekran ścienny); w przeciwnym razie proponuje to przycisk | `false` |
| `year_seconds` | Czas trwania „Simulate a year” (5 do 60 s) | 10 |
| `toolbar_buttons` | Narzędzia pozostające na pasku (`find`, `voice`, `energy`, `replay`, `summary`, `network`, `guest`, `preview`, `year`, `camera`, `sim`, `edit`, `setup`) | brak |
| `hide_menu` | Ukrycie menu ⋮ przed osobami niebędącymi administratorami | nie |
| `adaptive_resolution` | Mierzy płynność i obniża rozdzielczość nieruchomego obrazu, gdy ekran nie nadąża (poza `quality: high`) | tak |
| `max_pixel_ratio` | Limit rozdzielczości w pikselach na piksel ekranu (np. `0.75` na tablecie ściennym) | ekran |
| `show_fps` | Płynność, rozdzielczość i identyfikator przeglądarki w rogu widoku | nie |
| `allow_edit` | `false`: ani edytora ✎, ani konfiguracji ⚙, nawet dla administratorów: z widoku można tylko korzystać | tak |
| `hidden_tools` | Narzędzia usunięte z paska i menu ⋮ (`find`, `voice`, `energy`, `replay`, `summary`, `network`, `guest`, `preview`, `year`, `camera`, `sim`, `demo`, `edit`, `setup`) | brak |
| `browsers` | Opcje dla przeglądarki: identyfikator lub wzorzec z `*`, przypisany do zmienianych opcji. Przeglądarkę nazywa się raz przez `?browser_id=<nazwa>` w adresie pulpitu lub w edytorze karty (który pokazuje też zastosowane wpisy); bez nazwy używany jest identyfikator browser_mod lub wygenerowany | brak |
| `guest_mode` | Zawsze w trybie gościa, bez wyjścia (tablet w pokoju gościnnym) | nie |
| `guest_allow` | Czym gość może sterować: `lights`, `covers`, `climate`, `media`, `switches`, `scenes`, `vacuum` | `lights`, `covers`, `climate`, `media`, `scenes` |
| `light_entities` | Ograniczenie uwzględnianych świateł | wszystkie |
| `vacuum_entity`, `vacuum_poll`, `vacuum_rate`, `vacuum_show_floor`, `vacuum_progress_entity` | Robot sprzątający | — |

W trybie **symulacji** panel *Simulation* (menu ⋮) ustawia godzinę (z odtwarzaniem), datę, pogodę, chmury, deszcz, wiatr, temperaturę, śnieg i lód na zbiornikach.

![Panel symulacji](../images/32-simulation.jpg)

## 11. Częste pytania

**Pomieszczenie pozostaje ciemne, jego światła się nie pokazują.**
Sprawdź, czy jest połączone z obszarem Home Assistant ([6.5](#65-pomieszczenia--obszary-home-assistant)) i czy jego światła są przypisane do tego obszaru.

**Słońce lub pory roku się nie zgadzają.**
Kompas planu Sweet Home 3D musi być ustawiony (szerokość i północ), a lokalizacja domu musi być poprawna (opcje wpisu House View).

**Dom unosi się nad terenem lub w niego zapada.**
Popraw wysokość w ⚙ → *Terrain (DTM)* albo ponownie uruchom automatyczne dopasowanie.

**Etykieta się nie pojawia.**
Etykieta zasłonięta przez dach lub kondygnację nie jest pokazywana (chyba że z *Shown over the roof*), a etykieta pomieszczenia pojawia się tylko po przybliżeniu jej pomieszczenia. Przy edytorze otwartym na *Placed entities* widać wszystkie etykiety warstwy (przygaszone, gdy są zasłonięte).

**Mapa robota nie jest wyrównana.**
Z oficjalną integracją Roborock wskaż stację na mapie dotknięciem, potem ustaw obrót. Z ekstraktorem map (Roborock Custom Map, Xiaomi Cloud Map Extractor) wybierz jego encję: mapa układa się sama.

**Na gruncie nie ma zdjęcia lotniczego.**
W ⚙ → *Terrain (DTM)* sprawdź, czy *Aerial photo on the ground* jest zaznaczone. Jeśli pobieranie zgłasza „ground texture unavailable”, przyczyna w nawiasie pochodzi z usługi IGN; spróbuj ponownie później.

**Chcę pokazać widok bez pokazywania swojego domu.**
Użyj [trybu demo](#9-tryb-demo).

**Widok przycina się na Raspberry Pi lub tablecie ściennym.**
W opcjach karty ustaw *Rendering quality* (`quality`) na `low` i obniż `fps_cap`; pomaga też niższa rozdzielczość ekranu. W trybie `auto` obraz sam staje się lżejszy podczas ruchu kamery, gdy ekran nie nadąża, a w spoczynku odzyskuje pełną szczegółowość.

**Widok wczytuje się od nowa, gdy wracam z innego pulpitu.**
Scena pozostaje gotowa przez dziesięć minut po zniknięciu z ekranu, potem jej pamięć jest zwalniana: po tym czasie jest przy powrocie odczytywana i budowana od nowa. Zwiększ `keep_scene` (w minutach), aby trzymać ją dłużej.

**Czy po aktualizacji wyświetlana karta jest tą nową?**
Tak: karta jest zawsze ładowana pod odciskiem pliku, który jest na serwerze, więc wystarczy odświeżyć przeglądarkę (bez czyszczenia pamięci podręcznej). Strony pozostawione otwarte pokazują na pasku niebieski przycisk *Nowa wersja karty*; z opcją `auto_reload` tablet ścienny przeładowuje się sam, gdy nikt z niego nie korzysta. Uruchom ponownie Home Assistant, gdy o to poprosi po aktualizacji integracji; karta jedynie zbudowana ponownie (rozwój) tego nie wymaga.

## 12. Opinie i pomysły

Każde zgłoszenie się liczy. Przy zgłaszaniu błędu formularz pyta o wersje karty i Home Assistant, przeglądarkę i rodzaj planu; zrzut ekranu i komunikaty konsoli przeglądarki (F12) pozwalają naprawić go znacznie szybciej. Pomysły i pytania trafiają do Discussions, gdzie każdy może je komentować i na nie głosować.

🐞 [Zgłoś błąd](https://github.com/Elwinmage/ha-house-view-component/issues/new?template=bug_report.yml) · 💡 [Zaproponuj funkcję](https://github.com/Elwinmage/ha-house-view-component/discussions/new?category=ideas) · 💬 [Zadaj pytanie lub pokaż swój dom](https://github.com/Elwinmage/ha-house-view-component/discussions)
