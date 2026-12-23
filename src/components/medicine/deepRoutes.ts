import type { LayerId } from "./atlasLayers";
import { kindOf, plainName, type Kind } from "./deepKinds";
import type { Kit } from "./deepKit";
import type { Look } from "./deepStage";

/** Uma parada do zoom: o que se vê, em palavras simples, o que reparar e de onde veio. */
export type DeepStep = { title: string; text: string; look: string; source: string; build: () => Kit | Promise<Kit>; /** Onde parar dentro desta escala (0 a 1). */ at?: number };
/** Do tecido ao átomo: `marks` são as alturas reais (em metros) que cabem na tela em cada passagem. */
export type DeepRoute = { key: string; kind: Kind; tissue: string; marks: number[]; track: Look; steps: DeepStep[]; /** A cena acompanha a direção da peça no corpo (fibras, vasos, nervos). */ grain?: boolean };

const muscle = () => import("./deepMuscle"), blood = () => import("./deepBlood"), fibre = () => import("./deepFibre"), skin = () => import("./deepSkin");
const nerve = () => import("./deepNerve"), brain = () => import("./deepBrain"), heart = () => import("./deepHeart"), mol = () => import("./deepMolecules"), atoms = () => import("./deepAtoms");

const step = (title: string, text: string, look: string, source: string, build: DeepStep["build"], at?: number): DeepStep => ({ title, text, look, source, build, at });
const tale: Record<string, [name: string, text: string, source: string]> = {
  H: ["hidrogênio", "O mais simples de todos: 1 próton no núcleo e 1 elétron em volta.", "openstaxAtoms"],
  C: ["carbono", "6 prótons no núcleo e 6 elétrons em volta. Ele se liga a até 4 vizinhos e por isso monta moléculas grandes.", "openstaxOrganic"],
  N: ["nitrogênio", "7 prótons. Está em todas as proteínas e no DNA.", "openstaxOrganic"],
  O: ["oxigênio", "8 prótons. É o elemento mais abundante do corpo.", "openstaxAtoms"],
  NA: ["sódio", "11 prótons. Perdeu 1 elétron e ficou com carga positiva: é essa carga que carrega o sinal.", "openstaxBonds"],
  P: ["fósforo", "15 prótons. Com 4 oxigênios forma o fosfato, que está na membrana, no DNA e no ATP.", "openstaxOrganic"],
  S: ["enxofre", "16 prótons. Dois enxofres vizinhos se ligam e amarram uma parte da proteína na outra.", "openstaxOrganic"],
  CL: ["cloro", "17 prótons. Ganhou 1 elétron e ficou com carga negativa.", "openstaxBonds"],
  CA: ["cálcio", "20 prótons. O corpo não fabrica: o cálcio do osso é o mesmo que veio da comida.", "openstaxAtoms"],
  FE: ["ferro", "26 prótons. Cada ferro da hemoglobina segura uma molécula de oxigênio.", "openstaxErythrocytes"],
  I: ["iodo", "53 prótons. Vem da comida, e sem ele a tireoide não fabrica os hormônios.", "openstaxThyroid"],
};
/** Fim da viagem. O núcleo é desenhado bem maior do que é, e o texto avisa. */
const atom = (e: string) => step("Átomo de " + tale[e][0], tale[e][1], "Os pontos são lugares onde os elétrons podem estar. O núcleo está aumentado: de verdade é cerca de 100 mil vezes menor que o átomo.", tale[e][2], async () => (await atoms()).atomo(e));

const helix = step("Hélice de proteína", "Proteína é uma fila de aminoácidos, que se dobra. Aqui a fila se enrola como uma mola.", "As linhas tracejadas são pontes de hidrogênio: fracas sozinhas, juntas seguram a mola. Este trecho foi medido na hemoglobina humana.", "openstaxOrganic", async () => (await atoms()).helice());
const contract: DeepStep[] = [
  step("Sarcômero", "É a peça que contrai. Os fios finos deslizam por entre os grossos e o músculo encurta.", "Os fios não encolhem. Só deslizam e aproximam os discos Z.", "openstaxMuscleContraction", async () => (await muscle()).sarcomero()),
  step("Actina e miosina", "A cabeça da miosina prende na actina, puxa e solta. Cada volta gasta um ATP.", "O cálcio prende na troponina e o fio de tropomiosina sai da frente. Só aí a miosina consegue agarrar.", "openstaxMuscleContraction", async () => (await muscle()).actinaMiosina()),
  helix, atom("C"),
];
const collagen = step("Corda de colágeno por dentro", "Três cadeias enroladas numa só. A cada três peças, uma é glicina, a única que cabe no meio.", "As pontes de hidrogênio amarram uma cadeia na outra.", "pdbCollagen", async () => (await mol()).triplaHelice());

const bright: DeepStep[] = [
  step("Sangue", "Quase metade do sangue são células, e quase todas são hemácias. O resto é plasma, um líquido claro.", "Procure os leucócitos, maiores e com núcleo, no meio das hemácias.", "openstaxBlood", async () => (await blood()).sangue("arteria")),
  step("Dentro da hemácia", "Ela não tem núcleo. É um saco flexível cheio de hemoglobina.", "Embaixo da membrana há uma rede de espectrina, que deixa a célula dobrar e voltar à forma.", "openstaxErythrocytes", async () => (await blood()).hemacia("arteria"), 0.45),
  step("Hemoglobina", "Quatro cadeias de proteína. Cada uma segura um heme, e cada heme leva um oxigênio.", "Um oxigênio (O₂) são dois átomos juntos. Cabem quatro em cada hemoglobina.", "openstaxErythrocytes", async () => (await blood()).hemoglobina("arteria"), 0.55),
  step("Heme", "Um anel com um ferro no meio. O oxigênio prende no ferro no pulmão e solta onde está faltando.", "Com oxigênio, o heme fica vermelho-vivo.", "openstaxErythrocytes", async () => (await blood()).heme("arteria")),
  atom("FE"),
];
const dark: DeepStep[] = [
  step("Sangue", "Este sangue já entregou boa parte do oxigênio. Por isso é vermelho mais escuro, nunca azul.", "Procure os leucócitos, maiores e com núcleo, no meio das hemácias.", "openstaxErythrocytes", async () => (await blood()).sangue("veia")),
  step("Dentro da hemácia", "Ela não tem núcleo. É um saco flexível cheio de hemoglobina.", "Embaixo da membrana há uma rede de espectrina, que deixa a célula dobrar e voltar à forma.", "openstaxErythrocytes", async () => (await blood()).hemacia("veia"), 0.45),
  step("Hemoglobina", "Quatro cadeias de proteína, cada uma com um heme. Aqui há menos oxigênio preso.", "Sem oxigênio, a forma da molécula muda um pouco e a cor escurece.", "pdbHemoglobin", async () => (await blood()).hemoglobina("veia"), 0.55),
  step("Heme", "Um anel com um ferro no meio. O oxigênio já saiu para o tecido.", "O ferro fica livre até o sangue passar de novo pelo pulmão.", "openstaxErythrocytes", async () => (await blood()).heme("veia")),
  atom("FE"),
];
const signal: DeepStep[] = [
  step("Intervalo da mielina", "É o nó de Ranvier: um trecho sem capa, cheio de portas para o sódio.", "O sinal pula de um intervalo para o outro, e por isso corre mais.", "openstaxActionPotential", async () => (await nerve()).no()),
  step("Canal de sódio", "Uma porta na membrana. Abre com a mudança de voltagem e o sódio entra. Essa entrada é o sinal do nervo.", "A membrana tem duas camadas de fosfolipídios. O sódio só passa pela porta.", "pdbSodiumChannel", async () => (await nerve()).canal("sodio")),
  step("Sódio na água", "O sódio anda cercado de água. O oxigênio da água, um pouco negativo, vira para ele.", "Isso é o que acontece quando o sal se dissolve.", "openstaxInorganic", async () => (await mol()).sodio()),
  atom("NA"),
];
const talk: DeepStep[] = [
  step("Sinapse", "O contato entre dois neurônios. O sinal chega, as bolsinhas se abrem e soltam o neurotransmissor.", "Entre os dois há um espaço vazio: o recado atravessa como substância química.", "openstaxSynapse", async () => (await brain()).sinapse()),
  step("Receptor de glutamato", "O glutamato encaixa, a porta abre e o sódio entra. O segundo neurônio fica mais perto de disparar.", "Chave e fechadura: só abre com o neurotransmissor certo.", "openstaxSynapse", async () => (await brain()).fenda()),
  step("Glutamato", "O neurotransmissor que mais excita os neurônios. É também um dos aminoácidos das proteínas.", "Repare na ponta com dois oxigênios: é o grupo ácido.", "openstaxSynapse", async () => (await mol()).glutamato()),
  atom("N"),
];
const dead: DeepStep[] = [
  step("Célula morta da pele", "Achatada, sem núcleo e cheia de queratina. Entre uma e outra há gordura, que barra a água.", "É como um muro: as células são os tijolos e a gordura é a massa.", "openstaxSkinLayers", async () => (await skin()).corneocito()),
  step("Fios de queratina", "Cadeias de proteína enroladas umas nas outras, como uma corda. É o que deixa pele, pelo e unha resistentes.", "Cada corda é feita de hélices, e elas são presas por pontes de enxofre.", "openstaxSkinAccessories", async () => (await skin()).queratina()),
  step("Ponte de enxofre", "Dois enxofres vizinhos se ligam e amarram uma cadeia na outra.", "É uma ligação forte: os dois átomos dividem elétrons.", "openstaxOrganic", async () => (await mol()).dissulfeto()),
  atom("S"),
];

const side: Look = [[0, 0, 0.12], [0.55, 0.75, 0.35], [6, 0.75, 0.35]];
const tubes: Look = [[0, 0, 0.1], [0.5, 0.52, 0.25], [1.4, 0.6, 0.3], [6, 0.7, 0.32]];
/** O corte abre logo e a câmera vira para ele: para ver as camadas inteiras. */
const open: Look = [[0, 0, 0.12], [0.32, 0.72, 0.3], [6, 0.75, 0.35]];
const muscleMarks = [12e-3, 130e-6, 3.2e-6, 45e-9, 2.6e-9, 0.35e-9, 0.05e-9];
const boneMarks = [12e-3, 90e-6, 6e-6, 90e-9, 3e-9, 0.5e-9, 0.06e-9];
const gelMarks = [12e-3, 90e-6, 4e-6, 120e-9, 4e-9, 0.5e-9, 0.06e-9];
const skinMarks = [12e-3, 150e-6, 5.5e-6, 90e-9, 3e-9, 0.5e-9, 0.05e-9];
const brainMarks = [12e-3, 140e-6, 3e-6, 50e-9, 2.4e-9, 0.5e-9, 0.05e-9];
const vesselMarks = (r: number) => [14 * r, 150e-6, 3.5e-6, 50e-9, 2.6e-9, 0.4e-9, 0.05e-9];
const nerveMarks = (r: number) => [11 * r, 120e-6, 4e-6, 50e-9, 2.5e-9, 0.6e-9, 0.05e-9];

type Recipe = (o: { radius: number; name: string }) => Omit<DeepRoute, "key" | "kind">;
const vessel = (tissue: string, wall: string, look: string, rest: DeepStep[], build: (r: number) => Promise<Kit>): Recipe => ({ radius }) => {
  // O tamanho vem do próprio vaso do modelo, dentro do que existe no corpo.
  const r = Math.min(14e-3, Math.max(0.25e-3, radius));
  return { tissue, grain: true, marks: vesselMarks(r), track: tubes, steps: [step(tissue + " por dentro", wall, look, "openstaxVessels", () => build(r), 0.34), ...rest] };
};
const grey = (tissue: string, kind: "cortex" | "cerebelo" | "nucleo" | "medula", text: string, look: string, source: string): Recipe => () => ({
  tissue, marks: brainMarks, track: side,
  steps: [
    step(tissue, text, look, source, async () => (await brain()).cinzenta(kind)),
    step("Neurônio", "Recebe sinais pelos galhos, os dendritos, e manda pelo axônio.", "Os pontos nos galhos são contatos. Cada um traz o recado de outro neurônio.", "openstaxNervousTissue", async () => (await brain()).neuronio(kind)),
    ...talk,
  ],
});
/** Veias dos membros e do pescoço têm valvas; as do cérebro, do pulmão e as cavas, não. */
const valved = /femoral|saphenous|tibial|fibular|popliteal|brachial|basilic|cephalic|axillary|radial|ulnar|palmar|digital|metacarpal|metatarsal|dorsal venous|plantar|jugular|testicular|cubital|antebrachial|genicular|circumflex/i;

export const recipes: Partial<Record<Kind, Recipe>> = {
  musculo: () => ({
    tissue: "Músculo esquelético", grain: true, marks: muscleMarks, track: side,
    steps: [
      step("Feixes do músculo", "O músculo é feito de feixes, e cada feixe é feito de fibras. Uma fibra é uma célula só, comprida como um fio.", "As capas claras entre os feixes levam vasos e nervos para dentro.", "openstaxMuscle", async () => (await muscle()).fasciculo("musculo")),
      step("Fibra muscular", "Uma célula do músculo aberta. Ela é cheia de cordões, as miofibrilas, e são eles que encurtam.", "As listras são os sarcômeros, um atrás do outro. Os núcleos ficam na beirada.", "openstaxMuscle", async () => (await muscle()).fibra()),
      ...contract,
    ],
  }),
  coracao: () => ({
    tissue: "Músculo do coração", marks: [26e-3, ...muscleMarks.slice(1)], track: open,
    steps: [
      step("Parede do coração", "Por fora, uma capa fina com gordura e os vasos coronários. Embaixo, o músculo que bate.", "As fibras mudam de direção de uma camada para a outra: o coração aperta torcendo.", "openstaxHeart", async () => (await heart()).miocardio(), 0.34),
      step("Célula do coração", "Curta, ramificada e cheia de mitocôndrias, porque ela nunca para de trabalhar.", "As linhas escuras são os discos intercalares: prendem uma célula na outra e deixam o sinal passar.", "openstaxCardiacTissue", async () => (await heart()).cardiomiocito()),
      ...contract,
    ],
  }),
  osso: () => ({
    tissue: "Osso", grain: true, marks: boneMarks, track: side,
    steps: [
      step("Osso compacto e esponjoso", "Por fora o osso é denso, feito de cilindros colados. Por dentro são traves finas, com medula nos espaços.", "Cada cilindro é um ósteon. O furo no meio leva vasos e nervos: osso é tecido vivo.", "openstaxBone", async () => (await fibre()).osso()),
      step("Célula do osso", "O osteócito mora numa câmara dentro do osso duro e cuida dos minerais em volta.", "Os braços passam por túneis finos. Por eles, uma célula alimenta a outra.", "openstaxBone", async () => (await fibre()).osteocito()),
      step("Colágeno com mineral", "Cordas de colágeno cobertas de cristais. O colágeno deixa o osso flexível e o cristal deixa duro.", "Sem mineral o osso dobraria. Sem colágeno, quebraria fácil.", "openstaxBone", async () => (await fibre()).fibrilas("osso")),
      step("Moléculas de colágeno", "Cada fio é uma corda de três cadeias. Os cristais se encaixam entre elas.", "As cordas ficam em fila, com pequenos vãos, e os cristais ocupam esses espaços.", "pdbCollagen", async () => (await fibre()).tropocolageno("osso")),
      step("Cristal do osso", "Hidroxiapatita: cálcio, fosfato e hidroxila em fileiras que se repetem.", "É essa arrumação certinha que faz dele um cristal.", "openstaxBone", async () => (await mol()).apatita()),
      atom("CA"),
    ],
  }),
  hialina: () => cartilage("Cartilagem hialina", "hialina", "Lisa e firme. Cobre as articulações e liga as costelas ao esterno."),
  elastica: () => cartilage("Cartilagem elástica", "elastica", "Tem fibras elásticas: dobra e volta à forma, como na orelha."),
  arteria: vessel("Artéria", "Três camadas. A do meio, de músculo, é grossa: aguenta a pressão e muda a largura do vaso.", "O sangue vem em pulsos. A parede estica um pouco a cada batimento e volta.", bright, async (r) => (await blood()).vaso("arteria", r)),
  aorta: vessel("Artéria grande", "Perto do coração a parede é cheia de folhas elásticas. Ela estica quando o coração bate e volta, empurrando o sangue.", "O sangue vem em pulsos, com oxigênio e vermelho-vivo.", bright, async (r) => (await blood()).vaso("aorta", r)),
  arteriaPulmonar: vessel("Artéria pulmonar", "É artéria porque sai do coração. Mas leva sangue com pouco oxigênio, a caminho do pulmão.", "O sangue é vermelho escuro. No pulmão ele pega oxigênio e clareia.", dark, async (r) => (await blood()).vaso("arteria", r, { poor: true })),
  veia: (o) => {
    const has = valved.test(o.name);
    return vessel("Veia", "Parede fina e espaço grande. A pressão é baixa, e o sangue corre quase sem pulso.", has ? "A valva deixa o sangue ir para o coração e fecha se ele tentar voltar." : "O sangue é vermelho escuro. O azul que se vê na pele é efeito da luz.", dark, async (r) => (await blood()).vaso("veia", r, { valve: has }))(o);
  },
  veiaPulmonar: vessel("Veia pulmonar", "É veia porque chega ao coração. Mas traz sangue rico em oxigênio, direto do pulmão.", "Compare com as outras veias: aqui o sangue é vermelho-vivo.", bright, async (r) => (await blood()).vaso("veia", r, { poor: false, valve: false })),
  seioVenoso: vessel("Seio venoso", "Um canal dentro da dura-máter, a capa dura do cérebro. Recolhe o sangue que já passou pelo cérebro.", "A parede é de colágeno, revestida pelas mesmas células lisas dos vasos.", dark, async (r) => (await blood()).vaso("veia", r, { valve: false, sinus: true })),
  nervo: ({ radius }) => {
    const r = Math.min(9e-3, Math.max(0.3e-3, radius));
    return {
      tissue: "Nervo", grain: true, marks: nerveMarks(r), track: tubes,
      steps: [
        step("Nervo aberto", "Um cabo com feixes de fios. Cada fio é o axônio de um neurônio.", "São três capas: uma no nervo inteiro, uma em cada feixe e uma em cada fio.", "openstaxPns", async () => (await nerve()).nervo(r), 0.34),
        step("Axônios com mielina", "A mielina é uma capa de gordura enrolada no axônio. Com ela o sinal corre mais rápido.", "Veja o sinal pular de um intervalo para o outro.", "openstaxNervousTissue", async () => (await nerve()).axonios()),
        ...signal,
      ],
    };
  },
  cortex: grey("Córtex do cérebro", "cortex", "A camada de fora, cinzenta, tem os corpos dos neurônios. Embaixo está a branca, feita dos fios deles.", "As dobras fazem caber muito mais córtex dentro do crânio.", "openstaxCns"),
  cerebelo: grey("Córtex do cerebelo", "cerebelo", "Folhas finas de substância cinzenta por fora e branca por dentro. Ajuda a acertar os movimentos.", "As células maiores, em fila, são as de Purkinje.", "openstaxCns"),
  nucleo: grey("Núcleo do cérebro", "nucleo", "Um grupo de corpos de neurônios no fundo do cérebro, cercado de fios.", "É cinzento como o córtex: onde há corpos de neurônios, a cor é essa.", "openstaxNervousTissue"),
  medula: grey("Tronco e medula", "medula", "Aqui é o contrário do cérebro: os fios brancos ficam por fora e os corpos dos neurônios, por dentro.", "Os fios de fora sobem com as sensações e descem com as ordens.", "openstaxCns"),
  pele: () => skinRoute("Pele", "fina", "Três andares: epiderme em cima, derme no meio e gordura embaixo.", "Procure o pelo, a glândula de suor e os vasos. A epiderme não tem vasos."),
  peleGrossa: () => skinRoute("Pele grossa", "grossa", "Na palma e na sola não há pelo, e a camada morta é bem mais grossa, para aguentar o atrito.", "As ondas de cima são as cristas das digitais.", ),
  couro: () => skinRoute("Couro cabeludo", "cabeluda", "Pele cheia de pelos. Cada um nasce numa bolsa funda, o folículo.", "Junto de cada pelo há uma glândula de sebo e um músculo que o arrepia."),
};
function cartilage(tissue: string, kind: "hialina" | "elastica" | "fibrosa", text: string): ReturnType<Recipe> {
  return {
    tissue, marks: gelMarks, track: side,
    steps: [
      step(tissue, text + " Por dentro não há vasos.", "O sangue chega só até a capa de fora. Daí em diante os nutrientes passam devagar pelo gel.", "siuSkeleton", async () => (await fibre()).cartilagem(kind)),
      step("Célula da cartilagem", "O condrócito fabrica o gel que o cerca. Mora numa câmara, sozinho ou em pequenos grupos.", "As células em grupo nasceram da mesma célula.", "openstaxConnective", async () => (await fibre()).condrocito(kind)),
      step("Gel da cartilagem", "Fibras curtas de colágeno seguram escovas de açúcar cheias de água. É essa água que amortece.", "Aperte uma esponja molhada: a cartilagem resiste de um jeito parecido.", "openstaxConnective", async () => (await fibre()).matriz()),
      step("Escova de açúcar", "Um miolo de proteína com muitos ramos de açúcar. Eles atraem e prendem a água.", "Os pontos marcam as cargas negativas, que puxam a água.", "openstaxConnective", async () => (await fibre()).agrecano()),
      step("Sulfato de condroitina", "Um dos ramos da escova: uma cadeia de açúcares com enxofre.", "Os átomos em volta são água e sódio, atraídos pela carga.", "openstaxConnective", async () => (await mol()).acucares("condroitina")),
      atom("S"),
    ],
  };
}
function skinRoute(tissue: string, kind: "fina" | "grossa" | "cabeluda", text: string, look: string): ReturnType<Recipe> {
  return {
    tissue, marks: skinMarks, track: [[0, 0, 0.12], [0.55, 0.88, 0.25], [1.6, 0.9, 0.28], [6, 0.75, 0.35]],
    steps: [
      step(tissue + " em corte", text, look, "openstaxSkinLayers", async () => (await skin()).pele(kind)),
      step("Epiderme", "As células nascem no fundo, sobem e morrem no caminho. A parte de cima é pele morta, trocada em cerca de quatro semanas.", "Veja a célula mudar: redonda embaixo, achatada em cima.", "openstaxSkinLayers", async () => (await skin()).epiderme(kind)),
      ...dead,
    ],
  };
}

/** Caminho do zoom para uma peça do atlas. */
export function routeFor(part: { raw: string; layer: LayerId }, radius = 1.5e-3): DeepRoute | undefined {
  const kind = kindOf(part.raw, part.layer), recipe = kind && recipes[kind];
  if (!kind || !recipe) return undefined;
  const name = plainName(part.raw), route = recipe({ radius, name });
  return { ...route, kind, key: kind + ":" + route.marks[0].toExponential(2) + ":" + route.steps[0].look };
}
void collagen;
