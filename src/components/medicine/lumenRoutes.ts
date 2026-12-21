import * as T from "three";
import type { OrganKey } from "./zoomPath";
import { bodyRoutes } from "./lumenRoutesBody";
import { gutRoutes } from "./lumenRoutesGut";

/**
 * Trajetos do "Por dentro": endoscopia virtual por estruturas tubulares.
 * A geometria é procedural, feita com medidas de referência e não com exame de paciente.
 * Unidades em centímetros. Eixos: x = esquerda do paciente, y = superior, z = anterior.
 */
export type Dir = "posterior" | "anterior" | "inferior" | "superior" | "right" | "left";
export type RouteId =
  | "via-aerea"
  | "bronquio-direito"
  | "bronquio-esquerdo"
  | "alveolos"
  | "uretra-masculina"
  | "uretra-feminina"
  | "ureter"
  | "coracao-direito"
  | "coracao-esquerdo"
  | "vias-biliares"
  | "ventriculos"
  | "rim"
  | "intestino-delgado"
  | "esofago-estomago"
  | "intestino-grosso"
  | "boca-faringe";
/**
 * Estado da função. `voiding` relaxa os esfíncteres (micção ou refeição), `beat` é a fase do ciclo
 * cardíaco (0 a 1) e `time` move as ondas de peristaltismo.
 */
export type FlowState = { breath: number; voiding: number; beat?: number; time?: number };
export type Vec = [number, number, number];
export type Combo = Partial<Record<Dir, number>>;

export type Feature =
  | { kind: "rings"; count: number; height: number }
  | { kind: "folds"; count: number; depth: number }
  | { kind: "conchae" }
  | { kind: "vestibular"; at: number; width: number }
  | { kind: "ventricle"; at: number; width: number }
  | { kind: "glottis"; at: number; width: number }
  | { kind: "sphincter"; at: number; width: number; closed: number }
  | { kind: "mound"; at: number; width: number; toward: Combo; height: number; spread: number; color?: string; frill?: number }
  | { kind: "chamber"; radius: number; squeeze?: "atrial" | "ventricular" }
  | {
      kind: "valve";
      at: number;
      width: number;
      cusps: 2 | 3;
      type: "av" | "semilunar";
      toward?: Combo;
      papillary?: Combo[];
    }
  | { kind: "ridges"; count: number; depth: number; toward?: Combo; spread?: number }
  /** `lead`: o bolo viaja logo à frente da onda, até essa distância em cm. */
  | { kind: "peristalsis"; speed: number; spacing: number; depth: number; width: number; lead?: number }
  /** Haustros do colo: bolsas entre pregas em meia-lua, interrompidas pelas três tênias. `taeniae` puxa a luz para a forma triangular. */
  | { kind: "haustra"; count: number; depth: number; taeniae?: number }
  | { kind: "plicae"; count: number; height: number }
  | { kind: "alveoli"; around: number; spacing: number; depth: number }
  /** Papila renal: domo que entra no cálice, desenhado como peça à parte no fim do trajeto. */
  | { kind: "papilla"; at: number; radius: number; height: number }
  /** Vilosidades: dedos de 0,5 a 1 mm sobre a parede, desenhados perto da câmera. */
  | { kind: "villi"; length: [number, number]; spacing: number; density?: number }
  | { kind: "split"; axis: Dir; child: number }
  | { kind: "sphere" }
  | { kind: "rugae"; depth: number }
  | { kind: "hairs"; count: number }
  /**
   * Lâmina presa à parede: a epiglote (sobe da parede anterior) ou a úvula (`hang`: pende para o centro).
   * `swallow`: quanto ela gira na deglutição, em radianos (a epiglote se dobra sobre a glote; a úvula sobe).
   */
  | { kind: "leaf"; at: number; length: number; width: number; toward?: Combo; hang?: boolean; swallow?: number; color?: string };

export type Region = { id: string; name: string; color: string; up: Dir; features?: Feature[] };
export type Knot = { p: Vec; r: number; region: string; aspect?: number };
export type Station = {
  at: [string, number];
  title: string;
  text: string;
  observe: string;
  sourceId: string;
  /** Título e texto para quem percorre o trajeto ao contrário, quando o original fala do sentido. */
  back?: { title?: string; text?: string };
};
export type Landmark = { name: string; at: [string, number]; toward: Combo; depth?: number };
export type Branch = { name: string; toward: Dir; angle: number; length: number };
export type LumenRoute = {
  id: RouteId;
  title: string;
  short: string;
  /** Órgão do zoom ligado ao trajeto, quando há um. */
  organ?: OrganKey;
  mode: "air" | "urine" | "blood" | "bile" | "csf" | "chyme" | "feces";
  /** O trajeto sobe contra o fluxo, como numa ureteroscopia: as partículas vêm na direção da câmera. */
  upstream?: boolean;
  /** Aviso no lugar dos centímetros quando o comprimento foi encurtado ou ampliado. */
  scaleNote?: string;
  /** O que o botão de função liga. Sem valor: respiração no ar, micção na urina. */
  pump?: "breath" | "voiding" | "beat" | "meal" | "steady" | "swallow";
  /** Até onde o conteúdo aparece. Depois disso a luz está fechada em repouso (canal anal). */
  contentUntil?: [string, number];
  /** Velocidade do conteúdo, em cm/s, onde não há onda de peristaltismo. */
  drift?: number;
  /** Trajeto fora de escala, ampliado para caber na vista. */
  magnified?: boolean;
  view: "sagittal" | "frontal";
  regions: Region[];
  knots: Knot[];
  stations: Station[];
  landmarks: Landmark[];
  stop: [string, number];
  branches?: Branch[];
  /** `from`: trecho onde o próximo trajeto começa, para a passagem de um para o outro ficar contínua. */
  next?: { route: RouteId; label: string; from?: string }[];
  exits?: { label: string; href: string }[];
};

const mucosa = "#d98a86",
  pale = "#e3a59b",
  urothelium = "#e0a294",
  skin = "#c9927a";

export const lumenRoutes: Record<RouteId, LumenRoute> = {
  "via-aerea": {
    id: "via-aerea",
    title: "Via aérea · do nariz à carina",
    short: "Via aérea",
    organ: "lungs",
    mode: "air",
    view: "sagittal",
    regions: [
      { id: "vestibulo", name: "Vestíbulo nasal", color: skin, up: "superior", features: [{ kind: "hairs", count: 170 }] },
      { id: "cavidade-nasal", name: "Cavidade nasal", color: mucosa, up: "superior", features: [{ kind: "conchae" }] },
      {
        id: "nasofaringe",
        name: "Nasofaringe",
        color: mucosa,
        up: "superior",
        features: [
          { kind: "mound", at: 0.35, width: 0.18, toward: { right: 1, posterior: 0.2 }, height: 0.3, spread: 0.45 },
          { kind: "mound", at: 0.35, width: 0.18, toward: { left: 1, posterior: 0.2 }, height: 0.3, spread: 0.45 },
          { kind: "mound", at: 0.5, width: 0.3, toward: { posterior: 1, superior: 0.6 }, height: 0.22, spread: 0.9 },
        ],
      },
      { id: "orofaringe", name: "Orofaringe", color: mucosa, up: "anterior" },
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
      { id: "carina", name: "Carina", color: pale, up: "anterior", features: [{ kind: "split", axis: "left", child: 0.62 }] },
    ],
    knots: [
      { p: [-0.9, -0.35, 9.7], r: 0.55, aspect: 1.3, region: "vestibulo" },
      { p: [-0.9, 0.2, 8.9], r: 0.6, aspect: 1.5, region: "vestibulo" },
      { p: [-0.85, 0.9, 7.9], r: 0.55, aspect: 2.5, region: "cavidade-nasal" },
      { p: [-0.8, 1.3, 6.2], r: 0.5, aspect: 3, region: "cavidade-nasal" },
      { p: [-0.75, 1.3, 4.2], r: 0.5, aspect: 3, region: "cavidade-nasal" },
      { p: [-0.6, 1.2, 2.4], r: 0.55, aspect: 2.4, region: "cavidade-nasal" },
      { p: [-0.35, 0.9, 1.2], r: 0.85, aspect: 1.5, region: "nasofaringe" },
      { p: [-0.1, 0, 0.3], r: 1.1, region: "nasofaringe" },
      { p: [0, -1.4, 0], r: 1.1, region: "orofaringe" },
      { p: [0, -3, 0.2], r: 1, region: "orofaringe" },
      { p: [0, -4.4, 0.5], r: 0.95, region: "laringofaringe" },
      { p: [0, -5.4, 0.9], r: 0.8, region: "laringe" },
      { p: [0, -6.4, 1], r: 0.72, region: "laringe" },
      { p: [0, -7.6, 1], r: 0.75, region: "laringe" },
      { p: [0, -8.6, 0.95], r: 0.85, region: "traqueia" },
      { p: [0, -12, 0.6], r: 0.9, region: "traqueia" },
      { p: [0, -16, 0.1], r: 0.9, region: "traqueia" },
      { p: [0, -19.6, -0.4], r: 0.9, region: "carina" },
      { p: [0, -21, -0.6], r: 0.78, region: "carina" },
    ],
    stations: [
      {
        at: ["vestibulo", 0.05],
        title: "Vestíbulo nasal",
        text: "A entrada do nariz tem pelos e glândulas sebáceas. Eles retêm partículas grandes antes que avancem com o ar.",
        observe: "Os pelos apontam para a narina e formam um primeiro filtro.",
        sourceId: "openstaxRespiratoryAnatomy",
      },
      {
        at: ["cavidade-nasal", 0.1],
        title: "Cavidade nasal e conchas",
        text: "A parede lateral tem três projeções ósseas: as conchas superior, média e inferior. Elas aumentam o contato do ar com a mucosa, que aquece, umedece e limpa o ar.",
        observe: "A cavidade é alta e estreita. As conchas ficam na parede lateral; o septo, do lado oposto.",
        sourceId: "openstaxRespiratoryAnatomy",
      },
      {
        at: ["nasofaringe", 0.15],
        title: "Nasofaringe",
        text: "As tubas auditivas, que se comunicam com a orelha média, abrem-se nas paredes laterais. No teto fica a tonsila faríngea, ou adenoide, um agregado de tecido linfoide.",
        observe: "Procure as elevações laterais em torno dos óstios das tubas.",
        sourceId: "openstaxRespiratoryAnatomy",
      },
      {
        at: ["orofaringe", 0.1],
        title: "Orofaringe",
        text: "Atrás da cavidade oral, a faringe passa a conduzir ar e alimento. Ela tem três regiões: nasofaringe, orofaringe e laringofaringe.",
        observe: "A câmera agora desce, com a parede anterior no alto da tela, como numa broncoscopia.",
        sourceId: "openstaxRespiratoryAnatomy",
      },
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
      {
        at: ["carina", 0.05],
        title: "Carina",
        text: "A traqueia se divide nos brônquios principais. O direito é mais largo, mais curto e mais vertical, por isso é onde corpos estranhos aspirados param com mais frequência.",
        observe: "A crista entre as duas aberturas é a carina. Escolha um lado para continuar.",
        sourceId: "statpearlsBronchi",
      },
    ],
    landmarks: [
      { name: "Pelos do vestíbulo", at: ["vestibulo", 0.45], toward: { inferior: 1 } },
      { name: "Concha inferior", at: ["cavidade-nasal", 0.35], toward: { right: 1, inferior: 0.8 } },
      { name: "Concha média", at: ["cavidade-nasal", 0.55], toward: { right: 1, superior: 0.15 } },
      { name: "Concha superior", at: ["cavidade-nasal", 0.75], toward: { right: 1, superior: 0.95 } },
      { name: "Septo nasal", at: ["cavidade-nasal", 0.4], toward: { left: 1 } },
      { name: "Óstio da tuba auditiva", at: ["nasofaringe", 0.35], toward: { right: 1, posterior: 0.2 } },
      { name: "Tonsila faríngea", at: ["nasofaringe", 0.5], toward: { posterior: 1, superior: 0.6 } },
      { name: "Epiglote", at: ["laringofaringe", 0.4], toward: { anterior: 1 }, depth: 0.55 },
      { name: "Prega vestibular", at: ["laringe", 0.34], toward: { right: 1 } },
      { name: "Prega vocal", at: ["laringe", 0.56], toward: { left: 1 } },
      { name: "Glote", at: ["laringe", 0.56], toward: { anterior: 1 }, depth: 0.1 },
      { name: "Cartilagem traqueal", at: ["traqueia", 0.2], toward: { anterior: 1, right: 0.4 } },
      { name: "Parede membranosa · músculo traqueal", at: ["traqueia", 0.3], toward: { posterior: 1 } },
      { name: "Carina", at: ["carina", 0.97], toward: { posterior: 1 }, depth: 0.05 },
      { name: "Brônquio principal direito", at: ["carina", 0.92], toward: { right: 1 }, depth: 0.55 },
      { name: "Brônquio principal esquerdo", at: ["carina", 0.92], toward: { left: 1 }, depth: 0.55 },
    ],
    stop: ["carina", 0.4],
    branches: [
      { name: "Brônquio principal direito", toward: "right", angle: 0.43, length: 3 },
      { name: "Brônquio principal esquerdo", toward: "left", angle: 0.8, length: 3 },
    ],
    next: [
      { route: "bronquio-direito", label: "Seguir pelo brônquio direito" },
      { route: "bronquio-esquerdo", label: "Seguir pelo brônquio esquerdo" },
    ],
  },
  "bronquio-direito": {
    id: "bronquio-direito",
    title: "Brônquio principal direito",
    short: "Brônquio direito",
    organ: "lungs",
    mode: "air",
    view: "frontal",
    regions: [
      { id: "principal", name: "Brônquio principal", color: pale, up: "anterior", features: [{ kind: "rings", count: 4, height: 0.06 }] },
      { id: "lobar", name: "Divisão lobar", color: pale, up: "anterior", features: [{ kind: "split", axis: "right", child: 0.42 }] },
    ],
    knots: [
      { p: [-0.62, -21, -0.6], r: 0.74, region: "principal" },
      { p: [-1.2, -22.2, -0.7], r: 0.72, region: "principal" },
      { p: [-1.75, -23.3, -0.8], r: 0.7, region: "lobar" },
      { p: [-2.15, -24.3, -0.9], r: 0.6, region: "lobar" },
    ],
    stations: [
      {
        at: ["principal", 0.05],
        title: "Brônquio principal direito",
        text: "Mais largo, mais curto e mais vertical que o esquerdo. Por isso recebe com mais frequência corpos estranhos aspirados.",
        observe: "Compare com o lado esquerdo: este trajeto é curto e desce quase em linha reta.",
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
    stop: ["lobar", 0.42],
    branches: [
      { name: "Brônquio lobar superior", toward: "right", angle: 0.9, length: 2.2 },
      { name: "Brônquio intermédio", toward: "left", angle: 0.25, length: 2.4 },
    ],
    next: [{ route: "bronquio-esquerdo", label: "Comparar com o brônquio esquerdo" }],
    exits: [{ label: "Até os alvéolos", href: "/medicina/anatomia/3d?lumen=alveolos" }],
  },
  "bronquio-esquerdo": {
    id: "bronquio-esquerdo",
    title: "Brônquio principal esquerdo",
    short: "Brônquio esquerdo",
    organ: "lungs",
    mode: "air",
    view: "frontal",
    regions: [
      { id: "principal", name: "Brônquio principal", color: pale, up: "anterior", features: [{ kind: "rings", count: 8, height: 0.06 }] },
      { id: "lobar", name: "Divisão lobar", color: pale, up: "anterior", features: [{ kind: "split", axis: "superior", child: 0.4 }] },
    ],
    knots: [
      { p: [0.62, -21, -0.6], r: 0.64, region: "principal" },
      { p: [1.6, -21.8, -0.8], r: 0.62, region: "principal" },
      { p: [2.9, -23, -1], r: 0.6, region: "principal" },
      { p: [3.9, -24, -1.2], r: 0.6, region: "lobar" },
      { p: [4.5, -24.8, -1.3], r: 0.52, region: "lobar" },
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
    stop: ["lobar", 0.42],
    branches: [
      { name: "Brônquio lobar superior", toward: "superior", angle: 0.75, length: 2.2 },
      { name: "Brônquio lobar inferior", toward: "inferior", angle: 0.45, length: 2.4 },
    ],
    next: [{ route: "bronquio-direito", label: "Comparar com o brônquio direito" }],
    exits: [{ label: "Até os alvéolos", href: "/medicina/anatomia/3d?lumen=alveolos" }],
  },
  "uretra-masculina": {
    id: "uretra-masculina",
    title: "Uretra masculina · do óstio externo à bexiga",
    short: "Uretra masculina",
    organ: "kidneys",
    mode: "urine",
    view: "sagittal",
    regions: [
      { id: "meato", name: "Óstio externo", color: urothelium, up: "anterior", features: [{ kind: "folds", count: 2, depth: 0.25 }] },
      { id: "esponjosa", name: "Uretra esponjosa", color: urothelium, up: "anterior", features: [{ kind: "folds", count: 6, depth: 0.22 }] },
      { id: "bulbar", name: "Porção bulbar", color: urothelium, up: "superior", features: [{ kind: "folds", count: 6, depth: 0.18 }] },
      {
        id: "membranosa",
        name: "Uretra membranosa",
        color: "#d68d82",
        up: "anterior",
        features: [
          { kind: "folds", count: 5, depth: 0.2 },
          { kind: "sphincter", at: 0.5, width: 0.28, closed: 0.62 },
        ],
      },
      {
        id: "prostatica",
        name: "Uretra prostática",
        color: urothelium,
        up: "anterior",
        features: [
          { kind: "mound", at: 0.32, width: 0.17, toward: { posterior: 1 }, height: 0.17, spread: 0.55 },
          { kind: "folds", count: 4, depth: 0.12 },
        ],
      },
      {
        id: "colo-vesical",
        name: "Colo vesical",
        color: urothelium,
        up: "anterior",
        features: [{ kind: "sphincter", at: 0.55, width: 0.3, closed: 0.45 }],
      },
      {
        id: "bexiga",
        name: "Bexiga",
        color: "#e3b0a2",
        up: "anterior",
        features: [
          { kind: "sphere" },
          { kind: "rugae", depth: 0.09 },
          { kind: "mound", at: 0.16, width: 0.035, toward: { posterior: 1, right: 0.85 }, height: -0.08, spread: 0.16 },
          { kind: "mound", at: 0.16, width: 0.035, toward: { posterior: 1, left: 0.85 }, height: -0.08, spread: 0.16 },
        ],
      },
    ],
    knots: [
      { p: [0, -11.2, 6.2], r: 0.22, region: "meato" },
      { p: [0, -10.4, 6.2], r: 0.36, region: "esponjosa" },
      { p: [0, -8.4, 6.1], r: 0.3, region: "esponjosa" },
      { p: [0, -5.6, 5.9], r: 0.3, region: "esponjosa" },
      { p: [0, -3.4, 5.35], r: 0.3, region: "esponjosa" },
      // Curva da raiz do pênis em arco largo, para a câmera não virar de repente.
      { p: [0, -2.15, 4.95], r: 0.31, region: "esponjosa" },
      { p: [0, -1.7, 4.0], r: 0.32, region: "esponjosa" },
      { p: [0, -2.15, 3.1], r: 0.38, region: "bulbar" },
      { p: [0, -3.0, 2.65], r: 0.42, region: "bulbar" },
      { p: [0, -4, 1.3], r: 0.42, region: "membranosa" },
      { p: [0, -3.7, -0.3], r: 0.34, region: "prostatica" },
      { p: [0, -1, -1.2], r: 0.36, region: "colo-vesical" },
      { p: [0, 0, -1.3], r: 0.4, region: "bexiga" },
      { p: [0, 1.6, -1.15], r: 0.4, region: "bexiga" },
      { p: [0, 3.6, -0.95], r: 0.4, region: "bexiga" },
      { p: [0, 5.6, -0.75], r: 0.4, region: "bexiga" },
      { p: [0, 7.4, -0.6], r: 0.4, region: "bexiga" },
    ],
    stations: [
      {
        at: ["meato", 0.05],
        title: "Óstio externo da uretra",
        text: "A uretra masculina se abre na ponta do pênis. O comprimento varia entre pessoas, mas é em média de 20 cm.",
        observe: "A abertura é uma fenda vertical. Avance com a rolagem, as setas ou o controle de trajeto.",
        sourceId: "openstaxUrineTransport",
      },
      {
        at: ["esponjosa", 0.08],
        title: "Uretra esponjosa",
        text: "O trecho mais longo, dentro do corpo esponjoso do pênis. Conduz urina e, na ejaculação, também o sêmen.",
        observe: "Em repouso a uretra fica colapsada em pregas longitudinais. Ligue a micção para vê-la se distender.",
        sourceId: "openstaxUrineTransport",
      },
      {
        at: ["membranosa", 0.1],
        title: "Uretra membranosa e esfíncter externo",
        text: "Atravessa o assoalho pélvico. Aqui fica o esfíncter externo da uretra, de músculo esquelético e controle voluntário.",
        observe: "O anel muscular mantém a uretra fechada. No modelo fica uma fresta para a câmera passar.",
        sourceId: "openstaxUrineTransport",
      },
      {
        at: ["prostatica", 0.08],
        title: "Uretra prostática e colículo seminal",
        text: "Na parede posterior fica o colículo seminal, ou verumontano, logo acima do esfíncter externo. No ápice abre-se o utrículo prostático, e de cada lado, os ductos ejaculatórios.",
        observe: "A elevação no assoalho, embaixo na tela, é o colículo seminal.",
        sourceId: "statpearlsCystoscopy",
      },
      {
        at: ["colo-vesical", 0.1],
        title: "Colo vesical e esfíncter interno",
        text: "O esfíncter interno é de músculo liso e controle involuntário, pelo sistema nervoso autônomo.",
        observe: "Depois do anel, a câmera entra na bexiga.",
        sourceId: "openstaxUrineTransport",
      },
      {
        at: ["bexiga", 0.12],
        title: "Bexiga e trígono",
        text: "A uretra começa abaixo e entre os dois óstios dos ureteres, no trígono, uma área triangular na base da bexiga. A parede tem o músculo detrusor, feito de feixes de músculo liso cruzados.",
        observe: "Olhe para baixo e para trás: os dois óstios ureterais lançam jatos de urina, empurrada por ondas de peristalse.",
        sourceId: "openstaxUrineTransport",
      },
    ],
    landmarks: [
      { name: "Óstio externo", at: ["meato", 0.6], toward: { anterior: 1 } },
      { name: "Pregas da uretra esponjosa", at: ["esponjosa", 0.12], toward: { right: 1 } },
      { name: "Esfíncter externo da uretra", at: ["membranosa", 0.5], toward: { anterior: 1 } },
      { name: "Colículo seminal", at: ["prostatica", 0.32], toward: { posterior: 1 }, depth: 0.25 },
      { name: "Utrículo prostático", at: ["prostatica", 0.36], toward: { posterior: 1 }, depth: 0.35 },
      { name: "Ducto ejaculatório", at: ["prostatica", 0.3], toward: { posterior: 1, right: 0.5 }, depth: 0.25 },
      { name: "Esfíncter interno", at: ["colo-vesical", 0.55], toward: { anterior: 1 } },
      { name: "Trígono", at: ["bexiga", 0.1], toward: { posterior: 1 } },
      { name: "Óstio ureteral direito", at: ["bexiga", 0.16], toward: { posterior: 1, right: 0.85 } },
      { name: "Óstio ureteral esquerdo", at: ["bexiga", 0.16], toward: { posterior: 1, left: 0.85 } },
      { name: "Músculo detrusor", at: ["bexiga", 0.55], toward: { anterior: 1 } },
    ],
    stop: ["bexiga", 0.42],
    exits: [
      { label: "Descer pelo ureter desde o rim", href: "/medicina/anatomia/3d?lumen=ureter" },
      { label: "Ver o néfron", href: "/medicina/anatomia/3d?lab=nephron&orgao=kidneys" },
    ],
    next: [{ route: "uretra-feminina", label: "Comparar com a uretra feminina" }],
  },
  "uretra-feminina": {
    id: "uretra-feminina",
    title: "Uretra feminina · do óstio externo à bexiga",
    short: "Uretra feminina",
    organ: "kidneys",
    mode: "urine",
    view: "sagittal",
    regions: [
      { id: "meato", name: "Óstio externo", color: urothelium, up: "anterior", features: [{ kind: "folds", count: 2, depth: 0.25 }] },
      {
        id: "uretra",
        name: "Uretra",
        color: urothelium,
        up: "anterior",
        features: [
          { kind: "folds", count: 6, depth: 0.22 },
          { kind: "sphincter", at: 0.55, width: 0.22, closed: 0.58 },
        ],
      },
      {
        id: "colo-vesical",
        name: "Colo vesical",
        color: urothelium,
        up: "anterior",
        features: [{ kind: "sphincter", at: 0.5, width: 0.3, closed: 0.45 }],
      },
      {
        id: "bexiga",
        name: "Bexiga",
        color: "#e3b0a2",
        up: "anterior",
        features: [
          { kind: "sphere" },
          { kind: "rugae", depth: 0.09 },
          { kind: "mound", at: 0.16, width: 0.035, toward: { posterior: 1, right: 0.85 }, height: -0.08, spread: 0.16 },
          { kind: "mound", at: 0.16, width: 0.035, toward: { posterior: 1, left: 0.85 }, height: -0.08, spread: 0.16 },
        ],
      },
    ],
    knots: [
      { p: [0, -4.5, 3.3], r: 0.22, region: "meato" },
      { p: [0, -4, 3.1], r: 0.32, region: "uretra" },
      { p: [0, -2.6, 2.3], r: 0.32, region: "uretra" },
      { p: [0, -1.6, 1.7], r: 0.3, region: "colo-vesical" },
      { p: [0, -0.7, 1.2], r: 0.38, region: "bexiga" },
      { p: [0, 0.9, 0.9], r: 0.38, region: "bexiga" },
      { p: [0, 2.8, 0.6], r: 0.38, region: "bexiga" },
      { p: [0, 4.8, 0.3], r: 0.38, region: "bexiga" },
      { p: [0, 6.6, 0.1], r: 0.38, region: "bexiga" },
    ],
    stations: [
      {
        at: ["meato", 0.05],
        title: "Óstio externo da uretra",
        text: "A uretra feminina mede cerca de 4 cm. Ser tão curta é uma barreira menor contra bactérias, o que ajuda a explicar por que infecções urinárias são mais comuns em mulheres.",
        observe: "Em poucos centímetros a câmera já chega à bexiga. Compare com a uretra masculina.",
        sourceId: "openstaxUrineTransport",
      },
      {
        at: ["uretra", 0.3],
        title: "Esfíncter externo",
        text: "Músculo esquelético de controle voluntário que envolve a uretra e mantém a continência.",
        observe: "Ligue a micção para ver os esfíncteres relaxarem e a urina descer.",
        sourceId: "openstaxUrineTransport",
      },
      {
        at: ["colo-vesical", 0.1],
        title: "Colo vesical e esfíncter interno",
        text: "O esfíncter interno é de músculo liso e controle involuntário, pelo sistema nervoso autônomo.",
        observe: "Depois do anel, a câmera entra na bexiga.",
        sourceId: "openstaxUrineTransport",
      },
      {
        at: ["bexiga", 0.12],
        title: "Bexiga e trígono",
        text: "A uretra começa abaixo e entre os dois óstios dos ureteres, no trígono, uma área triangular na base da bexiga. A parede tem o músculo detrusor, feito de feixes de músculo liso cruzados.",
        observe: "Olhe para baixo e para trás: os dois óstios ureterais lançam jatos de urina, empurrada por ondas de peristalse.",
        sourceId: "openstaxUrineTransport",
      },
    ],
    landmarks: [
      { name: "Óstio externo", at: ["meato", 0.6], toward: { anterior: 1 } },
      { name: "Esfíncter externo da uretra", at: ["uretra", 0.55], toward: { anterior: 1 } },
      { name: "Esfíncter interno", at: ["colo-vesical", 0.5], toward: { anterior: 1 } },
      { name: "Trígono", at: ["bexiga", 0.1], toward: { posterior: 1 } },
      { name: "Óstio ureteral direito", at: ["bexiga", 0.16], toward: { posterior: 1, right: 0.85 } },
      { name: "Óstio ureteral esquerdo", at: ["bexiga", 0.16], toward: { posterior: 1, left: 0.85 } },
      { name: "Músculo detrusor", at: ["bexiga", 0.55], toward: { anterior: 1 } },
    ],
    stop: ["bexiga", 0.42],
    exits: [
      { label: "Descer pelo ureter desde o rim", href: "/medicina/anatomia/3d?lumen=ureter" },
      { label: "Ver o néfron", href: "/medicina/anatomia/3d?lab=nephron&orgao=kidneys" },
    ],
    next: [{ route: "uretra-masculina", label: "Comparar com a uretra masculina" }],
  },
  ...bodyRoutes,
  ...gutRoutes,
};
export const routeIds = Object.keys(lumenRoutes) as RouteId[];
export const pumpOf = (route: LumenRoute) => route.pump ?? (route.mode === "air" ? "breath" : "voiding");

/** Ciclo cardíaco a 75 batimentos por minuto: sístole atrial de cerca de 100 ms e ventricular de cerca de 270 ms. */
export const cardiac = { period: 0.8, atrial: [0, 0.125], ventricular: [0.125, 0.4625] } as const;
/** Quanto a câmara está contraída (0 a 1) na fase do ciclo. */
export function contraction(beat: number, chamber: "atrial" | "ventricular") {
  const [a, b] = cardiac[chamber];
  if (beat < a || beat > b) return 0;
  return Math.sin((Math.PI * (beat - a)) / (b - a)) ** 0.8;
}
/** Abertura da valva (0 a 1): as atrioventriculares abrem na diástole; as semilunares, na ejeção ventricular. */
export function valveOpen(beat: number, type: "av" | "semilunar") {
  const [a, b] = cardiac.ventricular;
  const edge = 0.025;
  // Entre o fechamento de uma e a abertura da outra há fases em que as quatro ficam fechadas.
  if (type === "av") return beat < (a + b) / 2 ? 1 - smooth((beat - a) / edge) : smooth((beat - b - 0.04) / edge);
  return smooth((beat - a - 0.06) / edge) * (1 - smooth((beat - b + edge) / edge));
}
/**
 * Volume de ar no pulmão (0 a 1) num ciclo de 5 s, 12 respirações por minuto, dentro da faixa de
 * repouso do adulto (12 a 18 por minuto; OpenStax A&P 2e, 22.3). A inspiração (2 s) é mais curta que a
 * expiração (3 s), que em repouso é passiva.
 */
export function breathing(second: number) {
  const t = ((second % 5) + 5) % 5;
  return t < 2 ? smooth(t / 2) : 1 - smooth((t - 2) / 3);
}
/** Velocidade relativa do sangue: picos na ejeção, fluxo menor na diástole. */
export const bloodPush = (beat: number) => 0.35 + 1.6 * valveOpen(beat, "semilunar") + 0.5 * contraction(beat, "atrial");
export const isRouteId = (value: string | null | undefined): value is RouteId => !!value && value in lumenRoutes;

/** Endereço do percurso por dentro, opcionalmente começando num trecho. */
export const lumenHref = (route: RouteId, trecho?: string) =>
  `/medicina/anatomia/3d?lumen=${route}${trecho ? `&trecho=${trecho}` : ""}`;

/**
 * Liga uma estrutura do atlas ao percurso endoscópico que passa por ela.
 * Músculos, vasos, nervos e ossos ficam de fora: só a luz do órgão é percorrida.
 */
export function lumenForPart(name: string): { route: RouteId; trecho?: string } | undefined {
  const n = name.toLowerCase();
  // Câmaras, valvas e grandes vasos do coração vêm antes do filtro de vasos.
  if (/superior vena cava|inferior vena cava|veia cava|right atrium|átrio direito|tricuspid|tricúspide|right ventricle|ventrículo direito|pulmonary valve|valva pulmonar|pulmonary trunk|tronco pulmonar/.test(n))
    return {
      route: "coracao-direito",
      trecho: /atri|átrio|cava/.test(n) ? "atrio-direito" : /tricusp|tricúsp/.test(n) ? "tricuspide" : /ventric/.test(n) ? "ventriculo-direito" : /valv/.test(n) ? "valva-pulmonar" : "tronco-pulmonar",
    };
  if (/pulmonary vein|veia pulmonar|left atrium|átrio esquerdo|mitral|left ventricle|ventrículo esquerdo|aortic valve|valva aórtica|ascending aorta|aorta ascendente|arch of aorta|aortic arch|arco da aorta/.test(n))
    return {
      route: "coracao-esquerdo",
      trecho: /atri|átrio/.test(n) ? "atrio-esquerdo" : /mitral/.test(n) ? "mitral" : /ventric/.test(n) ? "ventriculo-esquerdo" : /valv/.test(n) ? "valva-aortica" : /arch|arco/.test(n) ? "arco" : /aort/.test(n) ? "aorta-ascendente" : undefined,
    };
  if (/^heart\b|^coração\b/.test(n)) return { route: "coracao-direito" };
  if (/lateral ventricle|ventrículo lateral|third ventricle|terceiro ventrículo|fourth ventricle|quarto ventrículo|cerebral aqueduct|aqueduto|choroid plexus|plexo corioide|interventricular foramen|forame interventricular/.test(n))
    return {
      route: "ventriculos",
      trecho: /third|terceiro/.test(n) ? "terceiro" : /fourth|quarto/.test(n) ? "quarto" : /aqued/.test(n) ? "aqueduto" : /foram/.test(n) ? "forame" : undefined,
    };
  if (/bile duct|colédoco|coledoco|hepatic duct|ducto hepático|cystic duct|ducto cístico|gallbladder|vesícula biliar|hepatopancreatic|ampola/.test(n))
    return {
      route: "vias-biliares",
      trecho: /cystic|cístico|gallbladder|vesícula/.test(n) ? "cistico" : /common bile|colédoco|coledoco/.test(n) ? "coledoco" : /ampull|ampola|hepatopancreatic/.test(n) ? "ampola" : undefined,
    };
  if (/renal pelvis|pelve renal|calyx|calyces|cálice|renal papilla|papila renal|^kidney\b|^rim\b/.test(n))
    return { route: "rim", trecho: /pelvi|pelve/.test(n) ? "pelve" : /major calyx|cálice maior/.test(n) ? "calice-maior" : /calyx|calyces|cálice|papil/.test(n) ? "calice-menor" : undefined };
  if (/\bureter/.test(n)) return { route: "ureter" };
  if (/duodenum|duodeno|jejunum|jejuno|ileum|íleo|\bileo\b|small intestine|intestino delgado|ileocecal/.test(n))
    return {
      route: "intestino-delgado",
      trecho: /duoden/.test(n) ? "duodeno" : /jejun/.test(n) ? "jejuno" : /ileocecal/.test(n) ? "valva-ileocecal" : /ileum|íleo|ileo/.test(n) ? "ileo" : undefined,
    };
  if (/bronchiole|bronquíolo|bronquiolo|alveol/.test(n)) return { route: "alveolos" };
  if (/muscle|músculo|artery|artéria|arteria|vein|veia|nerve|nervo|bone|osso|ligament|ligamento|lymph|linf|plexus|plexo|ganglion|gânglio|impression|impressão|mesocolon|mesocólon|mesenter|mesentér|omentum|omento|peritone/.test(n)) return;
  if (/\btongue\b|^língua|^lingua\b|dorsum of tongue|\bpalate\b|palato|\buvula|úvula|palatine tonsil|tonsila palatina|oral cavity|cavidade oral|cavidade da boca|oropharyn|orofaring/.test(n))
    return {
      route: "boca-faringe",
      trecho: /oropharyn|orofaring/.test(n) ? "orofaringe" : /soft palate|palato mole|uvula|úvula|tonsil/.test(n) ? "istmo" : "cavidade-oral",
    };
  if (/esophag|esôfag|esofag|oesophag/.test(n))
    return { route: "esofago-estomago", trecho: /hiatus|hiato|lower|inferior|abdominal/.test(n) ? "esfincter-inferior" : "esofago" };
  if (/stomach|estômago|estomago|gastric|gástric|\bcardia\b|cárdia|fundus of stomach|fundo gástrico|pylor|pilor/.test(n))
    return {
      route: "esofago-estomago",
      trecho: /pyloric canal|canal pilórico|pyloric sphincter|esfíncter pilórico|^pylorus|^piloro/.test(n) ? "canal-pilorico" : /antrum|antro/.test(n) ? "antro" : /\bcardia\b|cárdia|fundus|fundo/.test(n) ? "cardia" : "corpo",
    };
  if (/cecum|caecum|ceco|apêndice vermiforme|vermiform|colon|cólon|colo (ascendente|transverso|descendente|sigmoide)|colic flexure|flexura cólica|rectum|anal canal|canal anal|large intestine|intestino grosso/.test(n))
    return {
      route: "intestino-grosso",
      trecho: /cecum|caecum|ceco|apêndice|vermiform/.test(n)
        ? "ceco"
        : /right colic flexure|hepatic flexure|flexura cólica direita/.test(n)
          ? "flexura-direita"
          : /left colic flexure|splenic flexure|flexura cólica esquerda/.test(n)
            ? "flexura-esquerda"
            : /ascending|ascendente/.test(n)
              ? "ascendente"
              : /transverse|transverso/.test(n)
                ? "transverso"
                : /descending|descendente/.test(n)
                  ? "descendente"
                  : /sigmoid|sigmoide/.test(n)
                    ? "sigmoide"
                    : /rectum/.test(n)
                      ? "reto"
                      : /anal/.test(n)
                        ? "canal-anal"
                        : undefined,
    };
  if (/bronch|brônq|bronq/.test(n)) {
    if (/right|direit/.test(n)) return { route: "bronquio-direito" };
    if (/left|esquerd/.test(n)) return { route: "bronquio-esquerdo" };
    return { route: "via-aerea", trecho: "carina" };
  }
  if (/trache|traque/.test(n)) return { route: "via-aerea", trecho: "traqueia" };
  if (/laryn|laring|epiglot|vocal|glot/.test(n)) return { route: "via-aerea", trecho: n.includes("epiglot") ? "laringofaringe" : "laringe" };
  if (/pharyn|faring/.test(n)) return { route: "via-aerea", trecho: /naso/.test(n) ? "nasofaringe" : "orofaringe" };
  if (/nasal cavity|cavidade nasal|nasal concha|concha nasal|nasal meatus|meato nasal|vestibule of nose|vestíbulo nasal|nostril|narina/.test(n))
    return { route: "via-aerea", trecho: /vestib|nostril|narina/.test(n) ? "vestibulo" : "cavidade-nasal" };
  if (/urethr|uretra/.test(n)) return { route: /female|femin/.test(n) ? "uretra-feminina" : "uretra-masculina" };
  if (/urinary bladder|bexiga|trigone|trígono|vesical/.test(n)) return { route: "uretra-masculina", trecho: "bexiga" };
  return;
}

const directions: Record<Dir, T.Vector3> = {
  posterior: new T.Vector3(0, 0, -1),
  anterior: new T.Vector3(0, 0, 1),
  inferior: new T.Vector3(0, -1, 0),
  superior: new T.Vector3(0, 1, 0),
  right: new T.Vector3(-1, 0, 0),
  left: new T.Vector3(1, 0, 0),
};
export const vectorOf = (combo: Combo) => {
  const v = new T.Vector3();
  for (const [d, w] of Object.entries(combo) as [Dir, number][]) v.addScaledVector(directions[d], w);
  return v.normalize();
};
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const hash = (a: number, b = 0) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/**
 * Alvéolos como taças rasas separadas por septos finos. Cada fileira é deslocada e cada taça tem
 * profundidade e tamanho próprios, para não formar uma grade regular. Devolve 0 no septo e até 1 no fundo.
 */
function alveolusCup(s: number, theta: number, around: number, spacing: number) {
  const row = Math.floor(s / spacing);
  const v = s / spacing - row;
  const turn = ((theta / (2 * Math.PI)) * around + hash(row) * around) % around;
  const col = Math.floor(turn);
  const w = turn - col;
  const size = 0.78 + 0.22 * hash(row, col);
  const d = ((v - 0.5) / (0.5 * size)) ** 2 + ((w - 0.5) / (0.5 * size)) ** 2;
  return d >= 1 ? 0 : Math.sqrt(1 - d) * (0.65 + 0.35 * hash(col, row));
}
const wrap = (x: number) => x - Math.PI * 2 * Math.floor((x + Math.PI) / (Math.PI * 2));
const bump = (u: number, at: number, width: number) => Math.exp(-(((u - at) / width) ** 2));

export type Ring = {
  s: number;
  c: T.Vector3;
  t: T.Vector3;
  n: T.Vector3;
  b: T.Vector3;
  region: number;
  u: number;
  r: number;
  aspect: number;
};
export type PreparedRoute = ReturnType<typeof prepareRoute>;

/** Amostra o trajeto em anéis igualmente espaçados com referenciais sem torção. */
export function prepareRoute(route: LumenRoute, step = 0.08) {
  const curve = new T.CatmullRomCurve3(
    route.knots.map((k) => new T.Vector3(...k.p)),
    false,
    "centripetal",
  );
  const per = 60,
    lengths = curve.getLengths((route.knots.length - 1) * per);
  const length = lengths[lengths.length - 1];
  const knotS = route.knots.map((_, i) => lengths[i * per]);
  const spans: Record<string, [number, number]> = {};
  route.knots.forEach((k, i) => {
    const end = i + 1 < route.knots.length ? knotS[i + 1] : length;
    const span = spans[k.region];
    spans[k.region] = span ? [span[0], end] : [knotS[i], end];
  });
  const regionIndex = (id: string) => route.regions.findIndex((r) => r.id === id);
  const sAt = (region: string, u: number) => {
    const [a, b] = spans[region];
    return a + (b - a) * u;
  };
  const count = Math.max(2, Math.ceil(length / step) + 1);
  const rings: Ring[] = [];
  let n = new T.Vector3();
  for (let i = 0; i < count; i++) {
    const s = (length * i) / (count - 1);
    const at = curve.getUtoTmapping(s / length, 0);
    const c = curve.getPoint(at),
      t = curve.getTangent(at).normalize();
    if (i === 0) {
      const helper = Math.abs(t.y) < 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(0, 0, 1);
      n = helper.sub(t.clone().multiplyScalar(helper.dot(t))).normalize();
    } else {
      const q = new T.Quaternion().setFromUnitVectors(rings[i - 1].t, t);
      n = n.clone().applyQuaternion(q);
      n.sub(t.clone().multiplyScalar(n.dot(t))).normalize();
    }
    let k = 0;
    while (k < route.knots.length - 2 && knotS[k + 1] <= s) k++;
    const local = smooth((s - knotS[k]) / Math.max(1e-6, knotS[k + 1] - knotS[k]));
    const a = route.knots[k],
      b = route.knots[k + 1];
    const id = a.region;
    const [s0, s1] = spans[id];
    rings.push({
      s,
      c,
      t,
      n: n.clone(),
      b: new T.Vector3().crossVectors(t, n).normalize(),
      region: regionIndex(id),
      u: (s - s0) / Math.max(1e-6, s1 - s0),
      r: a.r + (b.r - a.r) * local,
      aspect: (a.aspect ?? 1) + ((b.aspect ?? 1) - (a.aspect ?? 1)) * local,
    });
  }
  const [stopRegion, stopU] = route.stop;
  return { route, curve, length, rings, knotS, spans, sAt, stop: sAt(stopRegion, stopU), step: length / (count - 1) };
}

/** Ângulo, no anel, da direção anatômica (projeção no plano do anel). */
export function angleOf(ring: Ring, v: T.Vector3) {
  return Math.atan2(v.dot(ring.b), v.dot(ring.n));
}
export function pointOn(ring: Ring, theta: number, radius: number, out = new T.Vector3()) {
  return out
    .copy(ring.c)
    .addScaledVector(ring.n, radius * Math.cos(theta))
    .addScaledVector(ring.b, radius * Math.sin(theta));
}
/** Raio da fenda glótica, um triângulo com o ápice anterior, na direção phi (0 = anterior). */
function glottisRadius(phi: number, r: number, open: number) {
  const dx = Math.sin(phi),
    dy = Math.cos(phi);
  const L = r * 0.9,
    w = r * 0.85 * open;
  const verts: [number, number][] = [
    [0, L],
    [w, -L],
    [-w, -L],
  ];
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    const [px, py] = verts[i],
      [qx, qy] = verts[(i + 1) % 3];
    const ex = qx - px,
      ey = qy - py;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = (px * ey - py * ex) / den,
      lambda = (px * dy - py * dx) / den;
    if (t > 0 && lambda >= 0 && lambda <= 1) best = Math.min(best, t);
  }
  return best;
}

/** Raio da parede no anel i, na direção theta, para o estado funcional dado. */
export function wallRadius(P: PreparedRoute, i: number, theta: number, state: FlowState) {
  const ring = P.rings[i];
  const region = P.route.regions[ring.region];
  const { r, u } = ring;
  const sup = angleOf(ring, directions.superior);
  const phiSup = theta - sup;
  let rho =
    ring.aspect === 1
      ? r
      : 1 / Math.sqrt(Math.cos(phiSup) ** 2 / (r * ring.aspect) ** 2 + Math.sin(phiSup) ** 2 / r ** 2);
  const voiding = state.voiding;
  for (const f of region.features ?? []) {
    if (f.kind === "rings") {
      const [s0, s1] = P.spans[region.id];
      const spacing = (s1 - s0) / f.count;
      const phase = ((ring.s - s0) / spacing) % 1;
      const ridge = (0.5 + 0.5 * Math.cos(2 * Math.PI * phase)) ** 6;
      const post = Math.abs(wrap(theta - angleOf(ring, directions.posterior)));
      const membranous = smooth((1.05 - post) / 0.35);
      const chord = Math.cos(post) > 0.2 ? (r * 0.8) / Math.cos(post) : Infinity;
      rho = Math.min(rho, chord);
      rho -= f.height * r * ridge * (1 - membranous);
      rho -= 0.025 * r * Math.max(0, Math.cos(16 * post)) ** 2 * membranous;
    } else if (f.kind === "folds") {
      const post = wrap(theta - angleOf(ring, directions.posterior));
      rho -= f.depth * r * Math.max(0, Math.cos(f.count * post)) ** 4 * (1 - 0.8 * voiding);
    } else if (f.kind === "conchae") {
      const conchae: [Combo, number, number, number][] = [
        [{ right: 1, inferior: 0.8 }, 0.34, 0.05, 0.96],
        [{ right: 1, superior: 0.15 }, 0.28, 0.22, 0.9],
        [{ right: 1, superior: 0.95 }, 0.17, 0.5, 0.93],
      ];
      for (const [combo, height, from, to] of conchae) {
        const span = smooth((u - from) / 0.12) * smooth((to - u) / 0.1);
        const d = wrap(theta - angleOf(ring, vectorOf(combo)));
        rho -= height * span * Math.exp(-((d / 0.38) ** 2));
      }
    } else if (f.kind === "vestibular") {
      const g = bump(u, f.at, f.width);
      const phi = theta - angleOf(ring, directions.anterior);
      const narrow = 1 / Math.sqrt(Math.cos(phi) ** 2 / r ** 2 + Math.sin(phi) ** 2 / (r * 0.52) ** 2);
      rho += (Math.min(rho, narrow) - rho) * g;
    } else if (f.kind === "ventricle") {
      const phi = theta - angleOf(ring, directions.anterior);
      rho += 0.22 * r * bump(u, f.at, f.width) * Math.abs(Math.sin(phi)) ** 4;
    } else if (f.kind === "glottis") {
      const g = bump(u, f.at, f.width);
      const open = 0.32 + 0.5 * state.breath;
      const slit = glottisRadius(theta - angleOf(ring, directions.anterior), r, open);
      rho += (Math.min(rho, slit) - rho) * g;
    } else if (f.kind === "sphincter") {
      rho *= 1 - f.closed * bump(u, f.at, f.width) * (1 - voiding);
    } else if (f.kind === "mound") {
      const d = wrap(theta - angleOf(ring, vectorOf(f.toward)));
      // Franjas (plexo corioide) dão textura de cacho ao relevo.
      const ruffle = f.frill ? 0.55 + 0.45 * Math.sin(f.frill * d) * Math.cos(f.frill * 2.3 * u) : 1;
      rho -= f.height * bump(u, f.at, f.width) * Math.exp(-((d / f.spread) ** 2)) * ruffle;
    } else if (f.kind === "chamber") {
      const squeeze = f.squeeze ? contraction(state.beat ?? 0.6, f.squeeze) : 0;
      const swell = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.6;
      const R = f.radius * (1 - 0.2 * squeeze);
      rho += (Math.max(rho, R) - rho) * swell;
    } else if (f.kind === "valve") {
      const g = bump(u, f.at, f.width);
      const open = valveOpen(state.beat ?? 0.6, f.type);
      const d = theta - angleOf(ring, vectorOf(f.toward ?? { anterior: 1 }));
      // Fechada, a valva vira uma cúpula com as linhas de contato entre os folhetos.
      const lobes = 0.035 + 0.07 * Math.abs(Math.cos((f.cusps * d) / 2));
      rho += (rho * (0.88 * open + (1 - open) * lobes) - rho) * g;
    } else if (f.kind === "ridges") {
      const reach = f.toward ? Math.exp(-((wrap(theta - angleOf(ring, vectorOf(f.toward))) / (f.spread ?? 1.2)) ** 2)) : 1;
      const edge = smooth(u / 0.12) * smooth((1 - u) / 0.12);
      rho -= f.depth * Math.max(0, Math.sin(f.count * theta + 2.2 * Math.sin(1.7 * ring.s))) ** 3 * reach * edge * Math.min(1, rho / 0.6);
    } else if (f.kind === "peristalsis") {
      const ahead = (((ring.s - (state.time ?? 0) * f.speed) % f.spacing) + f.spacing) % f.spacing;
      const near = Math.min(ahead, f.spacing - ahead);
      rho *= 1 - f.depth * Math.exp(-((near / f.width) ** 2)) * smooth(u / 0.05) * smooth((1 - u) / 0.05);
    } else if (f.kind === "plicae") {
      const [s0, s1] = P.spans[region.id];
      const phase = (((ring.s - s0) / ((s1 - s0) / f.count) + 0.08 * Math.sin(2 * theta)) % 1 + 1) % 1;
      const ridge = (0.5 + 0.5 * Math.cos(2 * Math.PI * phase)) ** 10 * (0.55 + 0.45 * Math.sin(1.5 * theta + ring.s));
      rho -= f.height * r * ridge * smooth(u / 0.1);
    } else if (f.kind === "haustra") {
      const [s0, s1] = P.spans[region.id];
      const phase = ((((ring.s - s0) / ((s1 - s0) / f.count)) % 1) + 1) % 1;
      const front = angleOf(ring, directions.anterior);
      let band = 0;
      for (let k = 0; k < 3; k++) band = Math.max(band, Math.exp(-((wrap(theta - front - (k * 2 * Math.PI) / 3) / 0.24) ** 2)));
      // Pregas em meia-lua nas bordas de cada haustro, mais fundas entre as tênias; a bolsa abaula no meio.
      const fold = (0.5 + 0.5 * Math.cos(2 * Math.PI * phase)) ** 14;
      const pouch = Math.sin(Math.PI * phase) ** 2;
      const edge = smooth(u / 0.06) * smooth((1 - u) / 0.06);
      rho += r * edge * (0.1 * pouch * (1 - band) - f.depth * fold * (1 - 0.9 * band) - (f.taeniae ?? 0.07) * band);
    } else if (f.kind === "alveoli") {
      const pit = alveolusCup(ring.s, theta, f.around, f.spacing);
      rho += f.depth * Math.min(1, rho / 0.5) * pit * smooth(u / 0.12) * (1 - smooth((u - 0.85) / 0.12));
    } else if (f.kind === "split") {
      const along = smooth(u) ** 1.1;
      const child = r + (f.child - r) * u;
      const h = f.child * along;
      const d = theta - angleOf(ring, directions[f.axis]);
      rho = h * Math.abs(Math.cos(d)) + Math.sqrt(Math.max(0, child * child - h * h * Math.sin(d) ** 2));
    } else if (f.kind === "sphere") {
      const [s0, s1] = P.spans[region.id];
      const R = (s1 - s0 - 0.3) / 2,
        center = s1 - R;
      const sphere = Math.sqrt(Math.max(0, R * R - (ring.s - center) ** 2));
      rho = ring.s > center ? sphere : Math.max(rho * (1 - smooth((ring.s - s0) / 0.6)), sphere);
    } else if (f.kind === "rugae") {
      const trigone = smooth((u - 0.06) / 0.18);
      // Perto do fundo a bexiga fecha; as pregas diminuem junto para o polo não virar uma estrela.
      const room = Math.min(1, rho / 0.9) * (1 - smooth((u - 0.55) / 0.3));
      rho -= f.depth * Math.max(0, Math.sin(7 * theta + 2.2 * Math.sin(1.3 * ring.s))) ** 3 * (1 - 0.6 * voiding) * trigone * room;
    }
  }
  return Math.max(0.0, rho);
}

/** Cor da mucosa no ponto, com sombras nas pregas e cartilagens mais claras. */
export function wallColor(P: PreparedRoute, i: number, theta: number, rho: number, out: T.Color) {
  const ring = P.rings[i];
  const region = P.route.regions[ring.region];
  out.set(region.color);
  if (region.id === "vestibulo") out.lerp(new T.Color(mucosa), smooth((ring.u - 0.4) / 0.6));
  const prev = P.route.regions[ring.region - 1];
  if (prev && ring.u < 0.12) out.lerp(new T.Color(prev.color), 1 - ring.u / 0.12);
  for (const f of region.features ?? []) {
    if (f.kind === "rings") {
      const [s0, s1] = P.spans[region.id];
      const phase = ((ring.s - s0) / ((s1 - s0) / f.count)) % 1;
      const post = Math.abs(wrap(theta - angleOf(ring, directions.posterior)));
      const ridge = (0.5 + 0.5 * Math.cos(2 * Math.PI * phase)) ** 4 * smooth((post - 0.9) / 0.4);
      out.lerp(new T.Color("#f1dcd2"), 0.55 * ridge);
    } else if (f.kind === "glottis") {
      out.lerp(new T.Color("#f4ece4"), 0.85 * bump(ring.u, f.at, f.width * 0.8));
    } else if (f.kind === "mound" && f.color) {
      const d = wrap(theta - angleOf(ring, vectorOf(f.toward)));
      out.lerp(new T.Color(f.color), 0.85 * bump(ring.u, f.at, f.width) * Math.exp(-((d / f.spread) ** 2)));
    } else if (f.kind === "valve") {
      out.lerp(new T.Color("#d29a8b"), 0.6 * bump(ring.u, f.at, f.width * 0.9));
    } else if (f.kind === "alveoli") {
      const pit = alveolusCup(ring.s, theta, f.around, f.spacing);
      out.lerp(new T.Color("#b8484c"), 0.4 * pit * smooth(ring.u / 0.12));
    } else if (f.kind === "mound" && f.height > 0) {
      const d = wrap(theta - angleOf(ring, vectorOf(f.toward)));
      out.lerp(new T.Color("#efc7bb"), 0.5 * bump(ring.u, f.at, f.width) * Math.exp(-((d / f.spread) ** 2)));
    } else if (f.kind === "mound") {
      const d = wrap(theta - angleOf(ring, vectorOf(f.toward)));
      out.lerp(new T.Color("#5a1d22"), 0.9 * bump(ring.u, f.at, f.width * 0.7) * Math.exp(-((d / (f.spread * 0.6)) ** 2)));
    } else if (f.kind === "sphere") {
      const post = Math.abs(wrap(theta - angleOf(ring, directions.posterior)));
      const trigone = (1 - smooth((ring.u - 0.06) / 0.14)) * smooth((1.3 - post) / 0.5);
      out.lerp(new T.Color("#e9928a"), 0.45 * trigone);
    }
  }
  const shade = Math.min(1.05, Math.max(0.62, rho / Math.max(1e-3, ring.r * (ring.aspect > 1 ? 1.4 : 1))));
  return out.multiplyScalar(0.8 + 0.2 * shade);
}

/** Posição de uma estrutura nomeada sobre a parede. */
export function landmarkPoint(P: PreparedRoute, mark: Landmark, state: FlowState) {
  const s = P.sAt(...mark.at);
  const i = Math.min(P.rings.length - 1, Math.round(s / P.step));
  const ring = P.rings[i];
  const theta = angleOf(ring, vectorOf(mark.toward));
  const rho = wallRadius(P, i, theta, state);
  return { s, point: pointOn(ring, theta, rho * (1 - (mark.depth ?? 0.08))) };
}

/** Estado funcional normalizado. A respiração repousa em cerca de 15 ciclos por minuto. */
export function breathAt(time: number) {
  const t = (time / 4) % 1;
  return t < 0.4 ? smooth(t / 0.4) : 1 - smooth((t - 0.4) / 0.6);
}
/** Velocidade do ar ao longo do trajeto: positiva na inspiração, negativa na expiração. */
export function airflowAt(time: number) {
  const t = (time / 4) % 1;
  return t < 0.4 ? Math.sin((Math.PI * t) / 0.4) : -0.66 * Math.sin((Math.PI * (t - 0.4)) / 0.6);
}
