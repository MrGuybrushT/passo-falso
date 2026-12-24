# ADR 0010: Suono calcolato

- **Stato:** accettato
- **Data:** 2026-12-24
- **Decisore:** Emanuele Porzio
- **Riferimento:** sostituisce la scelta sull'audio dell'[ADR 0001](0001-scelte-fondanti.md); [ADR 0009](0009-guasti-e-banco-prova.md) per il guasto della turbina

## Contesto

L'audio provvisorio usava tre oscillatori uguali per tutte le auto. La turbina sana era muta e quella in avaria emetteva una nota fissa, fastidiosa. L'ADR 0001 prevedeva campioni registrati a vari regimi.

## Decisioni

- I rombi sono calcolati, senza campioni. `src/audio/synth.ts` simula gli scoppi, il percorso nello scarico e l'aspirazione.
- Ogni auto ha una voce in `src/audio/voices.ts`: ordine di scoppio, collettori, silenziatore, aspirazione.
- Alla prima gara con un'auto si calcolano otto o nove regimi, in tiro e in rilascio. `src/audio/engine.ts` li mescola in dissolvenza incrociata, con gli scoppi allineati.
- La turbina sana soffia: rumore filtrato che sale con la pressione, non una nota.
- La popoff suona quando la pressione crolla, cioè a gas chiuso o in cambiata. Usa la stessa funzione del manometro. Ha un timbro per ogni misura di turbina.
- La turbina di serie suona come la misura più piccola; un pezzo montato su quella vale uno stadio in più.
- La turbina che cede gratta e pulsa, e copre il soffio. Quella rotta tace, popoff compresa.

## Alternative scartate

| Alternativa | Motivo |
|---|---|
| Campioni da giochi liberi (GPL) | Un solo motore registrato a più regimi; gli altri si deformano lontano dal regime originale. Autori delle registrazioni non indicati |
| Sintesi in tempo reale in un AudioWorklet | Più complessa e più pesante, senza un vantaggio dimostrato |

## Conseguenze

- Nessun file audio da scaricare e nessuna licenza da rispettare.
- Il suono non modifica la simulazione: guida e replay restano identici.
- Il primo avvio di gara con un'auto richiede una frazione di secondo di calcolo.
- Per un'auto nuova basta aggiungere una voce; senza, si usa un quattro cilindri generico.
- Nel replay la turbina suona sempre sana, tranne se a fine gara era rotta: in quel caso tace.
