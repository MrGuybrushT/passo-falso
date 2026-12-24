# ADR 0012: Danni estetici

- **Stato:** accettato
- **Data:** 2026-12-24
- **Decisore:** Emanuele Porzio
- **Riferimento:** [ADR 0001](0001-scelte-fondanti.md), di cui realizza i danni visivi rimandati, e [ADR 0003](0003-officina.md) per la manutenzione

## Contesto

Gli urti tolgono energia, ma l'auto usciva intatta da qualunque guardrail. Serviva un segno visibile, senza toccare una guida già approvata.

## Decisioni

- **Solo aspetto.** I danni non entrano in `src/sim/`: né prestazioni, né classe, né aderenza. Anche con un faro rotto la strada resta illuminata come prima.
- **Otto zone** intorno all'auto, ognuna con un valore da 0 a 1. Il punto colpito si ricava dalla posizione rispetto al guardrail o all'altra auto, la gravità dalla velocità d'impatto già calcolata dalla simulazione.
- **Quattro stadi:** graffi, ammaccature (0,25), fari rotti (0,5), paraurti che penzola (0,7). Ogni velocità d'impatto ha un tetto: le strisciate ripetute graffiano, ma non staccano il paraurti.
- **Anche i rivali** si danneggiano. Ripartono sani a ogni gara.
- **Shader, non modelli danneggiati.** Graffi e ammaccature si calcolano nei materiali delle carrozzerie esistenti. Il paraurti si ricava dai triangoli dello stesso modello, separati la prima volta che servono.
- **Restano finché non si riparano.** Il conto arriva al 6% del prezzo dell'auto ed è proporzionale al danno. Si può correre anche senza riparare. Il giro di prova non lascia segni.
- **Salvataggi compatibili.** Il campo è aggiuntivo: chi non l'ha si ritrova la carrozzeria sana, e la versione del formato non cambia.
- **Il replay li ricalcola** dai comandi registrati, partendo dallo stato dell'auto a inizio gara.

## Alternative scartate

| Alternativa | Motivo |
|---|---|
| Danni che cambiano la guida | Toccano la simulazione, le classi e la taratura dei rivali |
| Modelli danneggiati per ogni auto | Otto auto per quattro stadi e otto zone, da rigenerare a ogni ritocco |
| Deformazione dei vertici sulla CPU | Ricarica la geometria a ogni urto |
| Riparazione automatica a fine gara | Toglie ogni conseguenza |

## Conseguenze

- Le auto nuove ricevono i danni senza lavoro aggiuntivo, se il modello usa i nomi di materiale esistenti.
- Le ruote non si deformano e non si staccano pezzi sulla strada.
- I ribaltamenti restano rimandati: toccano la fisica.
