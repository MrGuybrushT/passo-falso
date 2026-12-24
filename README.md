# Passo Falso

> Prendi una strada di montagna chiusa al traffico, aggiungi un'auto ereditata male e nessuno che ti dica di andare a dormire.

Gare nel browser, uno contro uno, su e giù per i passi del Ticino. Tuo zio lassù ha perso una gara e non ne ha mai parlato. Tu hai la sua Falena, 1500 crediti e la stessa scarsa propensione a lasciar perdere.

![L'Infermiera è avanti di nove metri. Per ora](docs/immagini/gara.jpg)

## Che cos'è

Di notte non vince chi arriva primo: vince chi resta in piedi. Ognuno ha una barra di energia. Se resti indietro la perdi, se abbracci un guardrail pure.

Otto capitoli, ventiquattro rivali, otto boss, due passi: la Tremola, stretta e in pavé, e il Lucomagno, largo e veloce. Più avanti qualcuno cambia le regole: c'è chi vuole una gara a tempo, chi ti batte se ti stacca di ottanta metri e chi non fa entrare auto troppo potenti, perché rovinano la piazza. Chi batte un rivale si porta via un pezzo che nessun negozio vende. Chi batte un boss si porta via l'auto, e con lei il suo pessimo gusto in fatto di accessori. Chi perde paga, in crediti: auto e pezzi restano suoi.

I rivali guidano con la tua stessa fisica e senza aiutini. I primi vanno a passeggio. Gli ultimi mettono l'auto di traverso in ogni tornante, e guardarli dal retro è istruttivo: gli stop servono a farti sapere che stanno frenando dopo di te.

La Tremola è quella vera, rilevata da swisstopo: 24 tornanti in poco più di quattro chilometri. L'abbiamo solo addolcita, perché con i raggi originali le auto in due non ci passavano, e il guardrail aveva già abbastanza clienti.

![Le auto dei boss: il portapacchi era compreso](docs/immagini/boss.jpg)

## Il calendario

Si comincia il giorno 1, di mattina. Tre gare di giorno, tre di notte, poi il tempo passa. Conta in quanti giorni finisci la storia, e il titolo che ti becchi va da Fantasma della Tremola a Villeggiante.

Nessuna scadenza: puoi metterci duecento giorni a scegliere i cerchi, nessuno ti giudica. Il titolo sì. L'officina non consuma tempo. Ricaricare la pagina a metà di una gara persa, invece, consuma la gara: ci abbiamo pensato prima di te.

## Di giorno

![Di giorno la Tremola offre un panorama magnifico, dicono](docs/immagini/giorno.jpg)

Quando i crediti finiscono, e finiscono, si corre alla luce del sole. Il sole non c'è: ci sono nebbia, nuvole basse e mucche.

- **Duelli** contro avversari della tua classe. Qui sì, vince chi arriva primo.
- **Cronoscalate** da soli, con tre medaglie e il tuo record da rinfacciarti.
- **Derapata:** da soli, sette tornanti, punti per ogni metro fatto di traverso. Il guardrail se li riprende.
- **Coppe a tema:** solo trazione anteriore, solo turbo, solo sotto i 950 chili. Sette coppe da tre manche, così le altre auto del garage smettono di fissarti.
- **Solo crediti.** Niente pezzi, niente auto, niente gloria. In compenso ti pagano anche se perdi.

Si entra nella propria classe o in una più veloce. Se l'auto va troppo forte, si smonta qualcosa.

Si corre anche in discesa, dove i freni si scaldano. Il termometro è sul cruscotto; quando diventa rosso, il pedale diventa un'opinione.

Una freccia annuncia la prossima curva, dal verde al rosso. Il rosso non è un suggerimento.

## Il replay

![Il tubo sul tetto è un telescopio. Non aiuta in curva](docs/immagini/replay.jpg)

A fine gara si preme "Rivedi" e la si riguarda dalle telecamere a bordo strada. Utile per capire dove hai sbagliato, o per dare la colpa all'altro con le prove in mano.

## L'officina

Le gare durano pochi minuti. Il resto del tempo lo passi qui, a convincerti che il problema era l'assetto.

![Turbina con atto notarile, prima e dopo](docs/immagini/officina.jpg)

- **Pezzi da montare e smontare** in sette punti dell'auto. Si vedono, si provano prima di pagare e tornano in magazzino. Con una turbina arrivano il manometro, che non serve a niente ed è bellissimo, il sibilo e lo sbuffo quando molli il gas. Tarantola e Cervo ce l'hanno di fabbrica.
- **Classi da E a S**, decise dal cronometro: un collaudatore automatico sale la Tremola con la tua auto e il tempo parla da solo.
- **Tre schede di assetto** per auto, per passare da una classe all'altra con un clic.
- **Regolazioni fini** di rapporti, freni, altezza e barre. Le sbloccano i pezzi giusti, e c'è un tasto per tornare indietro e dare la colpa alle gomme.
- **Manutenzione.** L'olio si cambia, le gomme finiscono, il motore ignorato si rompe. Avvisa, prima: le spie sul cruscotto non sono decorazioni natalizie.
- **Guasti.** Turbine senz'olio, motori bolliti, pastiglie finite, gomme forate, frizioni torturate. Niente sfortuna: se succede, è colpa tua.
- **Carrozzeria.** I guardrail lasciano il segno: graffi, ammaccature, fari rotti, paraurti che penzola. L'auto va identica, la dignità meno. I segni restano finché non paghi, e anche i rivali si portano i loro fino al traguardo.
- **Il Turbina,** il meccanico. Ripara tutto e commenta tutto. Se sei al verde ti rappezza l'auto gratis, ma ci mette fino a domani.
- **Giro di prova:** due tornanti e si torna ai ferri.

![Le spie si erano accese una gara fa](docs/immagini/guasti.jpg)

## Avvio

Servono solo Docker, con Compose, e `make`. Node e dipendenze stanno nel container. Browser consigliato: Chrome.

```bash
make up          # avvia su http://localhost:5173
make down        # ferma e rimuove
make restart     # ferma, ricostruisce se serve e riavvia
```

Porta occupata: `make up PORT=8080`. Ci sono anche `make logs`, `make test` e `make build`, che genera il sito statico in `dist/`. Senza `make`, per esempio su Windows: `docker compose up --build -V`.

Le modifiche ai sorgenti si vedono subito nel browser. Dopo aver cambiato `package.json` e `package-lock.json` serve `make restart`.

## Comandi

| Tastiera | Gamepad | Azione |
|---|---|---|
| Frecce o WASD | Levetta sinistra, grilletti | Sterzo, gas, freno e retromarcia |
| Spazio | A o RB | Freno a mano |
| C | Y | Telecamera |
| R | Back | Ricomincia. A gara partita passa dalla pausa, perché costa |
| Esc o P | Start | Pausa |

Nei menu: frecce e Invio, oppure croce, A per confermare e B per tornare indietro. In officina i dorsali cambiano scheda e la levetta destra gira l'auto. Il browser vede il controller solo dopo che hai premuto un tasto; la schermata iniziale dice quale ha trovato.

## Struttura

| Percorso | Contenuto |
|---|---|
| `src/sim/` | Simulazione pura a 120 Hz: strada, auto, contatti, bot, gara. Non importa three.js né usa il DOM |
| `src/game/` | Catalogo, pezzi, classi, usura, storia, economia e salvataggi. Funzioni pure, tranne `storage.ts` e `ratings.ts` |
| `src/render/` | three.js: legge lo stato, non lo modifica. `carAssets.ts` carica i modelli, `carModel.ts` li monta con colori, pezzi e kit |
| `src/assets/cars/` | Modelli delle auto (`.glb`) e relative misure (`models.json`). Sono file generati: non vanno modificati a mano |
| `tools/auto/` | Generatore dei modelli, in Python. Serve solo per cambiarne la forma |
| `src/ui/`, `src/input/` | HUD e menu, comandi |
| `src/audio/` | Motori, turbina e popoff, calcolati al volo: nessun file audio |
| `src/data/cars.json` | Parametri delle auto |
| `src/data/passi/` | Strade rilevate: curvatura e pendenza. File generati: non vanno modificati a mano |
| `tools/passi/` | Generatore delle strade dai dati di swisstopo, in Python, con i dati grezzi in `dati/` |

| Per cambiare | Dove |
|---|---|
| Comportamento e prezzo di un'auto | `src/data/cars.json` |
| Effetto e costo dei pezzi, regolazioni | `src/game/tuning.ts` |
| Pezzi unici dei rivali | `src/game/trophies.ts` |
| Limiti delle classi | `src/game/rating.ts` |
| Usura e manutenzione | `src/game/wear.ts` |
| Guasti in gara | `src/game/faults.ts` |
| Danni: zone, soglie e conto | `src/game/damage.ts` |
| Aspetto di graffi, ammaccature e paraurti | `src/render/bodywork.ts` |
| Battute del Turbina | `src/game/mechanic.ts` |
| Colori del quadrante, auto per auto | `src/ui/dials.ts` |
| Voce del motore, auto per auto | `src/audio/voices.ts` |
| Rivali, boss, premi e dialoghi | `src/game/story.ts` |
| Avversari, tempi e premi di giorno | `src/game/day.ts` |
| Gare per giornata e titoli finali | `src/game/calendar.ts` |
| Strade e versi di marcia | `src/game/courses.ts` |
| Forma della Tremola: tratto, raggio minimo, distanza fra le rampe | `tools/passi/passi.json`, poi rigenerare |
| Pavé e numerazione delle curve della Tremola | `src/sim/tremola.ts` |
| Punti e soglie della derapata | `src/game/drift.ts` |
| Freni che si scaldano | `src/sim/brakes.ts` |
| Coppe a tema, regole e avversari | `src/game/cups.ts` |
| Luce, nebbia e nuvole | `src/render/view.ts`, `src/render/scenery.ts` |
| Forma di un'auto, dei suoi pezzi e del kit del boss | `tools/auto/<auto>.py`, poi rigenerare |
| Forma dei cerchi | `tools/auto/wheels.py`, poi rigenerare |
| Quali pezzi si vedono a ogni livello, materiali | `src/render/carModel.ts` |
| Colori, cerchi e alettoni | `src/game/look.ts` |
| Consumo di energia in gara | costanti in `src/sim/race.ts` |

Per provare guasti e danni senza meritarseli c'è il banco prova: `http://localhost:5173/?dyno`. Ha un salvataggio suo e nessuna garanzia.

La Falena di serie è il riferimento di guida: un test ne blocca il comportamento. Se la si ritara di proposito, vanno aggiornati i valori attesi in `tests/sim.test.ts`.

## Rigenerare i modelli

Per giocare non serve: i modelli sono già nel repository. Dopo una modifica in `tools/auto/`:

```bash
docker run --rm -v "$PWD":/app -w /app/tools/auto python:3.13-slim \
  sh -c "pip install -q -r requirements.txt && python build.py"
```

`python build.py vedova` rigenera una sola auto.

## Rigenerare le strade

Anche qui, per giocare non serve. Dopo una modifica in `tools/passi/`:

```bash
docker run --rm -v "$PWD":/app -w /app/tools/passi python:3.13-slim \
  sh -c "pip install -q -r requirements.txt && python costruisci.py"
```

Lavora sui dati già nel repository, quindi senza rete. Per riscaricarli da swisstopo, aggiungere `python scarica.py &&` prima di `python costruisci.py`.

## Salvataggi

I progressi stanno nel browser (IndexedDB) e sono legati all'indirizzo: cambiando browser o `PORT` si riparte da zero. Da "Comandi e dati" si esportano e si importano in JSON.

Finché il gioco è in costruzione, una versione nuova può azzerarli. Avvisa, ma li azzera.

## Ancora provvisorio

- **Tracciati:** la Tremola è rilevata, il Lucomagno è ancora disegnato a mano. I tornanti sono numerati in attesa dei nomi reali.
- **Tempi sulla Tremola:** classi, medaglie e ritmo dei rivali sono da ritarare. I vecchi record restano, ma valgono per un'altra strada.
- **Schermate:** mostrano ancora la Tremola di prima.

Le decisioni, con i ripensamenti, sono in [docs/adr](docs/adr): [scelte fondanti](docs/adr/0001-scelte-fondanti.md), [progressione](docs/adr/0002-progressione.md), [officina](docs/adr/0003-officina.md), [giorno e notte](docs/adr/0004-giorno-e-notte.md), [calendario, discesa e derapata](docs/adr/0005-calendario-discesa-derapata.md), [secondo passo e storia lunga](docs/adr/0006-secondo-passo.md), [replay](docs/adr/0007-replay.md), [bot di traverso](docs/adr/0008-bot-di-traverso.md), [guasti e banco prova](docs/adr/0009-guasti-e-banco-prova.md), [suono calcolato](docs/adr/0010-suono.md), [quadrante unico](docs/adr/0011-quadrante-unico.md), [danni estetici](docs/adr/0012-danni-estetici.md), [la Tremola vera](docs/adr/0013-tremola-vera.md).

Il codice l'ha scritto Claude Code. Le idee, le pretese e i guardrail piegati nei collaudi sono di un essere umano.

## Licenza

[AGPL-3.0-only](LICENSE): se lo metti in rete modificato, pubblichi le modifiche. Nel gioco c'è una sola libreria, [three.js](https://threejs.org), con licenza MIT. I modelli delle auto escono dal generatore in `tools/auto/`, i suoni dal codice in `src/audio/`, i caratteri sono quelli del sistema. Auto e personaggi sono inventati; le strade no.

Dati delle strade e del terreno. Fonte: Ufficio federale di topografia swisstopo ([condizioni d'uso](https://www.swisstopo.admin.ch/ogd-conditions)).
