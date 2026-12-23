import type { Annex, Feature, Knot, Landmark, LumenRoute, Region, Station, Vec } from "./lumenRoutes";
import { grow, piece, weld, type Limb, type Piece } from "./lumenWeld";

/**
 * Respiração num tubo só: do nariz (ou da boca) até o alvéolo, com ida e volta.
 * O nariz tem as duas cavidades, que se juntam atrás do septo; a faringe se abre para a boca; na carina se
 * escolhe o pulmão e, nas divisões seguintes, o lobo. O ramo que fica para trás continua à vista.
 * Medidas em centímetros até os brônquios lobares; dali em diante a vista é ampliada aos poucos.
 * Textos conferidos em OpenStax Anatomy and Physiology 2e (7.2, 22.1, 22.2, 22.3 e 23.3).
 */
type Entry = "nariz" | "boca";
type Lobe = "direito-inferior" | "direito-medio" | "direito-superior" | "esquerdo-inferior" | "esquerdo-superior";
const suffix = {
  "direito-inferior": "",
  "direito-medio": "-medio",
  "direito-superior": "-superior",
  "esquerdo-inferior": "-esquerda",
  "esquerdo-superior": "-esquerda-superior",
} as const satisfies Record<Lobe, string>;
export type AirwayId = `via-aerea${"" | "-boca"}${(typeof suffix)[Lobe]}`;

const mucosa = "#d98a86",
  pale = "#e3a59b",
  skin = "#c9927a",
  tongueRed = "#c56a66";

const moved = ([x, y, z]: Vec, dy: number, dz: number): Vec => [x, y + dy, z + dz];

// ───────────── Boca ─────────────

/**
 * A boca, dos lábios às fauces, nas coordenadas dela. Dentes, gengivas, língua, lábios e palato mole são peças
 * à parte (`mouth`); a parede do tubo faz o palato duro, as bochechas e o assoalho.
 */
export const mouthKnots: Knot[] = [
  { p: [0, 0.05, 10.2], r: 1.1, aspect: 0.6, region: "labios" },
  { p: [0, 0.05, 7.0], r: 2.1, aspect: 0.6, region: "cavidade-oral" },
  { p: [0, 0.1, 6.2], r: 3.2, aspect: 0.54, region: "cavidade-oral" },
  { p: [0, 0.25, 4.2], r: 3.65, aspect: 0.47, region: "cavidade-oral" },
  { p: [0, 0.2, 2.3], r: 3.0, aspect: 0.55, region: "istmo" },
  { p: [0, -0.1, 0.7], r: 1.95, aspect: 0.78, region: "istmo" },
];
/** Ponta da úvula, nas coordenadas da boca. */
export const uvulaTip: Vec = [0, 0.22, 0.95];
/** A mesma boca serve à respiração e à digestão: `dy` e `dz` a levam ao lugar; `swallow` liga a deglutição. */
export function oral(dy = 0, dz = 0, swallow = false): Piece {
  return {
    regions: [
      { id: "labios", name: "Lábios", color: "#c98580", up: "superior", bare: true, features: [{ kind: "mouth", at: [0, dy, dz], lips: true, swallow }] },
      { id: "cavidade-oral", name: "Boca", color: mucosa, up: "superior", features: [{ kind: "palate" }] },
      { id: "istmo", name: "Palato mole e úvula", color: mucosa, up: "superior" },
    ],
    knots: mouthKnots.map((k) => ({ ...k, p: moved(k.p, dy, dz) })),
    stations: [],
    landmarks: [
      { name: "Dentes incisivos", at: ["cavidade-oral", 0.12], toward: { superior: 1 }, p: moved([0.4, 0.85, 6.6], dy, dz) },
      { name: "Língua", at: ["cavidade-oral", 0.62], toward: { inferior: 1 }, p: moved([0, -0.4, 4.0], dy, dz) },
      { name: "Palato duro", at: ["cavidade-oral", 0.55], toward: { superior: 1 } },
      { name: "Molares", at: ["cavidade-oral", 0.8], toward: { right: 1 }, p: moved([-2.2, 0.55, 3.0], dy, dz) },
      { name: "Palato mole", at: ["istmo", 0.45], toward: { superior: 1 }, p: moved([0.6, 1.05, 1.4], dy, dz) },
      { name: "Úvula", at: ["istmo", 0.92], toward: { superior: 1 }, p: moved(uvulaTip, dy, dz) },
      { name: "Tonsila palatina", at: ["istmo", 0.98], toward: { right: 1 }, p: moved([-1.55, -0.2, 1.2], dy, dz) },
      { name: "Tonsila palatina", at: ["istmo", 0.99], toward: { left: 1 }, p: moved([1.55, -0.2, 1.2], dy, dz) },
    ],
  };
}
/** Quanto a boca anda para se encaixar à frente desta faringe. */
const MOUTH: [number, number] = [-2.2, 0.9];

// ───────────── Entrada pelo nariz ─────────────

/** Óstios das tubas auditivas: dois canais que sobem para trás e para fora, até a orelha média. */
const tubes = (at: number): Feature[] =>
  (["right", "left"] as const).map((side) => ({ kind: "bore", at, toward: { [side]: 1, posterior: 0.1 }, radius: 0.13, length: 2.6, bend: { posterior: 1, superior: 0.6 }, color: "#cf817b", lip: 0.07, name: "Óstio da tuba auditiva" }));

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
      ...tubes(0.22),
    ],
  },
  {
    id: "orofaringe",
    name: "Orofaringe",
    color: mucosa,
    up: "anterior",
    features: [
      { kind: "opening", at: 0.36, width: 0.22, toward: { anterior: 1 }, spread: 0.9, depth: 0.45, annex: "boca" },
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
/** A boca vista da faringe: vai das fauces aos lábios. */
const mouthAnnex: Annex = (() => {
  const mouth = oral(...MOUTH);
  const inside = mouth.knots.slice(1).reverse();
  return {
    id: "boca",
    open: true,
    lamp: 1.1,
    regions: [{ id: "boca-fundo", name: "Boca", color: mucosa, up: "superior", features: [...mouth.regions[0].features!] }],
    knots: inside.map((k) => ({ ...k, region: "boca-fundo" })),
  };
})();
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
    observe: "A parede da frente é a parte de trás do palato mole. A úvula aparece logo abaixo, quando a boca se abre.",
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
  { name: "Úvula", at: ["orofaringe", 0.2], toward: { anterior: 1 }, p: [0, -1.98, 1.85] },
  { name: "Boca", at: ["orofaringe", 0.36], toward: { anterior: 1 }, depth: -1.6 },
  { name: "Língua", at: ["orofaringe", 0.5], toward: { anterior: 1 }, p: [0, -2.7, 3.2] },
  { name: "Tonsila palatina", at: ["orofaringe", 0.36], toward: { right: 1 }, p: [-1.5, -2.4, 2.1] },
  { name: "Tonsila palatina", at: ["orofaringe", 0.37], toward: { left: 1 }, p: [1.5, -2.4, 2.1] },
];

// ───────────── Entrada pela boca ─────────────

const mouthInside = oral(...MOUTH);
/** Orofaringe para quem chega pela boca: a nasofaringe se abre acima e atrás. */
export const throat: Piece = {
  regions: [
    {
      id: "orofaringe",
      name: "Orofaringe",
      color: mucosa,
      up: "anterior",
      features: [{ kind: "opening", at: 0.3, width: 0.24, toward: { superior: 1, posterior: 0.35 }, spread: 0.7, depth: 0.4, annex: "nasofaringe" }],
    },
  ],
  knots: [
    { p: [0, -2.85, 0.45], r: 1.5, region: "orofaringe" },
    { p: [0, -3.7, 0.15], r: 1.15, region: "orofaringe" },
  ],
  stations: [],
  landmarks: [
    { name: "Para a nasofaringe", at: ["orofaringe", 0.26], toward: { superior: 1, posterior: 0.35 } },
    { name: "Coana direita", at: ["orofaringe", 0.27], toward: { superior: 1 }, p: [-0.58, 1.2, 2.4] },
    { name: "Coana esquerda", at: ["orofaringe", 0.28], toward: { superior: 1 }, p: [0.58, 1.2, 2.4] },
    { name: "Septo · vômer", at: ["orofaringe", 0.29], toward: { superior: 1 }, p: [0, 1.7, 2.3] },
    { name: "Óstio da tuba auditiva", at: ["orofaringe", 0.3], toward: { right: 1 }, p: [-0.92, 0.72, 0.6] },
    { name: "Óstio da tuba auditiva", at: ["orofaringe", 0.31], toward: { left: 1 }, p: [0.92, 0.72, 0.6] },
  ],
};
/** A nasofaringe vista da boca: sobe atrás do palato mole até as duas coanas, com a luz das narinas ao fundo. */
export const nasoAnnex: Annex = {
  id: "nasofaringe",
  lamp: 0.5,
  regions: [
    {
      id: "naso",
      name: "Nasofaringe",
      color: mucosa,
      up: "anterior",
      features: [
        { kind: "mound", at: 0.62, width: 0.16, toward: { right: 1, posterior: 0.2 }, height: 0.26, spread: 0.45 },
        { kind: "mound", at: 0.62, width: 0.16, toward: { left: 1, posterior: 0.2 }, height: 0.26, spread: 0.45 },
        { kind: "mound", at: 0.55, width: 0.2, toward: { posterior: 1, superior: 0.6 }, height: 0.2, spread: 0.8 },
        ...tubes(0.68),
      ],
    },
    {
      id: "naso-coanas",
      name: "Coanas",
      color: mucosa,
      up: "superior",
      features: [{ kind: "split", axis: "right", child: 0.52, gap: 0.08 }],
      stubs: [
        { name: "Coana direita", toward: "right", angle: 0, length: 5.4, light: true },
        { name: "Coana esquerda", toward: "left", angle: 0, length: 5.4, light: true },
      ],
    },
  ],
  knots: [
    { p: [0, -1.0, -0.35], r: 1.05, region: "naso" },
    { p: [0, -0.3, -0.25], r: 1.1, region: "naso" },
    { p: [0, 0.65, 0.35], r: 1.12, region: "naso" },
    { p: [0, 1.12, 1.45], r: 1.08, aspect: 1.15, region: "naso-coanas" },
    { p: [0, 1.2, 2.4], r: 1.02, aspect: 2.3, region: "naso-coanas" },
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

// ───────────── Árvore brônquica ─────────────

/** Onde a traqueia termina e para onde ela aponta. */
const CARINA: Vec = [0, -21, -0.6],
  DOWN: Vec = [0, -1.4, -0.2];
/** Cada brônquio principal começa no centro da sua luz na carina. O direito é mais largo, curto e vertical. */
const main = {
  direito: { id: "principal", name: "Brônquio principal direito", r: 0.68, length: 2.7, rings: 4, turn: 0.42, toward: "right" },
  esquerdo: { id: "principal", name: "Brônquio principal esquerdo", r: 0.56, length: 4.9, rings: 8, turn: 0.82, toward: "left" },
} as const;
type Side = keyof typeof main;
const lobeName: Record<Lobe, string> = {
  "direito-inferior": "Brônquio lobar inferior direito",
  "direito-medio": "Brônquio lobar médio direito",
  "direito-superior": "Brônquio lobar superior direito",
  "esquerdo-inferior": "Brônquio lobar inferior esquerdo",
  "esquerdo-superior": "Brônquio lobar superior esquerdo",
};
const cartilage = (count: number, height = 0.06): Feature[] => [{ kind: "rings", count, height }];

function firstLimb(side: Side, lobe: Lobe): Limb {
  const m = main[side];
  const fork: Limb["fork"] =
    side === "esquerdo"
      ? lobe === "esquerdo-superior"
        ? { name: "Divisão lobar", toward: "superior", child: 0.42, other: 0.44, turn: 0.75, away: 0.35 }
        : { name: "Divisão lobar", toward: "inferior", child: 0.44, other: 0.42, turn: 0.4, away: 0.75 }
      : lobe === "direito-superior"
        ? { name: "Divisão lobar", toward: "right", child: 0.44, other: 0.5, turn: 0.95, away: 0.25 }
        : { name: "Divisão lobar", toward: "left", child: 0.5, other: 0.44, turn: 0.28, away: 0.95 };
  return { id: m.id, name: m.name, color: pale, length: m.length, r: m.r, features: cartilage(m.rings), fork };
}
/** Do brônquio principal ao saco alveolar, com uma divisão no fim de cada galho. */
function limbs(side: Side, lobe: Lobe): Limb[] {
  const out = side === "direito" ? "right" : "left";
  const middle: Limb[] =
    lobe === "direito-inferior" || lobe === "direito-medio"
      ? [
          {
            id: "intermedio",
            name: "Brônquio intermédio",
            color: pale,
            length: 2.3,
            r: 0.5,
            features: cartilage(3),
            fork:
              lobe === "direito-medio"
                ? { name: "Divisão lobar", toward: "anterior", child: 0.38, other: 0.42, turn: 0.8, away: 0.2 }
                : { name: "Divisão lobar", toward: "posterior", child: 0.42, other: 0.38, turn: 0.2, away: 0.8 },
          },
        ]
      : [];
  const zoom = "vista ampliada";
  return [
    firstLimb(side, lobe),
    ...middle,
    { id: "lobo", name: lobeName[lobe], color: pale, length: 2.0, r: 0.42, features: cartilage(3), fork: { name: "Divisão segmentar", toward: out, child: 0.36, other: 0.36, turn: 0.45, away: 0.5 } },
    { id: "segmentar", name: "Brônquio segmentar", color: "#d99088", scale: zoom, length: 2.4, r: 0.4, features: cartilage(4, 0.1), fork: { name: "Nova divisão", toward: "anterior", child: 0.34, other: 0.34, turn: 0.4, away: 0.55 } },
    { id: "bronquiolo", name: "Bronquíolo", color: "#d98d88", scale: zoom, length: 2.6, r: 0.36, features: [{ kind: "folds", count: 8, depth: 0.2 }], fork: { name: "Nova divisão", toward: "posterior", child: 0.31, other: 0.31, turn: 0.5, away: 0.5 } },
    { id: "terminal", name: "Bronquíolo terminal", color: "#dc9790", scale: zoom, length: 2.2, r: 0.33, fork: { name: "Nova divisão", toward: out, child: 0.29, other: 0.29, turn: 0.4, away: 0.6 } },
    { id: "respiratorio", name: "Bronquíolo respiratório", color: "#e0a097", scale: zoom, length: 2.4, r: 0.31, features: [{ kind: "alveoli", around: 6, spacing: 0.9, depth: 0.2 }], fork: { name: "Nova divisão", toward: "anterior", child: 0.3, other: 0.3, turn: 0.45, away: 0.55 } },
    { id: "ducto", name: "Ducto alveolar", color: "#e8b0a6", scale: zoom, length: 2.8, r: 0.36, features: [{ kind: "alveoli", around: 8, spacing: 0.62, depth: 0.42, breath: 0.1 }] },
    { id: "saco", name: "Saco alveolar", color: "#f0bab0", scale: zoom, length: 3.2, r: 0.36, features: [{ kind: "sphere" }, { kind: "alveoli", around: 9, spacing: 0.78, depth: 0.4, breath: 0.1 }] },
  ];
}
const startOf = (side: Side): Vec => [CARINA[0] + (side === "direito" ? -main.direito.r : main.esquerdo.r), CARINA[1], CARINA[2]];
export const tree = (side: Side, lobe: Lobe) => grow(startOf(side), DOWN, limbs(side, lobe), main[side]);
/** O brônquio que fica do outro lado da carina: existe de verdade até a sua própria divisão. */
function otherBronchus(side: Side): Annex {
  const lobe: Lobe = side === "direito" ? "direito-inferior" : "esquerdo-inferior";
  const g = grow(startOf(side), DOWN, [firstLimb(side, lobe)], main[side]);
  const f = firstLimb(side, lobe).fork!;
  g.regions[1] = { ...g.regions[1], stubs: [...g.regions[1].stubs!, { name: "", toward: f.toward, angle: f.turn, length: 2.4 }] };
  return { id: "outro-bronquio", regions: g.regions, knots: g.knots };
}

function treeStations(side: Side, lobe: Lobe): Station[] {
  const right = side === "direito";
  const list: Station[] = [
    {
      at: ["principal", 0.05],
      title: main[side].name,
      text: right
        ? "Mais largo, mais curto e mais vertical que o esquerdo. Por isso recebe com mais frequência corpos estranhos aspirados."
        : "Comparado ao direito, é mais estreito, mais longo e mais inclinado. Por isso corpos estranhos aspirados chegam aqui com menos frequência.",
      observe: right ? "Ele desce quase em linha reta, como continuação da traqueia." : "Ele é mais comprido e mais deitado que o do lado direito.",
      sourceId: "statpearlsBronchi",
      back: { title: "De volta ao brônquio principal", text: "O ar de todo este pulmão se junta aqui e segue para a carina." },
    },
    {
      at: ["principal-divisao", 0.02],
      title: "Brônquios lobares",
      text: right
        ? "O pulmão direito tem três lobos: superior, médio e inferior. Cada um recebe o seu brônquio lobar."
        : "O pulmão esquerdo tem dois lobos: superior e inferior. Cada um recebe o seu brônquio lobar.",
      observe: "Escolha o lobo antes da divisão. O outro ramo fica à vista.",
      sourceId: "openstaxLungs",
      back: { title: "Os lobos se juntam", text: "O ar que sai dos lobos deste pulmão se reúne no brônquio principal." },
    },
    {
      at: ["lobo", 0.08],
      title: lobeName[lobe],
      text: "Dentro do lobo a árvore continua se dividindo. Cada lobo reúne vários segmentos.",
      observe: "As placas de cartilagem ainda aparecem na parede.",
      sourceId: "openstaxLungs",
      back: { text: "O ar dos segmentos deste lobo se junta aqui." },
    },
    {
      at: ["segmentar", 0.08],
      title: "Brônquio segmentar",
      text: "É o brônquio terciário. Cada segmento do pulmão recebe ar do seu próprio brônquio e sangue da sua própria artéria.",
      observe: "Daqui em diante a vista vai sendo ampliada, para o caminho continuar visível.",
      sourceId: "openstaxLungs",
      back: { text: "O ar deste segmento volta para o brônquio lobar." },
    },
    {
      at: ["bronquiolo", 0.08],
      title: "Bronquíolo",
      text: "Os bronquíolos têm cerca de 1 mm de diâmetro e não têm cartilagem. Suas paredes musculares mudam o calibre da via aérea.",
      observe: "A parede agora é pregueada, sem placas.",
      sourceId: "openstaxRespiratoryAnatomy",
      back: { title: "Bronquíolo", text: "O ar sai pelos mesmos bronquíolos por onde entrou." },
    },
    {
      at: ["terminal", 0.1],
      title: "Bronquíolo terminal",
      text: "Há mais de mil bronquíolos terminais em cada pulmão. Eles levam às estruturas em que acontece a troca de gases.",
      observe: "A parede fica lisa. Depois da próxima divisão começam os alvéolos.",
      sourceId: "openstaxRespiratoryAnatomy",
    },
    {
      at: ["respiratorio", 0.1],
      title: "Bronquíolo respiratório",
      text: "Aqui começa a zona respiratória. Ele é o menor tipo de bronquíolo e leva ao ducto alveolar.",
      observe: "Os primeiros alvéolos aparecem como bolsas na parede.",
      sourceId: "openstaxRespiratoryAnatomy",
    },
    {
      at: ["ducto", 0.1],
      title: "Ducto alveolar",
      text: "Tubo de músculo liso e tecido conjuntivo que se abre num cacho de alvéolos. Cada alvéolo mede cerca de 200 μm de diâmetro.",
      observe: "A parede inteira é feita de aberturas de alvéolos.",
      sourceId: "openstaxRespiratoryAnatomy",
    },
    {
      at: ["saco", 0.08],
      title: "Saco alveolar e troca de gases",
      text: "Pneumócitos tipo I, muito finos, cobrem até 97% da superfície; os tipo II secretam surfactante. A membrana respiratória tem cerca de 0,5 μm.",
      observe: "Pontos azuis: oxigênio indo para o sangue. Pontos lilás: gás carbônico vindo do sangue.",
      sourceId: "openstaxRespiratoryAnatomy",
      back: {
        title: "Agora o ar volta",
        text: "Em repouso a expiração é passiva: o diafragma e os intercostais relaxam, e o pulmão se retrai e empurra o ar para fora.",
        sourceId: "openstaxBreathing",
      },
    },
  ];
  if (lobe === "direito-inferior" || lobe === "direito-medio")
    list.splice(2, 0, {
      at: ["intermedio", 0.08],
      title: "Brônquio intermédio",
      text: "Depois do ramo do lobo superior, esta luz segue para os lobos médio e inferior.",
      observe: "Na próxima divisão, o lobo médio fica para a frente e o inferior, para baixo.",
      sourceId: "statpearlsBronchi",
      back: { text: "O ar dos lobos médio e inferior sobe por aqui." },
    });
  return list;
}
function treeLandmarks(side: Side, lobe: Lobe): Landmark[] {
  const main = firstLimb(side, lobe).fork!;
  const flip = { right: "left", left: "right", superior: "inferior", inferior: "superior", anterior: "posterior", posterior: "anterior" } as const;
  const upper = lobe.endsWith("superior");
  const chosen = side === "esquerdo" ? (upper ? "Lobo superior" : "Lobo inferior") : upper ? "Lobo superior" : "Lobos médio e inferior";
  const rest = side === "esquerdo" ? (upper ? "Lobo inferior" : "Lobo superior") : upper ? "Lobos médio e inferior" : "Lobo superior";
  const list: Landmark[] = [
    { name: chosen, at: ["principal-divisao", 0.92], toward: { [main.toward]: 1 }, depth: 0.5, sign: "o caminho segue por aqui" },
    { name: rest, at: ["principal-divisao", 0.92], toward: { [flip[main.toward]]: 1 }, depth: 0.5, sign: "outro ramo" },
    { name: "Placa de cartilagem", at: ["segmentar", 0.45], toward: { anterior: 1 } },
    { name: "Parede muscular", at: ["bronquiolo", 0.45], toward: { posterior: 1 } },
    { name: "Primeiros alvéolos", at: ["respiratorio", 0.5], toward: { left: 1 } },
    { name: "Abertura de alvéolo", at: ["ducto", 0.55], toward: { anterior: 1 } },
    { name: "Capilares na parede", at: ["saco", 0.6], toward: { superior: 1 } },
  ];
  if (lobe === "direito-inferior" || lobe === "direito-medio") {
    const middle = lobe === "direito-medio";
    list.push(
      { name: "Lobo médio", at: ["intermedio-divisao", 0.92], toward: { anterior: 1 }, depth: 0.5, sign: middle ? "o caminho segue por aqui" : "outro ramo" },
      { name: "Lobo inferior", at: ["intermedio-divisao", 0.92], toward: { posterior: 1 }, depth: 0.5, sign: middle ? "outro ramo" : "o caminho segue por aqui" },
    );
  }
  return list;
}

// ───────────── O caminho inteiro ─────────────

const idOf = (entry: Entry, lobe: Lobe) => `via-aerea${entry === "boca" ? "-boca" : ""}${suffix[lobe]}` as AirwayId;

function airway(entry: Entry, lobe: Lobe): LumenRoute {
  const nose = entry === "nariz";
  const side = lobe.split("-")[0] as Side;
  const branch = tree(side, lobe);
  const carina: Station = {
    at: ["carina", 0.05],
    title: "Carina: direito ou esquerdo?",
    text: "A traqueia se divide nos dois brônquios principais. O direito é mais largo, mais curto e mais vertical, por isso é onde corpos estranhos aspirados param com mais frequência.",
    observe: `A frente do corpo está no alto da tela: o brônquio direito aparece à direita e o esquerdo, à esquerda. A crista entre eles é a carina. A câmera segue pelo ${side}.`,
    sourceId: "statpearlsBronchi",
    back: { title: "De volta à traqueia", text: "Os dois brônquios principais se juntam na carina, e o ar dos dois pulmões sobe pela traqueia." },
  };
  const whole = weld(
    nose
      ? { regions: noseRegions, knots: noseKnots, stations: noseStations, landmarks: noseLandmarks }
      : weld({ ...mouthInside, stations: oralStations }, piece(throat)),
    { regions: lowerRegions, knots: lowerKnots, stations: [...lowerStations, carina], landmarks: lowerLandmarks },
    { regions: branch.regions, knots: branch.knots, stations: treeStations(side, lobe), landmarks: treeLandmarks(side, lobe) },
  );
  const go = (label: string, next: Lobe) => ({ label, route: idOf(entry, next) });
  const lobes = side === "direito" ? [go("Lobo superior", "direito-superior"), go("Lobos médio e inferior", lobe === "direito-medio" ? "direito-medio" : "direito-inferior")] : [go("Lobo superior", "esquerdo-superior"), go("Lobo inferior", "esquerdo-inferior")];
  return {
    id: idOf(entry, lobe),
    listed: "via-aerea",
    title: "Respiração · do nariz ao alvéolo, ida e volta",
    short: "Respiração",
    organ: "lungs",
    mode: "air",
    outside: true,
    roundTrip: true,
    ...whole,
    annexes: [nose ? mouthAnnex : nasoAnnex, otherBronchus(side === "direito" ? "esquerdo" : "direito")],
    // Ao passar pela boca, a câmera vira a cabeça para mostrá-la.
    glances: nose ? [{ at: ["orofaringe", 0.24], back: 0.6, toward: { anterior: 1, superior: -0.1 }, turn: 0.95, width: 1.0 }] : undefined,
    stop: ["saco", 0.42],
    switches: [
      {
        label: "Entrar por",
        until: ["laringofaringe", 0],
        options: [
          { label: "Nariz", route: idOf("nariz", lobe) },
          { label: "Boca", route: idOf("boca", lobe) },
        ],
      },
      { label: "Pulmão", from: ["traqueia", 0.45], until: ["carina", 0.7], forward: true, options: [go("Esquerdo", "esquerdo-inferior"), go("Direito", "direito-inferior")] },
      { label: "Seguir para", from: ["principal", 0.1], until: ["principal-divisao", 0.6], forward: true, options: lobes },
      ...(lobe === "direito-inferior" || lobe === "direito-medio"
        ? [{ label: "Seguir para", from: ["intermedio", 0.05] as [string, number], until: ["intermedio-divisao", 0.6] as [string, number], forward: true, options: [go("Lobo médio", "direito-medio"), go("Lobo inferior", "direito-inferior")] }]
        : []),
    ],
  };
}

const lobes = Object.keys(suffix) as Lobe[];
export const airwayRoutes = Object.fromEntries((["nariz", "boca"] as Entry[]).flatMap((entry) => lobes.map((lobe) => [idOf(entry, lobe), airway(entry, lobe)]))) as Record<AirwayId, LumenRoute>;
export const airwayIds = Object.keys(airwayRoutes) as AirwayId[];
