# ADR 0007: Replay

- **Stato:** accettato
- **Data:** 2026-12-23
- **Decisore:** Emanuele Porzio
- **Riferimento:** [ADR 0001](0001-scelte-fondanti.md), che ha scelto una simulazione deterministica anche per questo

## Decisioni

- **Si registrano i comandi, non le posizioni.** Lo stato iniziale e i comandi di ogni passo bastano a rifare la gara identica, avversario compreso. Nessun formato nuovo e nessun codice di guida duplicato.
- **Vive in memoria e riguarda solo l'ultima gara conclusa.** Si apre dalla schermata del risultato e ci torna. Non finisce nei salvataggi: una modifica alla fisica o alle auto renderebbe falso un replay vecchio.
- **Telecamere fisse a bordo strada**, una ogni 70 metri, sul lato interno delle curve e con lo zoom che segue la distanza. Restano disponibili quelle di gara.
- **Rivedere non costa e non paga:** calendario, crediti e usura si chiudono al traguardo, prima del replay.

## Alternative scartate

| Alternativa | Motivo |
|---|---|
| Registrare un video | Pesante, non portabile fra browser e senza scelta della telecamera |
| Registrare le posizioni a ogni passo | Più memoria per ottenere meno: mancherebbero slittamenti, giri e urti |
| Salvare ed esportare i replay | Richiede di legarli alla versione della fisica. Si può valutare con la versione stabile |

## Conseguenze

La simulazione deve restare deterministica: niente orologio di sistema né numeri casuali in `src/sim/`. Lo stesso nastro è la base per un eventuale avversario fantasma nelle prove a tempo.
