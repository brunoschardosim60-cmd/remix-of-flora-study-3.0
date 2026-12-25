import type { Specimen } from "./labData";
import { cardiacPart } from "./cardiacVessels";

/**
 * Régua de zoom do Explorar: o mesmo órgão acompanha o estudante do corpo inteiro até a molécula.
 * Cada nível abre um modelo que já existe no projeto (atlas 3D, Flora Lab ou microscópio).
 * Quando o modelo do nível não é específico do órgão, `general` deixa isso explícito na tela.
 */
export type ZoomLevel = "corpo" | "orgao" | "tecido" | "celula" | "molecula";
export type OrganKey = "heart" | "lungs" | "brain" | "liver" | "kidneys";

export const zoomLevels: { id: ZoomLevel; label: string; scale: string }[] = [
  { id: "corpo", label: "Corpo", scale: "metros" },
  { id: "orgao", label: "Órgão", scale: "centímetros" },
  { id: "tecido", label: "Tecido", scale: "décimos de milímetro" },
  { id: "celula", label: "Célula", scale: "milésimos de milímetro" },
  { id: "molecula", label: "Molécula", scale: "milionésimos de milímetro" },
];

type Step = { label: string; note: string; general?: boolean };
export type ZoomOrgan = {
  name: string;
  /** "no coração", "nos pulmões": usado em botões como "Entrar no coração". */
  inside: string;
  /** Modelo do Flora Lab com o órgão isolado. */
  lab: Specimen;
  /** Nomes em inglês das malhas do atlas que pertencem ao órgão (Z-Anatomy). */
  match: RegExp;
  /** Estrutura grande e visível usada para destacar o órgão ao voltar para o corpo. */
  landmark: RegExp;
  function: string;
  sourceId: string;
  /** Lâmina do microscópio. Quando `lab` existe, o nível abre a unidade funcional em 3D e a lâmina fica como apoio. */
  tissue: Step & { specimen: string; lab?: Specimen };
  cell: Step & { lab: Specimen };
  molecule: Step & { lab: Specimen };
};

const blood: ZoomOrgan["cell"] = {
  lab: "blood",
  label: "Hemácias",
  note: "São as células do sangue que levam o oxigênio. Não têm núcleo, e a forma é a de um disco afundado no meio.",
};
const hemoglobin: ZoomOrgan["molecule"] = {
  lab: "hb",
  label: "Hemoglobina",
  note: "É a proteína das hemácias que carrega o oxigênio. Cada uma tem quatro grupos heme, e cada heme segura uma molécula de oxigênio.",
};
const dna: ZoomOrgan["molecule"] = {
  lab: "dna",
  label: "DNA",
  note: "São duas fitas enroladas uma na outra, com as instruções da célula. Fica no núcleo de quase todas as células do corpo.",
};

export const zoomOrgans: Record<OrganKey, ZoomOrgan> = {
  heart: {
    name: "Coração",
    inside: "no coração",
    lab: "heart",
    match: /\bheart\b|cardiac|myocard|pericard|(left|right) (ventricle|atrium)|atrioventricular|mitral|tricuspid|aortic valve|pulmonary valve|papillary|interventricular septum/i,
    function:
      "É a bomba do sangue. O lado direito manda o sangue para os pulmões; o esquerdo manda o sangue com oxigênio para o resto do corpo.",
    landmark: /^(left|right) ventricle\b|^heart\b/i,
    sourceId: "openstaxHeart",
    tissue: {
      lab: "myocyte",
      specimen: "muscular",
      label: "Músculo cardíaco",
      note: "São células listradas e ramificadas, emendadas umas nas outras. As emendas, os discos intercalares, fazem todas apertarem juntas.",
    },
    cell: {
      lab: "myocyte",
      label: "Cardiomiócito",
      note: "É a célula do músculo do coração. Por dentro tem fios que encurtam, as miofibrilas, e muitas mitocôndrias, que dão a energia.",
    },
    molecule: dna,
  },
  lungs: {
    name: "Pulmões",
    inside: "nos pulmões",
    lab: "lung",
    match: /\blungs?\b|pulmonary (lobe|segment)|bronchopulmonary|lobe of (left|right) lung|lingula|hilum of lung|pleura/i,
    function:
      "Aqui o ar troca gases com o sangue: o oxigênio entra no sangue, e o gás carbônico sai dele.",
    landmark: /^(upper|superior|middle|lower|inferior) lobe of (the )?(right|left) lung/i,
    sourceId: "openstaxRespiratory",
    tissue: {
      lab: "alveolus",
      specimen: "epithelial",
      label: "Alvéolos pulmonares",
      note: "São bolsinhas de ar de parede finíssima, cercadas de capilares, os vasos de sangue mais finos. Entre o ar e o sangue há só cerca de 0,0005 mm.",
    },
    cell: { ...blood, note: "São as células vermelhas do sangue. Nos capilares dos alvéolos, elas pegam o oxigênio, e o gás carbônico sai do sangue." },
    molecule: hemoglobin,
  },
  brain: {
    name: "Encéfalo",
    inside: "no encéfalo",
    lab: "brain",
    match: /\bbrain\b|cerebr|cerebell|cerebral cortex|gyrus|sulcus|thalam|hippocamp|brainstem|brain stem|pons|medulla oblongata|midbrain|corpus callosum|lateral ventricle|third ventricle|fourth ventricle/i,
    function:
      "Recebe o que os sentidos percebem, comanda os movimentos e cuida da memória, da linguagem e das emoções.",
    landmark: /^(cerebrum|brain)\b|^(left|right) cerebral hemisphere/i,
    sourceId: "openstaxCns",
    tissue: {
      lab: "neuron",
      specimen: "nervous-tissue",
      label: "Tecido nervoso",
      note: "Os neurônios levam os sinais elétricos. As células da glia, em volta, apoiam, protegem e alimentam.",
    },
    cell: {
      lab: "neuron",
      label: "Neurônio",
      note: "Os dendritos recebem os sinais, e o axônio, muitas vezes encapado de mielina, leva o sinal até a célula seguinte.",
    },
    molecule: dna,
  },
  liver: {
    name: "Fígado",
    inside: "no fígado",
    lab: "liver",
    match: /\bliver\b|hepat|caudate lobe|quadrate lobe|falciform|porta hepatis/i,
    function:
      "Trata os nutrientes que vêm do intestino, guarda açúcar, fabrica a bile e transforma muitas substâncias, inclusive remédios.",
    landmark: /^liver\b|^(right|left) lobe of liver/i,
    sourceId: "openstaxDigestive",
    tissue: {
      lab: "lobule",
      specimen: "epithelial",
      label: "Lóbulo hepático",
      note: "São fileiras de células em volta de uma veia central. O sangue vai dos cantos para o centro, e a bile faz o caminho contrário.",
    },
    cell: {
      lab: "hepatocyte",
      label: "Hepatócito",
      note: "É a célula do fígado. Os grãos são glicogênio, o açúcar guardado. Do lado fica o canalículo, o canal fino por onde sai a bile.",
    },
    molecule: dna,
  },
  kidneys: {
    name: "Rins",
    inside: "nos rins",
    lab: "left",
    match: /\bkidneys?\b|\brenal\b|nephr|ureter/i,
    function:
      "Filtram o sangue e fazem a urina. Assim controlam a água e os sais do corpo e jogam fora restos, como a ureia.",
    landmark: /^((left|right) )?kidney\b/i,
    sourceId: "openstaxKidney",
    tissue: {
      lab: "nephron",
      specimen: "epithelial",
      label: "Néfron",
      note: "É o filtro do rim: um novelo de capilares, os vasos de sangue mais finos, e um tubo comprido, onde o líquido filtrado vai virando urina.",
    },
    cell: {
      lab: "proximalCell",
      label: "Célula do túbulo proximal",
      note: "Em cima, a franja aumenta a área que devolve água e sais ao sangue. Embaixo, as mitocôndrias dão a energia para esse trabalho.",
    },
    molecule: dna,
  },
};

export const organKeys = Object.keys(zoomOrgans) as OrganKey[];

export function isOrganKey(value: string | null | undefined): value is OrganKey {
  return !!value && Object.prototype.hasOwnProperty.call(zoomOrgans, value);
}

/** Vasos e nervos que levam o nome do órgão irrigam ou inervam o órgão, mas não fazem parte dele. */
const supplyingStructure = /\b(arter(y|ies)|veins?|venous|nerves?|plexus|ganglion|lymph)\b/i;

/** Órgão a que pertence uma estrutura do atlas, pelo nome original da malha. */
export function organForPart(raw: string): OrganKey | undefined {
  if (cardiacPart(raw)) return "heart";
  if (supplyingStructure.test(raw)) return undefined;
  return organKeys.find((key) => zoomOrgans[key].match.test(raw));
}

const labOrgan: Partial<Record<Specimen, OrganKey>> = {
  heart: "heart",
  lung: "lungs",
  brain: "brain",
  liver: "liver",
  left: "kidneys",
  right: "kidneys",
};
/** Unidades funcionais próprias de um órgão e o nível da régua em que aparecem. */
const unitPlace: Partial<Record<Specimen, [OrganKey, ZoomLevel]>> = {
  alveolus: ["lungs", "tecido"],
  lobule: ["liver", "tecido"],
  hepatocyte: ["liver", "celula"],
  proximalCell: ["kidneys", "celula"],
  nephron: ["kidneys", "tecido"],
  myocyte: ["heart", "celula"],
  neuron: ["brain", "celula"],
};

/** Nível e órgão de um modelo do Flora Lab, quando a URL não informa o órgão. */
export function zoomContextForLab(specimen: Specimen, organParam?: string | null) {
  const unit = unitPlace[specimen];
  const organ = isOrganKey(organParam) ? organParam : (labOrgan[specimen] ?? unit?.[0]);
  const level: ZoomLevel = labOrgan[specimen]
    ? "orgao"
    : unit
      ? unit[1]
      : specimen === "dna" || specimen === "hb"
        ? "molecula"
        : ["blood", "cell", "ribosome", "virus", "bacillus", "coccus"].includes(specimen)
          ? "celula"
          : "corpo";
  return { organ, level };
}

export function zoomStep(organ: OrganKey, level: ZoomLevel) {
  const o = zoomOrgans[organ];
  if (level === "orgao") return { label: o.name, note: o.function, general: false };
  if (level === "tecido") return o.tissue;
  if (level === "celula") return o.cell;
  if (level === "molecula") return o.molecule;
  return { label: "Corpo inteiro", note: "O corpo todo, camada por camada: pele, músculos, ossos, órgãos, vasos e nervos.", general: false };
}

const query = (params: Record<string, string>) => "?" + new URLSearchParams(params).toString();

/** Endereço de cada nível. O parâmetro `orgao` mantém o contexto ao subir e descer na régua. */
export function zoomHref(level: ZoomLevel, organ?: OrganKey) {
  const atlas = "/medicina/anatomia/3d";
  if (level === "corpo" || !organ) return atlas + (organ ? query({ orgao: organ }) : "");
  const o = zoomOrgans[organ];
  if (level === "orgao") return atlas + query({ lab: o.lab, orgao: organ });
  if (level === "tecido") return atlas + query({ lab: o.tissue.lab ?? o.cell.lab, orgao: organ });
  if (level === "celula") return atlas + query({ lab: o.cell.lab, orgao: organ });
  return atlas + query({ lab: o.molecule.lab, orgao: organ });
}

// Órgão isolado no atlas: a camada que precisa estar carregada e o que entra junto ou sai do conjunto.
export const organLayer: Record<OrganKey, "vascular" | "organs" | "nervous"> = { heart:"vascular", lungs:"organs", brain:"nervous", liver:"organs", kidneys:"organs" };
/** Os lóbulos do cerebelo, que no modelo não trazem "cerebelo" no nome. */
export const cerebellum = /semilunar lobule|quadrangular lobule|gracile lobule|biventral lobule|central lobule|of vermis|flocculus|^declive|^culmen/i;
const organExtra: Partial<Record<OrganKey, RegExp>> = {
  // Pedaços do córtex e do cerebelo com outro tipo de nome: sem eles o encéfalo isolado abria buracos, e o amarelo de dentro aparecia.
  brain: new RegExp("\\bgyri\\b|orbital sulci|^lat_fis|temporal pole|occipital pole|cuneus|superior parietal lobule|temporal plane|^olive|colliculus|" + cerebellum.source, "i"),
  // O coração isolado leva junto os vasos que chegam e saem dele, como numa peça de anatomia: sem eles as
  // câmaras pareciam peças soltas (aorta cortada, átrios sem as veias cavas e pulmonares).
  heart: /coronary|cardiac vein|coronary sinus|ascending aorta|aortic arch|brachiocephalic trunk|^left (common carotid|subclavian) artery$|pulmonary trunk|interventricular artery|circumflex artery of heart|superior vena cava|pulmonary vein/i,
  lungs: /trachea|\bbronch/i,
  // Rins com o que entra e sai pelo hilo (artérias, veias, pelve e o começo do ureter), a aorta e a veia cava de onde
  // esses vasos saem e chegam, e as glândulas suprarrenais em cima. O desenho corta o ureter logo abaixo (`cutShort`).
  kidneys: /\brenal (artery|vein)|branch of renal artery|suprarenal gland|renal pelvis|^ureter[.]|abdominal aorta|inferior vena cava \(abdominal/i,
};
const organSkip: Partial<Record<OrganKey, RegExp>> = { heart: /pericard/i, lungs: /pleura/i,
  // Os feixes que descem pela medula espinal não são o encéfalo: com eles, ele abria minúsculo.
  brain: /spino(thalamic|cerebellar) tract/i };
export function inOrgan(key: OrganKey, raw: string) {
  if (organSkip[key]?.test(raw)) return false;
  return !!organExtra[key]?.test(raw) || organForPart(raw) === key;
}
