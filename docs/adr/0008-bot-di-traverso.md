# ADR 0008: Bot di traverso

- **Stato:** accettato
- **Data:** 2026-12-23
- **Decisore:** Emanuele Porzio
- **Riferimento:** [ADR 0001](0001-scelte-fondanti.md) per il bot, [ADR 0003](0003-officina.md) per le classi

## Contesto

Con l'auto di partenza, classe E e nessun pezzo, si batteva senza fatica un avversario di classe B. I bot percorrevano ogni curva in aderenza e a una frazione della velocità limite: a 0,84 usavano circa il 70% dell'aderenza. Il giocatore prende i tornanti in derapata, dove la fisica concede più tenuta laterale. Sulla Tremola la differenza era di circa 30 secondi, più di due classi.

La difficoltà era stata tarata con un pilota automatico che guidava allo stesso modo dei bot, quindi il difetto non emergeva.

## Decisioni

### 1. Stessa tecnica del giocatore

Il bot frena tardi, tira il freno a mano e percorre il tornante di traverso. Usa la stessa fisica e gli stessi comandi. Non esistono aiuti in funzione del distacco. In discesa vede la temperatura dei freni e anticipa la staccata quando sono caldi.

### 2. Il livello sta in ciò che si sa fare

| Aspetto | Pilota debole | Pilota forte |
|---|---|---|
| Tornanti di traverso | nessuno sotto 0,76 | tutti da 0,96 |
| Tratti in aderenza | ampio margine | vicino al limite, con riserva nel veloce |
| Errori | frequenti | rari |

In derapata la velocità corretta è una sola: rallentare chiude troppo la traiettoria. Per questo il livello decide quanti tornanti si affrontano di traverso, non quanto piano.

### 3. Le classi non si spostano

Il collaudatore che assegna le classi conserva la guida in aderenza (`gripInput`). I tempi e i limiti dell'ADR 0003 restano identici.

### 4. Nuova taratura

- Rivali della storia, avversari di giorno e coppe hanno livelli nuovi. (†)
- I tempi delle medaglie nelle cronoscalate sono più severi, perché il riferimento ora derapa. (†)
- I titoli finali sono a 8, 11, 18 e 35 giorni. (†)
- Un test verifica che un ottimo pilota con l'auto di partenza vinca in classe E e perda in classe B.

### 5. Taratura sui tempi reali (2026-12-24)

Il decisore ha percorso la Tremola corta in salita con le otto auto di serie. A confronto, il pilota automatico più veloce:

| Auto | Classe | Giocatore | Pilota automatico |
|---|---|---|---|
| Falena | E | 1:49,8 | 1:50,9 |
| Zanzara | E | 1:51,0 | 1:53,3 |
| Grillo | E | 1:52,7 | 1:50,5 |
| Libellula | D | 1:44,9 | 1:49,1 |
| Vedova | D | 1:44,5 | 1:46,0 |
| Tarantola | B | 1:39,4 | 1:38,3 |
| Gufo | B | 1:38,6 | 1:40,8 |
| Cervo | A | 1:32,8 | 1:36,8 |

- L'ordine dei tempi conferma le classi: nessuna auto va spostata.
- Gli avversari di giorno di tutte le classi sono più veloci. Da soli, in classe B, salgono in 1:41-1:43. (†)
- L'oro sulla Tremola in salita è vicino al tempo del giocatore. Per le altre strade la proporzione viene dalla simulazione. (†)
- Il ritmo non rende oltre 0,98: da lì in poi il limite è la tecnica del bot.

### 6. Sorpassi

Chi sorpassa cambia traiettoria per gradi e prima di una curva sceglie l'interno. Chi è davanti non cede più il passo a chi segue. Su 252 gare simulate il bot più veloce ne vince 248, contro le 241 di prima.

(†) Valori di partenza, facili da cambiare.

## Alternative scartate

| Alternativa | Motivo |
|---|---|
| Alzare solo il ritmo in aderenza | Oltre 0,9 l'auto finisce contro i guardrail, e resta più lenta di chi derapa |
| Più potenza o aderenza ai bot | Due fisiche diverse: il giocatore se ne accorge |
| Effetto elastico | Toglie valore al distacco, che è la regola del gioco |

## Conseguenze

- Una classe di vantaggio pesa davvero: di giorno conviene correre nella propria.
- La storia è tarata su un giocatore esperto: un pilota prudente si ferma al primo terzo, uno medio può non finirla (valori nell'[ADR 0005](0005-calendario-discesa-derapata.md)). Se diventa un problema, la risposta è un livello di difficoltà a inizio partita, non bot più lenti per tutti.
- La taratura usa piloti simulati e i tempi del decisore, che l'ha confermata: con Tarantola e Cervo il vantaggio sull'avversario resta entro 80-150 metri.
