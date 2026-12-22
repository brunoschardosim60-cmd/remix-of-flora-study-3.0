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
  { id: "celula", label: "Célula", scale: "micrômetros" },
  { id: "molecula", label: "Molécula", scale: "nanômetros" },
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
  note: "Células do sangue que transportam oxigênio. Não têm núcleo e têm forma de disco bicôncavo.",
};
const hemoglobin: ZoomOrgan["molecule"] = {
  lab: "hb",
  label: "Hemoglobina",
  note: "Proteína das hemácias. Cada molécula tem quatro grupos heme, e cada heme liga uma molécula de oxigênio.",
};
const dna: ZoomOrgan["molecule"] = {
  lab: "dna",
  label: "DNA",
  note: "Dupla hélice presente no núcleo de quase todas as células do corpo.",
};

export const zoomOrgans: Record<OrganKey, ZoomOrgan> = {
  heart: {
    name: "Coração",
    inside: "no coração",
    lab: "heart",
    match: /\bheart\b|cardiac|myocard|pericard|(left|right) (ventricle|atrium)|atrioventricular|mitral|tricuspid|aortic valve|pulmonary valve|papillary|interventricular septum/i,
    function:
      "Bombeia o sangue em dois circuitos: o lado direito envia sangue aos pulmões e o lado esquerdo envia sangue oxigenado ao restante do corpo.",
    landmark: /^(left|right) ventricle\b|^heart\b/i,
    sourceId: "openstaxHeart",
    tissue: {
      lab: "myocyte",
      specimen: "muscular",
      label: "Músculo cardíaco",
      note: "Células estriadas e ramificadas, unidas por discos intercalares que sincronizam a contração.",
    },
    cell: {
      lab: "myocyte",
      label: "Cardiomiócito",
      note: "Célula muscular cardíaca com miofibrilas, sarcômeros e muitas mitocôndrias. Discos intercalares a ligam às vizinhas.",
    },
    molecule: dna,
  },
  lungs: {
    name: "Pulmões",
    inside: "nos pulmões",
    lab: "lung",
    match: /\blungs?\b|pulmonary (lobe|segment)|bronchopulmonary|lobe of (left|right) lung|lingula|hilum of lung|pleura/i,
    function:
      "Fazem a troca gasosa: o oxigênio passa dos alvéolos para o sangue e o dióxido de carbono faz o caminho inverso.",
    landmark: /^(upper|superior|middle|lower|inferior) lobe of (the )?(right|left) lung/i,
    sourceId: "openstaxRespiratory",
    tissue: {
      lab: "alveolus",
      specimen: "epithelial",
      label: "Alvéolos pulmonares",
      note: "Sacos de parede muito fina envolvidos por capilares. A membrana respiratória tem cerca de 0,5 µm.",
    },
    cell: { ...blood, note: "Nos capilares dos alvéolos, as hemácias recebem oxigênio e liberam dióxido de carbono." },
    molecule: hemoglobin,
  },
  brain: {
    name: "Encéfalo",
    inside: "no encéfalo",
    lab: "brain",
    match: /\bbrain\b|cerebr|cerebell|cerebral cortex|gyrus|sulcus|thalam|hippocamp|brainstem|brain stem|pons|medulla oblongata|midbrain|corpus callosum|lateral ventricle|third ventricle|fourth ventricle/i,
    function:
      "Integra as informações dos sentidos, comanda os movimentos e sustenta funções como memória, linguagem e emoção.",
    landmark: /^(cerebrum|brain)\b|^(left|right) cerebral hemisphere/i,
    sourceId: "openstaxCns",
    tissue: {
      lab: "neuron",
      specimen: "nervous-tissue",
      label: "Tecido nervoso",
      note: "Neurônios conduzem sinais elétricos e células da glia dão suporte, proteção e nutrição.",
    },
    cell: {
      lab: "neuron",
      label: "Neurônio",
      note: "Corpo celular, dendritos e um axônio com mielina formada por oligodendrócitos, até os terminais sinápticos.",
    },
    molecule: dna,
  },
  liver: {
    name: "Fígado",
    inside: "no fígado",
    lab: "liver",
    match: /\bliver\b|hepat|caudate lobe|quadrate lobe|falciform|porta hepatis/i,
    function:
      "Processa os nutrientes absorvidos, armazena glicogênio, produz bile e transforma muitas substâncias, inclusive medicamentos.",
    landmark: /^liver\b|^(right|left) lobe of liver/i,
    sourceId: "openstaxDigestive",
    tissue: {
      lab: "lobule",
      specimen: "epithelial",
      label: "Lóbulo hepático",
      note: "Lâminas de hepatócitos entre a veia central e as tríades portais. Sangue e bile correm em sentidos opostos.",
    },
    cell: {
      lab: "hepatocyte",
      label: "Hepatócito",
      note: "Localize as reservas de glicogênio e o retículo. Na lateral, duas membranas delimitam o canalículo por onde passa a bile.",
    },
    molecule: dna,
  },
  kidneys: {
    name: "Rins",
    inside: "nos rins",
    lab: "left",
    match: /\bkidneys?\b|\brenal\b|nephr|ureter/i,
    function:
      "Filtram o sangue e formam a urina, regulando água e eletrólitos e eliminando resíduos como a ureia.",
    landmark: /^((left|right) )?kidney\b/i,
    sourceId: "openstaxKidney",
    tissue: {
      lab: "nephron",
      specimen: "epithelial",
      label: "Néfron",
      note: "Corpúsculo renal, túbulos, alça e ducto coletor: a unidade que filtra o sangue e forma a urina.",
    },
    cell: {
      lab: "proximalCell",
      label: "Célula do túbulo proximal",
      note: "Acima, as microvilosidades formam a borda em escova. Na base, as mitocôndrias se alinham entre pregas da membrana.",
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
  return { label: "Corpo inteiro", note: "Camadas de pele, músculos, esqueleto, vísceras, vasos e nervos.", general: false };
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
const organExtra: Partial<Record<OrganKey, RegExp>> = {
  // O coração isolado leva junto os vasos que chegam e saem dele, como numa peça de anatomia: sem eles as
  // câmaras pareciam peças soltas (aorta cortada, átrios sem as veias cavas e pulmonares).
  heart: /coronary|cardiac vein|coronary sinus|ascending aorta|aortic arch|pulmonary trunk|interventricular artery|circumflex artery of heart|superior vena cava|pulmonary vein/i,
  lungs: /trachea|\bbronch/i,
  // Rins com o que entra e sai pelo hilo (artérias, veias e pelve), a aorta e a veia cava de onde esses vasos
  // saem e chegam, e as glândulas suprarrenais em cima.
  kidneys: /\brenal (artery|vein)|branch of renal artery|suprarenal gland|renal pelvis|abdominal aorta|inferior vena cava \(abdominal/i,
};
const organSkip: Partial<Record<OrganKey, RegExp>> = { heart: /pericard/i, lungs: /pleura/i, kidneys: /ureter/i };
export function inOrgan(key: OrganKey, raw: string) {
  if (organSkip[key]?.test(raw)) return false;
  return !!organExtra[key]?.test(raw) || organForPart(raw) === key;
}
