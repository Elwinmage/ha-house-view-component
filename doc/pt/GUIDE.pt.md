# House View: guia de instalação, configuração e utilização

O House View mostra a sua casa em 3D no Home Assistant. A planta desenhada no Sweet Home 3D assenta no relevo real do terreno e é iluminada pelo sol do momento. A vista mostra também o tempo, as estações da vegetação, as luzes de cada divisão e o estado dos seus aparelhos (estores, janelas, robô aspirador, rega, piscina, alarmes…).

Todas as imagens deste guia foram tiradas na **habitação de demonstração** fornecida com a integração: uma casa, um terreno e entidades fictícios. Mostram a interface francesa do cartão. O cartão existe em francês e em inglês: os textos do cartão citados abaixo são os da interface inglesa; os do Home Assistant, em português.

![Vista geral da casa de demonstração](../images/06-vue-generale.jpg)

> [!TIP]
> **Encontrou um erro? Tem uma ideia?** O House View cresce com as suas sugestões.
>
> 🐞 [Reportar um erro](https://github.com/Elwinmage/ha-house-view-component/issues/new?template=bug_report.yml) · 💡 [Sugerir uma funcionalidade](https://github.com/Elwinmage/ha-house-view-component/discussions/new?category=ideas) · 💬 [Fazer uma pergunta ou mostrar a sua casa](https://github.com/Elwinmage/ha-house-view-component/discussions)

## Índice

1. [O que é preciso](#1-o-que-é-preciso)
2. [Instalação](#2-instalação)
3. [Adicionar o cartão a um painel](#3-adicionar-o-cartão-a-um-painel)
4. [Primeira configuração: a planta e o terreno](#4-primeira-configuração-a-planta-e-o-terreno)
5. [Utilizar a vista](#5-utilizar-a-vista)
6. [O editor](#6-o-editor)
7. [A configuração (⚙)](#7-a-configuração-)
8. [Várias habitações](#8-várias-habitações)
9. [O modo demo](#9-o-modo-demo)
10. [Opções do cartão](#10-opções-do-cartão)
11. [Perguntas frequentes](#11-perguntas-frequentes)
12. [Sugestões e ideias](#12-sugestões-e-ideias)

---

## 1. O que é preciso

- **Home Assistant 2026.3 ou mais recente**. A limpeza por divisões e o ícone da integração precisam dele; o resto funciona com versões anteriores.
- **Uma planta da casa**. A mais completa é uma planta do **Sweet Home 3D** (`.sh3d`, gravada com a versão 5.3 ou mais recente); um ficheiro **IFC** (ArchiCAD, Revit, FreeCAD…) ou uma planta **SVG** também servem, e sem qualquer ficheiro o cartão desenha uma simples ([4.2](#42-criar-uma-planta-simples)). Numa planta do Sweet Home 3D, o que conta:
  - um **nível por piso** (rés-do-chão, primeiro andar, cave…);
  - as **paredes**;
  - as **divisões**, desenhadas com a ferramenta *Criar divisões* e **com nome**: o nome serve para as ligar às áreas do Home Assistant;
  - as **portas e janelas** do catálogo (recortam as paredes e podem ser animadas);
  - a **bússola** ajustada à sua latitude e ao norte (o sol e as estações dependem dela);
  - opcional: móveis, luzes, árvores e objetos do jardim (arrecadação, portão, piscina…).
- **Áreas no Home Assistant** para as suas divisões, com as luzes, sensores e estores atribuídos a elas: é assim que a vista sabe o que mostrar e onde.

Não precisa de fornecer o terreno (relevo, edifícios vizinhos, estradas, cadastro, fotografia aérea): a integração descarrega-o sozinha (ver [4.4](#44-obter-o-terreno)).

## 2. Instalação

### 2.1 Instalar a integração

**A partir do Marketplace** (recomendado): o House View está no seu catálogo, não há nenhum repositório a adicionar.

1. Abra o repositório no Marketplace com este botão: [![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Elwinmage&repository=ha-house-view-component&category=integration), ou pesquise **House View** em *Definições → Marketplace*.
2. Clique em «Instalar».

Num Home Assistant anterior a 2026.11, os mesmos passos funcionam no HACS; reinicie depois o Home Assistant.

**À mão**: descompacte `house_view.zip` da versão mais recente (contém o cartão compilado) em `config/custom_components/house_view/` e reinicie.

> O cartão (o ficheiro JavaScript) vem com a integração e é carregado sozinho em todos os painéis: **não há recurso Lovelace a adicionar** à mão.

### 2.2 Adicionar a habitação

1. *Definições → Dispositivos e Serviços → Adicionar Integração →* **House View**.
2. Dê um **nome** à habitação (por exemplo «Casa») e verifique a sua **localização** no mapa: por omissão é a do Home Assistant. Mova o marcador para a casa se necessário: serve para o sol, as estações e a descarga do terreno.
3. Confirme.

Cada habitação é uma entrada da integração; para uma segunda casa, ver [Várias habitações](#8-várias-habitações).

## 3. Adicionar o cartão a um painel

1. Abra um painel, passe ao modo de edição, *Adicionar cartão* e procure **House View**.
2. As opções ajustam-se no editor visual do cartão (ver [Opções do cartão](#10-opções-do-cartão)). No início, só a entidade meteorológica é útil.

Em YAML, o mínimo é:

```yaml
type: custom:house-view-card
weather_entity: weather.casa
```

**Para o ver em grande**, coloque o cartão numa vista do tipo **Secções** e ponha-o em **largura total**: no editor do cartão, separador *Disposição*, ative a largura total. Com a opção `height: fill` (por omissão), ocupa então toda a largura e altura disponíveis. Uma vista do tipo *Painel* (um só cartão) também dá o ecrã inteiro.

Enquanto nenhuma planta for importada, o cartão mostra uma mensagem e um botão **⚙ Setup** (visível apenas para os administradores).

![Cartão vazio, antes da importação da planta](../images/01-carte-vide.jpg)

## 4. Primeira configuração: a planta e o terreno

Abra ⚙ **Setup** (botão do cartão vazio, ou **menu ⋮ → Setup**).

![O painel de configuração de um cartão vazio](../images/02-configuration-vide.jpg)

### 4.1 Importar a planta

Em **Plan of the house**, clique em *Import a plan* e escolha o seu ficheiro: Sweet Home 3D (`.sh3d`), IFC (`.ifc`) ou SVG (`.svg`). A planta é lida no navegador (só a estrutura é guardada: níveis, paredes, divisões, aberturas, luzes, móveis, vegetação) e um **relatório** lista o que foi encontrado, com eventuais observações (nível sem divisões, bússola não ajustada…).

![A planta importada e o seu relatório](../images/04-plan-importe.jpg)

A casa aparece logo sobre um chão plano. Os móveis são desenhados com os seus **próprios modelos 3D**, os do ficheiro do Sweet Home 3D (aligeirados, uma cor por material, a cor média de uma textura); a caixa *Furniture drawn with the 3D models of the plan* volta às formas simples. Um móvel cujo modelo está noutro formato que não OBJ fica uma caixa, ou o objeto do catálogo com o seu nome.

> **Conselho**: se uma divisão não tiver uma área do Home Assistant com o mesmo nome, a configuração assinala-o. Poderá ligá-la à mão no editor ([6.5](#65-divisões--áreas-do-home-assistant)).

**Os formatos**:

- **Sweet Home 3D**: níveis, paredes, divisões, portas e janelas, luzes, móveis e vegetação.
- **IFC** (exportado pelo ArchiCAD, Revit, FreeCAD, BlenderBIM…): os pisos tornam-se níveis e os espaços (`IfcSpace`) divisões, com as paredes, as portas e as janelas. Lembre-se de exportar os espaços: sem eles não há divisões, e portanto nem luzes nem ligação às áreas.
- **SVG** (planta desenhada para o ha-floorplan, ou com o Inkscape): cada forma fechada com um nome (o seu id, a sua etiqueta do Inkscape ou um `<title>`) é uma divisão; o id `area.sala` dá «Sala». As camadas do Inkscape que contêm divisões tornam-se níveis. Corrija a **escala** (*Scale: SVG units per meter*) se o tamanho indicado não corresponder. Um SVG feito de retângulos abre-se na planta simples, para acrescentar portas e janelas.
- **NeonPlan 3D** (beta, `.json`): o ficheiro de *Exportar planta* do NeonPlan, a sua cópia de segurança completa (planta principal) ou o seu formato de importação simples. São retomados os pisos, as divisões com a sua área, as paredes divisórias, as portas e janelas com os seus sensores (contacto, estore), os candeeiros ligados a uma luz, os móveis (objetos do catálogo quando existe um), as câmaras e outros dispositivos colocados; não as zonas exteriores nem o telhado por secções. Importar de novo a planta substitui o que uma importação anterior tinha acrescentado; o resto das suas alterações mantém-se. No outro sentido, *Exportar para o NeonPlan* dá um ficheiro a carregar no NeonPlan com *Cópia de segurança → Importar…* (com entidades), e *Exportar no formato de importação do NeonPlan* o formato simples, sem entidades. O terreno, o jardim, a piscina, os veículos e os painéis solares ficam na vista.

Com uma planta IFC, SVG ou simples, cada divisão recebe uma luz de teto acesa pelas luzes da sua área.

### 4.2 Criar uma planta simples

Não tem planta? *Create a simple plan* (em **Plan of the house**) abre um editor de divisões retangulares; a vista 3D atualiza-se por trás.

![A planta simples: divisões, portas e janelas, e a vista 3D por trás](../images/35-plan-simple.jpg)

- **Divisões**: *＋ Room* acrescenta uma ao lado da anterior, com o nome de uma área do Home Assistant ainda não usada. Arraste uma divisão para a mover e as suas pegas para a redimensionar: as arestas colam-se às divisões vizinhas, que partilham então a parede. Os campos da divisão selecionada ajustam o nome, a **área do HA**, a largura, a profundidade e a posição.
- **Portas e janelas**: escolha *＋ Window*, *＋ Patio door* ou *＋ Door* e depois clique na parede da divisão onde fica. Arraste-a ao longo da parede e ajuste a largura, a altura e o peitoril.
- **Níveis**: *＋ Level* acrescenta um piso que copia o contorno das divisões de baixo, para mudar o nome e voltar a dividir; o pé-direito ajusta-se por nível. O contorno do nível de baixo continua visível a tracejado.
- **Telhado e orientação**: telhado automático, de duas águas ou plano; ângulo do norte (o ajuste ao terreno corrige-o depois).

A planta grava-se sozinha e volta a abrir-se com *Edit the simple plan*. Uma planta simples substitui uma planta importada, após confirmação; as entidades colocadas, a rega, as vedações… são mantidas. **Ctrl+Z** e as setas **↶ ↷** no topo do painel anulam e refazem as alterações da planta.

### 4.3 Partir do mapa do robô

Se um robô aspirador mapeou a casa e um extrator de mapa (Xiaomi Cloud Map Extractor, Roborock Custom Map…) dá as suas divisões (atributo `rooms`), o botão *Plan from the robot's map* cria uma planta simples com essas divisões, no seu tamanho e lugar. São retângulos aproximados, e só os do nível do robô: ajuste-os e depois acrescente portas, janelas e outros níveis na planta simples.

### 4.4 Obter o terreno

O terreno não é para medir nem para desenhar: a integração descarrega-o de dados públicos e gratuitos, recolhidos por avião (laser LiDAR e fotografias aéreas do IGN em França, levantamentos LiDAR abertos de muitos países) ou por satélite (modelo mundial Copernicus de 30 m).

![Um jardim em declive reconstruído no cartão: muros de suporte, escadas, terraços, acesso, vedações e portões, piscina, lago e aspersores, sobre o relevo real](../images/vitrine.jpg)

Em **Terrain (DTM)**:

1. **Source**: *Automatic (by country)* escolhe os serviços do IGN em França e os dados abertos mundiais noutros locais (Mapterhorn para o relevo, OpenStreetMap para os edifícios e as estradas).
2. **Latitude / longitude**: tiradas da localização da habitação, ou seja, da configuração do Home Assistant (*Definições → Sistema → Geral*), a menos que a tenha alterado ao adicionar a habitação. Pode alterá-las aqui.
3. **Size**: tamanho do terreno à volta da casa (120 m por omissão).
4. Opções (França): modelo de superfície (árvores e ajuste automático), edifícios, estradas e cadastro, fotografia aérea ou mapa do IGN sobre o chão; ajuste ao edifício mais próximo (a localização do Home Assistant é muitas vezes aproximada).
5. Clique em **Fetch the terrain**. Os passos aparecem por baixo do formulário (localização, relevo, superfície, edifícios e estradas, fotografia).

![Obtenção do terreno em curso](../images/05-terrain-recuperation.jpg)

No fim, a planta é **ajustada automaticamente** ao terreno (rotação, deslocamento, altura), as árvores detetadas são plantadas e aparecem o relevo, as estradas e a fotografia.

Também pode carregar um ficheiro de terreno (*Load a terrain .json*) ou retocar o ajuste à mão (rotação, deslocamento, altura) na mesma secção.

À volta da casa, o terreno pára na face exterior das paredes e fica sob os pavimentos, seja qual for a altura que lhe der: uma cave, ou um piso meio enterrado numa encosta, mantém as suas divisões livres da terra que se encosta às suas paredes. Isto segue as divisões da planta e as paredes que as rodeiam, piso a piso; quando a cave ocupa apenas uma parte da casa, o terreno é mantido sob o resto do rés-do-chão.

## 5. Utilizar a vista

![A vista geral](../images/06-vue-generale.jpg)

### 5.1 Deslocar-se

- **Arrastar** para rodar, **roda ou beliscar** para fazer zoom, **clique direito / dois dedos** para deslocar.
- O zoom faz-se **onde está o ponteiro, ou entre os dedos**, e o chão acompanha os dedos ao deslocar. Num ecrã tátil, **um dedo mantido** sobre a vista traz esse ponto para o centro.
- Num ecrã tátil, a opção `touch_gestures: map` troca os papéis, como num mapa: **um dedo** desloca, **dois dedos** aproximam, rodam (girando um à volta do outro) e inclinam (deslizando juntos para cima ou para baixo).
- As **vistas** em baixo (Vista geral, Sem telhado, um corte por piso, De cima) reposicionam a câmara. Pode gravar as suas no editor ([6.11](#611-árvores-objetos-exteriores-e-correções-do-chão)).
- Os **níveis** no canto superior esquerdo (Roof, Ground floor, First floor) mostram ou escondem o telhado e cada piso; 🌡 colore as divisões segundo a sua temperatura.

![Os botões dos níveis e das vistas](../images/34-vues-niveaux.jpg)

| Corte do rés-do-chão | Vista de cima |
|---|---|
| ![Corte do rés-do-chão](../images/07-coupe-rez-de-chaussee.jpg) | ![Vista de cima](../images/08-vue-dessus.jpg) |

### 5.2 As divisões

- Um **toque numa divisão** faz zoom sobre ela (o telhado e os pisos acima desaparecem). Um **segundo toque** acende ou apaga as suas luzes. O botão **← Room** volta à vista anterior.
- Com o zoom numa divisão, só aparecem **as entidades dessa divisão** (as da vista geral desaparecem); o robô aspirador continua visível se lá estiver.

![Zoom na sala: humidade, CO₂, estore e TV da divisão](../images/09-zoom-sejour.jpg)

### 5.3 A coluna da esquerda: o painel geral

Por baixo dos níveis, o **painel geral** reúne os sensores e comandos de toda a casa (temperatura exterior, alarme, bomba, rega…). Um toque alterna o que pode ser alternado e abre a ficha dos restantes.

### 5.4 A barra e o menu ⋮

No canto superior direito:

- o **distintivo de alarme**: verde quando está tudo bem, vermelho com o número de alarmes ativos;
- um botão por **robô aspirador**;
- o menu **⋮**, que reúne as ferramentas ocasionais e a administração.

![O menu ⋮](../images/10-menu.jpg)

| Entrada | Função |
|---|---|
| Preview | Forçar uma estação, um tempo ou um momento do dia |
| Simulate a year | Passar as estações de um ano em poucos segundos |
| Lock the camera | Fixar a câmara nas vistas (ecrã de parede) |
| Simulation | Ajustes do modo de simulação (se o cartão estiver em modo de simulação) |
| Demo | Painel da habitação de demonstração |
| Editor ✎ | Colocar entidades, rega, vedações… (administradores) |
| Setup ⚙ | Planta, terreno, cópia de segurança, proteção (administradores) |

As ferramentas que usa muitas vezes podem ficar na barra (opção *Buttons in the toolbar*), e o menu pode ser escondido de quem não é administrador (opção *Hide the ⋮ menu*).

### 5.5 Os alarmes

Os sensores de fumo, gás, monóxido de carbono, fuga de água, problema, calor, frio e sabotagem, e as centrais de alarme disparadas, são detetados sozinhos. Quando um alarme dispara, o distintivo fica vermelho e a **divisão em causa** mostra um sino vermelho com o número de alarmes. Um toque abre a lista; um toque num alarme abre a sua ficha; o sino riscado ignora-o.

![Uma fuga de água na lavandaria](../images/13-alarmes.jpg)

### 5.6 Tempo, sol e estações

- O **sol** segue a hora e a data da habitação; as **sombras** rodam ao longo do dia.
- O **tempo** vem da entidade meteorológica (chuva, neve, trovoada, nevoeiro, nuvens, vento). Um pluviómetro ou sensores de vento próprios podem corrigi-lo (ver as opções).
- A **vegetação** e a **relva** seguem as estações do clima da latitude: quatro estações em zona temperada, inverno longo e verão curto perto dos polos, estação das chuvas e estação seca entre os trópicos. Tudo se inverte no hemisfério sul.
- **Preview** (menu ⋮): force uma estação, um tempo ou um momento, combináveis; regresso ao direto com *Preview… ✕* ou ao fim de 3 minutos.

| Preview: inverno com neve | Simulate a year: o outono |
|---|---|
| ![Pré-visualização de inverno e neve](../images/11-apercu-hiver-neige.jpg) | ![Simular um ano, no outono](../images/12-annee-automne.jpg) |

**Simulate a year** passa um ano inteiro (10 s por omissão, de 5 a 60 s) a partir da data mostrada; uma etiqueta indica a data. No fim, a vista volta à data anterior.

<p align="center"><img src="../images/anim-journee.webp" alt="Sol e sombras" width="290"> <img src="../images/anim-saisons.webp" alt="Estações" width="290"> <img src="../images/anim-meteo.webp" alt="Meteorologia" width="290"></p>

### 5.7 Luzes, estores e janelas

As luzes de cada divisão iluminam a divisão e as suas janelas. Os **estores** descem até à sua posição real, as **janelas** abrem-se, as **portas de correr** deslizam, as **portas** rodam.

Um **clique numa janela ou numa porta** abre ou fecha o seu estore — na sua falta, o motor de abertura ou a porta da garagem — e uma **pressão longa** (meio segundo) abre a ficha dessa entidade, ou a do sensor de aberto / fechado quando não há nada para mover. Se nada de móvel estiver associado, o clique passa para a divisão por trás, que amplia como de costume.

![À noite: estores fechados e luzes acesas](../images/14-soiree-volets-lumieres.jpg)

<p align="center"><img src="../images/anim-lumieres.webp" alt="Luzes" width="290"> <img src="../images/anim-volets.webp" alt="Estores" width="290"> <img src="../images/anim-fenetres.webp" alt="Janelas" width="290"></p>

Com a integração [Window Airing](https://github.com/Elwinmage/ha-window-airing), uma **janela a fechar** pisca a vermelho sob um pictograma vermelho de janela aberta, e uma janela aberta à chuva sob um pictograma de chuva; um toque no pictograma abre o sensor da divisão da integração. Estes alertas ficam fora do emblema de alarmes.

<p align="center"><img src="../images/anim-aeration.webp" alt="Uma janela a fechar" width="290"></p>

### 5.8 O robô aspirador

Um toque no botão do robô abre a seleção das divisões: escolha-as na planta e depois *Clean* (também *Start*, *Pause*, *Dock*). Durante a limpeza, um robô 3D desloca-se, a divisão em curso é colorida com a sua percentagem, as divisões por fazer ficam tingidas, uma divisão terminada cintila e um anel à volta do botão dá o progresso global. Em caso de erro, a divisão e o robô piscam a vermelho. Nas definições do robô, *View the rooms are picked from* leva o mapa a uma vista à escolha — de cima, por exemplo — enquanto as escolhe, e depois traz-lo de volta.

> **Antes de limpar por divisão**: o cartão envia ao robô as **áreas** do Home Assistant das divisões escolhidas (ação `vacuum.clean_area`). Têm por isso de existir três ligações; caso contrário o robô recusa a ordem, não limpa nada ou limpa a divisão errada:
> 1. as divisões estão **declaradas na integração do robô** (divisões com nome do seu mapa, criadas na app do fabricante e lidas pela integração);
> 2. cada uma dessas divisões está **ligada a uma área do Home Assistant** nas definições da entidade aspirador (*Definições → Dispositivos e serviços*, entidade do robô, correspondência das suas divisões com as áreas);
> 3. cada divisão da planta está **ligada a essa mesma área** (§ 6.5).
>
> Uma divisão da planta sem área não pode ser escolhida; uma divisão ligada a uma área que o robô não conhece é recusada pela integração, cuja mensagem aparece por baixo dos botões.

![O robô em plena limpeza](../images/15-aspirateur.jpg)

<p align="center"><img src="../images/anim-aspirateur.webp" alt="Robô aspirador" width="440"></p>

### 5.9 Rega, piscina e lago

Quando uma válvula abre, os **gotejadores** acendem-se a azul e cresce uma mancha húmida; os **aspersores** mostram o jato e o setor. O robô da piscina percorre o fundo enquanto a sua entidade está ativa; a água mexe-se. As lâmpadas da piscina colorem a água ao anoitecer e a cobertura de lâminas desenrola-se sobre a água; um clique abre-a ou fecha-a.

| Aspersores ao amanhecer | Piscina e lago |
|---|---|
| ![Aspersores ao amanhecer](../images/16-arrosage.jpg) | ![Piscina e lago](../images/17-piscine-etang.jpg) |

<p align="center"><img src="../images/anim-arrosage.webp" alt="Rega" width="290"> <img src="../images/anim-piscine.webp" alt="Piscina" width="290"> <img src="../images/anim-etang.webp" alt="Lago" width="290"></p>

### 5.10 Mapas das divisões

![Mapas das divisões](../images/demo-cartes-pieces.jpg)

O termómetro entre os botões dos níveis mostra um **mapa das divisões**: cada toque passa à medida seguinte — temperatura, humidade, CO₂ — e depois volta aos chãos normais. Cada divisão toma a cor do seu valor; a legenda na coluna da esquerda dá a escala. Uma divisão usa o sensor que a sua área do Home Assistant indica, senão o primeiro sensor desse tipo na área.

### 5.11 Alarmes que o levam lá

![Alarmes que o levam lá](../images/demo-alarme-bandeau.jpg)

Quando um alarme dispara (fumo, fuga, gás, intrusão, um carro com avaria, um frigorífico deixado aberto…), o chão da sua divisão **pisca a vermelho** e conta no emblema. A **faixa** no meio da vista fica reservada aos alarmes **críticos**: incêndio, gás, monóxido de carbono, fuga de água, calor ou geada, frigorífico ou congelador aberto ou demasiado quente, **CO₂** acima de `co2_alarm` (1500 ppm por omissão, 0 para nunca), **janela aberta à chuva** (a chuva que a vista mostra: `weather_entity`, corrigida por `rain_entity`), **alguém visto por uma câmara com a casa vazia** (todos fora, ou o alarme armado em ausência) e o alarme da casa a tocar. Diz o que disparou, porquê e em que divisão. **Ver a divisão** faz zoom nela; ✓ esconde a faixa (o alarme continua contado no emblema), ✓✓ esconde todos os alarmes novos. Um alarme que volte a disparar mais tarde mostra de novo a sua faixa. As opções `show_alarm_banner` e `room_alarm_blink` desligam uma ou outra.

### 5.12 O painel de uma divisão

![O painel de uma divisão](../images/demo-panneau-piece.jpg)

Com zoom numa divisão ligada a uma área, a coluna da esquerda mostra o seu **painel** sobre fundo transparente: o botão ⏻ comanda **toda a divisão** — desliga se algo está ligado, senão liga (as luzes, ou o que `room_power_domains` indica) — e as entidades da área esperam em **listas recolhíveis por tipo**: luzes, interruptores, estores, clima, multimédia, segurança, aparelhos e cenas, detetores, sensores. Um toque comuta o que se pode comutar, lança uma cena ou um script, e abre a janela do resto; ⋯ abre-a sempre.

### 5.13 Objetos seguidos e animais

![As pessoas em casa](../images/demo-personnes.jpg)

O que se traz consigo — um **telemóvel**, umas **chaves** com uma etiqueta, um **relógio**, uma mala — é marcado por um pequeno objeto luminoso sobre um halo, na divisão onde está, com o nome por cima (✎ → *Objetos seguidos*). Nenhuma silhueta é desenhada: a vista mostra o que foi encontrado, não uma pessoa suposta. Os **animais** (✎ → *Animais*) são marcados onde uma câmara os viu pela última vez — no centro do seu campo de visão — com há quanto tempo («Minou · 23 min»); um toque no nome abre essa câmara.

### 5.14 Onde está…? e comandos de voz

![Onde está…? e comandos de voz](../images/demo-ou-est.jpg)

🔍 no menu ⋮ (ou na barra com `toolbar_buttons: [find]`) abre a **pesquisa**: divisões, pessoas, **objetos a encontrar** (✎ → *Objetos a encontrar*: chaves com etiqueta, um comando, um telefone), entidades, objetos, máquinas, carros e câmaras colocados, pelo nome em qualquer língua. Um resultado aproxima a sua divisão e um **anel amarelo** pulsa no sítio. O que pode tocar tem um 🔔.

🎤 (`voice` em `toolbar_buttons`) abre os **comandos de voz**: o microfone do navegador, se existir (senão escreva). A vista faz sozinha «mostra a cozinha», «onde está a Léa?», «faz tocar o meu telefone», nas oito línguas do cartão; o resto vai para o **Assist**, cuja resposta aparece na janela.

### 5.15 Voltar no tempo

🕘 no menu ⋮ reproduz as **últimas 24 horas** ou os **últimos 7 dias**: luzes, estores, portas e janelas, pessoas, alarmes e o sol retomam o estado que tinham, lido no histórico do Home Assistant. A barra de baixo tem o cursor, reproduzir / pausa e a velocidade (×60, ×600, ×3600). **Eventos** lista portas e janelas abertas, fechaduras, alarmes, entradas e saídas — um toque vai a esse momento — e **Enquanto esteve fora** os da última ausência. Nada pode ser comandado no passado; ✕ volta ao agora.

### 5.16 O fluxo de energia

![O fluxo de energia](../images/demo-energie.jpg)

⚡ no menu ⋮ mostra o **fluxo de energia** num canto: sol, rede, bateria e casa, com traços que correm ao longo do que vai de um para outro — mais depressa quanto maior a potência. Os sensores vêm do **painel de Energia** do Home Assistant; ✎ → *Fluxo de energia* escolhe outros, diz se a rede ou a bateria contam ao contrário e se o fluxo aparece ao abrir.

### 5.17 Tablets de parede (quiosque)

A secção *Tablet de parede* das opções: após **kiosk_idle** segundos sem toque, a vista sai da divisão e volta à vista do cartão, pode **rodar devagar à volta da casa** (`kiosk_orbit`) e é **escurecida à noite** (`night_dim`, do pôr ao nascer do sol ou entre `night_from` e `night_to`). Um toque devolve tudo.

### 5.18 O que o Frigate vê

![O que o Frigate vê](../images/demo-frigate-plan.jpg)

Com o [Frigate](https://frigate.video) e o MQTT, uma **pessoa**, um **gato**, um **cão** (ou um carro, uma bicicleta…) vistos por uma câmara colocada na planta aparecem **no seu lugar**, sob um alfinete com o seu ícone, seguidos de um **rasto** do último minuto. A integração escuta `frigate/events` e lê o tamanho das imagens de deteção na configuração do Frigate: nada a ajustar desse lado. A posição vem da parte de baixo da caixa de deteção — onde os pés tocam o chão: sem calibração é estimada pela orientação e inclinação da câmara; com a câmara **calibrada** (✎ → *Câmaras*, ver abaixo) cai a poucas dezenas de centímetros. Um gato visto pelo Frigate coloca também o animal de ✎ → *Animais*. `show_frigate: false` esconde-os.

### 5.19 Resumo do dia e «quando…?»

![Resumo do dia e «quando…?»](../images/demo-resume-journee.jpg)

📄 no menu ⋮ resume as **últimas 24 horas** a partir do histórico: quanto tempo a casa ficou vazia, quem saiu e voltou e quando, os alarmes e a sua duração, o que os detetores das câmaras viram, as portas e janelas abertas e quantas vezes. *Contar com o Assist* faz o agente de conversação do Home Assistant reformulá-lo em poucas frases (o da opção `summary_agent`, se indicado). Nos comandos de voz, «**quando** se abriu o portão da garagem?», «quando voltou a Léa?» têm resposta com os últimos momentos da semana, nas oito línguas.

### 5.20 A rede Zigbee

🖧 no menu ⋮ abre a **rede**, dois filtros a marcar: **Dispositivos offline** marca a vermelho, na planta, os que estão indisponíveis agora, e lista os **mais instáveis** da semana (quantas vezes falharam) — um toque leva ao dispositivo; **Malha e qualidade das ligações** traça as ligações entre dispositivos, verdes, laranja ou vermelhas conforme a qualidade. As ligações vêm do ZHA; com o Zigbee2MQTT só é mostrada a qualidade recebida por cada dispositivo (`linkquality`). Um dispositivo fica onde está colocada uma das suas entidades, senão no meio da divisão da sua área.

### 5.21 O preço da eletricidade

![O preço da eletricidade](../images/demo-prix-tempo.jpg)

O fluxo de energia (⚡) mostra também o **preço atual** e se é barato, médio ou caro (face aos preços do dia, ou segundo as horas de vazio), as **cores Tempo** de hoje e amanhã, e **quando ligar um eletrodoméstico grande** para duas horas de funcionamento: o mínimo dos preços a vir quando o sensor os dá (Nordpool, Octopus, EPEX Spot, Tibber…), senão o início das próximas horas de vazio. Num dia vermelho, em horas cheias, um aviso lembra-o. Sem sensor de potência, o botão ⚡ só mostra o preço.

### 5.22 O modo convidado

👤 no menu ⋮ (`guest` em `toolbar_buttons`) põe o cartão em **modo convidado** neste navegador: a vista continua viva, mas só se comanda o que `guest_allow` permite — luzes, estores, aquecimento, televisão e cenas por omissão. **Fechaduras, alarme, garagem e portão** nunca, e desaparecem o editor, a configuração, os comandos de voz, o regresso no tempo, o resumo do dia e a rede. Sair pede a **palavra-passe do editor** quando existe (⚙) — sem palavra-passe, qualquer pessoa pode sair. `guest_mode: true` (para um tablet, com `browsers`) impõe-no sem saída.

### 5.23 Localizar por Bluetooth

Um objeto de «Onde está…?» cuja entidade é um **telemóvel** do Private BLE Device (a sua chave IRK), o **iBeacon** da app Companion ou um **dispositivo Bluetooth** (tag, sensor) é colocado na planta segundo a força com que os scanners o ouvem: os **Shelly** Gen2 e posteriores, os **proxies ESPHome**, o adaptador do Home Assistant. Cada scanner fica onde o seu dispositivo está colocado — um Shelly atrás do interruptor de uma luz ou do motor de um estore já está no lugar. Com três scanners ou mais no piso, o objeto tem uma posição; a **mancha** à volta mostra até onde pode estar (o sinal Bluetooth é ruidoso: conte 2 a 3 m); com um ou dois, é sobretudo a divisão. «Onde está…?» leva lá. `show_ble: false` desativa-o.

### 5.24 As festas

A vista decora-se sozinha na época certa:

<p align="center"><img src="../images/anim-fetes.webp" alt="Festas" width="660"></p>

- **Natal** (de 1 de dezembro a 6 de janeiro): luzes ao longo dos telhados, das vedações e das coníferas do jardim, acesas ao anoitecer, árvore e presentes junto à entrada, coroas nas portas; um boneco de neve aparece quando neva ou gela.
- **Halloween** (de 15 de outubro a 1 de novembro): abóboras à entrada e teias de aranha; à noite, névoa, morcegos e um fantasma que passa de vez em quando diante de uma janela.
- **Páscoa** (de 7 dias antes até segunda-feira): coelhos saem da toca, correm pelo jardim e escondem ovos de chocolate junto às árvores, aos muros e às vedações. **Toque num ovo para o encontrar**: o contador no topo segue a caça, própria de cada navegador; ↻ recomeça quando estão todos encontrados.
- **Fogos de artifício**: ao cair da noite no **dia nacional** (segundo o país do Home Assistant, nas cores da bandeira), à meia-noite no **Ano Novo** e nas datas que adicionar. Iluminam a casa e refletem-se na piscina e no lago.

| Natal | Halloween |
|---|---|
| ![Natal](../images/demo-fete-noel.jpg) | ![Halloween](../images/demo-fete-halloween.jpg) |
| **Páscoa** | **Fogos de artifício** |
| ![Páscoa](../images/demo-fete-paques.jpg) | ![Fogos de artifício](../images/demo-fete-feu-artifice.jpg) |

A pré-visualização (menu ⋮) mostra uma festa a qualquer momento. Um alarme no centro da vista suspende as animações. `show_festive: false` retira tudo de um painel.

## 6. O editor

Apenas para administradores: **menu ⋮ → Editor**. O editor é um **menu de secções**. Uma secção abre-se na sua própria janela, por cima do menu; um elemento de uma lista (uma linha de gota-a-gota, uma zona, uma entidade…) abre-se por cima da secção. A seta **←** volta à janela de baixo. Tudo é gravado sozinho; **Esc** cancela o traçado em curso. Os pontos do que está a ser editado aparecem como pontos na vista: **arraste um para o mover**. **Ctrl+Z** anula a última alteração, seja qual for a secção, e **Ctrl+Y** refá-la (durante um traçado, Ctrl+Z retira primeiro o último ponto); num tablet, as setas **↶ ↷** no topo de cada janela fazem o mesmo.

![O menu do editor](../images/18-editeur.jpg)

### 6.1 Entidades colocadas

Para colocar uma entidade na vista (temperatura, luz, interruptor, estore…):

1. *Add an entity*: a lista propõe primeiro as entidades da divisão atual, agrupadas por dispositivo (a casa inteira com um toque, com pesquisa).
2. Toque no local pretendido na vista. A etiqueta **desloca-se depois arrastando-a** (com o editor aberto).
3. Ajuste: **Mount** (no chão, numa parede, livre em altura, no telhado, no ecrã), **Display** (pastilha com o valor, ou só o ícone), etiqueta, ícone, cor, ação ao toque (ficha, alternar, nada). Com o telhado visível, um toque ou um arrastar sobre o telhado cola a entidade a ele — também uma câmara — e ela recupera a sua fixação assim que é arrastada para fora do telhado.

As entidades estão arrumadas em **camadas**:

- **Vista geral**: mostradas na vista geral (ou só na vista do seu piso). A caixa *Shown over the roof* permite ler ao longe, por exemplo, a temperatura de uma divisão.
- **Divisão**: mostradas só com o zoom na sua divisão, exceto se a caixa *Shown in the general view too* estiver marcada, e então continuam também na vista geral (com *Shown over the roof* se o telhado as tapar).

![As entidades da vista geral](../images/19-entites-vue-generale.jpg)

Para editar **as entidades de uma divisão**, toque na divisão na vista com o editor aberto: faz-se zoom sobre ela e uma **faixa vermelha** indica que está a editar essa divisão. As entidades então adicionadas pertencem apenas a essa divisão; coloque-as no chão, numa parede ou no ar.

![Edição das entidades da sala, faixa vermelha](../images/20-entites-piece.jpg)

> Uma entidade da vista geral já colocada numa divisão passa para essa divisão com *Visible → Its room only*.

Uma **luz** colocada torna-se uma verdadeira fonte de luz nesse ponto (foco, suspensão, candeeiro, fita ou invisível; altura e alcance ajustáveis; numa parede: um aplique).

Uma entidade pode também ser colocada **no ecrã** em vez de na planta (fixação *On the screen (HUD)*): a sua etiqueta ocupa então um lugar da vista — em cima à esquerda, em baixo ao centro… — e fica lá faça a câmara o que fizer, como uma pastilha do painel geral mas colocada livremente. Arraste-a com o editor aberto, ou escreva a sua *Position (%)* (0 = à esquerda ou em cima, 100 = à direita ou em baixo); fica sempre inteira dentro da vista. Segue as camadas como as outras: uma entidade de uma divisão só aparece com o zoom nessa divisão (ou também na vista geral, se a caixa estiver marcada), uma entidade da vista geral só na vista geral. Para adicionar várias, ponha *New entities* em *On the screen (HUD)*: vão diretamente para o ecrã, uma por baixo da outra, sem tocar na planta — também um emblema de ligação. Uma luz colocada no ecrã deixa de ser uma fonte de luz da planta, e uma câmara não pode ser colocada lá.

A fixação pode também ser **no telhado**: a etiqueta fica colada à água do telhado, segue a sua inclinação e é ocultada com o telhado numa vista em corte. Um **emblema de ligação** (*Add a link*) não leva nenhuma entidade: é colocado e desenhado como os outros e, ao toque, abre um painel ou um endereço em ecrã inteiro, ou qualquer cartão Lovelace (como uma ligação das zonas tocáveis); a legenda e o ícone são opcionais (sem legenda, só o ícone, por exemplo `mdi:lightning-bolt` na página *Energy* para chegar a ela a partir da vista). Uma entidade colocada pode fazer o mesmo com toque = *Open the link*: o emblema mostra então o seu valor e o toque leva ao painel.

### 6.2 Painel geral

Os sensores e comandos da coluna da esquerda, pela ordem que quiser, com a sua etiqueta, ícone e ação ao toque (automática, alternar, ficha, nada).

![O painel geral: a bomba da piscina](../images/21-panneau-general.jpg)

### 6.3 Alarmes

Deteção automática ativada ou não, sinos nas divisões, entidades adicionadas à mão, entidades ignoradas. Cada alarme da lista tem um rotativo: aceso, vai para a faixa (crítico); apagado, fica no emblema. Um toque muda essa escolha, alarme a alarme.

![Ajustes dos alarmes](../images/22-alarmes-editeur.jpg)

### 6.4 Zonas clicáveis

Um **leitor multimédia** colocado num móvel da planta (toque nele) ou num retângulo encostado a uma parede ou ao chão; um **aquário** da integração [reeftank](https://github.com/Elwinmage/ha-reeftank-component) num retângulo do tamanho do tanque. Um toque abre o leitor, ou a vista do aquário do cartão [ha-reef-card](https://github.com/Elwinmage/ha-reef-card); o retângulo de um aquário mostra essa vista em direto, peixes incluídos, nunca deformada. Durante a colocação, a superfície apontada acende-se; uma zona desloca-se arrastando-a. Uma **ligação** (*Add a link*) abre uma de três coisas. Um **painel** do Home Assistant, escolhido na lista dos painéis e depois entre as suas vistas: a vista abre sobre toda a janela, sem o menu do Home Assistant, sob uma barra com uma seta de voltar e os separadores do painel. Os seus cartões funcionam como no painel, um cartão que leva a outra vista de um painel fica nessa janela, e o botão de voltar do navegador ou do telemóvel fecha-a como a seta. Um painel que o Home Assistant gera sozinho (*Overview*, uma estratégia integrada) e as outras páginas (*Energy*, *Settings*, um caminho escrito à mão) são abertos pelo Home Assistant, com o seu menu. Um **endereço** (`https://…`, `http://…`, ou um caminho do servidor como `/local/plan.html`) abre da mesma forma, em ecrã inteiro numa moldura sob a seta de voltar, com um botão que o abre num separador para as páginas que recusam ser emolduradas; um endereço `http` não pode ser mostrado dentro de um Home Assistant aberto em `https` (o navegador bloqueia-o), e é então proposto o separador. Ou qualquer **cartão Lovelace** (a sua configuração em JSON, p. ex. `{"type": "picture-entity", "entity": "camera.garden"}`), numa janela sobre a vista. Num retângulo a ligação aparece como um mosaico com o seu ícone e o seu nome (ícone e mosaico opcionais). As ligações definidas com uma versão anterior continuam a funcionar: o caminho de um painel abre-o desta forma, um endereço completo abre como endereço.

![Zonas clicáveis](../images/29-zones.jpg)

### 6.5 Divisões ↔ áreas do Home Assistant

Cada divisão da planta é ligada à área do Home Assistant **com o mesmo nome** (ignorando acentos e maiúsculas). Esta secção permite escolher outra área, ou nenhuma, divisão a divisão.

![Divisões e áreas do Home Assistant](../images/23-pieces-zones-ha.jpg)

### 6.6 Portas e janelas

As aberturas da planta, por nível e por divisão; **Pick on the view** permite tocar diretamente numa janela (acende-se ao passar por cima). Cada uma pode ser ligada a:

- um **sensor aberto / fechado** (`binary_sensor`);
- um **abridor motorizado** (`cover` da janela);
- um **estore** (`cover`), para janelas e portas de correr.

Uma divisão que **só tem uma janela** liga-se sozinha ao sensor de janela, ao abridor e ao estore da sua área (quando há um de cada); uma divisão que só tem uma porta, ao seu sensor de porta. Uma ligação escolhida à mão prevalece; uma ligação automática pode ser removida.

![A porta de correr da sala e as suas ligações](../images/24-portes-fenetres.jpg)

<p align="center"><img src="../images/anim-porte.webp" alt="Portas" width="300"> <img src="../images/anim-garage.webp" alt="Portas de garagem" width="660"></p>

### 6.7 Piscinas e lagos

*＋ Pool* ou *＋ Pond*, e depois desenhe o contorno visto de cima: **Rectangle** (dois cantos opostos) ou **Free shape** (ponto a ponto, e depois *Finish*). Ajuste o nome, a cor da água, a profundidade (0,2 a 6 m) e, se tiver um, o **robô de limpeza** (`binary_sensor`, `switch`, `input_boolean`, `vacuum`, `light`, `fan` ou `sensor` — e qualquer outra entidade escrevendo o seu id no seletor; um valor acima de zero conta como ativo). O terreno é escavado: paredes verticais, fundo plano e bordadura para uma piscina; fundo inclinado e margem de seixos para um lago.

**Lâmpadas na água**: *＋ Lamp* acrescenta um projetor encastrado na parede do lado escolhido (posição ao longo do lado e profundidade ajustáveis), ligado a uma luz ou a uma tomada. Uma luz de cor dá a sua, caso contrário é usada a cor escolhida no editor; as lâmpadas acesas tingem a água e o tanque, tanto mais de noite.

**Cobertura de lâminas**: *＋ Roller cover* acrescenta uma cobertura de lâminas que se desenrola sobre a água a partir do lado escolhido, com o enrolador na borda ou submerso. Uma entidade `cover` dá a sua posição (0 a 100 %), uma entidade `switch`, `input_boolean` ou `binary_sensor` diz apenas aberto ou fechado (ativo = fechado, *Swap* inverte a leitura). Um clique na cobertura na vista abre-a ou fecha-a. Um clique numa lâmpada acende-a ou apaga-a do mesmo modo. No editor estes cliques não comandam nada: abrem a piscina em questão e emolduram no painel a lâmpada ou a cobertura visada. Com a cobertura enrolada, é o enrolador que responde ao clique.

Para ambos, o botão 🎯 ao lado da lista de lados acende-os no chão: o lado em uso fica a amarelo, e o clique seguinte na vista toma o mais próximo. *Testar* (💡 para uma lâmpada, ▶ para a cobertura) mostra o resultado sem tocar nas entidades: a lâmpada acende sozinha, seja qual for a hora, e a cobertura fecha-se e volta a abrir-se, à sua velocidade real. Um segundo clique no botão termina a pré-visualização, que termina também ao fechar a janela da piscina.

**Cobertura estendida**: *＋ Laid sheet* acrescenta uma cobertura sem enrolador — uma **cobertura de bolhas** ou uma **cobertura de inverno**, da cor que se quiser — estendida sobre toda a piscina ou retirada, com transição suave. Qualquer entidade aberto / fechado a estende (ativo = estendida, *Swap* inverte a leitura). Ligada à integração [Pool Cover Detection](https://github.com/Elwinmage/ha-pool-cover-component), que diz pela câmara que cobertura está sobre a água, a vista desenha a certa numa piscina fechada de duas maneiras: dê o seu sensor *Cover type* (ou o seu binary sensor *Cover deployed*) ao estore e à cobertura; o estore só fecha quando a câmara vê o estore, a cobertura só quando vê o seu tipo.

**Deteção da cobertura**: se a integração [Pool Cover Detection](https://github.com/Elwinmage/ha-pool-cover-component) estiver instalada, a janela de uma piscina ou de um spa propõe os seus dispositivos (um por câmara que vigia uma piscina). Basta escolher o da piscina: o seu estado (coberta ou não) e o seu tipo (persiana, cobertura de bolhas, cobertura de inverno) comandam a persiana enrolável e a cobertura estendida que não têm entidade própria. Uma persiana (ou uma cobertura sem tipo) fecha a persiana; uma cobertura de bolhas ou de inverno estende a cobertura, desenhada com o aspeto e a cor desse tipo; sem persiana desenhada, uma persiana vista pela câmara é estendida plana, com as suas lâminas. Uma cobertura com entidade própria (uma persiana motorizada e a sua posição, por exemplo) mantém-na. O que a câmara vê é lembrado sob a lista.

![Uma piscina desenhada](../images/25-piscines-editeur.jpg)

> A piscina desenhada no Sweet Home 3D, se existir, é mantida tal como está.

**Arejadores**: *＋ Aerator*, depois toque na água do tanque: é pousado aí, no fundo, um difusor de ar (📍 para o pousar noutro sítio com um toque; enquanto o tanque estiver aberto no editor, o seu ponto também se arrasta na vista como um canto do contorno, sem sair da água). Ligue-o à tomada da sua bomba de ar — ou ao que diz que ela trabalha: um contacto, a potência da tomada — e ajuste a largura do borbulhar. Borbulha enquanto a sua entidade estiver ativa; um toque nas suas bolhas na vista liga-o ou desliga-o (uma entidade que não se pode comutar abre a sua janela de informação). ▶ mostra-o a trabalhar sem tocar na entidade.

**Ilhas** (lago): *＋ Island (Rectangle)* ou *＋ Island (Free shape)*, e depois desenhe-a na água como o contorno. O chão mantém-se ali, um pouco acima da água, com uma margem de seixos: pode plantar-se uma árvore (secção **Árvores**) e colocar entidades.

**Peixes** (lago): os peixes vêm do catálogo da casa (a carpa koi para começar). Acrescente um **grupo** por variedade, com o seu número e tamanho: para 3 carpas vermelhas, 1 vermelha e branca e 2 amarelas, faça três grupos (Benigoi × 3, Kohaku × 1, Yamabuki ogon × 2). *Colours of my own* permite escolher a cor do corpo, a das manchas, o padrão (liso, manchas grandes, médias ou pequenas) e escamas brilhantes. Cada peixe tem o seu próprio padrão, sempre o mesmo; nada na água evitando as margens e as ilhas, ganha a cor da água quando desce e segue as estações: vivo durante todo o verão, abranda no outono e passa o inverno no fundo, quase imóvel; uma vaga de frio também o abranda no resto do ano.

**Plantas aquáticas**: o **nenúfar** e o **lótus** plantam-se a partir da secção **Árvores**, com um toque na água de um tanque. Desaparecem no inverno, saem da água e crescem na primavera, florescem no verão e reduzem-se no outono. Durante a edição da vista são mostrados como no verão, crescidos e em flor, seja qual for a estação (translúcidos quando a estação nada mostra deles): assim o seu lugar, a sua extensão e a cor das suas flores escolhem-se também no inverno.

**Gelo**: quando esteve abaixo de −2 °C durante dois dias, a água dos lagos e das piscinas gela (nunca a de um spa): cobre-a uma camada de gelo rachada, por baixo já nada se mexe, e um arejador a trabalhar mantém um buraco de água livre. Derrete quando o tempo volta a amenizar. As temperaturas dos últimos sete dias vêm do histórico do Home Assistant: as do termómetro exterior do cartão (`temperature_entity`), ou então as da entidade meteorológica.

![Um lago com a sua ilha, a sua cerejeira e as suas carpas koi](../images/36-etang-ile-carpes.jpg)

### 6.8 Robô aspirador

Para cada robô (lista *Robot*):

- **Place the dock** e toque no chão; ajuste a sua **direção** (ou *Aim with a tap*);
- **Robot position**: Roborock (ação oficial), atributos de uma entidade (extratores de mapa), ou nenhuma (trajeto estimado);
- **Calibração**: rotação, espelho, escala; *Calibrate with a tap* quando o robô saiu da base;
- **Mapa do robô** colocado sobre a planta para o alinhar: com um extrator de mapa (pontos de calibração) coloca-se sozinho; com a integração oficial Roborock, indique a base com um toque (*The dock is here on the map*);
- cores do robô e da divisão em curso, *Show this robot on the view*, *Test the animation*.

![Ajustes do robô aspirador](../images/30-aspirateur-reglages.jpg)

### 6.9 Rega

- **Drip lines** (gota-a-gota): uma linha por válvula (`switch`, `valve`, `input_boolean`), traçada ponto a ponto, com a cor do tubo, o caudal e o espaçamento dos gotejadores.
- **Sprinklers** (aspersores): um circuito por válvula, com um ou vários aspersores do catálogo (Hunter PSU, SRM, PGJ, PGP, MP Rotator ou genérico), o seu alcance, direção e ângulo (*Aim* com um toque). Os modelos vêm do catálogo da casa (secção `sprinklers`): um novo acrescenta-se lá, sem um cartão novo.
- Uma mesma válvula pode comandar **várias linhas ou circuitos**: escolha a mesma entidade para cada um; acendem-se juntos.
- **Test the animation**: 30 s de rega acelerada sem abrir nenhuma válvula.

![O editor de rega](../images/26-arrosage-editeur.jpg)

### 6.10 Vedações

*Fence from the cadastre* (os lotes da casa vêm pré-selecionados; **só em França**, pois o cadastro vem dos serviços do IGN: noutros locais, trace a vedação à mão) ou *Draw a fence* ponto a ponto. Cada lado tem o seu tipo (rede, madeira, muro, sebe, ou aberto onde não há vedação; um portão acrescenta-se em *Gates* e abre a vedação sozinho) e a sua altura; *Edit the sides* muda um lado, corta-o em dois ou remove um ponto. Os tipos vêm do catálogo da casa: a paleta mostra uma pré-visualização de cada um ao lado da cor que assinala os seus lados na vista durante a edição. Um muro ou um muro de tijolo pode levar um **capeamento** (pedra, tijolos ao cutelo, telhas, chapa quinada…), na sua própria cor: escolhe-se na paleta, por baixo da altura, e aplica-se lado a lado.

![Vedações](../images/27-clotures.jpg)

<p align="center"><img src="../images/anim-portails.webp" alt="Portões" width="440"></p>

### 6.11 Árvores, objetos exteriores e correções do chão

- **Árvores**: apagar as detetadas por engano, plantar outras (espécie do catálogo e altura), anular, repor todas. As espécies encontram-se escrevendo no campo de pesquisa por cima da sua lista: algumas letras do nome, sem olhar a maiúsculas nem a acentos, do nome latino ou do nome noutra língua; Enter escolhe a primeira encontrada. Uma espécie que floresce pode receber uma cor de flores própria. As plantas aquáticas (nenúfar, lótus) pousam-se com um toque na água de um tanque, com a sua extensão em vez da altura.
- **Objetos exteriores** (arrecadação, portão…): esconder, altura, deslocamento, rotação.
- **Níveis da planta**: um anexo desenhado com as suas próprias paredes (abrigo, casa das máquinas) é reposicionado no terreno — altura, posição leste-oeste e norte-sul — sem que o resto da planta se mova. O solo sob o anexo e a altura do seu piso são indicados para os pôr de acordo. O que foi colocado na vista (entidades, zonas, traçados) não a acompanha.
- **Terraços** (*Terraces*): desenhe um retângulo ou uma forma livre e escolha o revestimento pelas pré-visualizações (madeira, ladrilhos, pedra, betão, cor lisa), uma cor sua, a altitude e a espessura. O solo é nivelado por baixo, uma piscina no seu interior fica recortada e os seus pontos continuam editáveis (mover, acrescentar, remover).
- **Escadas exteriores** (*Drives and paths* → *As a flight of steps*): um caminho traçado entre um ponto baixo e um ponto alto torna-se uma escada no revestimento do caminho; o terreno é aberto por baixo e um muro de suporte atravessado é cortado.
- **Telhados**: um telhado demasiado complicado para a planta é lido no modelo de superfície do terreno. Indique o seu contorno (traçado ponto a ponto, tirado das paredes da planta com o seu beirado, ou do edifício do mapa) e as águas são encontradas no interior, cortadas ao longo das cumeeiras, rincões e larós; mova, acrescente ou retire pontos do contorno para cobrir apenas uma parte da casa: o telhado da planta mantém-se em todo o resto. Vários telhados a alturas diferentes dentro de um mesmo contorno — um piso sobre uma ala, um alpendre — são lidos em separado, um por nível: cada um passa a ser uma entrada da lista, com a sua cor e a sua correção de altura, e o mais baixo prolonga-se sob o beirado do mais alto. O que não é um telhado da casa não é lido: a copa de uma árvore por cima dele, um alpendre para o carro que a planta ignora. Uma planta que não traz telhado recebe um: uma laje por cada divisão do seu último nível, cada uma à altura das suas próprias paredes, e nenhuma sobre uma divisão rodeada de platibandas — um terraço fica a céu aberto. Onde nada pode ser lido — um abrigo sob as árvores, um anexo demasiado pequeno para o levantamento, um terreno sem modelo de superfície — o telhado é desenhado: escolha a sua **forma** (plano, de uma, duas ou quatro águas), a inclinação e a orientação, e ele assenta sozinho nas paredes da planta. Um anexo desenhado como um nível à parte (abrigo, casa das máquinas) recebe o seu com um clique: *Telhado sobre «nome do nível»*.
- **Correções do chão**: cada correção existente aparece contornada e com o seu nome na vista, e um toque seleciona-a na lista. Muro de suporte — com um paramento escolhido pelas pré-visualizações (reboco, pedra, tijolo…), uma cor, e um topo e um pé que podem diferir nas duas extremidades —, plataforma nua, pincéis (subir, escavar, alisar) cujo efeito aparece antes do clique, corte do terreno. Uma ferramenta que traça um tipo só mostra esse tipo (*Shown on the view* faz voltar os outros). Aplicam-se pela ordem em que foram traçadas; um muro não atua atrás de outro muro, e uma plataforma traçada ao longo de um muro fica do seu lado. Um muro leva o capeamento que escolher (lajes de pedra, tijolos ao cutelo, telhas, chapa quinada…) na sua cor, e *＋ Add a point* / *− Remove a point*, no topo de uma secção, retocam uma linha ou um contorno livre.
- **Vistas**: a lista das vistas gerais e depois a das divisões. 📷 ao lado de um nome torna a câmara atual a sua vista predefinida e ↺ repõe a original; uma vista geral acrescenta-se com um nome novo e apaga-se. Para uma divisão, amplie-a primeiro: aparece então o seu 📷. ✎ muda o nome de uma vista geral; sem nome próprio, as vistas da planta seguem a língua da interface e um corte leva o nome que o seu piso tem na planta.

![Árvores](../images/28-arbres.jpg)

### 6.12 O catálogo de árvores e objetos

As espécies de árvores (com o seu aspeto em cada estação), os objetos do jardim ou os móveis desenhados em vez de simples caixas, e os peixes dos lagos vêm do [catálogo da casa](https://github.com/Elwinmage/house-catalog). O mesmo se aplica aos revestimentos dos caminhos e dos terraços, aos paramentos dos muros e aos tipos de vedações, cada um com a sua pré-visualização onde é escolhido. A integração atualiza-o sozinha a partir do GitHub (dispositivo *House view catalog*: uma entidade de atualização por secção, um interruptor de atualização automática, um botão para atualizar já) e funciona sem ligação com a cópia que traz.

Para criar **a sua própria árvore ou objeto**, use o [editor de catálogo](https://github.com/Elwinmage/catalog-editor): um cartão do Home Assistant onde se ajustam a forma, as cores e as estações vendo o resultado. O que gravar é usado logo pela vista, e depois pode propô-lo ao catálogo comum (um pull request no GitHub), para que todos beneficiem.

### 6.13 Painéis solares

![Dois campos de painéis na mesma água do telhado da casa de demonstração](../images/demo-solaire-vue.jpg)

Um **campo de painéis** é uma grelha de módulos colada a uma água do telhado: toma a sua inclinação e é ocultado com o telhado numa vista em corte.

1. *Adicionar um campo de painéis*, depois **Colocar num telhado**: toque no telhado no local do centro do campo (o telhado tem de estar visível). Toque de novo para o mover.
2. Ajuste a grelha: **módulo** (os formatos do catálogo da casa: os genéricos, um modelo com nome assim que o catálogo o contenha, cada um com a sua potência nominal), **filas**, **colunas**, **espaço**, **rotação no telhado** e **deitado** para módulos de lado. A inclinação do telhado e a direção para onde olham os painéis aparecem ao lado do nome do campo.
3. **Painéis**: toque num lugar da grelha para o ligar ao **sensor de potência** do seu microinversor, escrever o seu **número de série**, ou indicar que não há **nenhum painel nesse lugar** (uma chaminé, uma janela de telhado).
4. **Produção do campo**: a potência de todo o campo, para painéis sem sensor próprio — um inversor para a cadeia, qualquer instalação que não seja Enphase. Cada painel mostra então a mesma parte da potência nominal e nenhum é declarado avariado (um único sensor não diz nada de um painel).

Um campo já colocado num telhado **move-se arrastando um dos seus painéis**: esse painel fica sob o ponteiro e o campo toma a inclinação do telhado onde é largado. Uma água do telhado pode levar tantos campos quantos quiser.

**Importar do Enphase** lê a disposição desenhada no Enlighten e preenche a grelha com as suas filas, as suas colunas e o número de série de cada painel, e depois liga os painéis cujo número de série se encontra num único sensor (*Ligar por número de série* repete-o a qualquer momento). Um sistema com vários campos dá **um campo por conjunto**: o que está a ser editado toma o maior, os outros são acrescentados à lista, cada um à espera de ser colocado no seu telhado. A gateway (Envoy / IQ Gateway) não guarda nenhuma disposição, daí a passagem pela conta Enlighten, que se indica nas opções da integração (*Definições → Dispositivos e Serviços → House View → Configurar → Disposição dos painéis Enphase*); nada é lido sem ser pedido. O lugar do campo na casa continua a ser o que colocou no telhado: o Enlighten conhece apenas um desenho. Se o Enlighten recusar ou falhar, a mensagem sob o campo mostra a sua resposta tal como veio, selecionável: um erro 502 vem da sua gateway e costuma resolver-se sozinho depois de alguns minutos. Cada conjunto passa a ser um campo à parte: a mensagem da importação nomeia-os um a um, com a sua grelha e o seu número de painéis, e a lista de campos volta à frente quando uma importação criou mais do que um. Um campo ainda não colocado recorda a inclinação e o azimute do seu desenho, o que diz em que água vai, e os lugares que o desenho deixa vazios ficam vazios: o campo tem a forma do conjunto, não a do seu retângulo.

![O ajuste de um campo: módulo, grelha, produção e colocação no telhado](../images/demo-solaire-editeur.jpg)

![Depois de uma importação Enphase: cada conjunto passa a ser um campo, nomeado na lista](../images/demo-solaire-import.jpg)

**Escrever em cada painel** escolhe o que é inscrito nele na vista: nada, a produção instantânea (W) ou a produção do dia (Wh). Só os painéis que têm o sensor em causa são anotados, e os números desaparecem assim que a vista se afasta o suficiente para se sobreporem. Na vista, um **toque longo num campo** faz rodar as três, até a página ser aberta de novo — o editor guarda a escolha de partida. O Home Assistant entrega desativada a energia do dia de cada micro-inversor: o botão **Ativar a energia do dia dos painéis** ativa-a para os números de série do campo, bastando depois relançar a procura pelo número de série. Atenção: sabe-se que os valores do dia de um Envoy se repõem tarde ou se desviam.

![O mesmo campo depois de um toque longo: a produção do dia, painel a painel](../images/demo-solaire-jour.jpg)

Um toque num painel abre a ficha do seu sensor, na falta dela a da produção do campo; se nada estiver ligado, uma pequena janela dá o que a vista sabe do campo (número de painéis, potência de pico) e diz o que falta. *Encontrar as entidades pelo número de série* procura primeiro o número do micro-inversor (é esse que o Home Assistant põe nas suas entidades por painel), depois o do módulo; quando várias entidades levam o mesmo número — potência, último relatório, energia do dia — fica a que lê uma potência em watts.

Na vista, cada painel toma a cor do que o seu microinversor dá — escuro em repouso, até ao ouro do sol pleno —, apanha um reflexo do sol quando o olho está no raio refletido, e **pisca a vermelho** quando produz muito menos do que os outros painéis do seu campo (uma sombra, um microinversor avariado). Um toque num painel abre o seu sensor.

### 6.14 Câmaras

Uma **câmara** coloca-se na planta como uma etiqueta — um olho onde está aparafusada, numa parede por omissão — e diz o que vê.

1. *Adicionar uma câmara*, depois **Colocar na planta**: toque na parede onde está pendurada. Depois, arraste o olho para o mover.
2. **Câmara**: a entidade `camera.*` do Home Assistant. O que diz o que ela vê preenche-se então sozinho quando os nomes seguem o da câmara (Frigate: `binary_sensor.<câmara>_person_occupancy`, `sensor.<câmara>_person`); *Encontrar as entidades* procura de novo, e ambas se indicam também à mão.
3. **Pessoa vista** e **Carro visto**: um número ou um simples sim. **Fica visível durante** é o X de «vista há menos de X minutos».
4. **Luz do local**: a lâmpada (ou a tomada) que ilumina o que a câmara vigia. **Acendê-la sozinha de noite** faz a vista acendê-la ao abrir a janela quando o sol já se pôs.

Enquanto algo for visto, o olho fica vermelho e aparecem emblemas ao lado — uma pessoa, um carro, com o número entre parênteses quando há mais de um. Um emblema fica todo o tempo indicado depois de o último ter saído e depois desaparece sozinho, sem esperar que aconteça mais nada.

Um toque na câmara abre o seu fluxo sobre a vista, com um botão para ecrã inteiro. Se o cartão **Advanced Camera Card** (o antigo cartão Frigate) estiver instalado, a janela usa-o; caso contrário, o Home Assistant desenha ele mesmo a imagem em direto.

Quando uma luz está ligada, a janela traz uma lâmpada, acesa em amarelo enquanto a luz estiver acesa: um toque acende-a ou apaga-a à mão. De noite, se *Acendê-la sozinha de noite* estiver marcado, a vista acende-a ao abrir a janela e volta a apagá-la ao fechar — só apaga o que ela própria acendeu, nunca o que você acendeu. A hora que conta é a que a vista mostra, incluindo a de uma noite pré-visualizada.

**Reolink e Frigate.** Os detetores de uma câmara também se preenchem a partir do **seu dispositivo**: uma Reolink dá os seus (pessoa, veículo, animal, encomenda…) seja qual for o nome das suas entidades, mesmo renomeadas, e os sufixos dos seus fluxos (`_fluent`, `_clear`, `_lens_0`…) são ignorados. Quando o **Frigate** também vigia câmaras, **Deteção por** propõe usar antes as suas deteções (muitas vezes melhores para pessoas, carros e animais): a câmara Frigate do mesmo nome é escolhida sozinha, outra escolhe-se na lista, e *a própria câmara* volta aos detetores do dispositivo. **Alarme crítico se alguém for visto com a casa vazia** (marcado por omissão) faz de uma pessoa vista um alarme crítico quando todas as pessoas do Home Assistant estão fora, ou quando o alarme está armado em ausência.

### 6.15 Eletrodomésticos

![A impressora 3D colocada numa prateleira da garagem, com o tempo que lhe resta](../images/demo-imprimante-vue.jpg)

Os **eletrodomésticos** são as máquinas que trabalham sozinhas: uma **impressora 3D**, uma **máquina de lavar roupa**, uma **máquina de lavar louça**. Cada uma é um pequeno modelo no chão — apagado em repouso, aceso em funcionamento, animado durante o trabalho — com o tempo restante escrito acima.

1. *Adicionar uma impressora 3D* (ou uma máquina de lavar roupa, ou uma de lavar louça), depois **Colocar no chão**: toque no chão onde está a máquina. **Rotação** escolhe para onde olha, e **Elevação** levanta-a sobre esse chão — uma impressora sobre um móvel, uma máquina de lavar sobre um rodapé.
2. Ligue o que ela diz: **Estado**, **Progresso**, **Tempo restante** e **Anomalia**. Para uma impressora, *Encontrar as entidades* preenche-as a partir de qualquer uma delas — o Moonraker, o OctoPrint, o Bambu Lab e o PrusaLink nomeiam as suas a partir da impressora, por isso basta uma. **O tempo restante está em** força segundos ou minutos quando o sensor dá um número nu.
3. **Câmaras que a observam**: uma ou mais entidades de câmara, mostradas na janela que um toque na máquina abre, juntamente com o estado, o progresso e o tempo restante.

Durante o trabalho o modelo anima-se: a cabeça de impressão atravessa o seu pórtico e o pórtico sobe com a impressão, o tambor da máquina de lavar roda atrás do seu vidro. Em caso de anomalia, a máquina pisca a vermelho e um pictograma de aviso ergue-se acima.

Para uma impressora, **Imagem da peça** é a miniatura feita pelo fatiador (a câmara de miniatura do Moonraker, a imagem de capa do Bambu Lab). O seu contorno é lido e erguido em 3D na base, crescendo com a impressão. Terminada a impressão, a peça brilha a verde; vai-se sozinha depois de **A peça acabada fica**, quando começa a impressão seguinte, ou quando lhe toca — então sobe, dá uma volta e desaparece.

![A janela que um toque na impressora abre: estado, progresso e tempo restante](../images/demo-imprimante-fenetre.jpg)

![A máquina de lavar roupa a trabalhar na lavandaria](../images/demo-lave-linge.jpg)

![A máquina de lavar loiça a trabalhar na cozinha](../images/demo-lave-vaisselle.jpg)

### 6.16 Veículos

![O carro fora durante o dia: o seu contorno na garagem, a sua distância e a sua pastilha na borda da vista](../images/demo-voiture-sortie.jpg)

Os **veículos** são os carros da casa, desenhados onde dormem: na garagem, na entrada. Cada um é um pequeno modelo feito a partir de uma **silhueta** do catálogo (citadino, compacto, berlina, carrinha, SUV, coupé, descapotável), com a sua cor.

1. *Adicionar um veículo*, depois escolha **uma** das suas entidades (o seu localizador, o nível de combustível…): as outras são procuradas no mesmo dispositivo — presença, anomalia, combustível ou bateria, luzes, fecho, tejadilho, imagem —, juntamente com o nome e a silhueta. As entidades do **BavarianData** (BMW) são reconhecidas pelo nome; as de qualquer outra integração, pelo tipo. *Encontrar as suas entidades* repete-o a qualquer momento, sem tocar no que já está preenchido.
2. **Estacionar**: toque no lugar do carro quando está em casa. **Rotação** orienta-o, **Altura** sobe-o ou desce-o (uma laje, uma rampa que o terreno não conhece). Numa divisão assenta no chão e esconde-se com o seu nível; no exterior segue o terreno. Enquanto a secção está aberta, arraste o carro na vista para o mover; a sua silhueta escolhe-se pela miniatura.
3. **Cor**: a que o carro anuncia (a pintura dada pelo BavarianData), senão a da silhueta — ou a sua. **Alerta abaixo de** fixa o nível abaixo do qual o depósito está baixo (15 % ou 8 L por omissão, conforme a unidade do sensor), e **Pictograma** impõe a bomba ou a bateria.

Com o carro **fora** (o seu localizador saiu da zona *home*), o modelo dá lugar ao seu **contorno** tracejado, com a distância e o tempo decorrido desde a saída, e uma **pastilha** fica na borda da vista, do lado onde está o carro. Em caso de **anomalia**, a carroçaria pisca a vermelho sob um triângulo de aviso e a anomalia conta no emblema de alarmes; quando o **depósito** (ou a bateria) desce abaixo do limiar, um pictograma laranja pisca. Com o carro fora, estes sinais ficam no seu contorno e na sua pastilha. As luzes acendem-se com as do carro, e a capota de um descapotável recolhe quando está aberta. Um toque no carro ou na sua pastilha abre a sua janela: onde está, o que assinala, o seu nível, o seu fecho.

![O carro assinala uma anomalia e o seu depósito está baixo](../images/demo-voiture-alerte.jpg)

### 6.17 Móveis e objetos

Além dos móveis da planta, os objetos do [catálogo da casa](https://github.com/Elwinmage/house-catalog) (assentos, mesas, camas, arrumação, móveis de cozinha, eletrodomésticos, casa de banho, decoração, mobiliário de jardim) colocam-se onde quiser, num chão ou lá fora no terreno.

- **Adicionar um objeto**: escolha-o na lista de imagens (a pesquisa aceita os nomes em todas as línguas, *cadeira*, *fogão*…), depois clique num chão ou no terreno onde fica.
- **Movê-lo**: com a secção aberta, arraste-o na vista; um toque abre-o no painel. **Copiar** coloca outro igual (uma fila de cadeiras).
- **Tamanho e rotação**: cada lado em cm (*Tamanho do catálogo* volta ao seu), a rotação em graus.
- **Materiais**: as partes de uma mesma cor formam um material (a madeira dos pés, o tecido do assento…); cada um recebe uma cor à escolha e/ou uma textura da secção `materials` do catálogo (madeiras, tecidos, couros, pedras, metais…). Uma cor tinge a textura: um veludo em qualquer cor. ↺ volta ao catálogo.
- **Entidade ligada** (opcional): um toque no objeto abre então a janela da entidade, ou comuta-a; enquanto está ligada, o objeto acende-se na cor da sua luz (candeeiro, televisor…).
- Um objeto cuja entrada saiu do catálogo é desenhado como uma caixa cinzenta, e a sua janela indica-o.

Os objetos do catálogo também substituem os móveis de uma planta Sweet Home 3D cujo nome contém uma das suas palavras-chave, quando a planta os desenha como caixas (§ 6.12).

### 6.18 Objetos seguidos

Os **objetos** que se trazem consigo, marcados na divisão onde estão. *Encontrar os objetos seguidos* adiciona cada `person.*` do Home Assistant com o sensor de divisão do seu telemóvel, e cada dispositivo que o **Bermuda** segue (`sensor.<dispositivo>_area`: telemóvel, relógio, etiqueta…), adivinhando o que é pelo nome. Para cada um: **Pessoa ou rastreador** (opcional; fora de casa, o objeto não é mostrado), **Sensor da divisão** (o seu estado é o nome ou id de uma área, ou de uma divisão da planta; sem ele, lê-se o atributo `area` da entidade), **Objeto** (telemóvel, chaves, relógio, etiqueta, carteira, mala — desenho e ícone), uma **cor** e **Fazer tocar** (ver abaixo). A linha de cada objeto diz onde a vista o põe neste momento.

### 6.19 Objetos a encontrar

O que a pesquisa pode encontrar e fazer tocar: uma etiqueta nas chaves, um comando, um telefone. **Entidade**: o seu rastreador ou qualquer entidade da área onde está; a sua divisão é a da área, senão a que os atributos indicam (Bermuda, ESPresense).

**Fazer tocar**, para uma pessoa ou um objeto:
- **Telefone Android**: a app Companion ajusta o volume dos alarmes e depois diz a **mensagem** no canal dos alarmes no máximo, mesmo em silêncio — como a automação `command_volume_level` + `TTS`.
- **iPhone**: uma notificação crítica, que toca mesmo em silêncio.
- **Um serviço de notificação**: a mensagem é-lhe enviada.
- **Um script, um botão, uma sirene…**: um script recebe a mensagem na variável `message`, um botão é premido, o resto é ligado.

### 6.20 Fluxo de energia

Os sensores de potência do esquema (W ou kW): sol, rede (+ compra, − venda), bateria (+ descarga, − carga), casa e carga da bateria. Os do painel de Energia são usados sozinhos; um sensor escolhido aqui substitui o seu. A casa é calculada a partir dos outros quando nenhum sensor a indica.

### 6.21 Câmaras: modelo e campo de visão

![Câmaras: modelo e campo de visão](../images/demo-camera-champ.jpg)

Na janela de uma câmara (✎ → *Câmaras*): **Modelo** escolhe o seu modelo no catálogo — bullet, dome, torre, campainha, motorizada, olho de peixe, ou uma Reolink RLC-810A, RLC-510A, RLC-520A, Video Doorbell… — e *Encontrar o modelo pelo dispositivo* lê o modelo que o Home Assistant conhece. O modelo desenha a câmara na parede e dá o **ângulo de visão** e o **alcance**; ambos ajustáveis à mão. **Orientação** roda-a, **Inclinação para baixo** baixa o olhar. *Desenhar o campo de visão* coloca-o à frente: azul-claro, vermelho e a pulsar enquanto vê algo. Além de **Pessoa** e **Carro**, *Outras deteções* inclui camião, mota, bicicleta, cão, gato, pássaro, animal, encomenda. Fora do editor, o campo de visão só é desenhado enquanto a câmara vê algo: no resto do tempo aparece só a câmara.

### 6.22 Frigoríficos e congeladores

Colocado a partir do catálogo como qualquer objeto (✎ → *Objetos*: frigorífico, frigorífico americano, congelador vertical, arcas em três tamanhos, garrafeira refrigerada), um frigorífico tem uma **vigilância**: o seu **sensor da porta** abre a porta (ou levanta a tampa) na vista, e dispara um **alarme** quando a porta fica aberta mais que o atraso ou quando a **temperatura** passa o limite (o do catálogo por defeito: 8 °C um frigorífico, −15 °C um congelador). Em alarme pisca a vermelho, um ícone diz porquê, e o alarme conta no emblema. Os aparelhos (✎ → *Aparelhos*) incluem também **máquina de secar** e **forno**, e um halo no chão mostra uma máquina a trabalhar.

### 6.23 Animais

O gato, o cão: *Adicionar um animal*, o seu **nome**, a sua **espécie** (gato, cão, outro animal) e a sua **cor**. O animal é marcado onde uma câmara o viu pela última vez, no centro do que ela olha no chão, com há quanto tempo: para um gato, o detetor de gatos da câmara (Frigate: `cat`), senão o seu detetor de animais (Reolink: `animal`); o mesmo para um cão. **Câmaras que o podem ver** limita a procura a algumas câmaras (o gato do vizinho passa pelo portão…). A hora é aquela em que o detetor deixou de o ver, ou agora se ainda o vê.

### 6.24 Câmaras: posição das deteções do Frigate

Na janela de uma câmara, *Posição na planta (Frigate)*: o **nome da câmara no Frigate** (o da entidade por omissão), o **tamanho da imagem de deteção** quando a integração não o encontra, e **Calibrar**: abre-se a imagem da câmara, clique em **4 pontos do chão** bem distribuídos (os cantos de um terraço, de uma laje, o pé de um portão…) e depois **nos mesmos 4 pontos da planta**. As deteções caem então no seu lugar, mesmo com uma grande angular inclinada. *Apagar a calibração* volta à estimativa pela orientação.

### 6.25 Radares de presença

Um radar mmWave que segue vários alvos (HLK-LD2450, Aqara FP2, Everything Presence…): *Adicionar um radar*, coloque-o na parede como uma câmara — virado para a divisão — e escolha o sensor **X** do primeiro alvo; os outros (Y, alvos 2 e 3) são encontrados pelo nome. Distâncias em mm ou cm são reconhecidas; *Trocar esquerda e direita* corrige um radar montado ao contrário. Cada alvo é um pontinho que se move na divisão; `show_radar: false` esconde-os.

### 6.26 Câmara num ecrã

Uma televisão, um ecrã ou um tablet colocados a partir do catálogo (✎ → *Objetos*) podem mostrar a **imagem de uma câmara**: *Câmara no ecrã*, a câmara e quando mostrá-la — sempre, ou **quando um sensor dispara** (a campainha, um detetor de movimento) e durante quantos segundos. A imagem é atualizada a cada dois segundos, um ponto vermelho pisca no canto.

### 6.27 Simulação de presença

A integração cria um interruptor **Simulação de presença**. Ligado, e enquanto **não está ninguém** (todas as pessoas do Home Assistant fora, ou o alarme armado em ausência ou férias — ou sempre, se escolhido), a cada minuto repõe as **luzes e estores escolhidos** no estado que tinham **há 7 dias** (de 1 a 28), lido do histórico, com um desvio aleatório de alguns minutos, diferente cada dia. São luzes, interruptores, ventoinhas, booleanos e estores; nada é mexido se já estiver como deve. A secção *Simulação de presença* do editor escolhe-os (*Adicionar os da planta* junta as luzes e estores colocados), liga ou desliga o interruptor, e *Ver o dia repetido* lança o regresso no tempo sobre o dia que vai ser repetido. Como é a integração que o faz, o cartão não precisa de estar aberto; o interruptor também pode ser ligado por uma automatização.

### 6.28 Preço da eletricidade

Em ✎ → *Fluxo de energia*: o **sensor de preço** (€/kWh; os seus preços a vir são lidos nos atributos quando os tem: Nordpool, Octopus, EPEX Spot, Tibber…), as **cores Tempo** de hoje e amanhã (integração RTE Tempo: azul, branco, vermelho) e as **horas de vazio**: um sensor ligado durante elas, ou horários como `22:00-06:00, 12:00-14:00`.

### 6.29 Bluetooth

A secção *Bluetooth* lista cada scanner com o seu estado: **ativo**, **mudo** (nada ouvido há 5 minutos), **desativado** — a predefinição de um Shelly no Home Assistant: *Ativar (passivo)* configura-o sem passar pelas suas opções, o modo passivo basta —, configurado mas **não está a funcionar**, firmware demasiado antigo ou **Gen1** (sem Bluetooth). Diz também onde está: colocado (onde está uma das entidades do seu dispositivo), no meio da divisão da sua área, ou não colocado; 📍 coloca-o à mão. *Sinal a 1 m* e *Atenuação das paredes* ajustam a conversão do sinal em distância: se os objetos parecerem demasiado longe dos scanners, baixe a atenuação.

### 6.30 Festas

A secção *Festas* ativa ou retira cada festa e define as suas datas e decorações; 👁 *Ver* mostra-a de imediato. Os lugares são deduzidos da planta, junto à porta que a primeira vista mostra: 📍 *Colocar* põe a árvore ou o boneco de neve noutro sítio. *As luzes seguem* liga-as a uma luz ou tomada reais.

![A secção Festas](../images/demo-fete-editeur.jpg)

As suas decorações colocam-se em ✎ → *Móveis e objetos* (árvore, presentes, boneco de neve, rena luminosa, abóbora, cesto de ovos): só aparecem durante a sua festa, e sempre enquanto essa secção está aberta.

Uma automação pode lançar uma festa quando quiser nos cartões abertos: `event` é `fireworks`, `christmas`, `halloween` ou `easter`, `duration` em segundos, `config_entry_id` limita-a a uma habitação.

```yaml
action: house_view.play_event
data:
  event: fireworks
  duration: 60
```

## 7. A configuração (⚙)

![A configuração](../images/33-configuration.jpg)

- **Demo**: ver [O modo demo](#9-o-modo-demo).
- **Planta** e **terreno**: ver [a primeira configuração](#4-primeira-configuração-a-planta-e-o-terreno).
- **GitHub backup**: configure um repositório **privado** nas opções da integração (*Definições → Dispositivos e Serviços → House View → Configurar → cópia de segurança no GitHub*: repositório `dono/nome`, token *fine-grained* com *Contents: read and write*, ramo, pasta), e depois *Back up to GitHub* / *Restore from GitHub*. Um repositório público é recusado: conteria a planta da sua casa. Acima dos dois botões, **Guardado no Home Assistant** lista o que a integração detém (planta, terreno, alterações, foto aérea) com a data da última escrita: a cópia só pode enviar o que está listado ali, e a sua mensagem diz o que foi escrito, o que já estava atualizado, o que não está guardado aqui e o que o GitHub recusou. As alterações ainda pendentes são guardadas antes da cópia.
- **Edit protection**: pode ser pedida uma palavra-passe antes de abrir o editor e a configuração (opções da integração → proteção da edição). O cartão volta a pedi-la após 10 minutos sem alterações; o botão 🔒 bloqueia de imediato. Ver a vista, fazer zoom, comandar as luzes ou o aspirador continuam livres.
- **Edits file**: exportar ou importar todas as suas edições (entidades, rega, vedações…) num ficheiro JSON. *Export the corrected terrain* guarda ainda o relevo tal como a vista o mostra, com as correções do solo aplicadas, num ficheiro de terreno para outra ferramenta: as correções ficam nas edições, por isso não o carregue como terreno desta casa.

## 8. Várias habitações

Uma casa de férias, um chalé… Cada habitação é uma **entrada** da integração, com a sua própria planta, terreno e edições.

1. *Definições → Dispositivos e Serviços → House View → Adicionar entrada*.
2. Dê-lhe um nome (diferente dos outros) e a sua localização.
3. No cartão (editor visual), escolha a **habitação** mostrada: a lista aparece assim que houver duas. Em YAML: `home: <id da entrada>`.
4. Importe a sua planta e obtenha o seu terreno como no [capítulo 4](#4-primeira-configuração-a-planta-e-o-terreno).

Apagar uma entrada apaga os seus documentos; as outras habitações não são tocadas.

## 9. O modo demo

Para filmar ou apresentar a vista **sem mostrar a sua casa nem a sua localização**.

A demo está **oculta por predefinição**. Ative-a primeiro: *Definições → Dispositivos e Serviços → House View → Configurar → Demo*, desmarque *Ocultar a demo*; a secção **Demo** aparece então em ⚙.

1. ⚙ → **Demo** → *Load the demo*: é adicionada uma habitação «Démo», com uma localização fictícia (45° N); as suas habitações não são tocadas. Começa **vazia e plana**, para ser filmada desde o início.

   ![A habitação de demonstração, vazia](../images/03-demo-chargee.jpg)

2. Importe `demo-maison.sh3d` (*Download demo-maison.sh3d* em ⚙) com *Import a plan*.
3. *Fetch the terrain*: a obtenção passa pelos seus passos e traz um terreno fictício em três patamares (pomar, casa, jardim com piscina e lago), sem qualquer acesso à rede.

As entidades da demo são **simuladas pelo cartão**: nada é criado no Home Assistant e nada da sua casa aparece. Um **cenário do dia** (1 h a cada 2 s) dá vida à casa: estores abertos de manhã, rega ao amanhecer, aspirador de manhã, robô da piscina à tarde, janelas abertas para arejar, fuga de água antes do jantar, luzes acesas e estores fechados à noite. Os painéis solares produzem ao ritmo do sol, a máquina de lavar roupa trabalha de manhã, a de loiça depois do almoço e a impressora 3D da garagem à tarde.

O botão **🎬 Demo** (menu ⋮) pausa o cenário, ajusta a hora e dispara um evento à mão (estores, luzes, aspirador, rega, robô da piscina, fuga, fumo, janela esquecida). Um toque numa entidade simulada alterna-a; essa alteração dura até ao próximo movimento do cenário.

![O painel da demo](../images/31-demo-panneau.jpg)

*Reset the demo* repõe-na como foi entregue; *Leave the demo* volta à sua habitação. A habitação Démo apaga-se como qualquer outra entrada da integração.

## 10. Opções do cartão

Ajustam-se no editor visual do cartão (painel em modo de edição → *Editar* no cartão), por secções.

| Opção | Função | Por omissão |
|---|---|---|
| `home` | Habitação mostrada (várias habitações) | a primeira |
| `mode` | `live` (tempo real) ou `simulation` (cursores de hora, data e tempo) | `live` |
| `weather_entity` | Entidade meteorológica | — |
| `rain_entity` | Detetor de chuva ou sensor de intensidade de chuva (mm/h) | — |
| `wind_speed_entity`, `wind_bearing_entity` | Sensores de vento próprios | — |
| `temperature_entity` | Termómetro exterior: substitui a temperatura da entidade meteorológica e diz se os tanques gelam | — |
| `view` | Vista inicial (o seu identificador ou o seu nome) | — |
| `show_views`, `show_levels` | Botões das vistas, dos níveis | sim |
| `show_entities` | Entidades colocadas | sim |
| `show_alarms` | Distintivo de alarme | sim |
| `show_airing` | Alertas de arejamento nas janelas (Window Airing) | sim |
| `show_alarm_banner`, `room_alarm_blink` | Faixa de um alarme novo; chão de uma divisão em alarme a piscar a vermelho | sim |
| `co2_alarm` | Um sensor de CO2 acima deste nível é um alarme crítico (0: nunca). | 1500 |
| `room_panel`, `room_power_domains` | Painel da divisão com zoom; o que o seu botão comanda | sim, `light` |
| `show_people` | Objetos seguidos (telemóveis, chaves…) e animais | sim |
| `show_frigate` | Pessoas e animais vistos pelo Frigate, no seu lugar na planta (câmaras calibradas) | sim |
| `show_radar` | Alvos dos radares de presença | sim |
| `show_ble` | Objetos a encontrar localizados pelos scanners Bluetooth (Shelly, proxies) | sim |
| `show_festive` | Decorações das festas: Natal, Halloween, Páscoa, fogos de artifício | sim |
| `kiosk_idle`, `kiosk_orbit` | Tablet de parede: voltar à vista após tantos segundos sem toque (0: nunca); depois rodar à volta da casa | 0, não |
| `night_dim`, `night_from`, `night_to` | Escurecer à noite (%), do pôr ao nascer do sol ou entre as duas horas | 0 |
| `tap_action` | Toque numa divisão: `zoom`, `toggle_lights`, `none` | `zoom` |
| `movable_camera` | Câmara móvel | sim |
| `touch_gestures` | Gestos em ecrã tátil: `orbit` (um dedo roda, dois dedos deslocam e aproximam), `map` (um dedo desloca, dois dedos aproximam, rodam e inclinam) | `orbit` |
| `height`, `min_height` | Altura do cartão (`fill`, `aspect`, em px ou `vh`) | `fill`, 320 |
| `fps_cap` | Máximo de imagens por segundo (tablet de parede) | 30 |
| `quality` | Qualidade da imagem: `auto` (mais leve enquanto a câmara se move se o ecrã não acompanhar), `low` (ecrã pouco potente), `high` (nunca aligeirada) | `auto` |
| `keep_scene` | Minutos durante os quais a cena fica pronta depois de o cartão sair do ecrã (0: libertada de imediato) | 10 |
| `auto_reload` | Recarregar a página sozinha quando o cartão é atualizado, assim que ninguém a estiver a usar (ecrã de parede); caso contrário, um botão propõe-o | `false` |
| `year_seconds` | Duração de «Simulate a year» (5 a 60 s) | 10 |
| `toolbar_buttons` | Ferramentas que ficam na barra (`find`, `voice`, `energy`, `replay`, `summary`, `network`, `guest`, `preview`, `year`, `camera`, `sim`, `edit`, `setup`) | nenhuma |
| `hide_menu` | Esconder o menu ⋮ de quem não é administrador | não |
| `adaptive_resolution` | Mede a fluidez e baixa a resolução da imagem parada quando o ecrã não acompanha (exceto com `quality: high`) | sim |
| `max_pixel_ratio` | Limite de resolução, em píxeis por píxel do ecrã (p. ex. `0.75` num tablet de parede) | ecrã |
| `show_fps` | Fluidez, resolução e identificador do navegador num canto da vista | não |
| `allow_edit` | `false`: nem editor ✎ nem configuração ⚙, mesmo para administradores: a vista só pode ser usada | sim |
| `hidden_tools` | Ferramentas retiradas da barra e do menu ⋮ (`find`, `voice`, `energy`, `replay`, `summary`, `network`, `guest`, `preview`, `year`, `camera`, `sim`, `demo`, `edit`, `setup`) | nenhuma |
| `browsers` | Opções por navegador: um identificador, ou um padrão com `*`, associado às opções que muda. Um navegador nomeia-se uma vez com `?browser_id=<nome>` no endereço do painel, ou no editor do cartão (que mostra também as entradas aplicadas); sem nome, usa-se o identificador do browser_mod ou um gerado | nenhuma |
| `guest_mode` | Sempre em modo convidado, sem saída (tablet do quarto de hóspedes) | não |
| `guest_allow` | O que um convidado pode comandar: `lights`, `covers`, `climate`, `media`, `switches`, `scenes`, `vacuum` | `lights`, `covers`, `climate`, `media`, `scenes` |
| `light_entities` | Limitar as luzes tidas em conta | todas |
| `vacuum_entity`, `vacuum_poll`, `vacuum_rate`, `vacuum_show_floor`, `vacuum_progress_entity` | Robô aspirador | — |

Em modo de **simulação**, o painel *Simulation* (menu ⋮) ajusta a hora (com reprodução), a data, o tempo, as nuvens, a chuva, o vento, a temperatura, a neve e o gelo nos tanques.

![O painel de simulação](../images/32-simulation.jpg)

## 11. Perguntas frequentes

**Uma divisão fica às escuras, as suas luzes não aparecem.**
Verifique se está ligada a uma área do Home Assistant ([6.5](#65-divisões--áreas-do-home-assistant)) e se as suas luzes estão atribuídas a essa área.

**O sol ou as estações não batem certo.**
A bússola da planta do Sweet Home 3D tem de estar ajustada (latitude e norte), e a localização da habitação tem de estar correta (opções da entrada House View).

**A casa flutua ou afunda-se no terreno.**
Retoque a altura em ⚙ → *Terrain (DTM)*, ou volte a lançar o ajuste automático.

**Uma etiqueta não aparece.**
Uma etiqueta tapada pelo telhado ou por um piso não é mostrada (exceto com *Shown over the roof*), e uma etiqueta de divisão só aparece com o zoom na sua divisão. Com o editor aberto em *Placed entities*, todas as etiquetas da camada são mostradas (esbatidas quando tapadas).

**O mapa do robô não está alinhado.**
Com a integração oficial Roborock, indique a base no mapa com um toque e depois ajuste a rotação. Com um extrator de mapa (Roborock Custom Map, Xiaomi Cloud Map Extractor), escolha a sua entidade: o mapa coloca-se sozinho.

**Não há fotografia aérea no chão.**
Em ⚙ → *Terrain (DTM)*, verifique se *Aerial photo on the ground* está assinalada. Se a obtenção indicar «ground texture unavailable», o motivo entre parênteses vem do serviço do IGN; tente de novo mais tarde.

**Quero mostrar a vista sem mostrar a minha casa.**
Use o [modo demo](#9-o-modo-demo).

**A vista fica aos solavancos num Raspberry Pi ou num tablet de parede.**
Nas opções do cartão, ponha *Rendering quality* (`quality`) em `low` e baixe `fps_cap`; reduzir a resolução do ecrã também ajuda. Com `auto`, a imagem já fica mais leve por si enquanto a câmara se move quando o ecrã não acompanha, e recupera todo o detalhe em repouso.

**A vista volta a carregar quando regresso de outro painel.**
A cena fica pronta durante dez minutos depois de sair do ecrã, e depois a sua memória é libertada: passado esse tempo, é lida e construída de novo no regresso. Aumente `keep_scene` (em minutos) para a manter mais tempo.

**Depois de uma atualização, o cartão no ecrã é o novo?**
Sim: o cartão é sempre carregado sob a impressão digital do ficheiro que está no servidor, por isso basta atualizar o navegador (sem limpar a cache). As páginas que ficaram abertas mostram na barra um botão azul *Nova versão do cartão*; com a opção `auto_reload`, um tablet de parede recarrega sozinho quando ninguém o está a usar. Reinicie o Home Assistant quando ele o pedir após uma atualização da integração; um cartão apenas recompilado (desenvolvimento) não precisa.

## 12. Sugestões e ideias

Cada contributo conta. Ao reportar um erro, o formulário pede as versões do cartão e do Home Assistant, o navegador e o tipo de planta; uma captura de ecrã e as mensagens da consola do navegador (F12) permitem corrigi-lo muito mais depressa. As ideias e as perguntas vão para as Discussions, onde todos as podem comentar e votar nelas.

🐞 [Reportar um erro](https://github.com/Elwinmage/ha-house-view-component/issues/new?template=bug_report.yml) · 💡 [Sugerir uma funcionalidade](https://github.com/Elwinmage/ha-house-view-component/discussions/new?category=ideas) · 💬 [Fazer uma pergunta ou mostrar a sua casa](https://github.com/Elwinmage/ha-house-view-component/discussions)
