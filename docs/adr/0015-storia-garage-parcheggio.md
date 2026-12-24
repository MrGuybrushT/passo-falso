# ADR 0015: Storia, garage e parcheggio

- **Stato:** accettato
- **Data:** 2026-12-24
- **Decisore:** Emanuele Porzio
- **Riferimento:** supera in parte l'[ADR 0002](0002-progressione.md) (storia), l'[ADR 0003](0003-officina.md) (officina e negozio), l'[ADR 0004](0004-giorno-e-notte.md) (scelta delle gare e posta), l'[ADR 0005](0005-calendario-discesa-derapata.md) (tre gare per mezza giornata) e l'[ADR 0006](0006-secondo-passo.md) (strade dei capitoli)

## Contesto

Tre gare di giorno e tre di notte scelte da un menu, senza uno scopo. Garage e officina erano due luoghi difficili da distinguere. I pezzi unici si potevano solo vincere.

Gare, guida, danni e fisica non cambiano.

## Decisioni

### 1. Uno scopo

- Lo zio è sparito e il garage è ipotecato. Cinque rate, senza scadenza né interessi: 2000, 5000, 9000, 16000 e 28000 crediti. (†)
- Le rate sbloccano, nell'ordine: luce e auto usate; riparazioni a metà prezzo; quattro colori; un pezzo unico; la proprietà.
- Pagare non serve a finire la storia: cambia il finale.
- Otto indizi, uno per boss, appesi al muro.

### 2. La giornata

- Il ciclo è garage, parcheggio di giorno, parcheggio di notte, risveglio con riepilogo.
- Un solo comando per andare avanti: N da tastiera, Y dal gamepad. Se restano sfide chiede una seconda pressione.
- Chi c'è dipende dal giorno, dalla classe dell'auto e dai progressi: **nessun sorteggio**.
- Ogni sfida si corre una volta per mezza giornata e, partita, non si ricomincia. Le manche di coppa si corrono di fila o a più riprese, anche nei giorni successivi.

| Di giorno | Di notte |
|---|---|
| Duello alla pari | Due di passaggio, solo crediti |
| Duello contro una classe sopra | Due rivali del capitolo |
| Cronoscalata | Il boss, che aspetta i due rivali |
| Coppa, o una prova in più se l'auto non può entrare in nessuna | |
| Derapata | |

Il capitolo successivo comincia la notte dopo quella in cui cade il boss.

### 3. La posta

- Contro un rivale la posta è obbligatoria: l'**ultimo pezzo unico vinto**. Chi non ne ha mette il 30% del premio in crediti. (†)
- Il rivale monta il pezzo, si vede, e lo restituisce quando è battuto. I suoi tempi non cambiano.
- Il pezzo della cassa dello zio non è mai in palio.
- Obbligatoria perché il giocatore occasionale non deve ragionarci.
- Auto e pezzi comprati non si perdono mai.
- Un rivale battuto non torna: la rivincita a premio ridotto non esiste più.

### 4. Un solo garage

- I pezzi si ordinano al computer, il Turbina li consegna subito e si montano sull'auto. Il banco di lavoro è quello di prima.
- Al computer ci sono anche auto usate, banca e messaggi.

### 5. Capitoli e strade

| Capitolo | Strada |
|---|---|
| 1, 5, 8 | Tremola |
| 2 | Novena |
| 3 | San Bernardino, in discesa |
| 4 | Spluga |
| 6, 7 | Lucomagno, in salita e in discesa |

- Rivali, ritmi e classi massime sono invariati.
- Una strada si apre anche di giorno col primo capitolo che ci si corre. Spostare un capitolo significa cambiare il suo `track` in `src/game/story.ts`.
- Coppe e derapata restano sulla Tremola.

### 6. Salvataggi

Versione 7, senza migrazione: le partite precedenti ripartono da zero. La storia non si può finire in meno di otto giorni.

## Alternative scartate

| Alternativa | Motivo |
|---|---|
| Pezzo in palio facoltativo | Chiede al giocatore occasionale un calcolo in più |
| Avversari sorteggiati | Rompe il determinismo e permette di ricaricare finché esce quello comodo |

## Aperto

- **Consegna dei pezzi:** subito, come ora, oppure alla mezza giornata dopo.

## Valori provvisori

- Prezzi delle rate e soglie dei titoli.
- Difficoltà: la prova al volante del decisore ha promosso quella dei bot. Nella campagna simulata un pilota veloce finisce in 14 o 21 giorni e uno medio in 12; i due veloci perdono 6 e 11 volte dal Doganiere, sullo Spluga. Un pilota prudente fatica. Il livello di difficoltà resta rimandato.

## Conseguenze

- Dove sta: `game/home.ts` (rate, messaggi, introduzione), `game/clues.ts`, `game/lot.ts` (chi c'è), `game/people.ts` (battute), `game/save.ts` (posta e ordini); `render/room.ts` e `render/lot.ts` (scene); `ui/yard.ts`, `ui/computer.ts`, `ui/wall.ts`, `ui/bench.ts` (schermate).
- Il banco da lavoro è pensato per uno schermo largo; a larghezza telefono non è ottimizzato.

(†) Valori di partenza, facili da cambiare.
