import type { Kind } from "./deepKinds";
import {
  atom, atoms, brain, bright, brush, cells, dead, dna, edge, factory, giant, hyaluronan, inner, inward, looseSugar, measured, membrane, mol, muscle, nerve, nodes, open, organs, plainWater, ropes, scene, sealed, sheets, startFor, side, signal, skin,
  blood, bond, dark, smoothMuscle, solid, special, step, sugar, sweep, tubes, vesselMarks, wall, water, womb,
  type DeepStep, type Recipe,
} from "./deepSteps";
import type { Look } from "./deepStage";
import type { Sheet } from "./deepMembrane";
import type { Node } from "./deepNodes";
import type { Defense, Gland } from "./deepOrgans";
import type { Solid } from "./deepSolid";
import type { Wall } from "./deepWall";

type Words = [title: string, text: string, look: string, source: string];
/** Textos próprios para peças que o texto geral do tecido não descreve bem. */
type Say = Words | ((name: string) => Words);
const words = (say: Say, name: string) => (typeof say === "function" ? say(name) : say);
/** Altura de tela, em milímetros, em que cabe a parede inteira de cada órgão oco. */
const tall = { estomago: 8.6, delgado: 4.8, grosso: 3.5, vesicula: 2.4, esofago: 4.6, bexiga: 4.9, ureter: 2.7, uretra: 2.8, traqueia: 4, bronquio: 3, ducto: 1.6, ductoFirme: 1.6, deferente: 3, tuba: 2.9, utero: 13, coloUtero: 9.6, coloFora: 8.6, vagina: 3.7 } satisfies Partial<Record<Wall, number>>;
/** Tubos e bolsas: vistos de fora, abrem e mostram as camadas até o lado de dentro. */
const tube = (tissue: string, kind: keyof typeof tall, say: Say, rest: DeepStep[], at = 0.3): Recipe => ({ name }) => {
  const [title, text, look, source] = words(say, name);
  return measured(tissue, startFor(tall[kind] * 1e-3, at, rest[0].size! * 1.2), at < 0.28 ? early(inward, at) : inward, [step(title, text, look, source, async () => (await wall()).parede(kind), at), ...rest], { inside: true });
};
/** Forros que já aparecem do lado de dentro (boca, nariz). */
const lining = (tissue: string, kind: Wall, say: Say, rest: DeepStep[]): Recipe => ({ name }) => {
  const [title, text, look, source] = words(say, name);
  return measured(tissue, 14e-3, open, [step(title, text, look, source, async () => (await wall()).parede(kind), 0.3), ...rest]);
};
/** Órgãos cheios: a cápsula abre e o corte mostra o miolo. */
const lump = (tissue: string, kind: Solid, say: Say, rest: DeepStep[], at = 0.36): Recipe => ({ name }) => {
  const [title, text, look, source] = words(say, name);
  return measured(tissue, 12e-3, open, [step(title, text, look, source, async () => (await solid()).miolo(kind), at), ...rest]);
};
/** Folhas finas: membranas, partes do olho, dente, unha. */
const leaf = (tissue: string, kind: Sheet, [title, text, look, source]: Words, rest: DeepStep[], { first = 12e-3, at = 0.42, track = open }: { first?: number; at?: number; track?: Look } = {}): ReturnType<Recipe> =>
  measured(tissue, first, track, [step(title, text, look, source, async () => (await sheets()).lamina(kind), at), ...rest]);

const airway = (text: string, look: string, source: string) => scene(110e-6, "Células com cílios", text, look, source, async () => (await cells()).epitelio("ciliada"));
const broom = "Os cílios batem juntos e empurram o muco, com a poeira presa nele, em direção à garganta.";
const stretchy = (text = "O forro é de células que esticam. Com o canal vazio elas são gordinhas; quando ele enche, elas achatam.") =>
  scene(115e-6, "Células que esticam", text, "As da superfície têm forma de guarda-chuva e cobrem as outras.", "openstaxEpithelium", async () => (await cells()).camadas("urotelio"));
const layered = scene(115e-6, "Revestimento em camadas", "Muitas camadas de células, uma sobre a outra. As da superfície se gastam e soltam, e as do fundo repõem.", "Aqui até as células da superfície têm núcleo. Na pele, elas já estão mortas e secas.", "openstaxEpithelium", async () => (await cells()).camadas("escamoso"));
const giantVilli = scene(105e-6, "Células com franja", "As franjas parecem cílios, mas não batem. São microvilosidades muito compridas, os estereocílios.", "As células absorvem líquido do canal e soltam substâncias que cuidam do espermatozoide.", "siuEpididymis", async () => (await cells()).epitelio("estereo"));
const fibroblast = (title: string, text: string, look: string, source: string, kind: "tendao" | "folha" = "folha") => scene(95e-6, title, text, look, source, async () => (await organs()).tenocito(kind));
const pinch = scene(105e-6, "Glândula do estômago", "Um tubo fundo, forrado de células. As parietais fazem o ácido, e as principais, o pepsinogênio.", "O ácido transforma o pepsinogênio em pepsina, que começa a digerir as proteínas.", "openstaxStomach", async () => (await organs()).gastrica());
const acid: DeepStep[] = [
  scene(3.8e-6, "Célula que faz o ácido", "A membrana entra na célula e forma canais cheios de dobras. É por ali que o ácido sai.", "São muitas mitocôndrias: fazer ácido gasta muita energia.", "histParietal", async () => (await edge()).borda("acida")),
  scene(30e-9, "Bomba de ácido", "Ela joga hidrogênio para fora e traz potássio para dentro. Para isso, gasta ATP.", "É o hidrogênio solto que deixa o estômago ácido.", "pdbSodiumPump", async () => (await nerve()).canal("bomba")),
  scene(1.6e-9, "Ácido clorídrico", "Na água, o HCl se separa: um hidrogênio com carga positiva e um cloreto com carga negativa.", "É um ácido forte: solta todo o hidrogênio que tem. Ajuda a digerir e mata micróbios.", "openstaxInorganic", async () => (await mol()).acido()),
  atom("CL"),
];
const lipids: DeepStep[] = [
  scene(2.8e-6, "Beirada da gota", "A gordura não se mistura com a água da célula. Por isso fica junta, numa gota.", "O resto da célula é só uma faixa fina em volta, com as mitocôndrias.", "openstaxOrganic", async () => (await inner()).gota("gordura")),
  scene(21e-9, "Gordura guardada", "Muitos triglicerídeos soltos, encostados uns nos outros. É a gordura mais comum do corpo.", "Na beirada, a camada fina que separa a gordura da água.", "openstaxOrganic", async () => (await giant()).deposito("gordura")),
  scene(3.2e-9, "Triglicerídeo", "Um glicerol segurando três caudas de gordura, os ácidos graxos.", "As caudas são quase só carbono e hidrogênio. É por isso que fogem da água.", "openstaxOrganic", async () => (await mol()).triglicerideo()),
  atom("O"),
];
const quilt = (title: string, text: string, look: string, source = "siuGlands", kind: Gland = "pancreas") => scene(105e-6, title, text, look, source, async () => (await organs()).acino(kind));
const cords = (kind: "suprarrenal" | "hipofise" | "paratireoide" | "pineal", title: string, text: string, look: string, source: string) => scene(105e-6, title, text, look, source, async () => (await organs()).cordoes(kind));
const defenders = (text: string, look: string, source: string, kind: Defense) => scene(105e-6, "Células de defesa", text, look, source, async () => (await organs()).linfoide(kind));
/** O sangue do bebê: a hemoglobina dele é um pouco diferente da do adulto. */
const infant = (steps: DeepStep[]) => steps.map((s, i) => (i === 2 ? { ...s, title: "Hemoglobina do bebê", text: "Ela segura o oxigênio com mais força do que a do adulto. É assim que o bebê puxa o oxigênio do sangue da mãe.", look: "O desenho é da hemoglobina do adulto. Na do bebê, duas das quatro cadeias são de outro tipo, a gama.", source: "ucsbFetalHemoglobin" } : s));
/** Peça grande, vista quase inteira na primeira parada: o corte abre mais cedo. */
const early = (track: Look, at = 0.2): Look => [track[0], [at, track[1][1], track[1][2]], ...track.slice(2)];
const nailed: DeepStep[] = [step("Células mortas", "O fio e a unha são feitos de células mortas, achatadas e cheias de queratina.", "Elas ficam empilhadas e bem coladas umas nas outras.", "openstaxSkinAccessories", async () => (await skin()).corneocito()), ...dead.slice(1)];
const sized = (steps: DeepStep[], sizes: number[]) => steps.map((s, i) => ({ ...s, size: s.size ?? sizes[i] }));

const clitoris = (name: string): Words => /vestibular/i.test(name)
  ? ["Bulbo do vestíbulo", "Tecido esponjoso entre o ramo do clitóris e a parede da vagina. Na excitação, enche de sangue.", "As câmaras têm paredes de colágeno e músculo liso.", "clevelandClitoris"]
  : /crus/i.test(name)
    ? ["Ramo do clitóris", "O corpo do clitóris se divide em dois ramos, que ficam por dentro, um de cada lado.", "É uma esponja de câmaras, que se enchem de sangue na excitação.", "clevelandClitoris"]
    : ["Corpo do clitóris", "Uma esponja de câmaras, que se enchem de sangue na excitação. A maior parte do clitóris fica por dentro.", "Embaixo, o corpo se divide em dois ramos.", "clevelandClitoris"];
const mucosa: Words = ["Mucosa do estômago", "É a camada que toca a comida. Os furinhos são as entradas das glândulas que fazem o suco gástrico.", "Um muco grosso cobre a superfície e protege o estômago do próprio ácido.", "openstaxStomach"];

export const organRecipes = {
  // ---- Digestão
  estomago: tube("Estômago", "estomago", ["Parede do estômago", "São três camadas de músculo, uma a mais que no resto do tubo digestivo. Elas amassam e misturam a comida.", "Do lado de dentro, os furinhos são as entradas das glândulas que fazem o suco gástrico.", "openstaxStomach"], [pinch, ...acid]),
  mucosaEstomago: lining("Mucosa do estômago", "estomago", mucosa, [pinch, ...acid]),
  delgado: tube("Intestino delgado", "delgado", ["Parede do intestino delgado", "Quatro camadas, como em quase todo o tubo digestivo: mucosa, submucosa, músculo e a capa lisa de fora.", "Do lado de dentro ficam as vilosidades, dedinhos que aumentam a área para absorver a comida.", "openstaxIntestines"], [
    scene(95e-6, "Células que absorvem", "Os enterócitos cobrem a vilosidade. Na ponta, cada um tem uma escova de dobrinhas, as microvilosidades.", "Do outro lado passa o capilar, um vaso de sangue bem fino, que leva embora o açúcar e as proteínas já digeridas.", "openstaxIntestines", async () => (await cells()).epitelio("absortiva")),
    brush(), ...sugar,
  ]),
  grosso: tube("Intestino grosso", "grosso", (name) => /ileocecal/i.test(name) ? ["Válvula ileocecal", "É a portinha entre o intestino delgado e o grosso. Controla a passagem da comida de um para o outro.", "Do lado do grosso não há vilosidades: a superfície é lisa e cheia de furos, as criptas.", "openstaxIntestines"] : /appendix/i.test(name) ? ["Parede do apêndice", "Um tubinho sem saída, preso no começo do intestino grosso. A parede tem as mesmas quatro camadas.", "Ele tem muitas células de defesa, e talvez sirva de reserva para as bactérias boas do intestino.", "openstaxIntestines"] : ["Parede do intestino grosso", "Aqui não há vilosidades. A superfície é lisa e cheia de furos: são as criptas, glândulas em forma de tubo.", "O músculo comprido, o de fora, se junta em três faixas, as tênias. São elas que formam os gomos do cólon.", "siuColon"], [
    scene(95e-6, "Células do cólon", "Elas tiram água e sais do que sobrou da comida, e as fezes vão ficando firmes.", "As células claras e cheias são as caliciformes. Fazem o muco que ajuda as fezes a deslizar.", "openstaxIntestines", async () => (await cells()).epitelio("colo")),
    brush("As células que absorvem no cólon também têm dobrinhas na membrana, as microvilosidades.", "ntpColon"), ...water,
  ]),
  vesicula: tube("Vesícula biliar", "vesicula", ["Parede da vesícula biliar", "Um saco de músculo que guarda a bile feita no fígado. Quando ele aperta, a bile vai para o intestino.", "Por dentro a mucosa faz pregas, parecidas com as do estômago.", "openstaxLiver"], [
    scene(95e-6, "Células da vesícula", "Elas puxam água e sais da bile, que fica até dez vezes mais concentrada.", "Atrás delas passam os capilares, os vasos de sangue mais finos, que recolhem a água.", "openstaxLiver", async () => (await cells()).epitelio("vesicula")),
    brush(), ...water,
  ]),
  esofago: tube("Esôfago", "esofago", ["Parede do esôfago", "Um tubo de músculo que empurra a comida até o estômago, em ondas.", "Por dentro, o forro tem muitas camadas de células, e pequenas glândulas soltam muco para a comida deslizar.", "openstaxEsophagus"], [layered, sealed, ...membrane]),
  boca: lining("Mucosa da boca e da garganta", "boca", (name) => /tongue/i.test(name) ? ["Superfície da língua", "Um forro com muitas camadas de células. Por dentro, a língua é músculo, que mexe a comida e ajuda a falar.", "Pequenas glândulas, logo depois do forro, ajudam a manter tudo molhado.", "openstaxEsophagus"] : ["Mucosa da boca e da garganta", "Um forro úmido, com muitas camadas de células sobre um tecido cheio de vasos e nervos.", "Pequenas glândulas, logo depois do forro, ajudam a manter tudo molhado.", "siuMouth"], [layered, sealed, ...membrane]),
  // Músculo liso, só no ducto da bile e no ejaculatório. Nos outros, a parede é de tecido firme.
  ducto: (o) => tube("Ducto", /bile|ejaculatory/i.test(o.name) ? "ducto" : "ductoFirme", (name) => {
    const look = "Por dentro, um forro de células. Por fora, tecido que dá firmeza ao cano.";
    if (/lacrimal/i.test(name)) return ["Caminho da lágrima", "Canais finos que levam a lágrima do canto do olho para dentro do nariz. É por isso que o nariz escorre no choro.", look, "openstaxSenses"];
    if (/lactiferous sinus/i.test(name)) return ["Parte larga do ducto de leite", "Logo antes do mamilo, o ducto se alarga. Essa parte se chama seio lactífero.", look, "seerBreast"];
    if (/lactiferous/i.test(name)) return ["Ducto de leite", "Cada lobo da mama tem o seu. Ele leva o leite até o mamilo.", look, "seerBreast"];
    if (/ejaculatory/i.test(name)) return ["Ducto ejaculatório", "Um canal curto. Junta os espermatozoides com o líquido da vesícula seminal e leva tudo para a próstata.", look, "openstaxTestis"];
    if (/bile/i.test(name)) return ["Ducto da bile", "Leva a bile, feita no fígado, até o intestino. Ela ajuda a digerir a gordura.", look, "openstaxLiver"];
    if (/pancreatic/i.test(name)) return ["Ducto do pâncreas", "Leva o suco do pâncreas, cheio de enzimas, até o intestino.", look, "openstaxLiver"];
    return ["Ducto da saliva", "Leva a saliva da glândula até a boca.", look, "openstaxEsophagus"];
  }, [
    scene(85e-6, "Células do ducto", "Um forro de células em fila, coladas umas nas outras. O líquido corre por dentro do canal e não escapa.", "Os vasos passam do outro lado do forro e alimentam as células.", "openstaxEpithelium", async () => (await cells()).epitelio("ducto")),
    sealed, ...membrane,
  ])(o),
  omento: lump("Omento e mesentério", "omento", ["Omento e mesentério", "Dobras do peritônio, a folha que forra a barriga. Levam os vasos até os órgãos, e o omento maior protege como uma capa.", "As bolinhas amarelas são células de gordura, agrupadas em volta dos vasos.", "statpearlsPeritoneum"], [
    scene(145e-6, "Célula de gordura", "Quase toda a célula é uma gota só. O núcleo fica espremido na beirada.", "Ela guarda energia para depois: a gota amarela é a reserva.", "siuConnective", async () => (await organs()).adipocito()),
    ...lipids,
  ]),
  figado: lump("Fígado", "figado", ["Lóbulos do fígado", "O fígado é feito de lóbulos, blocos de uns seis lados. No meio de cada um passa uma veia.", "O sangue entra pelos cantos, corre entre as células e sai pela veia do meio.", "siuLiver"], [
    scene(110e-6, "Células do fígado", "Os hepatócitos ficam em fileiras, com sangue dos dois lados. Limpam o sangue, guardam açúcar e fazem a bile.", "O caninho verde entre duas células leva a bile para fora do lóbulo.", "siuLiver", async () => (await organs()).hepatocitos()),
    scene(2.8e-6, "Grãos de glicogênio", "É o açúcar guardado. Depois de comer, o fígado junta a glicose que sobra em grãos.", "Entre as refeições ele desmonta os grãos e devolve a glicose ao sangue.", "openstaxGlycogen", async () => (await inner()).glicogenio()),
    scene(34e-9, "Glicogênio", "Uma bola de glicoses presas em ramos. Cabem até 10 mil em cada uma.", "É pelas pontas dos ramos, do lado de fora, que as glicoses se soltam.", "pdbGlycogen", async () => (await giant()).arvore()),
    ...looseSugar,
  ]),
  pancreas: lump("Pâncreas", "pancreas", ["Pâncreas em corte", "Cachos de células, os ácinos, fazem as enzimas da digestão. Os ductos levam esse suco ao intestino.", "As ilhas mais claras, no meio dos cachos, fazem a insulina e o glucagon, que vão para o sangue.", "openstaxLiver"], [
    quilt("Cacho de células", "As células ficam em roda e soltam as enzimas no canal do meio.", "Os grãos perto do canal são enzimas prontas, guardadas em bolsinhas."), ...factory("enzima"),
  ]),
  salivar: (o) => lump("Glândula salivar", "salivar", ["Glândula salivar em corte", "Cachos de células fazem a saliva, e os ductos a levam até a boca.", "A saliva é quase toda água, com uma enzima que começa a digerir o amido.", "openstaxEsophagus"], [
    /sublingual/i.test(o.name) ? quilt("Células da saliva", "Aqui a maioria das células faz muco. É a saliva mais grossa de todas.", "As de muco são mais claras, porque estão cheias dele.", "openstaxEsophagus", "sublingual")
      : /submandibular/i.test(o.name) ? quilt("Células da saliva", "Há dois tipos: umas fazem um líquido fino, com enzimas, e outras fazem muco.", "As de muco são mais claras, porque estão cheias dele.", "openstaxEsophagus", "salivar")
      : quilt("Células da saliva", "Na parótida elas fazem um líquido fino, com a enzima que começa a digerir o amido.", "Os grãos perto do canal são enzimas prontas, guardadas em bolsinhas.", "openstaxEsophagus", "parotida"),
    ...factory(/sublingual/i.test(o.name) ? "muco" : "enzima"),
  ])(o),
  lacrimal: lump("Glândula lacrimal", "lacrimal", ["Glândula lacrimal em corte", "Faz a lágrima, que corre sobre o olho e leva embora a sujeira.", "Depois de lavar o olho, a lágrima escorre para dentro do nariz.", "openstaxSenses"], [
    quilt("Células da lágrima", "Ficam em roda e soltam o líquido no canal do meio, que segue para o ducto.", "Os grãos perto do canal estão prontos para sair.", "siuGlands", "lacrimal"), ...factory("enzima"),
  ]),

  // ---- Respiração
  pulmao: lump("Pulmão", "pulmao", ["Pulmão em corte", "Uma esponja de bolsinhas de ar, os alvéolos. Vizinhos dividem a mesma parede, bem fina e cheia de capilares.", "Os tubos levam o ar, e os vasos correm ao lado deles.", "siuRespiratory"], [
    scene(105e-6, "Alvéolo", "Uma bolsa de ar cercada de capilares, os vasos de sangue mais finos. Aqui o oxigênio entra no sangue e o gás carbônico sai.", "A célula gordinha solta o surfactante. Essa película forra o alvéolo por dentro e não o deixa murchar.", "openstaxLungs", async () => (await organs()).alveolo()),
    scene(2.2e-6, "Entre o ar e o sangue", "A parede tem meio milésimo de milímetro. O gás atravessa a célula do alvéolo e a do capilar.", "Nada empurra os gases: eles vão de onde há mais para onde há menos.", "openstaxLungs", async () => (await inner()).barreira()),
    ...sized(bright.slice(2), [46e-9, 2.3e-9]),
  ], 0.3),
  traqueia: tube("Traqueia", "traqueia", ["Parede da traqueia", "Anéis de cartilagem em forma de C seguram o tubo aberto para o ar passar.", "Por dentro, uma mucosa úmida, com cílios e muco, prende a poeira.", "openstaxRespiratoryAnatomy"], [
    airway(broom, "As células cheias e claras, sem cílios, são as caliciformes: fazem o muco.", "openstaxRespiratoryAnatomy"), ...sweep,
  ]),
  bronquio: tube("Brônquio", "bronquio", ["Parede do brônquio", "Parecida com a da traqueia, mas a cartilagem vem em pedaços. O músculo liso em volta muda a largura do tubo.", "Na asma, os tubos menores apertam demais e o ar passa com dificuldade.", "siuRespiratory"], [
    airway(broom, "As células cheias e claras, sem cílios, são as caliciformes: fazem o muco.", "openstaxRespiratoryAnatomy"), ...sweep,
  ]),
  nasal: (o) => lining("Mucosa do nariz e da garganta", "nasal", /auditory tube/i.test(o.name) ? ["Tuba auditiva", "Um canal entre o ouvido do meio e a garganta. Deixa a pressão do ar igual dos dois lados do tímpano.", "Ela vive fechada e abre quando você engole ou boceja.", "openstaxSenses"]
    : /nasopharynx/i.test(o.name) ? ["Mucosa da nasofaringe", "A parte de cima da garganta, atrás do nariz. Por aqui só passa ar.", "O forro é a continuação do forro do nariz.", "openstaxRespiratoryAnatomy"]
    : ["Mucosa do nariz", "Aquece, umedece e limpa o ar antes de ele chegar ao pulmão.", "Bem perto da superfície há muitos capilares, os vasos de sangue mais finos. É o calor do sangue que aquece o ar.", "openstaxRespiratoryAnatomy"], [
    /auditory tube/i.test(o.name)
      ? airway("O forro muda perto da garganta: as células ficam altas, com cílios que batem na direção dela.", "As células cheias e claras, sem cílios, são as caliciformes: fazem o muco.", "digitalHistologyEar")
      : airway("Os cílios batem juntos e levam o muco, com a sujeira presa nele, para a garganta, onde ele é engolido.", "As células cheias e claras, sem cílios, são as caliciformes: fazem o muco.", "openstaxRespiratoryAnatomy"),
    ...sweep,
  ])(o),
  seio: lining("Seio da face", "seio", ["Seio da face", "Um espaço com ar dentro do osso, forrado por uma mucosa fina. Deixa o crânio mais leve.", "Ele também ajuda a aquecer e umedecer o ar, e faz muco.", "openstaxRespiratoryAnatomy"], [
    airway("O forro é igual ao do nariz: os cílios batem juntos e empurram o muco.", "As células cheias e claras, sem cílios, são as caliciformes: fazem o muco.", "openstaxRespiratoryAnatomy"), ...sweep,
  ]),
  pleura: () => leaf("Pleura", "pleura", ["Pleura em corte", "Duas folhas lisas: uma cobre o pulmão, a outra forra o peito. Entre elas há um pouco de líquido.", "O líquido deixa uma folha escorregar na outra e mantém o pulmão colado na parede do peito.", "openstaxLungs"], [
    scene(65e-6, "Células da pleura", "Uma camada só de células bem achatadas. São elas que fazem o líquido.", "Superfície lisa e molhada: assim o pulmão desliza a cada respiração.", "openstaxLungs", async () => (await cells()).epitelio("mesotelio")),
    sealed, ...membrane,
  ]),

  // ---- Glândulas
  tireoide: lump("Tireoide", "tireoide", ["Folículos da tireoide", "Bolsas redondas, forradas de células e cheias de coloide, um líquido grosso. É nele que o hormônio é feito.", "Entre as bolsas passam os capilares, os vasos de sangue mais finos, que levam o hormônio.", "openstaxThyroid"], [
    scene(110e-6, "Parede do folículo", "Uma fila de células em volta do coloide. Elas tiram iodo do sangue e mandam para dentro.", "Depois engolem gotas do coloide e soltam o hormônio do outro lado, no sangue.", "openstaxThyroid", async () => (await organs()).foliculo()),
    sealed,
    scene(30e-9, "Tireoglobulina", "A proteína que enche o coloide. O iodo gruda nela, e dela saem os hormônios da tireoide.", "Os pontos roxos são os iodos.", "openstaxThyroid", async () => (await giant()).tireoglobulina()),
    scene(2.1e-9, "Tiroxina (T4)", "Um dos hormônios da tireoide. Tem quatro iodos: daí o 4 do nome.", "Ela regula o ritmo do corpo: quanta energia as células gastam.", "openstaxThyroid", async () => (await mol()).tiroxina()),
    atom("I"),
  ]),
  paratireoide: lump("Paratireoide", "paratireoide", ["Paratireoide em corte", "Um grãozinho atrás da tireoide. Em geral são quatro, e elas vigiam o cálcio do sangue.", "As células se juntam em cordões, com capilares, os vasos de sangue mais finos, entre eles.", "openstaxParathyroid"], [
    cords("paratireoide", "Células principais", "Quando o cálcio do sangue cai, elas soltam o PTH, o hormônio da paratireoide.", "O PTH tira cálcio do osso e faz o rim perder menos. Assim o cálcio do sangue volta a subir.", "openstaxParathyroid"), ...factory("hormonio"),
  ]),
  suprarrenal: lump("Suprarrenal", "suprarrenal", ["Suprarrenal em corte", "São duas glândulas numa só: a casca, chamada córtex, e o miolo, a medula, que faz adrenalina.", "A casca tem três faixas, e cada uma faz o seu tipo de hormônio.", "openstaxAdrenal"], [
    cords("suprarrenal", "Células da faixa do meio", "Ficam em fileiras retas e fazem o cortisol, que ajuda o corpo a aguentar o estresse.", "São mais claras porque estão cheias de gotinhas de gordura, a matéria-prima do hormônio.", "siuAdrenal"),
    scene(2.8e-6, "Gota de matéria-prima", "Dentro da gota está guardado o colesterol, de onde a célula tira o hormônio.", "Em volta ficam o retículo liso e as mitocôndrias, onde o trabalho é feito.", "siuAdrenal", async () => (await inner()).gota("colesterol")),
    scene(21e-9, "Colesterol guardado", "O colesterol foge da água, como as gorduras. Por isso fica junto, dentro da gota.", "Ele tem má fama, mas o corpo precisa dele para fazer hormônios e membranas.", "openstaxOrganic", async () => (await giant()).deposito("colesterol")),
    scene(1.9e-9, "Cortisol", "Um hormônio feito a partir do colesterol. A marca da família são os quatro anéis colados.", "Conte os anéis: três de seis lados e um de cinco.", "openstaxOrganic", async () => (await mol()).cortisol()),
    atom("O"),
  ]),
  hipofise: lump("Hipófise, parte da frente", "hipofise", ["Hipófise, parte da frente", "Do tamanho de um feijão, ela faz vários hormônios, e muitos deles mandam em outras glândulas.", "As células ficam em cordões, com capilares, os vasos de sangue mais finos, entre eles.", "openstaxPituitary"], [
    cords("hipofise", "Células que fazem hormônio", "Há vários tipos, e cada um faz o seu: o do crescimento, o que manda na tireoide, o que manda na suprarrenal.", "As cores diferentes vêm dos corantes do laboratório, que pegam mais em umas células do que em outras.", "siuPituitary"), ...factory("hormonio"),
  ]),
  neuroHipofise: lump("Hipófise, parte de trás", "neuroHipofise", ["Hipófise, parte de trás", "Ela não fabrica hormônio. Guarda dois que vêm do hipotálamo: a ocitocina e o ADH.", "Quase tudo aqui são axônios, os fios dos neurônios que trazem os hormônios.", "openstaxPituitary"], [
    scene(120e-6, "Pontas dos axônios", "Os hormônios descem pelo fio e ficam guardados em grãos, na ponta, perto de um capilar, um vaso de sangue bem fino.", "As células com núcleo, entre os fios, são de apoio.", "openstaxPituitary", async () => (await organs()).terminais()),
    scene(2.6e-6, "Saída do hormônio", "Quando chega o sinal do neurônio, a bolsinha se abre e o hormônio passa para o sangue.", "A parede do capilar tem furinhos. É por eles que o hormônio entra.", "openstaxPituitary", async () => (await brain()).liberacao()),
    ...sized([{ ...signal[1], text: "Uma porta na membrana. Ela abre com a mudança de voltagem e o sódio entra. É esse sinal que manda soltar o hormônio.", source: "openstaxActionPotential" }, signal[2]], [42e-9, 1.5e-9]), atom("NA"),
  ]),
  pineal: lump("Glândula pineal", "pineal", ["Glândula pineal em corte", "Um grão no fundo do cérebro que faz a melatonina, o hormônio que dá sono.", "Com luz ela faz menos; quando escurece, faz mais.", "openstaxPineal"], [
    cords("pineal", "Pinealócitos", "São as células que fazem a melatonina, a partir de outra substância, a serotonina.", "Parecem neurônios e têm braços compridos.", "siuEndocrine"),
    scene(2.8e-6, "Dentro da célula", "O retículo e as mitocôndrias são as oficinas da célula. É aqui dentro que a serotonina vira melatonina.", "Os pontinhos nas folhas dobradas são ribossomos, que montam as proteínas.", "openstaxOrganelles", async () => (await inner()).reticulo("neuronio")),
    { ...membrane[0], text: "Todas as membranas da célula, a de fora e as de dentro, são assim: duas camadas de gordura.", title: "Membrana" },
    scene(1.7e-9, "Melatonina", "Uma molécula pequena, feita a partir da serotonina.", "À noite ela sobe no sangue e dá sono. De manhã, com a luz, ela cai.", "openstaxPineal", async () => (await mol()).melatonina()),
    atom("N"),
  ]),

  // ---- Urina
  rim: lump("Rim", "rim", ["Rim em corte", "Na casca do rim ficam os glomérulos, novelos de vasos de sangue bem finos, os capilares, que filtram o sangue.", "Em volta deles há muitos tubinhos. Neles o corpo pega de volta o que é útil.", "openstaxKidney"], [
    scene(100e-6, "Glomérulo", "Um novelo de capilares dentro de uma cápsula. A pressão do sangue empurra água e coisas pequenas para fora.", "As células com braços são os podócitos. Os pés finos delas cobrem os capilares e se encaixam como dedos cruzados.", "openstaxKidney", async () => (await organs()).glomerulo()),
    scene(2.2e-6, "O filtro do rim", "São três camadas: a parede furada do capilar, a membrana basal e os pés dos podócitos.", "Células do sangue e proteínas grandes ficam. Água, sais e glicose passam.", "openstaxKidney", async () => (await inner()).filtro()),
    scene(46e-9, "Fenda do filtro", "Entre um pé e outro há uma fenda, fechada por uma rede bem fina.", "Só o que é muito pequeno atravessa. A albumina, uma proteína do sangue, fica para trás.", "histPodocytes", async () => (await giant()).fendaRim()),
    scene(1.3e-9, "Ureia", "O resto do uso das proteínas. O fígado fabrica, e o rim joga fora na urina.", "É pequena e se mistura bem com a água. Por isso passa fácil pelo filtro.", "siuLiver", async () => (await mol()).ureia()),
    atom("N"),
  ]),
  ureter: (o) => tube(/calyx|pelvis/i.test(o.name) ? "Cálices e pelve do rim" : "Ureter", "ureter", /calyx|pelvis/i.test(o.name)
    ? ["Parede do funil do rim", "Os cálices são copinhos que recebem a urina. Eles se juntam na pelve do rim, um funil que afina e vira o ureter.", "A parede é igual à do ureter: um forro que estica, com músculo em volta.", "openstaxUrineTransport"]
    : ["Parede do ureter", "Um tubo de uns 30 centímetros que leva a urina do rim à bexiga. O músculo aperta em ondas e empurra.", "Ele funciona até com a pessoa deitada: não depende da gravidade.", "openstaxUrineTransport"], [stretchy(), sealed, ...membrane])(o),
  bexiga: tube("Bexiga", "bexiga", ["Parede da bexiga", "Um saco de músculo que estica para guardar a urina. Cabe cerca de meio litro.", "As fibras do músculo se cruzam em várias direções. Quando apertam, a bexiga esvazia.", "openstaxUrineTransport"], [stretchy("O forro é de células que esticam. Com a bexiga vazia elas são gordinhas; quando ela enche, elas achatam."), sealed, ...membrane]),
  uretra: tube("Uretra", "uretra", ["Parede da uretra", "O canal que leva a urina para fora do corpo.", "Pequenas glândulas na parede soltam muco, que protege o canal da urina.", "openstaxUrineTransport"], [stretchy("Perto da bexiga, o forro é de células que esticam. Perto da saída, ele muda e fica parecido com o da boca."), sealed, ...membrane]),

  // ---- Defesa
  baco: lump("Baço", "baco", ["Baço em corte", "Um filtro do sangue. A parte vermelha é cheia de hemácias, os glóbulos vermelhos, e as ilhas claras são de células de defesa.", "As ilhas claras ficam em volta das artérias pequenas.", "openstaxImmune"], [
    scene(105e-6, "Células do baço", "Linfócitos por toda parte e, entre eles, macrófagos que engolem as hemácias velhas.", "Uma hemácia vive até 120 dias. Depois é desmontada, e o ferro dela é usado de novo.", "openstaxErythrocytes", async () => (await organs()).linfoide("baco")),
    ...dna(),
  ]),
  timo: lump("Timo", "timo", ["Timo em corte", "Uma glândula logo atrás do osso do meio do peito, o esterno. É aqui que os linfócitos T amadurecem.", "A casca é mais escura porque tem muito mais células. O miolo é mais claro.", "openstaxImmune"], [
    scene(105e-6, "Linfócitos em treino", "Os linfócitos T nascem na medula óssea e vêm para cá terminar de amadurecer.", "As células maiores, com braços, são de apoio.", "openstaxImmune", async () => (await organs()).linfoide("timo")),
    ...dna(),
  ]),
  linfonodo: ({ name }) => {
    const [part, words] = /capsule/i.test(name) ? ["capsula", ["Cápsula do linfonodo", "Uma capa firme em volta do linfonodo. Vários vasos furam essa capa e trazem a linfa.", "Logo abaixo da capa há um espaço claro: é por ele que a linfa se espalha.", "columbiaNodes"]]
      : /paracortex/i.test(name) ? ["paracortex", ["Paracórtex do linfonodo", "A faixa do meio, onde ficam os linfócitos T.", "Muitos linfócitos chegam pelo sangue. Eles entram por vênulas de parede alta.", "columbiaNodes"]]
      : /medulla/i.test(name) ? ["medula", ["Medula do linfonodo", "O miolo: cordões de células de defesa, com a linfa correndo entre eles.", "Nos cordões há muitos plasmócitos, as células que soltam os anticorpos.", "columbiaNodes"]]
      : ["foliculo", ["Folículos do linfonodo", "Bolas de linfócitos B, em fila perto da capa. No meio mais claro eles se multiplicam.", "A linfa passa em volta. Ela traz os germes, e as células de defesa os reconhecem aqui.", "leedsNodes"]];
    return measured("Linfonodo", 12e-3, open, [step(...(words as Words), async () => (await nodes()).linfonodo(part as Node), 0.3), defenders("Quase tudo são linfócitos. Entre eles, os macrófagos engolem os germes que vieram na linfa.", "Os plasmócitos são linfócitos B que viraram fábricas de anticorpos.", "openstaxImmune", "linfonodo"), ...dna()]);
  },
  tonsila: () => measured("Tonsila", 13e-3, open, [
    step("Tonsila em corte", "O forro da garganta afunda em fendas, as criptas. Em volta delas há bolas de linfócitos.", "As tonsilas protegem do que entra pela boca e pelo nariz.", "columbiaTonsils", async () => (await nodes()).tonsila(), 0.28),
    defenders("Linfócitos e macrófagos protegem do que entra pela boca e pelo nariz.", "Os macrófagos são os maiores. Eles engolem os germes.", "seerTonsils", "tonsila"),
    ...dna(),
  ]),
  linfatico: ({ radius, name }) => {
    const r = Math.min(3e-3, Math.max(0.3e-3, radius)), out = /efferent/i.test(name) && !/afferent/i.test(name);
    return {
      tissue: "Vaso da linfa", grain: true, marks: vesselMarks(r), track: tubes,
      steps: [
        step("Vaso da linfa por dentro", out ? "Por aqui sai a linfa que já passou pelo linfonodo. No fim do caminho ela volta para o sangue." : "Traz a linfa: o líquido que sobrou nos tecidos e não voltou para o sangue.", "As valvas só abrem para um lado. Assim a linfa anda para a frente e não volta.", "clevelandLymph", async () => (await blood()).vaso("veia", r, { lymph: true }), 0.34),
        step("Linfa", "Um líquido claro e aguado. Leva proteínas, gorduras, restos de células, germes e linfócitos.", "As bolas são linfócitos, as células de defesa. O da frente está aberto e mostra o núcleo.", "clevelandLymph", async () => (await nodes()).linfa()),
        ...dna(),
      ],
    };
  },

  // ---- Sistema genital masculino
  testiculo: lump("Testículo", "testiculo", ["Testículo em corte", "Tubinhos enrolados, onde nascem os espermatozoides, em blocos separados por paredes finas.", "Entre os tubinhos ficam as células de Leydig, que fazem a testosterona.", "openstaxTestis"], [
    scene(125e-6, "Parede do tubinho", "As células nascem na beirada e amadurecem em direção ao meio, onde já saem com cauda. Leva cerca de 64 dias.", "As células altas, que vão da beirada até o meio, são as de Sertoli: cuidam das outras.", "openstaxTestis", async () => (await organs()).seminifero()),
    ...dna("Núcleo da célula", "O DNA fica aqui, enrolado em proteínas. O espermatozoide leva só metade dele: 23 cromossomos.", "openstaxTestis"),
  ]),
  epididimo: lump("Epidídimo", "epididimo", ["Epidídimo em corte", "Um tubo só, de uns 6 metros, todo enrolado. Por isso o corte mostra muitos anéis.", "Os espermatozoides levam cerca de 12 dias para atravessar e terminam de amadurecer no caminho.", "openstaxTestis"], [giantVilli, brush(), ...membrane]),
  deferente: tube("Ducto deferente", "deferente", ["Parede do ducto deferente", "O tubo que leva os espermatozoides. Tem três camadas de músculo liso: parede grossa, canal fino.", "O músculo aperta em ondas e empurra os espermatozoides para a frente.", "histDeferens"], [giantVilli, brush(), ...membrane]),
  seminal: lump("Vesícula seminal", "seminal", ["Vesícula seminal em corte", "Um tubo enrolado com parede de músculo. Faz a maior parte do líquido do sêmen.", "A mucosa tem muitas dobras. O líquido fica guardado entre elas.", "siuSeminal"], [
    scene(95e-6, "Células que fazem o líquido", "O líquido leva muita frutose, o açúcar que dá energia ao espermatozoide.", "Ele sai pela ponta das células e enche o espaço entre as dobras.", "openstaxTestis", async () => (await cells()).epitelio("secretora")),
    ...factory("muco"),
  ]),
  prostata: lump("Próstata", "prostata", ["Próstata em corte", "Do tamanho de uma noz, fica logo abaixo da bexiga, em volta da uretra. Tem glândulas no meio de músculo.", "Quando o músculo aperta, o líquido das glândulas sai de uma vez para a uretra.", "siuProstate"], [
    scene(95e-6, "Células que fazem o líquido", "Elas fazem um líquido claro e leitoso, que entra no sêmen.", "O líquido sai pela ponta das células e fica guardado no canal.", "openstaxTestis", async () => (await cells()).epitelio("secretora")),
    ...factory("muco"),
  ]),
  eretil: lump("Tecido erétil", "eretil", (name) => /clitor|crus|vestibular/i.test(name) ? clitoris(name) : /spongiosum|glans/i.test(name) ? ["Tecido em volta da uretra", "Uma esponja de câmaras que se enchem de sangue, com paredes de colágeno e músculo liso.", "Na ereção, é ela que protege a uretra e não deixa o canal ser esmagado.", "siuPenis"] : ["Tecido que enche de sangue", "Uma esponja de câmaras, com paredes de colágeno e músculo liso. Na ereção, elas se enchem de sangue.", "A capa de fora é firme e segura a pressão. É isso que deixa o conjunto duro.", "siuPenis"], smoothMuscle),

  tuba: tube("Tuba uterina", "tuba", (name) => {
    const folds = "O forro é muito dobrado, cheio de pregas que correm ao longo do tubo.";
    if (/infundibulum/i.test(name)) return ["Funil da tuba", "É a ponta larga, em forma de funil, perto do ovário. Recebe o óvulo e o leva para dentro.", folds, "teachmeTubes"];
    if (/fibria/i.test(name)) return ["Franjas da tuba", "São dedinhos na ponta da tuba, cobertos de cílios. Eles pegam o óvulo que sai do ovário.", "A tuba não é grudada no ovário: quem faz a ponte são as franjas.", "teachmeTubes"];
    if (/isthmus/i.test(name)) return ["Parte estreita da tuba", "É o istmo, o pedaço que se liga ao útero.", "Aqui o músculo é mais grosso do que no resto da tuba.", "siuOviduct"];
    if (/ampulla/i.test(name)) return ["Parte larga da tuba", "É a ampola. É aqui que, em geral, o espermatozoide encontra o óvulo.", folds, "teachmeTubes"];
    return ["Boca da tuba", "É a abertura virada para o ovário. É por ela que o óvulo entra na tuba.", folds, "teachmeTubes"];
  }, [
    scene(95e-6, "Células da tuba", "Umas têm cílios e empurram o óvulo para o útero. As outras, sem cílios, soltam um líquido que o alimenta.", "O músculo da parede ajuda, mas os cílios são a força principal da viagem.", "siuOviduct", async () => (await cells()).epitelio("tuba")),
    ...sweep,
  ]),
  utero: tube("Útero", "utero", (name) => {
    const wall = "O forro tem duas camadas: a de cima cresce e descama na menstruação; a do fundo fica e refaz a outra.";
    if (/fundus/i.test(name)) return ["Fundo do útero", "Apesar do nome, é a parte de cima do útero. A parede é quase toda de músculo, o miométrio.", wall, "teachmeUterus"];
    if (/cornua/i.test(name)) return ["Cantos do útero", "São os dois cantos de cima, onde entram as tubas. A parede é quase toda de músculo.", wall, "teachmeUterus"];
    if (/body/i.test(name)) return ["Parede do corpo do útero", "É quase toda de músculo, o miométrio. É no corpo que, em geral, o embrião se fixa.", wall, "teachmeUterus"];
    return ["Parede do útero", "É quase toda de músculo, o miométrio. Ele cresce na gravidez e empurra o bebê no parto.", wall, "teachmeUterus"];
  }, [
    scene(95e-6, "Células do endométrio", "Uma fileira de células altas cobre o útero por dentro e desce para formar as glândulas.", "Depois da ovulação, a progesterona faz as glândulas soltarem o líquido delas.", "teachmeUterus", async () => (await cells()).epitelio("endometrio")),
    ...factory("muco"),
  ], 0.2),
  coloUtero: (o) => /external cervical os|cervicovaginal/i.test(o.name)
    ? tube("Colo do útero", "coloFora", /external/i.test(o.name)
      ? ["Boca do colo do útero", "É a abertura do canal do colo para a vagina. Aqui o forro muda de tipo.", "Dentro do canal há uma camada só, que faz muco. Do lado de fora são muitas camadas, que protegem.", "teachmeCervix"]
      : ["Passagem para a vagina", "Aqui o colo do útero termina e a vagina começa. O forro tem muitas camadas de células.", "Logo abaixo do forro há tecido firme, com fibras e um pouco de músculo.", "teachmeCervix"], [layered, sealed, ...membrane], 0.22)(o)
    : tube("Colo do útero", "coloUtero", /internal/i.test(o.name)
      ? ["Entrada do canal do colo", "É a passagem entre o corpo do útero e o canal do colo.", "O forro afunda em reentrâncias, cheias de células que fazem muco.", "teachmeCervix"]
      : ["Parede do colo do útero", "É a parte de baixo do útero, que se abre na vagina. O miolo é firme: muitas fibras e um pouco de músculo.", "O forro do canal afunda em reentrâncias, que parecem glândulas e fazem muco.", "siuCervix"], [
      scene(95e-6, "Células que fazem muco", "Altas e cheias de muco, com o núcleo no fundo. O muco fecha o canal do colo.", "Perto da ovulação ele fica mais fino e deixa o espermatozoide passar.", "teachmeCervix", async () => (await cells()).epitelio("endocervice")),
      ...factory("muco"),
    ], 0.22)(o),
  vagina: tube("Vagina", "vagina", ["Parede da vagina", "Um canal de músculo que estica. O forro tem muitas camadas de células e faz pregas, que se abrem.", "Não há glândulas aqui: o muco que umedece vem do colo do útero.", "teachmeVagina"], [
    scene(115e-6, "Revestimento em camadas", "Muitas camadas de células, uma sobre a outra. As da superfície se gastam e soltam, e as do fundo repõem.", "Os grãozinhos dentro das células são glicogênio, um estoque de açúcar.", "siuCervix", async () => (await cells()).camadas("escamoso")),
    scene(2.8e-6, "Grãos de glicogênio", "É açúcar guardado. As células da superfície ficam cheias dele.", "Cada grão é uma bola de glicoses, presas umas nas outras.", "siuCervix", async () => (await inner()).glicogenio()),
    scene(34e-9, "Glicogênio", "Uma bola de glicoses presas em ramos. Cabem até 10 mil em cada uma.", "É pelas pontas dos ramos, do lado de fora, que as glicoses se soltam.", "pdbGlycogen", async () => (await giant()).arvore()),
    ...looseSugar,
  ]),

  ovario: () => measured("Ovário", startFor(17e-3, 0.2, 276e-6), early(open), [
    step("Ovário em corte", "Aqui ficam os óvulos. Cada um está dentro de uma bolsinha de células, o folículo, que cresce e se enche de líquido.", "O amarelo é o corpo lúteo: o que sobra do folículo que já soltou o óvulo. Ele faz progesterona.", "seerOvaries", async () => (await womb()).ovario(), 0.2),
    scene(230e-6, "Folículo", "No meio está o óvulo. Em volta dele, as células da granulosa, que fazem estrogênio.", "A faixa clara colada no óvulo é a zona pelúcida, uma capa que ele mesmo fabrica.", "leedsFollicle", async () => (await womb()).foliculoOvario()),
    ...dna("Dentro do núcleo do óvulo", "Aqui fica o DNA, enrolado em proteínas. O óvulo pronto leva só metade: 23 cromossomos.", "nhgriMeiosis"),
  ]),
  mama: () => measured("Lobo da mama", 12e-3, open, [
    step("Lobo da mama em corte", "Fora da amamentação há poucos cachos de células. Quase tudo é tecido firme e gordura.", "Na gravidez e na amamentação os cachos crescem e se multiplicam.", "siuMammary", async () => (await womb()).mama(), 0.3),
    quilt("Cacho que faz leite", "Na amamentação, as células ficam em roda e soltam o leite no meio, com gotas de gordura.", "Por fora, há células que apertam o cacho e empurram o leite para o ducto.", "siuMammary", "mama"),
    ...factory("leite"),
  ]),
  gorduraMama: lump("Gordura da mama", "gordura", ["Gordura da mama", "É a gordura que dá o tamanho e a forma da mama.", "Cada bolinha amarela é uma célula. As paredes claras separam a gordura em gomos.", "seerBreast"], [
    scene(145e-6, "Célula de gordura", "Quase toda a célula é uma gota só. O núcleo fica espremido na beirada.", "Ela guarda energia para depois e ajuda a manter o calor do corpo.", "siuConnective", async () => (await organs()).adipocito()),
    ...lipids,
  ]),
  placenta: ({ name }) => {
    const part = /basal/i.test(name) ? "mae" : /vessels/i.test(name) ? "vasos" : "bebe", [title, text, look, source] = ({
      bebe: ["Placenta, lado do bebê", "Desta placa saem árvores de raminhos, as vilosidades. Elas ficam mergulhadas no sangue da mãe.", "Os dois sangues passam bem perto um do outro, mas não se misturam.", "clevelandPlacenta"],
      mae: ["Placenta, lado da mãe", "É a parte presa no útero. As artérias da mãe se abrem aqui e enchem de sangue o espaço entre as vilosidades.", "O sangue dela corre solto, sem vaso, em volta dos raminhos.", "digitalPlacenta"],
      vasos: ["Vasos da placenta", "Correm por cima da placenta e entram nas vilosidades. São do bebê e se juntam no cordão.", "O sangue da mãe fica do lado de fora dos raminhos. Os dois não se misturam.", "clevelandPlacenta"],
    } satisfies Record<string, Words>)[part];
    return measured("Placenta", startFor(24e-3, 0.2, 142e-6), early(open), [
      step(title, text, look, source, async () => (await bond()).placenta(part), 0.2),
      scene(118e-6, "Vilosidade", "Dentro dela correm os capilares do bebê, os vasos de sangue mais finos. Do lado de fora, solto, passa o sangue da mãe.", "A capa rosa é uma célula só, enorme e com muitos núcleos. É ela que encosta no sangue da mãe.", "siuPlacenta", async () => (await bond()).vilosidade()),
      scene(3.4e-6, "Entre a mãe e o bebê", "O oxigênio atravessa a capa da vilosidade e a parede do capilar. O gás carbônico faz o caminho contrário.", "As dobrinhas em pé aumentam a área que toca o sangue da mãe.", "columbiaPlacenta", async () => (await inner()).barreira("placenta")),
      ...sized(infant(bright).slice(2), [46e-9, 2.3e-9]),
    ]);
  },
  cordao: () => measured("Cordão umbilical", startFor(18e-3, 0.2, 132e-6), early(tubes), [
    step("Cordão umbilical em corte", "São três vasos enrolados. A veia traz da placenta o sangue com oxigênio, e as duas artérias levam de volta o sangue já usado.", "A geleia em volta segura e protege os vasos.", "clevelandCord", async () => (await bond()).cordao(), 0.2),
    scene(110e-6, "Dentro da geleia", "É a geleia de Wharton: um gel com poucas células, de braços compridos, e fibras de colágeno.", "Ela não deixa os vasos serem apertados ou dobrados quando o bebê se mexe.", "mdpiCord", async () => (await bond()).geleiaCordao()),
    scene(2.6e-6, "O que segura a água", "Entre as fibras há fios de ácido hialurônico. Eles prendem muita água e formam o gel.", "Os fios amarelos são o ácido hialurônico.", "mdpiCord", async () => (await inner()).geleia("vitreo")),
    ...hyaluronan,
  ], { grain: true }),
  amnio: () => leaf("Âmnio", "amnio", ["Âmnio em corte", "Uma folha fina, forte e quase transparente. É a camada de dentro da bolsa que guarda o líquido e o bebê.", "O líquido amortece os trancos e deixa o bebê se mexer.", "clevelandAmnion"], [
    scene(70e-6, "Células do âmnio", "Uma camada só de células, virada para o líquido.", "Embaixo há tecido firme, sem nenhum vaso de sangue.", "columbiaPlacenta", async () => (await cells()).epitelio("amnio")),
    sealed, ...membrane,
  ], { first: 9e-3, at: 0.46 }),
  arteriaUmbilical: ({ radius }) => {
    const r = Math.min(2.5e-3, Math.max(0.8e-3, radius));
    return { tissue: "Artéria umbilical", grain: true, marks: vesselMarks(r), track: tubes, steps: [
      step("Artéria do cordão por dentro", "Leva para a placenta o sangue que o bebê já usou, com pouco oxigênio.", "São duas, enroladas junto com a veia.", "clevelandCord", async () => (await blood()).vaso("arteria", r, { poor: true }), 0.34), ...infant(dark),
    ] };
  },
  veiaUmbilical: ({ radius }) => {
    const r = Math.min(3.5e-3, Math.max(1e-3, radius));
    return { tissue: "Veia umbilical", grain: true, marks: vesselMarks(r), track: tubes, steps: [
      step("Veia do cordão por dentro", "Traz da placenta, para o bebê, o sangue cheio de oxigênio e nutrientes.", "É uma só. Repare que aqui quem traz o oxigênio é a veia.", "clevelandCord", async () => (await blood()).vaso("veia", r, { poor: false, valve: false }), 0.34), ...infant(bright),
    ] };
  },

  // ---- Músculo, tendão e membranas
  liso: ({ name }) => leaf("Músculo liso", "liso", /sphincter/i.test(name) ? ["Anel de músculo", "É uma válvula de músculo liso. Controla a porta por onde a bile e o suco do pâncreas entram no intestino.", "Quando os nervos mandam, o anel relaxa e a porta abre.", "teachmeBile"] : ["Faixa de músculo do cólon", "Uma das três tênias: fitas de músculo liso que correm ao longo do intestino grosso.", "Elas ficam sempre um pouco apertadas, e é isso que forma os gomos do cólon.", "openstaxIntestines"], smoothMuscle),
  tendao: ({ name }) => measured("Tendão ou ligamento", 12e-3, side, [
    /(extensor|flexor|fibular) retinaculum/i.test(name)
      ? step("Faixa que segura os tendões", "Uma faixa grossa de colágeno. Ela mantém os tendões no lugar quando a mão ou o pé se mexe.", "As capas claras entre os feixes levam os vasos e os nervos.", "openstaxAppendicularMuscles", async () => (await muscle()).fasciculo("tendao"), 0.36)
      : step("Feixes de colágeno", "Cordas de colágeno, todas na mesma direção. O tendão prende o músculo no osso; o ligamento prende osso com osso.", "As capas claras entre os feixes levam os vasos e os nervos.", "openstaxConnective", async () => (await muscle()).fasciculo("tendao"), 0.36),
    /tendon\b/i.test(name) && !/ligament|retinaculum/i.test(name)
      ? fibroblast("Célula do tendão", "O fibroblasto fica espremido entre as cordas. É ele que fabrica o colágeno.", "Quase tudo é corda, e há poucas células.", "openstaxConnective", "tendao")
      : scene(95e-6, "Célula entre as cordas", "O fibroblasto fica espremido entre as cordas. É ele que fabrica o colágeno.", "Quase tudo é corda, e há poucas células.", "openstaxConnective", async () => (await organs()).tenocito("tendao", "Fibroblasto")),
    ...ropes(),
  ], { grain: true }),
  folha: ({ name }) => {
    if (/tympanic membrane/i.test(name)) return leaf("Membrana do tímpano", "timpano", ["Membrana do tímpano", "Fina e com 9 a 10 milímetros de largura. Ela vibra com o som e passa o movimento ao martelo.", "São três camadas: pele por fora, fibras no meio e mucosa por dentro.", "unmcEar"], [
      fibroblast("Célula entre as fibras", "O fibroblasto fica espremido entre as fibras. É ele que fabrica o colágeno.", "Umas fibras saem do meio para a beirada; outras dão a volta. Juntas, deixam a membrana firme.", "openstaxConnective"), ...ropes(),
    ], { first: 9e-3, at: 0.46 });
    if (/falx|tentorium|dura/i.test(name)) return leaf("Dura-máter", "dura", ["Dura-máter em corte", "A capa mais de fora do cérebro e da medula espinal. É grossa e forte: o nome quer dizer mãe dura.", "É quase toda de colágeno, e os vasos passam por dentro dela.", "openstaxCnsCirculation"], [
      fibroblast("Célula da dura-máter", "O fibroblasto fica espremido entre as fibras. É ele que fabrica o colágeno.", "As fibras mudam de direção de uma folha para a outra: assim ela aguenta puxões de vários lados.", "openstaxConnective"), ...ropes(),
    ]);
    if (/suspensory ligaments/i.test(name)) return leaf("Ligamento da mama", "fascia", ["Ligamento suspensor da mama", "Faixas de colágeno que vão da pele até o músculo do peito. São elas que sustentam a mama.", "Quase tudo são fibras, e as células são poucas.", "seerBreast"], [
      fibroblast("Célula entre as fibras", "O fibroblasto fica espremido entre as fibras. É ele que fabrica o colágeno.", "As fibras cruzadas aguentam puxões de vários lados.", "openstaxConnective"), ...ropes(),
    ]);
    if (/tarsus/i.test(name)) return leaf("Tarso da pálpebra", "fascia", ["Tarso da pálpebra", "Uma placa firme de colágeno que reforça a pálpebra. As glândulas dela soltam uma gordura, e assim a lágrima demora mais a secar.", "Quase tudo são fibras, e as células são poucas.", "siuEye"], [
      fibroblast("Célula entre as fibras", "O fibroblasto fica espremido entre as fibras. É ele que fabrica o colágeno.", "As fibras cruzadas aguentam puxões de vários lados.", "openstaxConnective"), ...ropes(),
    ]);
    return leaf("Fáscia ou aponeurose", "fascia", ["Folhas de colágeno", "A fáscia embrulha e separa os músculos. A aponeurose é um tendão em forma de folha.", "As fibras de cada folha correm num sentido; na seguinte, em outro.", "openstaxMuscle"], [
      fibroblast("Célula entre as folhas", "O fibroblasto fica espremido entre as fibras. É ele que fabrica o colágeno.", "As folhas cruzadas aguentam puxões de vários lados.", "openstaxConnective"), ...ropes(),
    ]);
  },
  valva: () => leaf("Valva do coração", "valva", ["Folheto da valva", "Uma portinha fina que deixa o sangue ir e não deixa voltar.", "Por fora, o mesmo forro liso do coração. Por dentro, um miolo firme de tecido conjuntivo.", "openstaxHeart"], [
    fibroblast("Célula da valva", "O fibroblasto fica espremido entre as fibras. É ele que fabrica o colágeno.", "As fibras cruzadas deixam a portinha fina e forte ao mesmo tempo.", "openstaxConnective"), ...ropes(),
  ]),
  sinovia: ({ name }) => leaf("Membrana sinovial", "sinovia", /sheath/i.test(name) ? ["Bainha do tendão", "Um tubo com líquido em volta do tendão, nos lugares onde ele passa por uma articulação.", "O líquido fica entre as duas paredes e deixa o tendão deslizar.", "openstaxJoints"]
    : /bursa/i.test(name) ? ["Bolsa sinovial", "Um saquinho com líquido entre o osso e o que passa por cima dele: pele, músculo ou tendão.", "Sem ela, uma parte rasparia na outra a cada movimento.", "openstaxJoints"] : ["Membrana sinovial", "Forra a articulação por dentro e faz o líquido que deixa os ossos deslizarem.", "O líquido também alimenta a cartilagem, que não tem vasos.", "openstaxJoints"], [
    scene(95e-6, "Células da sinóvia", "Ficam na beirada, soltas, sem formar um forro fechado. Colocam ácido hialurônico no líquido.", "A água do líquido vem dos capilares, os vasos de sangue mais finos, que passam bem perto.", "siuSkeleton", async () => (await special()).sinoviocitos()),
    scene(2.6e-6, "Líquido que lubrifica", "Água que veio do sangue, engrossada por fios de ácido hialurônico.", "É esse líquido grosso e escorregadio que diminui o atrito.", "siuSkeleton", async () => (await inner()).geleia("sinovia")),
    ...hyaluronan,
  ]),

  // ---- Nervos e cérebro
  ganglio: () => leaf("Gânglio", "ganglio", ["Gânglio em corte", "Um grupo de corpos de neurônios fora do cérebro e da medula espinal.", "As bolas maiores são os corpos dos neurônios. Entre elas passam feixes de fios.", "openstaxPns"], [
    scene(120e-6, "Neurônio do gânglio", "O corpo do neurônio, cercado por pequenas células que cuidam dele, as satélites.", "Os grumos dentro dele são as fábricas de proteína.", "openstaxNervousTissue", async () => (await special()).neuronioGanglio()),
    ...factory("neuronio"),
  ]),
  branca: ({ name }) => leaf("Substância branca", "branca", /optic nerve/i.test(name) ? ["Nervo óptico em corte", "Leva para o cérebro o que o olho vê. É uma extensão do próprio cérebro, e por isso é feito como ele.", "Cada fio vem de um neurônio da retina.", "siuEye"] : ["Substância branca em corte", "Feixes de fios que levam recados de uma parte a outra do cérebro e da medula espinal. É branca por causa da mielina, que é gordura.", "Aqui não há corpos de neurônios, só os fios deles e as células de apoio.", "openstaxNervousTissue"], [
    scene(110e-6, "Fios com mielina", "No cérebro e na medula espinal, quem faz a mielina é o oligodendrócito. Uma célula só cuida de vários fios.", "O sinal pula de um intervalo para o outro. No corpo os fios são bem mais finos, e os intervalos, mais distantes.", "openstaxNervousTissue", async () => (await nerve()).axonios(true)),
    ...sized([{ ...signal[0], build: async () => (await nerve()).no(true) }, ...signal.slice(1)], [3.4e-6, 42e-9, 1.5e-9]),
  ]),
  ependima: () => leaf("Parede do ventrículo", "ependima", ["Parede do ventrículo", "Os ventrículos e os canais que os ligam são espaços dentro do cérebro e da medula espinal, cheios de líquor.", "Uma fila de células separa o líquor do tecido nervoso.", "openstaxCnsCirculation"], [
    scene(95e-6, "Células do epêndima", "Uma camada só de células, com cílios que ajudam o líquor a andar.", "Elas ficam bem juntas, quase sem espaço entre uma e outra.", "openstaxNervousTissue", async () => (await cells()).epitelio("ependima")),
    ...sweep,
  ]),
  plexo: () => leaf("Plexo corioideo", "plexo", ["Plexo corioideo", "Tufos de capilares, os vasos de sangue mais finos, cobertos de células, dentro dos ventrículos. É aqui que nasce o líquor.", "O líquor corre em volta do cérebro e da medula espinal e depois volta para o sangue.", "openstaxCnsCirculation"], [
    scene(95e-6, "Células que fazem o líquor", "Elas filtram o sangue do capilar. O que passa vira líquor.", "O líquor é quase só água, com sais e moléculas pequenas.", "openstaxNervousTissue", async () => (await cells()).epitelio("plexo")),
    brush("A ponta da célula, virada para o líquido, tem dobrinhas na membrana. Mais membrana é mais área para o líquido passar.", "openstaxMembrane"), ...water,
  ]),

  // ---- Olho
  cornea: () => leaf("Córnea", "cornea", ["Córnea em corte", "A janela do olho. É transparente, sem vasos, e ajuda a focar a luz.", "Por fora há poucas camadas de células. O resto é colágeno muito bem arrumado.", "siuEye"], [
    fibroblast("Célula da córnea", "Fica espremida entre as folhas de colágeno. É um tipo de fibroblasto, a célula que faz o colágeno.", "As fibras de uma folha correm todas no mesmo sentido; na folha seguinte, em outro.", "siuEye"), ...ropes("cornea"),
  ], { first: 9e-3, at: 0.46 }),
  esclera: () => leaf("Esclera", "esclera", ["Esclera em corte", "O branco do olho: uma parede de colágeno, que dá a forma e protege.", "Por dentro dela vêm a coroide, cheia de vasos, e a retina, que percebe a luz.", "openstaxSenses"], [
    fibroblast("Célula da esclera", "O fibroblasto fica espremido entre as fibras. É ele que fabrica o colágeno.", "Na córnea as fibras são bem arrumadas. Aqui a arrumação é menos regular, e a parede fica branca.", "siuEye"), ...ropes(),
  ]),
  iris: () => leaf("Íris", "iris", ["Íris em corte", "A parte colorida do olho. O músculo dela fecha a pupila na luz forte e abre no escuro.", "A pupila é só o buraco no meio, por onde a luz entra.", "openstaxSenses"], smoothMuscle, { first: 9e-3, at: 0.42 }),
  // Os fios correm de lado na tela em todas as escalas, do músculo (à esquerda) até a lente (à direita).
  zonula: () => leaf("Fios do cristalino", "zonula", ["Fios que seguram a lente", "Muitos fios finos prendem a beirada da lente ao músculo que fica em volta dela.", "Músculo solto: os fios esticam a lente, para ver longe. Músculo apertado: os fios afrouxam, para ver perto.", "siuEye"], [
    scene(62e-6, "Um fio é um feixe", "Cada fio junta muitos fiozinhos, todos na mesma direção.", "Quem faz a força é o músculo. O fio só leva o puxão até a lente.", "medlineFibrillin", async () => (await special()).fibraZonular()),
    scene(0.66e-6, "Fiozinhos de fibrilina", "Cada um tem de 10 a 12 milionésimos de milímetro de largura. É feito de uma proteína, a fibrilina.", "Na síndrome de Marfan a fibrilina vem com defeito, e a lente costuma sair do lugar.", "uniprotFibrillin", async () => (await inner()).microfibrilas()),
    scene(36e-9, "Fibrilina", "Uma proteína comprida, feita de dezenas de pedaços parecidos, em fila, como contas.", "Muitos desses pedaços seguram um cálcio.", "uniprotFibrillin", async () => (await giant()).fibrilina()),
    scene(2.4e-9, "Ponte de enxofre", "Dois enxofres se ligam e amarram um trecho da cadeia no outro. É o que mantém cada conta dobrada.", "É uma ligação forte: os dois átomos dividem elétrons.", "openstaxOrganic", async () => (await mol()).dissulfeto("fita")),
    atom("S"),
  ], { at: 0.4, track: [[0, 0, 0.12], [0.32, 0.95, 0.24], [1, 1.12, 0.26], [6, 1.12, 0.3]] }),
  cristalino: () => leaf("Cristalino", "cristalino", ["Cristalino em corte", "A lente do olho. Ela muda de forma para focar de perto e de longe.", "Na frente há uma fila de células; o resto são células muito compridas, as fibras.", "siuEye"], [
    scene(85e-6, "Fibras do cristalino", "São células esticadas como fitas, cheias de proteína e muito bem arrumadas.", "Quanto menos bagunça, menos a luz se espalha: por isso a lente é transparente.", "siuEye", async () => (await special()).fibrasCristalino()),
    scene(2.5e-6, "Dentro da fibra", "Quase só proteína, bem apertada e por igual, como um vidro.", "A linha escura é o encontro de duas fibras vizinhas.", "pdbCrystallin", async () => (await inner()).cristalinoDentro()),
    scene(26e-9, "Cristalina", "A proteína do cristalino. Ela precisa durar a vida toda.", "Com a idade ela se estraga e forma grumos, que deixam a lente turva: é a catarata.", "pdbCrystallin", async () => (await giant()).cristalina()),
    scene(2.4e-9, "Folha de proteína", "Aqui a fila de aminoácidos vai e volta, lado a lado, como uma folha dobrada.", "As linhas tracejadas são pontes de hidrogênio, que seguram um trecho no outro.", "openstaxOrganic", async () => (await atoms()).folha()),
    atom("C"),
  ], { first: 9e-3, at: 0.46 }),
  retina: () => leaf("Retina", "retina", ["Retina em corte", "O filme da câmera: camadas de neurônios que transformam a luz em sinal.", "Quem percebe a luz fica no fundo. Ela atravessa as outras camadas para chegar lá.", "siuEye"], [
    scene(125e-6, "Cones e bastonetes", "Os bastonetes enxergam no escuro, sem cor. Os cones precisam de mais luz e mostram as cores.", "A ponta de cada um é uma pilha de dobras de membrana, cheia de pigmento.", "siuEye", async () => (await special()).fotorreceptores()),
    scene(2.8e-6, "Pilha de discos", "Dentro do bastonete há uma pilha de discos de membrana. É neles que a luz é percebida.", "Cada disco está cheio de rodopsina, o pigmento.", "openstaxSenses", async () => (await inner()).discos()),
    scene(18e-9, "Rodopsina", "A proteína que sente a luz. No meio dela fica o retinal, uma molécula pequena.", "Quando a luz bate, o retinal muda de forma e empurra a proteína. É o começo da visão.", "pdbRhodopsin", async () => (await giant()).rodopsina()),
    scene(2.3e-9, "Retinal", "Uma molécula torta que fica reta quando a luz bate.", "Só uma ligação gira. Esse movimento minúsculo é o primeiro passo para enxergar.", "pdbRhodopsin", async () => (await mol()).retinal()),
    atom("C"),
  ], { first: 7e-3, at: 0.56 }),
  vitreo: () => leaf("Humor vítreo", "vitreo", ["Humor vítreo", "O gel transparente que enche o fundo do olho, atrás do cristalino.", "Não tem vasos e quase não tem células. Assim, nada atrapalha a luz.", "moranVitreous"], [
    scene(105e-6, "Dentro do gel", "Cerca de 99% é água. O resto são fibras bem finas de colágeno e ácido hialurônico.", "As fibras são tão finas e espalhadas que a luz passa entre elas.", "moranVitreous", async () => (await special()).liquido("vitreo")),
    scene(2.6e-6, "O que segura a água", "Fibras de colágeno e, entre elas, fios de ácido hialurônico.", "O ácido hialurônico deixa o vítreo mais grosso que a água.", "moranVitreous", async () => (await inner()).geleia("vitreo")),
    ...hyaluronan,
  ]),
  humor: () => leaf("Humor aquoso", "humor", ["Humor aquoso", "O líquido claro que enche a frente do olho, entre a córnea e o cristalino.", "Ele leva nutrientes para a córnea, que não tem vasos.", "siuEye"], [
    scene(105e-6, "Dentro do líquido", "Ao contrário do vítreo, aqui não há fibras. É um líquido aguado, que vive sendo trocado.", "Ele nasce atrás da íris, passa pela pupila e escoa na beirada da córnea.", "siuEye", async () => (await special()).liquido("humor")),
    scene(2.6e-6, "Água com coisas dissolvidas", "Quase tudo é água. As poucas moléculas soltas nela alimentam a córnea.", "Se ele escoa menos do que nasce, a pressão do olho sobe. Isso pode levar ao glaucoma.", "siuEye", async () => (await inner()).geleia("humor")),
    scene(14e-9, "Moléculas de água", "Aqui já dá para ver a água uma por uma, sempre em movimento.", "Cada molécula tem um lado positivo e um negativo, e puxa as vizinhas.", "openstaxInorganic", async () => (await giant()).aguaDoOlho()),
    ...plainWater,
  ]),

  // ---- Dente, pelo e unha
  esmalte: () => leaf("Dente", "dente", ["Dente em corte", "Por fora o esmalte, a substância mais dura do corpo. Depois a dentina, parecida com osso.", "No meio fica a polpa, com nervos e vasos.", "openstaxEsophagus"], [
    scene(85e-6, "Prismas do esmalte", "Colunas finas de mineral, lado a lado. Vão da dentina até perto da superfície.", "Cada uma tem cerca de 5 milésimos de milímetro de largura.", "elsevierEnamel", async () => (await special()).prismas()),
    scene(2.2e-6, "Cristais do prisma", "Cada coluna é um feixe de cristais compridos e bem juntos.", "Entre uma coluna e outra o cristal é o mesmo, só muda a direção.", "elsevierEnamel", async () => (await inner()).cristais()),
    scene(46e-9, "Pontas dos cristais", "De perto, cada cristal é feito de átomos em fileiras que se repetem.", "É essa arrumação certinha que faz dele um cristal.", "elsevierEnamel", async () => (await giant()).rede()),
    scene(2.3e-9, "Hidroxiapatita", "Cálcio, fosfato e hidroxila. É o mesmo mineral que endurece o osso.", "O ácido das bactérias desgasta esse cristal: é assim que a cárie começa.", "openstaxEsophagus", async () => (await mol()).apatita()),
    atom("CA"),
  ], { first: 16e-3, at: 0.3 }),
  pelo: () => measured("Pelo", 5e-3, open, [
    step("Fio de pelo", "A parte que se vê é célula morta, cheia de queratina. A parte viva fica no fundo da pele.", "O pelo da cabeça cresce cerca de um terço de milímetro por dia.", "openstaxSkinAccessories", async () => (await sheets()).pelos(), 0.62),
    scene(105e-6, "Fio por dentro", "Três camadas: a medula no meio, o córtex em volta e, por fora, a cutícula, de células bem duras.", "Nem todo fio tem medula. A cor vem da melanina, os grãos escuros.", "openstaxSkinAccessories", async () => (await special()).cabelo()),
    ...sized(nailed, [4.4e-6, 74e-9, 2.4e-9]),
  ]),
  unha: ({ name }) => leaf("Unha", "unha", /perionyx/i.test(name) ? ["Pele em volta da unha", "A pele dobra sobre as beiradas da placa e ajuda a segurá-la no lugar.", "A placa é de células mortas e duras, sobre um leito vivo e cheio de vasos.", "openstaxSkinAccessories"] : ["Unha em corte", "Uma placa de células mortas, bem apertadas, sobre um leito vivo.", "O leito é cheio de vasos. É por isso que a unha parece rosada.", "openstaxSkinAccessories"], [
    scene(130e-6, "Placa e leito", "Por fora, células mortas e duras. Por dentro, a pele viva que segura a unha.", "As células novas nascem na raiz da unha e empurram a placa para a frente.", "openstaxSkinAccessories", async () => (await skin()).epiderme("unha")),
    ...sized(nailed, [4.4e-6, 74e-9, 2.4e-9]),
  ], { at: 0.36 }),
} satisfies Partial<Record<Kind, Recipe>>;
