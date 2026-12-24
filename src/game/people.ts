/** Cosa dice chi si incontra al parcheggio: prima della gara, quando perde e quando vince. */
export type Lines = readonly [intro: string, beaten: string, won: string];

/** Avversari di giorno, per nome: gli stessi di `day.ts`. */
export const LINES: Readonly<Record<string, Lines>> = {
  'Il Fungaiolo': ['Ho il cestino sul sedile. Se arrivi prima tu, ti dico dove i funghi non ci sono.', 'Sotto il larice grande. Lì, niente.', 'Porcini miei, strada mia.'],
  'La Suocera': ['L\'auto è di mio genero. Lui pensa che io sia dalla parrucchiera.', 'Non una parola con mia figlia.', 'Mangi troppo poco, si vede in uscita di curva.'],
  'Il Ciclista pentito': ['In salita con le mie gambe non ci vado più. Ho scoperto il pedale di destra.', 'Con la bici almeno avevo la scusa del cuore.', 'E non ho nemmeno i crampi.'],
  'Il Casaro': ['Ho una forma da otto chili sul sedile, e ha la cintura. Tu?', 'Ha vinto il più stagionato.', 'Fresco, si vede.'],
  'La Guida alpina': ['Legati corto e non guardare giù.', 'Passo sicuro. Quasi.', 'Ti aspetto in rifugio.'],
  'Il Campeggiatore': ['Dormo qui da tre giorni. Il campeggio era in discesa, me ne sono accorto tardi.', 'Più veloce della mia tenda.', 'Io stanotte sono sceso più in fretta. Dormendo.'],
  'La Geologa': ['Questa roccia ha trecento milioni di anni e nessuna fretta. Io sì.', 'Deriva notevole. Dei continenti parliamo dopo.', 'Sedimentario.'],
  'Il Papà col portabici': ['Tre bici sul tetto e due figli dietro. Non far caso alle urla, sono le mie.', 'Ragazzi, papà ha fatto apposta.', 'Siamo arrivati? Sì. Prima di lui? Sì.'],
  'La Violoncellista': ['Il violoncello sta davanti con la cintura. Dietro non ci sta, e poi si offende.', 'Ho perso una nota al settimo tornante.', 'Andante con moto. Tu, solo andante.'],
  'Il Supplente': ['Sono qui fino a giugno, poi si vede. Come il mio sorpasso.', 'Lo sapevo, dovevo farmi trovare preparato.', 'Interrogato: impreparato.'],
  'Il Dentista': ['Sentirai solo un piccolo fastidio, dal terzo tornante in poi.', 'Questa la sento io, e senza anestesia.', 'Sciacqua pure.'],
  'La Fotografa': ['Mi serve una foto mossa. Tu fai lo sfondo.', 'Sovraesposta. Io, dico.', 'Vieni bene, da dietro.'],
  'Il Pastore': ['Duecento pecore e una Tarantola. Obbediscono tutte al fischio.', 'Il cane ti ha guardato con rispetto. A me, no.', 'Rientra nel gregge, su.'],
  'Il Cardiologo': ['A quest\'ora vieto le emozioni forti ai pazienti. Io, invece, sono in ferie.', 'Centosessanta battiti. Mi ricovero da solo.', 'Il cuore è sano. Il piede, pigro.'],
  'La Meteorologa': ['Previsioni: io davanti, tu nella mia nebbia.', 'Ho sbagliato previsione. Tanto nessuno se ne accorge.', 'Peggioramento da ovest. Eri tu.'],
  'Il Collezionista': ['Ne ho quattordici, tutte sotto un telo. Questa la tiro fuori per umiliare la gente.', 'La rimetto sotto il telo. E mi ci metto anch\'io.', 'Pezzo comune, il tuo. Non offenderti.'],
  'Il Banchiere': ['Il garage può aspettare. Vediamo se corri come paghi.', 'Registro la perdita. Con interesse, stavolta.', 'Come sospettavo: a rate anche in salita.'],
  'La Collaudatrice': ['La provo io prima di chi la compra. Di solito poi non la compra più.', 'Segnalo un difetto: il pilota. Il mio.', 'Collaudo superato. Il tuo no.'],
};

/** Chi propone una prova da soli: la prima frase la propone, le altre commentano, con medaglia e senza. */
export interface Judge {
  name: string;
  car: string;
  paint: string;
  lines: Lines;
}

export const TIMEKEEPERS: readonly Judge[] = [
  { name: 'L\'Arbitro in pensione', car: 'zanzara', paint: 'silver', lines: ['Il cronometro me lo sono tenuto. Il fischietto me l\'hanno sequestrato. Vai quando vuoi.', 'Regolare. Mi costa ammetterlo.', 'Fuorigioco. Non so come, ma lo era.'] },
  { name: 'Il Capostazione', car: 'falena', paint: 'black', lines: ['Il treno di qui non passa, ma io gli orari li tengo lo stesso. Binario unico, in partenza.', 'In anticipo. Non so cosa scrivere sul modulo.', 'Ritardo per lavori sulla linea. La linea eri tu.'] },
  { name: 'La Prof di ginnastica', car: 'grillo', paint: 'purple', lines: ['Mi hanno detto che hai la giustificazione. Qui non vale. Corri.', 'Bravo. Adesso altri dieci. Scherzo. Forse.', 'E non mi dire che ti fa male il ginocchio.'] },
];

export const JURORS: readonly Judge[] = [
  { name: 'La Parrucchiera', car: 'libellula', paint: 'orange', lines: ['Sette tornanti, di traverso. Io guardo e giudico: è il mio mestiere.', 'Bella piega. La seconda, soprattutto.', 'Doppie punte. Dappertutto.'] },
  { name: 'La Pattinatrice', car: 'falena', paint: 'blue', lines: ['Io lo facevo sul ghiaccio, con la musica e le paillettes. Tu almeno hai i fari.', 'Sei virgola zero di interpretazione. Commossa.', 'Caduta di stile. Anche senza cadere.'] },
  { name: 'Il Pasticciere', car: 'zanzara', paint: 'yellow', lines: ['La panna si monta di polso, i tornanti pure. Fammi vedere la mano.', 'Soffice, ariosa, ben montata.', 'Impazzita. La maionese, dico. No, dico te.'] },
];

export const PASSERS: readonly { name: string; paint: string; lines: Lines }[] = [
  { name: 'Il Pizzaiolo', paint: 'orange', lines: ['Ultima consegna della notte. Se perdo, la margherita è tua. Fredda.', 'Mancia compresa. Buon appetito.', 'Trenta minuti o è gratis. Ne ho messi due.'] },
  { name: 'La Barista', paint: 'purple', lines: ['Ho chiuso adesso. Sei caffè, zero sonno e una sola direzione.', 'Era decaffeinato. Lo sapevo.', 'Il conto è alla cassa.'] },
  { name: 'Il Metronotte', paint: 'black', lines: ['Giro di controllo. Controllo chi arriva secondo.', 'Tutto regolare, purtroppo.', 'Le lascio il bigliettino sul parabrezza.'] },
  { name: 'La Tassista', paint: 'yellow', lines: ['Tassametro acceso. Paga chi resta dietro.', 'Corsa a mio carico. La prima in trent\'anni.', 'Fa la corsa, più il supplemento notturno.'] },
  { name: 'Il DJ', paint: 'blue', lines: ['Ho i bassi nel baule e il matrimonio era noioso. Alza il volume.', 'Dissolvenza in uscita. La mia.', 'Questa la dedico a chi è rimasto indietro.'] },
  { name: 'La Portinaia', paint: 'green', lines: ['Io so sempre chi rientra a quest\'ora. Stanotte lo so anche di te.', 'Non dirò niente a nessuno. Cioè, a pochi.', 'Ti ho visto rientrare. Dopo di me.'] },
  { name: 'Il Fuochista', paint: 'red', lines: ['La sagra è saltata per pioggia e mi sono avanzati due razzi. Uno lo guido.', 'Miccia corta, la mia.', 'E questo era solo il botto finale.'] },
  { name: 'L\'Insonne', paint: 'silver', lines: ['Il dottore dice camomilla. Io dico tornanti.', 'Adesso sì che mi viene sonno.', 'Visto? Rilassante. Per me.'] },
  { name: 'La Fisarmonicista', paint: 'red', lines: ['Tre balere in una sera e ho ancora fiato. Si stringe e si allarga, come la strada.', 'Stecca. Capita anche alle migliori.', 'Altro giro, altro valzer.'] },
  { name: 'Il Notturno', paint: 'black', lines: ['Lavoro alla diga, di notte, da solo. Oggi ho parlato: sei tu la mia conversazione del mese.', 'Bella chiacchierata.', 'Ci risentiamo fra un mese.'] },
];
