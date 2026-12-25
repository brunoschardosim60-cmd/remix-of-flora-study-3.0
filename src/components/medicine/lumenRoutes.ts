import * as T from "three";
import type { OrganKey } from "./zoomPath";
import { airwayRoutes, type AirwayId } from "./lumenAirway";
import { blood } from "./lumenBlood";
import { digestion } from "./lumenDigestion";
import { bodyRoutes } from "./lumenRoutesBody";
import { urinaryRoutes } from "./lumenUrinary";
import { waterRoutes } from "./lumenWater";

/**
 * Trajetos do "Por dentro": endoscopia virtual por dentro do corpo. Cada viagem é um tubo só, do começo ao fim.
 * A geometria é procedural, feita com medidas de referência e não com exame de paciente.
 * Unidades em centímetros. Eixos: x = esquerda do paciente, y = superior, z = anterior.
 */
export type Dir = "posterior" | "anterior" | "inferior" | "superior" | "right" | "left";
export type RouteId = AirwayId | "digestao" | "agua" | "agua-feminina" | "urina" | "urina-feminina" | "sangue" | "vias-biliares" | "ventriculos";
/**
 * Estado da função. `voiding` relaxa os esfíncteres (micção ou refeição), `beat` é a fase do ciclo
 * cardíaco (0 a 1) e `time` move as ondas. `at` é onde a câmera está: o esfíncter relaxa quando ela chega.
 */
export type FlowState = { breath: number; voiding: number; beat?: number; time?: number; at?: number };
export type Vec = [number, number, number];
export type Combo = Partial<Record<Dir, number>>;

export type Feature =
  | { kind: "rings"; count: number; height: number }
  /** `until`: onde as pregas em pé acabam (as colunas anais param na linha pectínea). */
  | { kind: "folds"; count: number; depth: number; until?: number }
  /** Mudança de mucosa numa linha em dentes: antes dela a cor é `from`, depois é `to` (sem elas, a cor do trecho). */
  | { kind: "border"; at: number; teeth: number; jag: number; from?: string; to?: string }
  | { kind: "conchae" }
  | { kind: "vestibular"; at: number; width: number }
  | { kind: "ventricle"; at: number; width: number }
  | { kind: "glottis"; at: number; width: number }
  /** `flat`: fechado, ele é uma fenda de lado a lado, achatada de frente para trás, e não um anel. Meia largura e meia abertura em cm. */
  | { kind: "sphincter"; at: number; width: number; closed: number; flat?: { long: number; wide: number } }
  | { kind: "mound"; at: number; width: number; toward: Combo; height: number; spread: number; color?: string; frill?: number; /** Placa lisa: ali as vilosidades somem. */ bald?: boolean }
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
  /** Segmentação: anéis que apertam no lugar, alternados, e misturam sem empurrar. `rate` em radianos por segundo. */
  | { kind: "segments"; rate: number; spacing: number; depth: number; width: number }
  /**
   * Haustros do colo: bolsas entre pregas em meia-lua, interrompidas pelas três tênias. `taeniae` puxa a luz para a forma triangular.
   * `level`: as três pregas ficam na mesma altura e formam um triângulo; sem ele, elas se alternam.
   */
  | { kind: "haustra"; count: number; depth: number; taeniae?: number; level?: boolean }
  | { kind: "plicae"; count: number; height: number }
  /** Bolsas na parede. `breath`: quanto o trecho se enche na inspiração. */
  | { kind: "alveoli"; around: number; spacing: number; depth: number; breath?: number }
  /** Troca de gases pela parede: oxigênio num sentido, gás carbônico no outro. */
  | { kind: "gas" }
  /** Papila renal: domo que entra no cálice. */
  | { kind: "papilla"; at: number; radius: number; height: number }
  /** Glomérulo: novelo de capilares, visto de dentro da cápsula. */
  | { kind: "tuft"; center: Vec; radius: number }
  /** Vilosidades: dedos de 0,5 a 1 mm sobre a parede, desenhados perto da câmera. */
  | { kind: "villi"; length: [number, number]; spacing: number; density?: number }
  /**
   * A luz se divide em duas ao longo do trecho. `child` é o raio do lado de `axis` e `other` o do lado oposto;
   * `gap` é meia espessura da parede entre elas. Com `merge` é o contrário: duas luzes que se juntam numa só.
   */
  | { kind: "split"; axis: Dir; child: number; other?: number; gap?: number; merge?: boolean }
  /** Dentes, gengivas, língua, palato mole com úvula e, com `lips`, os lábios. */
  | { kind: "mouth"; at: Vec; lips?: boolean; swallow?: boolean }
  /** Palato duro: teto mais claro, com cristas atrás dos dentes e uma linha no meio. */
  | { kind: "palate" }
  /** Abertura na parede para um tubo vizinho (`annex`). `width` é meia altura no trecho e `spread` meia largura em radianos. */
  | { kind: "opening"; at: number; width: number; toward: Combo; spread: number; depth: number; annex: string }
  /**
   * Abertura de um tubo por onde a câmera não passa: buraco recortado na parede e um tubo de verdade atrás dela,
   * com `length` cm, que vira para `bend` e some no escuro. `lean` inclina o tubo para a frente do trecho (negativo: para trás).
   * `path` dá o caminho exato; `blind`: fundo cego, que se vê; `folds`: pregas em anel; `lip`: borda saliente.
   */
  | { kind: "bore"; at: number; toward: Combo; radius: number; length: number; lean?: number; bend?: Combo; path?: Vec[]; blind?: boolean; folds?: number; lip?: number; color?: string; name?: string }
  | { kind: "sphere" }
  /** Saída em fenda, com as pontas em `toward` e meia altura `long` por meia largura `wide`, em cm. */
  | { kind: "slit"; at: number; width: number; toward: Dir; long: number; wide: number }
  /** Orifício franzido: a parede converge a partir de `from`, em `count` pregas, até a abertura (`open`, em fração da luz). */
  | { kind: "pucker"; from: number; open: number; count: number; depth: number }
  /** Parede de túbulo microscópico: um mosaico de células, `around` em cada volta. Achatadas até `flat` (fração do trecho) e cúbicas depois. */
  | { kind: "cells"; around: number; flat?: number }
  | { kind: "rugae"; depth: number }
  | { kind: "hairs"; count: number }
  /**
   * Epiglote: lâmina que sobe da parede anterior.
   * `swallow`: quanto ela gira na deglutição, em radianos, até se dobrar sobre a glote.
   */
  | { kind: "leaf"; at: number; length: number; width: number; toward?: Combo; swallow?: number; /** Quanto ela já se inclina para trás em repouso. */ lean?: number; color?: string }
  /** Entrada da laringe: um colar na parede da frente, com um recesso piriforme de cada lado. `rise`: quanto ela sobe ao engolir. */
  | { kind: "larynx"; at: number; rise: number }
  /** Colículo seminal, na parede de trás, com as três aberturas e os ductos da próstata nos sulcos dos lados. */
  | { kind: "colliculus"; at: number };

export type Mode = "air" | "urine" | "blood" | "bile" | "csf" | "chyme";
/** Cavidade larga (bexiga, ceco, cápsula): um elipsoide com portas onde os tubos chegam e saem. */
export type Room = {
  center: Vec;
  radii: Vec;
  /** Altura das pregas da parede. */
  folds: number;
  /** Relevos: `depth` cava um orifício; com `color` e sem profundidade, é só uma área de outra cor. */
  marks?: { toward: Combo; size: number; depth: number; color?: string }[];
};
/** Conteúdo que vai à frente da câmera. `size` é a fração da luz, `gap` a distância entre pedaços em cm e `stray` o quanto se espalham. */
export type Cargo = { count: number; size: number; gap: number; stray: number; color: string; sink?: number; clear?: boolean; /** O quanto cada pedaço ainda tem a cor do alimento de origem (1) ou a cor de todos (0). */ mixed?: number; /** 1: os pedaços formam um bolo só. */ cluster?: number; /** Quanto líquido corre junto. */ wet?: number; /** Restos que ficam grudados na parede. */ trace?: number; /** Encosta na parede de trás, longe da laringe. */ rear?: number; /** Quanto o bolo se divide em dois, um de cada lado da laringe. */ part?: number; /** Distância da câmera, em cm, quando não é a de costume. */ front?: number };
export type Region = {
  id: string;
  name: string;
  color: string;
  up: Dir;
  features?: Feature[];
  /** O trecho tem um par do outro lado do corpo, desenhado em espelho (as duas cavidades nasais). */
  mirror?: boolean;
  /** Sem parede: a câmera ainda está do lado de fora. */
  bare?: boolean;
  room?: Room;
  /** Ramos que ficam para trás na divisão em que o trecho termina. */
  stubs?: Branch[];
  /** O que corre neste trecho, quando não é o do trajeto. */
  mode?: Mode;
  /** Cor do que corre; com `tintTo`, ela muda ao longo do trecho. */
  tint?: string;
  tintTo?: string;
  cargo?: Cargo;
  /** Velocidade da viagem, em cm/s. */
  speed?: number;
  /** Aviso de escala quando o trecho não está em tamanho real. */
  scale?: string;
};
/** `cut`: aqui começa um tubo novo, encostado no fim do anterior (depois de uma divisão ou antes de uma junção). */
export type Knot = { p: Vec; r: number; region: string; aspect?: number; cut?: boolean };
/** Tubo vizinho que se vê do caminho, mas por onde a câmera não passa. `open`: dá para fora do corpo no fim. */
export type Annex = { id: string; regions: Region[]; knots: Knot[]; open?: boolean; lamp?: number };
export type Station = {
  at: [string, number];
  /** Quanto antes de chegar o cartão já troca para esta parada. */
  lead?: number;
  title: string;
  text: string;
  observe: string;
  sourceId: string;
  /** Título e texto para quem percorre o trajeto ao contrário, quando o original fala do sentido. */
  back?: { title?: string; text?: string; sourceId?: string };
};
/** `sign`: placa maior, lida de longe, com esta frase embaixo do nome. */
export type Landmark = { name: string; at: [string, number]; toward: Combo; depth?: number; sign?: string; /** O nome só aparece a esta distância: antes disso, outra coisa cobre o lugar. */ near?: number; /** Lugar exato, quando não está na parede do tubo. */ p?: Vec };
export type Branch = { name: string; toward: Dir; angle: number; length: number; /** No fim do ramo se vê a luz do dia (as narinas). */ light?: boolean };
/** Escolha de caminho sem sair do lugar, oferecida entre `from` e `until`. `forward`: só na ida. */
export type Switch = { label: string; from?: [string, number]; until: [string, number]; forward?: boolean; options: { label: string; route: RouteId; on?: boolean }[] };
export type LumenRoute = {
  id: RouteId;
  /** Trajeto que representa este na lista, quando ele é só uma variação. */
  listed?: RouteId;
  title: string;
  short: string;
  /** Órgão do zoom ligado ao trajeto, quando há um. */
  organ?: OrganKey;
  mode: Mode;
  /** `meal`: a bile só segue com a refeição ligada. */
  pump?: "meal";
  regions: Region[];
  knots: Knot[];
  stations: Station[];
  landmarks: Landmark[];
  stop: [string, number];
  annexes?: Annex[];
  /** O começo do trajeto dá para fora do corpo: ali se vê a luz do dia. */
  outside?: boolean;
  /** O fim do trajeto dá para fora do corpo. */
  opensOut?: boolean;
  /** Quantas vezes o trajeto inteiro foi ampliado (`enlarge`). */
  magnify?: number;
  /** Chegando ao fim, a câmera se vira e volta pelo mesmo caminho. */
  roundTrip?: boolean;
  /** Pontos em que a câmera vira a cabeça enquanto passa. `turn` em radianos, `width` em centímetros; `back` é a fração na volta. */
  glances?: { at: [string, number]; back?: number; toward: Combo; turn: number; width: number; /** Só enquanto o palato ainda não subiu: a câmera sobe até `peek` e olha para `see`. */ before?: "swallow"; peek?: Vec; see?: Combo }[];
  /** Pontos em que a viagem espera, para se ver algo acontecer: a mastigação, o palato e a epiglote fechando. */
  holds?: { at: [string, number]; seconds: number; why?: "chew" | "nose" | "leaf" }[];
  switches?: Switch[];
};

const mucosa = "#d98a86";

export const lumenRoutes: Record<RouteId, LumenRoute> = {
  ...airwayRoutes,
  digestao: digestion,
  ...waterRoutes,
  ...urinaryRoutes,
  sangue: blood,
  ...bodyRoutes,
};
export const routeIds = Object.keys(lumenRoutes) as RouteId[];
/** Os que aparecem na lista: as variações (boca, outro pulmão, uretra feminina) são escolhidas no caminho. */
export const listedIds = routeIds.filter((r) => (lumenRoutes[r].listed ?? r) === r);

/** O que faz o trecho se mover: respiração, batimento ou as ondas da parede. */
export type Pump = "breath" | "beat" | "meal" | "steady";
export function pumpAt(route: LumenRoute, region?: Region): Pump {
  const mode = region?.mode ?? route.mode;
  return route.pump ?? (mode === "air" ? "breath" : mode === "blood" ? "beat" : "steady");
}

/** Endereços antigos, de quando cada pedaço era um trajeto separado: agora são trechos de uma viagem. */
const former: Record<string, [RouteId, string?]> = {
  "bronquio-direito": ["via-aerea", "principal"],
  "bronquio-esquerdo": ["via-aerea-esquerda", "principal"],
  alveolos: ["via-aerea", "ducto"],
  "boca-faringe": ["digestao"],
  "esofago-estomago": ["digestao", "esofago"],
  "intestino-delgado": ["digestao", "duodeno"],
  "intestino-grosso": ["digestao", "ceco"],
  rim: ["urina", "calice-menor"],
  ureter: ["urina", "abdominal"],
  "uretra-masculina": ["urina", "colo-vesical"],
  "uretra-feminina": ["urina-feminina", "colo-vesical"],
  "coracao-direito": ["sangue"],
  "coracao-esquerdo": ["sangue", "veia-pulmonar"],
  // Viagens antigas (`?viagem=`).
  alimento: ["digestao"],
  ar: ["via-aerea"],
};
/** Acha a viagem e o trecho de um endereço, novo ou antigo. */
export function resolveRoute(id: string | null | undefined, trecho?: string | null): { route: RouteId; trecho?: string } | undefined {
  if (!id) return;
  const [route, start] = id in lumenRoutes ? [id as RouteId, undefined] : (former[id] ?? []);
  if (!route) return;
  const has = trecho && lumenRoutes[route].regions.some((r) => r.id === trecho.split(":")[0]);
  return { route, trecho: has ? trecho : start };
}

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
      route: "sangue",
      trecho: /atri|átrio|cava/.test(n) ? "atrio-direito" : /tricusp|tricúsp/.test(n) ? "tricuspide" : /ventric/.test(n) ? "ventriculo-direito" : /valv/.test(n) ? "valva-pulmonar" : "tronco-pulmonar",
    };
  if (/pulmonary vein|veia pulmonar|left atrium|átrio esquerdo|mitral|left ventricle|ventrículo esquerdo|aortic valve|valva aórtica|ascending aorta|aorta ascendente|arch of aorta|aortic arch|arco da aorta/.test(n))
    return {
      route: "sangue",
      trecho: /atri|átrio/.test(n) ? "atrio-esquerdo" : /mitral/.test(n) ? "mitral" : /ventric/.test(n) ? "ventriculo-esquerdo" : /valv/.test(n) ? "valva-aortica" : /arch|arco/.test(n) ? "arco" : /aort/.test(n) ? "aorta-ascendente" : "veia-pulmonar",
    };
  if (/^heart\b|^coração\b/.test(n)) return { route: "sangue" };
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
    return { route: "urina", trecho: /pelvi|pelve/.test(n) ? "pelve" : /major calyx|cálice maior/.test(n) ? "calice-maior" : /calyx|calyces|cálice|papil/.test(n) ? "calice-menor" : undefined };
  if (/\bureter/.test(n)) return { route: "urina", trecho: "abdominal" };
  if (/duodenum|duodeno|jejunum|jejuno|ileum|íleo|\bileo\b|small intestine|intestino delgado|ileocecal/.test(n))
    return {
      route: "digestao",
      trecho: /duoden/.test(n) ? "duodeno" : /jejun/.test(n) ? "jejuno" : /ileocecal/.test(n) ? "valva-ileocecal" : /ileum|íleo|ileo/.test(n) ? "ileo" : "duodeno",
    };
  if (/bronchiole|bronquíolo|bronquiolo|alveol/.test(n)) return { route: "via-aerea", trecho: /alveol/.test(n) ? "ducto" : "bronquiolo" };
  if (/muscle|músculo|artery|artéria|arteria|vein|veia|nerve|nervo|bone|osso|ligament|ligamento|lymph|linf|plexus|plexo|ganglion|gânglio|impression|impressão|mesocolon|mesocólon|mesenter|mesentér|omentum|omento|peritone/.test(n)) return;
  if (/\btongue\b|^língua|^lingua\b|dorsum of tongue|\bpalate\b|palato|\buvula|úvula|palatine tonsil|tonsila palatina|oral cavity|cavidade oral|cavidade da boca|oropharyn|orofaring/.test(n))
    return {
      route: "digestao",
      trecho: /oropharyn|orofaring/.test(n) ? "orofaringe" : /soft palate|palato mole|uvula|úvula|tonsil/.test(n) ? "istmo" : "cavidade-oral",
    };
  if (/esophag|esôfag|esofag|oesophag/.test(n))
    return { route: "digestao", trecho: /hiatus|hiato|lower|inferior|abdominal/.test(n) ? "esfincter-inferior" : "esofago" };
  if (/stomach|estômago|estomago|gastric|gástric|\bcardia\b|cárdia|fundus of stomach|fundo gástrico|pylor|pilor/.test(n))
    return {
      route: "digestao",
      trecho: /pyloric canal|canal pilórico|pyloric sphincter|esfíncter pilórico|^pylorus|^piloro/.test(n) ? "canal-pilorico" : /antrum|antro/.test(n) ? "antro" : /\bcardia\b|cárdia|fundus|fundo/.test(n) ? "cardia" : "corpo",
    };
  if (/cecum|caecum|ceco|apêndice vermiforme|vermiform|colon|cólon|colo (ascendente|transverso|descendente|sigmoide)|colic flexure|flexura cólica|rectum|anal canal|canal anal|large intestine|intestino grosso/.test(n))
    return {
      route: "digestao",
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
                        : "ascendente",
    };
  if (/bronch|brônq|bronq/.test(n)) {
    if (/right|direit/.test(n)) return { route: "via-aerea", trecho: "principal" };
    if (/left|esquerd/.test(n)) return { route: "via-aerea-esquerda", trecho: "principal" };
    return { route: "via-aerea", trecho: "carina" };
  }
  if (/trache|traque/.test(n)) return { route: "via-aerea", trecho: "traqueia" };
  if (/laryn|laring|epiglot|vocal|glot/.test(n)) return { route: "via-aerea", trecho: n.includes("epiglot") ? "laringofaringe" : "laringe" };
  if (/pharyn|faring/.test(n)) return { route: "via-aerea", trecho: /naso/.test(n) ? "nasofaringe" : "orofaringe" };
  if (/choana|\bcoana/.test(n)) return { route: "via-aerea", trecho: "coanas" };
  if (/nasal cavity|cavidade nasal|nasal concha|concha nasal|nasal meatus|meato nasal|vestibule of nose|vestíbulo nasal|nostril|narina/.test(n))
    return { route: "via-aerea", trecho: /vestib|nostril|narina/.test(n) ? "vestibulo" : "cavidade-nasal" };
  if (/urethr|uretra/.test(n)) return { route: /female|femin/.test(n) ? "urina-feminina" : "urina", trecho: "colo-vesical" };
  if (/urinary bladder|bexiga|trigone|trígono|vesical/.test(n)) return { route: "urina", trecho: "bexiga" };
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
const vectors = new WeakMap<Combo, T.Vector3>();
/** Direção de uma combinação de eixos. O resultado é guardado: não altere o vetor devolvido. */
export function vectorOf(combo: Combo) {
  let v = vectors.get(combo);
  if (!v) {
    v = new T.Vector3();
    for (const [d, w] of Object.entries(combo) as [Dir, number][]) v.addScaledVector(directions[d], w);
    vectors.set(combo, v.normalize());
  }
  return v;
}
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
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
  // A borda desce em curva: com degrau, a parede saía rasgada em pétalas de papel.
  return d >= 1 ? 0 : smooth((1 - d) * 1.35) * (0.65 + 0.35 * hash(col, row));
}
/** Centro (fora da grade) e fundura de cada alvéolo, guardados: a parede pergunta por eles milhares de vezes. */
const cells = new Map<number, [number, number, number]>();
function cellOf(a: number, k: number) {
  const key = a * 64 + k;
  let cell = cells.get(key);
  if (!cell) cells.set(key, (cell = [0.5 + 0.24 * (hash(a, k) - 0.5), 0.5 + 0.24 * (hash(k, a) - 0.5), hash(a + 3, k)]));
  return cell;
}
const cellFar = new Float64Array(9);
/**
 * Alvéolos encostados uns nos outros, como favos: fileiras alternadas, cada um um pouco fora do lugar, com septos
 * finos e redondos entre eles. Devolve 0 no alto do septo e até 1 no fundo.
 */
function alveolusCell(s: number, theta: number, around: number, spacing: number) {
  const x = s / spacing,
    y = (theta / (2 * Math.PI)) * around,
    row = Math.floor(x);
  let near = Infinity,
    own = 0,
    n = 0;
  for (let a = row - 1; a <= row + 1; a++) {
    const shift = a & 1 ? 0.5 : 0,
      col = Math.floor(y - shift);
    for (let b = col - 1; b <= col + 1; b++) {
      const cell = cellOf(a, ((b % around) + around) % around),
        dx = x - a - cell[0],
        dy = y - shift - b - cell[1],
        d = Math.sqrt(dx * dx + dy * dy);
      if (d < near) {
        near = d;
        own = cell[2];
      }
      cellFar[n++] = d;
    }
  }
  // Distância até o vizinho, com a passagem de um para outro alisada.
  let sum = -1;
  for (let k = 0; k < 9; k++) if (cellFar[k] - near < 1.6) sum += Math.exp(-9 * (cellFar[k] - near));
  const gap = Math.max(0, -Math.log(Math.max(1e-6, sum)) / 9),
    edge = Math.sqrt(gap * gap + 0.02) - 0.14;
  return (0.7 + 0.3 * own) * smooth(edge * 1.3);
}
/** Poros miúdos ficam soltos na parede; alvéolos ocupam a parede toda. */
const cupAt = (s: number, theta: number, around: number, spacing: number) => (spacing < 0.4 ? alveolusCup : alveolusCell)(s, theta, around, spacing);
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
  /** Curva do caminho em volta do anel (1/cm), em `TURNS` direções; ausente onde ele é quase reto. */
  bend?: Float32Array;
};
export type PreparedRoute = ReturnType<typeof prepareRoute>;

const TURNS = 48;
/** Do raio da curva, até onde a parede de dentro pode chegar: além de 1 ela se viraria do avesso. */
const INNER = 0.9;
/**
 * Guarda em cada anel quanto o caminho dobra para cada lado. Os anéis vizinhos contam um pouco menos,
 * para a parede chegar à curva aos poucos.
 */
function markBends(rings: Ring[], firsts: number[], step: number, wide: (ring: Ring) => number) {
  const last = rings.length - 1,
    starts = new Set(firsts);
  const curl = rings.map((_, i) => {
    const a = starts.has(i) ? i : Math.max(0, i - 1),
      b = i === last || starts.has(i + 1) ? i : i + 1;
    return b > a ? rings[b].t.clone().sub(rings[a].t).multiplyScalar(1 / ((b - a) * step)) : new T.Vector3();
  });
  rings.forEach((ring, i) => {
    const reach = Math.min(28, Math.max(3, Math.round((0.9 * wide(ring)) / step)));
    // A curva do tubo seguinte não conta: numa divisão, ela só começa depois da emenda.
    let from = i,
      to = i;
    while (from > Math.max(0, i - reach) && !starts.has(from)) from--;
    while (to < Math.min(last, i + reach) && !starts.has(to + 1)) to++;
    for (let j = from; j <= to; j++) {
      const w = Math.cos(((j - i) / (reach + 1)) * (Math.PI / 2)) ** 2,
        x = curl[j].dot(ring.n) * w,
        y = curl[j].dot(ring.b) * w;
      if (Math.hypot(x, y) * ring.r < 0.05) continue;
      const out = (ring.bend ??= new Float32Array(TURNS));
      for (let k = 0; k < TURNS; k++) out[k] = Math.max(out[k], x * Math.cos((k / TURNS) * Math.PI * 2) + y * Math.sin((k / TURNS) * Math.PI * 2));
    }
  });
}
/** Segura a parede do lado de dentro da curva. Longe do limite o raio não muda nada; o limite chega sem quina. */
function heldIn(ring: Ring, theta: number, rho: number) {
  if (!ring.bend) return rho;
  const x = ((((theta / (Math.PI * 2)) % 1) + 1) % 1) * TURNS,
    k = Math.floor(x) % TURNS,
    bend = (ring.bend[k] + (ring.bend[(k + 1) % TURNS] - ring.bend[k]) * (x - Math.floor(x))) / INNER,
    full = rho * bend;
  return full <= 0.7 ? rho : (0.7 + 0.3 * (1 - Math.exp((0.7 - full) / 0.3))) / bend;
}

/** Quanto as duas luzes de uma divisão já se afastaram (0 a 1). */
const parting = (u: number) => smooth(u) ** 1.1;

/**
 * Amostra o trajeto em anéis igualmente espaçados com referenciais sem torção.
 * Um nó com `cut` começa outro tubo no fim do anterior; a distância continua contando sem salto.
 */
export function prepareRoute(route: Pick<LumenRoute, "regions" | "knots" | "stop"> & { opensOut?: boolean }, step = 0.08) {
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
  // Numa câmara a parede fica longe do caminho: ela precisa de mais espaço para contornar a curva sem formar aresta.
  markBends(rings, starts, pace, (ring) => route.regions[ring.region].features?.reduce((most, f) => (f.kind === "chamber" ? Math.max(most, f.radius) : most), Math.min(ring.r, 14 * pace)) ?? Math.min(ring.r, 14 * pace));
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
  // Na saída do corpo a câmera para antes da abertura: quem sai é o conteúdo.
  const stop = Math.min(sAt(stopRegion, stopU), route.opensOut ? length - 2.6 * rings[rings.length - 1].r : length);
  return { route, length, rings, knotS, spans, sAt, stop, step: pace };
}

/** Onde a câmera começa: "regiao" (logo depois do começo dela), "regiao:0.6" (nessa fração) ou centímetros. */
export function startAt(P: Pick<PreparedRoute, "spans" | "sAt" | "stop">, start?: string | number | null) {
  const clamp = (value: number, most = P.stop) => Math.min(most, Math.max(0.05, value));
  if (typeof start === "number") return clamp(start);
  // Um endereço que cai no fim para um pouco antes: no fim exato, tocar recomeça a viagem.
  const [id, fraction] = (start ?? "").split(":");
  return id && P.spans[id] ? clamp(fraction ? P.sAt(id, Number(fraction)) : P.spans[id][0] + 0.15, Math.max(P.stop - 0.4, Math.min(P.stop - 0.08, P.spans[id][0] + 0.02))) : 0.05;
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
/**
 * Raio da fenda glótica na direção phi (0 = anterior): fina na frente, onde as pregas vocais se juntam, mais larga
 * perto de trás e redonda no fim.
 */
export function glottisRadius(phi: number, r: number, open: number) {
  const dx = Math.abs(Math.sin(phi)),
    dy = Math.cos(phi),
    L = r * 0.92,
    half = 1.5 * r * open;
  let lo = 0,
    hi = r * 1.4;
  for (let k = 0; k < 16; k++) {
    const t = (lo + hi) / 2,
      p = (L - t * dy) / (2 * L);
    if (p > 0 && p < 1 && t * dx <= half * p ** 0.85 * (1 - p) ** 0.4) lo = t;
    else hi = t;
  }
  return lo;
}
/** Raio da fenda do esfíncter esofágico superior: de lado a lado, com as pontas viradas para a frente, porque a cartilagem cricóidea a empurra. */
function slitRadius(phi: number, long: number, wide: number) {
  const dx = Math.sin(phi),
    dy = Math.cos(phi);
  let lo = 0,
    hi = long * 1.2;
  for (let k = 0; k < 14; k++) {
    const t = (lo + hi) / 2,
      x = (t * dx) / long;
    if (Math.abs(x) < 1 && Math.abs(t * dy - 0.22 * long * x * x) <= wide * Math.sqrt(1 - x * x)) lo = t;
    else hi = t;
  }
  return lo;
}
type Pucker = Extract<Feature, { kind: "pucker" }>;
/** Quanto a parede já fechou, de 0 a 1. */
const puckerAt = (u: number, f: Pucker) => smooth((u - f.from) / (1 - f.from));
/** Pregas em volta do orifício, de larguras um pouco diferentes: 1 no alto da prega e -1 no fundo do sulco. */
const pleatAt = (theta: number, count: number) => 1 - 2 * Math.abs(Math.sin((count * theta + 0.8 * Math.sin(3 * theta) + 0.5 * Math.sin(2 * theta + 1)) / 2)) ** 1.6;
/** Perfil arredondado de uma prega: no alto ela tem espessura, em vez de uma lâmina. */
const lipped = (u: number, at: number, width: number) => Math.exp(-(Math.abs((u - at) / width) ** 3));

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

type Wave = Extract<Feature, { kind: "peristalsis" }>;
type Segments = Extract<Feature, { kind: "segments" }>;
/** Quanto a onda aperta a parede (0 a 1) na distância `s`. A placa de vídeo faz a mesma conta em `lumenScene`. */
export function squeezeAt(f: Wave | Segments, s: number, time: number) {
  if (f.kind === "segments") {
    // Anéis vizinhos apertam em tempos alternados: o conteúdo vai e volta.
    const k = Math.floor(s / f.spacing + 0.5);
    return f.depth * Math.exp(-(((s - k * f.spacing) / f.width) ** 2)) * Math.max(0, Math.sin(time * f.rate + k * Math.PI));
  }
  const ahead = (((s - time * f.speed) % f.spacing) + f.spacing) % f.spacing;
  const near = Math.min(ahead, f.spacing - ahead);
  return f.depth * Math.exp(-((near / f.width) ** 2));
}
/** A onda nasce e some nas pontas do trecho. */
export const waveEdge = (u: number) => smooth(u / 0.05) * smooth((1 - u) / 0.05);
/** Quanto o esfíncter no ponto `s` relaxou: aberto quando quem viaja está chegando, fechado de longe. */
export const relaxAt = (s: number, state: FlowState) => Math.max(state.voiding, state.at === undefined ? 0 : smooth((3.4 - (s - state.at)) / 2.2) * smooth((s - state.at + 2.2) / 1.2));

/** Raio da parede no anel i, na direção theta, para o estado funcional dado. */
export const wallRadius = (P: PreparedRoute, i: number, theta: number, state: FlowState) => ringWall(P, i, state)(theta);

type Shape = (theta: number, rho: number) => number;
/**
 * Contorno da parede no anel i: uma função do ângulo. O que só depende do anel é calculado uma vez.
 * `calm` deixa de fora as ondas, que a placa de vídeo aplica por conta própria.
 */
export function ringWall(P: PreparedRoute, i: number, state: FlowState, calm = false): (theta: number) => number {
  const ring = P.rings[i];
  const region = P.route.regions[ring.region];
  const { r, u, s, aspect } = ring;
  const [s0, s1] = P.spans[region.id];
  const toward = (d: Dir) => angleOf(ring, directions[d]);
  const sup = toward("superior");
  const shapes: Shape[] = [];
  // Nas salas a parede é outra peça; o tubo é só o caminho por onde a câmera e o conteúdo passam.
  if (region.room) return () => r;
  for (const f of region.features ?? []) {
    if (f.kind === "rings") {
      const phase = ((s - s0) / ((s1 - s0) / f.count)) % 1;
      const ridge = (0.5 + 0.5 * Math.cos(2 * Math.PI * phase)) ** 6;
      const back = toward("posterior");
      // Os anéis nascem e somem aos poucos: as pontas do trecho encaixam nos tubos vizinhos sem degrau.
      const born = smooth((s - s0) / 0.5) * smooth((s1 - s) / 0.35);
      shapes.push((theta, rho) => {
        const post = Math.abs(wrap(theta - back));
        const membranous = smooth((1.05 - post) / 0.35);
        const chord = Math.cos(post) > 0.2 ? (r * 0.8) / Math.cos(post) : Infinity;
        return rho + (Math.min(rho, chord) - rho) * born - f.height * r * ridge * (1 - membranous) * born - 0.025 * r * Math.max(0, Math.cos(16 * post)) ** 2 * membranous * born;
      });
    } else if (f.kind === "folds") {
      const back = toward("posterior");
      const ease = region.features!.some((x) => x.kind === "sphincter") ? relaxAt(P.sAt(region.id, 0.5), state) : state.voiding;
      // As pregas nascem e somem aos poucos, menos onde o trecho vizinho as continua.
      const goesOn = (k: number) => P.route.regions[k]?.features?.some((x) => x.kind === "folds" && x.count === f.count);
      const born = (goesOn(ring.region - 1) ? 1 : smooth((s - s0) / Math.min(0.9, (s1 - s0) * 0.3))) * (goesOn(ring.region + 1) ? 1 : smooth((s1 - s) / Math.min(0.9, (s1 - s0) * 0.3)));
      const depth = f.depth * r * (1 - (f.until === undefined ? 0.8 : 0.3) * ease) * born * (f.until === undefined ? 1 : 1 - smooth((u - f.until + 0.12) / 0.12));
      shapes.push((theta, rho) => rho - depth * Math.max(0, Math.cos(f.count * wrap(theta - back))) ** 4);
    } else if (f.kind === "conchae") {
      const conchae: [number, number, number, number][] = [
        [angleOf(ring, vectorOf(turbinates[0])), 0.34, 0.05, 0.96],
        [angleOf(ring, vectorOf(turbinates[1])), 0.28, 0.22, 0.9],
        [angleOf(ring, vectorOf(turbinates[2])), 0.17, 0.5, 0.93],
      ];
      for (const [at, height, from, to] of conchae) {
        const span = height * smooth((u - from) / 0.12) * smooth((to - u) / 0.1);
        if (span) shapes.push((theta, rho) => rho - span * Math.exp(-((wrap(theta - at) / 0.38) ** 2)));
      }
    } else if (f.kind === "vestibular") {
      const g = bump(u, f.at, f.width),
        front = toward("anterior");
      if (g > 1e-4)
        shapes.push((theta, rho) => {
          const phi = theta - front;
          return rho + (Math.min(rho, 1 / Math.sqrt(Math.cos(phi) ** 2 / r ** 2 + Math.sin(phi) ** 2 / (r * 0.52) ** 2)) - rho) * g;
        });
    } else if (f.kind === "ventricle") {
      const g = 0.22 * r * bump(u, f.at, f.width),
        front = toward("anterior");
      if (g > 1e-4) shapes.push((theta, rho) => rho + g * Math.abs(Math.sin(theta - front)) ** 4);
    } else if (f.kind === "glottis") {
      const g = lipped(u, f.at, f.width * 1.35),
        front = toward("anterior"),
        open = 0.32 + 0.5 * state.breath;
      if (g > 1e-4) shapes.push((theta, rho) => rho + (Math.min(rho, glottisRadius(theta - front, r, open)) - rho) * g);
    } else if (f.kind === "slit") {
      const g = smooth(1 - Math.abs(u - f.at) / f.width),
        front = angleOf(ring, directions[f.toward]);
      if (g > 1e-4)
        shapes.push((theta, rho) => {
          const x = Math.abs(Math.cos(theta - front)) / f.long,
            y = Math.abs(Math.sin(theta - front)) / f.wide;
          return rho + ((x ** 1.7 + y ** 1.7) ** (-1 / 1.7) - rho) * g;
        });
    } else if (f.kind === "pucker") {
      const g = puckerAt(u, f);
      if (g > 1e-4) shapes.push((theta, rho) => rho * mix(1, f.open, g) * (1 - f.depth * smooth(g * 1.6) * (0.5 + 0.5 * pleatAt(theta, f.count))));
    } else if (f.kind === "sphincter") {
      const shut = bump(u, f.at, f.width) * (1 - relaxAt(P.sAt(region.id, f.at), state)),
        k = 1 - f.closed * shut;
      if (!f.flat) shapes.push((_, rho) => rho * k);
      else if (shut > 1e-4) {
        const { long, wide } = f.flat,
          front = toward("anterior");
        shapes.push((theta, rho) => rho + (slitRadius(theta - front, long, wide) - rho) * Math.min(1, shut * 1.15));
      }
    } else if (f.kind === "mound") {
      const g = f.height * bump(u, f.at, f.width),
        at = angleOf(ring, vectorOf(f.toward));
      if (Math.abs(g) < 1e-4) continue;
      shapes.push((theta, rho) => {
        const d = wrap(theta - at);
        // Franjas (plexo corioide) dão textura de cacho ao relevo.
        const ruffle = f.frill ? 0.74 + 0.16 * Math.sin(f.frill * 1.3 * d + 2.6 * Math.sin(5.1 * s)) + 0.1 * Math.sin(8.3 * s + 2.1 * Math.sin(f.frill * d)) : 1;
        return rho - g * Math.exp(-((d / f.spread) ** 2)) * ruffle;
      });
    } else if (f.kind === "chamber") {
      const squeeze = f.squeeze ? contraction(state.beat ?? 0.6, f.squeeze) : 0;
      // Nasce e some em curva suave: um degrau na boca da câmara vira um anel preto ou branco.
      const arc = Math.sin(Math.PI * Math.min(1, Math.max(0, u))),
        swell = arc ** 0.6 * smooth(arc / 0.28);
      const R = f.radius * (1 - 0.2 * squeeze);
      shapes.push((_, rho) => rho + (Math.max(rho, R) - rho) * swell);
    } else if (f.kind === "valve") {
      // Os folhetos são peças à parte (`lumenValve`). Na parede fica só o anel e, nas semilunares, o seio atrás de cada bolsa.
      const g = bump(u, f.at, f.width),
        front = angleOf(ring, vectorOf(f.toward ?? ahead)),
        sinus = f.type === "semilunar" ? 0.24 * bump(u, f.at + 0.02, 0.26) : 0;
      if (Math.max(g, sinus) > 1e-4)
        shapes.push((theta, rho) => rho * (1 - 0.05 * g + sinus * (0.5 + 0.5 * Math.cos(f.cusps * (theta - front)))));
    } else if (f.kind === "ridges") {
      const at = f.toward ? angleOf(ring, vectorOf(f.toward)) : 0,
        sway = 2.2 * Math.sin(1.7 * s),
        edge = f.depth * smooth(u / 0.12) * smooth((1 - u) / 0.12);
      shapes.push((theta, rho) => {
        const reach = f.toward ? Math.exp(-((wrap(theta - at) / (f.spread ?? 1.2)) ** 2)) : 1;
        // Crista larga e redonda: uma ponta fina ficaria serrilhada entre um ponto e outro da malha.
        return rho - edge * (0.5 + 0.5 * Math.sin(f.count * theta + sway)) ** 2 * reach * Math.min(1, rho / 0.6);
      });
    } else if (f.kind === "peristalsis" || f.kind === "segments") {
      if (calm) continue;
      const k = 1 - squeezeAt(f, s, state.time ?? 0) * waveEdge(u);
      shapes.push((_, rho) => rho * k);
    } else if (f.kind === "plicae") {
      const base = (s - s0) / ((s1 - s0) / f.count),
        g = f.height * r * smooth(u / 0.1);
      shapes.push((theta, rho) => {
        const phase = (((base + 0.08 * Math.sin(2 * theta)) % 1) + 1) % 1;
        // Só voltas inteiras no ângulo: com 1,5 a prega não fechava e abria um rasgo na costura do tubo.
        return rho - g * (0.5 + 0.5 * Math.cos(2 * Math.PI * phase)) ** 3.5 * (0.55 + 0.45 * Math.sin(2 * theta + s));
      });
    } else if (f.kind === "haustra") {
      const front = toward("anterior"),
        base = (s - s0) / ((s1 - s0) / f.count);
      // Pregas em meia-lua nas bordas de cada haustro, mais fundas entre as tênias; a bolsa abaula no meio.
      const sector = [0, 1, 2].map((k) => {
        const phase = (((base + (f.level ? 0 : k / 3)) % 1) + 1) % 1;
        return { fold: f.depth * (0.5 + 0.5 * Math.cos(2 * Math.PI * phase)) ** 14, pouch: 0.1 * Math.sin(Math.PI * phase) ** 2 };
      });
      const edge = r * smooth(u / 0.06) * smooth((1 - u) / 0.06);
      shapes.push((theta, rho) => {
        let band = 0;
        for (let k = 0; k < 3; k++) band = Math.max(band, Math.exp(-((wrap(theta - front - (k * 2 * Math.PI) / 3) / 0.24) ** 2)));
        const { fold, pouch } = sector[Math.min(2, Math.floor((((theta - front) / (Math.PI * 2) + 2) % 1) * 3))];
        // A prega é mais alta no meio, entre duas tênias, e morre em ponta nelas: uma meia-lua.
        return rho + edge * ((pouch - fold) * (1 - band) - (f.taeniae ?? 0.07) * band);
      });
    } else if (f.kind === "alveoli") {
      const g = f.depth * smooth(u / 0.12) * (1 - smooth((u - 0.85) / 0.12)),
        full = calm || !f.breath ? 1 : 1 + f.breath * state.breath;
      shapes.push((theta, rho) => (rho + g * Math.min(1, rho / 0.5) * cupAt(s, theta, f.around, f.spacing)) * full);
    } else if (f.kind === "split") {
      const t = f.merge ? 1 - u : u,
        at = toward(f.axis),
        other = f.other ?? f.child;
      shapes.push((theta) => {
        const cos = Math.cos(theta - at),
          sin = Math.sin(theta - at);
        const child = other + (f.child - other) * smooth((cos + 0.125) / 0.25);
        // Duas elipses lado a lado, cada uma com o centro afastado do meio; a parede é a mais distante na direção.
        const half = r + (child - r) * t,
          tall = half * aspect;
        const h = (child + (f.gap ?? 0)) * parting(t);
        const A = cos ** 2 / half ** 2 + sin ** 2 / tall ** 2,
          B = (h * Math.abs(cos)) / half ** 2,
          C = h ** 2 / half ** 2 - 1;
        return (B + Math.sqrt(Math.max(0, B * B - A * C))) / A;
      });
    } else if (f.kind === "palate") {
      // Cristas palatinas atrás dos dentes da frente e a rafe no meio do teto.
      const rugae = 0.055 * smooth((u - 0.16) / 0.06) * smooth((0.46 - u) / 0.08) * Math.max(0, Math.sin((s - s0) * 11)) ** 2;
      const raphe = 0.035 * smooth(u / 0.2);
      shapes.push((theta, rho) => {
        const phi = Math.abs(wrap(theta - sup));
        return rho - rugae * smooth((0.8 - phi) / 0.3) * (1 - Math.exp(-((phi / 0.07) ** 2))) - raphe * Math.exp(-((phi / 0.045) ** 2));
      });
    } else if (f.kind === "opening") {
      shapes.push((theta, rho) => rho + f.depth * (1 - smooth((openingAt(f, ring, theta) - 0.75) / 0.7)));
    } else if (f.kind === "sphere") {
      const R = (s1 - s0 - 0.3) / 2,
        center = s1 - R,
        dome = Math.sqrt(Math.max(0, R * R - (s - center) ** 2)),
        neck = 1 - smooth((s - s0) / 0.6);
      shapes.push((_, rho) => (s > center ? dome : Math.max(rho * neck, dome)));
    }
  }
  return (theta) => {
    const phi = theta - sup;
    let rho = aspect === 1 ? r : 1 / Math.sqrt(Math.cos(phi) ** 2 / (r * aspect) ** 2 + Math.sin(phi) ** 2 / r ** 2);
    for (const shape of shapes) rho = shape(theta, rho);
    return heldIn(ring, theta, Math.max(0, rho));
  };
}
const turbinates: Combo[] = [
  { right: 1, inferior: 0.8 },
  { right: 1, superior: 0.15 },
  { right: 1, superior: 0.95 },
];
const ahead: Combo = { anterior: 1 };

const color2 = new T.Color();
/** Cor da mucosa no ponto, com sombras nas pregas e cartilagens mais claras. */
export function wallColor(P: PreparedRoute, i: number, theta: number, rho: number, out: T.Color) {
  const ring = P.rings[i];
  const region = P.route.regions[ring.region];
  out.set(region.color);
  if (region.tintTo && region.features?.some((f) => f.kind === "gas")) out.lerp(new T.Color("#e09a8c"), ring.u);
  if (region.id === "vestibulo") out.lerp(new T.Color(mucosa), smooth((ring.u - 0.4) / 0.6));
  const prev = P.route.regions[ring.region - 1];
  // O vestíbulo já termina na cor da mucosa: puxar de volta para a cor da pele riscava uma faixa amarelada.
  if (prev && prev.id !== "vestibulo" && ring.u < 0.12) out.lerp(new T.Color(prev.color), 1 - ring.u / 0.12);
  for (const f of region.features ?? []) {
    if (f.kind === "rings") {
      const [s0, s1] = P.spans[region.id];
      const phase = ((ring.s - s0) / ((s1 - s0) / f.count)) % 1;
      const post = Math.abs(wrap(theta - angleOf(ring, directions.posterior)));
      const ridge = (0.5 + 0.5 * Math.cos(2 * Math.PI * phase)) ** 4 * smooth((post - 0.9) / 0.4);
      out.lerp(new T.Color("#f1dcd2"), 0.55 * ridge);
    } else if (f.kind === "glottis") {
      out.lerp(new T.Color("#f0d6ca"), 0.8 * bump(ring.u, f.at, f.width * 0.62));
    } else if (f.kind === "pucker") {
      // A pele em volta do orifício é mais escura, e o fundo dos sulcos fica na sombra.
      const g = puckerAt(ring.u, f);
      out.lerp(color2.set("#9a5c50"), 0.6 * g).multiplyScalar(1 - 0.55 * g * (0.5 - 0.5 * pleatAt(theta, f.count)));
    } else if (f.kind === "slit") {
      // Os lábios da fenda são mais corados que o resto do canal.
      out.lerp(color2.set("#c9665c"), 0.6 * smooth(1 - Math.abs(ring.u - f.at) / f.width));
    } else if (f.kind === "mound" && f.color) {
      const d = wrap(theta - angleOf(ring, vectorOf(f.toward)));
      out.lerp(new T.Color(f.color), 0.85 * bump(ring.u, f.at, f.width) * Math.exp(-((d / f.spread) ** 2)));
    } else if (f.kind === "border") {
      const edge = f.at + f.jag * (0.6 * Math.sin(f.teeth * theta) + 0.4 * Math.sin((2 * f.teeth + 1) * theta + 1.3));
      color2.set(f.to ?? region.color);
      out.set(f.from ?? region.color).lerp(color2, smooth((ring.u - edge) / 0.06 + 0.5));
    } else if (f.kind === "palate") {
      const phi = Math.abs(wrap(theta - angleOf(ring, directions.superior)));
      // O palato duro é mais claro que o resto da boca; a linha do meio é quase branca.
      const roof = smooth((1.25 - phi) / 0.5) * smooth(ring.u / 0.1);
      out.lerp(new T.Color("#e8b3a6"), 0.7 * roof);
      out.lerp(new T.Color("#f3d3c6"), 0.55 * roof * Math.exp(-((phi / 0.05) ** 2)));
    } else if (f.kind === "opening") {
      // Os arcos em volta da passagem são mais vermelhos.
      out.lerp(new T.Color("#c96d68"), 0.7 * (1 - smooth((openingAt(f, ring, theta) - 1) / 0.45)));
    } else if (f.kind === "valve") {
      out.lerp(new T.Color("#d29a8b"), 0.6 * bump(ring.u, f.at, f.width * 0.9));
    } else if (f.kind === "alveoli") {
      const pit = cupAt(ring.s, theta, f.around, f.spacing);
      // Poros escuros nas paredes furadas; nos alvéolos, o fundo é rosado pelos capilares.
      out.lerp(new T.Color(f.spacing < 0.4 ? "#4a1216" : "#b8484c"), (f.spacing < 0.4 ? 0.75 : 0.4) * pit * smooth(ring.u / 0.12) * (f.spacing < 0.4 ? 1 : 1 - smooth((ring.u - 0.85) / 0.12)));
    } else if (f.kind === "mound" && f.height > 0) {
      const d = wrap(theta - angleOf(ring, vectorOf(f.toward)));
      out.lerp(new T.Color("#efc7bb"), 0.5 * bump(ring.u, f.at, f.width) * Math.exp(-((d / f.spread) ** 2)));
    } else if (f.kind === "mound") {
      const d = wrap(theta - angleOf(ring, vectorOf(f.toward)));
      out.lerp(new T.Color("#5a1d22"), 0.9 * bump(ring.u, f.at, f.width * 0.7) * Math.exp(-((d / (f.spread * 0.6)) ** 2)));
    }
  }
  // Logo depois de uma sala larga, o tubo estreito some no escuro: sem isto a saída da bexiga parecia tampada.
  if (prev?.room && ring.r < 0.6) {
    const deep = ring.s - P.spans[region.id][0];
    out.multiplyScalar(1 - 0.66 * smooth((deep + 0.08) / 0.18) * (1 - smooth((ring.u - 0.68) / 0.3)));
  }
  // O ureter que chega à bexiga: os dois óstios têm de parecer iguais, com o fundo na sombra.
  if (P.route.regions[ring.region + 1]?.id === "bexiga" && ring.r < 0.6) {
    const deep = P.spans[region.id][1] - ring.s;
    out.multiplyScalar(1 - 0.6 * smooth((deep + 0.08) / 0.18) * (1 - smooth((0.55 - ring.u) / 0.3)));
  }
  const shade = Math.min(1.05, Math.max(0.62, rho / Math.max(1e-3, ring.r * (ring.aspect > 1 ? 1.4 : 1))));
  return out.multiplyScalar(0.8 + 0.2 * shade);
}

/** Posição de uma estrutura nomeada sobre a parede. */
export function landmarkPoint(P: PreparedRoute, mark: Landmark, state: FlowState) {
  const s = P.sAt(...mark.at);
  if (mark.p) return { s, point: new T.Vector3(...mark.p) };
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

/** Trecho e texto do cartão para onde a câmera está. Passada uma valva, tudo já fala do que vem depois dela. */
export function placeNow(P: PreparedRoute, stations: Station[], s: number, back = false) {
  const { regions } = P.route;
  const valves = back ? [] : regions.flatMap((r, i) => (r.features ?? []).flatMap((f) => (f.kind === "valve" ? [{ i, s: P.sAt(r.id, f.at) + 0.12 }] : []))),
    crossed = valves.find((v) => s >= v.s && s < P.spans[regions[v.i].id][1]);
  const here = regions.findIndex((r) => P.spans[r.id] && s >= P.spans[r.id][0] && s < P.spans[r.id][1]),
    region = regions[crossed ? Math.min(regions.length - 1, crossed.i + 1) : here] ?? regions[0];
  let station = 0;
  stations.forEach((st, i) => {
    const shut = valves.some((v) => s < v.s && st.at[0] === regions[v.i + 1]?.id);
    if ((P.sAt(...st.at) <= s + (back ? 0.2 : (st.lead ?? 0.8)) && !shut) || (crossed && st.at[0] === region.id)) station = i;
  });
  return { region, station };
}
