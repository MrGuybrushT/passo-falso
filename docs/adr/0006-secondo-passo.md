# ADR 0006: Secondo passo e storia lunga

- **Stato:** accettato; Lucomagno disegnato a mano superato dall'[ADR 0014](0014-altri-passi.md), strade dei capitoli, apertura dei passi e formato dei salvataggi dall'[ADR 0015](0015-storia-garage-parcheggio.md)
- **Data:** 2026-12-23
- **Decisore:** Emanuele Porzio
- **Riferimento:** [ADR 0002](0002-progressione.md) per la storia, [ADR 0005](0005-calendario-discesa-derapata.md) per il calendario

## Contesto

Con un solo passo, quindici rivali e una sola regola, i piloti veloci finivano la storia al primo tentativo e sempre con la stessa auto. Le classi contavano di giorno e mai di notte.

Le decisioni contrassegnate con (†) sono valori di partenza, facili da cambiare.

## Decisioni

### 1. Lucomagno

Un secondo tracciato con un carattere opposto alla Tremola: più largo, tutto asfalto, curvoni veloci e quattro soli tornanti. È disegnato a mano sulle misure generali e non deriva ancora da dati rilevati; la Tremola invece sì, dall'[ADR 0013](0013-tremola-vera.md). Si percorre nei due versi. Di giorno si apre dopo il quinto capitolo.

Il paesaggio si costruisce la prima volta che ci si va e resta in memoria: chi gioca solo sulla Tremola non ne paga il costo.

### 2. Tre capitoli in più

Nove rivali e tre boss, ognuno con pezzo unico; i boss cedono auto e kit come gli altri. La storia arriva a ventiquattro rivali e otto giorni di durata minima.

### 3. Tre regole per vincere di notte

| Regola | Vince | Perché |
|---|---|---|
| A energia | chi ne conserva di più | È la regola del gioco: resta per tutti i boss |
| A tempo | chi arriva primo | Un errore si può recuperare |
| A distacco | chi mette 80 metri fra sé e l'altro, altrimenti chi arriva primo (†) | Un errore può chiudere la gara |

Il distacco si misura in metri perché è il numero già mostrato durante la gara. La regola è scritta sulla scheda del rivale prima di accettare la sfida.

### 4. Classe massima

I capitoli nuovi ammettono auto fino a una classe: A, D e C. Obbliga a usare auto diverse e a smontare pezzi, cioè le schede di assetto. Un test verifica che i rivali rispettino il limite che impongono. La partita non si blocca: ogni auto senza pezzi è più lenta, e quella di partenza è nella classe più bassa.

### 5. Economia

I premi di giorno restano invariati, prova di derapata compresa. Quelli dei nuovi rivali sono contenuti: con più giornate a disposizione i crediti si accumulano comunque. (†) Limite noto: chi vince quasi sempre arriva in fondo con più crediti di quanti ne servano.

### 6. Salvataggi

Il formato non cambia e le partite in corso proseguono con i capitoli nuovi. Un record inferiore al minimo di otto giorni viene dalla storia più corta e si scarta.

## Alternative scartate

| Alternativa | Motivo |
|---|---|
| Un secondo passo più ripido e stretto | Troppo simile al primo: serviva un motivo per cambiare auto |
| Distacco in secondi | Più equo, ma illeggibile: a bassa velocità varia di continuo |
| Limite di classe su tutta la storia | Avrebbe tolto senso alle auto vinte nei primi capitoli |

## Conseguenze

- Un nuovo passo richiede un tracciato in `src/sim/`, una voce in `src/game/courses.ts` e un paesaggio in `src/render/scenery.ts`.
- I tempi delle medaglie si stabiliscono per ogni strada, verso e classe.
