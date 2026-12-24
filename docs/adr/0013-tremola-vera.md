# ADR 0013: La Tremola vera

- **Stato:** accettato; il formato disegnato per il Lucomagno è superato dall'[ADR 0014](0014-altri-passi.md)
- **Data:** 2026-12-24
- **Decisore:** Emanuele Porzio
- **Riferimento:** [ADR 0001](0001-scelte-fondanti.md), di cui supera la planimetria da OpenStreetMap per le strade svizzere

## Contesto

La prima Tremola era disegnata a mano sulle misure generali del passo. L'[ADR 0001](0001-scelte-fondanti.md) prevedeva di partire da OpenStreetMap. Per la Svizzera swisstopo pubblica sia l'asse delle strade sia il modello del terreno, utilizzabili liberamente citando la fonte.

La versione rilevata è stata provata e approvata dal decisore, che ha chiesto di passare ai passi veri.

## Decisioni

### 1. Dati

- **Asse** dal livello strade e sentieri di swissTLM3D, interrogato su `api3.geo.admin.ch`. Il servizio lo restituisce in due dimensioni.
- **Quote** dal servizio dei profili, cioè dal modello del terreno. Sotto due ponti il modello scende nel torrente: quelle quote si scartano.
- **Sentieri esclusi** dalla rete, perché tagliavano i tornanti.
- **Coordinate** LV95, quote LN02. Dati scaricati il 2026-12-24.
- **Dati grezzi nel repository** (`tools/passi/dati`): il tracciato si rigenera anche senza rete. Il gioco legge `src/data/passi/tremola.json`, con curvatura e pendenza ogni 2 metri.

### 2. Adattamento alla carreggiata

Il tratto ha 24 tornanti, da 1724 a 2025 metri, per 4,06 km, con pendenza massima del 10,9%. **Non è in scala 1:1.** I tornanti veri hanno 5-6 metri di raggio sull'asse e rampe distanti anche 9-14 metri: con i 9 metri di carreggiata del gioco non ci starebbero.

- Raggio minimo portato a 13 metri e rampe più distanziate. (†)
- Scarto dall'asse vero: 2,4 metri mediano, 24,8 massimo.
- Il pavé non è nei dati. Resta fra i tornanti 8 e 19, come prima: è una scelta nostra. (†)

### 3. Gioco

- Un formato per le strade rilevate (`SurveyDef` in `src/sim/track.ts`) affianca quello disegnato, che serve ancora al Lucomagno.
- **Avversari:** sulle sole strade rilevate hanno un limite ai cambi di direzione veloci (`agility`), senza il quale pendolavano fino al guardrail. Da quasi fermi contro la lamiera fanno manovra prima, su ogni strada.
- La fisica delle auto (`src/sim/car.ts`) non cambia.
- **Gara di giorno:** metà strada, 12 tornanti; le curve non contano.
- **Derapata:** restano 7 tornanti, ora su 900 metri invece di 1400. Soglie invariate.
- La prima Tremola resta nei test come strada campione (`tests/strada-campione.ts`) per guida di riferimento, derapata da tastiera, freni e guasti.

## Alternative scartate

| Alternativa | Motivo |
|---|---|
| Restare al tracciato disegnato a mano | La versione rilevata è risultata molto più divertente |
| Scala 1:1 | Con la carreggiata del gioco tornanti e rampe non ci stanno |
| OpenStreetMap per la Svizzera | swisstopo è la fonte ufficiale e copre anche le quote. OpenStreetMap, con il suo obbligo di attribuzione (ODbL), resta l'opzione per i tratti italiani, insieme a un modello del terreno |

## Valori provvisori

In attesa dei tempi del decisore:

- Limiti delle classi: S 223, A 231, B 237,7, C 242, D 249 secondi. Il Gufo di serie scende da B a C; quello del Dentista ha un livello di pezzi in più.
- Medaglie della Tremola spostate quanto i tempi degli avversari: da 1,5 a 5,5 secondi in salita, da 6,5 a 9 in discesa.
- Ritmo dei rivali sulla nuova strada.
- In discesa i freni di serie scaldano meno: picco 0,91 contro 1,31 con il pilota simulato più veloce (Falena), quindi quasi mai oltre il limite.

## Conseguenze

- Prima di pubblicare il gioco va citata la fonte: **Fonte: Ufficio federale di topografia swisstopo** ([condizioni](https://www.swisstopo.admin.ch/ogd-conditions)). La citazione è nel README.
- Un nuovo passo svizzero parte da una voce in `tools/passi/passi.json`. L'area richiesta deve restare sotto i 200 oggetti, altrimenti il servizio taglia il risultato. Pianta e numero di tornanti vanno sempre controllati a occhio.
- I record salvati sulla Tremola di prima restano nel salvataggio ma non sono confrontabili.

(†) Valori di partenza, facili da cambiare.
