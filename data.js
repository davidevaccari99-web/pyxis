/* Pyxis — dati di base (ricette, esercizi, schede, skill). Nessun dato personale qui. */
'use strict';

const IMG_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';

/* Reparti del supermercato, nell'ordine di un percorso tipico */
const AISLES = ['Frutta e verdura', 'Pane e forno', 'Carne e pesce', 'Latticini e uova', 'Pasta, riso e cereali',
  'Legumi e conserve', 'Frutta secca e semi', 'Condimenti e spezie', 'Surgelati', 'Bevande', 'Casa e igiene', 'Altro'];

const AISLE_WORDS = [
  ['Frutta e verdura', 'mela mele pera pere banana banane arancia arance mandarini limone limoni uva fichi fragole ciliegie albicocche pesche prugne kiwi melone anguria frutti di bosco mirtilli cachi melograno pomodor zucchin melanzan peperon insalata lattuga rucola spinaci bietola cavolo cavolfior broccol cime di rapa carciof asparag finocchi carot patat cipoll aglio zucca funghi piselli fagiolini sedano porri radicchio basilico prezzemolo rosmarino salvia menta erbe verza'],
  ['Pane e forno', 'pane piadina pan grattato gallette fette biscottate crackers grissini'],
  ['Carne e pesce', 'pollo tacchino manzo maiale salsiccia macinato bresaola prosciutto speck pancetta salmone orata branzino merluzzo gamberi tonno fresco pesce carne vitello'],
  ['Latticini e uova', 'latte yogurt ricotta mozzarella parmigiano grana feta burro uova albumi formaggio stracchino scamorza panna'],
  ['Pasta, riso e cereali', 'pasta spaghetti penne orecchiette riso risotto farro orzo avena fiocchi cous cous quinoa farina granola polenta'],
  ['Legumi e conserve', 'ceci lenticchie fagioli tonno in scatola passata pelati sgombro legumi hummus'],
  ['Frutta secca e semi', 'noci mandorle nocciole anacardi pistacchi burro d\'arachidi semi uvetta datteri'],
  ['Condimenti e spezie', 'olio aceto sale pepe miele cannella cacao zucchero lievito curcuma paprika origano dado marmellata'],
  ['Surgelati', 'surgelat'],
  ['Bevande', 'acqua caffè tè succo birra vino'],
  ['Casa e igiene', 'detersivo carta sapone shampoo spugne sacchetti dentifricio'],
];

function guessAisle(name) {
  const n = ' ' + String(name).toLowerCase() + ' ';
  for (const [aisle, words] of AISLE_WORDS) {
    for (const w of words.split(' ')) if (w.length > 2 && n.includes(w)) return aisle;
  }
  return 'Altro';
}

/* Frutta e verdura di stagione in Italia, mese per mese (1 = gennaio) */
const SEASON = {
  1: 'arance, mandarini, kiwi, mele, pere, limoni · broccoli, cavolfiore, cavolo nero, cime di rapa, carciofi, finocchi, radicchio, porri, spinaci, zucca',
  2: 'arance, kiwi, mele, pere, limoni · broccoli, cavolfiore, carciofi, cime di rapa, finocchi, radicchio, spinaci, verza',
  3: 'arance, kiwi, mele, pere, limoni · asparagi, carciofi, finocchi, spinaci, bietola, piselli, rucola',
  4: 'mele, kiwi, limoni, fragole · asparagi, carciofi, piselli, fave, spinaci, rucola, lattuga',
  5: 'fragole, ciliegie, nespole · asparagi, piselli, fave, zucchine, fagiolini, lattuga, carote',
  6: 'albicocche, ciliegie, pesche, fragole, melone · zucchine, pomodori, melanzane, peperoni, fagiolini, cetrioli',
  7: 'pesche, albicocche, anguria, melone, prugne, fichi · pomodori, melanzane, peperoni, zucchine, fagiolini',
  8: 'pesche, fichi, uva, anguria, melone, prugne · pomodori, melanzane, peperoni, zucchine, cetrioli',
  9: 'uva, fichi, mele, pere, prugne · zucca, pomodori, peperoni, melanzane, funghi, broccoli',
  10: 'uva, mele, pere, cachi, melograno, castagne · zucca, funghi, broccoli, cavolfiore, spinaci, radicchio',
  11: 'cachi, mele, pere, kiwi, melograno, mandarini, castagne · zucca, cavolo nero, broccoli, cime di rapa, carciofi, finocchi',
  12: 'arance, mandarini, kiwi, mele, pere, cachi · cavolfiore, cavolo nero, cime di rapa, carciofi, finocchi, radicchio, zucca',
};

const SLOTS = [
  { id: 'colazione', label: 'Colazione', icon: '☕' },
  { id: 'spuntino1', label: 'Spuntino', icon: '🍎' },
  { id: 'pranzo', label: 'Pranzo', icon: '🍝' },
  { id: 'spuntino2', label: 'Merenda', icon: '🥜' },
  { id: 'cena', label: 'Cena', icon: '🍲' },
  { id: 'spuntino3', label: 'Prima di dormire', icon: '🌙' },
];
const slotKind = (slotId) => (slotId.startsWith('spuntino') ? 'spuntino' : slotId);

/* Ricette mediterranee orientate alla massa. m = mesi di stagione (vuoto = tutto l'anno).
   kcal e proteine sono indicative per una porzione abbondante. */
const RECIPES = [
  // colazioni
  { id: 'r-porridge', name: 'Porridge con banana e burro d\'arachidi', kind: ['colazione'], m: [], kcal: 750, prot: 30, min: 10,
    ing: [['fiocchi d\'avena', '100 g'], ['latte', '300 ml'], ['banana', '1'], ['burro d\'arachidi', '30 g'], ['cannella', 'q.b.']],
    steps: 'Cuoci l\'avena nel latte 5 minuti mescolando. Aggiungi banana a rondelle, burro d\'arachidi e cannella.' },
  { id: 'r-uova-toast', name: 'Toast integrale, uova strapazzate e spinaci', kind: ['colazione', 'spuntino'], m: [10, 11, 12, 1, 2, 3, 4], kcal: 650, prot: 35, min: 10,
    ing: [['pane integrale', '120 g'], ['uova', '3'], ['spinaci', '1 manciata'], ['parmigiano', '15 g'], ['olio extravergine', '1 cucchiaio']],
    steps: 'Salta gli spinaci con un filo d\'olio, aggiungi le uova sbattute col parmigiano e strapazza a fuoco basso. Servi sul pane tostato.' },
  { id: 'r-uova-pomodori', name: 'Uova all\'occhio di bue con pomodorini e pane', kind: ['colazione', 'cena'], m: [6, 7, 8, 9], kcal: 620, prot: 30, min: 10,
    ing: [['uova', '3'], ['pomodorini', '150 g'], ['pane integrale', '100 g'], ['basilico', 'q.b.'], ['olio extravergine', '1 cucchiaio']],
    steps: 'Appassisci i pomodorini in padella con olio e basilico, rompi sopra le uova e cuoci coperto 4 minuti.' },
  { id: 'r-yogurt-bosco', name: 'Yogurt greco, granola e frutti di bosco', kind: ['colazione', 'spuntino'], m: [6, 7, 8, 9], kcal: 550, prot: 30, min: 3,
    ing: [['yogurt greco', '250 g'], ['granola', '60 g'], ['frutti di bosco', '100 g'], ['miele', '1 cucchiaino']],
    steps: 'Componi a strati yogurt, frutti di bosco e granola. Finisci con il miele.' },
  { id: 'r-yogurt-mele', name: 'Yogurt greco con mele cotte, noci e cannella', kind: ['colazione', 'spuntino'], m: [9, 10, 11, 12, 1, 2, 3], kcal: 560, prot: 28, min: 8,
    ing: [['yogurt greco', '250 g'], ['mela', '1'], ['noci', '30 g'], ['cannella', 'q.b.'], ['miele', '1 cucchiaino']],
    steps: 'Cuoci la mela a cubetti in padella con un goccio d\'acqua e cannella per 5 minuti. Servi sullo yogurt con noci e miele.' },
  { id: 'r-pancake', name: 'Pancake di avena e albumi con miele', kind: ['colazione'], m: [], kcal: 600, prot: 38, min: 15,
    ing: [['fiocchi d\'avena', '80 g'], ['albumi', '150 g'], ['uova', '1'], ['banana', '1'], ['miele', '1 cucchiaio']],
    steps: 'Frulla avena, albumi, uovo e mezza banana. Cuoci piccoli pancake in padella antiaderente, servi con l\'altra mezza banana e miele.' },
  { id: 'r-ricotta-miele', name: 'Pane, ricotta, miele e noci', kind: ['colazione', 'spuntino'], m: [], kcal: 580, prot: 25, min: 3,
    ing: [['pane integrale', '100 g'], ['ricotta', '150 g'], ['miele', '1 cucchiaio'], ['noci', '20 g']],
    steps: 'Spalma la ricotta sul pane, aggiungi miele e noci tritate.' },
  // spuntini
  { id: 'r-frutta-secca', name: 'Frutta di stagione e frutta secca', kind: ['spuntino'], m: [], kcal: 350, prot: 8, min: 1,
    ing: [['frutta di stagione', '1-2 frutti'], ['mandorle', '30 g']],
    steps: 'Scegli la frutta di stagione (vedi elenco in Dispensa) e una manciata di mandorle o noci.' },
  { id: 'r-panino-bresaola', name: 'Panino integrale bresaola, rucola e grana', kind: ['spuntino'], m: [], kcal: 450, prot: 32, min: 3,
    ing: [['pane integrale', '100 g'], ['bresaola', '70 g'], ['rucola', '1 manciata'], ['grana', '15 g']],
    steps: 'Farcisci il pane con bresaola, rucola e scaglie di grana, un filo d\'olio.' },
  { id: 'r-smoothie', name: 'Frullato latte, banana, avena e cacao', kind: ['spuntino'], m: [], kcal: 520, prot: 22, min: 3,
    ing: [['latte', '300 ml'], ['banana', '1'], ['fiocchi d\'avena', '40 g'], ['cacao amaro', '1 cucchiaio'], ['burro d\'arachidi', '15 g']],
    steps: 'Frulla tutto. Ottimo dopo l\'allenamento o come merenda veloce.' },
  { id: 'r-hummus', name: 'Hummus di ceci con verdure crude e pane', kind: ['spuntino'], m: [], kcal: 420, prot: 15, min: 10,
    ing: [['ceci', '240 g (1 barattolo)'], ['tahina o olio', '1 cucchiaio'], ['limone', '1/2'], ['carote', '2'], ['finocchi', '1'], ['pane integrale', '60 g']],
    steps: 'Frulla i ceci scolati con limone, olio, sale e un goccio d\'acqua. Servi con bastoncini di carote, finocchi e pane.' },
  { id: 'r-uova-sode', name: 'Uova sode e pane con olio', kind: ['spuntino'], m: [], kcal: 400, prot: 22, min: 10,
    ing: [['uova', '3'], ['pane integrale', '60 g'], ['olio extravergine', '1 cucchiaino']],
    steps: 'Cuoci le uova 9 minuti, raffredda, servi con pane, sale e un filo d\'olio. Si possono preparare per più giorni.' },
  { id: 'r-latte-notte', name: 'Latte o yogurt con cacao e frutta secca', kind: ['spuntino'], m: [], kcal: 330, prot: 18, min: 2,
    ing: [['yogurt greco', '170 g'], ['cacao amaro', '1 cucchiaino'], ['nocciole', '20 g']],
    steps: 'Spuntino serale con proteine a lento rilascio: yogurt greco o ricotta, un po\' di cacao e nocciole.' },
  // primi
  { id: 'r-pasta-ceci', name: 'Pasta e ceci al rosmarino', kind: ['pranzo', 'cena'], m: [10, 11, 12, 1, 2, 3, 4], kcal: 800, prot: 32, min: 30,
    ing: [['pasta corta', '120 g'], ['ceci', '240 g'], ['aglio', '1 spicchio'], ['rosmarino', '1 rametto'], ['passata di pomodoro', '2 cucchiai'], ['parmigiano', '20 g'], ['olio extravergine', '1 cucchiaio']],
    steps: 'Soffriggi aglio e rosmarino, aggiungi ceci e passata, copri d\'acqua e cuoci 10 minuti. Frulla metà dei ceci, cuoci la pasta nel brodo. Parmigiano e olio a crudo.' },
  { id: 'r-pasta-lenticchie', name: 'Pasta e lenticchie', kind: ['pranzo', 'cena'], m: [], kcal: 780, prot: 34, min: 35,
    ing: [['pasta corta', '120 g'], ['lenticchie', '100 g secche'], ['carote', '1'], ['sedano', '1 costa'], ['cipolla', '1/2'], ['parmigiano', '20 g']],
    steps: 'Soffritto di carota, sedano e cipolla, aggiungi le lenticchie e copri d\'acqua. Cuoci 20 minuti, poi la pasta direttamente dentro.' },
  { id: 'r-pasta-pomodoro', name: 'Pasta al pomodoro fresco, basilico e ricotta', kind: ['pranzo'], m: [6, 7, 8, 9], kcal: 760, prot: 30, min: 20,
    ing: [['pasta', '130 g'], ['pomodori', '300 g'], ['basilico', 'q.b.'], ['ricotta', '100 g'], ['aglio', '1 spicchio'], ['olio extravergine', '1 cucchiaio']],
    steps: 'Fai saltare i pomodori a pezzi con aglio e olio per 10 minuti. Manteca la pasta con il sugo, ricotta e basilico.' },
  { id: 'r-risotto-zucca', name: 'Risotto zucca e salsiccia', kind: ['pranzo', 'cena'], m: [9, 10, 11, 12, 1], kcal: 850, prot: 35, min: 35,
    ing: [['riso Carnaroli', '110 g'], ['zucca', '250 g'], ['salsiccia', '120 g'], ['cipolla', '1/2'], ['parmigiano', '25 g'], ['brodo vegetale', '700 ml']],
    steps: 'Rosola la salsiccia sbriciolata, togli. Nello stesso fondo cipolla e zucca a cubetti, tosta il riso e porta a cottura con il brodo. Rimetti la salsiccia, manteca con parmigiano.' },
  { id: 'r-orecchiette', name: 'Orecchiette con cime di rapa e salsiccia', kind: ['pranzo'], m: [11, 12, 1, 2, 3], kcal: 820, prot: 35, min: 25,
    ing: [['orecchiette', '130 g'], ['cime di rapa', '300 g'], ['salsiccia', '100 g'], ['aglio', '1 spicchio'], ['peperoncino', 'q.b.']],
    steps: 'Cuoci le cime nell\'acqua della pasta, poi butta le orecchiette. Intanto rosola salsiccia, aglio e peperoncino; unisci tutto e salta.' },
  { id: 'r-pasta-zucchine', name: 'Pasta con zucchine e gamberi', kind: ['pranzo', 'cena'], m: [5, 6, 7, 8, 9], kcal: 720, prot: 38, min: 20,
    ing: [['pasta', '120 g'], ['zucchine', '2'], ['gamberi', '150 g'], ['aglio', '1 spicchio'], ['limone', '1/2'], ['menta o basilico', 'q.b.']],
    steps: 'Zucchine a julienne in padella con aglio, aggiungi i gamberi per 2 minuti. Salta la pasta con scorza di limone ed erbe.' },
  { id: 'r-ragu', name: 'Pasta al ragù (la domenica, per più giorni)', kind: ['pranzo'], m: [], kcal: 850, prot: 40, min: 150,
    ing: [['pasta', '120 g'], ['macinato di manzo', '150 g'], ['passata di pomodoro', '200 g'], ['carote', '1'], ['sedano', '1 costa'], ['cipolla', '1/2'], ['parmigiano', '20 g']],
    steps: 'Soffritto, rosola bene la carne, aggiungi passata e cuoci piano almeno 2 ore. Fanne una dose doppia e congela le porzioni.' },
  { id: 'r-minestrone', name: 'Minestrone di stagione con pasta e parmigiano', kind: ['pranzo', 'cena'], m: [], kcal: 650, prot: 25, min: 40,
    ing: [['verdure di stagione', '500 g'], ['fagioli', '240 g'], ['pasta corta', '80 g'], ['parmigiano', '30 g'], ['olio extravergine', '1 cucchiaio']],
    steps: 'Verdure a cubetti in pentola con acqua e sale, 25 minuti. Aggiungi fagioli e pasta. Servi con parmigiano e olio crudo.' },
  { id: 'r-vellutata', name: 'Vellutata di zucca con ceci croccanti e pane', kind: ['cena'], m: [10, 11, 12, 1], kcal: 620, prot: 22, min: 35,
    ing: [['zucca', '400 g'], ['patate', '1'], ['cipolla', '1/2'], ['ceci', '240 g'], ['pane integrale', '80 g'], ['paprika', 'q.b.']],
    steps: 'Cuoci zucca, patata e cipolla nel brodo e frulla. Tosta i ceci in forno con olio e paprika a 200° per 20 minuti.' },
  { id: 'r-cavolo-fagioli', name: 'Zuppa di fagioli e cavolo nero con pane tostato', kind: ['cena', 'pranzo'], m: [10, 11, 12, 1, 2, 3], kcal: 640, prot: 28, min: 40,
    ing: [['cavolo nero', '300 g'], ['fagioli', '400 g'], ['cipolla', '1/2'], ['pane integrale', '100 g'], ['aglio', '1 spicchio']],
    steps: 'Soffriggi cipolla, aggiungi cavolo nero a striscioline e fagioli, copri d\'acqua e cuoci 30 minuti. Servi su pane strofinato con aglio.' },
  { id: 'r-carciofi', name: 'Pasta con carciofi e pancetta', kind: ['pranzo'], m: [1, 2, 3, 4], kcal: 800, prot: 30, min: 30,
    ing: [['pasta', '120 g'], ['carciofi', '3'], ['pancetta', '60 g'], ['limone', '1'], ['pecorino', '20 g']],
    steps: 'Pulisci i carciofi e tagliali a spicchi (in acqua e limone). Rosola la pancetta, aggiungi i carciofi e cuoci 15 minuti. Salta la pasta con pecorino.' },
  { id: 'r-insalata-riso', name: 'Insalata di riso con tonno, uova e verdure', kind: ['pranzo'], m: [6, 7, 8, 9], kcal: 780, prot: 40, min: 25,
    ing: [['riso', '120 g'], ['tonno in scatola', '160 g'], ['uova', '2'], ['pomodorini', '150 g'], ['peperoni', '1/2'], ['olio extravergine', '1 cucchiaio']],
    steps: 'Lessa riso e uova, raffredda. Unisci tonno, verdure a cubetti e uova a spicchi. Si porta bene in ufficio.' },
  { id: 'r-farro', name: 'Insalata di farro, ceci, pomodori e feta', kind: ['pranzo'], m: [6, 7, 8, 9], kcal: 720, prot: 30, min: 30,
    ing: [['farro', '100 g'], ['ceci', '120 g'], ['pomodori', '200 g'], ['cetrioli', '1'], ['feta', '80 g'], ['origano', 'q.b.']],
    steps: 'Lessa il farro, raffredda. Condisci con ceci, verdure, feta a cubetti, origano e olio.' },
  { id: 'r-pizza', name: 'Pizza fatta in casa', kind: ['cena'], m: [], kcal: 1000, prot: 40, min: 30,
    ing: [['farina', '200 g'], ['lievito', '3 g'], ['passata di pomodoro', '100 g'], ['mozzarella', '125 g'], ['olio extravergine', '1 cucchiaio']],
    steps: 'Impasta farina, 130 ml d\'acqua, lievito e sale; lievita 8-24 ore in frigo. Stendi, condisci e cuoci al massimo del forno.' },
  // secondi
  { id: 'r-pollo-patate', name: 'Pollo al forno con patate e rosmarino', kind: ['pranzo', 'cena'], m: [], kcal: 800, prot: 55, min: 50,
    ing: [['cosce di pollo', '300 g'], ['patate', '300 g'], ['rosmarino', '1 rametto'], ['aglio', '2 spicchi'], ['olio extravergine', '1 cucchiaio']],
    steps: 'Patate a spicchi e pollo in teglia con olio, aglio, rosmarino e sale. Forno a 200° per 45 minuti, girando a metà.' },
  { id: 'r-salmone', name: 'Salmone al forno con broccoli e riso', kind: ['cena', 'pranzo'], m: [10, 11, 12, 1, 2, 3, 4], kcal: 780, prot: 45, min: 25,
    ing: [['salmone', '180 g'], ['broccoli', '300 g'], ['riso basmati', '90 g'], ['limone', '1/2']],
    steps: 'Salmone e cimette di broccoli in teglia con olio e limone, forno a 200° per 15 minuti. Servi col riso.' },
  { id: 'r-polpette', name: 'Polpette al sugo con pane', kind: ['pranzo', 'cena'], m: [], kcal: 820, prot: 45, min: 40,
    ing: [['macinato di manzo', '200 g'], ['uova', '1'], ['pan grattato', '30 g'], ['parmigiano', '20 g'], ['passata di pomodoro', '300 g'], ['pane', '80 g']],
    steps: 'Impasta carne, uovo, pan grattato e parmigiano, forma le polpette. Cuocile 20 minuti nella passata. Fai la scarpetta.' },
  { id: 'r-frittata', name: 'Frittata di verdure di stagione con pane', kind: ['cena', 'pranzo'], m: [], kcal: 620, prot: 35, min: 20,
    ing: [['uova', '4'], ['verdure di stagione', '250 g'], ['parmigiano', '20 g'], ['pane integrale', '80 g']],
    steps: 'Cuoci le verdure in padella (zucchine d\'estate, carciofi o spinaci d\'inverno), versa le uova sbattute col parmigiano e cuoci coperto.' },
  { id: 'r-orata', name: 'Orata al cartoccio con patate', kind: ['cena'], m: [], kcal: 650, prot: 45, min: 40,
    ing: [['orata', '1 (350 g)'], ['patate', '250 g'], ['pomodorini', '100 g'], ['limone', '1/2'], ['prezzemolo', 'q.b.']],
    steps: 'Orata nel cartoccio con pomodorini, limone e prezzemolo, forno a 190° per 25 minuti. Patate al forno nella stessa teglia.' },
  { id: 'r-tacchino', name: 'Tacchino al limone, riso e zucchine', kind: ['pranzo', 'cena'], m: [5, 6, 7, 8, 9], kcal: 700, prot: 50, min: 25,
    ing: [['petto di tacchino', '200 g'], ['riso basmati', '100 g'], ['zucchine', '2'], ['limone', '1'], ['farina', '1 cucchiaio']],
    steps: 'Infarina le fettine e cuocile in padella con olio, sfuma con succo di limone. Zucchine trifolate e riso.' },
  { id: 'r-spezzatino', name: 'Spezzatino di manzo con piselli e polenta', kind: ['cena', 'pranzo'], m: [10, 11, 12, 1, 2, 3], kcal: 850, prot: 50, min: 120,
    ing: [['spezzatino di manzo', '220 g'], ['piselli', '150 g'], ['cipolla', '1'], ['passata di pomodoro', '150 g'], ['polenta', '80 g']],
    steps: 'Rosola la carne, aggiungi cipolla e passata, cuoci coperto 90 minuti. Piselli negli ultimi 15. Servi con polenta.' },
  { id: 'r-couscous', name: 'Cous cous con pollo e verdure', kind: ['pranzo'], m: [], kcal: 750, prot: 45, min: 25,
    ing: [['cous cous', '100 g'], ['petto di pollo', '180 g'], ['verdure di stagione', '250 g'], ['curcuma', 'q.b.'], ['olio extravergine', '1 cucchiaio']],
    steps: 'Idrata il cous cous con acqua bollente salata. Salta pollo a cubetti e verdure con curcuma, unisci.' },
  { id: 'r-asparagi', name: 'Asparagi, uova e patate novelle', kind: ['cena'], m: [4, 5], kcal: 620, prot: 30, min: 25,
    ing: [['asparagi', '300 g'], ['uova', '3'], ['patate novelle', '250 g'], ['parmigiano', '20 g']],
    steps: 'Lessa patate e asparagi. Servi con uova in camicia o all\'occhio di bue e scaglie di parmigiano.' },
];

/* Esercizi. img = id nell'archivio libero free-exercise-db (immagini di pubblico dominio). */
const EXERCISES = [
  { id: 'panca', name: 'Panca piana', img: 'Barbell_Bench_Press_-_Medium_Grip', mus: 'Petto, tricipiti, spalle', where: 'gym', tip: 'Scapole addotte e piedi a terra; tocca il petto basso, spingi in linea.' },
  { id: 'panca-inclinata', name: 'Panca inclinata manubri', img: 'Incline_Dumbbell_Press', mus: 'Petto alto, spalle', where: 'gym', tip: 'Panca a 30°, scendi controllato fino allo stretch.' },
  { id: 'military', name: 'Lento avanti (military press)', img: 'Standing_Military_Press', mus: 'Spalle, tricipiti', where: 'gym', tip: 'Glutei e addome contratti, bilanciere che sale vicino al viso.' },
  { id: 'alzate-laterali', name: 'Alzate laterali', img: 'Side_Lateral_Raise', mus: 'Deltoide laterale', where: 'gym', tip: 'Gomiti leggermente piegati, sali fino alle spalle senza slancio.' },
  { id: 'dip', name: 'Dip alle parallele', img: 'Dips_-_Chest_Version', mus: 'Petto, tricipiti', where: 'both', tip: 'Scendi finché la spalla è sotto il gomito; aggiungi peso con la cintura quando fai 12+.' },
  { id: 'pushdown', name: 'Pushdown ai cavi', img: 'Triceps_Pushdown_-_Rope_Attachment', mus: 'Tricipiti', where: 'gym', tip: 'Gomiti fermi ai fianchi, apri la corda in fondo.' },
  { id: 'stacco', name: 'Stacco da terra', img: 'Barbell_Deadlift', mus: 'Catena posteriore, schiena', where: 'gym', tip: 'Bilanciere sopra metà piede, schiena neutra, spingi il pavimento.' },
  { id: 'trazioni', name: 'Trazioni alla sbarra', img: 'Pullups', mus: 'Dorsali, bicipiti', where: 'both', tip: 'Parti da braccia tese, petto verso la sbarra. Zavorra quando ne fai 10+.' },
  { id: 'rematore', name: 'Rematore con bilanciere', img: 'Bent_Over_Barbell_Row', mus: 'Dorso, lombari', where: 'gym', tip: 'Busto a 45°, tira verso l\'ombelico.' },
  { id: 'lat', name: 'Lat machine', img: 'Wide-Grip_Lat_Pulldown', mus: 'Dorsali', where: 'gym', tip: 'Petto alto, porta la barra al mento/alto petto.' },
  { id: 'pulley', name: 'Pulley basso', img: 'Seated_Cable_Rows', mus: 'Dorso medio', where: 'gym', tip: 'Busto fermo, chiudi le scapole a fine movimento.' },
  { id: 'face-pull', name: 'Face pull', img: 'Face_Pull', mus: 'Deltoide posteriore, cuffia', where: 'gym', tip: 'Tira la corda verso la fronte aprendo le mani. Salute delle spalle.' },
  { id: 'curl', name: 'Curl con manubri', img: 'Dumbbell_Bicep_Curl', mus: 'Bicipiti', where: 'gym', tip: 'Gomiti fermi, scendi lento.' },
  { id: 'hammer', name: 'Curl a martello', img: 'Hammer_Curls', mus: 'Bicipiti, avambracci', where: 'gym', tip: 'Presa neutra, nessuno slancio.' },
  { id: 'squat', name: 'Squat con bilanciere', img: 'Barbell_Squat', mus: 'Quadricipiti, glutei', where: 'gym', tip: 'Ginocchia in linea con le punte, scendi almeno al parallelo.' },
  { id: 'rdl', name: 'Stacco rumeno', img: 'Romanian_Deadlift', mus: 'Femorali, glutei', where: 'gym', tip: 'Ginocchia morbide, anche indietro finché senti i femorali.' },
  { id: 'leg-press', name: 'Leg press', img: 'Leg_Press', mus: 'Quadricipiti, glutei', where: 'gym', tip: 'Schiena incollata allo schienale, non bloccare le ginocchia.' },
  { id: 'split-squat', name: 'Split squat (affondi bulgari)', img: 'Split_Squat_with_Dumbbells', mus: 'Quadricipiti, glutei', where: 'both', tip: 'Piede dietro su panca o sedia, scendi verticale.' },
  { id: 'polpacci', name: 'Calf raise', img: 'Calf_Raise_On_A_Dumbbell', mus: 'Polpacci', where: 'both', tip: 'Pausa di 1 secondo in alto e in basso.' },
  { id: 'leg-raise', name: 'Leg raise alla sbarra', img: 'Hanging_Leg_Raise', mus: 'Addome, flessori', where: 'both', tip: 'Senza dondolare; preparatorio per L-sit.' },
  { id: 'hip-thrust', name: 'Hip thrust', img: 'Barbell_Hip_Thrust', mus: 'Glutei', where: 'gym', tip: 'Mento basso, spingi coi talloni, stringi in alto.' },
  // corpo libero
  { id: 'pushup', name: 'Piegamenti', img: 'Pushups', mus: 'Petto, tricipiti', where: 'home', tip: 'Corpo in linea; per renderli più duri: piedi rialzati, pausa in basso, zaino.' },
  { id: 'pike-pushup', name: 'Pike push-up', img: 'Handstand_Push-Ups', mus: 'Spalle', where: 'home', tip: 'Anche alte, testa verso terra davanti alle mani. Prepara la verticale.' },
  { id: 'rematore-inverso', name: 'Rematore inverso (tavolo o anelli)', img: 'Inverted_Row', mus: 'Dorso, bicipiti', where: 'home', tip: 'Sotto un tavolo robusto, corpo rigido, petto al bordo.' },
  { id: 'squat-libero', name: 'Squat a corpo libero / salto', img: 'Freehand_Jump_Squat', mus: 'Gambe', where: 'home', tip: 'Per la forza meglio split squat o pistol; il salto per la potenza.' },
  { id: 'ponte', name: 'Ponte glutei a una gamba', img: 'Single_Leg_Glute_Bridge', mus: 'Glutei, femorali', where: 'home', tip: 'Spingi col tallone, bacino dritto.' },
  { id: 'plank', name: 'Plank', img: 'Plank', mus: 'Core', where: 'home', tip: 'Glutei contratti, non far cadere il bacino.' },
  { id: 'superman', name: 'Superman', img: 'Superman', mus: 'Lombari', where: 'home', tip: 'Solleva braccia e gambe, pausa 2 secondi.' },
  { id: 'burpee', name: 'Burpee', img: 'Burpees', mus: 'Total body', where: 'home', tip: 'Petto a terra e salto con battuta di mani in alto.' },
  { id: 'mountain', name: 'Mountain climber', img: 'Mountain_Climbers', mus: 'Core, cardio', where: 'home', tip: 'Spalle sopra le mani, ginocchia veloci al petto.' },
  { id: 'bici', name: 'Bici', img: 'Bicycling', mus: 'Gambe, cardio', where: 'bike', tip: 'Per la massa: uscite lunghe a ritmo tranquillo; reintegra carboidrati dopo.' },
];
const EX = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

/* Schede di partenza: tutte modificabili dall'app. s = serie, r = ripetizioni obiettivo "min-max" */
const TEMPLATES = [
  { id: 't-spinta', name: 'Palestra A · Spinta', type: 'gym', items: [
    { ex: 'panca', s: 4, r: '5-6' }, { ex: 'military', s: 3, r: '6-8' }, { ex: 'panca-inclinata', s: 3, r: '8-10' },
    { ex: 'dip', s: 3, r: '8-12' }, { ex: 'alzate-laterali', s: 3, r: '12-15' }, { ex: 'pushdown', s: 3, r: '10-12' }] },
  { id: 't-trazione', name: 'Palestra B · Trazione', type: 'gym', items: [
    { ex: 'stacco', s: 3, r: '4-5' }, { ex: 'trazioni', s: 4, r: '6-8' }, { ex: 'rematore', s: 3, r: '8-10' },
    { ex: 'lat', s: 3, r: '10-12' }, { ex: 'face-pull', s: 3, r: '15' }, { ex: 'curl', s: 3, r: '8-12' }] },
  { id: 't-gambe', name: 'Palestra C · Gambe', type: 'gym', items: [
    { ex: 'squat', s: 4, r: '5-6' }, { ex: 'rdl', s: 3, r: '8-10' }, { ex: 'leg-press', s: 3, r: '10-12' },
    { ex: 'split-squat', s: 3, r: '8-10' }, { ex: 'polpacci', s: 4, r: '12-15' }, { ex: 'leg-raise', s: 3, r: '10' }] },
  { id: 't-casa', name: 'Casa · Corpo libero', type: 'home', items: [
    { ex: 'pushup', s: 4, r: '10-20' }, { ex: 'rematore-inverso', s: 4, r: '8-12' }, { ex: 'pike-pushup', s: 3, r: '6-10' },
    { ex: 'split-squat', s: 3, r: '10-15' }, { ex: 'ponte', s: 3, r: '12' }, { ex: 'plank', s: 3, r: '45s' }] },
  { id: 't-bici', name: 'Giro in bici', type: 'bike', items: [] },
  { id: 't-skill', name: 'Skill (verticale, L-sit…)', type: 'skill', items: [] },
];

/* Skill: progressioni a livelli. Si passa al livello dopo quando il traguardo è raggiunto. */
const SKILLS = [
  { id: 'verticale', name: 'Verticale', icon: '🤸', steps: [
    ['Pike hold sui piedi rialzati', '3 × 30 s'], ['Verticale al muro, pancia verso il muro', '3 × 30 s'],
    ['Verticale al muro, toccare con un solo piede', '3 × 20 s'], ['Kick-up e tenuta libera', '5 tentativi × 5 s'],
    ['Verticale libera', '15 s'], ['Verticale libera', '30 s'], ['Piegamento in verticale al muro', '3 × 5']] },
  { id: 'lsit', name: 'L-sit', icon: '🪑', steps: [
    ['Support hold alle parallele o sedie', '3 × 30 s'], ['Tuck sit (ginocchia al petto)', '3 × 15 s'],
    ['Una gamba tesa alla volta', '3 × 10 s per lato'], ['L-sit completo', '3 × 5 s'], ['L-sit completo', '3 × 15 s'], ['L-sit completo', '30 s']] },
  { id: 'trazioni-skill', name: 'Trazioni a corpo libero', icon: '💪', steps: [
    ['Dead hang (appeso)', '3 × 30 s'], ['Negative lente (5 s in discesa)', '3 × 5'], ['Prima trazione completa', '1'],
    ['Trazioni', '3 × 5'], ['Trazioni', '3 × 10'], ['Trazioni', '15 di fila'], ['Trazioni zavorrate +20 kg', '5']] },
  { id: 'pistol', name: 'Pistol squat', icon: '🦵', steps: [
    ['Squat su una gamba seduto su panca', '3 × 8 per lato'], ['Pistol tenendosi a un palo', '3 × 5 per lato'],
    ['Pistol con contrappeso in mano', '3 × 5 per lato'], ['Pistol libero', '3 × 3 per lato'], ['Pistol libero', '3 × 8 per lato']] },
  { id: 'muscle-up', name: 'Muscle-up', icon: '🚀', steps: [
    ['Trazioni al petto', '3 × 5'], ['Dip alla sbarra', '3 × 8'], ['Trazioni esplosive (petto sopra la sbarra)', '3 × 3'],
    ['Muscle-up con elastico', '3 × 3'], ['Primo muscle-up', '1'], ['Muscle-up', '3 × 3']] },
];

/* Sfide e circuiti: si registra tempo o ripetizioni, l'app tiene il record */
const CHALLENGES = [
  { id: 'c-100burpee', name: '100 burpee', unit: 'tempo', desc: '100 burpee nel minor tempo possibile.' },
  { id: 'c-murph', name: 'Mini Murph', unit: 'tempo', desc: '50 trazioni, 100 piegamenti, 150 squat (dividili come vuoi). Con 2 km di corsa prima e dopo per la versione intera.' },
  { id: 'c-emom', name: 'EMOM 20 minuti', unit: 'round', desc: 'Ogni minuto: 5 trazioni + 10 piegamenti + 15 squat. Conta i minuti completati.' },
  { id: 'c-plank', name: 'Plank più lungo', unit: 'tempo', desc: 'Una sola tenuta, forma perfetta.' },
  { id: 'c-pushup', name: 'Piegamenti di fila', unit: 'ripetizioni', desc: 'Massimo numero senza fermarsi.' },
  { id: 'c-ladder', name: 'Scala delle trazioni', unit: 'ripetizioni', desc: '1-2-3-4… trazioni con 30 s di riposo, finché non completi il gradino. Totale ripetizioni.' },
  { id: 'c-amrap', name: 'AMRAP 15 casa', unit: 'round', desc: 'In 15 minuti: 10 burpee, 15 affondi per gamba, 20 mountain climber. Round completati.' },
];

/* Video utili: ricerche mirate su YouTube (in italiano e inglese) */
const ytSearch = (q) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
