import * as T from "three";
import type { OrganKey } from "./zoomPath";
import { bodyRoutes } from "./lumenRoutesBody";
import { gutRoutes } from "./lumenRoutesGut";
import { airwayRoutes, bronchi } from "./lumenAirway";

/**
 * Trajetos do "Por dentro": endoscopia virtual por estruturas tubulares.
 * A geometria é procedural, feita com medidas de referência e não com exame de paciente.
 * Unidades em centímetros. Eixos: x = esquerda do paciente, y = superior, z = anterior.
 */
export type Dir = "posterior" | "anterior" | "inferior" | "superior" | "right" | "left";
export type RouteId =
  | "via-aerea"
  | "via-aerea-esquerda"
  | "via-aerea-boca"
  | "via-aerea-boca-esquerda"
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
  /**
   * A luz se divide em duas ao longo do trecho. `child` é o raio do lado de `axis` e `other` o do lado oposto;
   * `gap` é meia espessura da parede entre elas. Com `merge` é o contrário: duas luzes que se juntam numa só.
   */
  | { kind: "split"; axis: Dir; child: number; other?: number; gap?: number; merge?: boolean }
  /** Borda do palato mole: estreita a passagem em cima e dos lados, formando o arco das fauces. */
  | { kind: "velum"; at: number; width: number; depth: number }
  /** Abertura na parede para um tubo vizinho (`annex`). `width` é meia altura no trecho e `spread` meia largura em radianos. */
  | { kind: "opening"; at: number; width: number; toward: Combo; spread: number; depth: number; annex: string; tonsils?: boolean }
  | { kind: "tongue"; path: Vec[]; width: number[]; height: number[]; color: string }
  /** Duas arcadas com 16 dentes cada, em volta de `center`. */
  | { kind: "teeth"; center: Vec; half: number; depth: number; scale: number }
  | { kind: "sphere" }
  | { kind: "rugae"; depth: number }
  | { kind: "hairs"; count: number }
  /**
   * Lâmina presa à parede: a epiglote (sobe da parede anterior) ou a úvula (`hang`: pende para o centro).
   * `swallow`: quanto ela gira na deglutição, em radianos (a epiglote se dobra sobre a glote; a úvula sobe).
   */
  | { kind: "leaf"; at: number; length: number; width: number; toward?: Combo; hang?: boolean; swallow?: number; color?: string };

/** `mirror`: o trecho tem um par do outro lado do corpo, desenhado em espelho (as duas cavidades nasais). */
export type Region = { id: string; name: string; color: string; up: Dir; features?: Feature[]; mirror?: boolean };
/** `cut`: aqui começa um tubo novo, encostado no fim do anterior (depois de uma divisão ou antes de uma junção). */
export type Knot = { p: Vec; r: number; region: string; aspect?: number; cut?: boolean };
/** Tubo vizinho que se vê do caminho, mas por onde a câmera não passa. `open`: dá para fora do corpo no fim. */
export type Annex = { id: string; regions: Region[]; knots: Knot[]; branches?: Branch[]; open?: boolean; lamp?: number };
export type Station = {
  at: [string, number];
  title: string;
  text: string;
  observe: string;
  sourceId: string;
  /** Título e texto para quem percorre o trajeto ao contrário, quando o original fala do sentido. */
  back?: { title?: string; text?: string };
};
/** `sign`: placa maior, lida de longe, com esta frase embaixo do nome. */
export type Landmark = { name: string; at: [string, number]; toward: Combo; depth?: number; sign?: string };
export type Branch = { name: string; toward: Dir; angle: number; length: number };
/** Escolha de caminho sem sair do lugar, oferecida entre `from` e `until`. `forward`: só na ida. */
export type Switch = { label: string; from?: [string, number]; until: [string, number]; forward?: boolean; options: { label: string; route: RouteId }[] };
export type LumenRoute = {
  id: RouteId;
  /** Trajeto que representa este na lista, quando ele é só uma variação. */
  listed?: RouteId;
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
  annexes?: Annex[];
  /** O começo do trajeto dá para fora do corpo: ali se vê a luz do dia. */
  outside?: boolean;
  /** Pontos em que a câmera vira a cabeça enquanto passa. `turn` em radianos, `width` em centímetros; `back` é a fração na volta. */
  glances?: { at: [string, number]; back?: number; toward: Combo; turn: number; width: number }[];
  switches?: Switch[];
  /** `from`: trecho onde o próximo trajeto começa, para a passagem de um para o outro ficar contínua. */
  next?: { route: RouteId; label: string; from?: string }[];
  exits?: { label: string; href: string }[];
};

const mucosa = "#d98a86",
  urothelium = "#e0a294";

export const lumenRoutes: Record<RouteId, LumenRoute> = {
  ...airwayRoutes,
  "bronquio-direito": {
    id: "bronquio-direito",
    title: "Brônquio principal direito",
    short: "Brônquio direito",
    organ: "lungs",
    mode: "air",
    view: "frontal",
    ...bronchi.direito,
    stop: ["lobar", 0.42],
    next: [
      { route: "bronquio-esquerdo", label: "Comparar com o brônquio esquerdo" },
      { route: "alveolos", label: "Até os alvéolos" },
    ],
  },
  "bronquio-esquerdo": {
    id: "bronquio-esquerdo",
    title: "Brônquio principal esquerdo",
    short: "Brônquio esquerdo",
    organ: "lungs",
    mode: "air",
    view: "frontal",
    ...bronchi.esquerdo,
    stop: ["lobar", 0.42],
    next: [
      { route: "bronquio-direito", label: "Comparar com o brônquio direito" },
      { route: "alveolos", label: "Até os alvéolos" },
    ],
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
  if (/choana|\bcoana/.test(n)) return { route: "via-aerea", trecho: "coanas" };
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
  /** Por onde a câmera passa: o centro do anel ou, perto de uma divisão, o centro da luz escolhida. */
  eye: T.Vector3;
  t: T.Vector3;
  n: T.Vector3;
  b: T.Vector3;
  region: number;
  u: number;
  r: number;
  aspect: number;
};
export type PreparedRoute = ReturnType<typeof prepareRoute>;

/** Quanto as duas luzes de uma divisão já se afastaram (0 a 1). */
const parting = (u: number) => smooth(u) ** 1.1;

/**
 * Amostra o trajeto em anéis igualmente espaçados com referenciais sem torção.
 * Um nó com `cut` começa outro tubo no fim do anterior; a distância continua contando sem salto.
 */
export function prepareRoute(route: Pick<LumenRoute, "regions" | "knots" | "stop">, step = 0.08) {
  const tubes: { first: number; knots: Knot[] }[] = [];
  route.knots.forEach((k, i) => {
    if (!i || k.cut) tubes.push({ first: i, knots: [] });
    tubes[tubes.length - 1].knots.push(k);
  });
  const per = 60;
  const paths = tubes.map((tube) => {
    const curve = new T.CatmullRomCurve3(
      tube.knots.map((k) => new T.Vector3(...k.p)),
      false,
      "centripetal",
    );
    // A tabela de comprimentos acompanha o número de nós: com a padrão, trajetos longos perdem precisão.
    curve.arcLengthDivisions = Math.max(200, (tube.knots.length - 1) * per);
    const lengths = curve.getLengths((tube.knots.length - 1) * per);
    return { ...tube, curve, lengths, length: lengths[lengths.length - 1] };
  });
  // Um tubo só: o passo se ajusta ao comprimento. Vários: cada um tem um número inteiro de passos.
  const alone = paths.length === 1;
  const counts = paths.map((p) => (alone ? Math.max(2, Math.ceil(p.length / step) + 1) : Math.max(2, Math.round(p.length / step) + 1)));
  const pace = alone ? paths[0].length / (counts[0] - 1) : step;
  const total = counts.reduce((a, b) => a + b, 0);
  const length = pace * (total - 1);
  const starts = counts.map((_, k) => counts.slice(0, k).reduce((a, b) => a + b, 0));
  const knotS = paths.flatMap((p, k) => p.knots.map((_, i) => (starts[k] + (p.lengths[i * per] / p.length) * (counts[k] - 1)) * pace));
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
  const rings: Ring[] = [];
  let n = new T.Vector3();
  paths.forEach((path, tube) => {
    const { curve, knots, first } = path;
    for (let i = 0; i < counts[tube]; i++) {
      const s = (starts[tube] + i) * pace;
      const at = curve.getUtoTmapping(i / (counts[tube] - 1), 0);
      const c = curve.getPoint(at),
        t = curve.getTangent(at).normalize();
      if (!rings.length) {
        const helper = Math.abs(t.y) < 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(0, 0, 1);
        n = helper.sub(t.clone().multiplyScalar(helper.dot(t))).normalize();
      } else {
        const q = new T.Quaternion().setFromUnitVectors(rings[rings.length - 1].t, t);
        n = n.clone().applyQuaternion(q);
        n.sub(t.clone().multiplyScalar(n.dot(t))).normalize();
      }
      let k = 0;
      while (k < knots.length - 2 && knotS[first + k + 1] <= s) k++;
      const local = smooth((s - knotS[first + k]) / Math.max(1e-6, knotS[first + k + 1] - knotS[first + k]));
      const a = knots[k],
        b = knots[k + 1];
      const id = a.region;
      const s0 = spans[id][0],
        // Antes de uma emenda o trecho termina no último anel do tubo: ali a divisão já está completa.
        s1 = Math.min(spans[id][1], (starts[tube] + counts[tube] - 1) * pace);
      rings.push({
        s,
        c,
        eye: c.clone(),
        t,
        n: n.clone(),
        b: new T.Vector3().crossVectors(t, n).normalize(),
        region: regionIndex(id),
        u: Math.min(1, (s - s0) / Math.max(1e-6, s1 - s0)),
        r: a.r + (b.r - a.r) * local,
        aspect: (a.aspect ?? 1) + ((b.aspect ?? 1) - (a.aspect ?? 1)) * local,
      });
    }
  });
  // Nas emendas a câmera passa do meio do tubo para a luz por onde o caminho segue, sem degrau.
  for (let k = 1; k < paths.length; k++) {
    const seam = starts[k];
    const before = rings[seam - 1],
      after = rings[seam];
    const jump = after.c.clone().sub(before.c);
    const splitOf = (ring: Ring) => route.regions[ring.region].features?.find((f): f is Extract<Feature, { kind: "split" }> => f.kind === "split");
    if (splitOf(before) && !splitOf(before)!.merge)
      for (let i = seam - 1; i >= 0 && rings[i].region === before.region; i--) rings[i].eye.addScaledVector(jump, parting(rings[i].u));
    if (splitOf(after)?.merge)
      for (let i = seam; i < rings.length && rings[i].region === after.region; i++) rings[i].eye.addScaledVector(jump, -parting(1 - rings[i].u));
    for (let pass = 0; pass < 4; pass++) {
      const eyes = rings.map((r) => r.eye);
      for (let i = Math.max(2, seam - 9); i < Math.min(rings.length - 2, seam + 9); i++)
        rings[i].eye = eyes[i - 1].clone().add(eyes[i]).add(eyes[i + 1]).multiplyScalar(1 / 3);
    }
  }
  const [stopRegion, stopU] = route.stop;
  return { route, length, rings, knotS, spans, sAt, stop: sAt(stopRegion, stopU), step: pace };
}

/** Trecho percorrido: de onde a câmera sai e até onde vai. Na volta ela para antes do começo, para ainda ver o tubo. */
export function travelOf(P: Pick<PreparedRoute, "spans" | "sAt" | "stop">, start?: string | number | null, reverse = false) {
  const floor = reverse ? Math.min(1.2, P.stop * 0.15) : 0.05;
  const to = reverse ? floor : P.stop;
  const clamp = (value: number) => Math.min(P.stop, Math.max(floor, value));
  if (typeof start === "number") return { from: clamp(start), to, floor };
  // "regiao" (logo depois do começo dela) ou "regiao:0.6" (nessa fração dela).
  const [id, fraction] = (start ?? "").split(":");
  const from = id && P.spans[id] ? clamp(fraction ? P.sAt(id, Number(fraction)) : P.spans[id][0] + 0.15) : reverse ? P.stop : floor;
  return { from, to, floor };
}

/** Ponto do trajeto como "regiao:fração", para achar o mesmo lugar em outro trajeto que tenha a região. */
export function placeAt(P: Pick<PreparedRoute, "spans">, s: number) {
  for (const [id, [a, b]] of Object.entries(P.spans)) if (s >= a && s < b) return `${id}:${((s - a) / Math.max(1e-6, b - a)).toFixed(3)}`;
  return undefined;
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

type Opening = Extract<Feature, { kind: "opening" }>;
/** Distância até o centro de uma abertura, em que 1 é a borda. */
const openingAt = (f: Opening, ring: Ring, theta: number) => Math.hypot(wrap(theta - angleOf(ring, vectorOf(f.toward))) / f.spread, (ring.u - f.at) / f.width);
/** Quanto o ponto está dentro de uma abertura da parede: positivo no vão, negativo na parede. */
export function insideOpening(P: PreparedRoute, i: number, theta: number) {
  const ring = P.rings[i];
  let inside = -1;
  for (const f of P.route.regions[ring.region].features ?? []) if (f.kind === "opening") inside = Math.max(inside, 1 - openingAt(f, ring, theta));
  return inside;
}
/** Ponto da borda de uma abertura, no ângulo `psi` em volta dela. */
export function openingRim(P: PreparedRoute, region: string, f: Opening, psi: number, state: FlowState, out = new T.Vector3()) {
  const x = Math.min(P.rings.length - 1.001, Math.max(0, P.sAt(region, f.at + f.width * Math.sin(psi)) / P.step));
  const i = Math.floor(x);
  const at = (k: number) => {
    const theta = angleOf(P.rings[k], vectorOf(f.toward)) + f.spread * Math.cos(psi);
    return pointOn(P.rings[k], theta, wallRadius(P, k, theta, state));
  };
  return out.copy(at(i)).lerp(at(i + 1), x - i);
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
      // Os anéis nascem aos poucos: o começo do trecho encaixa no tubo anterior sem degrau.
      const born = smooth((ring.s - s0) / 0.5);
      rho += (Math.min(rho, chord) - rho) * born;
      rho -= f.height * r * ridge * (1 - membranous) * born;
      rho -= 0.025 * r * Math.max(0, Math.cos(16 * post)) ** 2 * membranous * born;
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
      const t = f.merge ? 1 - u : u;
      const d = theta - angleOf(ring, directions[f.axis]);
      const cos = Math.cos(d),
        sin = Math.sin(d);
      const other = f.other ?? f.child;
      const child = other + (f.child - other) * smooth((cos + 0.125) / 0.25);
      // Duas elipses lado a lado, cada uma com o centro afastado do meio; a parede é a mais distante na direção.
      const half = r + (child - r) * t,
        tall = half * ring.aspect;
      const h = (child + (f.gap ?? 0)) * parting(t);
      const A = cos ** 2 / half ** 2 + sin ** 2 / tall ** 2,
        B = (h * Math.abs(cos)) / half ** 2,
        C = h ** 2 / half ** 2 - 1;
      rho = (B + Math.sqrt(Math.max(0, B * B - A * C))) / A;
    } else if (f.kind === "velum") {
      const phi = Math.abs(wrap(theta - angleOf(ring, directions.superior)));
      rho *= 1 - f.depth * bump(u, f.at, f.width) * smooth((2.5 - phi) / 1.1) * (0.66 + 0.34 * Math.exp(-((phi / 0.4) ** 2)));
    } else if (f.kind === "opening") {
      rho += f.depth * (1 - smooth((openingAt(f, ring, theta) - 0.75) / 0.7));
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
    } else if (f.kind === "velum") {
      out.lerp(new T.Color("#dc8580"), 0.7 * bump(ring.u, f.at, f.width));
    } else if (f.kind === "opening") {
      // Os arcos em volta da passagem são mais vermelhos.
      out.lerp(new T.Color("#c96d68"), 0.7 * (1 - smooth((openingAt(f, ring, theta) - 1) / 0.45)));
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
