# ADR 0002: Progressione, garage e storia

- **Stato:** accettato; upgrade e salvataggi superati dall'[ADR 0003](0003-officina.md), premi e sconfitte dall'[ADR 0004](0004-giorno-e-notte.md), durata e regole della storia dall'[ADR 0006](0006-secondo-passo.md), bilanciamento dall'[ADR 0008](0008-bot-di-traverso.md), struttura e scopo della storia dall'[ADR 0015](0015-storia-garage-parcheggio.md)
- **Data:** 2026-12-23
- **Decisore:** Emanuele Porzio
- **Riferimento:** [ADR 0001](0001-scelte-fondanti.md)

## Contesto

Il prototipo ha superato la verifica posta dall'ADR 0001: la guida diverte. Si costruisce quindi il gioco intorno alla gara, con garage, auto, upgrade e una storia fatta di rivali da sfidare e boss che cedono l'auto quando vengono battuti, sul modello di Kaido Racer.

Le decisioni contrassegnate con (†) sono valori di partenza scelti in fase di realizzazione, facili da cambiare.

## Decisioni

### 1. La Falena di serie è il riferimento di guida

- L'auto del prototipo, senza upgrade, conserva esattamente il comportamento approvato. Un test confronta una gara simulata con i valori registrati prima delle modifiche.
- Le altre auto si tarano rispetto a questa.
- **Eccezione, la derapata.** Nel prototipo il controsterzo automatico annullava lo sterzo del giocatore e l'imbardata si spegneva: i tornanti di traverso finivano nel guardrail. Con l'auto di traverso e lo sterzo tenuto all'interno, la simulazione ora cede il comando al giocatore, mantiene l'angolo e piega la traiettoria. In aderenza il comportamento è rimasto identico.

### 2. Auto

- Otto auto in sei categorie: Citycar, Compatte, Sportive leggere, Coupé, Berline integrali, Mostri. (†)
- Insieme coprono le sette combinazioni sensate di motore e trazione.

| Auto | Motore | Trazione |
|---|---|---|
| Zanzara | posteriore | posteriore |
| Grillo | anteriore | anteriore |
| Falena | anteriore | posteriore |
| Libellula | centrale | posteriore |
| Vedova | anteriore | posteriore |
| Tarantola | anteriore | integrale |
| Gufo | centrale | integrale |
| Cervo | posteriore | integrale |

- La posizione del motore si traduce in quella del baricentro. Nelle auto col motore dietro la carrozzeria è spostata in avanti rispetto al baricentro, così gli sbalzi restano credibili. L'urto fra auto non tiene conto di questo spostamento, al massimo 18 cm.
- Gufo e Cervo sono integrali con prevalenza posteriore: 15% e 10% della coppia davanti. Con quote intorno al 20-30% il pilota automatico toccava spesso il guardrail. (†)
- La simulazione accetta trazione posteriore, anteriore e integrale, e masse diverse negli urti: chi pesa meno subisce di più.
- Nomi e forme sono di fantasia, senza marchi né stemmi. I modelli sono originali: nessuno proviene da altri giochi o da raccolte in rete.

### 3. Modelli delle auto

- Il primo tentativo, carrozzerie generate all'avvio da pochi profili, dava auto poco riconoscibili. I modelli si generano ora fuori dal gioco, con Python (`tools/auto/`), e si distribuiscono come `.glb`. Il codice sostituisce Blender, previsto dall'ADR 0001: le modifiche si leggono nei diff e i modelli si rigenerano con un comando.
- Nel gioco i modelli sono ridotti in scala fra lo 0 e l'8%, per avvicinarli agli ingombri usati negli urti. Questi ultimi, come tutta la simulazione, non sono cambiati.
- Ogni auto pesa fra 1,5 e 2 MB e conta 84-107 mila triangoli di serie, ruote escluse, abitacolo compreso ([ADR 0016](0016-abitacoli-roll-bar.md)). Prima degli abitacoli una gara ne disegnava circa 550 mila in 100 chiamate, strada compresa: il totale non è stato rimisurato.

### 4. Upgrade

- Sei parti meccaniche con tre livelli ciascuna: motore, turbo, gomme, assetto, freni, alleggerimento. (†)
- Gli upgrade sono moltiplicatori sui parametri fisici e appartengono alla singola auto.
- Ogni parte lascia un segno diverso a ogni livello: sfoghi, prese d'aria e scarichi per il motore, intercooler nel paraurti per il turbo, battistrada più largo, auto più bassa, dischi e pinze, pannelli in carbonio per l'alleggerimento.
- Colore, cerchi e alettone sono solo estetici e si provano sull'auto prima di pagare.

### 5. Storia

- Cinque capitoli sulla Tremola, ciascuno con due rivali e un boss. (†)
- Il boss si sblocca battendo i suoi rivali. Alla prima vittoria cede la propria auto, con modifiche ed estetica, e apre il capitolo successivo.
- L'auto del boss ha un **kit estetico unico**, che non si compra, non si smonta e non dà vantaggi. Quelle della concessionaria sono di serie, senza upgrade. Chi possiede già il modello riceve una seconda auto.
- L'auto ceduta ha almeno il livello 1 in ogni parte, anche se il boss corre con un'auto di serie: la difficoltà della gara e il valore del premio restano indipendenti.
- I rivali sono fissi per auto, preparazione e abilità: **non si adeguano al giocatore**. Così upgrade e auto nuove hanno un effetto percepibile.
- Perdere contro un boss non fa perdere l'auto.
- Ogni capitolo dichiara il proprio passo: aggiungere una strada significa aggiungere capitoli. Personaggi e testi sono originali.

### 6. Economia (†)

- Si comincia con la Falena e 1500 crediti.
- Vittoria: premio pieno la prima volta, 40% nelle rivincite. Sconfitta: fino al 25%, in proporzione alla strada percorsa. Gara abbandonata: niente.
- Gli upgrade costano il 6, 10 e 16% del listino dell'auto. La rivendita vale metà del valore; l'ultima auto non è vendibile.

### 7. Salvataggi

- IndexedDB, un solo profilo, schema versionato con validazione in lettura.
- Versione 2: ogni auto registra il kit. Aprendo un salvataggio della versione 1, le auto già vinte ai boss ricevono kit e upgrade. La provenienza non era registrata, quindi fra più copie dello stesso modello si sceglie la più simile a quella del boss.
- Un salvataggio illeggibile non viene distrutto: se ne conserva una copia nel browser e si riparte da zero, avvisando.
- Esportazione e importazione in JSON. Importare o ricominciare chiede conferma, mostrando cosa viene sostituito.
- Il file è modificabile a mano: in un gioco locale e per un solo giocatore, barare è accettato.

## Alternative scartate

| Alternativa | Motivo |
|---|---|
| Rivali che si adeguano al livello del giocatore | Annullano il senso degli upgrade |
| Perdita dell'auto contro i boss | Punitiva, e aggirabile importando un salvataggio |
| Upgrade condivisi fra le auto | Tolgono valore alle auto cedute dai boss |
| Preact per l'interfaccia | Sette schermate semplici non lo giustificano |

## Bilanciamento

La campagna è stata provata con un pilota automatico a tre livelli di abilità, che spende tutto in upgrade.

| Pilota | Gare per finire la storia | Tempo in gara |
|---|---|---|
| Prudente | non conclude in 140 gare, arriva a 13-14 rivali su 15 | oltre 2 ore e mezza |
| Medio | 21-38 | 41-60 minuti |
| Veloce | 16-19 | 18-27 minuti |

Valori misurati dopo il cambio di guida di Zanzara, Libellula, Gufo e Cervo. Con lo stesso pilota, prima del cambio: medio 38-41 gare, veloce 18-21, prudente fermo a 10-11 rivali. La Libellula è diventata più rapida in uscita, quindi Frontaliere e Geometra corrono ora con un'auto di serie e a ritmo più basso.

Sono indicazioni sulla forma della curva, non una misura della difficoltà per una persona.

## Conseguenze

- Aggiungere auto, rivali e capitoli richiede soprattutto dati.
- Ogni ritocco alla fisica può spostare la difficoltà della storia: la campagna va riprovata.
- Un salvataggio è legato a browser e indirizzo, porta compresa.
- Ogni nuova versione dello schema richiede una migrazione. Superato dall'ADR 0003: fino alla versione stabile i salvataggi si azzerano.
