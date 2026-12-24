# ADR 0011: Quadrante unico

- **Stato:** accettato
- **Data:** 2026-12-24
- **Decisore:** Emanuele Porzio
- **Riferimento:** [ADR 0009](0009-guasti-e-banco-prova.md) per le spie

## Contesto

Contagiri, tachimetro e fila di spie occupavano tre zone diverse. Le spie, sopra i quadranti, coprivano la strada e avevano un aspetto estraneo al cruscotto.

## Decisioni

- Un solo quadrante grande: contagiri intorno, spie nel disco centrale, velocità digitale e marcia in basso.
- Ogni spia ha un posto fisso. Spenta si intravede appena. Il nome dell'ultima accesa compare per cinque secondi in basso; quello di un guasto resta.
- Manometro del turbo e temperatura dei freni restano strumenti separati, visibili solo quando servono. Con la turbina rotta il manometro si comporta come su un motore aspirato: in depressione a gas chiuso, a zero a gas aperto, mai sopra. Il guasto lo segnala la spia.
- Ogni auto ha colori e caratteri propri, definiti come dati in `src/ui/dials.ts`. La disposizione è identica per tutte: chi cambia auto trova le spie nello stesso punto.

## Alternative scartate

| Alternativa | Motivo |
|---|---|
| Un cruscotto diverso per ogni auto | Otto disposizioni da tarare, e spie che cambiano posto |
| Lancetta del manometro ferma a −1 con la turbina rotta | Si nota subito, ma indica un vuoto impossibile. Provata e tolta: la spia basta |
| Tachimetro a lancetta | Occupa spazio e si legge più lentamente di un numero |

## Conseguenze

- Per aggiungere un'auto basta una riga di colori; senza, si usa lo stile di base.
- In alcune posizioni la lancetta passa davanti a una spia. Il nome scritto in basso compensa.
