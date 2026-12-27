# ADR 0016: Abitacoli e roll-bar

- **Stato:** accettato
- **Data:** 2026-12-27
- **Decisore:** Emanuele Porzio
- **Riferimento:** estende l'[ADR 0002](0002-progressione.md) (modelli e segni degli upgrade); per i danni, l'[ADR 0012](0012-danni-estetici.md)

## Contesto

Le auto avevano vetri neri e opachi. L'alleggerimento, che toglie sedili e finiture, si vedeva solo dai pannelli in carbonio.

## Decisioni

- **Solo interni.** Il rifacimento delle carrozzerie è rimandato. Guida, urti e tempi non cambiano: `src/sim/` non è toccato.
- **Vetri fumé** (materiale `window`): si vede dentro, e dove il vetro riflette diventa opaco.
- **Tre gruppi nei modelli:** `cabin` (plancia, volante, pannelli) si vede sempre; `trim` (sedili di serie) con l'alleggerimento da 0 a 2; `cage` (gusci, cinture, gabbia) al livello 3. Il pezzo unico vinto per il peso colora la gabbia.
- **Una base comune, misure per auto.** `tools/auto/interior.py` definisce la classe `Cabin`; i tubi che finirebbero fuori dalla pelle vengono riportati dentro.
- **Un solo abitacolo** per garage e gara.
- **Casi particolari.** La Libellula è scoperta: tiene la sua plancia e ha una cellula esterna con i tubi dati a misura. Il Gufo ha due posti e una paratia dietro i sedili, e il vetro sul motore resta nero. Nella Zanzara resta nera la metà bassa del portellone.
- **Interni a maglia fitta** vicino alle porte: con triangoli grandi bucherebbero la lamiera ammaccata.

## Alternative scartate

| Alternativa | Motivo |
|---|---|
| Un abitacolo ridotto per la gara | Due versioni di ogni interno da tenere allineate |
| Rifare insieme le carrozzerie | Lavoro molto più grande, da valutare a parte |

## Conseguenze

- Fra 11 e 16 mila triangoli in più per auto; la Libellula solo 3 mila circa. Il peso dei modelli passa da 1,2-1,7 a 1,5-2 MB.
- La fluidità su GPU vera non è stata misurata.
- Un'auto nuova con i vetri trasparenti deve usare `Cabin` e dichiarare le proprie misure, altrimenti si guarda attraverso la carrozzeria.
- Le schermate del README mostrano ancora le auto senza interni.
