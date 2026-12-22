import type { Annex, Feature, Knot, Landmark, LumenRoute, Region, Station, Vec } from "./lumenRoutes";

/**
 * Via aérea num caminho só: do nariz (ou da boca) até a divisão lobar, passando pela carina sem parar.
 * O nariz tem as duas cavidades, que se juntam atrás do septo; a faringe se abre para a boca; e na carina
 * os dois brônquios principais existem de verdade: a câmera segue por um e o outro fica à vista.
 * Medidas em centímetros. Textos conferidos em OpenStax Anatomy and Physiology 2e (7.2, 22.1 e 23.3).
 */
export type AirwayId = "via-aerea" | "via-aerea-boca" | "via-aerea-esquerda" | "via-aerea-boca-esquerda";
export const airwayIds: AirwayId[] = ["via-aerea", "via-aerea-esquerda", "via-aerea-boca", "via-aerea-boca-esquerda"];

const mucosa = "#d98a86",
  pale = "#e3a59b",
  skin = "#c9927a",
  tongueRed = "#c56a66";

const moved = ([x, y, z]: Vec, dy: number, dz: number): Vec => [x, y + dy, z + dz];

/** Língua e dentes, na posição da boca do trajeto do alimento; `dy` e `dz` levam o conjunto para outro lugar. */
export function mouthParts(dy = 0, dz = 0): { tongue: Feature; teeth: Feature } {
  return {
    tongue: {
      kind: "tongue",
      path: ([[0, -2.0, 0.5], [0, -1.35, 0.95], [0, -0.95, 1.9], [0, -0.9, 3.2], [0, -0.92, 4.6], [0, -0.82, 5.7]] as Vec[]).map((p) => moved(p, dy, dz)),
      width: [1.0, 1.35, 1.55, 1.6, 1.4, 0.85],
      height: [0.3, 0.42, 0.52, 0.5, 0.42, 0.26],
      color: tongueRed,
    },
    teeth: { kind: "teeth", center: moved([0, 0.14, 1.9], dy, dz), half: 2.02, depth: 4.25, scale: 0.78 },
  };
}

/** Quanto a boca do trajeto do alimento anda para se encaixar à frente desta faringe. */
const MOUTH: [number, number] = [-2.2, 0.9];

const palatineTonsils = (at: number, width: number): Feature[] => [
  { kind: "mound", at, width, toward: { right: 1 }, height: 0.35, spread: 0.5, color: "#cf7a70" },
  { kind: "mound", at, width, toward: { left: 1 }, height: 0.35, spread: 0.5, color: "#cf7a70" },
];

// ───────────── Entrada pelo nariz ─────────────

const noseRegions: Region[] = [
  { id: "vestibulo", name: "Vestíbulo nasal", color: skin, up: "superior", mirror: true, features: [{ kind: "hairs", count: 170 }] },
  { id: "cavidade-nasal", name: "Cavidade nasal", color: mucosa, up: "superior", mirror: true, features: [{ kind: "conchae" }] },
  // As duas cavidades terminam lado a lado; daqui em diante a luz é uma só.
  { id: "coanas", name: "Coanas", color: mucosa, up: "superior", features: [{ kind: "split", axis: "right", child: 0.52, gap: 0.08, merge: true }] },
  {
    id: "nasofaringe",
    name: "Nasofaringe",
    color: mucosa,
    up: "superior",
    features: [
      { kind: "mound", at: 0.28, width: 0.12, toward: { right: 1, posterior: 0.2 }, height: 0.3, spread: 0.45 },
      { kind: "mound", at: 0.28, width: 0.12, toward: { left: 1, posterior: 0.2 }, height: 0.3, spread: 0.45 },
      { kind: "mound", at: 0.4, width: 0.2, toward: { posterior: 1, superior: 0.6 }, height: 0.22, spread: 0.9 },
      // Palato mole visto por trás: uma prateleira na parede da frente, de onde pende a úvula.
      { kind: "mound", at: 0.84, width: 0.075, toward: { anterior: 1 }, height: 0.24, spread: 0.95, color: "#dc8d86" },
      { kind: "leaf", at: 0.86, length: 0.78, width: 0.42, toward: { anterior: 1 }, hang: true, swallow: 1.15, color: "#dc8580" },
    ],
  },
  {
    id: "orofaringe",
    name: "Orofaringe",
    color: mucosa,
    up: "anterior",
    features: [
      { kind: "opening", at: 0.36, width: 0.22, toward: { anterior: 1 }, spread: 0.9, depth: 0.45, annex: "boca", tonsils: true },
      { kind: "mound", at: 0.76, width: 0.09, toward: { anterior: 1 }, height: 0.24, spread: 0.75, color: tongueRed, frill: 9 },
    ],
  },
];
const noseKnots: Knot[] = [
  { p: [-0.85, -0.35, 9.7], r: 0.55, aspect: 1.3, region: "vestibulo" },
  { p: [-0.8, 0.2, 8.9], r: 0.6, aspect: 1.5, region: "vestibulo" },
  { p: [-0.7, 0.9, 7.9], r: 0.55, aspect: 2.5, region: "cavidade-nasal" },
  { p: [-0.62, 1.3, 6.2], r: 0.53, aspect: 3, region: "cavidade-nasal" },
  { p: [-0.6, 1.3, 4.2], r: 0.52, aspect: 3, region: "cavidade-nasal" },
  { p: [-0.6, 1.25, 3.2], r: 0.52, aspect: 2.6, region: "cavidade-nasal" },
  { p: [-0.6, 1.2, 2.4], r: 0.52, aspect: 2.3, region: "cavidade-nasal" },
  { p: [0, 1.2, 2.4], r: 1.02, aspect: 2.3, region: "coanas", cut: true },
  { p: [0, 1.15, 1.6], r: 1.05, aspect: 1.15, region: "nasofaringe" },
  { p: [0, 0.75, 0.75], r: 1.1, aspect: 1.05, region: "nasofaringe" },
  { p: [0, -0.2, 0.15], r: 1.1, region: "nasofaringe" },
  { p: [0, -1.2, 0], r: 1.1, region: "orofaringe" },
  { p: [0, -2.8, 0.15], r: 1.06, region: "orofaringe" },
];
const mouthBehind = mouthParts(...MOUTH);
/** A boca vista da faringe: vai das fauces aos lábios. */
const mouthAnnex: Annex = {
  id: "boca",
  open: true,
  lamp: 1.1,
  regions: [
    { id: "boca-fundo", name: "Cavidade oral", color: mucosa, up: "superior", features: [mouthBehind.tongue, mouthBehind.teeth] },
    { id: "boca-labios", name: "Lábios", color: "#c98580", up: "superior" },
  ],
  knots: [
    { p: [0, -2.25, 2.0], r: 1.5, aspect: 0.68, region: "boca-fundo" },
    { p: [0, -2.1, 2.7], r: 2.1, aspect: 0.55, region: "boca-fundo" },
    { p: [0, -2.0, 4.5], r: 2.4, aspect: 0.5, region: "boca-fundo" },
    { p: [0, -2.1, 6.5], r: 2.2, aspect: 0.5, region: "boca-fundo" },
    { p: [0, -2.2, 7.5], r: 1.4, aspect: 0.5, region: "boca-labios" },
    { p: [0, -2.2, 8.1], r: 1.0, aspect: 0.45, region: "boca-labios" },
  ],
};
const noseStations: Station[] = [
  {
    at: ["vestibulo", 0.05],
    title: "Narina e vestíbulo",
    text: "O nariz é a principal entrada e saída do ar. São duas narinas, e o septo separa a cavidade nasal em direita e esquerda. Aqui dentro, pelos e glândulas sebáceas retêm partículas grandes.",
    observe: "Este caminho entra pela narina direita. A esquerda corre ao lado, do outro lado do septo.",
    sourceId: "openstaxRespiratoryAnatomy",
    back: {
      title: "Saída pela narina",
      text: "O nariz é a principal saída do ar. A outra narina fica ao lado, do outro lado do septo.",
    },
  },
  {
    at: ["cavidade-nasal", 0.1],
    title: "Cavidade nasal e conchas",
    text: "A parede lateral tem três projeções ósseas: as conchas superior, média e inferior. Elas aumentam o contato do ar com a mucosa, que aquece, umedece e limpa o ar.",
    observe: "A cavidade é alta e estreita. As conchas ficam na parede lateral; o septo, do lado oposto.",
    sourceId: "openstaxRespiratoryAnatomy",
  },
  {
    at: ["coanas", 0.02],
    title: "As duas cavidades se juntam",
    text: "As cavidades direita e esquerda se abrem atrás, lado a lado, pelas coanas, ou narinas internas. Entre elas fica o vômer, o osso que forma a parte de trás do septo.",
    observe: "O septo acaba aqui. O ar das duas narinas segue junto para a faringe.",
    sourceId: "openstaxSkull",
    back: {
      title: "As duas coanas",
      text: "Aqui o ar se divide entre as duas cavidades nasais. A coluna no meio é a borda de trás do septo, formada pelo vômer. De cada lado há uma coana. Seguimos pela direita.",
    },
  },
  {
    at: ["nasofaringe", 0.2],
    title: "Nasofaringe",
    text: "As tubas auditivas, que se comunicam com a orelha média, abrem-se nas paredes laterais. No teto fica a tonsila faríngea, ou adenoide, um agregado de tecido linfoide.",
    observe: "Procure as elevações laterais em torno dos óstios das tubas.",
    sourceId: "openstaxRespiratoryAnatomy",
  },
  {
    at: ["nasofaringe", 0.72],
    title: "Palato mole e úvula",
    text: "A úvula tem forma de gota e pende da ponta do palato mole. Quando você engole, os dois balançam para cima e fecham a nasofaringe, para o alimento não subir ao nariz.",
    observe: "Aqui a úvula é vista por trás, pendurada na parede da frente.",
    sourceId: "openstaxRespiratoryAnatomy",
  },
  {
    at: ["orofaringe", 0.42],
    title: "Orofaringe e boca",
    text: "A abertura na frente são as fauces, a passagem entre a boca e a orofaringe. A faringe recebe ar do nariz e também ar e alimento da boca. Por isso o ar pode entrar pelos dois caminhos.",
    observe: "A câmera olha para a boca: a língua embaixo, os dentes ao fundo e as tonsilas palatinas dos lados.",
    sourceId: "openstaxEsophagus",
  },
];
const noseLandmarks: Landmark[] = [
  { name: "Pelos do vestíbulo", at: ["vestibulo", 0.45], toward: { inferior: 1 } },
  { name: "Concha inferior", at: ["cavidade-nasal", 0.35], toward: { right: 1, inferior: 0.8 } },
  { name: "Concha média", at: ["cavidade-nasal", 0.55], toward: { right: 1, superior: 0.15 } },
  { name: "Concha superior", at: ["cavidade-nasal", 0.75], toward: { right: 1, superior: 0.95 } },
  { name: "Septo nasal", at: ["cavidade-nasal", 0.4], toward: { left: 1 } },
  { name: "Coana direita", at: ["coanas", 0.03], toward: { right: 1 }, depth: 0.42 },
  { name: "Coana esquerda", at: ["coanas", 0.03], toward: { left: 1 }, depth: 0.42 },
  { name: "Septo · vômer", at: ["coanas", 0.1], toward: { superior: 1 }, depth: 0.45 },
  { name: "Óstio da tuba auditiva", at: ["nasofaringe", 0.28], toward: { right: 1, posterior: 0.2 } },
  { name: "Tonsila faríngea", at: ["nasofaringe", 0.4], toward: { posterior: 1, superior: 0.6 } },
  { name: "Úvula", at: ["orofaringe", 0.1], toward: { anterior: 1 }, depth: 0.5 },
  { name: "Boca", at: ["orofaringe", 0.36], toward: { anterior: 1 }, depth: -1.6 },
  { name: "Língua", at: ["orofaringe", 0.5], toward: { anterior: 1 }, depth: -0.35 },
  { name: "Tonsila palatina", at: ["orofaringe", 0.36], toward: { right: 1, anterior: 0.95 }, depth: -0.12 },
  { name: "Tonsila palatina", at: ["orofaringe", 0.37], toward: { left: 1, anterior: 0.95 }, depth: -0.12 },
];

// ───────────── Entrada pela boca ─────────────

const mouthInside = mouthParts(...MOUTH);
const oralRegions: Region[] = [
  { id: "labios", name: "Lábios", color: "#c98580", up: "superior" },
  { id: "cavidade-oral", name: "Cavidade oral", color: mucosa, up: "superior", features: [mouthInside.tongue, mouthInside.teeth] },
  {
    id: "istmo",
    name: "Palato mole e úvula",
    color: mucosa,
    up: "superior",
    features: [
      { kind: "velum", at: 0.5, width: 0.2, depth: 0.3 },
      { kind: "leaf", at: 0.5, length: 0.8, width: 0.5, toward: { superior: 1 }, hang: true, swallow: 1.15, color: "#dc8580" },
      ...palatineTonsils(0.72, 0.18),
    ],
  },
  {
    id: "orofaringe",
    name: "Orofaringe",
    color: mucosa,
    up: "anterior",
    features: [{ kind: "opening", at: 0.26, width: 0.2, toward: { superior: 1, posterior: 0.35 }, spread: 0.7, depth: 0.4, annex: "nasofaringe" }],
  },
];
const oralKnots: Knot[] = [
  { p: [0, -2.2, 8.1], r: 0.9, aspect: 0.45, region: "labios" },
  { p: [0, -2.2, 7.5], r: 1.4, aspect: 0.5, region: "labios" },
  { p: [0, -2.1, 6.5], r: 2.2, aspect: 0.5, region: "cavidade-oral" },
  { p: [0, -2.0, 4.5], r: 2.4, aspect: 0.5, region: "cavidade-oral" },
  { p: [0, -2.1, 2.7], r: 2.1, aspect: 0.55, region: "cavidade-oral" },
  { p: [0, -2.25, 1.4], r: 1.5, aspect: 0.75, region: "istmo" },
  { p: [0, -2.85, 0.35], r: 1.35, region: "orofaringe" },
  { p: [0, -3.7, 0.15], r: 1.12, region: "orofaringe" },
];
/** A nasofaringe vista da boca: sobe atrás do palato mole e fecha no teto. */
const nasoAnnex: Annex = {
  id: "nasofaringe",
  regions: [{ id: "naso", name: "Nasofaringe", color: mucosa, up: "anterior" }],
  knots: [
    { p: [0, -1.0, -0.35], r: 0.95, region: "naso" },
    { p: [0, -0.3, -0.2], r: 1.05, region: "naso" },
    { p: [0, 0.6, 0.3], r: 1.1, region: "naso" },
    { p: [0, 1.2, 1.0], r: 0.95, region: "naso" },
    { p: [0, 1.45, 1.7], r: 0.08, region: "naso" },
  ],
};
const oralStations: Station[] = [
  {
    at: ["labios", 0.05],
    title: "O ar também entra pela boca",
    text: "O nariz é a principal entrada do ar, mas a faringe também recebe ar da boca. Os dois caminhos se encontram na orofaringe.",
    observe: "Por aqui o ar não passa pelas conchas nasais.",
    sourceId: "openstaxEsophagus",
    back: { title: "Saída pela boca", text: "O ar também pode sair pela boca. O nariz continua sendo a principal entrada e saída." },
  },
  {
    at: ["cavidade-oral", 0.35],
    title: "Boca e língua",
    text: "A língua ocupa o assoalho da boca e o palato duro forma o teto, que separa a boca da cavidade nasal. As tonsilas linguais ficam na base da língua, lá atrás.",
    observe: "A câmera passa por cima da língua, entre os dentes de cima e os de baixo.",
    sourceId: "openstaxEsophagus",
  },
  {
    at: ["istmo", 0.1],
    title: "Fauces, úvula e tonsilas",
    text: "Do palato mole pende a úvula, e dele descem dois arcos de cada lado: o palatoglosso, na frente, e o palatofaríngeo, atrás. Entre eles ficam as tonsilas palatinas.",
    observe: "Este é o portão entre a boca e a orofaringe: as fauces.",
    sourceId: "openstaxEsophagus",
  },
  {
    at: ["orofaringe", 0.3],
    title: "Orofaringe",
    text: "O ar que veio da boca encontra aqui o caminho do nariz. A orofaringe conduz ar e alimento; a nasofaringe, acima, conduz só ar.",
    observe: "A abertura acima e atrás leva à nasofaringe e às duas cavidades nasais.",
    sourceId: "openstaxRespiratoryAnatomy",
  },
];
const oralLandmarks: Landmark[] = [
  { name: "Língua", at: ["cavidade-oral", 0.5], toward: { inferior: 1 }, depth: 0.45 },
  { name: "Palato duro", at: ["cavidade-oral", 0.4], toward: { superior: 1 } },
  { name: "Úvula", at: ["istmo", 0.55], toward: { superior: 1 }, depth: 0.5 },
  { name: "Tonsila palatina", at: ["istmo", 0.72], toward: { right: 1 } },
  { name: "Tonsila palatina", at: ["istmo", 0.73], toward: { left: 1 } },
  { name: "Para a nasofaringe", at: ["orofaringe", 0.26], toward: { superior: 1, posterior: 0.35 } },
];

// ───────────── Da laringofaringe à carina ─────────────

const lowerRegions: Region[] = [
  { id: "laringofaringe", name: "Laringofaringe", color: mucosa, up: "anterior", features: [{ kind: "leaf", at: 0.55, length: 1.5, width: 1.25 }] },
  {
    id: "laringe",
    name: "Laringe",
    color: pale,
    up: "anterior",
    features: [
      { kind: "vestibular", at: 0.34, width: 0.07 },
      { kind: "ventricle", at: 0.45, width: 0.05 },
      { kind: "glottis", at: 0.56, width: 0.055 },
    ],
  },
  { id: "traqueia", name: "Traqueia", color: pale, up: "anterior", features: [{ kind: "rings", count: 18, height: 0.08 }] },
  { id: "carina", name: "Carina", color: pale, up: "anterior", features: [{ kind: "split", axis: "right", child: 0.68, other: 0.56 }] },
];
const lowerKnots: Knot[] = [
  { p: [0, -4.4, 0.5], r: 0.95, region: "laringofaringe" },
  { p: [0, -5.4, 0.9], r: 0.8, region: "laringe" },
  { p: [0, -6.4, 1], r: 0.72, region: "laringe" },
  { p: [0, -7.6, 1], r: 0.75, region: "laringe" },
  { p: [0, -8.6, 0.95], r: 0.85, region: "traqueia" },
  { p: [0, -12, 0.6], r: 0.9, region: "traqueia" },
  { p: [0, -16, 0.1], r: 0.9, region: "traqueia" },
  { p: [0, -19.6, -0.4], r: 0.9, region: "carina" },
  { p: [0, -21, -0.6], r: 0.9, region: "carina" },
];
const lowerStations: Station[] = [
  {
    at: ["laringofaringe", 0.25],
    title: "Epiglote",
    text: "Lâmina flexível de cartilagem elástica que cobre a entrada da traqueia durante a deglutição. Assim o alimento segue para o esôfago, atrás da laringe.",
    observe: "Na respiração ela fica erguida e parada, como aqui. Ela só se dobra quando você engole: veja no trajeto da boca e faringe.",
    sourceId: "openstaxRespiratoryAnatomy",
  },
  {
    at: ["laringe", 0.22],
    title: "Pregas vestibulares e vocais",
    text: "As pregas vestibulares, ou falsas cordas vocais, ficam acima das pregas vocais verdadeiras. A glote é formada por essas pregas e pelo espaço entre elas.",
    observe: "Ligue a respiração: no modelo, a fenda entre as pregas vocais se abre na inspiração e se estreita na expiração.",
    sourceId: "openstaxRespiratoryAnatomy",
  },
  {
    at: ["traqueia", 0.06],
    title: "Traqueia",
    text: "Formada por 16 a 20 cartilagens hialinas em forma de C. Atrás, uma membrana flexível com o músculo traqueal fecha os anéis; esse músculo se contrai para forçar o ar na expiração.",
    observe: "Os anéis aparecem como sulcos transversais. A parede posterior, embaixo na tela, é lisa e plana.",
    sourceId: "openstaxRespiratoryAnatomy",
  },
];
const lowerLandmarks: Landmark[] = [
  { name: "Epiglote", at: ["laringofaringe", 0.4], toward: { anterior: 1 }, depth: 0.55 },
  { name: "Prega vestibular", at: ["laringe", 0.34], toward: { right: 1 } },
  { name: "Prega vocal", at: ["laringe", 0.56], toward: { left: 1 } },
  { name: "Glote", at: ["laringe", 0.56], toward: { anterior: 1 }, depth: 0.1 },
  { name: "Cartilagem traqueal", at: ["traqueia", 0.2], toward: { anterior: 1, right: 0.4 } },
  { name: "Parede membranosa · músculo traqueal", at: ["traqueia", 0.3], toward: { posterior: 1 } },
  { name: "Carina", at: ["carina", 0.97], toward: { posterior: 1 }, depth: 0.05 },
  { name: "Brônquio principal direito", at: ["carina", 0.92], toward: { right: 1 }, depth: 0.5, sign: "mais largo, curto e vertical" },
  { name: "Brônquio principal esquerdo", at: ["carina", 0.92], toward: { left: 1 }, depth: 0.5, sign: "mais estreito, longo e inclinado" },
];

// ───────────── Brônquios principais ─────────────

type Bronchus = Pick<LumenRoute, "regions" | "knots" | "stations" | "landmarks"> & { branches: NonNullable<LumenRoute["branches"]> };
/** Cada brônquio começa no centro da sua abertura na carina e na direção da traqueia, para a passagem não ter degrau. */
export const bronchi: Record<"direito" | "esquerdo", Bronchus> = {
  direito: {
    regions: [
      { id: "principal", name: "Brônquio principal direito", color: pale, up: "anterior", features: [{ kind: "rings", count: 4, height: 0.06 }] },
      { id: "lobar", name: "Divisão lobar", color: pale, up: "anterior", features: [{ kind: "split", axis: "right", child: 0.42 }] },
    ],
    knots: [
      { p: [-0.68, -21, -0.6], r: 0.68, region: "principal" },
      { p: [-0.68, -21.45, -0.664], r: 0.68, region: "principal" },
      { p: [-1.2, -22.5, -0.75], r: 0.68, region: "principal" },
      { p: [-1.75, -23.6, -0.85], r: 0.66, region: "lobar" },
      { p: [-2.15, -24.6, -0.95], r: 0.58, region: "lobar" },
    ],
    stations: [
      {
        at: ["principal", 0.1],
        title: "Brônquio principal direito",
        text: "Mais largo, mais curto e mais vertical que o esquerdo. Por isso recebe com mais frequência corpos estranhos aspirados.",
        observe: "Este trajeto é curto e desce quase em linha reta, como continuação da traqueia.",
        sourceId: "statpearlsBronchi",
      },
      {
        at: ["lobar", 0.05],
        title: "Brônquios lobares",
        text: "O pulmão direito tem três brônquios lobares, um para cada lobo. Daqui a árvore brônquica continua se dividindo até os bronquíolos e os alvéolos.",
        observe: "No modelo, a abertura lateral representa o brônquio do lobo superior; a outra segue para os lobos médio e inferior.",
        sourceId: "statpearlsBronchi",
      },
    ],
    landmarks: [
      { name: "Para o lobo superior", at: ["lobar", 0.92], toward: { right: 1 }, depth: 0.5 },
      { name: "Para os lobos médio e inferior", at: ["lobar", 0.92], toward: { left: 1 }, depth: 0.5 },
    ],
    branches: [
      { name: "Brônquio lobar superior", toward: "right", angle: 0.9, length: 2.2 },
      { name: "Brônquio intermédio", toward: "left", angle: 0.25, length: 2.4 },
    ],
  },
  esquerdo: {
    regions: [
      { id: "principal", name: "Brônquio principal esquerdo", color: pale, up: "anterior", features: [{ kind: "rings", count: 8, height: 0.06 }] },
      { id: "lobar", name: "Divisão lobar", color: pale, up: "anterior", features: [{ kind: "split", axis: "superior", child: 0.4 }] },
    ],
    knots: [
      { p: [0.56, -21, -0.6], r: 0.56, region: "principal" },
      { p: [0.56, -21.45, -0.664], r: 0.56, region: "principal" },
      { p: [1.55, -22.35, -0.85], r: 0.56, region: "principal" },
      { p: [2.9, -23.3, -1.05], r: 0.56, region: "principal" },
      { p: [3.95, -24.2, -1.25], r: 0.55, region: "lobar" },
      { p: [4.55, -25, -1.35], r: 0.5, region: "lobar" },
    ],
    stations: [
      {
        at: ["principal", 0.05],
        title: "Brônquio principal esquerdo",
        text: "Comparado ao direito, é mais estreito, mais longo e mais inclinado. Por isso corpos estranhos aspirados chegam aqui com menos frequência.",
        observe: "No modelo, o trajeto é mais longo e mais horizontal que o do lado direito.",
        sourceId: "statpearlsBronchi",
      },
      {
        at: ["lobar", 0.05],
        title: "Brônquios lobares",
        text: "O pulmão esquerdo tem dois brônquios lobares, para os lobos superior e inferior.",
        observe: "No modelo, uma abertura sobe para o lobo superior e a outra desce para o lobo inferior.",
        sourceId: "statpearlsBronchi",
      },
    ],
    landmarks: [
      { name: "Para o lobo superior", at: ["lobar", 0.92], toward: { superior: 1 }, depth: 0.5 },
      { name: "Para o lobo inferior", at: ["lobar", 0.92], toward: { inferior: 1 }, depth: 0.5 },
    ],
    branches: [
      { name: "Brônquio lobar superior", toward: "superior", angle: 0.75, length: 2.2 },
      { name: "Brônquio lobar inferior", toward: "inferior", angle: 0.45, length: 2.4 },
    ],
  },
};

const idOf = (entry: "nariz" | "boca", side: "direito" | "esquerdo") =>
  `via-aerea${entry === "boca" ? "-boca" : ""}${side === "esquerdo" ? "-esquerda" : ""}` as AirwayId;

function airway(entry: "nariz" | "boca", side: "direito" | "esquerdo"): LumenRoute {
  const nose = entry === "nariz";
  const chosen = bronchi[side],
    otherSide = side === "direito" ? "esquerdo" : "direito";
  const other = bronchi[otherSide];
  const carina: Station = {
    at: ["carina", 0.05],
    title: "Carina: direito ou esquerdo?",
    text: "A traqueia se divide nos dois brônquios principais. O direito é mais largo, mais curto e mais vertical, por isso é onde corpos estranhos aspirados param com mais frequência.",
    observe: `A frente do corpo está no alto da tela: o brônquio direito aparece à direita e o esquerdo, à esquerda. A crista entre eles é a carina. A câmera segue pelo ${side}.`,
    sourceId: "statpearlsBronchi",
    back: { title: "De volta à traqueia", text: "Os dois brônquios principais se juntam na carina, e o ar dos dois pulmões sobe pela traqueia." },
  };
  return {
    id: idOf(entry, side),
    listed: idOf(entry, "direito"),
    title: nose ? "Via aérea · do nariz aos brônquios" : "Via aérea · da boca aos brônquios",
    short: nose ? "Via aérea" : "Via aérea pela boca",
    organ: "lungs",
    mode: "air",
    view: "sagittal",
    outside: true,
    regions: [...(nose ? noseRegions : oralRegions), ...lowerRegions, ...chosen.regions],
    knots: [...(nose ? noseKnots : oralKnots), ...lowerKnots, { ...chosen.knots[0], cut: true }, ...chosen.knots.slice(1)],
    annexes: [
      nose ? mouthAnnex : nasoAnnex,
      { id: "outro-bronquio", regions: other.regions, knots: other.knots, branches: other.branches },
    ],
    stations: [...(nose ? noseStations : oralStations), ...lowerStations, carina, ...chosen.stations],
    landmarks: [...(nose ? noseLandmarks : oralLandmarks), ...lowerLandmarks, ...chosen.landmarks],
    // Ao passar pela boca, a câmera vira a cabeça para mostrá-la.
    glances: nose ? [{ at: ["orofaringe", 0.22], back: 0.6, toward: { anterior: 1, superior: -0.1 }, turn: 0.85, width: 0.9 }] : undefined,
    stop: ["lobar", 0.42],
    branches: chosen.branches,
    switches: [
      {
        label: "Entrar por",
        until: ["laringofaringe", 0],
        options: [
          { label: "Nariz", route: idOf("nariz", side) },
          { label: "Boca", route: idOf("boca", side) },
        ],
      },
      {
        label: "Na carina, seguir pelo",
        from: ["traqueia", 0.72],
        until: ["carina", 0.7],
        forward: true,
        options: [
          { label: "Brônquio esquerdo", route: idOf(entry, "esquerdo") },
          { label: "Brônquio direito", route: idOf(entry, "direito") },
        ],
      },
    ],
    next: [{ route: "alveolos", label: "Seguir até os alvéolos" }],
  };
}

export const airwayRoutes: Record<AirwayId, LumenRoute> = {
  "via-aerea": airway("nariz", "direito"),
  "via-aerea-esquerda": airway("nariz", "esquerdo"),
  "via-aerea-boca": airway("boca", "direito"),
  "via-aerea-boca-esquerda": airway("boca", "esquerdo"),
};
