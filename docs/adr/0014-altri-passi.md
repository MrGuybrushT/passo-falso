# ADR 0014: Lucomagno vero e tre passi nuovi

- **Stato:** accettato
- **Data:** 2026-12-24
- **Decisore:** Emanuele Porzio
- **Riferimento:** [ADR 0013](0013-tremola-vera.md), di cui estende il metodo, e [ADR 0006](0006-secondo-passo.md), di cui supera il Lucomagno disegnato a mano

## Contesto

La Tremola rilevata è piaciuta e il decisore ha chiesto di passare ai passi veri. Restava un Lucomagno disegnato a mano, e la storia aveva due sole strade.

## Decisioni

### 1. Quattro strade con la stessa fonte

Lucomagno, Novena, San Bernardino e Spluga vengono da swissTLM3D e dal modello del terreno di swisstopo, con gli strumenti e le regole dell'ADR 0013.

| Strada | Tratto | Quote | Curve segnalate (tornanti) | Pendenza massima | Raggio minimo / distanza fra le rampe | Scarto dall'asse vero, mediano / massimo |
|---|---|---|---|---|---|---|
| Lucomagno, versante ticinese sopra Olivone | 4,29 km | 1147-1442 m | 17 (4) | 10,1% | 18 / 24 m | 0,2 / 12,4 m |
| Novena, versante ticinese sopra All'Acqua | 5,40 km | 1979-2439 m | 18 (6) | 10,4% | 14,9 / 22 m | 0,2 / 4,1 m |
| San Bernardino, versante mesolcinese sopra il paese | 4,58 km | 1738-2048 m | 30 | 11,7% | 13,2 / 22 m | 0,8 / 9,7 m |
| Spluga, solo versante svizzero | 3,83 km | 1805-2113 m | 25 (15) | 10,7% | 12,2 / 21 m | 1,0 / 14,2 m |

Si chiama tornante una curva da 110 gradi in su. La carreggiata è di 10 metri sul Lucomagno, di 9 sul San Bernardino come sulla Tremola.

### 2. Correzioni per farle guidare

- **Curve oltre una soglia divise in due:** terzo valore facoltativo in `curve` (`tools/passi/passi.json`). Serve all'ansa di 216 gradi in cima allo Spluga: segnalata come curva sola, gli avversari sbagliavano la corda e uno restava a strisciare contro il guardrail. Gli altri passi non lo usano.
- La Novena ha 1,5 km senza curve da segnalare dopo il secondo tornante. È la strada vera e resta così.

### 3. Gare di giorno

Si corre una parte della strada, in entrambi i versi.

| Strada | Salita | Discesa |
|---|---|---|
| Lucomagno | 2,1 km, 10 curve | 2,4 km, 10 curve |
| Novena | 3,1 km, 6 curve | 2,5 km, 13 curve |
| San Bernardino | 2,5 km, 9 tornanti | 2,2 km, 9 tornanti |
| Spluga | 2,4 km, 12 tornanti | 2,4 km, 7 tornanti |

### 4. Codice

`src/sim/survey.ts` legge i file di tutti i passi. Il formato disegnato a mano esce dal gioco e serve solo alla strada campione dei test.

## Alternative scartate

| Alternativa | Motivo |
|---|---|
| Spluga fino al versante italiano | Rimandato: servono quote e tracciato da altre fonti, con altre licenze |

Valutate per il versante italiano: quote TINITALY 1.1 (INGV, CC BY 4.0), in celle da 10 metri, grossolane per tornanti a mezza costa; tracciato da OpenStreetMap (ODbL), che chiede di condividere alle stesse condizioni i database derivati; dati di Regione Lombardia con licenza diversa per ogni prodotto, alcuni CC BY-NC-ND.

## Valori provvisori

In attesa dei tempi del decisore:

- Medaglie di tutte le strade nuove, scalate sui tempi degli avversari. Sul Lucomagno circa il 23% in meno in salita e il 18% in discesa: la gara di giorno è più corta di prima.
- Limiti delle classi e ritmo dei rivali.

## Conseguenze

- La fonte swisstopo, già citata nel README, copre tutte le strade.
- I record salvati sul Lucomagno disegnato non sono confrontabili.
- Quando ogni passo si apre lo decide la storia: [ADR 0015](0015-storia-garage-parcheggio.md).
