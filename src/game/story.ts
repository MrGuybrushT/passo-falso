import type { BotProfile } from '../sim/bot';
import type { Rule } from '../sim/race';
import type { CourseId } from './courses';
import { factoryLook, type Look } from './look';
import type { ClassId } from './rating';
import { uniform, type Tuning } from './tuning';

export interface Rival extends BotProfile {
  id: string;
  name: string;
  boss: boolean;
  car: string;
  tuning: Tuning;
  look: Look;
  /** Pezzi montati sull'auto che il boss cede: mai meno di quelli con cui corre. */
  gift: Tuning;
  prize: number;
  /** Come si vince: a energia, a tempo o a distacco. */
  rule: Rule;
  intro: string;
  /** Cosa dice quando perde e quando vince. */
  beaten: string;
  won: string;
}

export interface Chapter {
  id: string;
  /** Passo su cui si corre: aggiungere un passo significa aggiungere capitoli. */
  track: CourseId;
  title: string;
  text: string;
  /** Classe massima per l'auto di chi sfida, se c'è un limite. */
  limit?: ClassId;
  /** L'ultimo è il boss: si sblocca battendo gli altri e cede la sua auto. */
  rivals: Rival[];
}

function rival(
  id: string, name: string, car: string, level: number, pace: number, mistakeRate: number, seed: number, prize: number,
  look: Partial<Look>, [intro, beaten, won]: [string, string, string], boss = false, rule: Rule = 'energy',
): Rival {
  return {
    id, name, boss, car, pace, mistakeRate, seed, prize, rule, intro, beaten, won,
    tuning: uniform(level), gift: uniform(Math.max(1, level)), look: { ...factoryLook(car), ...look },
  };
}

export const CHAPTERS: readonly Chapter[] = [
  {
    id: 'sbarra', track: 'tremola', title: 'La sbarra',
    text: 'Di notte la Tremola è chiusa. La sbarra però si alza, se sai a chi chiedere. La Falena era di tuo zio, che lassù ha perso una gara e non ne ha mai parlato.',
    rivals: [
      rival('turista', 'Il Turista', 'falena', 0, 0.84, 0.2, 11, 800, { paint: 'red' }, [
        'Scusi, è di qua per il museo? No? Allora corriamo, tanto l\'auto è a noleggio.',
        'La cauzione. Oddio, la cauzione.',
        'E io che cercavo solo un parcheggio.',
      ]),
      rival('locale', 'Il Locale', 'zanzara', 1, 0.85, 0.13, 23, 1100, {}, [
        'Questa strada la faccio da quando avevo la bici. Tu hai ancora le etichette sulle gomme.',
        'Va be\', stasera avevo le catene in macchina.',
        'Torna quando sai come si chiama il cane del custode.',
      ]),
      rival('postina', 'La Postina', 'grillo', 1, 0.9, 0.1, 31, 2000, { paint: 'yellow', rims: 'spokes' }, [
        'Consegno in tutta la valle prima delle sette. Se mi batti, il Grillo è tuo e io la posta la porto a piedi.',
        'Firma qui. No, davvero: è il passaggio di proprietà.',
        'Destinatario assente. Ripasso domani.',
      ], true),
    ],
  },
  {
    id: 'turno', track: 'novena', title: 'Turno di notte',
    text: 'La voce gira tra chi lavora mentre gli altri dormono. Si trovano sulla Novena: la sbarra c\'è, il lucchetto è rotto da anni. Hanno tutti fretta, e nessuno ha intenzione di frenare per educazione.',
    rivals: [
      rival('fornaio', 'Il Fornaio', 'grillo', 1, 0.91, 0.12, 41, 1500, { paint: 'orange' }, [
        'Ho il pane in forno: ho quattro minuti, tu ne hai molti meno.',
        'Bruciato. Il pane, e pure io.',
        'Croccante fuori, lento dentro.',
      ]),
      rival('infermiera', 'L\'Infermiera', 'falena', 2, 0.915, 0.09, 43, 1900, { paint: 'blue', wing: 'duck' }, [
        'Dodici ore di turno e ho ancora i riflessi migliori dei tuoi. Allaccia la cintura, che poi tocca a me.',
        'Codice bianco. Passa, vai.',
        'Prognosi riservata, per il tuo orgoglio.',
      ]),
      rival('frontaliere', 'Il Frontaliere', 'libellula', 0, 0.91, 0.09, 47, 3200, { paint: 'red', rims: 'mesh' }, [
        'Faccio due ore di coda al giorno, da vent\'anni. Questa è l\'unica strada in cui posso usare la terza.',
        'Prendi la Libellula. Tanto in dogana il tetto aperto fa domande.',
        'Tu, invece, la coda la fai dietro di me.',
      ], true),
    ],
  },
  {
    id: 'bollate', track: 'sanbernardino-giu', title: 'Carte bollate',
    text: 'Qualcuno ha protocollato le tue vittorie. In valle c\'è chi corre con l\'avvocato sul sedile del passeggero, e vuole farlo giù dal San Bernardino: a verbale la discesa risulta più scenica.',
    rivals: [
      rival('geometra', 'Il Geometra', 'libellula', 0, 0.91, 0.09, 53, 2400, { paint: 'orange' }, [
        'Ho misurato ogni tornante. Il quattordicesimo è fuori norma, e anche il tuo assetto.',
        'I rilievi erano corretti. Era sbagliato il pilota.',
        'Tolleranza: zero virgola zero secondi.',
      ]),
      rival('assicuratrice', 'L\'Assicuratrice', 'vedova', 0, 0.91, 0.1, 59, 2900, { paint: 'purple' }, [
        'Sei coperto per il furto, l\'incendio e la grandine. Per me, no.',
        'Sinistro con colpa. Mia. Non dirlo in ufficio.',
        'Il tuo premio sale di due classi.',
      ]),
      rival('notaia', 'La Notaia', 'vedova', 1, 0.93, 0.07, 61, 5000, { rims: 'deep', wing: 'gt' }, [
        'Metto in palio la Vedova, con atto regolare. Se perdi, tengo soltanto la tua dignità, esente da imposta.',
        'Letto, confermato e sottoscritto. Le chiavi sono nel fascicolo.',
        'Agli atti risulta che non c\'eri.',
      ], true),
    ],
  },
  {
    id: 'neve', track: 'spluga', title: 'Neve in arrivo',
    text: 'Tra poco lo Spluga chiude per l\'inverno, e chi conta davvero viene a prendersi le ultime notti. Il Cantoniere, dicono, sta guardando.',
    rivals: [
      rival('maestro', 'Il Maestro di sci', 'vedova', 2, 0.925, 0.08, 67, 3800, { paint: 'red' }, [
        'Ginocchia morbide, sguardo lontano. E se cadi, cadi con stile.',
        'Mi hai fatto lo spazzaneve. A me.',
        'Pista nera, livello azzurro.',
      ]),
      rival('doganiere', 'Il Doganiere', 'tarantola', 0, 0.87, 0.09, 71, 4400, { paint: 'green' }, [
        'Qualcosa da dichiarare? A parte la sconfitta, intendo.',
        'Vada, vada. Non ho visto niente, e in effetti andavi troppo forte.',
        'Merce respinta alla frontiera.',
      ]),
      rival('spalaneve', 'Lo Spalaneve', 'tarantola', 0, 0.885, 0.06, 73, 7500, { rims: 'spokes', paint: 'orange' }, [
        'D\'inverno questa strada la apro io. La Tarantola va anche dove l\'asfalto è un\'opinione: battimi, e ci vai tu.',
        'È tua. Trattala male, è abituata.',
        'Ti ho messo a bordo strada, come gli altri mucchi.',
      ], true),
    ],
  },
  {
    id: 'chiave', track: 'tremola', title: 'La chiave',
    text: 'Di nuovo la Tremola. La sbarra ha una sola chiave. La tiene il Cantoniere, l\'uomo che batté tuo zio. Prima però bisogna passare da chi gli prepara le auto.',
    rivals: [
      rival('casellante', 'La Casellante', 'gufo', 2, 0.93, 0.08, 79, 5500, { paint: 'purple' }, [
        'Trent\'anni a guardare gli altri passare. Stanotte passo io.',
        'Sbarra su. Buon viaggio, e niente resto.',
        'Transito negato.',
      ]),
      rival('carrozziera', 'La Carrozziera', 'tarantola', 2, 0.9, 0.07, 83, 6500, { paint: 'black', rims: 'deep' }, [
        'Ogni ammaccatura di questa valle l\'ho raddrizzata io. La tua la vedo già: parafango sinistro.',
        'Neanche un graffio. Così mi rovini.',
        'Preventivo pronto, passa lunedì.',
      ]),
      rival('cantoniere', 'Il Cantoniere', 'cervo', 1, 0.97, 0.05, 37, 15000, { paint: 'black', rims: 'mesh' }, [
        'Tuo zio qui era davanti. Poi ha guardato lo specchietto. Tu guarda la strada: in palio ci sono il Cervo e la chiave.',
        'Lui sarebbe passato allo stesso modo. Tieni: la chiave, l\'auto, e chiudi bene quando scendi.',
        'È il passo che decide chi sale. Non stanotte.',
      ], true),
    ],
  },
  {
    id: 'altopasso', track: 'lucomagno', limit: 'A', title: 'L\'altra sbarra',
    text: 'La chiave apre anche la sbarra del Lucomagno, e questo il Cantoniere si era scordato di dirlo. Curvoni larghi, quattro tornanti e gente che ti aspettava. Il regolamento lo decidono loro.',
    rivals: [
      rival('pastora', 'La Pastora', 'tarantola', 2, 0.95, 0.07, 101, 5000, { paint: 'green' }, [
        'Qui si fa alla nostra maniera: chi resta indietro di ottanta metri è del lupo.',
        'Hai staccato me e pure il cane. Il cane non l\'aveva mai staccato nessuno.',
        'Beeh.',
      ], false, 'lead'),
      rival('affinatore', 'L\'Affinatore', 'gufo', 1, 0.96, 0.07, 103, 5500, { paint: 'yellow', rims: 'mesh' }, [
        'Diciotto mesi in grotta a guardare forme rotonde. Ora ne guido quattro. Vince chi arriva in cima, e basta.',
        'Troppo fresco io, troppo stagionato lui. Il motore, dico.',
        'Tu hai bisogno di altri sei mesi.',
      ], false, 'sprint'),
      rival('astronoma', 'L\'Astronoma', 'gufo', 2, 0.96, 0.05, 107, 9000, { paint: 'black', rims: 'deep' }, [
        'Salgo quassù per il buio, e tu arrivi coi fari accesi. Se mi batti, il Gufo è tuo e io torno a guardare le cose lontane.',
        'Previsto. Avevo calcolato tutto tranne te, che sei un errore di misura.',
        'Ti ho visto sparire a occhio nudo.',
      ], true),
    ],
  },
  {
    id: 'domenica', track: 'lucomagno-giu', limit: 'D', title: 'Il pranzo della domenica',
    text: 'In fondo al Lucomagno c\'è un paese dove le auto grosse non le lasciano passare: rovinano la piazza. Si scende con quello che ci sta.',
    rivals: [
      rival('campanaro', 'Il Campanaro', 'grillo', 2, 0.94, 0.07, 109, 4000, { paint: 'orange', wing: 'gt' }, [
        'Alle sei devo suonare. Arrivo primo io, o il paese si sveglia tardi e dà la colpa a te.',
        'Per chi suona la campana, lo hai deciso tu.',
        'Din don. Era per te.',
      ], false, 'sprint'),
      rival('maestra', 'La Maestra', 'falena', 1, 0.96, 0.06, 113, 4500, { paint: 'blue' }, [
        'Ottanta metri di ritardo e sei bocciato. Non faccio recuperi.',
        'Dieci. Con la lode me la gioco un\'altra volta.',
        'Dal posto, senza alzare la mano.',
      ], false, 'lead'),
      rival('nonna', 'La Nonna', 'zanzara', 2, 0.97, 0.04, 127, 7500, { paint: 'red', rims: 'deep' }, [
        'Ho le lasagne in forno e la Zanzara in moto. Se arrivi sciupato ti fermi a pranzo, se vinci te la porti via.',
        'Bravo. Però sei dimagrito. Prendi le chiavi, e prendi anche la teglia.',
        'Vai piano, che ti fai male. Ah, lo stavi già facendo.',
      ], true),
    ],
  },
  {
    id: 'zio', track: 'tremola', limit: 'C', title: 'Il sedile del passeggero',
    text: 'Nel cruscotto del Cervo c\'era una foto: due auto, una sbarra e una data che non torna. Tuo zio non ha smesso di correre quella notte. Ha soltanto smesso di dirlo.',
    rivals: [
      rival('apicoltore', 'L\'Apicoltore', 'vedova', 0, 0.94, 0.06, 131, 5000, { paint: 'yellow' }, [
        'Tuo zio? Viene il giovedì, a prendere il miele. Prima però vediamo chi arriva in cima.',
        'Il giovedì. Verso mezzanotte. Non dirgli che te l\'ho detto.',
        'Non ho visto nessuno. Te compreso.',
      ], false, 'sprint'),
      rival('becchina', 'La Becchina', 'libellula', 1, 0.92, 0.05, 137, 5500, { paint: 'black', rims: 'mesh' }, [
        'Tuo zio non è tra i miei, se è questo che volevi sapere. Stacco i vivi di ottanta metri, i morti non si lamentano.',
        'Il lotto resta libero. Vai, è lassù che ti aspetta.',
        'Prendo le misure.',
      ], false, 'lead'),
      rival('zio', 'Lo Zio', 'falena', 3, 0.97, 0.04, 139, 12000, { rims: 'deep', wing: 'duck' }, [
        'Ti ho lasciato la Falena perché volevo vedere fin dove arrivava. Questa è la gemella. Stavolta lo specchietto non lo guardo.',
        'Ecco com\'era fatta, quella notte. Vista da dietro, finalmente la capisco. Tieni anche questa, e di\' a tua madre che sto bene.',
        'Sei bravo. Anch\'io lo ero. Poi si impara.',
      ], true),
    ],
  },
];

export const RIVALS: readonly Rival[] = CHAPTERS.flatMap((c) => c.rivals);

export function rivalById(id: string): Rival {
  const r = RIVALS.find((x) => x.id === id);
  if (!r) throw new Error(`Rivale sconosciuto: ${id}`);
  return r;
}

/** Il kit unico porta il nome del boss che lo monta. */
export const kitOf = (r: Rival): string | null => (r.boss ? r.id : null);

export const chapterOf = (id: string): Chapter => CHAPTERS.find((c) => c.rivals.some((r) => r.id === id))!;

/** Un capitolo si apre quando è caduto il boss del precedente. */
export function chapterUnlocked(chapter: Chapter, beaten: readonly string[]): boolean {
  const i = CHAPTERS.indexOf(chapter);
  return i === 0 || CHAPTERS[i - 1]!.rivals.every((r) => beaten.includes(r.id));
}

export function rivalUnlocked(r: Rival, beaten: readonly string[]): boolean {
  const chapter = chapterOf(r.id);
  if (!chapterUnlocked(chapter, beaten)) return false;
  return !r.boss || chapter.rivals.every((x) => x.boss || beaten.includes(x.id));
}

export const storyComplete = (beaten: readonly string[]): boolean => RIVALS.every((r) => beaten.includes(r.id));

/** Il prossimo da sfidare, o null a storia conclusa. */
export const nextRival = (beaten: readonly string[]): Rival | null =>
  RIVALS.find((r) => !beaten.includes(r.id) && rivalUnlocked(r, beaten)) ?? null;
