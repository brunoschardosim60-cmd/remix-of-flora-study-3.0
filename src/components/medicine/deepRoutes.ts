import type { LayerId } from "./atlasLayers";
import { kindOf, plainName, type Kind } from "./deepKinds";
import type { Kit } from "./deepKit";
import { organRecipes } from "./deepOrganRoutes";
import {
  atom, blood, boneMarks, brain, brainMarks, bright, contract, dark, dead, disc, fibre, gelMarks, heart, mol, muscle, muscleMarks, nerve, nerveMarks, open, side, signal, skin, skinMarks, startFor, step, talk, tubes, vesselMarks,
  type DeepRoute, type DeepStep, type Recipe,
} from "./deepSteps";

export type { DeepRoute, DeepStep } from "./deepSteps";

const vessel = (tissue: string, wall: string, look: string, rest: DeepStep[], build: (r: number) => Promise<Kit>, source = "openstaxVessels", at = 0.34): Recipe => ({ radius }) => {
  // O tamanho vem do próprio vaso do modelo, dentro do que existe no corpo.
  const r = Math.min(14e-3, Math.max(0.25e-3, radius));
  return { tissue, grain: true, marks: vesselMarks(r), track: tubes, steps: [step(tissue + " por dentro", wall, look, source, () => build(r), at), ...rest] };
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

export const recipes: Record<Kind, Recipe> = {
  ...organRecipes,
  musculo: () => ({
    tissue: "Músculo esquelético", grain: true, marks: muscleMarks, track: side,
    steps: [
      step("Feixes do músculo", "O músculo é feito de feixes, e cada feixe é feito de fibras. Uma fibra é uma célula só, comprida como um fio.", "As capas claras entre os feixes levam vasos e nervos para dentro.", "openstaxMuscle", async () => (await muscle()).fasciculo("musculo"), 0.36),
      step("Fibra muscular", "Uma célula do músculo aberta. Ela é cheia de cordões, as miofibrilas, e são eles que encurtam.", "As listras são os sarcômeros, um atrás do outro. Os núcleos ficam na beirada.", "openstaxMuscle", async () => (await muscle()).fibra()),
      ...contract,
    ],
  }),
  coracao: () => ({
    tissue: "Músculo do coração", marks: [26e-3, ...muscleMarks.slice(1)], track: open,
    steps: [
      step("Parede do coração", "São três camadas. Por fora, o epicárdio, uma capa fina com gordura e os vasos coronários. No meio, o músculo que bate. Por dentro, o endocárdio, um forro liso.", "As fibras mudam de direção de uma camada para a outra: o coração aperta torcendo.", "openstaxHeart", async () => (await heart()).miocardio(), 0.34),
      step("Célula do coração", "Curta, se divide em Y e tem o núcleo bem no meio. É cheia de mitocôndrias, porque nunca para de trabalhar.", "As linhas escuras são os discos intercalares: prendem uma célula na outra e deixam o sinal passar.", "openstaxCardiacTissue", async () => (await heart()).cardiomiocito()),
      ...contract,
    ],
  }),
  osso: () => ({
    tissue: "Osso", grain: true, marks: boneMarks, track: side,
    steps: [
      step("Osso compacto e esponjoso", "Por fora o osso é denso, feito de cilindros colados. Por dentro são traves finas, com medula óssea nos espaços.", "Cada cilindro é um ósteon. O furo no meio leva vasos e nervos: osso é tecido vivo.", "openstaxBone", async () => (await fibre()).osso(), 0.3),
      step("Célula do osso", "O osteócito mora numa câmara dentro do osso duro e cuida dos minerais em volta.", "Os braços passam por túneis finos. Por eles, uma célula alimenta a outra.", "openstaxBone", async () => (await fibre()).osteocito()),
      step("Colágeno com mineral", "Cordas de colágeno cobertas de cristais. O colágeno deixa o osso flexível e o cristal deixa duro.", "Sem mineral o osso dobraria. Sem colágeno, quebraria fácil.", "openstaxBone", async () => (await fibre()).fibrilas("osso")),
      step("Moléculas de colágeno", "Cada fio é uma corda de três cadeias. Os cristais se encaixam entre elas.", "As cordas ficam em fila, com pequenos vãos, e os cristais ocupam esses espaços.", "pdbCollagen", async () => (await fibre()).tropocolageno("osso")),
      step("Cristal do osso", "Hidroxiapatita: cálcio, fosfato e hidroxila em fileiras que se repetem.", "É essa arrumação certinha que faz dele um cristal.", "openstaxBone", async () => (await mol()).apatita()),
      atom("CA"),
    ],
  }),
  hialina: () => cartilage("Cartilagem hialina", "hialina", "Lisa e firme. Cobre as pontas dos ossos, liga as costelas ao esterno e dá forma ao nariz."),
  elastica: () => cartilage("Cartilagem elástica", "elastica", "Tem fibras elásticas: dobra e volta à forma, como na orelha."),
  disco: ({ name }) => {
    const core = /pulposus/i.test(name), base = cartilage("Disco da coluna", core ? "hialina" : "fibrosa", "");
    return {
      ...base, track: open, marks: [startFor(10.5e-3, 0.3, base.marks[1]), ...base.marks.slice(1)],
      steps: [
        core ? step("Miolo do disco", "Um gel com muita água, preso no meio do disco. Junto com o anel, ele amortece os trancos.", "Na hérnia de disco, este gel escapa pelo anel e pode apertar um nervo.", "kenhubDiscs", async () => (await disc()).disco("miolo"), 0.3)
          : step("Disco em corte", "Fica entre duas vértebras. Por fora, um anel de folhas de colágeno; no meio, um gel.", "As fibras de uma folha correm para um lado, e as da folha vizinha, para o outro.", "kenhubDiscs", async () => (await disc()).disco("anel"), 0.3),
        { ...base.steps[1], title: "Célula do disco", text: "É parecida com a da cartilagem: fabrica o colágeno e o gel em volta dela.", look: "No adulto o disco não tem vasos próprios. O alimento vem do sangue que passa por fora dele.", source: "kenhubDiscs" },
        { ...base.steps[2], title: "Gel do disco" },
        ...base.steps.slice(3),
      ],
    };
  },
  arteria: vessel("Artéria", "Três camadas. A do meio, de músculo, é a mais grossa: aguenta a pressão e muda a largura do vaso.", "O sangue vem em pulsos. A parede estica um pouco a cada batimento e volta.", bright, async (r) => (await blood()).vaso("arteria", r)),
  aorta: vessel("Artéria grande", "A parede tem dezenas de folhas elásticas, uma sobre a outra. Ela estica quando o coração bate e volta, empurrando o sangue.", "O sangue vem em pulsos, com oxigênio e vermelho-vivo.", bright, async (r) => (await blood()).vaso("aorta", r), "aortaReview", 0.4),
  arteriaPulmonar: vessel("Artéria pulmonar", "É artéria porque sai do coração. Mas leva sangue com pouco oxigênio, a caminho do pulmão.", "O sangue é vermelho escuro. No pulmão ele pega oxigênio e clareia.", dark, async (r) => (await blood()).vaso("arteria", r, { poor: true })),
  veia: (o) => {
    const has = valved.test(o.name);
    return vessel("Veia", "Parede fina e espaço grande. A capa de fora é a camada mais larga. A pressão é baixa, e o sangue corre quase sem pulso.", has ? "As duas abas claras são a valva. Elas apontam para o coração: o sangue vai e não consegue voltar." : "O sangue é vermelho escuro. O azul que se vê na pele é efeito da luz.", dark, async (r) => (await blood()).vaso("veia", r, { valve: has }), "openstaxVessels", has ? 0.28 : 0.34)(o);
  },
  veiaPulmonar: vessel("Veia pulmonar", "É veia porque chega ao coração. Mas traz sangue rico em oxigênio, direto do pulmão.", "Compare com as outras veias: aqui o sangue é vermelho-vivo.", bright, async (r) => (await blood()).vaso("veia", r, { poor: false, valve: false })),
  seioVenoso: vessel("Seio venoso", "Um canal dentro da dura-máter, a capa dura do cérebro. Recolhe o sangue que já passou pelo cérebro.", "A parede é de colágeno, revestida pelas mesmas células achatadas dos vasos.", dark, async (r) => (await blood()).vaso("veia", r, { valve: false, sinus: true })),
  nervo: ({ radius }) => {
    const r = Math.min(9e-3, Math.max(0.3e-3, radius));
    return {
      tissue: "Nervo", grain: true, marks: nerveMarks(r), track: tubes,
      steps: [
        step("Nervo aberto", "Um cabo com feixes de fios. Cada fio é o axônio de um neurônio.", "São três capas: uma no nervo inteiro, uma em cada feixe e uma em cada fio.", "openstaxPns", async () => (await nerve()).nervo(r), 0.34),
        step("Axônios com mielina", "A mielina é uma capa de gordura enrolada no axônio. Com ela o sinal corre mais rápido.", "Só um intervalo da mielina cabe nesta tela, porque o próximo fica longe. O sinal pula de um para o outro.", "openstaxNervousTissue", async () => (await nerve()).axonios()),
        ...signal,
      ],
    };
  },
  // No boneco este nervo são fiapos de menos de 1 mm: a cena mostra um deles.
  olfato: () => {
    const r = 0.4e-3;
    return {
      tissue: "Nervo do olfato", grain: true, marks: [11 * r, 7e-6, 0.75e-6, 50e-9, 2.5e-9, 0.6e-9, 0.05e-9], track: tubes,
      steps: [
        step("Nervo do olfato aberto", "Este é um dos cerca de 20 ramos. Cada fio dele sai de uma célula que sente cheiro, lá no alto do nariz.", "Os ramos passam por furinhos do osso etmoide e chegam ao bulbo olfatório, já no cérebro.", "elsevierOlfactory", async () => (await nerve()).nervo(r, true), 0.3),
        step("Fios do olfato", "São finíssimos: cada um tem 0,2 milésimo de milímetro. E não têm a capa de mielina dos outros nervos.", "As células do olfato são trocadas de tempos em tempos. Os fios novos crescem seguindo os antigos.", "elsevierOlfactory", async () => (await nerve()).fiosFinos()),
        step("O sinal no fio sem capa", "O sódio entra em cada pedacinho da membrana, um depois do outro. O sinal corre sem pular, e mais devagar.", "Nos nervos com mielina é diferente: o sinal pula de um intervalo da capa para o outro.", "openstaxActionPotential", async () => (await nerve()).fiosFinos(true)),
        ...signal.slice(1),
      ],
    };
  },
  cortex: grey("Córtex do cérebro", "cortex", "A camada de fora, cinzenta, tem os corpos dos neurônios. Por dentro está a branca, feita dos fios deles.", "Os corpos dos neurônios formam camadas. Depois da última começa a substância branca, só de fios bem finos.", "openstaxCns"),
  cerebelo: grey("Córtex do cerebelo", "cerebelo", "Folhas finas de substância cinzenta por fora e branca por dentro. Ajuda a acertar os movimentos.", "As células maiores, em fila, são as de Purkinje.", "openstaxCns"),
  nucleo: grey("Núcleo do cérebro", "nucleo", "Um grupo de corpos de neurônios dentro do cérebro ou da medula espinal, cercado de fios.", "É cinzento como o córtex: onde há corpos de neurônios, a cor é essa.", "openstaxNervousTissue"),
  medula: grey("Tronco e medula", "medula", "Aqui é o contrário do cérebro: os fios brancos ficam por fora e os corpos dos neurônios, por dentro.", "Os fios de fora sobem com as sensações e descem com as ordens.", "openstaxCns"),
  pele: () => skinRoute("Pele", "fina", "Três camadas: epiderme por fora, derme no meio e gordura no fundo.", "A epiderme não tem vasos. As alças vermelhas chegam perto dela com sangue novo e voltam roxas, para a vênula."),
  peleGrossa: () => skinRoute("Pele grossa", "grossa", "Na palma e na sola não há pelo, e a camada morta é bem mais grossa, para aguentar o atrito.", "As ondas da superfície são as cristas das digitais.", ),
  couro: () => skinRoute("Couro cabeludo", "cabeluda", "Pele cheia de pelos. Cada um nasce numa bolsa funda, o folículo.", "Junto de cada pelo há uma glândula de sebo e um músculo que o arrepia."),
};
function cartilage(tissue: string, kind: "hialina" | "elastica" | "fibrosa", text: string): ReturnType<Recipe> {
  return {
    tissue, marks: gelMarks, track: side,
    steps: [
      step(tissue, text + " Por dentro não há vasos.", "O sangue chega só até a capa de fora. Daí em diante os nutrientes passam devagar pelo gel.", "siuSkeleton", async () => (await fibre()).cartilagem(kind)),
      step("Célula da cartilagem", "O condrócito fabrica o gel que o cerca. Mora numa câmara, sozinho ou em pequenos grupos.", "As células em grupo nasceram da mesma célula.", "siuSkeleton", async () => (await fibre()).condrocito(kind)),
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
      step("Epiderme", "As células nascem no fundo, vão para a superfície e morrem no caminho. A camada de fora é pele morta, trocada em cerca de quatro semanas.", "Veja a célula mudar: alta no fundo, deitada e fina perto da superfície.", "openstaxSkinLayers", async () => (await skin()).epiderme(kind)),
      ...dead,
    ],
  };
}

/** Caminho do zoom para uma peça do atlas. */
export function routeFor(part: { raw: string; layer: LayerId }, radius = 1.5e-3): DeepRoute | undefined {
  const kind = kindOf(part.raw, part.layer);
  if (!kind) return undefined;
  const name = plainName(part.raw), route = recipes[kind]({ radius, name });
  return { ...route, kind, key: kind + ":" + route.marks[0].toExponential(2) + ":" + route.steps[0].look };
}
