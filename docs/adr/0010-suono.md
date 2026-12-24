# ADR 0010: Suono calcolato, colpi registrati

- **Stato:** accettato
- **Data:** 2026-12-24
- **Decisore:** Emanuele Porzio
- **Riferimento:** sostituisce la scelta sull'audio dell'[ADR 0001](0001-scelte-fondanti.md); [ADR 0009](0009-guasti-e-banco-prova.md) per il guasto della turbina; [ADR 0012](0012-danni-estetici.md) per la distinzione tra guardrail e auto

## Contesto

L'audio provvisorio usava tre oscillatori uguali per tutte le auto. La turbina sana era muta e quella in avaria emetteva una nota fissa, fastidiosa. L'ADR 0001 prevedeva campioni registrati a vari regimi.

In seguito è stato aggiunto il rumore degli urti. Il colpo calcolato non convinceva: il 2026-12-24 è stato confrontato con otto campioni a licenza libera, e sono stati scelti due di questi.

## Decisioni

- I rombi sono calcolati, senza campioni. `src/audio/synth.ts` simula gli scoppi, il percorso nello scarico e l'aspirazione.
- Ogni auto ha una voce in `src/audio/voices.ts`: ordine di scoppio, collettori, silenziatore, aspirazione.
- Alla prima gara con un'auto si calcolano otto o nove regimi, in tiro e in rilascio. `src/audio/engine.ts` li mescola in dissolvenza incrociata, con gli scoppi allineati.
- La turbina sana soffia: rumore filtrato che sale con la pressione, non una nota.
- La popoff suona quando la pressione crolla, cioè a gas chiuso o in cambiata. Usa la stessa funzione del manometro. Ha un timbro per ogni misura di turbina.
- La turbina di serie suona come la misura più piccola; un pezzo montato su quella vale uno stadio in più.
- La turbina che cede gratta e pulsa, e copre il soffio. Quella rotta tace, popoff compresa.

### Urti

- I colpi sono le uniche registrazioni del gioco: quattro MP3, circa 80 kB in tutto, in `src/assets/suoni/`. Guardrail e altra auto hanno ciascuno una versione leggera e una forte.
- `src/audio/hits.ts` sceglie registrazione e volume in base alla velocità d'urto: nessun colpo sotto 0,6 m/s, versione leggera fino a 2,5 m/s, forte oltre.
- `againstRail` in `src/game/damage.ts` distingue guardrail e altra auto, con la stessa regola dei danni estetici.
- Un contatto che dura più passi produce un colpo solo; un colpo nuovo copre la coda del precedente.
- Suonano solo gli urti del giocatore, in gara e nel replay. Lo striscio resta calcolato.
- Fonti, autori e licenza (CC0 1.0) sono in `src/assets/suoni/FONTI.md`.

## Alternative scartate

| Alternativa | Motivo |
|---|---|
| Campioni da giochi liberi (GPL) | Un solo motore registrato a più regimi; gli altri si deformano lontano dal regime originale. Autori delle registrazioni non indicati |
| Colpo calcolato | Il risultato non convinceva all'ascolto |
| Sintesi in tempo reale in un AudioWorklet | Più complessa e più pesante, senza un vantaggio dimostrato |

## Conseguenze

- Gli unici file audio sono i colpi, circa 80 kB. Sono CC0 1.0: nessun obbligo di attribuzione, ma autori e fonti sono citati.
- Se un file non si carica, quel colpo resta muto e il gioco prosegue.
- Il suono non modifica la simulazione: guida e replay restano identici.
- Il primo avvio di gara con un'auto richiede una frazione di secondo di calcolo.
- Per un'auto nuova basta aggiungere una voce; senza, si usa un quattro cilindri generico.
- Nel replay la turbina suona sempre sana, tranne se a fine gara era rotta: in quel caso tace.
