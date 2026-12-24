# ADR 0003: Pezzi, classi e officina

- **Stato:** accettato; officina, negozio e perdita dei pezzi unici superati in parte dall'[ADR 0015](0015-storia-garage-parcheggio.md)
- **Data:** 2026-12-23
- **Decisore:** Emanuele Porzio
- **Riferimento:** [ADR 0002](0002-progressione.md), di cui sostituisce upgrade e salvataggi

## Contesto

La storia si finisce e la guida convince, ma manca un motivo per rigiocare. Le gare durano pochi minuti: il tempo del giocatore si passa a preparare l'auto, quindi il gioco va costruito in officina. Gli upgrade permanenti e a senso unico non lo permettono.

Le decisioni contrassegnate con (†) sono valori di partenza, facili da cambiare.

## Decisioni

### 1. Pezzi al posto dei livelli

- Sette punti: motore, scarico, turbo, gomme, freni, assetto, peso. Tre stadi in vendita per ciascuno, da comprare anche saltando i precedenti. Il terzo costa quanto l'intero percorso. (†)
- Un pezzo sta su un'auto oppure in magazzino, mai in due posti. Quelli comprati vanno solo sul modello per cui sono nati.
- Ogni rivale battuto cede un **pezzo unico**: non si compra, non si vende, va su qualsiasi auto, una alla volta. Si riconosce dal colore.
- Il secondo stadio arriva in negozio dopo il primo boss, il terzo dopo il terzo. (†)
- Tarantola e Cervo hanno la **turbina di serie**, già compresa nella loro coppia: manometro, suono, guasto e coppe la considerano, prestazioni e classe no. Quelle in vendita si sommano.
- Montare e smontare cambia l'aspetto dell'auto.
- **La guida non cambia:** tutti i pezzi dello stesso stadio valgono l'upgrade di pari livello su cui è stata approvata. Un test lo verifica.

### 2. Classi misurate, non assegnate

- Un collaudatore automatico fa salire l'auto sulla Tremola nel simulatore di gara. Il tempo decide la classe, da E a S. (†)
- Il risultato dipende solo dai parametri dell'auto: stessi pezzi e stesse regolazioni, stessa classe. L'usura non conta.
- Il collaudatore gira all'80% del limite: più forte tocca i guardrail e il tempo diventa rumore.
- Il calcolo sta in un worker e il risultato in memoria: circa 50 ms, senza fermare il garage.

Freni e assetto spostano poco il cronometro. In salita la staccata è già limitata dalle gomme e la prontezza non si traduce in tempo per un pilota automatico. Il gioco lo dichiara nella descrizione.

### 3. Schede di assetto

Tre per auto. Memorizzano pezzi e regolazioni senza possedere i pezzi: passando da una all'altra si rimonta ciò che c'è, si prendono i pezzi unici dalle altre auto e si segnala cosa manca.

### 4. Regolazioni fini

- Rapporto finale, ripartizione dei freni, altezza, barre antirollio. Undici posizioni, al centro la fabbrica. (†)
- Ognuna si sblocca col pezzo adatto; senza, resta memorizzata ma non ha effetto.
- Le barre spostano aderenza fra gli assi e non ne aggiungono.

### 5. Manutenzione

- Olio, motore, gomme, freni e convergenza si consumano in base a giri, metri, derapate, frenate e urti. **Nessun sorteggio:** la simulazione resta deterministica.
- Sopra la soglia di spia l'auto si guida come nuova. Sotto, perde poco alla volta.
- Il motore si rompe solo se trascurato. Senza olio cede in poche gare, dopo spia e calo di potenza. Può succedere durante una gara: si prosegue per inerzia.
- Chi ha il motore rotto e non può rifarlo riceve un rappezzo gratuito: nessuno resta senza un'auto con cui correre.
- Lo sporco è solo estetico. Il giro di prova non consuma.

### 6. Salvataggi

- Versione 3. Un salvataggio di un'altra versione viene riconosciuto e azzerato con un avviso: **finché il formato cambia, non si scrivono migrazioni.**

## Decise e rimandate

| Cosa | Quando |
|---|---|
| Gare di giorno a categoria, con nebbia e nuvole basse, che danno solo crediti | fatto: [ADR 0004](0004-giorno-e-notte.md) |
| Sconfitta di notte pagata in crediti, mai in auto o pezzi | fatto: [ADR 0004](0004-giorno-e-notte.md) |
| Discesa della Tremola, secondo passo, storia allungata | fatto: [ADR 0005](0005-calendario-discesa-derapata.md) e [ADR 0006](0006-secondo-passo.md) |
| Pink slip: con un'auto in palio si vince quella dell'avversario o si perde la propria | più avanti; chi perde deve poter ripartire con le gare di giorno |
| Conservazione dei salvataggi fra versioni e azzeramento a comando | con la versione stabile |

## Alternative scartate

| Alternativa | Motivo |
|---|---|
| Punteggio di prestazione sommando i pezzi | Premia chi somma bene, non chi va forte |
| Usura legata al caso | Punisce senza colpa e rompe il determinismo |
| Classe calcolata sull'auto consumata | Trascurare l'auto farebbe scendere di classe |

## Conseguenze

- Ogni ritocco alla fisica sposta i tempi: i limiti delle classi vanno ricontrollati. Il collaudatore ha una guida propria, separata da quella dei bot (ADR 0008).
- Pezzi e trofei sono dati: aggiungerne non richiede codice nuovo.
- I pezzi unici rendono la storia un po' più facile. Con un pilota automatico medio si finisce in 15-24 gare; la durata si affronta allungando la storia.
