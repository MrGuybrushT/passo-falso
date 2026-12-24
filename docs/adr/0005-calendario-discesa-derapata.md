# ADR 0005: Calendario, discesa e derapata

- **Stato:** accettato; tre gare per mezza giornata superate dall'[ADR 0015](0015-storia-garage-parcheggio.md), soglie e campagna simulata da rivedere
- **Data:** 2026-12-23
- **Decisore:** Emanuele Porzio
- **Riferimento:** [ADR 0004](0004-giorno-e-notte.md), di cui completa il giorno e la notte

## Contesto

Giorno e notte erano due voci di menu: si passava dall'uno all'altra senza conseguenze e chi finiva la storia non aveva nulla con cui misurarsi. Serviva un punteggio, e perché un punteggio in giorni abbia senso il tempo deve costare.

Le decisioni contrassegnate con (†) sono valori di partenza, facili da cambiare.

## Decisioni

### 1. Calendario

- La partita comincia il giorno 1, di mattina. Dal giorno si passa alla notte dello stesso giorno, dalla notte al giorno dopo, quando lo decide il giocatore.
- **Tre gare di giorno e tre di notte.** Ogni manche di coppa conta come una gara. Il giro di prova è libero. Le gare avanzate si perdono.
- **L'officina non consuma tempo**, nemmeno per rifare il motore a pagamento. L'unica eccezione è il rappezzo gratuito per chi è al verde: si riparte la mattina dopo.
- **Nessuna scadenza.** Chi preferisce il garage non viene penalizzato in altro modo che nel punteggio.
- Una coppa può proseguire nei giorni successivi.

### 2. Quando una gara è spesa

La gara si conta alla partenza, non all'arrivo, e si salva subito. Abbandonare, ricominciare o ricaricare la pagina non la restituisce. Una sfida notturna o una manche rimasta aperta al caricamento viene chiusa come persa. Prima del via si può ancora rinunciare senza costo.

### 3. Punteggio

Conta il giorno in cui si batte l'ultimo boss. Il record personale resta nelle partite nuove e dopo un'importazione. Cinque titoli premiano il risultato, con soglie ricavate da una campagna simulata col pilota automatico. (†) I valori attuali:

| Pilota simulato | Giorni |
|---|---|
| Molto veloce | 9-10 |
| Veloce | 8-9; con ventiquattro rivali il minimo possibile è 8 |
| Medio | 54 in una prova; nell'altra, dopo 80 giorni, 19 rivali su 24 |
| Prudente | non finisce entro 80 giorni: si ferma dopo 7 o 8 rivali |

Due prove per pilota, con i bot tarati nell'[ADR 0008](0008-bot-di-traverso.md) il 2026-12-24. Le soglie dei titoli sono rimaste quelle ricavate prima di quella taratura, quando il pilota medio finiva in 12-15 giorni. Le soglie vanno riviste ogni volta che cambiano i rivali.

### 4. Discesa

- È la stessa strada letta al contrario, senza un secondo tracciato da mantenere. Si corre nelle gare di classe, in tre coppe e nel terzo capitolo.
- In discesa i freni si scaldano secondo energia dissipata, massa e impianto; oltre i 500 gradi mostrati frenano sempre meno, fino a un minimo che lascia l'auto governabile. Un termometro sul cruscotto lo mostra. La regola vale anche per l'avversario.
- In salita non cambia nulla: il modello di guida è lo stesso e i freni non si scaldano.
- Limite noto: chi modula il freno perde poco o nulla. Il surriscaldamento punisce chi resta attaccato al pedale.

### 5. Prova di derapata

Da soli, su sette tornanti in discesa, contro tre soglie di punti. I punti crescono con angolo, velocità e **metri di strada percorsi** di traverso, solo in prossimità delle curve: girare su sé stessi non rende e lo stesso asfalto non paga due volte. Si incassano raddrizzando l'auto; un urto brucia quelli in corso. Una guida pulita vale quasi zero. Il premio dipende dalla classe dell'auto. (†)

### 6. Salvataggi

Versione 6. Le precedenti si azzerano con un avviso, come da ADR 0003.

## Alternative scartate

| Alternativa | Motivo |
|---|---|
| Gare illimitate per mezza giornata | La strategia migliore sarebbe non far mai sorgere il sole: punteggio inutile |
| Lavori d'officina che costano un giorno | Il garage è la parte in cui si vuole restare, non da cui fuggire |
| Contare la gara all'arrivo | Basterebbe ricaricare la pagina per annullare una sconfitta |
| Limite massimo di giorni | Trasformerebbe un punteggio in una condanna |
| Punti derapata a tempo | Premierebbero chi gira in tondo |

## Conseguenze

- Ogni nuovo tipo di gara deve passare da `spendRace` in `src/game/save.ts` e dichiarare il suo tracciato in `trackOf`.
- Strada, scenografia, mappa e frecce seguono il tracciato della gara: un nuovo passo si aggiunge in `src/game/courses.ts`.
