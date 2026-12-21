import type { Specimen } from "./labData";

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
  tissue: Step & { specimen: string };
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
const genericCell: ZoomOrgan["cell"] = {
  lab: "cell",
  label: "Célula humana",
  note: "Modelo geral de célula nucleada com organelas. Não representa um tipo celular específico deste órgão.",
  general: true,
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
      specimen: "muscular",
      label: "Músculo cardíaco",
      note: "Células estriadas e ramificadas, unidas por discos intercalares que sincronizam a contração.",
    },
    cell: { ...blood, note: "O coração bombeia o sangue, e as hemácias levam o oxigênio aos tecidos. " + blood.note },
    molecule: hemoglobin,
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
      specimen: "epithelial",
      label: "Epitélio simples",
      note: "Nos alvéolos, um epitélio simples e muito fino encosta nos capilares e facilita a difusão dos gases. A lâmina mostra tipos de epitélio em geral.",
      general: true,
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
      specimen: "nervous-tissue",
      label: "Tecido nervoso",
      note: "Neurônios conduzem sinais elétricos e células da glia dão suporte, proteção e nutrição.",
    },
    cell: genericCell,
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
      specimen: "epithelial",
      label: "Tecido epitelial",
      note: "Os hepatócitos são células de origem epitelial organizadas em placas. A lâmina mostra tipos de epitélio em geral.",
      general: true,
    },
    cell: genericCell,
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
      specimen: "epithelial",
      label: "Tecido epitelial",
      note: "Os túbulos renais são revestidos por epitélio simples, que reabsorve e secreta substâncias. A lâmina mostra tipos de epitélio em geral.",
      general: true,
    },
    cell: genericCell,
    molecule: dna,
  },
};

export const organKeys = Object.keys(zoomOrgans) as OrganKey[];

export function isOrganKey(value: string | null | undefined): value is OrganKey {
  return !!value && value in zoomOrgans;
}

/** Vasos e nervos que levam o nome do órgão irrigam ou inervam o órgão, mas não fazem parte dele. */
const supplyingStructure = /\b(arter(y|ies)|veins?|venous|nerves?|plexus|ganglion|lymph)\b/i;

/** Órgão a que pertence uma estrutura do atlas, pelo nome original da malha. */
export function organForPart(raw: string): OrganKey | undefined {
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

/** Nível e órgão de um modelo do Flora Lab, quando a URL não informa o órgão. */
export function zoomContextForLab(specimen: Specimen, organParam?: string | null) {
  const organ = isOrganKey(organParam) ? organParam : labOrgan[specimen];
  const level: ZoomLevel = labOrgan[specimen]
    ? "orgao"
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
  if (level === "tecido")
    return "/medicina/anatomia/histologia-e-sentidos" + query({ amostra: o.tissue.specimen, orgao: organ });
  if (level === "celula") return atlas + query({ lab: o.cell.lab, orgao: organ });
  return atlas + query({ lab: o.molecule.lab, orgao: organ });
}
