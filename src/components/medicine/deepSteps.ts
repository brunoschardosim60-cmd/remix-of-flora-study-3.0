import type { Kind } from "./deepKinds";
import type { Kit } from "./deepKit";
import type { Look } from "./deepStage";

/** Uma parada do zoom: o que se vê, em palavras simples, o que reparar e de onde veio. */
export type DeepStep = { title: string; text: string; look: string; source: string; build: () => Kit | Promise<Kit>; /** Onde parar dentro desta escala (0 a 1). */ at?: number; /** Altura real, em metros, em que a cena aparece melhor. */ size?: number };
/** Do tecido ao átomo: `marks` são as alturas reais (em metros) que cabem na tela em cada passagem. */
export type DeepRoute = { key: string; kind: Kind; tissue: string; marks: number[]; track: Look; steps: DeepStep[]; /** A cena acompanha a direção da peça no corpo (fibras, vasos, nervos). */ grain?: boolean; /** Parede vista de fora: a câmera dá a volta pelo corte até chegar ao lado de dentro. */ inside?: boolean };
export type Recipe = (o: { radius: number; name: string }) => Omit<DeepRoute, "key" | "kind">;

export const muscle = () => import("./deepMuscle"), blood = () => import("./deepBlood"), fibre = () => import("./deepFibre"), skin = () => import("./deepSkin");
export const nerve = () => import("./deepNerve"), brain = () => import("./deepBrain"), heart = () => import("./deepHeart"), mol = () => import("./deepMolecules"), atoms = () => import("./deepAtoms");
export const close = () => import("./deepClose");
export const wall = () => import("./deepWall"), solid = () => import("./deepSolid"), sheets = () => import("./deepMembrane"), cells = () => import("./deepCells"), organs = () => import("./deepOrgans"), special = () => import("./deepSpecial");
export const edge = () => import("./deepInside"), inner = () => import("./deepInner"), giant = () => import("./deepGiant"), nodes = () => import("./deepNodes"), disc = () => import("./deepDisc"), womb = () => import("./deepWomb"), bond = () => import("./deepPlacenta");

export const step = (title: string, text: string, look: string, source: string, build: DeepStep["build"], at?: number): DeepStep => ({ title, text, look, source, build, at });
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
export const atom = (e: string) => step("Átomo de " + tale[e][0], tale[e][1], "Os pontos são lugares onde os elétrons podem estar. O núcleo está aumentado: de verdade é cerca de 100 mil vezes menor que o átomo.", tale[e][2], async () => (await atoms()).atomo(e));

export const helix = step("Hélice de proteína", "Proteína é uma fila de aminoácidos, que se dobra. Aqui a fila se enrola como uma mola.", "As linhas tracejadas são pontes de hidrogênio: fracas sozinhas, juntas seguram a mola. Este trecho foi medido na hemoglobina humana.", "openstaxOrganic", async () => (await atoms()).helice());
export const contract: DeepStep[] = [
  step("Sarcômero", "É a peça que contrai. Os fios finos deslizam por entre os grossos e o músculo encurta.", "Os fios não encolhem. Só deslizam e aproximam os discos Z.", "openstaxMuscleContraction", async () => (await muscle()).sarcomero()),
  step("Actina e miosina", "A cabeça da miosina prende na actina, puxa e solta. Cada volta gasta um ATP.", "O cálcio prende na troponina e o fio de tropomiosina sai da frente. Só aí a miosina consegue agarrar.", "openstaxMuscleContraction", async () => (await muscle()).actinaMiosina()),
  helix, atom("C"),
];
export const collagen = step("Corda de colágeno por dentro", "Três cadeias enroladas numa só. A cada três peças, uma é glicina, a única que cabe no meio.", "As pontes de hidrogênio amarram uma cadeia na outra.", "pdbCollagen", async () => (await mol()).triplaHelice());

export const bright: DeepStep[] = [
  step("Sangue", "Quase metade do sangue são células, e quase todas são hemácias, os glóbulos vermelhos. O resto é plasma, um líquido claro.", "Procure os leucócitos, os glóbulos brancos. São maiores que as hemácias, os glóbulos vermelhos, e têm núcleo.", "openstaxBlood", async () => (await blood()).sangue("arteria")),
  step("Dentro da hemácia", "Ela não tem núcleo. É um saco flexível cheio de hemoglobina.", "Por dentro da membrana há uma rede de espectrina, que deixa a célula dobrar e voltar à forma.", "openstaxErythrocytes", async () => (await blood()).hemacia("arteria"), 0.45),
  step("Hemoglobina", "Quatro cadeias de proteína. Cada uma segura um heme, e cada heme leva um oxigênio.", "Um oxigênio (O₂) são dois átomos juntos. Cabem quatro em cada hemoglobina.", "openstaxErythrocytes", async () => (await blood()).hemoglobina("arteria"), 0.55),
  step("Heme", "Um anel com um ferro no meio. O oxigênio prende no ferro no pulmão e solta onde está faltando.", "Com oxigênio, o heme fica vermelho-vivo.", "openstaxErythrocytes", async () => (await blood()).heme("arteria")),
  atom("FE"),
];
export const dark: DeepStep[] = [
  step("Sangue", "Este sangue já entregou boa parte do oxigênio. Por isso é vermelho mais escuro, nunca azul.", "Procure os leucócitos, os glóbulos brancos. São maiores que as hemácias, os glóbulos vermelhos, e têm núcleo.", "openstaxErythrocytes", async () => (await blood()).sangue("veia")),
  step("Dentro da hemácia", "Ela não tem núcleo. É um saco flexível cheio de hemoglobina.", "Por dentro da membrana há uma rede de espectrina, que deixa a célula dobrar e voltar à forma.", "openstaxErythrocytes", async () => (await blood()).hemacia("veia"), 0.45),
  step("Hemoglobina", "Quatro cadeias de proteína, cada uma com um heme. Aqui há menos oxigênio preso.", "Sem oxigênio, a forma da molécula muda um pouco e a cor escurece.", "pdbHemoglobin", async () => (await blood()).hemoglobina("veia"), 0.55),
  step("Heme", "Um anel com um ferro no meio. O oxigênio já saiu para o tecido.", "O ferro fica livre até o sangue passar de novo pelo pulmão.", "openstaxErythrocytes", async () => (await blood()).heme("veia")),
  atom("FE"),
];
export const signal: DeepStep[] = [
  step("Intervalo da mielina", "É o nó de Ranvier: um trecho sem capa, cheio de portas para o sódio.", "O sinal pula de um intervalo para o outro, e por isso corre mais.", "openstaxActionPotential", async () => (await nerve()).no()),
  step("Canal de sódio", "Uma porta na membrana. Abre com a mudança de voltagem e o sódio entra. Essa entrada é o sinal do nervo.", "A membrana tem duas camadas de fosfolipídios. O sódio só passa pela porta.", "pdbSodiumChannel", async () => (await nerve()).canal("sodio")),
  step("Sódio na água", "O sódio anda cercado de água. O oxigênio da água, um pouco negativo, vira para ele.", "Isso é o que acontece quando o sal se dissolve.", "openstaxInorganic", async () => (await mol()).sodio()),
  atom("NA"),
];
export const talk: DeepStep[] = [
  step("Sinapse", "O contato entre dois neurônios. O sinal chega, as bolsinhas se abrem e soltam o neurotransmissor.", "Entre os dois há um espaço vazio: o recado atravessa como substância química.", "openstaxSynapse", async () => (await brain()).sinapse()),
  step("Receptor de glutamato", "O glutamato encaixa, a porta abre e o sódio entra. O segundo neurônio fica mais perto de disparar.", "Chave e fechadura: só abre com o neurotransmissor certo.", "openstaxSynapse", async () => (await brain()).fenda()),
  step("Glutamato", "O neurotransmissor que mais excita os neurônios. É também um dos aminoácidos das proteínas.", "A ponta com dois oxigênios é o grupo ácido.", "openstaxSynapse", async () => (await mol()).glutamato()),
  atom("N"),
];
export const dead: DeepStep[] = [
  step("Célula morta da pele", "Achatada, sem núcleo e cheia de queratina. Entre uma e outra há gordura, que barra a água.", "É como um muro: as células são os tijolos e a gordura é a massa.", "openstaxSkinLayers", async () => (await skin()).corneocito()),
  step("Fios de queratina", "Cadeias de proteína enroladas umas nas outras, como uma corda. É o que deixa pele, pelo e unha resistentes.", "Cada corda é feita de hélices, e elas são presas por pontes de enxofre.", "openstaxSkinAccessories", async () => (await skin()).queratina()),
  step("Ponte de enxofre", "Dois enxofres vizinhos se ligam e amarram uma cadeia na outra.", "É uma ligação forte: os dois átomos dividem elétrons.", "openstaxOrganic", async () => (await mol()).dissulfeto()),
  atom("S"),
];

export const side: Look = [[0, 0, 0.12], [0.55, 0.75, 0.35], [6, 0.75, 0.35]];
export const tubes: Look = [[0, 0, 0.1], [0.5, 0.52, 0.25], [1.4, 0.6, 0.3], [6, 0.7, 0.32]];
/** O corte abre logo e a câmera vira para ele: para ver as camadas inteiras. */
export const open: Look = [[0, 0, 0.12], [0.32, 0.72, 0.3], [6, 0.75, 0.35]];
export const muscleMarks = [12e-3, 130e-6, 3.2e-6, 45e-9, 2.6e-9, 0.35e-9, 0.05e-9];
export const boneMarks = [12e-3, 90e-6, 6e-6, 90e-9, 3e-9, 0.5e-9, 0.06e-9];
export const gelMarks = [12e-3, 90e-6, 4e-6, 120e-9, 4e-9, 0.5e-9, 0.06e-9];
export const skinMarks = [12e-3, 150e-6, 5.5e-6, 90e-9, 3e-9, 0.5e-9, 0.05e-9];
export const brainMarks = [12e-3, 140e-6, 3e-6, 50e-9, 2.4e-9, 0.5e-9, 0.05e-9];
export const vesselMarks = (r: number) => [14 * r, 150e-6, 3.5e-6, 50e-9, 2.6e-9, 0.4e-9, 0.05e-9];
export const nerveMarks = (r: number) => [11 * r, 120e-6, 4e-6, 50e-9, 2.5e-9, 0.6e-9, 0.05e-9];

/** Passo com o tamanho real em que a cena aparece melhor. As marcas da rota saem desses tamanhos. */
export const scene = (size: number, title: string, text: string, look: string, source: string, build: DeepStep["build"], at?: number): DeepStep => ({ ...step(title, text, look, source, build, at), size });
/** Rota medida pelos próprios passos: tecido, célula, estrutura, molécula, átomos e átomo. */
export const measured = (tissue: string, first: number, track: Look, steps: DeepStep[], more: { inside?: boolean; grain?: boolean } = {}): ReturnType<Recipe> => ({
  tissue, track, steps, ...more,
  marks: [first, ...steps.slice(1, 5).map((s, i) => (s.size ?? 1e-6) * (i === 3 ? 1.1 : 1.2)), 0.42e-9, 0.05e-9],
});
/** Paredes ocas: de fora, a câmera dá a volta pelo corte e termina olhando o lado de dentro. */
export const inward: Look = [[0, 0, 0.12], [0.3, -1.4, 0.2], [0.9, -2.2, 0.3], [6, -2.39, 0.35]];
/** Altura na superfície da peça para que a parada `at` mostre `tall` metros. `cell` é a altura da escala seguinte. */
export const startFor = (tall: number, at: number, cell: number) => (tall / cell ** at) ** (1 / (1 - at));

export const membrane: DeepStep[] = [
  scene(34e-9, "Membrana da célula", "Duas camadas de gordura, com as caudas viradas para dentro. É a parede que separa a célula do lado de fora.", "As cabeças gostam de água e ficam para fora. As caudas fogem da água e ficam no meio.", "openstaxMembrane", async () => (await nerve()).canal("membrana")),
  scene(3e-9, "Fosfolipídio", "Uma cabeça com fósforo e duas caudas de gordura. Muitos deles, lado a lado, formam a membrana.", "A cabeça tem carga e se mistura com a água. As caudas não têm carga e fogem dela.", "openstaxMembrane", async () => (await mol()).fosfolipidio()),
  atom("P"),
];
const drop = scene(1.3e-9, "Água", "Um oxigênio e dois hidrogênios. Até 70% do peso de um adulto é água.", "As linhas tracejadas são pontes de hidrogênio: uma atração fraca entre moléculas vizinhas.", "openstaxInorganic", async () => (await mol()).agua());
export const water: DeepStep[] = [
  scene(24e-9, "Canal de água", "A aquaporina é um túnel só para água. As moléculas passam em fila, uma atrás da outra.", "O canal é tão estreito que só a água cabe. O sal fica do lado de fora.", "openstaxUrineFormation", async () => (await nerve()).canal("agua")),
  drop, atom("O"),
];
export const plainWater: DeepStep[] = [drop, atom("O")];
const sweet = scene(1.5e-9, "Glicose", "O açúcar que a célula usa para fazer energia. São 6 carbonos, 12 hidrogênios e 6 oxigênios.", "Os átomos vermelhos são os oxigênios. As linhas tracejadas mostram a água grudando neles.", "openstaxOrganic", async () => (await mol()).glicose());
export const sugar: DeepStep[] = [
  scene(34e-9, "Porta de glicose", "Uma proteína que leva a glicose para dentro da célula. O sódio entra junto e a puxa.", "Há mais sódio fora do que dentro. Por isso ele corre para entrar, e a glicose pega carona.", "openstaxMembrane", async () => (await nerve()).canal("glicose")),
  sweet, atom("O"),
];
export const looseSugar: DeepStep[] = [sweet, atom("O")];
const works = {
  enzima: ["Fábrica de enzimas", "As folhas dobradas são o retículo rugoso. Nelas, os ribossomos montam as enzimas.", "openstaxOrganelles"],
  hormonio: ["Fábrica de hormônio", "As folhas dobradas são o retículo rugoso. Nelas, os ribossomos montam o hormônio, que aqui é uma proteína.", "openstaxOrganelles"],
  muco: ["Fábrica da célula", "As folhas dobradas são o retículo rugoso. Nelas, os ribossomos montam as proteínas do líquido.", "openstaxOrganelles"],
  leite: ["Fábrica das proteínas do leite", "As folhas dobradas são o retículo rugoso. Nelas, os ribossomos montam as proteínas do leite.", "openstaxOrganelles"],
  neuronio: ["Fábrica do neurônio", "Grumos de retículo rugoso, cheios de ribossomos. Manter fios tão compridos dá muito trabalho à célula.", "siuNeuron"],
} as const;
/** Da fábrica de proteínas ao átomo. */
export const factory = (kind: keyof typeof works): DeepStep[] => [
  scene(2.8e-6, works[kind][0], works[kind][1], "O que fica pronto passa para o complexo de Golgi, que embala tudo em bolsinhas.", works[kind][2], async () => (await inner()).reticulo(kind)),
  scene(38e-9, "Ribossomo", "Ele lê a receita, que vem do DNA numa fita de RNA, e junta os aminoácidos na ordem certa.", "São duas partes que se fecham em volta da fita. A proteína nova cresce peça por peça.", "pdbRibosome", async () => (await giant()).ribossomo()),
  { ...helix, size: 2.4e-9 }, atom("C"),
];
export const dna = (title = "Dentro do núcleo", text = "O DNA fica guardado aqui, enrolado em proteínas. É a receita de tudo o que a célula faz.", source = "openstaxNucleus"): DeepStep[] => [
  scene(2.8e-6, title, text, "Os furos na capa do núcleo são os poros: por eles entram e saem as mensagens.", source, async () => (await inner()).cromatina()),
  scene(28e-9, "DNA enrolado", "O fio dá duas voltas em oito proteínas, as histonas, e segue para o próximo carretel.", "É assim que um fio tão comprido cabe dentro do núcleo.", "pdbNucleosome", async () => (await giant()).nucleossomo()),
  scene(2.4e-9, "Letras do DNA", "São quatro: A, T, C e G. O A sempre faz par com o T, e o C com o G.", "A ordem das letras é a receita. As pontes de hidrogênio seguram um lado no outro.", "pdbDna", async () => (await mol()).bases()),
  atom("N"),
];
/** Colágeno em cordas: do cordão ao átomo. */
export const ropes = (kind: "tendao" | "cornea" = "tendao"): DeepStep[] => [
  kind === "cornea"
    ? scene(1.7e-6, "Colágeno em ordem", "Cordões finos e iguais, em folhas que se cruzam. É essa ordem que deixa a luz passar.", "No branco do olho o colágeno é parecido, mas sem tanta ordem. Por isso ele não é transparente.", "siuEye", async () => (await fibre()).fibrilas("cornea"))
    : scene(3e-6, "Cordões de colágeno", "Cordões finos, lado a lado. Juntos, eles aguentam muito puxão sem esticar.", "As faixas que se repetem são a marca do colágeno: cada molécula começa um pouco à frente da vizinha.", "histCollagen", async () => (await fibre()).fibrilas("tendao")),
  scene(48e-9, "Moléculas de colágeno", "Cada fio é uma corda feita de três cadeias enroladas.", "Elas ficam em fila, lado a lado, sempre com o mesmo passo.", "pdbCollagen", async () => (await fibre()).tropocolageno(kind)),
  { ...collagen, size: 2.3e-9 }, atom("O"),
];
/** Músculo liso: da célula ao átomo. */
export const smoothMuscle: DeepStep[] = [
  scene(110e-6, "Célula do músculo liso", "Fina nas pontas e larga no meio, com um núcleo só. Não tem listras.", "Ela trabalha sozinha, sem você mandar, e consegue ficar apertada por muito tempo.", "openstaxSmoothMuscle", async () => (await heart()).celulaLisa()),
  scene(2.6e-6, "Fios que apertam a célula", "Os fios se prendem em pontos espalhados, os corpos densos. Quando puxam, a célula encurta e torce como um saca-rolhas.", "As covinhas na membrana ajudam o cálcio a entrar. É ele que manda apertar.", "openstaxSmoothMuscle", async () => (await heart()).fiosLisos()),
  scene(42e-9, "Actina e miosina", "A cabeça da miosina prende na actina e puxa. Aqui não há troponina, a trava do músculo que você comanda.", "O cálcio prende na calmodulina. Só então a miosina recebe o fosfato que a liga.", "openstaxSmoothMuscle", async () => (await muscle()).actinaMiosina(true)),
  { ...helix, size: 2.4e-9 }, atom("C"),
];
/** Cílio: do fio que varre ao átomo. */
export const sweep: DeepStep[] = [
  scene(1.15e-6, "Cílio por dentro", "Nove pares de tubos em volta de dois no meio. Os bracinhos entre os pares fazem força, e o cílio dobra de um lado para o outro.", "Os bracinhos são a dineína, o motor do cílio.", "medlineCilia", async () => (await edge()).cilio()),
  scene(64e-9, "Tubo do cílio", "Feito de duas proteínas que se repetem: a tubulina alfa e a beta.", "A dineína anda no tubo gastando ATP, a energia pronta da célula.", "pdbMicrotubule", async () => (await edge()).microtubulo()),
  { ...helix, size: 2.4e-9 }, atom("C"),
];
/** Beirada de uma célula de revestimento, com a costura que a prende na vizinha. */
export const sealed = scene(3.4e-6, "Costura entre duas células", "A junção apertada fecha o espaço entre elas. Mais para dentro, os desmossomos prendem uma na outra.", "Quase nada passa pelo meio: para atravessar, é preciso entrar na célula.", "openstaxEpithelium", async () => (await edge()).borda("lisa"));
export const brush = (text = "Dobrinhas da membrana, de até 1 milésimo de milímetro. Juntas, elas aumentam muito a área que absorve.", source = "histMicrovilli") =>
  scene(3.4e-6, "Escova da célula", text, "Dentro de cada dobrinha há um feixe de fios de actina, que a mantém em pé.", source, async () => (await edge()).borda("escova"));
export const hyaluronan: DeepStep[] = [
  scene(24e-9, "Fio de ácido hialurônico", "Uma cadeia de açúcares muito comprida. Ela prende água à sua volta e engrossa o líquido.", "Os pontos são cargas negativas: é nelas que a água gruda.", "openstaxConnective", async () => (await giant()).hialuronato()),
  scene(2.4e-9, "Açúcares em fila", "A cadeia é feita de açúcares ligados um no outro, como as contas de um colar.", "As linhas tracejadas são a água, presa nos oxigênios.", "openstaxOrganic", async () => (await mol()).acucares("hialuronato")),
  atom("O"),
];
