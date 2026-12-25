import type { Kind } from "./deepKinds";
import { recipes } from "./deepRoutes";
import { atom, brush, cells, close, dna, edge, factory, helix, inner, membrane, mol, nerve, organs, ropes, scene, sealed, skin, type DeepStep } from "./deepSteps";

/**
 * Entrar em qualquer nome da tela. Quase todo nome segue o caminho de um tecido que já existe:
 * o capilar segue o sangue, o nervo da pele segue o nervo. Aqui fica só quem segue quem.
 * Um caminho são as cinco cenas depois do tecido: célula, estrutura, molécula, átomos e átomo.
 */
type Way = (kind: Kind, scene: number) => DeepStep[];

/** Altura da última cena, igual para todos os átomos. */
const tiny = 0.42e-9;
const fit = (steps: DeepStep[]) => steps.map((s) => (s.size ? s : { ...s, size: tiny }));
const end = (e: string): DeepStep => ({ ...atom(e), size: tiny });

const known = new Map<string, DeepStep[]>();
/** O caminho de uma peça, a partir da célula, com a altura real de cada cena. */
function own(kind: Kind, name = "") {
  const key = kind + ":" + name, got = known.get(key);
  if (got) return got;
  const { steps, marks } = recipes[kind]({ radius: 1.5e-3, name });
  const all = steps.slice(1).map((s, i) => ({ ...s, size: i === 4 ? tiny : (s.size ?? marks[i + 1] / (i === 3 ? 1.1 : 1.2)) }));
  known.set(key, all);
  return all;
}
/** Segue o caminho de um tecido. */
const as = (kind: Kind, name = ""): Way => () => own(kind, name);
/** Nome que aparece em vários tecidos: segue o da peça e, fora deles, o primeiro da lista. */
const home = (...kinds: Kind[]): Way => (kind) => own(kinds.includes(kind) ? kind : kinds[0]);
/** Só o fim do caminho muda. A cena da célula, quando falta, é a da própria peça. */
const to = (...rest: DeepStep[]): Way => (kind) => [...own(kind).slice(0, 5 - rest.length), ...fit(rest)];
/** O mesmo, com o começo de outro tecido. */
const past = (base: Way, ...rest: DeepStep[]): Way => (kind, at) => [...base(kind, at).slice(0, 5 - rest.length), ...fit(rest)];
/** Caminhos diferentes conforme a cena em que o nome está. */
const by = (ways: Partial<Record<number, Way>>): Way => (kind, at) => ways[at]?.(kind, at) ?? [];
/** As mesmas cenas com outras palavras, para quem chega por este nome. */
const say = (s: DeepStep, title: string, text: string, look = s.look, source = s.source): DeepStep => ({ ...s, title, text, look, source });
/** Outras palavras numa das cenas do caminho (2 = célula … 5 = átomos). */
const told = (way: Way, at: number, title: string, text: string, look?: string, source?: string): Way => (kind, from) => way(kind, from).map((s, i) => (i === at - 2 ? say(s, title, text, look, source) : s));

// ------------------------------------------------------------ pedaços comuns

const spiral = { ...helix, size: 2.4e-9 };
const protein = to(spiral, end("C"));
const [film, lipid] = membrane;
const skins = to(...membrane);
/** As bolsas de dentro da célula são feitas da mesma membrana que a envolve. */
const pouch = told(skins, 4, "Membrana da bolsa", "As bolsas de dentro da célula são feitas da mesma camada dupla de gordura que envolve a célula por fora.", undefined, "openstaxOrganelles");
const nucleus = (...words: Parameters<typeof dna>) => to(...dna(...words));
const [plant, ribosome] = factory("muco");
const maker = (title: string, text: string, source: string) => to(say(plant, title, text, undefined, source), ...factory("muco").slice(1));
const collagenWorks = maker("Fábrica de colágeno", "As folhas dobradas são o retículo rugoso. Nelas, os ribossomos montam as cadeias do colágeno, que depois saem da célula.", "openstaxConnective");
const mucusWorks = to(...factory("muco"));

const weave = scene(95e-6, "Fibras e fibroblasto", "Este tecido liga e sustenta. São feixes de colágeno e, no meio deles, o fibroblasto, a célula que fabrica as fibras.", "Os feixes seguem para fora da tela, dos dois lados.", "openstaxConnective", async () => (await organs()).tenocito("folha"));
const loose: Way = () => fit([weave, ...ropes()]);
const corded: Kind[] = ["folha", "tendao", "valva", "esclera"];
/** Colágeno em cordas. Há três exceções: com mineral no osso, em ordem na córnea e em rede no filtro do rim. */
const rope: Way = (kind, at) => (corded.includes(kind) ? own(kind) : loose(kind, at));
const hard: Way = (kind, at) => (kind === "osso" ? [...own("osso").slice(0, 3), ...fit(ropes().slice(2))] : rope(kind, at));
const mesh: Way = (kind, at) => (kind === "rim" ? [...own("rim").slice(0, 2), say(own("rim")[2], "Rede de colágeno", "Na folha do filtro, o colágeno forma uma rede, e não cordões. A água passa por ela e depois pela fenda."), ...fit(ropes().slice(2))] : rope(kind, at));

const stream = home("arteria", "aorta", "arteriaPulmonar", "veiaPulmonar", "veia", "seioVenoso", "arteriaUmbilical", "veiaUmbilical");
const bright = told(as("arteria"), 3, "Hemácia por dentro", "A hemácia é o glóbulo vermelho. Nos vasos mais finos elas passam em fila, uma a uma. Cada uma é um saco flexível, cheio de hemoglobina.", undefined, "openstaxVessels");
const dark = as("veia");
const lining: Way = (kind, at) => [
  say(stream(kind, at)[0], "Sangue encostado no forro", "O endotélio, o forro por onde o sangue passa, é uma camada só de células achatadas. Do lado de dentro correm as células que você vê aqui.", undefined, "openstaxVessels"),
  ...fit(dna("Núcleo de uma célula do forro", "As células do forro têm núcleo, com o DNA dentro. A hemácia, que passa ao lado, não tem.", "openstaxErythrocytes")),
];

const middle: Kind[] = ["branca", "cortex", "nucleo", "cerebelo", "medula", "ependima", "retina", "pineal"];
/** Fio de neurônio. No cérebro a capa de mielina é feita por outra célula, e alguns fios não têm capa. */
const wire: Way = (kind) => own(middle.includes(kind) ? "branca" : "nervo");
/** Só os fios do olfato não têm capa. */
const signal: Way = (kind, at) => (kind === "olfato" ? own(kind) : wire(kind, at));
const coat = (base: Way) => told(past(base, ...membrane), 4, "Membrana da mielina", "A mielina é a própria membrana da célula, enrolada muitas vezes no fio. Ela é feita desta camada dupla de gordura.", undefined, "openstaxNervousTissue");
const greys: Kind[] = ["cortex", "nucleo", "cerebelo", "medula"], grey = home(...greys);
const contacts: Way = () => [own("retina")[0], ...own("cortex").slice(1)];
const optic = told(as("branca"), 2, "Fios do nervo óptico", "Os fios das células ganglionares saem juntos do olho e formam o nervo óptico. No caminho até o cérebro eles têm uma capa de mielina.", undefined, "openstaxSenses");

const gristle = home("hialina", "elastica", "disco");
const skinned = home("pele", "peleGrossa", "couro", "unha", "pelo");
const lard = as("omento"), smooth = as("liso"), sweeping = as("bronquio");
const cover = told(as("pleura"), 2, "Capa de células achatadas", "Uma camada só de células bem achatadas, o mesotélio. Elas soltam um líquido que deixa a superfície escorregadia.", "Há uma capa assim em volta dos pulmões, do coração e dos órgãos da barriga.", "openstaxEpithelium");
const fluid = told(told(as("humor"), 3, "Água com coisas dissolvidas", "O líquido é quase todo água. Nela andam proteínas, sais e açúcar.", "As moléculas não param: batem umas nas outras o tempo todo.", "openstaxInorganic"), 4, "Moléculas de água", "Água por todo lado, com um pouco de sal e de açúcar no meio.", undefined, "openstaxInorganic");
const actin = say(own("liso")[2], "Corda de actina", "Bolinhas de proteína ligadas em duas cadeias torcidas. Este desenho é do músculo, onde a mesma actina é puxada pela miosina.", undefined, "openstaxCytoskeleton");
const stitch = say(sealed, "Rebites entre duas células", "O desmossomo prende uma célula na outra. Por dentro de cada célula, fios de queratina se agarram nele.", "Mais perto da superfície, outra costura fecha o espaço entre as células.", "openstaxCytoskeleton");
const cord = scene(74e-9, "Fios de queratina", "Cadeias de proteína enroladas umas nas outras, como uma corda. São elas que aguentam o puxão.", "Este desenho é da queratina da pele. A das outras células é parecida.", "openstaxCytoskeleton", async () => (await skin()).queratina());
const rna = scene(2.4e-9, "Letras da receita", "O RNA é escrito com letras, como o DNA. A diferença é que ele usa o U no lugar do T.", "O desenho é do DNA, que tem as letras aos pares. O RNA mensageiro é uma fita só.", "openstaxProteins", async () => (await mol()).bases());
const amino = scene(2.2e-9, "Um aminoácido", "Este é o glutamato, um dos 20 tipos. Todos têm uma parte igual, que serve de encaixe na fila da proteína.", "O que muda de um tipo para o outro é a ponta que sobra para fora.", "openstaxOrganic", async () => (await mol()).glutamato());
const whip = scene(1.15e-6, "Cauda por dentro", "A cauda do espermatozoide é como um cílio: nove pares de tubos em volta de dois no meio.", "Os bracinhos entre os pares fazem força, e a cauda bate.", "medlineCilia", async () => (await edge()).cilio());
const rail = scene(64e-9, "Tubo de proteína", "O microtúbulo é um tubo oco, feito de duas proteínas que se repetem. Ele serve de trilho para levar coisas pela célula.", "A dineína é um dos motores que andam no trilho. Cada passo gasta ATP.", "pdbMicrotubule", async () => (await edge()).microtubulo());
const nucleolus = scene(2.8e-6, "Nucléolo", "É o ponto mais escuro do núcleo. Aqui são montadas as partes do ribossomo.", "As partes prontas saem pelos poros da capa do núcleo.", "openstaxNucleus", async () => (await inner()).cromatina());
const door = (text: string, look: string, source: string) => scene(24e-9, "Canal de água", text, look, source, async () => (await nerve()).canal("agua"));
const wet = own("plexo").slice(3);
const sweat: Way = () => fit([
  scene(95e-6, "Células que fazem o suor", "A glândula é um tubo enrolado, forrado de células. Elas soltam o suor no espaço do meio.", "O suor é quase todo água, com um pouco de sal.", "openstaxSkinAccessories", async () => (await cells()).epitelio("secretora")),
  sealed, door("A água não atravessa bem a gordura da membrana. Ela passa por túneis como este, a aquaporina.", "O canal é tão estreito que as moléculas passam em fila.", "pdbAquaporin"), ...wet,
]);
const tubule: Way = () => fit([
  say(own("rim")[0], "De onde vem o líquido", "O sangue é filtrado neste novelo de vasos. O que passa pelo filtro cai no túbulo.", undefined, "openstaxKidney"),
  brush("O primeiro trecho do túbulo tem uma escova de dobrinhas. Por ela voltam para o corpo a água e quase tudo o que é útil.", "openstaxKidney"),
  door("A aquaporina é um túnel só para água. Por ela, muita água volta para o corpo em vez de virar urina.", "As moléculas passam em fila, uma atrás da outra.", "openstaxUrineFormation"), ...wet,
]);
const foamy = past(as("pulmao"), say(film, "Feito de fosfolipídios", "O surfactante é feito quase todo dos mesmos fosfolipídios que formam as membranas. Este desenho é de uma membrana.", undefined, "histAlveolus"), lipid, end("P"));
const steroid = told(told(as("suprarrenal"), 2, "Células do córtex da suprarrenal", "Cada faixa faz um tipo de hormônio, e todas usam a mesma matéria-prima, o colesterol.", undefined, "openstaxAdrenal"), 5, "Cortisol", "É o hormônio da faixa do meio. Os das outras faixas também são feitos de colesterol e têm forma parecida.", undefined, "openstaxAdrenal");

// ------------------------------------------------------------ cenas que só existem aqui

const tunnel = (size: number) => scene(size, "Dentro do canal central", "É um túnel no meio do cilindro de osso. Por ele correm vasos de sangue e nervos, que mantêm o osso vivo.", "Os furinhos na parede são a entrada dos canalículos, túneis mais finos ainda, que levam até as células.", "openstaxBone", async () => (await close()).canalCentral());
const thread = (size: number) => scene(size, "Capilar, o vaso mais fino", "Apesar do nome, não é cabelo: é um tubo de sangue com cerca de 0,01 mm de largura. Gases, como o oxigênio, passam pela parede dele.", "As hemácias, os glóbulos vermelhos, vão em fila, uma a uma. Os pontos azuis, aumentados, são o oxigênio entrando no tecido.", "clinicCapillaries", async () => (await close()).capilar());
const burrow = scene(1.6e-6, "Canalículo por dentro", "Um túnel bem fininho, cavado no osso duro. Dentro dele passa o braço de um osteócito, a célula do osso.", "Os braços de duas células se tocam no meio do túnel. Por eles, e pelo espaço em volta, chegam oxigênio e alimento.", "mdpiOsteocyte", async () => (await close()).canaliculo());
const engine = scene(0.95e-6, "Mitocôndria por dentro", "É a usina da célula. Ela tem duas membranas, e a de dentro é cheia de dobras, as cristas.", "As bolinhas amarelas são as máquinas que montam o ATP, a energia da célula. O hidrogênio passa por elas e as faz girar.", "pdbAtpSynthase", async () => (await close()).mitocondria());
const [, , globin, haem, iron] = own("arteria");
/** Do capilar visto de perto entra-se direto na hemoglobina, porque ele já ocupa o lugar da estrutura. */
const narrow: Way = (kind, at) => (at === 1 ? [thread(44e-6), ...bright(kind, at).slice(1)] : [own("arteria")[0], thread(20e-6), globin, haem, iron]);
const canal: Way = (_kind, at) => (at === 1 ? [tunnel(62e-6), thread(20e-6), globin, haem, iron] : [own("osso")[0], tunnel(34e-6), globin, haem, iron]);
const shortcut = told((kind, at) => (at === 1 ? canal(kind, at) : narrow(kind, at)), 3, "O vaso que vem pelo atalho", "O canal perfurante corre de lado e liga um canal central ao outro. Por ele passam vasos como este.", undefined, "openstaxBone");
const fold = say(film, "Membrana da crista", "A crista é uma dobra desta camada dupla de gordura. É nela que ficam presas as máquinas de ATP.", undefined, "pdbAtpSynthase");
const power: Way = (kind, at) => (at < 3 ? [own(kind)[0], ...fit([engine, fold, lipid, end("P")])] : [...own(kind).slice(0, 2), ...fit([engine, lipid, end("P")])]);

// ------------------------------------------------------------ quem segue quem

const table: [names: string, way: Way][] = [
  // Sangue e vasos
  ["Sangue|Hemoglobina|Heme|Ferro|Espaço cavernoso", stream],
  // Dentro da vilosidade da placenta a hemácia é do bebê; a da mãe tem nome próprio.
  ["Hemácia", (kind, at) => (kind === "placenta" ? own("arteriaUmbilical") : stream(kind, at))],
  ["Capilar|Capilar da papila|Papila do pelo", narrow], ["Canal central|Vaso do osso", canal], ["Canal perfurante", shortcut],
  ["Arteríola|Artéria|Artéria coronária|Artéria espiral|Artéria espiral da mãe|Vaso da pele|Vaso do periósteo|Vaso do pericôndrio|Vaso da pia-máter|Vaso que mergulha|Vasos da parede|Vasos do nervo|Coroide|Medula do ovário|Polpa|Sangue da mãe", bright],
  ["Veia|Vênula|Veia do coração|Veia central|Veia porta|Vênula de parede alta|Sinusoide|Sinusoide do baço|Resto de hemácia", dark],
  ["Artéria pulmonar", as("arteriaPulmonar")], ["Veia pulmonar", as("veiaPulmonar")],
  ["Artéria umbilical|Artéria do bebê", as("arteriaUmbilical")], ["Veia umbilical|Veia do bebê", as("veiaUmbilical")],
  ["Medula óssea", told(bright, 2, "O que a medula fabrica", "Na medula vermelha nascem as hemácias (os glóbulos vermelhos), os leucócitos (os glóbulos brancos) e as plaquetas. Depois tudo isso passa para o sangue.", undefined, "openstaxErythrocytes")],
  ["Polpa vermelha|Cordão do baço", (kind, at) => [own("baco")[0], ...dark(kind, at).slice(1)]],
  ["Leito da unha", (kind, at) => [own("unha")[0], ...bright(kind, at).slice(1)]],
  ["Endotélio", by({ 1: lining, 2: lining, 3: skins })], ["Endocárdio|Endotélio do sinusoide", lining],
  ["Endotélio com poros|Membrana da hemácia", skins],
  ["Globina alfa|Globina beta", protein], ["Histidina", to(end("N"))],
  ["Oxigênio (O₂)", (kind, at) => (kind === "humor" ? own(kind) : [...(kind === "placenta" || kind === "pulmao" ? own(kind) : bright(kind, at)).slice(0, 4), end("O")])],
  ["Neutrófilo|Macrófago|Célula de Kupffer|Pericito", nucleus()],
  ["Plasma|Seio da linfa|Linfa", by({ 1: home("linfatico", "linfonodo"), 2: fluid, 3: fluid })],
  ["Valva da veia|Valva do vaso da linfa|Miolo da valva", as("valva")],
  ["Túnica média|Músculo liso|Músculo circular|Músculo longitudinal|Músculo oblíquo|Músculo cruzado|Muscular da mucosa|Músculo eretor do pelo|Músculo da íris|Corpo ciliar|Miométrio|Célula de músculo liso|Actina e miosina|Corpo denso|Célula que aperta o cacho|Parede do túbulo", smooth],

  // Osso e cartilagem
  ["Osso|Osso compacto|Osso esponjoso|Osso do dedo|Ósteon|Lamelas externas|Matriz óssea|Cristal de hidroxiapatita", as("osso")],
  ["Osteócito|Osteócito na lacuna", nucleus("Núcleo do osteócito", "A célula continua viva dentro do osso duro. No núcleo fica o DNA, a receita de tudo o que ela faz.", "openstaxBone")],
  ["Canalículo", by({ 1: to(burrow, ...membrane), 2: to(burrow, ...membrane), 3: as("osso") })], ["Braço do osteócito", to(burrow, ...membrane)],
  ["Cartilagem hialina|Matriz da cartilagem|Lacuna|Gota de matriz|Proteoglicano (escova)|Sulfato de condroitina|Sulfato (carga negativa)", gristle],
  ["Proteoglicano", told(gristle, 4, "Escova de açúcar", "Um miolo de proteína com ramos de açúcar, que prendem a água. Esta é a maior de todas, a da cartilagem. As dos outros tecidos são menores.")],
  ["Condrócito", by({ 1: gristle, 2: maker("Fábrica do condrócito", "As folhas dobradas são o retículo rugoso. Nelas, a célula monta o colágeno e as outras proteínas do gel.", "openstaxConnective") })],
  ["Colágeno da cartilagem", (kind, at) => [...gristle(kind, at).slice(0, 2), ...fit(ropes().slice(1))]],
  ["Núcleo pulposo", as("disco", "nucleus pulposus")],

  // Colágeno e tecido de apoio
  ["Fibra de colágeno|Folha de colágeno|Tripla hélice de colágeno|Fibras em raio|Fibras em círculo", rope], ["Colágeno", mesh], ["Fibrila de colágeno|Faixas do colágeno", hard],
  ["Feixe de colágeno", (kind, at) => (kind === "cornea" ? own(kind) : rope(kind, at))],
  ["Tecido conjuntivo|Tecido frouxo|Tecido firme do colo|Túnica externa|Túnica albugínea|Adventícia|Submucosa|Lâmina própria|Derme|Colágeno da derme|Periósteo|Pericôndrio|Perimísio|Endomísio|Epineuro|Perineuro|Endoneuro|Capa do feixe|Cápsula|Cápsula de colágeno|Cápsula do baço|Cápsula do linfonodo|Cápsula do rim|Trabécula|Fibra reticular|Dura-máter|Dura-máter e aracnoide|Pia-máter|Estroma da íris|Cicatriz do corpo lúteo", loose],
  ["Fibroblasto|Tenócito", collagenWorks],

  // Músculo
  ["Fibra muscular|Fascículo|Miofibrila|Músculo|Músculo estriado", as("musculo")],
  ["Cardiomiócito|Músculo do coração", as("coracao")],
  ["Miosina · filamento grosso|Actina · filamento fino|Cabeça da miosina", home("musculo", "coracao", "liso", "eretil", "iris")],
  ["Actina|Miosina|Braço da miosina|Tropomiosina|Troponina|Calmodulina", protein],
  ["Retículo sarcoplasmático", told(past(as("musculo"), ...membrane), 4, "Membrana do retículo", "O retículo é uma rede de bolsas de membrana. Do lado de dentro fica guardado o cálcio.", undefined, "openstaxMuscle")],
  ["Núcleo da fibra", nucleus("Um dos núcleos da fibra", "A fibra do músculo é uma célula com muitos núcleos. Cada um guarda o DNA.", "openstaxMuscle")],

  // Nervo e cérebro
  ["Nervo|Fascículo do nervo", as("nervo")], ["Axônio com mielina|Nó de Ranvier", wire], ["Impulso|Sódio (Na⁺)", signal],
  ["Axônio", (kind, at) => (kind === "neuroHipofise" ? own(kind) : wire(kind, at))],
  ["Bainha de mielina|Voltas da mielina|Alça da mielina", coat(wire)], ["Célula de Schwann", coat(as("nervo"))], ["Oligodendrócito", coat(as("branca"))],
  ["Canal de sódio", by({ 3: signal, 4: protein })], ["Membrana do axônio", skins],
  ["Fio do olfato|Feixe de fios do olfato", as("olfato")],
  ["Axônios da neuro-hipófise|Terminal do axônio", as("neuroHipofise")],
  ["Microtúbulo", past(as("olfato"), rail, spiral, end("C"))],
  ["Corpúsculo de Meissner|Corpúsculo de Pacini", told(as("nervo"), 2, "O fio que sai do sensor", "Dentro do sensor está a ponta de um axônio. Quando a pele é apertada, nasce um sinal, que corre por um fio como estes.", undefined, "openstaxSenses")],
  ["Substância branca", as("branca")], ["Substância cinzenta|Dendrito|Espinho do dendrito|Sinapse|Fenda sináptica|Neurotransmissor|Glutamato", grey],
  ["Neurônio", (kind, at) => (at > 1 || greys.includes(kind) ? grey(kind, at) : own("ganglio"))],
  ["Botão do axônio", by({ 1: as("neuroHipofise"), 3: grey })], ["Receptor", by({ 3: grey, 4: protein })],
  ["Tecido do cérebro", as("cortex")], ["Gânglio|Plexo nervoso|Corpo do neurônio|Grumo de Nissl", as("ganglio")],
  ["Célula da glia|Astrócito|Micróglia|Célula satélite|Tecido de apoio|Pituícito|Célula de apoio", nucleus()],
  ["Epêndima|Célula ependimária", as("ependima")], ["Líquor|Plexo corioideo|Célula do plexo", as("plexo")],

  // Pele, pelo e unha
  ["Camada córnea|Corneócito (célula morta)|Filamento de queratina|Ponte de enxofre|Corneodesmossomo|Lâmina da unha", skinned],
  ["Pele do tímpano", as("pele")],
  ["Camada granulosa|Grânulo de queratina", told(skinned, 3, "É nisto que a célula vira", "A célula achata, enche de queratina e perde o núcleo. Logo acima ela já está morta, e fica assim.")],
  ["Hélice de queratina", protein],
  ["Epiderme viva|Camada espinhosa", nucleus("Núcleo de uma célula viva", "Aqui as células ainda estão vivas e têm núcleo, com o DNA dentro. As da camada morta já perderam o delas.", "openstaxSkinLayers")],
  ["Camada basal", nucleus("Núcleo de uma célula nova", "Nesta camada as células vivem se dividindo. Antes de cada divisão, a célula copia todo o seu DNA.", "openstaxNucleus")],
  ["Melanócito", by({ 2: nucleus() })],
  ["Pelo|Fio de cabelo|Folículo do pelo|Cutícula do pelo|Córtex do pelo|Medula do pelo|Células do córtex", as("pelo")],
  ["Glândula de suor", sweat],

  // Gordura
  ["Célula de gordura|Hipoderme (gordura)|Gordura|Gordura do coração|Gota de gordura do leite|Triglicerídeo", lard],
  ["Gota de gordura", home("omento", "suprarrenal")], ["Capa da gota", past(lard, lipid, end("P"))],

  // Dentro da célula
  ["Núcleo da célula|Cromatina apertada|Nucleossomo|Fio de DNA|Par de bases", nucleus()],
  ["Histona|Subunidade grande|Subunidade pequena|Proteína nova", protein],
  ["Capa do núcleo|Poro do núcleo", to(say(film, "Membrana do núcleo", "A capa do núcleo são duas membranas como esta, uma por dentro da outra. Os poros atravessam as duas.", undefined, "openstaxNucleus"), lipid, end("P"))],
  ["Nucléolo", to(nucleolus, ...factory("muco").slice(1))],
  ["Mitocôndria", power], ["Crista da mitocôndria", to(engine, fold, lipid, end("P"))], ["Membrana de dentro|Membrana de fora", pouch],
  ["ATP sintase", to(say(film, "Onde ela fica presa", "A ATP sintase atravessa uma membrana como esta. O hidrogênio passa por dentro dela, e ela gira e monta o ATP.", undefined, "pdbAtpSynthase"), spiral, end("C"))],
  ["DNA da mitocôndria", by({ 4: to(...dna().slice(2)) })],
  ["Retículo rugoso|Ribossomo|Luz do retículo", by({ 4: mucusWorks, 2: (kind, at) => (kind === "mama" ? own("mama") : (["pancreas", "salivar", "lacrimal"] as Kind[]).includes(kind) ? own("pancreas") : collagenWorks(kind, at)), 3: mucusWorks })],
  ["RNA mensageiro|RNA transportador", to(rna, end("N"))], ["Aminoácido", to(amino, end("N"))],
  ["Citoplasma", past(lard, ribosome, spiral, end("C"))],
  ["Complexo de Golgi", to(say(plant, "Golgi, ao lado da fábrica", "O Golgi são as bolsas curvas. Ele recebe as proteínas do retículo, termina e embala cada uma.", "As bolsinhas em volta levam e trazem o material.", "openstaxOrganelles"), ...pouch("omento", 1).slice(2))],
  ["Vesícula", by({ 2: to(say(plant, "De onde vêm as vesículas", "São as bolsinhas em volta do Golgi, as bolsas curvas. Elas levam o que a célula fabricou até a superfície.", "O Golgi recebe as proteínas do retículo, termina e embala cada uma.", "openstaxOrganelles"), ...pouch("omento", 1).slice(2)), 3: pouch })],
  ["Retículo liso", pouch], ["Cavéola|Membrana do cílio|Fosfolipídio", skins], ["Membrana da célula", by({ 3: skins })],
  ["Capa de açúcar", to(say(film, "Onde os açúcares se prendem", "Os açúcares da capa ficam presos nas gorduras e nas proteínas desta membrana, virados para fora da célula.", undefined, "openstaxMembrane"), lipid, end("P"))],
  ["Proteína da membrana", to(film, spiral, end("C"))], ["Cauda de gordura", to(film, lipid, end("C"))],
  ["Grão de enzima|Célula principal do estômago", home("pancreas", "salivar", "lacrimal")],
  ["Grão de hormônio", by({ 2: home("hipofise", "paratireoide", "neuroHipofise"), 3: (kind) => (kind === "neuroHipofise" ? [] : own("hipofise")) })],
  ["Grão de secreção|Célula secretora", as("prostata")],

  // Cílios, dobrinhas e costuras
  ["Célula ciliada|Cílio|Par central|Par de microtúbulos|Raio|Interior do cílio|Dineína|Tubulina alfa|Tubulina beta|Bronquíolo", sweeping],
  ["Microvilosidade", to(brush(), ...membrane)], ["Fio de actina|Trama de sustentação", to(actin, spiral, end("C"))],
  ["Junção apertada|Junção entre células", to(sealed, say(film, "Membranas encostadas", "A costura é feita de proteínas presas nas membranas das duas células. Elas se encostam e fecham o espaço.", undefined, "openstaxEpithelium"), spiral, end("C"))],
  ["Desmossomo|Fio de queratina", to(stitch, cord, spiral, end("C"))],

  // Forros e glândulas
  ["Epitélio", (kind) => own(kind === "tonsila" ? "boca" : kind)], ["Mucosa|Luz da cripta|Luz do tubo", (kind) => own(kind)], ["Luz da glândula", by({ 1: (kind) => own(kind), 2: as("estomago") })],
  ["Célula basal", nucleus("Núcleo de uma célula nova", "Desta célula nascem as outras do forro. Antes de cada divisão, ela copia todo o seu DNA.", "openstaxNucleus")],
  ["Célula do meio|Célula intermediária", nucleus()], ["Célula achatada|Célula de cobertura|Epitélio da córnea|Conjuntiva|Cripta da tonsila", as("boca")],
  ["Célula caliciforme|Célula de muco|Célula mucosa do colo", mucusWorks],
  ["Glândula de muco", (kind, at) => [own("salivar", "sublingual gland")[0], ...mucusWorks(kind, at).slice(1)]],
  ["Ácino|Célula do ácino|Luz do ácino", home("pancreas", "salivar", "lacrimal", "mama")],
  ["Ducto|Ducto da bile|Ducto da glândula|Luz do ducto|Célula do ducto|Canalículo da bile", as("ducto")],
  ["Glândula salivar", as("salivar")], ["Glândula lacrimal", as("lacrimal")],
  ["Lágrima", told(as("lacrimal"), 2, "De onde vem a lágrima", "Os cachos da glândula lacrimal soltam a lágrima, que escorre para a frente do olho.")],
  ["Célula do mesotélio|Pleura|Líquido pleural", as("pleura")], ["Serosa|Peritônio|Perimétrio|Epicárdio", cover],
  ["Superfície do ovário", told(as("pleura"), 2, "Uma camada só de células", "É assim que o ovário é coberto. Este desenho é da capa dos pulmões, que é parecida e tem células mais achatadas.", "Apesar do nome antigo, epitélio germinativo, não é daqui que vêm os óvulos.", "siuOvary")],

  // Digestão
  ["Glândula do estômago|Célula parietal|Canal do ácido|Ácido clorídrico|Cloreto (Cl⁻)", as("estomago")],
  ["Bomba de ácido", by({ 3: as("estomago"), 4: protein })], ["Hidrogênio (H⁺)", (kind, at) => [...(at > 3 && (kind === "estomago" || kind === "mucosaEstomago") ? own("estomago") : fluid(kind, at)).slice(0, 4), end("H")]],
  ["Cripta", as("grosso")], ["Vilosidade", as("delgado")], ["Enterócito", home("delgado", "grosso")],
  ["Vaso lactífero|Vaso que traz a linfa|Endotélio do vaso da linfa", as("linfatico")],
  ["Célula da vesícula", as("vesicula")], ["Transportador de glicose|Aquaporina", protein],
  ["Fígado|Placa de hepatócitos|Hepatócito|Glicogênio|Glicose solta|Ligação entre as glicoses", as("figado")], ["Pâncreas", as("pancreas")],

  // Pulmão e rim
  ["Alvéolo|Alvéolos|Parede do alvéolo|Ducto alveolar", as("pulmao")], ["Pneumócito tipo I", by({ 2: as("pulmao"), 3: skins })],
  ["Pneumócito tipo II|Corpo lamelar|Surfactante", foamy],
  ["Glomérulo|Capilar do glomérulo|Cápsula de Bowman|Espaço do filtrado|Filtrado|Podócito|Fenda de filtração|Ureia", as("rim")],
  ["Pé do podócito", past(as("rim"), lipid, end("P"))], ["Albumina", past(as("rim"), spiral, end("C"))], ["Túbulo|Túbulos do rim", tubule],

  // Defesa
  ["Linfócito", by({ 1: home("linfonodo", "timo", "baco", "linfatico", "tonsila"), 2: nucleus() })],
  ["Polpa branca|Centro germinativo|Folículo do linfonodo|Folículo da tonsila|Paracórtex|Cordão da medula|Tecido da tonsila", home("linfonodo", "baco", "tonsila")],
  ["Córtex do timo|Medula do timo|Corpúsculo do timo|Célula de apoio do timo", as("timo")],
  ["Plasmócito", maker("Fábrica de anticorpos", "As folhas dobradas são o retículo rugoso. Nelas, os ribossomos montam os anticorpos, as proteínas que grudam nos invasores.", "openstaxImmune")],

  // Hormônios
  ["Zona fasciculada|Célula da zona fasciculada|Cortisol", as("suprarrenal")], ["Zona glomerulosa|Zona reticular", steroid],
  ["Cordões de células|Célula acidófila|Célula basófila", as("hipofise")], ["Células principais|Célula principal da paratireoide", as("paratireoide")],
  ["Célula cromófoba|Célula oxífila", nucleus()],
  ["Tecido da tireoide|Células do folículo|Célula folicular|Coloide|Gota de coloide|Tireoglobulina|Tiroxina (T4)|Iodo", as("tireoide")],
  ["Pinealócito|Pinealócitos|Braço do pinealócito|Melatonina", as("pineal")],

  // Aparelho reprodutor e gravidez
  ["Túbulo seminífero|Espermatogônia|Espermatócito|Espermátide|Célula de Sertoli|Célula de Leydig", as("testiculo")],
  ["Espermatozoide|Cauda do espermatozoide", past(as("testiculo"), whip, ...own("bronquio").slice(2))],
  ["Tubo do epidídimo", as("epididimo")], ["Célula com franja|Estereocílio", home("epididimo", "deferente")],
  ["Bolsa da vesícula seminal", as("seminal")], ["Glândula da próstata", as("prostata")], ["Tecido erétil", as("eretil")],
  ["Prega da tuba", as("tuba")], ["Camada que descama|Camada que fica|Glândula do útero|Célula do endométrio", as("utero")], ["Reentrância do canal", as("coloUtero")],
  ["Folículo primordial|Folículo em crescimento|Folículo com líquido|Óvulo|Núcleo do óvulo", as("ovario")],
  ["Células da granulosa|Células da teca", past(as("ovario"), ...dna())], ["Zona pelúcida", by({ 1: as("ovario") })],
  ["Córtex do ovário", by({ 1: as("ovario"), 2: loose })], ["Líquido do folículo", by({ 1: as("ovario"), 2: fluid })],
  ["Corpo lúteo", told(as("ovario"), 2, "Antes, ele era um folículo", "Um folículo como este cresce, estoura e solta o óvulo. As células que sobram viram o corpo lúteo.", undefined, "seerOvaries")],
  ["Lóbulo da mama|Leite", as("mama")],
  ["Âmnio|Célula do âmnio|Líquido amniótico", as("amnio")], ["Placa coriônica|Placa basal|Vilosidade da placenta|Capilar do bebê", as("placenta")],
  ["Sinciciotrofoblasto", by({ 2: nucleus("Um dos núcleos da capa", "A capa da vilosidade é uma célula só, enorme, com muitos núcleos. Cada um guarda o DNA.", "siuPlacenta"), 3: skins })],
  ["Citotrofoblasto", nucleus()], ["Geleia de Wharton", as("cordao")], ["Célula da geleia", by({ 1: as("cordao"), 2: nucleus() })],

  // Olho, dente e juntas
  ["Retina|Cones e bastonetes|Bastonete|Cone|Discos do bastonete|Disco|Rodopsina|Retinal", as("retina")], ["Opsina", protein],
  ["Corpo do fotorreceptor|Núcleos dos fotorreceptores|Epitélio pigmentado", nucleus()],
  ["Camada de contatos|Contato com o próximo neurônio|Neurônios do meio", contacts], ["Células ganglionares|Fibras do nervo óptico", optic],
  ["Esclera", as("esclera")], ["Íris", as("iris")], ["Estroma da córnea|Ceratócito", as("cornea")],
  ["Membrana de Bowman", told(as("cornea"), 2, "Logo abaixo da membrana de Bowman", "A membrana de Bowman é uma folha grossa, logo depois do epitélio. Embaixo dela começa o miolo da córnea, com as células e as folhas de colágeno que você vê aqui.", undefined, "siuEye")],
  ["Epitélio do cristalino", told(as("cristalino"), 2, "Logo atrás do epitélio", "Na frente da lente fica uma fila de células baixas. Atrás dela estão as fibras: células que cresceram até quase atravessar a lente.", undefined, "siuEye")],
  ["Cristalino|Fibra do cristalino|Fibras do cristalino|Cristalina|Cristalina que protege as outras", as("cristalino")],
  ["Fibra zonular|Feixe de microfibrilas|Microfibrila|Fibrilina", as("zonula")],
  ["Humor aquoso", as("humor")], ["Humor vítreo", as("vitreo")], ["Célula do vítreo", by({ 1: as("vitreo"), 2: nucleus() })],
  ["Esmalte|Prisma do esmalte|Cristal do esmalte", as("esmalte")], ["Bainha do prisma", by({ 2: as("esmalte") })],
  ["Membrana sinovial|Líquido sinovial|Célula da sinóvia", as("sinovia")], ["Ácido hialurônico|Carga negativa", home("sinovia", "vitreo", "cordao")],
  ["Açúcar da cadeia", home("sinovia", "vitreo", "cordao", "hialina", "elastica", "disco")],

  // Moléculas pequenas e átomos
  ["Água", fluid], ["Glicose", past(fluid, own("figado")[3], end("O"))], ["Proteína dissolvida", past(fluid, spiral, end("C"))],
  ["Cálcio", by({ 4: (kind) => (kind === "esmalte" ? own("esmalte") : []), 5: to(end("CA")) })],
  ["Fosfato", by({ 4: (kind) => (kind === "esmalte" ? [...own("esmalte").slice(0, 4), end("P")] : []), 5: to(end("P")) })],
  ["Carbono|Cadeia da proteína|Dobra da gordura insaturada", to(end("C"))], ["Hidrogênio|Glicina", to(end("H"))],
  ["Nitrogênio|Adenina (A)|Colina (cabeça)|Prolina", to(end("N"))], ["Oxigênio|Timina (T)|Hidroxila (OH)|Grupo ácido|Glicerol", to(end("O"))],
  ["Fósforo", to(end("P"))], ["Enxofre", to(end("S"))],
];
const ways = new Map(table.flatMap(([names, way]) => names.split("|").map((n) => [n, way] as const)));

/** Nomes que não levam a um lugar próprio, e por quê. "Nome@2" vale só para a cena 2. */
export const noPlace: [why: string, names: string][] = [
  ["É uma força ou um raio de luz, não uma peça.", "Ligação covalente|Ponte de hidrogênio|Atração elétrica|Ligação com o ferro|Ligação que gira com a luz|Luz"],
  ["É uma marca, um limite ou um espaço vazio: o que está em volta tem caminho.", "Disco Z|Linha M|Vão entre moléculas|Outros prolongamentos|Bainha do prisma@3|Membrana da célula@2|Zona pelúcida@2|Matriz da mitocôndria"],
  ["Falta a cena das fibras de elastina.", "Fibra elástica|Lâminas elásticas|Membrana elástica interna"],
  ["Falta a cena da malha fina onde as células se apoiam.", "Membrana basal|Cápsula do cristalino"],
  ["Falta a cena do muco.", "Muco|Camada de muco|Muco do colo|Poeira presa no muco"],
  ["Falta a cena do pigmento.", "Melanina|Grão de melanina|Camada pigmentada|Melanócito@1"],
  ["Falta a cena desta parte vista de perto.", "Braço do astrócito|Sarcolema|Plaqueta|Grânulos|Germe engolido|Glândula sebácea|Ilhota|Medula da suprarrenal|Dentina|Célula que faz dentina|Endotélio da córnea|Mucosa do ouvido médio|Disco intercalar|Junção comunicante"],
  ["Falta a cena desta molécula.", "ATP|Colesterol|Potássio (K⁺)|Cálcio (Ca²⁺)|Cálcio que entra|Cálcio@4|Fosfato@4|Cálcio preso na proteína|Gás carbônico (CO₂)|Hormônio|Grão de hormônio@3|Titina|Espectrina|Filamento intermediário|Envelope da célula|Gordura entre as células|Membrana da fenda|Cauda da histona|DNA da mitocôndria@3"],
];

/** Cenas que vêm depois de `scene` (1 = tecido … 5 = átomos) quando se entra em `name`: exatamente 6 - scene, ou nada se o nome não leva a lugar próprio. */
export function branchFor(name: string, scene: number, kind: Kind): DeepStep[] | undefined {
  if (scene < 1 || scene > 5) return undefined;
  const rest = ways.get(name)?.(kind, scene).slice(scene - 1);
  return rest?.length === 6 - scene ? rest : undefined;
}
