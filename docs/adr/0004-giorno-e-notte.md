# ADR 0004: Giorno e notte

- **Stato:** accettato; scelta delle gare, posta di notte e rivincite superate dall'[ADR 0015](0015-storia-garage-parcheggio.md)
- **Data:** 2026-12-23
- **Decisore:** Emanuele Porzio
- **Riferimento:** [ADR 0003](0003-officina.md), di cui realizza le prime due voci rimandate, e [ADR 0002](0002-progressione.md), di cui sostituisce premi e sconfitte

## Contesto

Le classi servono a poco se nessuna gara le chiede. Inoltre chi perde di notte incassava comunque: senza rischio non c'è motivo di prepararsi, ma il rischio ha senso solo se esiste un modo per rifarsi.

Le decisioni contrassegnate con (†) sono valori di partenza, facili da cambiare.

## Decisioni

### 1. Due economie separate

| | Notte | Giorno |
|---|---|---|
| Si vince | crediti, pezzi unici, auto dei boss | solo crediti |
| Si perde | il 30% del premio in crediti, mai più di quanto si ha (†) | niente: chi perde riceve il 15% del premio (†) |
| Regola | energia | chi arriva primo, oppure cronometro |
| Ammissione | libera, segue la storia | per classe |

- Di notte non si perdono **mai** auto o pezzi.
- Ricominciare o abbandonare una sfida notturna già partita costa come perderla. Il gioco lo dice nel menu di pausa, e il tasto per ricominciare porta lì.
- La rivincita notturna paga il 25% del premio: per far cassa c'è il giorno. (†)
- **Nessuno resta bloccato:** le gare di giorno non hanno iscrizione, pagano sempre e la classe S accoglie qualsiasi auto. Il motore rotto ha già il rappezzo gratuito.

### 2. Ammissione per classe

Si corre nella classe della propria auto o in una più veloce, mai in una più lenta. Le schede di assetto dell'ADR 0003 servono a questo: togliere pezzi per rientrare. Conta l'auto a nuovo, non quella usurata.

Gli avversari sono dati fissi e un test verifica che ognuno appartenga davvero alla sua classe. Si alternano in ordine: nessun sorteggio.

### 3. Cronoscalata

Da soli, con tre tempi per classe e il record personale. Il cronometro parte quando si accelera. La medaglia paga ogni volta, non solo la prima.

### 4. Coppe a tema

- Sette coppe con una regola sull'auto (trazione, turbina, peso, posizione del motore) e una classe massima. Danno un motivo per tenere più auto e per montare o smontare la turbina. Una turbina di serie conta come una montata, e non si può togliere.
- Tre manche contro tre avversari, ne bastano due. Fra una e l'altra si può passare in officina; una manche già partita non si ripete.
- Solo crediti: una quota a manche vinta, il resto a chi porta a casa la coppa. Dalla seconda volta la coppa vale metà. (†)
- La regola guarda l'auto a nuovo, come le classi. Un test verifica che gli avversari la rispettino.

### 5. Metà salita

Di giorno il traguardo è dopo il dodicesimo tornante: circa due minuti invece di quattro. (†) Sono gare da ripetere, quindi devono essere brevi.

### 6. Nebbia, non sole

Cielo chiuso, nebbia e nuvole basse. È il clima del luogo, e la nebbia nasconde la distanza a costo quasi nullo. Di giorno i fari non sono luci vere: due riflettori in meno per ogni materiale. Un cielo sereno avrebbe chiesto ombre, orizzonte e montagne credibili.

### 7. Frecce della prossima curva

Con la nebbia la curva si vede tardi. Una freccia ne indica forma, distanza e difficoltà, calcolata da raggio e fondo: verde, giallo, arancio, rosso. Quella successiva è in trasparenza. Vale anche di notte.

### 8. Salvataggi

Il formato comprende i record per classe e le coppe. Le precedenti si azzerano con un avviso, come da ADR 0003.

## Alternative scartate

| Alternativa | Motivo |
|---|---|
| Perdere pezzi o auto di notte | Una serie negativa svuoterebbe il garage. Resta per le sole gare con l'auto in palio, più avanti |
| Quota d'iscrizione di giorno | Chi è al verde non potrebbe più correre |
| Classe esatta obbligatoria | Correre contro auto più veloci è una scelta del giocatore, non un vantaggio |

## Conseguenze

- `RaceEvent` elenca i tipi di gara: le gare con l'auto in palio aggiungeranno lì il loro caso.
- Se cambiano i limiti delle classi vanno rivisti avversari e tempi in `src/game/day.ts`.
- Nella campagna di prova con pilota automatico, prima degli ADR 0005, 0006 e 0008, tutti arrivavano in fondo: 15 gare il più veloce, da 45 a 57 il più prudente, quasi metà di giorno. Chi vince sempre non ha bisogno del giorno: la durata si affronta allungando la storia.
