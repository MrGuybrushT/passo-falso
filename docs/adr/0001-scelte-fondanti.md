# ADR 0001: Scelte fondanti di Passo Falso

- **Stato:** accettato; planimetria delle strade svizzere superata dall'[ADR 0013](0013-tremola-vera.md), e per le altre strade svizzere dall'[ADR 0014](0014-altri-passi.md)
- **Data:** 2026-12-23
- **Decisore:** Emanuele Porzio

## Contesto

Passo Falso è un browser game ispirato a Kaido Racer: gare notturne su strade di montagna, uno contro uno contro un bot, senza traffico. A regime prevede la modifica delle auto e un garage diviso per categoria. La grafica è semplificata, ma le auto devono essere riconoscibili.

Vincoli: costi di esercizio nulli o quasi, manutenzione da parte di una sola persona, prestazioni accettabili su un portatile.

Il rischio principale è il modello di guida. Se guidare non diverte, garage e tuning non salvano il gioco. Le scelte seguenti servono a verificarlo il prima possibile.

## Decisioni

### 1. Nome e ambientazione

- Il gioco si chiama **Passo Falso**. Una ricerca veloce non ha trovato videogiochi omonimi; non equivale a una verifica sui marchi.
- I percorsi si ispirano a strade di Ticino, Lombardia e Piemonte. Il primo è la **Tremola**.
- I tracciati sono ispirati, non in scala 1:1: planimetria di partenza da OpenStreetMap, con attribuzione, poi carreggiata allargata e curve ritoccate per consentire il sorpasso.
- I nomi delle curve compaiono nell'HUD. Il pavé è una superficie con aderenza ridotta.

### 2. Modello di guida

- Impostazione intermedia: **aderenza realistica, derapata indulgente**.
- Fisica scritta a mano: modello a bicicletta, curva di aderenza semplificata, trasferimento di carico.
- Nessun motore fisico generico.

### 3. Simulazione separata dal rendering

- Il nucleo è `step(stato, input, dt)`: funzione pura e deterministica, a passo fisso di **120 Hz**, senza dipendenze da three.js o dal DOM.
- Giocatore e bot usano la stessa fisica e la stessa interfaccia di input.
- La separazione rende possibili replay e ghost basati sui soli input, gare headless per il bilanciamento e l'addestramento di un agente RL.

### 4. Formato di gara e bot

- **SP Battle**: ogni auto ha una barra di energia, che cala a chi resta indietro o urta. Perde chi la esaurisce.
- Il distacco si misura in secondi, non in metri: a parità di ritmo i metri si allungano sui dritti e penalizzerebbero chi insegue da vicino.
- Se nessuno esaurisce l'energia prima della cima, vince chi ne ha di più.
- Il bot segue una traiettoria con profilo di velocità calcolato sulla curvatura e commette errori credibili. Non riceve aiuti di velocità in funzione del distacco.

### 5. Collisioni

- Guardrail: distanza laterale dalla spline della strada.
- Auto contro auto: due sagome semplificate.
- In questa fase il contatto influisce solo su moto ed energia.

### 6. Stack

| Ambito | Scelta |
|---|---|
| Linguaggio e build | TypeScript, Vite |
| Rendering | three.js con `WebGLRenderer`, shader personalizzati al minimo |
| Modelli | glTF con parti modificabili come nodi separati. Previsti in Blender, generati in Python dall'[ADR 0002](0002-progressione.md) |
| Interfaccia | HTML/CSS sopra il canvas; Preact solo se la complessità lo richiede |
| Salvataggi | IndexedDB con schema versionato, esportazione JSON |
| Audio | Web Audio, campioni a vari regimi in dissolvenza incrociata. Sostituito dall'[ADR 0010](0010-suono.md): suoni calcolati, tranne i colpi degli urti, registrati |
| Input | Tastiera e Gamepad API |
| Test | Vitest sulla simulazione, senza grafica |
| Distribuzione | Repository git, avvio in locale con `make up`; nessun backend e nessuna CI/CD, vedi il punto 11 |

### 7. Grafica notturna

- Nebbia, catarifrangenti emissivi e due spot per i fari. Ombre dinamiche al minimo.
- Strada da spline; alberi e guardrail in instancing.

### 8. Auto, tuning e garage

- Le auto sono definite in JSON e divise per categoria (per esempio kei, compatte, sportive, mostri).
- Il tuning meccanico modifica i parametri fisici: motore, gomme, assetto, freni, peso, turbo. Quello estetico sostituisce colore e mesh.
- I modelli sono originali e ispirati ad archetipi riconoscibili. Nessun marchio, nome commerciale o copia 1:1.

### 9. Ambito del primo prototipo

Un passo, un'auto, un bot, SP Battle. **Garage, tuning ed economia sono esclusi.** Si passa a 6-8 auto e agli altri percorsi solo se la guida risulta già divertente.

### 10. Browser di riferimento

- Il browser suggerito per giocare è **Chrome**. È un consiglio, non un requisito: il gioco non blocca gli altri browser.
- Il rischio di risultati diversi della simulazione tra browser è **accettato**. Replay e ghost sono garantiti solo a parità di motore JavaScript.

### 11. Ambiente e distribuzione

- Il progetto gira in un **container Docker**: Node e dipendenze non si installano sulla macchina.
- `make up`, `make down` e `make restart` ne gestiscono il ciclo di vita. I sorgenti sono montati nel container, quindi le modifiche si vedono senza ricostruire l'immagine.
- Per ora **nessuna CI/CD** e nessuna pubblicazione online: chi vuole giocare scarica il repository ed esegue `make up`.

## Rimandato

Questi punti non sono decisi e richiederanno un ADR dedicato:

- **Danni visivi da collisione.** Realizzati in seguito: [ADR 0012](0012-danni-estetici.md).
- **Ribaltamenti.** Un motore fisico come Rapier andrà valutato solo in quel momento.

## Alternative scartate

| Alternativa | Motivo |
|---|---|
| WebGPU | Nessun beneficio necessario al progetto; segnalazioni di maggiore carico CPU nelle scene con molte mesh |
| React Three Fiber | Livello aggiuntivo tra codice e game loop, senza vantaggi qui |
| Unity, Godot | Export web più pesante; non valorizzano l'esperienza già acquisita su three.js |
| GitHub Actions e GitHub Pages | Non necessari finché il gioco si distribuisce come repository |
| Rapier per la guida | Superfluo con guardrail lungo una spline |
| Prototipo a partire dal garage | Rimanda la verifica del rischio principale |

## Conseguenze

**Positive**

- La fisica si verifica e si bilancia senza browser né scheda grafica.
- Nessun server da gestire e nessun costo di backend.
- Il bot scriptato è sostituibile con un agente addestrato senza modificare la simulazione.

**Negative**

- La messa a punto della guida è interamente a carico del progetto.
- Ribaltamenti e detriti non sono supportati dal modello scelto: introdurli richiederà di estenderlo o sostituirlo.
- I salvataggi restano nel browser: senza esportazione, la cancellazione dei dati del sito li elimina.
- Il determinismo tra browser diversi non è garantito: alcune funzioni di `Math`, come quelle trigonometriche, possono dare risultati leggermente diversi. Rischio accettato, vedi il punto 10.
