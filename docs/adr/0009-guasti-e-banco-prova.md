# ADR 0009: Guasti e banco prova

- **Stato:** accettato
- **Data:** 2026-12-23
- **Decisore:** Emanuele Porzio
- **Riferimento:** [ADR 0003](0003-officina.md) per l'usura, [ADR 0007](0007-replay.md) per il replay

## Contesto

L'usura toglieva prestazioni poco alla volta e solo il motore poteva rompersi. Trascurare la manutenzione si notava poco. Inoltre, per provare un guasto servivano molte gare.

## Decisioni

### 1. Cinque guasti, ognuno con una causa e un avviso

| Trascuri | Avviso | Conseguenza |
|---|---|---|
| Olio, sulle auto turbo (di serie o con la turbina montata) | Spia, fischio, pressione lenta a salire | La turbina muore e si prosegue da aspirati |
| Tagliando | Spia della temperatura | Il motore taglia potenza finché non si alza il piede |
| Pastiglie | Spia | Frenata dimezzata, grave soprattutto in discesa |
| Gomme | Spia, poi lo sterzo trema | Foratura: si arriva al traguardo a circa 45 km/h |
| Frizione | Spia, giri che salgono a vuoto | Metà della coppia non arriva a terra |

Resta la rottura del motore, già prevista dall'ADR 0003.

- Nessun sorteggio: conta solo la manutenzione e come si guida.
- Chi parte senza spie accese arriva in fondo senza guasti. Un test lo verifica con un pilota veloce.
- Il cambio è automatico, quindi la frizione si consuma con ciò che il giocatore controlla: gas insieme al freno a mano, gas insieme al freno, gas da fermi. La guida normale la consuma di circa il 2% a gara. (†)

### 2. I guasti agiscono sui comandi, non sulla fisica

`src/game/faults.ts` modifica gas, freno e sterzo prima che arrivino alla simulazione. Un'auto curata riceve esattamente i comandi del giocatore, quindi la guida approvata non cambia. Il replay registra i comandi già modificati e resta fedele senza conoscere i guasti.

### 3. Un guasto rovina la gara, non la partita

L'officina ripara tutto senza consumare tempo. Il rappezzo gratuito, che costa la giornata, vale ora per ogni guasto che il giocatore non può pagare. Con il motore rotto o una gomma a terra non si parte; con gli altri guasti sì.

### 4. Il Turbina

Il meccanico ha un nome e commenta lo stato dell'auto. La battuta dipende solo dalla situazione, e quando serve contiene l'informazione utile. I testi sono in `src/game/mechanic.ts`.

### 5. Banco prova

Aprendo il gioco con `?dyno` compare un menu che imposta usura, auto, pezzi, crediti, giorno e capitolo, e avvia subito una gara. Usa un salvataggio separato e mostra sempre la scritta "warranty void". Per rimuoverlo si cancellano `src/dyno.ts`, i richiami a `DYNO` in `src/main.ts`, `extra` in `src/ui/menu.ts` e `useStore` in `src/game/storage.ts`.

(†) Valori di partenza, facili da cambiare.

## Alternative scartate

| Alternativa | Motivo |
|---|---|
| Guasti casuali | Puniscono senza colpa e rendono le prove irripetibili |
| Modificare la fisica a gara in corso | Tocca la guida approvata e complica il replay |
| Salvataggio di prova da importare | Sovrascrive la partita vera e copre un solo caso |

## Conseguenze

- I salvataggi esistenti restano validi: turbina e frizione partono come nuove.
- Consumi, avvisi e vibrazione del controller sono confermati dal decisore dopo una prova.
- Nella campagna simulata un pilota veloce finiva in 9-11 giorni, come prima dei guasti. La manutenzione costa tra 5000 e 13600 crediti sull'intera storia.
