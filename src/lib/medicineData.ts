import {examQuestions,examSources} from "./diagnosticCases"
import atlasMarks from "./atlasMarks.json";
import { medicineAtlasCatalog } from "./medicineAtlasCatalog";
import { additionalMedicalClinicalCases } from "./additionalMedicalClinicalCases";
import { histologySources } from "./histologyData";

export type MedicineLevel = "Iniciante" | "Ciclo básico" | "Ciclo clínico" | "Internato" | "Residência";
export type BodyLayer = "surface" | "muscular" | "skeletal" | "vascular" | "nervous" | "organs";
export type AtlasBodyProfile = "female" | "male";
export type AtlasView = "anterior" | "posterior";

export interface AtlasPosition {
  x: number;
  y: number;
  /** O desenho não mostra a parte: ela fica atrás ou dentro do que aparece. O ponto só marca o lugar. */
  hidden?: boolean;
}

export interface MedicalSource {
  title: string;
  organization: string;
  url: string;
  /** Data em que a equipe editorial conferiu o link e o trecho usado. Não é revisão médica. */
  reviewedAt: string;
  /** Revisão do conteúdo por profissional habilitado. Ausente enquanto a revisão estiver pendente. */
  clinicalReview?: { reviewer: string; reviewedAt: string };
  license?: string;
  attribution?: string;
}

const brDate = (iso: string) => iso.split("-").reverse().join("/");

/** Texto único para as telas: separa a conferência da fonte da revisão médica. */
export function sourceReviewLabel(source: MedicalSource) {
  const checked = "Fonte conferida em " + brDate(source.reviewedAt);
  return source.clinicalReview
    ? checked + " · revisão médica por " + source.clinicalReview.reviewer + " em " + brDate(source.clinicalReview.reviewedAt)
    : checked + " · revisão médica pendente";
}

export interface AtlasCoverageReference {
  humanReference: string;
  catalogNote: string;
  sourceIds: string[];
}

export interface AnatomyStructure {
  id: string;
  name: string;
  latin?: string;
  layer: BodyLayer;
  system: string;
  region: string;
  summary: string;
  function: string;
  relations: string;
  nearby: string[];
  synonyms: string[];
  sourceId: string;
}

export interface MedicalSystem {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  image: string;
  structures: string[];
  topics: string[];
  atlasStructureIds: string[];
  questionSystems: string[];
  sourceId: string;
  referenceImages?: MedicalReferenceImage[];
}

export interface MedicalReferenceImage {
  image: string;
  alt: string;
  title: string;
  caption: string;
  sourceId: string;
}

export interface MedicalQuestion {
  id: string;
  level: MedicineLevel;
  system: string;
  type: "Múltipla escolha" | "Verdadeiro ou falso" | "Caso clínico" | "Resposta curta";
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
  sourceId: string;
}

export interface MedicineLevelProfile {
  title: string;
  focus: string;
  homeDescription: string;
  atlasDescription: string;
  practiceDescription: string;
  questionDescription: string;
  clinicalInstruction: string;
  cycle: string[];
}

export interface DevelopmentStage {
  id: string;
  phase: "Pré-natal" | "Pós-natal";
  period: string;
  title: string;
  detail: string;
  milestones: string[];
  systems: string[];
  studyQuestions: string[];
  sourceId: string;
  image: string;
  imageAlt: string;
  referenceImage?: MedicalReferenceImage;
}

export interface MedicalClinicalStep {
  id: string;
  label: string;
  title: string;
  release: string[];
  question: string;
  options: string[];
  answer: number;
  explanation: string;
  reflectionPrompt: string;
  placeholder: string;
  sourceId: string;
  data?: Array<{
    label: string;
    value: string;
    tone?: "normal" | "attention" | "critical";
  }>;
  hint?: string;
}

export interface MedicalClinicalCase {
  id: string;
  area: string;
  setting: string;
  difficulty: MedicineLevel;
  durationMinutes: number;
  title: string;
  subtitle: string;
  patient: string;
  focus: string;
  sensitive: boolean;
  sensitivityNote?: string;
  visual?: {
    image: string;
    alt: string;
    caption: string;
  };
  triage: Array<{
    label: string;
    value: string;
    tone?: "normal" | "attention" | "critical";
  }>;
  steps: MedicalClinicalStep[];
  completion: {
    title: string;
    summary: string;
    takeaways: string[];
  };
}

export const medicalSources: Record<string, MedicalSource> = {
  ...histologySources,
  ...examSources,
  vayuAnatomy3D: {
    title: "Vayu AI Anatomy — atlas humano 3D aberto",
    organization: "Vayu AI; dados Z-Anatomy, SPL Abdominal Atlas e BodyParts3D",
    url: "https://www.vayuai.ai/writing/vayu-ai-anatomy",
    reviewedAt: "2026-08-30",
    license: "CC BY-SA 4.0, CC BY-SA 2.1 JP e 3D Slicer License, conforme o asset de origem",
    attribution: "Vayu AI Anatomy; Z-Anatomy; SPL Abdominal Atlas, BWH; BodyParts3D, DBCLS.",
  },
  servierMedicalArt: {
    title: "Servier Medical Art — pranchas médicas editáveis",
    organization: "Les Laboratoires Servier",
    url: "https://smart.servier.com/image-kits-by-category/",
    reviewedAt: "2026-08-30",
    license: "CC BY 4.0",
    attribution: "Servier Medical Art by Servier, licensed under CC BY 4.0.",
  },
  openstax: {
    title: "Anatomia e Fisiologia 2e",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/1-introduction",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxTerminology: {
    title: "Terminologia anatômica e regiões do corpo",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/1-6-anatomical-terminology",
    reviewedAt: "2026-08-26",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxSkeletonCount: {
    title: "Divisões do sistema esquelético",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-1-divisions-of-the-skeletal-system",
    reviewedAt: "2026-08-26",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  nihMuscleCount: {
    title: "Mais de 600 músculos no corpo humano",
    organization: "National Center for Advancing Translational Sciences, NIH",
    url: "https://ncats.nih.gov/research/research-activities/tissue-chip/meet-chip",
    reviewedAt: "2026-08-26",
  },
  openstaxNerveCount: {
    title: "Organização dos nervos periféricos",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/introduction-behavioral-neuroscience/pages/1-5-the-peripheral-nervous-system-pns",
    reviewedAt: "2026-08-26",
    license: "CC BY 4.0",
    attribution: "Access for free at openstax.org.",
  },
  ncbiBodyOrganization: {
    title: "Organização do corpo humano em sistemas",
    organization: "National Library of Medicine, NCBI Bookshelf",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK607445/",
    reviewedAt: "2026-08-26",
  },
  pubmedOrganDefinition: {
    title: "Limites da definição anatômica de órgão",
    organization: "PubMed, National Library of Medicine",
    url: "https://pubmed.ncbi.nlm.nih.gov/28192867/",
    reviewedAt: "2026-08-26",
  },
  humanReferenceAtlas: {
    title: "Atlas de referência do corpo humano",
    organization: "National Library of Medicine, PubMed Central",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC13153392/",
    reviewedAt: "2026-08-26",
  },
  openstaxSkin: {
    title: "Funções do sistema tegumentar",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/5-3-functions-of-the-integumentary-system",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxSkinLayers: {
    title: "Camadas da pele",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/5-1-layers-of-the-skin",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  pdbCollagen: {
    title: "Colágeno",
    organization: "PDB-101, RCSB Protein Data Bank",
    url: "https://pdb101.rcsb.org/motm/4",
    reviewedAt: "2026-12-23",
    license: "CC BY 4.0",
    attribution: "PDB-101: PDB101.rcsb.org.",
  },
  pdbTitin: {
    title: "Titina, a proteína elástica do músculo",
    organization: "PDB-101, RCSB Protein Data Bank",
    url: "https://pdb101.rcsb.org/motm/185",
    reviewedAt: "2026-12-23",
    license: "CC BY 4.0",
    attribution: "PDB-101: PDB101.rcsb.org.",
  },
  pdbMicrotubule: {
    title: "Microtúbulos",
    organization: "PDB-101, RCSB Protein Data Bank",
    url: "https://pdb101.rcsb.org/motm/175",
    reviewedAt: "2026-12-23",
    license: "CC BY 4.0",
    attribution: "PDB-101: PDB101.rcsb.org.",
  },
  pdbDynein: {
    title: "Dineína, o motor dos cílios e do transporte",
    organization: "PDB-101, RCSB Protein Data Bank",
    url: "https://pdb101.rcsb.org/motm/176",
    reviewedAt: "2026-12-23",
    license: "CC BY 4.0",
    attribution: "PDB-101: PDB101.rcsb.org.",
  },
  pdbRhodopsin: {
    title: "Rodopsina e a visão",
    organization: "PDB-101, RCSB Protein Data Bank",
    url: "https://pdb101.rcsb.org/motm/147",
    reviewedAt: "2026-12-23",
    license: "CC BY 4.0",
    attribution: "PDB-101: PDB101.rcsb.org.",
  },
  pdbSodiumChannel: {
    title: "Canais de sódio dos nervos",
    organization: "PDB-101, RCSB Protein Data Bank",
    url: "https://pdb101.rcsb.org/motm/243",
    reviewedAt: "2026-12-23",
    license: "CC BY 4.0",
    attribution: "PDB-101: PDB101.rcsb.org.",
  },
  pdbSodiumPump: {
    title: "Bomba de sódio e potássio",
    organization: "PDB-101, RCSB Protein Data Bank",
    url: "https://pdb101.rcsb.org/motm/118",
    reviewedAt: "2026-12-23",
    license: "CC BY 4.0",
    attribution: "PDB-101: PDB101.rcsb.org.",
  },
  pdbCrystallin: {
    title: "Cristalinas, as proteínas do cristalino",
    organization: "PDB-101, RCSB Protein Data Bank",
    url: "https://pdb101.rcsb.org/motm/127",
    reviewedAt: "2026-12-23",
    license: "CC BY 4.0",
    attribution: "PDB-101: PDB101.rcsb.org.",
  },
  pdbRibosome: {
    title: "Ribossomo, a fábrica de proteínas",
    organization: "PDB-101, RCSB Protein Data Bank",
    url: "https://pdb101.rcsb.org/motm/10",
    reviewedAt: "2026-12-23",
    license: "CC BY 4.0",
    attribution: "PDB-101: PDB101.rcsb.org.",
  },
  pdbNucleosome: {
    title: "Nucleossomo e o DNA enrolado",
    organization: "PDB-101, RCSB Protein Data Bank",
    url: "https://pdb101.rcsb.org/motm/7",
    reviewedAt: "2026-12-23",
    license: "CC BY 4.0",
    attribution: "PDB-101: PDB101.rcsb.org.",
  },
  pdbHemoglobin: {
    title: "Hemoglobina",
    organization: "PDB-101, RCSB Protein Data Bank",
    url: "https://pdb101.rcsb.org/motm/41",
    reviewedAt: "2026-12-23",
    license: "CC BY 4.0",
    attribution: "PDB-101: PDB101.rcsb.org.",
  },
  pdbAquaporin: {
    title: "Aquaporina, o canal da água",
    organization: "PDB-101, RCSB Protein Data Bank",
    url: "https://pdb101.rcsb.org/motm/173",
    reviewedAt: "2026-12-23",
    license: "CC BY 4.0",
    attribution: "PDB-101: PDB101.rcsb.org.",
  },
  pdbAtpSynthase: {
    title: "ATP sintase, a máquina que monta a energia",
    organization: "PDB-101, RCSB Protein Data Bank",
    url: "https://pdb101.rcsb.org/motm/72",
    reviewedAt: "2026-12-24",
    license: "CC BY 4.0",
    attribution: "PDB-101: PDB101.rcsb.org.",
  },
  pdbDna: {
    title: "DNA",
    organization: "PDB-101, RCSB Protein Data Bank",
    url: "https://pdb101.rcsb.org/motm/23",
    reviewedAt: "2026-12-23",
    license: "CC BY 4.0",
    attribution: "PDB-101: PDB101.rcsb.org.",
  },
  siuEpithelium: {
    title: "Atlas de histologia: epitélios",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/intro/epith.htm",
    reviewedAt: "2026-12-23",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuConnective: {
    title: "Atlas de histologia: tecido conjuntivo",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/intro/ct.htm",
    reviewedAt: "2026-12-23",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuNeuron: {
    title: "Atlas de histologia: tecido nervoso",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/ssb/neuron.htm",
    reviewedAt: "2026-12-23",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuMuscle: {
    title: "Atlas de histologia: músculo",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/ssb/muscle.htm",
    reviewedAt: "2026-12-23",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuSkeleton: {
    title: "Atlas de histologia: osso e cartilagem",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/ssb/skeleton.htm",
    reviewedAt: "2026-12-23",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuEye: {
    title: "Atlas de histologia: olho",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/ssb/eye.htm",
    reviewedAt: "2026-12-23",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuSkin: {
    title: "Atlas de histologia: pele",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/intro/skin.htm",
    reviewedAt: "2026-12-23",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuRespiratory: {
    title: "Atlas de histologia: vias aéreas e pulmão",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/crr/rsguide.htm",
    reviewedAt: "2026-12-23",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuRenal: {
    title: "Atlas de histologia: rim e vias urinárias",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/crr/rnguide.htm",
    reviewedAt: "2026-12-23",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuVessels: {
    title: "Atlas de histologia: coração e vasos",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/crr/cvguide.htm",
    reviewedAt: "2026-12-23",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuDigestive: {
    title: "Atlas de histologia: tubo digestivo",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/giguide.htm",
    reviewedAt: "2026-12-23",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuLiver: {
    title: "Atlas de histologia: fígado",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/liver.htm",
    reviewedAt: "2026-12-23",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuEndocrine: {
    title: "Atlas de histologia: glândulas endócrinas",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/enguide.htm",
    reviewedAt: "2026-12-23",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  histParietal: {
    title: "Célula que faz o ácido do estômago, no microscópio eletrônico",
    organization: "Histology Guide, University of Minnesota",
    url: "https://histologyguide.com/EM-view/EM-025-parietal-cell/14-photo-1.html",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "T. Brelje e R. Sorenson, Histology Guide.",
  },
  histDeferens: {
    title: "Ducto deferente em corte, no microscópio",
    organization: "Histology Guide, University of Minnesota",
    url: "https://histologyguide.com/slideview/MH-181-ductus-deferens/19-slide-1.html",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "T. Brelje e R. Sorenson, Histology Guide.",
  },
  histCollagen: {
    title: "Fibrilas de colágeno, no microscópio eletrônico",
    organization: "Histology Guide, University of Minnesota",
    url: "https://histologyguide.com/EM-view/EM-296-collagen-fibrils/03-photo-1.html",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "T. Brelje e R. Sorenson, Histology Guide.",
  },
  histPodocytes: {
    title: "Podócitos e fendas do filtro do rim",
    organization: "Histology Guide, University of Minnesota",
    url: "https://histologyguide.com/EM-view/EM-195-podocytes/16-photo-1.html",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "T. Brelje e R. Sorenson, Histology Guide.",
  },
  histSmoothMuscle: {
    title: "Célula do músculo liso, no microscópio eletrônico",
    organization: "Histology Guide, University of Minnesota",
    url: "https://histologyguide.com/EM-view/EM-132-smooth-muscle-cell/04-photo-1.html",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "T. Brelje e R. Sorenson, Histology Guide.",
  },
  siuEpididymis: {
    title: "Atlas de histologia: epidídimo",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/epidid.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuColon: {
    title: "Atlas de histologia: cólon",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/colon.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  ntpColon: {
    title: "Intestino grosso normal, estudado em roedores",
    organization: "National Toxicology Program, NIEHS",
    url: "https://ntp.niehs.nih.gov/atlas/us/alimentary-system/large-intestine",
    reviewedAt: "2026-12-24",
    license: "Domínio público (governo dos EUA)",
    attribution: "NTP Nonneoplastic Lesion Atlas.",
  },
  unmcEar: {
    title: "Orelha normal: a membrana do tímpano",
    organization: "University of Nebraska Medical Center",
    url: "https://app1.unmc.edu/medicine/heywood/otology/unit1-normal-anatomy.cfm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "UNMC, módulo de otologia.",
  },
  elsevierEnamel: {
    title: "Prismas do esmalte do dente",
    organization: "Complete Anatomy, Elsevier",
    url: "https://www.elsevier.com/resources/anatomy/tooth-mandibular-first-molar/enamel-tissue/enamel-prisms/15168",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Elsevier, Complete Anatomy.",
  },
  elsevierOlfactory: {
    title: "Fio da célula do olfato e o nervo olfatório",
    organization: "Complete Anatomy, Elsevier",
    url: "https://www.elsevier.com/resources/anatomy/olfactory-organ/olfactory-epithelium/olfactory-axon/15752",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Elsevier, Complete Anatomy.",
  },
  pdbGlycogen: {
    title: "Glicogênio e a enzima que solta a glicose",
    organization: "PDB-101, RCSB Protein Data Bank",
    url: "https://pdb101.rcsb.org/motm/24",
    reviewedAt: "2026-12-24",
    license: "CC BY 4.0",
    attribution: "PDB-101: PDB101.rcsb.org.",
  },
  openstaxCytoskeleton: {
    title: "O esqueleto da célula: fios, tubos e cílios",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/biology-2e/pages/4-5-the-cytoskeleton",
    reviewedAt: "2026-12-24",
    license: "CC BY 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxVision: {
    title: "Como a retina percebe a luz",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/biology-2e/pages/36-5-vision",
    reviewedAt: "2026-12-24",
    license: "CC BY 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxUrineFormation: {
    title: "Como a urina se forma no rim",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-5-physiology-of-urine-formation",
    reviewedAt: "2026-12-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  siuAdrenal: {
    title: "Atlas de histologia: suprarrenal",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/adrenal.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuParathyroid: {
    title: "Atlas de histologia: paratireoide",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/parathy.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuThyroid: {
    title: "Atlas de histologia: tireoide",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/thyroid.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuPituitary: {
    title: "Atlas de histologia: hipófise",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/pituit.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuTestis: {
    title: "Atlas de histologia: testículo",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/testis.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuSeminal: {
    title: "Atlas de histologia: vesícula seminal",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/semves.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuProstate: {
    title: "Atlas de histologia: próstata",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/prostate.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuPenis: {
    title: "Atlas de histologia: pênis e tecido erétil",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/penis.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuMouth: {
    title: "Atlas de histologia: boca",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/oralcav.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuGutCells: {
    title: "Atlas de histologia: células do tubo digestivo",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/gicells.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  siuGlands: {
    title: "Atlas de histologia: glândulas da digestão",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/glands.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  moranVitreous: {
    title: "O vítreo do olho",
    organization: "Moran Eye Center, University of Utah",
    url: "https://morancore.utah.edu/?p=28738",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Moran CORE, University of Utah.",
  },
  medlineCilia: {
    title: "Os braços de dineína que dobram o cílio (gene DNAI1)",
    organization: "MedlinePlus, Biblioteca Nacional de Medicina dos EUA (NIH)",
    url: "https://medlineplus.gov/genetics/gene/dnai1/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "MedlinePlus Genetics, National Library of Medicine, NIH.",
  },
  medlineFibrillin: {
    title: "Fibrilina: a proteína dos fios que seguram a lente do olho (gene FBN1)",
    organization: "MedlinePlus, Biblioteca Nacional de Medicina dos EUA (NIH)",
    url: "https://medlineplus.gov/genetics/gene/fbn1/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "MedlinePlus Genetics, National Library of Medicine, NIH.",
  },
  uniprotFibrillin: {
    title: "Ficha da fibrilina-1 humana (P35555)",
    organization: "UniProt",
    url: "https://www.uniprot.org/uniprotkb/P35555/entry",
    reviewedAt: "2026-12-24",
    license: "CC BY 4.0",
    attribution: "UniProt Consortium, P35555.",
  },
  histMicrovilli: {
    title: "Microvilosidades do intestino, no microscópio eletrônico",
    organization: "Histology Guide, University of Minnesota",
    url: "https://histologyguide.com/EM-view/EM-301-microvilli/02-photo-1.html",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "T. Brelje e R. Sorenson, Histology Guide.",
  },
  digitalHistologyTooth: {
    title: "Dente em corte: polpa e dentina",
    organization: "Digital Histology",
    url: "https://digitalhistology.org/organs-systems/digestive/oral-cavity/tooth/general/tooth-6/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Digital Histology, digitalhistology.org.",
  },
  digitalHistologyPineal: {
    title: "Glândula pineal: as células, no microscópio",
    organization: "Digital Histology",
    url: "https://digitalhistology.org/organs-systems/endocrine/organs/pineal/pineal-3/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Digital Histology, digitalhistology.org.",
  },
  digitalHistologyCilia: {
    title: "Cílio por dentro, no microscópio eletrônico",
    organization: "Digital Histology",
    url: "https://digitalhistology.org/tissues/epithelium/lining-and-covering/associated-structures/associated-structures-12/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Digital Histology, digitalhistology.org.",
  },
  libretextsCilia: {
    title: "Como o cílio dobra: raios, ligações e dineína",
    organization: "LibreTexts Biology",
    url: "https://bio.libretexts.org/Bookshelves/Cell_and_Molecular_Biology/Book:_Cells_-_Molecules_and_Mechanisms_(Wong)/12:_Cytoskeleton/12.09:_Cell_Motility",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "E. V. Wong, Cells: Molecules and Mechanisms, LibreTexts.",
  },
  histAlveolus: {
    title: "Alvéolo: a célula que faz o surfactante, no microscópio eletrônico",
    organization: "Histology Guide, University of Minnesota",
    url: "https://histologyguide.com/EM-view/RD-179-alveoli/17-photo-1.html",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "T. Brelje e R. Sorenson, Histology Guide.",
  },
  umnCoronaryArteries: {
    title: "Artérias coronárias: ramos e trajeto",
    organization: "University of Minnesota, Atlas of Human Cardiac Anatomy",
    url: "https://www.vhlab.umn.edu/atlas/coronary-system-tutorial/coronary-arterial-anatomy.shtml",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "University of Minnesota, Visible Heart Laboratories.",
  },
  clevelandLad: {
    title: "Artéria interventricular anterior",
    organization: "Cleveland Clinic",
    url: "https://my.clevelandclinic.org/health/body/23985-left-anterior-descending-artery",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Cleveland Clinic, página sobre a artéria descendente anterior.",
  },
  clevelandWidowmaker: {
    title: "Entupimento da artéria interventricular anterior",
    organization: "Cleveland Clinic",
    url: "https://my.clevelandclinic.org/health/diseases/24507-widowmaker-heart-attack",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Cleveland Clinic, página sobre o infarto dessa artéria.",
  },
  teachmeCoronary: {
    title: "Vasos do coração",
    organization: "TeachMeAnatomy",
    url: "https://teachmeanatomy.info/thorax/organs/heart/heart-vasculature/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "TeachMeAnatomy, página sobre os vasos do coração.",
  },
  teachmeHeartBorders: {
    title: "Faces, bordas e sulcos do coração",
    organization: "TeachMeAnatomy",
    url: "https://teachmeanatomy.info/thorax/organs/heart/borders-sinuses-sulci/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "TeachMeAnatomy, página sobre bordas e sulcos do coração.",
  },
  saudeInfarto: {
    title: "Infarto: sinais e o que fazer",
    organization: "Ministério da Saúde",
    url: "https://www.gov.br/saude/pt-br/campanhas-da-saude/2022/infarto-agudo-do-miocardio/campanha-nacional-do-infarto-do-miocardio/folheto.pdf",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Ministério da Saúde, folheto da campanha nacional do infarto.",
  },
  statpearlsAorticArch: {
    title: "Arco da aorta e seus ramos",
    organization: "National Center for Biotechnology Information · StatPearls",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK499911/",
    reviewedAt: "2026-12-25",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "StatPearls, capítulo sobre o arco da aorta.",
  },
  teachmeKidney: {
    title: "Rins: posição, vasos e segmentos",
    organization: "TeachMeAnatomy",
    url: "https://teachmeanatomy.info/abdomen/viscera/kidney/",
    reviewedAt: "2026-12-25",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "TeachMeAnatomy, página sobre os rins.",
  },
  teachmeUreters: {
    title: "Ureteres: caminho e estreitamentos",
    organization: "TeachMeAnatomy",
    url: "https://teachmeanatomy.info/pelvis/viscera/ureters/",
    reviewedAt: "2026-12-25",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "TeachMeAnatomy, página sobre os ureteres.",
  },
  teachmeAdrenal: {
    title: "Suprarrenais: lugar, forma e hormônios",
    organization: "TeachMeAnatomy",
    url: "https://teachmeanatomy.info/abdomen/viscera/adrenal-glands/",
    reviewedAt: "2026-12-25",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "TeachMeAnatomy, página sobre as glândulas suprarrenais.",
  },
  kenhubKidney: {
    title: "Rins: vizinhos, hilo e partes",
    organization: "Kenhub",
    url: "https://www.kenhub.com/en/library/anatomy/kidneys",
    reviewedAt: "2026-12-25",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Kenhub, página sobre os rins.",
  },
  kenhubKidneyVessels: {
    title: "Rins: artérias e veias",
    organization: "Kenhub",
    url: "https://www.kenhub.com/en/library/anatomy/neurovascular-supply-of-the-kidney",
    reviewedAt: "2026-12-25",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Kenhub, página sobre os vasos dos rins.",
  },
  clevelandKidney: {
    title: "Os rins",
    organization: "Cleveland Clinic",
    url: "https://my.clevelandclinic.org/health/body/21824-kidney",
    reviewedAt: "2026-12-25",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Cleveland Clinic, página sobre os rins.",
  },
  teachmeLungs: {
    title: "Pulmões: lobos, fissuras e raiz",
    organization: "TeachMeAnatomy",
    url: "https://teachmeanatomy.info/thorax/organs/lungs/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "TeachMeAnatomy, página sobre os pulmões.",
  },
  clevelandLungs: {
    title: "Os pulmões",
    organization: "Cleveland Clinic",
    url: "https://my.clevelandclinic.org/health/body/8960-lungs",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Cleveland Clinic, página sobre os pulmões.",
  },
  teachmePleura: {
    title: "As pleuras",
    organization: "TeachMeAnatomy",
    url: "https://teachmeanatomy.info/thorax/organs/pleurae/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "TeachMeAnatomy, página sobre as pleuras.",
  },
  kenhubSegments: {
    title: "Segmentos do pulmão",
    organization: "Kenhub",
    url: "https://www.kenhub.com/en/library/anatomy/bronchopulmonary-segments",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Kenhub, página sobre os segmentos broncopulmonares.",
  },
  kenhubHilum: {
    title: "O hilo do pulmão",
    organization: "Kenhub",
    url: "https://www.kenhub.com/en/library/anatomy/hilum-of-the-lung",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Kenhub, página sobre o hilo do pulmão.",
  },
  teachmeBronchi: {
    title: "Traqueia e brônquios",
    organization: "TeachMeAnatomy",
    url: "https://teachmeanatomy.info/thorax/organs/tracheobronchial-tree/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "TeachMeAnatomy, página sobre a árvore traqueobrônquica.",
  },
  elsevierIntermedius: {
    title: "Brônquio intermediário",
    organization: "Complete Anatomy, Elsevier",
    url: "https://www.elsevier.com/resources/anatomy/respiratory-system/lower-respiratory-system/bronchus-intermedius/22762",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Elsevier, Complete Anatomy.",
  },
  clevelandUrothelium: {
    title: "Urotélio: o revestimento da bexiga",
    organization: "Cleveland Clinic",
    url: "https://my.clevelandclinic.org/health/body/22205-urothelium",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Cleveland Clinic, página sobre o urotélio.",
  },
  kclLens: {
    title: "Cristalino: a lente do olho",
    organization: "King's College London",
    url: "https://ehealth.kcl.ac.uk/tel/ophthalmology/content/unit-07/01-cataract/01-anatomy.html",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "King's College London, curso de oftalmologia.",
  },
  digitalHistologyEar: {
    title: "Ouvido médio e tuba auditiva",
    organization: "Digital Histology",
    url: "https://digitalhistology.org/?p=13642",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Digital Histology, digitalhistology.org.",
  },
  siuMale: {
    title: "Atlas de histologia: sistema genital masculino",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/mguide.htm",
    reviewedAt: "2026-12-23",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  openstaxBone: {
    title: "Estrutura do osso",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/6-3-bone-structure",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxEpithelium: {
    title: "Tecido epitelial",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/4-2-epithelial-tissue",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxConnective: {
    title: "Tecido conjuntivo: sustenta e protege",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/4-3-connective-tissue-supports-and-protects",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxVessels: {
    title: "Estrutura e função dos vasos sanguíneos",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-1-structure-and-function-of-blood-vessels",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxSynapse: {
    title: "Comunicação entre neurônios",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/12-5-communication-between-neurons",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxActionPotential: {
    title: "O potencial de ação",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/12-4-the-action-potential",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxCardiacTissue: {
    title: "Tecido muscular cardíaco",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/10-7-cardiac-muscle-tissue",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxSmoothMuscle: {
    title: "Músculo liso",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/10-8-smooth-muscle",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxDigestiveWall: {
    title: "Visão geral do sistema digestório",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-1-overview-of-the-digestive-system",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxMembrane: {
    title: "A membrana da célula",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/3-1-the-cell-membrane",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxNucleus: {
    title: "O núcleo e a replicação do DNA",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/3-3-the-nucleus-and-dna-replication",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxProteins: {
    title: "Síntese de proteínas",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/3-4-protein-synthesis",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxAtoms: {
    title: "Elementos e átomos",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/2-1-elements-and-atoms-the-building-blocks-of-matter",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxBonds: {
    title: "Ligações químicas",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/2-2-chemical-bonds",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxInorganic: {
    title: "Compostos inorgânicos: água, sais e ácidos",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/2-4-inorganic-compounds-essential-to-human-functioning",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxOrganic: {
    title: "Compostos orgânicos do corpo",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/2-5-organic-compounds-essential-to-human-functioning",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxJoints: {
    title: "Articulações sinoviais",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/9-4-synovial-joints",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxPituitary: {
    title: "Hipófise e hipotálamo",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-3-the-pituitary-gland-and-hypothalamus",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxThyroid: {
    title: "Glândula tireoide",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-4-the-thyroid-gland",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxParathyroid: {
    title: "Glândulas paratireoides",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-5-the-parathyroid-glands",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxAdrenal: {
    title: "Glândulas suprarrenais",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-6-the-adrenal-glands",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxPineal: {
    title: "Glândula pineal",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-7-the-pineal-gland",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxTestis: {
    title: "Sistema reprodutor testicular",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/27-1-anatomy-and-physiology-of-the-testicular-reproductive-system",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxGlycogen: {
    title: "Metabolismo dos carboidratos",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/24-2-carbohydrate-metabolism",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxAtomSize: {
    title: "Estrutura do átomo",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/chemistry-2e/pages/2-3-atomic-structure-and-symbolism",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxSkinAccessories: {
    title: "Estruturas acessórias da pele",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/5-2-accessory-structures-of-the-skin",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxSurfaceAnatomy: {
    title: "Regiões do corpo humano",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/1-6-anatomical-terminology",
    reviewedAt: "2026-08-26",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxSkeleton: {
    title: "Funções do sistema esquelético",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/6-1-the-functions-of-the-skeletal-system",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxSkull: {
    title: "O crânio e o osso hioide",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-2-the-skull",
    reviewedAt: "2026-08-26",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxMuscle: {
    title: "Músculo esquelético",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/10-2-skeletal-muscle",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxAxialMuscles: {
    title: "Músculos axiais da cabeça, pescoço, dorso, abdome e tórax",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-3-axial-muscles-of-the-head-neck-and-back",
    reviewedAt: "2026-08-26",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxAppendicularMuscles: {
    title: "Músculos dos membros superiores e inferiores",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs",
    reviewedAt: "2026-08-26",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxCns: {
    title: "Sistema nervoso central",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-2-the-central-nervous-system",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxPns: {
    title: "Sistema nervoso periférico",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-4-the-peripheral-nervous-system",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxCranialNerves: {
    title: "Os doze pares de nervos cranianos",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/16-3-the-cranial-nerve-exam",
    reviewedAt: "2026-08-26",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxHeart: {
    title: "Anatomia do coração",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  nihHraHeart3D: {
    title: "Órgão de referência em 3D: coração, corpo feminino (v1.2)",
    organization: "Human Reference Atlas / NIH 3D",
    url: "https://3d.nih.gov/entries/3DPX-020966",
    reviewedAt: "2026-08-28",
    license: "CC BY 4.0",
    attribution: "Kristen Browne; Heidi Schlehlein. 2022. 3D Reference Organ for Heart, Female v1.2. https://doi.org/10.48539/HBM384.VWVH.465.",
  },
  nihHraBrain3D: {
    title: "Órgão de referência em 3D: cérebro, corpo feminino (v1.3)",
    organization: "Human Reference Atlas / NIH 3D",
    url: "https://3d.nih.gov/entries/3DPX-020959",
    reviewedAt: "2026-08-28",
    license: "CC BY 4.0",
    attribution: "Kristen Browne; Heidi Schlehlein. 2023. 3D Reference Organ for Brain, Female v1.3. https://doi.org/10.48539/HBM425.NDKM.969.",
  },
  nihHraLung3D: {
    title: "Órgão de referência em 3D: pulmão, corpo feminino (v1.3)",
    organization: "Human Reference Atlas / NIH 3D",
    url: "https://3d.nih.gov/entries/3DPX-020974",
    reviewedAt: "2026-08-28",
    license: "CC BY 4.0",
    attribution: "Kristen Browne; Heidi Schlehlein. 2023. 3D Reference Organ for Lung, Female v1.3. https://doi.org/10.48539/HBM794.PKQV.978.",
  },
  nihHraLiver3D: {
    title: "Órgão de referência em 3D: fígado, corpo feminino (v1.1)",
    organization: "Human Reference Atlas / NIH 3D",
    url: "https://3d.nih.gov/entries/3DPX-020973",
    reviewedAt: "2026-08-28",
    license: "CC BY 4.0",
    attribution: "Kristen Browne. 2021. 3D Reference Organ for Liver, Female v1.1. https://doi.org/10.48539/HBM798.JZZM.649.",
  },
  nihHraKidney3D: {
    title: "Órgãos de referência em 3D: rins esquerdo e direito, corpo feminino (v1.2)",
    organization: "Human Reference Atlas / NIH 3D",
    url: "https://3d.nih.gov/entries/3DPX-020967",
    reviewedAt: "2026-08-28",
    license: "CC BY 4.0",
    attribution: "Kristen Browne; Heidi Schlehlein. 2022. 3D Reference Organs for Kidney, Female, Left and Right v1.2. https://doi.org/10.48539/HBM898.QGVV.734; https://doi.org/10.48539/HBM487.ZGCW.688.",
  },
  openstaxCardiacCycle: {
    title: "Ciclo cardíaco",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-3-cardiac-cycle",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  ahaAcs2025: {
    title: "Diretriz para o cuidado de pessoas com síndrome coronariana aguda",
    organization: "American Heart Association / American College of Cardiology",
    url: "https://professional.heart.org/en/guidelines-statements/2025-accahaacepnaemspscai-guideline-for-the-management-of-patients-with-acutecir0000000000001309",
    reviewedAt: "2026-08-28",
  },
  ahaHeartAttackDiagnosis: {
    title: "Como se descobre um infarto",
    organization: "American Heart Association",
    url: "https://www.heart.org/en/health-topics/heart-attack/diagnosing-a-heart-attack",
    reviewedAt: "2026-08-28",
  },
  ahaChestPain2021: {
    title: "Diretriz de dor no peito: os pontos principais",
    organization: "American Heart Association / American College of Cardiology",
    url: "https://professional.heart.org/en/science-news/2021-guideline-for-the-evaluation-and-diagnosis-of-chest-pain/top-things-to-know",
    reviewedAt: "2026-08-28",
  },
  openstaxMuscleContraction: {
    title: "Contração e relaxamento da fibra muscular",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/10-3-muscle-fiber-contraction-and-relaxation",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxCirculation: {
    title: "Vias circulatórias",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxRespiratory: {
    title: "Trocas gasosas",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-4-gas-exchange",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxRespiratoryAnatomy: {
    title: "Órgãos e estruturas do sistema respiratório",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-1-organs-and-structures-of-the-respiratory-system",
    reviewedAt: "2026-08-26",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxLungs: {
    title: "Os pulmões",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-2-the-lungs",
    reviewedAt: "2026-12-21",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxTubules: {
    title: "Reabsorção tubular",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-6-tubular-reabsorption",
    reviewedAt: "2026-12-21",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxDigestive: {
    title: "Processos e regulação do sistema digestório",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-2-digestive-system-processes-and-regulation",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  ncbiSalivaryGlands: {
    title: "Anatomia das glândulas salivares",
    organization: "National Center for Biotechnology Information",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK538325/",
    reviewedAt: "2026-08-26",
  },
  openstaxKidney: {
    title: "Anatomia microscópica do rim",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-4-microscopic-anatomy-of-the-kidney",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxCardiacMuscle: {
    title: "Músculo cardíaco e atividade elétrica",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-2-cardiac-muscle-and-electrical-activity",
    reviewedAt: "2026-12-21",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxLiver: {
    title: "Fígado, pâncreas e vesícula biliar",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder",
    reviewedAt: "2026-12-21",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxNervousTissue: {
    title: "Tecido nervoso",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/12-2-nervous-tissue",
    reviewedAt: "2026-12-21",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxUrineTransport: {
    title: "Anatomia do transporte da urina",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-2-gross-anatomy-of-urine-transport",
    reviewedAt: "2026-12-21",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  uspInstrumental: {
    title: "Instrumental cirúrgico (Moriya, Vicente e Tazima, 2011)",
    organization: "Medicina (Ribeirão Preto), FMRP-USP",
    url: "https://revistas.usp.br/rmrp/article/download/47319/51055/57095",
    reviewedAt: "2026-12-21",
  },
  openstaxUrine: {
    title: "Características físicas da urina",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-1-physical-characteristics-of-urine",
    reviewedAt: "2026-12-21",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxBreathing: {
    title: "O processo da respiração",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-3-the-process-of-breathing",
    reviewedAt: "2026-12-21",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxCnsCirculation: {
    title: "Circulação e sistema nervoso central",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/13-3-circulation-and-the-central-nervous-system",
    reviewedAt: "2026-12-21",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxCirculatoryPathways: {
    title: "Vias da circulação",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/20-5-circulatory-pathways",
    reviewedAt: "2026-12-21",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxPhysicsEye: {
    title: "Física do olho",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/college-physics-2e/pages/26-1-physics-of-the-eye",
    reviewedAt: "2026-12-21",
    license: "CC BY 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxIntestines: {
    title: "Intestinos delgado e grosso",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines",
    reviewedAt: "2026-12-21",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxKidneyAnatomy: {
    title: "Anatomia macroscópica do rim",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-3-gross-anatomy-of-the-kidney",
    reviewedAt: "2026-12-21",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxOrganelles: {
    title: "Citoplasma e organelas",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/3-2-the-cytoplasm-and-cellular-organelles",
    reviewedAt: "2026-12-21",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxEsophagus: {
    title: "Boca, faringe e esôfago",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-3-the-mouth-pharynx-and-esophagus",
    reviewedAt: "2026-12-21",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxStomach: {
    title: "Estômago",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-4-the-stomach",
    reviewedAt: "2026-12-21",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxLeukocytes: {
    title: "Leucócitos e plaquetas",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/18-4-leukocytes-and-platelets",
    reviewedAt: "2026-12-21",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxCellDivision: {
    title: "Crescimento e divisão celular",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/3-5-cell-growth-and-division",
    reviewedAt: "2026-12-21",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  aortaReview: {
    title: "Mecânica da aorta abdominal humana e dos aneurismas",
    organization: "National Library of Medicine, PubMed Central",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3294195/",
    reviewedAt: "2026-12-25",
  },
  statpearlsSpleen: {
    title: "StatPearls · Como o baço funciona",
    organization: "National Center for Biotechnology Information",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK537307/",
    reviewedAt: "2026-12-25",
  },
  statpearlsLung: {
    title: "StatPearls · Histologia do pulmão",
    organization: "National Center for Biotechnology Information",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK534789/",
    reviewedAt: "2026-12-25",
  },
  statpearlsPeritoneum: {
    title: "StatPearls · O peritônio e suas dobras",
    organization: "National Center for Biotechnology Information",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK534788/",
    reviewedAt: "2026-12-25",
  },
  statpearlsSwallowing: {
    title: "StatPearls · Anatomia da deglutição",
    organization: "National Center for Biotechnology Information",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK554405/",
    reviewedAt: "2026-12-25",
  },
  statpearlsLaryngopharynx: {
    title: "StatPearls · Anatomia da laringofaringe",
    organization: "National Center for Biotechnology Information",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK549913/",
    reviewedAt: "2026-12-25",
  },
  upperSphincterReview: {
    title: "Esfíncter esofágico superior: anatomia e função",
    organization: "Annals of Esophagus",
    url: "https://aoe.amegroups.org/article/view/6432/html",
    reviewedAt: "2026-12-25",
  },
  statpearlsBronchi: {
    title: "StatPearls · Anatomia do tórax: brônquios",
    organization: "National Center for Biotechnology Information",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK537353/",
    reviewedAt: "2026-12-21",
  },
  statpearlsCardiacExam: {
    title: "StatPearls · Exame do coração",
    organization: "National Center for Biotechnology Information",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK553078/",
    reviewedAt: "2026-12-25",
  },
  grayMaleUrethra: {
    title: "Anatomia de Gray (1918) · Uretra masculina",
    organization: "Theodora.com",
    url: "https://www.theodora.com/anatomy/the_male_urethra.html",
    reviewedAt: "2026-12-25",
  },
  statpearlsCystoscopy: {
    title: "StatPearls · Cistoscopia",
    organization: "National Center for Biotechnology Information",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK493180/",
    reviewedAt: "2026-12-21",
  },
  openstaxEndocrine: {
    title: "Sistema endócrino — revisão do capítulo",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/17-chapter-review",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxImmune: {
    title: "Anatomia dos sistemas linfático e imune",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxSenses: {
    title: "Percepção sensorial",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/14-1-sensory-perception",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxReproductive: {
    title: "Sistema reprodutor — revisão do capítulo",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/27-chapter-review",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxFetal: {
    title: "Desenvolvimento fetal — Anatomia e Fisiologia 2e",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/28-3-fetal-development",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxEmbryonic: {
    title: "Desenvolvimento embrionário — Anatomia e Fisiologia 2e",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/28-2-embryonic-development",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxInfancy: {
    title: "Desenvolvimento físico de bebês e crianças pequenas",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/lifespan-development/pages/3-1-physical-development-in-infants-and-toddlers",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxChildhood: {
    title: "Saúde física e crescimento na primeira infância",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/lifespan-development/pages/5-1-physical-health-and-growth-in-early-childhood",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxAdolescence: {
    title: "Crescimento e desenvolvimento físico na adolescência",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/lifespan-development/pages/9-1-physical-growth-and-development-in-adolescence",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxEarlyAdult: {
    title: "Saúde física e crescimento no início da vida adulta",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/lifespan-development/pages/11-2-physical-health-and-growth-in-early-adulthood",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxMiddleAdult: {
    title: "Desenvolvimento físico na meia-idade",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/lifespan-development/pages/13-1-physical-development-in-middle-adulthood",
    reviewedAt: "2026-08-25",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxLateAdult: {
    title: "Envelhecimento físico na vida adulta tardia",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/lifespan-development/pages/15-1-physical-aging-in-late-adulthood",
    reviewedAt: "2026-08-25",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxBlood: {
    title: "Sangue: visão geral — Anatomia e Fisiologia 2e",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/18-1-an-overview-of-blood",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  statpearlsAqueduct: {
    title: "Neuroanatomia: aqueduto cerebral",
    organization: "StatPearls",
    url: "https://www.statpearls.com/point-of-care/43039",
    reviewedAt: "2026-12-23",
    license: "CC BY-NC-ND 4.0",
    attribution: "StatPearls Publishing.",
  },
  openstaxErythrocytes: {
    title: "Eritrócitos — Anatomia e Fisiologia 2e",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/18-3-erythrocytes",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  nhlbiAnemiaDiagnosis: {
    title: "Anemia — diagnóstico",
    organization: "National Heart, Lung, and Blood Institute / NIH",
    url: "https://www.nhlbi.nih.gov/health/anemia/diagnosis",
    reviewedAt: "2026-08-24",
  },
  ncbiAnemia: {
    title: "Anemia",
    organization: "NCBI Bookshelf / StatPearls",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK499994/",
    reviewedAt: "2026-08-24",
  },
  ncbiFertilization: {
    title: "Embriologia — fecundação",
    organization: "NCBI Bookshelf / StatPearls",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK542186/",
    reviewedAt: "2026-08-24",
  },
  ncbiGastrulation: {
    title: "Embriologia — gastrulação",
    organization: "NCBI Bookshelf / StatPearls",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK554394/",
    reviewedAt: "2026-08-24",
  },
  ncbiEmbryology: {
    title: "Embriologia — semanas 6 a 8",
    organization: "NCBI Bookshelf / StatPearls",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK563181/",
    reviewedAt: "2026-08-24",
  },
  openAnatomy: {
    title: "Projeto Open Anatomy",
    organization: "Brigham and Women's Hospital / NIH-supported research",
    url: "https://www.openanatomy.org/atlas-pages/",
    reviewedAt: "2026-08-24",
    attribution: "Licença e atribuição variam por atlas; consulte a página de cada conjunto antes de reutilizar imagens.",
  },
  zAnatomy3D: {
    title: "Z-Anatomy — atlas humano 3D aberto",
    organization: "Z-Anatomy / BodyParts3D",
    url: "https://github.com/Z-Anatomy/Models-of-human-anatomy",
    reviewedAt: "2026-08-28",
    license: "CC BY-SA 4.0",
    attribution: "Exportação web direta do Startup.blend oficial do Z-Anatomy. Conversão, segmentação, compressão Draco e exclusões de componentes com licença não comercial estão documentadas no arquivo de atribuição do projeto.",
  },
  zAnatomySystems3D: {
    title: "Z-Anatomy / BodyParts3D — sistemas anatômicos completos para web",
    organization: "Z-Anatomy, BodyParts3D e Dr. Murat Altun",
    url: "https://github.com/DrMuratAltun/anatomi-simulatoru",
    reviewedAt: "2026-08-24",
    license: "CC BY-SA 4.0",
    attribution: "Malhas derivadas de Z-Anatomy/BodyParts3D e convertidas em sistemas web pelo projeto Anatomi Simülatörü. Alterações de integração, catálogo em português, materiais e seleção são documentadas no arquivo de atribuição local.",
  },
  zAnatomyOrgan3D: {
    title: "Z-Anatomy / BodyParts3D — modelos isolados de órgãos",
    organization: "Z-Anatomy, BodyParts3D e FSichi anatomy-atlas",
    url: "https://github.com/FSichi/anatomy-atlas",
    reviewedAt: "2026-08-24",
    license: "CC BY-SA 4.0",
    attribution: "Malhas de órgãos derivadas de Z-Anatomy/BodyParts3D e otimizadas para web pelo projeto anatomy-atlas. Integração e alterações visuais estão descritas na atribuição local.",
  },
  bodyParts3D: {
    title: "BodyParts3D 3.0 — superfície corporal e órgãos",
    organization: "Database Center for Life Science (DBCLS)",
    url: "https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html",
    reviewedAt: "2026-08-24",
    license: "CC BY-SA 2.1 Japan",
    attribution: "BodyParts3D © Database Center for Life Science. Conversão web derivada do espelho de Kevin-Mattheus-Moerman e do projeto human-body-simulator.",
  },
  openstaxAssessment: {
    title: "Avaliação geral — instrumentos utilizados",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/clinical-nursing-skills/pages/15-1-performing-a-general-survey",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxVitalSigns: {
    title: "Sinais vitais — habilidades clínicas de enfermagem",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/clinical-nursing-skills/pages/15-3-vital-signs",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxInterview: {
    title: "Coleta e documentação de dados — histórico de saúde completo",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/clinical-nursing-skills/pages/4-2-data-collection-and-documentation",
    reviewedAt: "2026-08-25",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxPhysicalAssessment: {
    title: "Avaliação física — habilidades clínicas de enfermagem",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/clinical-nursing-skills/pages/27-2-physical-assessment",
    reviewedAt: "2026-08-25",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  ncbiClinicalMethods: {
    title: "Métodos clínicos: história, exame físico e exames laboratoriais",
    organization: "NCBI Bookshelf / Butterworths",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK458/",
    reviewedAt: "2026-08-25",
  },
  ncbiMedicalInterview: {
    title: "Entrevista médica",
    organization: "NCBI Bookshelf / Butterworths",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK349/",
    reviewedAt: "2026-08-25",
  },
  ncbiChestExam: {
    title: "Exame do tórax",
    organization: "NCBI Bookshelf / Butterworths",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK368/",
    reviewedAt: "2026-08-25",
  },
  ncbiDataAnalysis: {
    title: "Coleta e análise de dados: fazer e pensar",
    organization: "NCBI Bookshelf / Butterworths",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK353/",
    reviewedAt: "2026-08-25",
  },
  namDiagnosticProcess: {
    title: "Aprimorando o diagnóstico em saúde",
    organization: "National Academies of Sciences, Engineering, and Medicine",
    url: "https://nap.nationalacademies.org/catalog/21794/improving-diagnosis-in-health-care",
    reviewedAt: "2026-08-25",
  },
  anvisaHandHygiene: {
    title: "Protocolo para a prática de higiene das mãos em serviços de saúde",
    organization: "Ministério da Saúde / Anvisa / Fiocruz",
    url: "https://www.gov.br/anvisa/pt-br/centraisdeconteudo/publicacoes/servicosdesaude/publicacoes/protocolo-de-higiene-das-maos",
    reviewedAt: "2026-08-25",
  },
  cfmMedicalRecord: {
    title: "Prontuário médico: documento legal, sigiloso e científico",
    organization: "Conselho Federal de Medicina",
    url: "https://sistemas.cfm.org.br/normas/visualizar/despachos/BR/2023/460",
    reviewedAt: "2026-08-25",
  },
  cfmEthics: {
    title: "Código de Ética Médica — Resolução CFM nº 2.217/2018",
    organization: "Conselho Federal de Medicina",
    url: "https://sistemas.cfm.org.br/normas/visualizar/resolucoes/BR/2018/2217",
    reviewedAt: "2026-08-25",
  },
  openstaxEarAssessment: {
    title: "Orelhas — otoscopia e testes de Weber e Rinne",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/clinical-nursing-skills/pages/22-3-ears",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  openstaxNeuroAssessment: {
    title: "Avaliação física — reflexo tendíneo profundo",
    organization: "OpenStax, Rice University",
    url: "https://openstax.org/books/clinical-nursing-skills/pages/26-2-physical-assessment",
    reviewedAt: "2026-08-24",
    license: "CC BY-NC-SA 4.0",
    attribution: "Access for free at openstax.org.",
  },
  whoMedicalDevices: {
    title: "Dispositivos médicos",
    organization: "World Health Organization",
    url: "https://www.who.int/health-topics/medical-devices",
    reviewedAt: "2026-08-24",
  },
  cdcInjectionSafety: {
    title: "Práticas seguras de injeção e sua saúde",
    organization: "Centers for Disease Control and Prevention",
    url: "https://www.cdc.gov/injection-safety/hcp/clinical-guidance/index.html",
    reviewedAt: "2026-08-24",
  },
  fdaAed: {
    title: "Como desfibriladores externos automáticos podem restabelecer o ritmo cardíaco",
    organization: "U.S. Food and Drug Administration",
    url: "https://www.fda.gov/consumers/consumer-updates/how-aeds-public-places-can-restart-hearts",
    reviewedAt: "2026-08-24",
  },
  whoSafety: {
    title: "Guia curricular de segurança do paciente",
    organization: "World Health Organization",
    url: "https://www.who.int/publications/i/item/9789241501958",
    reviewedAt: "2026-08-24",
  },
  niceMajorTrauma: {
    title: "Trauma maior: avaliação e manejo inicial (NG39)",
    organization: "National Institute for Health and Care Excellence",
    url: "https://www.nice.org.uk/guidance/ng39/chapter/recommendations",
    reviewedAt: "2026-08-24",
  },
  niceComplexFracture: {
    title: "Fraturas complexas: avaliação e manejo (NG37)",
    organization: "National Institute for Health and Care Excellence",
    url: "https://www.nice.org.uk/guidance/ng37/chapter/recommendations",
    reviewedAt: "2026-08-24",
  },
  niceDiabeticFoot: {
    title: "Problemas do pé diabético: prevenção e manejo (NG19)",
    organization: "National Institute for Health and Care Excellence",
    url: "https://www.nice.org.uk/guidance/ng19/chapter/Recommendations",
    reviewedAt: "2026-08-24",
  },
  niceMeningococcal: {
    title: "Meningite bacteriana e doença meningocócica (NG240)",
    organization: "National Institute for Health and Care Excellence",
    url: "https://www.nice.org.uk/guidance/ng240/chapter/Recommendations",
    reviewedAt: "2026-08-24",
  },
  cdcMeningococcal: {
    title: "Doença meningocócica — apresentação clínica",
    organization: "Centers for Disease Control and Prevention",
    url: "https://www.cdc.gov/yellow-book/hcp/travel-associated-infections-diseases/meningococcal-disease.html",
    reviewedAt: "2026-08-24",
  },
  seerOvaries: {
    title: "Ovários: forma, folículos e ciclo",
    organization: "National Cancer Institute (EUA)",
    url: "https://training.seer.cancer.gov/anatomy/reproductive/female/ovaries.html",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "National Cancer Institute, módulo de treinamento SEER sobre os ovários.",
  },
  siuOvary: {
    title: "Atlas de histologia: ovário",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/ovary.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  leedsFollicle: {
    title: "Folículo do ovário ao microscópio",
    organization: "University of Leeds",
    url: "https://histology.leeds.ac.uk/home/female/frs_ovarian_fol/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "University of Leeds, guia de histologia, página sobre os folículos.",
  },
  leedsArteries: {
    title: "Artérias ao microscópio",
    organization: "University of Leeds",
    url: "https://histology.leeds.ac.uk/home/circulatory/arteries/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "University of Leeds, guia de histologia, página sobre as artérias.",
  },
  clinicCapillaries: {
    title: "Capilares contínuos",
    organization: "Cleveland Clinic",
    url: "https://my.clevelandclinic.org/health/body/21788-continuous-capillaries",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Cleveland Clinic, página sobre os capilares.",
  },
  mdpiOsteocyte: {
    title: "Osteócitos e os túneis que os ligam",
    organization: "International Journal of Molecular Sciences (MDPI)",
    url: "https://www.mdpi.com/1422-0067/23/8/4373",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Revisão de acesso aberto sobre os osteócitos, International Journal of Molecular Sciences, 2022.",
  },
  medlineMitoDna: {
    title: "DNA da mitocôndria",
    organization: "MedlinePlus Genetics (EUA)",
    url: "https://medlineplus.gov/genetics/chromosome/mitochondrial-dna/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "MedlinePlus Genetics, National Library of Medicine.",
  },
  nigmsEgg: {
    title: "Óvulo humano ao microscópio",
    organization: "National Institute of General Medical Sciences (EUA)",
    url: "https://nigms.nih.gov/image-gallery/1339",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "National Institute of General Medical Sciences, galeria de imagens.",
  },
  nhgriMeiosis: {
    title: "Meiose: óvulo e espermatozoide com metade dos cromossomos",
    organization: "National Human Genome Research Institute (EUA)",
    url: "https://www.genome.gov/genetics-glossary/Meiosis",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "National Human Genome Research Institute, glossário de genética.",
  },
  teachmeTubes: {
    title: "Tubas uterinas",
    organization: "TeachMeAnatomy",
    url: "https://teachmeanatomy.info/pelvis/female-reproductive-tract/fallopian-tubes/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "TeachMeAnatomy, página sobre as tubas uterinas.",
  },
  siuOviduct: {
    title: "Atlas de histologia: tuba uterina",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/oviduct.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  teachmeUterus: {
    title: "Útero: partes e camadas",
    organization: "TeachMeAnatomy",
    url: "https://teachmeanatomy.info/pelvis/female-reproductive-tract/uterus/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "TeachMeAnatomy, página sobre o útero.",
  },
  siuUterus: {
    title: "Atlas de histologia: útero",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/uterus.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  teachmeCervix: {
    title: "Colo do útero",
    organization: "TeachMeAnatomy",
    url: "https://teachmeanatomy.info/pelvis/female-reproductive-tract/cervix/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "TeachMeAnatomy, página sobre o colo do útero.",
  },
  siuCervix: {
    title: "Atlas de histologia: colo do útero e vagina",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/cervix.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  teachmeVagina: {
    title: "Vagina",
    organization: "TeachMeAnatomy",
    url: "https://teachmeanatomy.info/pelvis/female-reproductive-tract/vagina/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "TeachMeAnatomy, página sobre a vagina.",
  },
  seerBreast: {
    title: "Mama: lobos, ductos e leite",
    organization: "National Cancer Institute (EUA)",
    url: "https://training.seer.cancer.gov/anatomy/reproductive/female/glands.html",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "National Cancer Institute, módulo de treinamento SEER sobre a mama.",
  },
  siuMammary: {
    title: "Atlas de histologia: mama",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/mammary.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  clevelandClitoris: {
    title: "Clitóris",
    organization: "Cleveland Clinic",
    url: "https://my.clevelandclinic.org/health/body/22823-clitoris",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Cleveland Clinic, página sobre o clitóris.",
  },
  clevelandPlacenta: {
    title: "Placenta",
    organization: "Cleveland Clinic",
    url: "https://my.clevelandclinic.org/health/body/22337-placenta",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Cleveland Clinic, página sobre a placenta.",
  },
  siuPlacenta: {
    title: "Atlas de histologia: placenta",
    organization: "SIU School of Medicine",
    url: "https://histology.siu.edu/erg/placenta.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "SIU School of Medicine, histology.siu.edu.",
  },
  columbiaPlacenta: {
    title: "Placenta ao microscópio",
    organization: "Columbia University",
    url: "https://histologylab.ctl.columbia.edu/lab15/placenta/",
    reviewedAt: "2026-12-24",
    license: "CC BY-SA 4.0",
    attribution: "Columbia University, manual de histologia, laboratório 15.",
  },
  digitalPlacenta: {
    title: "Vilosidades da placenta ao microscópio",
    organization: "Digital Histology · Virginia Commonwealth University",
    url: "https://digitalhistology.org/organs-systems/reproductive/female/placenta/placenta-8/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Digital Histology, página sobre a placenta no fim da gravidez.",
  },
  clevelandCord: {
    title: "Cordão umbilical",
    organization: "Cleveland Clinic",
    url: "https://my.clevelandclinic.org/health/body/umbilical-cord",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Cleveland Clinic, página sobre o cordão umbilical.",
  },
  mdpiCord: {
    title: "Geleia de Wharton e os vasos do cordão",
    organization: "Medical Sciences (MDPI)",
    url: "https://www.mdpi.com/2076-3271/13/4/215",
    reviewedAt: "2026-12-24",
    license: "CC BY 4.0",
    attribution: "Butureanu e colaboradores, revisão de 2025 na revista Medical Sciences.",
  },
  clevelandAmnion: {
    title: "Âmnio",
    organization: "Cleveland Clinic",
    url: "https://my.clevelandclinic.org/health/body/amniotic-membrane",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Cleveland Clinic, página sobre a membrana amniótica.",
  },
  clevelandLymph: {
    title: "Sistema linfático e a linfa",
    organization: "Cleveland Clinic",
    url: "https://my.clevelandclinic.org/health/body/21199-lymphatic-system",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Cleveland Clinic, página sobre o sistema linfático.",
  },
  seerNodes: {
    title: "Linfonodos",
    organization: "National Cancer Institute (EUA)",
    url: "https://training.seer.cancer.gov/anatomy/lymphatic/components/nodes.html",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "National Cancer Institute, módulo de treinamento SEER sobre os linfonodos.",
  },
  columbiaNodes: {
    title: "Linfonodo ao microscópio",
    organization: "Columbia University",
    url: "https://histologylab.ctl.columbia.edu/lab08/lymph-nodes",
    reviewedAt: "2026-12-24",
    license: "CC BY-SA 4.0",
    attribution: "Columbia University, manual de histologia, laboratório 8.",
  },
  leedsNodes: {
    title: "Linfonodo: onde as células de defesa se multiplicam",
    organization: "University of Leeds",
    url: "https://histology.leeds.ac.uk/home/lymphoid/lymphnodes/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "University of Leeds, guia de histologia, página sobre os linfonodos.",
  },
  seerTonsils: {
    title: "Tonsilas",
    organization: "National Cancer Institute (EUA)",
    url: "https://training.seer.cancer.gov/anatomy/lymphatic/components/tonsils.html",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "National Cancer Institute, módulo de treinamento SEER sobre as tonsilas.",
  },
  columbiaTonsils: {
    title: "Tonsilas ao microscópio",
    organization: "Columbia University",
    url: "https://histologylab.ctl.columbia.edu/lab08/tonsils",
    reviewedAt: "2026-12-24",
    license: "CC BY-SA 4.0",
    attribution: "Columbia University, manual de histologia, laboratório 8.",
  },
  teachmeSpine: {
    title: "Coluna vertebral e discos",
    organization: "TeachMeAnatomy",
    url: "https://teachmeanatomy.info/back/bones/vertebral-column/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "TeachMeAnatomy, página sobre a coluna vertebral.",
  },
  kenhubDiscs: {
    title: "Discos da coluna: anel, gel e placas",
    organization: "Kenhub",
    url: "https://www.kenhub.com/en/library/anatomy/the-intervertebral-discs",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "Kenhub, página sobre os discos intervertebrais.",
  },
  teachmeBile: {
    title: "Vesícula, ductos da bile e o esfíncter da ampola",
    organization: "TeachMeAnatomy",
    url: "https://teachmeanatomy.info/abdomen/viscera/gallbladder/",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "TeachMeAnatomy, página sobre a vesícula e as vias da bile.",
  },
  ucsbFetalHemoglobin: {
    title: "Hemoglobina do bebê antes de nascer",
    organization: "University of California, Santa Barbara",
    url: "https://biosci.mcdb.ucsb.edu/biochemistry/tw-hbn/hbf/hbf-overview.htm",
    reviewedAt: "2026-12-24",
    license: "Página aberta para consulta; texto do Flora",
    attribution: "University of California, Santa Barbara, página sobre a hemoglobina fetal.",
  },
};

export const bodyLayers: Array<{ id: BodyLayer; label: string; description: string; color: string }> = [
  { id: "surface", label: "Superfície", description: "O corpo visto por fora", color: "#d9b89c" },
  { id: "muscular", label: "Músculos", description: "O que move o corpo", color: "#b86158" },
  { id: "skeletal", label: "Esqueleto", description: "O que sustenta e protege", color: "#d7cfb6" },
  { id: "vascular", label: "Vasos", description: "Artérias e veias", color: "#5d83a8" },
  { id: "nervous", label: "Nervos", description: "Cérebro, medula espinal e nervos", color: "#d7a947" },
  { id: "organs", label: "Órgãos", description: "Órgãos e glândulas", color: "#8b6b83" },
];

/** Referências de escala: a contagem do atlas é editorial, não um total do corpo. */
export const atlasCoverageByLayer: Record<BodyLayer, AtlasCoverageReference> = {
  surface: {
    humanReference: "Não existe um número único de regiões na superfície do corpo.",
    catalogNote: "Depende de quanto se divide. Aqui estão as regiões e os pontos mais usados para se localizar.",
    sourceIds: ["openstaxSurfaceAnatomy", "humanReferenceAtlas"],
  },
  muscular: {
    humanReference: "O corpo humano tem mais de 600 músculos.",
    catalogNote: "Aqui estão os principais. Um músculo que existe dos dois lados conta uma vez só.",
    sourceIds: ["nihMuscleCount", "openstaxAxialMuscles", "openstaxAppendicularMuscles"],
  },
  skeletal: {
    humanReference: "O esqueleto de um adulto costuma ter 206 ossos.",
    catalogNote: "Aqui, um osso que existe dos dois lados conta uma vez só. Por isso o número é menor.",
    sourceIds: ["openstaxSkeletonCount", "openstaxSkull"],
  },
  vascular: {
    humanReference: "Não existe um número único de vasos sanguíneos.",
    catalogNote: "Eles se dividem até ficarem microscópicos. Aqui estão os troncos e os ramos principais.",
    sourceIds: ["openstaxCirculation", "humanReferenceAtlas"],
  },
  nervous: {
    humanReference: "São 12 pares de nervos cranianos e 31 pares de nervos espinais, mais os ramos.",
    catalogNote: "Esta camada também mostra o encéfalo, a medula espinal e as redes de nervos (plexos).",
    sourceIds: ["openstaxNerveCount", "openstaxCranialNerves", "openstaxCns"],
  },
  organs: {
    humanReference: "O corpo costuma ser dividido em 11 sistemas, mas não há consenso sobre o número exato de órgãos.",
    catalogNote: "Aqui estão órgãos inteiros, partes de órgãos, glândulas e sentidos.",
    sourceIds: ["ncbiBodyOrganization", "pubmedOrganDefinition", "ncbiSalivaryGlands"],
  },
};

export const medicineLevelProfiles: Record<MedicineLevel, MedicineLevelProfile> = {
  Iniciante: {
    title: "Primeiros nomes",
    focus: "Nome, lugar e para que serve",
    homeDescription: "Comece pelas partes mais conhecidas e ligue cada nome ao que ela faz.",
    atlasDescription: "Veja o nome, onde fica e para que serve.",
    practiceDescription: "Você vê a região, a camada e a primeira letra do nome.",
    questionDescription: "Só questões do nível Iniciante.",
    clinicalInstruction: "Separe os dados principais e conte, com suas palavras, o que está acontecendo no corpo.",
    cycle: ["Conhecer as partes principais", "Aprender nomes e lugares", "Identificar com dicas", "Responder questões simples", "Rever os erros"],
  },
  "Ciclo básico": {
    title: "Como o corpo funciona",
    focus: "Anatomia, tecidos e funcionamento",
    homeDescription: "Ligue cada parte ao seu tecido e ao seu funcionamento. É a base para a clínica.",
    atlasDescription: "Além do nome e do lugar, veja o nome em latim e o que fica perto.",
    practiceDescription: "Você vê a região, mas não a primeira letra do nome.",
    questionDescription: "Só questões do Ciclo básico.",
    clinicalInstruction: "Explique como a parte afetada muda o funcionamento do corpo e anote o que falta saber.",
    cycle: ["Rever a anatomia", "Estudar o funcionamento", "Identificar sem dica", "Responder questões do ciclo básico", "Marcar para rever depois", "Resumir no caderno"],
  },
  "Ciclo clínico": {
    title: "Do corpo à doença",
    focus: "Como as doenças acontecem",
    homeDescription: "Use a anatomia para entender como uma doença aparece no corpo.",
    atlasDescription: "Veja para que serve e quais são os vizinhos, pensando no que acontece numa doença.",
    practiceDescription: "Você vê só a região. Entram todas as estruturas.",
    questionDescription: "Só casos e questões do Ciclo clínico.",
    clinicalInstruction: "Resuma o problema numa frase e explique que mecanismos podem causar isso.",
    cycle: ["Rever a anatomia do caso", "Entender como a doença acontece", "Identificar estruturas", "Resolver casos do ciclo clínico", "Rever as hipóteses", "Anotar o que faltou"],
  },
  Internato: {
    title: "Raciocinar pelo problema",
    focus: "Resumir, priorizar e saber o limite",
    homeDescription: "Treine resumir o caso, ordenar as hipóteses e explicar seu raciocínio. É estudo, não orientação de atendimento.",
    atlasDescription: "Reveja nomes e vizinhos que ajudam a localizar o problema.",
    practiceDescription: "A região só aparece depois da resposta. Use a imagem e a camada.",
    questionDescription: "Só questões do Internato.",
    clinicalInstruction: "Ordene as hipóteses, mostre os dados que separam uma da outra e diga o que esta simulação não permite concluir.",
    cycle: ["Rever os pontos fracos", "Localizar as partes críticas", "Resolver problemas", "Ordenar as hipóteses", "Justificar as decisões", "Anotar o que faltou"],
  },
  Residência: {
    title: "Revisão avançada",
    focus: "Nomes exatos, vizinhos e diferenças",
    homeDescription: "Faça uma revisão rápida e exata e marque o que precisa conferir na fonte.",
    atlasDescription: "Veja a ficha completa e use as fontes para aprofundar.",
    practiceDescription: "Sem nenhuma dica antes da resposta.",
    questionDescription: "Só questões da Residência.",
    clinicalInstruction: "Faça uma síntese curta, compare os mecanismos possíveis e diga onde ainda há dúvida.",
    cycle: ["Achar as lacunas", "Rever os vizinhos", "Identificar sem dicas", "Resolver questões de residência", "Comparar mecanismos", "Conferir as fontes"],
  },
};

const featuredAnatomyStructures: AnatomyStructure[] = [
  { id: "skin", name: "Pele", latin: "Cutis", layer: "surface", system: "Tegumentar", region: "Corpo inteiro", summary: "O maior órgão do corpo: cobre tudo por fora.", function: "Protege contra germes e perda de água, regula o calor, sente o toque e ajuda a fazer a vitamina D.", relations: "Por baixo dela fica a hipoderme, a camada de gordura. Nas aberturas, como a boca e o nariz, ela continua como mucosa.", nearby: ["Tecido subcutâneo", "Fáscia superficial"], synonyms: ["pele", "cutis", "tegumento"], sourceId: "openstaxSkin" },
  { id: "deltoid", name: "Músculo deltoide", latin: "Musculus deltoideus", layer: "muscular", system: "Musculoesquelético", region: "Ombro", summary: "Músculo em triângulo que dá a forma arredondada do ombro.", function: "Abre o braço para o lado (abdução). As partes da frente e de trás também o levam para a frente e para trás.", relations: "Cobre a articulação do ombro e o alto do úmero.", nearby: ["Acrômio", "Úmero", "Manguito rotador"], synonyms: ["deltoide", "músculo deltoide"], sourceId: "openstaxMuscle" },
  { id: "femur", name: "Fêmur", latin: "Femur", layer: "skeletal", system: "Musculoesquelético", region: "Coxa", summary: "O osso da coxa, o mais longo e forte do corpo.", function: "Leva o peso do quadril ao joelho e serve de alavanca para os músculos.", relations: "A cabeça redonda encaixa no quadril (acetábulo). Embaixo, forma o joelho com a tíbia e a patela.", nearby: ["Acetábulo", "Patela", "Tíbia"], synonyms: ["fêmur", "osso da coxa"], sourceId: "openstaxSkeleton" },
  { id: "aorta", name: "Aorta", latin: "Aorta", layer: "vascular", system: "Cardiovascular", region: "Tórax e abdome", summary: "A maior artéria do corpo. Sai do ventrículo esquerdo do coração.", function: "Leva o sangue com oxigênio para o corpo todo, pelos seus ramos.", relations: "Sobe do coração, faz um arco e desce na frente da coluna, atravessando o diafragma.", nearby: ["Ventrículo esquerdo", "Tronco pulmonar", "Veia cava superior"], synonyms: ["aorta", "artéria aorta"], sourceId: "openstaxCirculation" },
  { id: "sciatic", name: "Nervo isquiático", latin: "Nervus ischiadicus", layer: "nervous", system: "Nervoso", region: "Pelve e membro inferior", summary: "O nervo mais grosso do corpo. Passa pela nádega e desce atrás da coxa.", function: "Move os músculos de trás da coxa e os da perna e do pé. Também dá sensibilidade a boa parte da perna.", relations: "Sai do plexo sacral, no fundo da pelve. Perto do joelho, divide-se em tibial e fibular comum.", nearby: ["Plexo sacral", "Nervo tibial", "Nervo fibular comum"], synonyms: ["nervo isquiático", "ciático", "nervo ciático"], sourceId: "openstaxPns" },
  { id: "brain", name: "Encéfalo", latin: "Encephalon", layer: "organs", system: "Nervoso", region: "Cavidade craniana", summary: "O cérebro, o cerebelo e o tronco encefálico, dentro do crânio.", function: "Recebe o que sentimos, pensa, guarda memórias e comanda o corpo.", relations: "Continua para baixo como medula espinal e é coberto por três camadas, as meninges.", nearby: ["Meninges", "Medula espinal", "Nervos cranianos"], synonyms: ["encéfalo", "encephalon"], sourceId: "openstaxCns" },
  { id: "heart", name: "Coração", latin: "Cor", layer: "organs", system: "Cardiovascular", region: "Mediastino", summary: "Órgão de músculo, oco, com quatro câmaras. Tem o tamanho de um punho fechado.", function: "Bombeia o sangue para os pulmões e para o corpo todo.", relations: "Fica dentro de uma bolsa (pericárdio), atrás do esterno, entre os pulmões e em cima do diafragma.", nearby: ["Pulmões", "Aorta", "Tronco pulmonar", "Diafragma"], synonyms: ["coração", "cor"], sourceId: "openstaxHeart" },
  { id: "lungs", name: "Pulmões", latin: "Pulmones", layer: "organs", system: "Respiratório", region: "Cavidades pleurais", summary: "Os dois órgãos da respiração, dentro do peito.", function: "Passam oxigênio do ar para o sangue e tiram dele o gás carbônico.", relations: "Ficam dos dois lados do coração, apoiados no diafragma e cobertos pela pleura.", nearby: ["Pleura", "Brônquios principais", "Diafragma", "Coração"], synonyms: ["pulmões", "pulmão"], sourceId: "openstaxRespiratory" },
  { id: "liver", name: "Fígado", latin: "Hepar", layer: "organs", system: "Digestório", region: "Quadrante superior direito do abdome", summary: "Órgão grande no alto da barriga, à direita, embaixo do diafragma.", function: "Produz a bile, guarda energia, fabrica proteínas do sangue e trata o que foi absorvido da comida.", relations: "Em cima, encosta no diafragma. Embaixo, tem a vesícula biliar e outros órgãos da barriga.", nearby: ["Vesícula biliar", "Veia porta", "Diafragma"], synonyms: ["fígado", "hepar"], sourceId: "openstaxDigestive" },
  { id: "kidneys", name: "Rins", latin: "Renes", layer: "organs", system: "Urinário", region: "Retroperitônio", summary: "Dois órgãos no fundo da barriga, um de cada lado da coluna.", function: "Filtram o sangue, formam a urina e controlam a água e os sais do corpo.", relations: "Ficam junto da parede das costas, atrás do peritônio. O direito costuma ficar um pouco mais baixo que o esquerdo.", nearby: ["Glândulas suprarrenais", "Ureteres", "Aorta abdominal"], synonyms: ["rins", "rim", "renes"], sourceId: "openstaxKidney" },
];

export const anatomyStructures: AnatomyStructure[] = [...featuredAnatomyStructures, ...medicineAtlasCatalog];

const femaleOnlyAtlasStructureIds = new Set(["mammary-glands", "ovaries", "uterine-tubes", "uterus", "cervix", "vagina", "vulva", "clitoris"]);
const maleOnlyAtlasStructureIds = new Set(["testes", "epididymis", "ductus-deferens", "seminal-vesicles", "bulbourethral-glands", "prostate", "scrotum", "penis"]);

/** Ponto de cada estrutura sobre o desenho, em %: `a` de frente, `p` de costas; um terceiro número avisa que ela não aparece. Feito por scripts/pranchas. */
type Mark = { a?: number[]; p?: number[]; best?: string };
const { corpo: bodyMarks, mulher: womanMarks } = atlasMarks as Record<"corpo" | "mulher", Record<string, Mark | undefined>>;
const markFor = (structure: AnatomyStructure, profile: AtlasBodyProfile) => (profile === "female" ? womanMarks[structure.id] : undefined) ?? bodyMarks[structure.id];

export function anatomyPositionFor(structure: AnatomyStructure, view: AtlasView, profile = atlasBodyProfileForStructure(structure)): AtlasPosition | null {
  const spot = markFor(structure, profile)?.[view === "anterior" ? "a" : "p"];
  return spot ? { x: spot[0], y: spot[1], ...(spot.length > 2 && { hidden: true }) } : null;
}

/** A vista em que a estrutura aparece melhor: os rins, por exemplo, de costas. */
export function preferredAnatomyView(structure: AnatomyStructure, profile = atlasBodyProfileForStructure(structure)): AtlasView {
  const mark = markFor(structure, profile);
  return mark?.a && mark.best !== "p" ? "anterior" : "posterior";
}

export function atlasImageFor(layer: BodyLayer, view: AtlasView, profile: AtlasBodyProfile = "male") {
  return `/medicine/atlas/${layer}${layer === "organs" && profile === "female" ? "-female" : ""}-${view}-v4.webp`;
}

export function atlasBodyProfileForStructure(structure: AnatomyStructure): AtlasBodyProfile {
  return femaleOnlyAtlasStructureIds.has(structure.id) ? "female" : "male";
}

export function atlasImageForStructure(structure: AnatomyStructure, view = preferredAnatomyView(structure)) {
  return atlasImageFor(structure.layer, view, atlasBodyProfileForStructure(structure));
}

export function structureMatchesAtlasBodyProfile(structure: AnatomyStructure, profile: AtlasBodyProfile) {
  if (profile === "female") return !maleOnlyAtlasStructureIds.has(structure.id);
  return !femaleOnlyAtlasStructureIds.has(structure.id);
}

export const medicalSystems: MedicalSystem[] = [
  { id: "cardiovascular", name: "Cardiovascular", description: "O coração bombeia e os vasos levam o sangue ao corpo todo.", color: "#b35f68", icon: "heart", image: "/medicine/systems/cardiovascular-v1.png", structures: ["Coração", "Aorta", "Artérias", "Veias", "Capilares"], topics: ["Uma batida do coração (ciclo cardíaco)", "Pressão e fluxo do sangue", "Caminho pelos pulmões e pelo corpo"], atlasStructureIds: ["heart", "right-atrium", "left-atrium", "right-ventricle", "left-ventricle", "tricuspid-valve", "mitral-valve", "aortic-valve", "pulmonary-trunk", "pulmonary-veins", "left-coronary-artery", "aorta", "aortic-arch", "superior-vena-cava", "femoral-artery"], questionSystems: ["Cardiovascular"], sourceId: "openstaxHeart", referenceImages: [{ image: "/medicine/references/servier/cardiovascular-valves.png", alt: "As quatro valvas do coração vistas de cima", title: "Valvas do coração", caption: "As quatro valvas vistas de cima, para comparar a forma de cada uma.", sourceId: "servierMedicalArt" }] },
  { id: "respiratory", name: "Respiratório", description: "Traz o oxigênio do ar para o sangue e tira o gás carbônico.", color: "#7398a8", icon: "lungs", image: "/medicine/systems/respiratory-v1.png", structures: ["Pulmões", "Traqueia", "Brônquios", "Alvéolos", "Diafragma"], topics: ["Como o ar entra e sai", "Troca de gases", "Controle da respiração"], atlasStructureIds: ["lungs", "nasal-cavity", "pharynx", "larynx", "epiglottis", "trachea", "main-bronchi", "bronchioles", "alveoli", "pleura", "diaphragm"], questionSystems: ["Respiratório"], sourceId: "openstaxRespiratory", referenceImages: [{ image: "/medicine/references/servier/respiratory-pulmonary-circulation.png", alt: "Circulação pulmonar entre coração e pulmões", title: "Circulação pulmonar", caption: "O caminho do sangue entre o coração e os pulmões.", sourceId: "servierMedicalArt" }] },
  { id: "nervous", name: "Nervoso", description: "Recebe o que sentimos, pensa e comanda o corpo.", color: "#b48a46", icon: "brain", image: "/medicine/systems/nervous-v1.png", structures: ["Encéfalo", "Medula espinal", "Nervos periféricos"], topics: ["O sinal do nervo (potencial de ação)", "A passagem entre neurônios (sinapse)", "Caminhos do movimento e da sensação"], atlasStructureIds: ["brain", "cerebrum", "cerebellum", "brainstem", "spinal-cord", "olfactory-nerve", "optic-nerve", "trigeminal-nerve", "facial-nerve", "vestibulocochlear-nerve", "vagus-nerve", "hypoglossal-nerve", "pudendal-nerve", "sciatic"], questionSystems: ["Nervoso"], sourceId: "openstaxCns", referenceImages: [{ image: "/medicine/references/servier/nervous-system.png", alt: "Sistema nervoso humano em vistas anterior e posterior", title: "Os nervos no corpo", caption: "Como o encéfalo, a medula espinal e os nervos se ligam no corpo todo.", sourceId: "servierMedicalArt" }] },
  { id: "digestive", name: "Digestório", description: "Quebra a comida em partes bem pequenas e leva os nutrientes ao sangue.", color: "#8d7861", icon: "activity", image: "/medicine/systems/digestive-v1.png", structures: ["Esôfago", "Estômago", "Intestinos", "Fígado", "Pâncreas"], topics: ["Como a comida anda (motilidade)", "Os sucos da digestão", "Absorção"], atlasStructureIds: ["oral-cavity", "parotid-gland", "submandibular-gland", "sublingual-gland", "esophagus", "stomach", "liver", "gallbladder", "common-bile-duct", "pancreas", "duodenum", "jejunum", "ileum", "ascending-colon", "rectum", "anal-canal"], questionSystems: ["Digestório"], sourceId: "openstaxDigestive", referenceImages: [{ image: "/medicine/references/servier/digestive-apparatus.png", alt: "Aparelho digestório completo e estruturas separadas", title: "Aparelho digestório", caption: "Os órgãos juntos e separados, para acompanhar o caminho da comida.", sourceId: "servierMedicalArt" }] },
  { id: "musculoskeletal", name: "Musculoesquelético", description: "Sustenta, move e protege o corpo.", color: "#9d685f", icon: "bone", image: "/medicine/systems/musculoskeletal-v1.png", structures: ["Ossos", "Articulações", "Músculos", "Tendões"], topics: ["O tecido do osso", "Como o músculo encurta", "As alavancas do corpo"], atlasStructureIds: ["deltoid", "femur", "sphenoid-bone", "hyoid-bone", "clavicle", "scapula", "sternum", "rib-1", "humerus", "patella", "tibia", "pectoralis-major", "subscapularis", "transversus-abdominis", "piriformis", "rectus-femoris"], questionSystems: ["Musculoesquelético"], sourceId: "openstaxSkeleton", referenceImages: [{ image: "/medicine/references/servier/musculoskeletal-joints.png", alt: "Esqueleto com destaque para diferentes articulações", title: "Articulações no esqueleto", caption: "Onde os ossos se encontram e o corpo dobra.", sourceId: "servierMedicalArt" }, { image: "/medicine/references/servier/muscle-microstructure.png", alt: "Organização do músculo em fascículos, fibras e miofibrilas", title: "Do músculo à miofibrila", caption: "Do músculo inteiro aos fios bem finos que o fazem encurtar.", sourceId: "servierMedicalArt" }] },
  { id: "endocrine", name: "Endócrino", description: "Manda recados pelo sangue, com os hormônios.", color: "#8d7397", icon: "sparkles", image: "/medicine/systems/endocrine-v1.png", structures: ["Hipófise", "Tireoide", "Suprarrenais", "Pâncreas endócrino"], topics: ["Quem comanda quem (eixos hormonais)", "O freio dos hormônios (retroalimentação)", "Metabolismo"], atlasStructureIds: ["hypothalamus", "pituitary-gland", "pineal-gland", "thyroid-gland", "parathyroid-glands", "adrenal-glands", "pancreas"], questionSystems: ["Endócrino"], sourceId: "openstaxEndocrine", referenceImages: [{ image: "/medicine/references/servier/endocrine-pituitary.png", alt: "Hipófise e sua vascularização", title: "Hipófise e seus vasos", caption: "A forma da glândula e os vasos que chegam a ela.", sourceId: "servierMedicalArt" }] },
  { id: "urinary", name: "Urinário", description: "Filtra o sangue e forma a urina.", color: "#6085a0", icon: "droplets", image: "/medicine/systems/urinary-v1.png", structures: ["Rins", "Ureteres", "Bexiga", "Uretra"], topics: ["Filtração", "O que volta e o que sai (túbulos)", "Equilíbrio ácido-base"], atlasStructureIds: ["kidneys", "ureters", "urinary-bladder", "urethra"], questionSystems: ["Urinário"], sourceId: "openstaxKidney", referenceImages: [{ image: "/medicine/references/servier/urinary-nephron.png", alt: "Néfrons no rim e detalhe vascular de um néfron", title: "O néfron no rim", caption: "Onde ficam os néfrons no rim e os vasos em volta de um deles.", sourceId: "servierMedicalArt" }] },
  { id: "immune", name: "Linfático e imune", description: "Defende o corpo e devolve ao sangue o líquido que sobra nos tecidos.", color: "#668a75", icon: "shield", image: "/medicine/systems/immune-v1.png", structures: ["Linfonodos", "Baço", "Timo", "Vasos linfáticos"], topics: ["Defesa rápida (inata)", "Defesa com memória (adaptativa)", "Caminho da linfa"], atlasStructureIds: ["thymus", "spleen", "palatine-tonsils", "cervical-lymph-nodes", "axillary-lymph-nodes", "inguinal-lymph-nodes"], questionSystems: ["Imune", "Linfático"], sourceId: "openstaxImmune", referenceImages: [{ image: "/medicine/references/servier/immune-lymphatic.png", alt: "Linfonodos em vista externa e em corte", title: "O linfonodo por dentro", caption: "Por onde a linfa entra e sai e como o linfonodo é por dentro.", sourceId: "servierMedicalArt" }] },
  { id: "integumentary", name: "Tegumentar", description: "A pele, os pelos e as unhas protegem o corpo e regulam o calor.", color: "#c08c75", icon: "shield", image: "/medicine/systems/integumentary-v1.png", structures: ["Epiderme", "Derme", "Hipoderme", "Pelos", "Unhas", "Glândulas cutâneas"], topics: ["A pele como barreira", "Pelos, unhas e glândulas", "Calor e tato"], atlasStructureIds: ["skin", "epidermis", "dermis", "hypodermis", "hair-follicle", "sebaceous-gland", "sweat-gland", "nails"], questionSystems: ["Tegumentar"], sourceId: "openstaxSkinLayers", referenceImages: [{ image: "/medicine/references/servier/integumentary-skin.png", alt: "Bloco tridimensional das camadas da pele e anexos", title: "A pele em corte", caption: "Onde ficam os pelos, as glândulas e os vasos em cada camada.", sourceId: "servierMedicalArt" }] },
  { id: "special-senses", name: "Sentidos especiais", description: "Visão, audição, equilíbrio, olfato e gosto.", color: "#8b79a6", icon: "eye", image: "/medicine/systems/special-senses-v1.png", structures: ["Olho", "Retina", "Orelha interna", "Epitélio olfatório", "Botões gustativos"], topics: ["Do estímulo ao sinal (transdução)", "Caminhos da visão e da audição", "Equilíbrio, olfato e gosto"], atlasStructureIds: ["eyes", "cornea", "iris", "sclera", "retina", "lens-eye", "lacrimal-gland", "optic-nerve", "tympanic-membrane", "cochlea", "semicircular-canals", "olfactory-epithelium", "tongue", "taste-buds"], questionSystems: ["Sentidos especiais"], sourceId: "openstaxSenses", referenceImages: [{ image: "/medicine/references/servier/special-senses-eye.png", alt: "Olho em corte nas vistas posterior e lateral", title: "O olho por dentro", caption: "O olho em corte: retina, nervo óptico, cristalino e camadas.", sourceId: "servierMedicalArt" }] },
  { id: "reproductive", name: "Reprodutor", description: "Forma os óvulos e os espermatozoides e abriga a gravidez.", color: "#a56f86", icon: "activity", image: "/medicine/atlas/organs-female-anterior-v4.webp", structures: ["Ovários", "Tubas uterinas", "Útero", "Testículos", "Epidídimo", "Próstata"], topics: ["Como se formam os óvulos e os espermatozoides", "Ciclos e hormônios", "O caminho até a fecundação"], atlasStructureIds: ["mammary-glands", "ovaries", "uterine-tubes", "uterus", "cervix", "vagina", "clitoris", "testes", "epididymis", "ductus-deferens", "seminal-vesicles", "bulbourethral-glands", "prostate", "scrotum"], questionSystems: ["Reprodutor"], sourceId: "openstaxReproductive", referenceImages: [{ image: "/medicine/references/servier/reproductive-apparatus.png", alt: "Aparelhos reprodutores feminino e masculino em vista frontal", title: "Aparelhos reprodutores", caption: "Os órgãos da mulher e do homem, lado a lado.", sourceId: "servierMedicalArt" }] },
];

export const embryologyTimeline: DevelopmentStage[] = [
  {
    id: "fertilization",
    phase: "Pré-natal",
    period: "Semana 1",
    title: "Fecundação, clivagem e blastocisto",
    detail: "O desenvolvimento começa com a união dos gametas. O zigoto passa por divisões celulares sucessivas, forma a mórula e depois o blastocisto, que inicia a implantação no endométrio.",
    milestones: ["Formação do zigoto após a fecundação", "Clivagens aumentam o número de células sem crescimento proporcional do conjunto", "Diferenciação inicial entre embrioblasto e trofoblasto no blastocisto"],
    systems: ["Fecundação", "Clivagem", "Mórula", "Blastocisto"],
    studyQuestions: ["Como a clivagem difere do crescimento corporal?", "Quais partes do blastocisto participam do embrião e da interface com o organismo materno?"],
    sourceId: "ncbiFertilization",
    image: "/medicine/development/week-1-v1.png",
    imageAlt: "Sequência didática da fecundação ao blastocisto",
  },
  {
    id: "implantation",
    phase: "Pré-natal",
    period: "Semanas 2–3",
    title: "Implantação e gastrulação",
    detail: "A implantação progride e o disco embrionário se reorganiza. Na gastrulação surgem as três camadas germinativas que darão origem aos tecidos e sistemas do corpo.",
    milestones: ["Aprofundamento da implantação no endométrio", "Formação da linha primitiva e reorganização celular", "Estabelecimento de ectoderma, mesoderma e endoderma"],
    systems: ["Implantação", "Disco embrionário", "Gastrulação", "Camadas germinativas"],
    studyQuestions: ["Por que a gastrulação é um marco de organização corporal?", "Quais são os principais derivados de cada camada germinativa?"],
    sourceId: "ncbiGastrulation",
    image: "/medicine/development/weeks-2-3-v1.png",
    imageAlt: "Modelo didático de implantação e disco embrionário trilaminar",
  },
  {
    id: "embryonic",
    phase: "Pré-natal",
    period: "Semanas 3–8",
    title: "Organogênese embrionária",
    detail: "O plano corporal torna-se reconhecível e ocorre a formação inicial dos principais sistemas. Ao final do período embrionário, os sistemas existem em forma rudimentar e continuarão a crescer e amadurecer.",
    milestones: ["Dobramentos estabelecem a forma corporal básica", "Tubo neural, coração inicial e somitos avançam em organização", "Brotos dos membros e contornos da face tornam-se progressivamente definidos"],
    systems: ["Sistema nervoso", "Sistema cardiovascular", "Musculoesquelético", "Face e membros"],
    studyQuestions: ["Como os dobramentos alteram a relação entre as estruturas embrionárias?", "Por que formação inicial não significa maturidade funcional?"],
    sourceId: "openstaxEmbryonic",
    image: "/medicine/development/weeks-3-8-v2.png",
    imageAlt: "Modelo didático do embrião ao final da oitava semana",
    referenceImage: {
      image: "/medicine/references/servier/development-neural-tube.png",
      alt: "Sequência de fechamento do tubo neural entre o décimo sexto e o vigésimo terceiro dia",
      title: "Fechamento do tubo neural",
      caption: "Prancha complementar para acompanhar a mudança do sulco neural até o fechamento do tubo.",
      sourceId: "servierMedicalArt",
    },
  },
  {
    id: "fetal",
    phase: "Pré-natal",
    period: "Semana 9 ao nascimento",
    title: "Crescimento e maturação fetal",
    detail: "No período fetal, o corpo cresce rapidamente, as proporções se modificam e os sistemas formados no período embrionário prosseguem em diferenciação e maturação funcional.",
    milestones: ["Crescimento corporal e mudança progressiva das proporções", "Aprimoramento estrutural dos órgãos e sistemas", "Maturação gradual necessária para a transição à vida extrauterina"],
    systems: ["Crescimento somático", "Movimento", "Maturação pulmonar", "Maturação neurológica"],
    studyQuestions: ["Qual é a diferença central entre os períodos embrionário e fetal?", "Quais sistemas precisam de adaptações imediatas ao nascimento?"],
    sourceId: "openstaxFetal",
    image: "/medicine/development/fetal-period-v1.png",
    imageAlt: "Modelo fetal didático em envoltório protetor",
  },
  {
    id: "neonatal",
    phase: "Pós-natal",
    period: "Nascimento–28 dias",
    title: "Transição neonatal",
    detail: "O nascimento exige adaptação rápida à vida fora do útero. O início da ventilação pulmonar e a reorganização da circulação estão entre as mudanças fisiológicas centrais desse período.",
    milestones: ["Início da ventilação pulmonar", "Mudança do padrão circulatório fetal", "Adaptação progressiva da termorregulação, alimentação e interação com o ambiente"],
    systems: ["Respiratório", "Cardiovascular", "Termorregulação", "Nutrição"],
    studyQuestions: ["O que muda na circulação quando a troca gasosa passa a ocorrer nos pulmões?", "Quais adaptações distinguem a vida intrauterina da extrauterina?"],
    sourceId: "openstaxFetal",
    image: "/medicine/development/neonatal-transition-v1.png",
    imageAlt: "Representação neonatal didática com destaque para pulmões e coração",
  },
  {
    id: "infancy",
    phase: "Pós-natal",
    period: "1 mês–2 anos",
    title: "Bebê e primeira infância",
    detail: "É uma fase de crescimento corporal intenso, amadurecimento sensorial e rápida aquisição motora. A sequência geral do desenvolvimento é previsível, mas o momento exato varia entre crianças.",
    milestones: ["Controle motor avança das regiões centrais para movimentos mais precisos", "Integração entre visão, audição, postura e exploração do ambiente", "Crescimento cerebral e corporal acompanha novas formas de mobilidade e comunicação"],
    systems: ["Neurodesenvolvimento", "Crescimento", "Coordenação motora", "Integração sensorial"],
    studyQuestions: ["Por que marcos do desenvolvimento devem ser interpretados como faixas?", "Como habilidades motoras amplas preparam movimentos mais finos?"],
    sourceId: "openstaxInfancy",
    image: "/medicine/development/infancy-toddler-v1.png",
    imageAlt: "Representação educacional de um bebê explorando um bloco de madeira",
  },
  {
    id: "childhood",
    phase: "Pós-natal",
    period: "3–10 anos · faixa didática",
    title: "Infância",
    detail: "O crescimento torna-se mais estável que nos primeiros anos, enquanto coordenação, força, equilíbrio, linguagem e autonomia continuam a se desenvolver em interação com o ambiente.",
    milestones: ["Aprimoramento do equilíbrio e das habilidades motoras", "Mudanças graduais nas proporções corporais", "Maior integração entre movimento, aprendizagem e participação social"],
    systems: ["Musculoesquelético", "Sistema nervoso", "Dentição", "Crescimento"],
    studyQuestions: ["Como crescimento e maturação diferem entre si?", "Quais fatores biológicos e ambientais participam do desenvolvimento infantil?"],
    sourceId: "openstaxChildhood",
    image: "/medicine/development/childhood-v1.png",
    imageAlt: "Representação educacional de uma criança em idade escolar",
  },
  {
    id: "adolescence",
    phase: "Pós-natal",
    period: "11–17 anos · faixa didática",
    title: "Adolescência e puberdade",
    detail: "A puberdade produz mudanças hormonais, crescimento acelerado e maturação sexual. O início, a duração e a sequência visível variam, por isso a faixa etária é apenas uma orientação didática.",
    milestones: ["Estirão de crescimento e mudanças nas proporções corporais", "Desenvolvimento de características sexuais secundárias", "Maturação cerebral e reorganização de ritmos biológicos continuam ao longo da adolescência"],
    systems: ["Endócrino", "Reprodutor", "Musculoesquelético", "Sistema nervoso"],
    studyQuestions: ["Como os eixos hormonais coordenam as mudanças puberais?", "Por que idade cronológica e estágio puberal não são equivalentes?"],
    sourceId: "openstaxAdolescence",
    image: "/medicine/development/adolescence-v1.png",
    imageAlt: "Representação educacional de uma pessoa adolescente",
  },
  {
    id: "adult",
    phase: "Pós-natal",
    period: "18–39 anos · faixa didática",
    title: "Adulto jovem",
    detail: "No início da vida adulta, a estatura tende a se estabilizar e os sistemas corporais alcançam sua organização madura. Desenvolvimento, porém, continua como adaptação física, cognitiva e social ao longo da vida.",
    milestones: ["Consolidação das características corporais adultas", "Manutenção e adaptação dos sistemas maduros às demandas do cotidiano", "Hábitos, ambiente e condições de saúde passam a influenciar de forma acumulativa a trajetória corporal"],
    systems: ["Homeostase", "Saúde musculoesquelética", "Metabolismo", "Cognição"],
    studyQuestions: ["Por que desenvolvimento humano não termina com o crescimento em altura?", "Como hábitos e ambiente interagem com a biologia na vida adulta?"],
    sourceId: "openstaxEarlyAdult",
    image: "/medicine/development/early-adulthood-v1.png",
    imageAlt: "Representação educacional de uma pessoa no início da vida adulta",
  },
  {
    id: "middle-adulthood",
    phase: "Pós-natal",
    period: "40–64 anos · faixa didática",
    title: "Meia-idade e adaptação",
    detail: "Na vida adulta intermediária, as mudanças físicas e cognitivas tendem a ocorrer gradualmente e variam amplamente. Composição corporal, percepção sensorial, metabolismo e manutenção musculoesquelética passam por adaptações influenciadas por genética, ambiente, acesso à saúde e hábitos acumulados.",
    milestones: ["Mudanças graduais na composição corporal e na recuperação física", "Manutenção de massa muscular, densidade óssea, sono e saúde cardiovascular ganha importância", "Experiência, contexto social e hábitos continuam modulando saúde e funcionamento"],
    systems: ["Musculoesquelético", "Cardiovascular", "Metabolismo", "Percepção sensorial"],
    studyQuestions: ["Como envelhecimento primário e fatores ambientais se combinam na meia-idade?", "Por que as trajetórias de desenvolvimento ficam cada vez mais diversas entre pessoas adultas?"],
    sourceId: "openstaxMiddleAdult",
    image: "/medicine/development/middle-adulthood-v1.png",
    imageAlt: "Ilustração educacional de uma pessoa adulta na meia-idade em postura ativa e estável",
  },
  {
    id: "late-adulthood",
    phase: "Pós-natal",
    period: "65 anos ou mais · faixa didática",
    title: "Envelhecimento e longevidade",
    detail: "O envelhecimento envolve mudanças progressivas e heterogêneas em músculos, ossos, sentidos, sistema nervoso, circulação e outros sistemas. Idade cronológica não determina sozinha capacidade ou saúde: história de vida, condições clínicas, ambiente, atividade e suporte social produzem trajetórias muito diferentes.",
    milestones: ["Reserva fisiológica e velocidade de recuperação podem se modificar ao longo dos anos", "Força, equilíbrio, mobilidade, visão e audição apresentam grande variação individual", "Atividade, nutrição, sono, prevenção e participação social contribuem para preservar função e autonomia"],
    systems: ["Envelhecimento saudável", "Mobilidade", "Sentidos", "Cognição e autonomia"],
    studyQuestions: ["Por que envelhecimento normal não deve ser tratado como sinônimo de doença?", "Quais fatores ajudam a preservar função e autonomia na velhice?"],
    sourceId: "openstaxLateAdult",
    image: "/medicine/development/late-adulthood-v1.png",
    imageAlt: "Ilustração educacional respeitosa de uma pessoa idosa independente em postura estável",
  },
];

export const medicalClinicalCase: MedicalClinicalCase = {
  id: "microcytic-anemia",
  area: "Hematologia",
  setting: "Ambulatório",
  difficulty: "Ciclo clínico",
  durationMinutes: 18,
  title: "Fadiga progressiva e microcitose",
  subtitle: "Caso fictício para integrar fisiologia do transporte de oxigênio, hemograma e metabolismo do ferro.",
  patient: "Mulher de 24 anos · cenário inteiramente fictício",
  focus: "Reconhecer estabilidade, classificar a anemia, comparar hipóteses e construir uma síntese segura.",
  sensitive: false,
  triage: [
    { label: "PA", value: "112/70 mmHg", tone: "normal" },
    { label: "FC", value: "102 bpm", tone: "attention" },
    { label: "SpO₂", value: "99% AA", tone: "normal" },
    { label: "Dor", value: "0/10", tone: "normal" },
  ],
  steps: [
    {
      id: "initial-assessment",
      label: "Avaliação inicial",
      title: "Queixa, tempo e segurança",
      release: ["Cansaço progressivo há cerca de 3 meses", "Falta de ar ao subir dois lances de escada, com melhora no repouso", "Sem dor torácica, síncope, febre ou sangramento ativo relatado", "PA 112/70 mmHg · FC 102 bpm · FR 18 irpm · SpO₂ 99% em ar ambiente"],
      question: "Antes de formular uma causa, qual é a prioridade de raciocínio nesta primeira etapa?",
      options: ["Confirmar estabilidade e procurar sinais de alarme", "Escolher imediatamente um suplemento de ferro", "Concluir que a falta de ar é pulmonar", "Solicitar apenas uma imagem do tórax"],
      answer: 0,
      explanation: "A primeira tarefa é reconhecer estabilidade e sinais de alarme. Etiologia e investigação dirigida vêm depois; o caso não oferece base para prescrição nem para atribuir o sintoma a um único sistema.",
      reflectionPrompt: "Escreva uma representação do problema em uma frase, incluindo duração, impacto funcional e estabilidade atual.",
      placeholder: "Ex.: pessoa adulta jovem, com sintoma progressivo há…, limitação aos esforços e sem…",
      sourceId: "nhlbiAnemiaDiagnosis",
    },
    {
      id: "directed-history",
      label: "História dirigida",
      title: "Procure pistas de perda ou menor oferta de ferro",
      release: ["Relata vontade frequente de mastigar gelo", "Menstruações de 8 dias, com coágulos e troca de absorvente a cada 2 horas nos dias de maior fluxo", "Dieta com pouca carne e sem suplementação", "Nega fezes escuras, dor abdominal e histórico familiar conhecido de anemia"],
      question: "Qual combinação aumenta mais a suspeita de depleção de ferro por perda crônica neste cenário?",
      options: ["Ausência de dor abdominal e de febre", "Fluxo menstrual prolongado associado a pagofagia", "Idade jovem associada à frequência respiratória de 18", "Falta de ar associada à saturação de 99%"],
      answer: 1,
      explanation: "Perdas menstruais persistentes são uma fonte possível de perda crônica de ferro, e pagofagia é uma pista associada à deficiência de ferro. Esses dados orientam a hipótese, mas ainda exigem confirmação laboratorial e investigação da causa da perda.",
      reflectionPrompt: "Liste a hipótese principal e duas informações adicionais que você perguntaria para avaliar perdas, ingestão ou absorção de ferro.",
      placeholder: "Hipótese: … | Ainda perguntaria sobre: 1) … 2) …",
      sourceId: "ncbiAnemia",
    },
    {
      id: "physical-exam",
      label: "Exame físico",
      title: "Conecte os achados ao transporte de oxigênio",
      release: ["Consciente, orientada e sem desconforto em repouso", "Palidez conjuntival", "Taquicardia regular, sem sinais de congestão", "Sem icterícia, linfonodomegalias ou hepatoesplenomegalia no exame simulado"],
      question: "Qual mecanismo explica melhor fadiga e taquicardia quando a concentração de hemoglobina está reduzida?",
      options: ["Aumento da difusão de oxigênio por excesso de hemoglobina", "Bloqueio mecânico dos brônquios pela redução de ferro", "Menor capacidade de transporte de oxigênio, com resposta cardiovascular compensatória", "Produção excessiva de plaquetas como causa direta da dispneia"],
      answer: 2,
      explanation: "A hemoglobina dos eritrócitos transporta a maior parte do oxigênio. Quando sua concentração cai, a oferta de oxigênio aos tecidos pode diminuir e respostas compensatórias, como aumento da frequência cardíaca, podem aparecer.",
      reflectionPrompt: "Explique em duas frases a sequência: hemoglobina reduzida → oferta de oxigênio → sintomas e compensação.",
      placeholder: "Com menos hemoglobina… Por isso, o organismo…",
      sourceId: "openstaxErythrocytes",
    },
    {
      id: "laboratory-classification",
      label: "Hemograma e ferro",
      title: "Classifique antes de nomear a causa",
      release: ["Hemoglobina 8,9 g/dL · hematócrito 29%", "VCM 68 fL · RDW 18,4%", "Reticulócitos 0,8%", "Ferritina 5 ng/mL · saturação de transferrina 6% · PCR sem elevação", "Valores e intervalos são didáticos; referências laboratoriais variam"],
      question: "Qual descrição integra melhor esses resultados?",
      options: ["Anemia macrocítica com reticulocitose intensa", "Anemia microcítica com resposta reticulocitária inadequada e estoques de ferro reduzidos", "Policitemia com sobrecarga de ferro", "Hemograma normal, sem alteração do transporte de oxigênio"],
      answer: 1,
      explanation: "VCM abaixo de 80 fL classifica a anemia como microcítica. Ferritina e saturação de transferrina muito baixas apoiam depleção de ferro, enquanto a resposta reticulocitária não está aumentada de modo proporcional à anemia.",
      reflectionPrompt: "Registre os quatro dados que sustentam a classificação e diga o que cada um acrescenta ao raciocínio.",
      placeholder: "Hb: … | VCM: … | Reticulócitos: … | Ferritina/TSAT: …",
      sourceId: "ncbiAnemia",
    },
    {
      id: "differential",
      label: "Hipóteses comparadas",
      title: "Não pare na palavra “microcitose”",
      release: ["Deficiência de ferro: pode cursar com ferritina baixa, saturação baixa e RDW elevado", "Traço talassêmico: também pode ser microcítico, mas não explica isoladamente estoques de ferro esgotados", "Anemia da inflamação: a ferritina pode estar normal ou elevada por ser reagente de fase aguda", "A história de perdas continua necessária para explicar por que o ferro foi depletado"],
      question: "Qual hipótese de trabalho é mais coerente com o conjunto, mantendo o limite adequado?",
      options: ["Traço talassêmico confirmado apenas pelo VCM", "Anemia da inflamação confirmada apesar da PCR e ferritina baixas", "Hemólise intravascular confirmada sem dados de destruição eritrocitária", "Anemia por deficiência de ferro, provavelmente relacionada a perda crônica; a fonte ainda precisa ser investigada"],
      answer: 3,
      explanation: "O conjunto favorece deficiência de ferro, mas reconhecer o padrão não encerra o caso. É necessário investigar a origem da depleção e manter diferenciais quando a história, a resposta ou os exames forem discordantes.",
      reflectionPrompt: "Compare deficiência de ferro com uma hipótese alternativa usando ao menos dois dados discriminatórios do caso.",
      placeholder: "Favorece deficiência de ferro porque… Em comparação, a hipótese de… seria esperada se…",
      sourceId: "ncbiAnemia",
    },
    {
      id: "safe-synthesis",
      label: "Síntese final",
      title: "Feche o raciocínio sem ultrapassar os dados",
      release: ["O padrão laboratorial sustenta anemia microcítica com depleção de ferro", "A história sugere perda menstrual crônica como possibilidade importante", "O cenário não avalia todas as causas de sangramento, absorção inadequada ou diagnósticos associados", "Nenhuma conduta terapêutica deve ser inferida desta simulação"],
      question: "Qual conclusão final é mais precisa e segura para este exercício?",
      options: ["A causa está definitivamente provada e dispensa investigação adicional", "Os sintomas demonstram doença pulmonar, independentemente do hemograma", "O padrão apoia deficiência de ferro; é preciso investigar a fonte da perda e causas concorrentes antes de encerrar a avaliação", "O caso permite definir tratamento individual sem avaliação profissional"],
      answer: 2,
      explanation: "Uma boa síntese declara o padrão sustentado pelos dados, propõe a origem como hipótese e explicita o que falta. Ela não transforma uma simulação em diagnóstico definitivo nem em orientação terapêutica individual.",
      reflectionPrompt: "Produza três frases: representação do problema, evidências que sustentam sua hipótese e lacunas que ainda precisam ser investigadas.",
      placeholder: "1) Trata-se de… 2) A hipótese é sustentada por… 3) Ainda faltam…",
      sourceId: "nhlbiAnemiaDiagnosis",
    },
  ],
  completion: {
    title: "Caso concluído: raciocínio auditável",
    summary: "Você percorreu segurança, história dirigida, mecanismo fisiológico, classificação laboratorial, diferenciais e síntese final sem transformar o exercício em prescrição.",
    takeaways: ["Estabilidade vem antes da etiologia", "VCM classifica o padrão; ferritina e saturação ajudam a interpretar o ferro", "Uma hipótese forte ainda precisa explicar a origem da alteração", "Síntese clínica segura inclui evidências, alternativas e lacunas"],
  },
};

export const medicalClinicalCases: MedicalClinicalCase[] = [medicalClinicalCase, ...additionalMedicalClinicalCases];

export const medicalQuestions: MedicalQuestion[] = [
  { id: "mq1", level: "Iniciante", system: "Cardiovascular", type: "Múltipla escolha", prompt: "Qual câmara cardíaca ejeta sangue para a circulação sistêmica?", options: ["Átrio direito", "Ventrículo esquerdo", "Ventrículo direito", "Átrio esquerdo"], answer: 1, explanation: "O ventrículo esquerdo ejeta sangue para a aorta, iniciando a circulação sistêmica.", sourceId: "openstaxHeart" },
  { id: "mq2", level: "Ciclo básico", system: "Respiratório", type: "Múltipla escolha", prompt: "Em qual estrutura ocorre a troca gasosa entre ar e sangue?", options: ["Membrana respiratória nos alvéolos", "Epitélio ciliado da traqueia", "Mucosa dos brônquios principais e lobares", "Folheto parietal da pleura"], answer: 0, explanation: "Na membrana respiratória, as paredes alveolar e capilar formam a interface onde oxigênio e dióxido de carbono se difundem.", sourceId: "openstaxRespiratory" },
  { id: "mq3", level: "Ciclo básico", system: "Nervoso", type: "Verdadeiro ou falso", prompt: "Encéfalo e medula espinal constituem o sistema nervoso central.", options: ["Verdadeiro", "Falso"], answer: 0, explanation: "O sistema nervoso central é formado pelo encéfalo e pela medula espinal.", sourceId: "openstaxCns" },
  { id: "mq4", level: "Ciclo clínico", system: "Urinário", type: "Caso clínico", prompt: "Uma alteração reduz a filtração glomerular. Qual etapa é afetada diretamente?", options: ["Armazenamento da urina na bexiga", "Condução da urina pelos ureteres", "Concentração final da urina no ducto coletor", "Formação do filtrado no corpúsculo renal"], answer: 3, explanation: "O glomérulo filtra plasma e a cápsula glomerular recebe o filtrado, formando o início do trajeto tubular.", sourceId: "openstaxKidney" },
  { id: "mq5", level: "Iniciante", system: "Embriologia", type: "Múltipla escolha", prompt: "Em qual período ocorre a formação inicial da maioria dos sistemas orgânicos?", options: ["Primeiras 24 horas", "Somente após a semana 20", "Semanas 3–8", "Apenas depois do nascimento"], answer: 2, explanation: "A organogênese ocorre principalmente no período embrionário, entre as semanas 3 e 8.", sourceId: "ncbiFertilization" },
  { id: "mq6", level: "Iniciante", system: "Tegumentar", type: "Múltipla escolha", prompt: "Qual alternativa reúne funções reconhecidas da pele?", options: ["Hematopoese, sustentação do esqueleto e movimento", "Proteção, sensibilidade e termorregulação", "Troca gasosa principal e secreção de bile", "Filtração do plasma e produção da urina"], answer: 1, explanation: "A pele atua como barreira, órgão sensorial e componente da regulação térmica, entre outras funções.", sourceId: "openstaxSkin" },
  { id: "mq7", level: "Ciclo básico", system: "Musculoesquelético", type: "Múltipla escolha", prompt: "Qual íon liberado pelo retículo sarcoplasmático inicia a sequência contrátil da fibra muscular esquelética?", options: ["Cálcio", "Ferro", "Iodo", "Cloreto"], answer: 0, explanation: "O cálcio liberado pelo retículo sarcoplasmático permite a interação regulada entre os filamentos contráteis.", sourceId: "openstaxMuscleContraction" },
  { id: "mq8", level: "Iniciante", system: "Musculoesquelético", type: "Múltipla escolha", prompt: "No movimento do esqueleto, os ossos atuam mecanicamente como:", options: ["Glândulas", "Sinapses", "Capilares", "Alavancas"], answer: 3, explanation: "Ossos funcionam como alavancas, articulações como fulcros e músculos fornecem a força de movimento.", sourceId: "openstaxSkeleton" },
  { id: "mq9", level: "Ciclo básico", system: "Cardiovascular", type: "Múltipla escolha", prompt: "Qual vaso recebe diretamente o sangue ejetado pelo ventrículo esquerdo?", options: ["Veia cava superior", "Tronco pulmonar", "Aorta", "Veia pulmonar"], answer: 2, explanation: "O ventrículo esquerdo ejeta sangue na aorta para a circulação sistêmica.", sourceId: "openstaxHeart" },
  { id: "mq10", level: "Ciclo básico", system: "Endócrino", type: "Múltipla escolha", prompt: "Qual mecanismo regula primariamente a liberação de muitos hormônios?", options: ["Difusão pulmonar", "Retroalimentação negativa", "Filtração glomerular", "Contração voluntária"], answer: 1, explanation: "A regulação da liberação hormonal ocorre principalmente por circuitos de retroalimentação negativa.", sourceId: "openstaxEndocrine" },
  { id: "mq11", level: "Ciclo básico", system: "Imune", type: "Múltipla escolha", prompt: "Qual célula diferenciada secreta anticorpos?", options: ["Plasmócito", "Hemácia", "Plaqueta", "Fibroblasto"], answer: 0, explanation: "Plasmócitos são linfócitos B diferenciados especializados na secreção de anticorpos.", sourceId: "openstaxImmune" },
  { id: "mq12", level: "Ciclo básico", system: "Digestório", type: "Múltipla escolha", prompt: "Em qual segmento ocorre a maior parte da absorção de nutrientes?", options: ["Estômago", "Intestino grosso", "Esôfago", "Intestino delgado"], answer: 3, explanation: "O intestino delgado realiza a maior parte da digestão química e da absorção de nutrientes.", sourceId: "openstaxDigestive" },
  { id: "mq13", level: "Ciclo clínico", system: "Cardiovascular", type: "Múltipla escolha", prompt: "Durante a sístole ventricular, o aumento da pressão ventricular promove ejeção para quais vasos?", options: ["Veias cavas e pulmonares", "Artérias coronárias apenas", "Aorta e tronco pulmonar", "Seio coronário e aorta"], answer: 2, explanation: "A contração ventricular eleva a pressão e ejeta sangue para o tronco pulmonar e a aorta.", sourceId: "openstaxCardiacCycle" },
  { id: "mq14", level: "Ciclo clínico", system: "Respiratório", type: "Múltipla escolha", prompt: "Na respiração externa, qual é o sentido do fluxo de oxigênio?", options: ["Do sangue para o alvéolo", "Do alvéolo para o capilar pulmonar", "Da pleura para o brônquio", "Da traqueia para a artéria pulmonar sem difusão"], answer: 1, explanation: "O oxigênio segue seu gradiente de pressão parcial do ar alveolar para o sangue capilar pulmonar.", sourceId: "openstaxRespiratory" },
  { id: "mq15", level: "Ciclo clínico", system: "Urinário", type: "Múltipla escolha", prompt: "Quais estruturas formam o corpúsculo renal?", options: ["Glomérulo e cápsula glomerular", "Alça de Henle e ureter", "Bexiga e uretra", "Ducto coletor e pelve renal"], answer: 0, explanation: "O corpúsculo renal reúne o tufo capilar glomerular e a cápsula glomerular que o envolve.", sourceId: "openstaxKidney" },
  { id: "mq16", level: "Internato", system: "Endócrino", type: "Caso clínico", prompt: "Em um circuito de retroalimentação negativa, o aumento do produto final tende a produzir qual resposta?", options: ["Estimular indefinidamente sua própria liberação", "Bloquear toda sinalização neural", "Converter hormônio em anticorpo", "Reduzir o estímulo às etapas anteriores"], answer: 3, explanation: "Na retroalimentação negativa, a elevação do resultado regulado reduz estímulos prévios e ajuda a manter a homeostase.", sourceId: "openstaxEndocrine" },
  { id: "mq17", level: "Internato", system: "Respiratório", type: "Caso clínico", prompt: "Se a ventilação de um alvéolo diminui, mas a perfusão se mantém, qual relação fica comprometida?", options: ["Osso/músculo", "Filtração/secreção renal", "Ventilação/perfusão", "Aferência/eferência neural"], answer: 2, explanation: "A troca eficiente depende da compatibilidade entre ventilação alveolar e perfusão capilar.", sourceId: "openstaxRespiratory" },
  { id: "mq18", level: "Internato", system: "Linfático", type: "Múltipla escolha", prompt: "Uma função central dos vasos linfáticos é:", options: ["Transportar o oxigênio dos alvéolos até os tecidos periféricos", "Devolver o excesso de líquido intersticial ao sangue", "Conduzir a bile produzida no fígado até o duodeno", "Levar o filtrado glomerular dos túbulos até a bexiga"], answer: 1, explanation: "O sistema linfático drena fluido intersticial excedente e o devolve à corrente sanguínea.", sourceId: "openstaxImmune" },
  { id: "mq19", level: "Residência", system: "Urinário", type: "Caso clínico", prompt: "Qual conjunto representa componentes da barreira de filtração glomerular?", options: ["Endotélio fenestrado, membrana basal e fendas entre pedicelos", "Endotélio contínuo, membrana basal e junções oclusivas do túbulo", "Células mesangiais, túbulo proximal e alça de Henle", "Urotélio, lâmina própria e músculo detrusor da bexiga"], answer: 0, explanation: "A barreira inclui endotélio capilar fenestrado, membrana basal compartilhada e fendas de filtração entre prolongamentos dos podócitos.", sourceId: "openstaxKidney" },
  { id: "mq20", level: "Residência", system: "Musculoesquelético", type: "Múltipla escolha", prompt: "No ciclo de pontes cruzadas, a ligação de uma nova molécula de ATP à miosina favorece:", options: ["Abertura da valva aórtica", "Filtração no glomérulo", "Síntese de anticorpos", "Desprendimento da miosina da actina"], answer: 3, explanation: "A ligação de ATP permite que a cabeça de miosina se desprenda da actina antes de um novo ciclo.", sourceId: "openstaxMuscleContraction" },
  { id: "mq21", level: "Iniciante", system: "Tegumentar", type: "Múltipla escolha", prompt: "Quais são as duas camadas principais da pele?", options: ["Derme e periósteo", "Pleura e pericárdio", "Epiderme e derme", "Córtex e medula"], answer: 2, explanation: "A pele é formada por epiderme superficial e derme mais profunda; a hipoderme situa-se abaixo e conecta a pele aos planos profundos.", sourceId: "openstaxSkinLayers" },
  { id: "mq22", level: "Ciclo básico", system: "Tegumentar", type: "Múltipla escolha", prompt: "Por qual mecanismo a epiderme avascular recebe nutrientes?", options: ["Capilares próprios do estrato basal", "Difusão a partir de vasos da derme", "Absorção direta pelo estrato córneo", "Vasos linfáticos que cruzam a epiderme"], answer: 1, explanation: "Como a epiderme não possui vasos sanguíneos, seus tecidos recebem nutrientes por difusão a partir da rede vascular da derme.", sourceId: "openstaxSkinLayers" },
  { id: "mq23", level: "Ciclo clínico", system: "Tegumentar", type: "Caso clínico", prompt: "Durante calor intenso, qual resposta cutânea favorece diretamente a perda de calor por evaporação?", options: ["Produção de suor", "Contração do músculo eretor do pelo", "Crescimento ungueal", "Produção de sebo"], answer: 0, explanation: "A secreção das glândulas sudoríparas alcança a superfície e sua evaporação remove calor, contribuindo para a termorregulação.", sourceId: "openstaxSkinAccessories" },
  { id: "mq24", level: "Internato", system: "Tegumentar", type: "Caso clínico", prompt: "Uma perda extensa da barreira epidérmica aumenta mais diretamente quais riscos?", options: ["Retenção de calor pelo excesso de isolamento térmico", "Aumento da síntese cutânea de vitamina D", "Ganho de peso por absorção de líquidos", "Perda de água e entrada de microrganismos"], answer: 3, explanation: "A barreira cutânea reduz perda de água e dificulta a entrada de agentes externos; sua perda compromete essas duas funções essenciais.", sourceId: "openstaxSkin" },
  { id: "mq25", level: "Residência", system: "Tegumentar", type: "Múltipla escolha", prompt: "Qual estrato epidérmico contém células mitoticamente ativas que renovam queratinócitos?", options: ["Estrato córneo", "Camada reticular da derme", "Estrato basal", "Hipoderme"], answer: 2, explanation: "O estrato basal é a camada epidérmica profunda com células proliferativas que originam queratinócitos para as camadas superiores.", sourceId: "openstaxSkinLayers" },
  { id: "mq26", level: "Iniciante", system: "Sentidos especiais", type: "Múltipla escolha", prompt: "Qual estrutura da orelha interna participa diretamente da audição?", options: ["Tireoide", "Cóclea", "Baço", "Patela"], answer: 1, explanation: "A cóclea abriga o aparato receptor que transforma vibrações mecânicas em sinais relacionados à audição.", sourceId: "openstaxSenses" },
  { id: "mq27", level: "Ciclo básico", system: "Sentidos especiais", type: "Múltipla escolha", prompt: "Em qual camada do olho ficam os fotorreceptores?", options: ["Retina", "Esclera", "Cristalino", "Córnea"], answer: 0, explanation: "Bastonetes e cones são fotorreceptores localizados na retina, onde a energia luminosa inicia sua conversão em sinal neural.", sourceId: "openstaxSenses" },
  { id: "mq28", level: "Ciclo clínico", system: "Sentidos especiais", type: "Caso clínico", prompt: "Movimentos de rotação da cabeça são detectados principalmente por quais estruturas?", options: ["Cóclea", "Cristalino", "Botões gustativos", "Canais semicirculares"], answer: 3, explanation: "Os canais semicirculares participam da detecção de aceleração angular e fornecem informação essencial ao equilíbrio dinâmico.", sourceId: "openstaxSenses" },
  { id: "mq29", level: "Internato", system: "Sentidos especiais", type: "Múltipla escolha", prompt: "Qual nervo craniano conduz a informação visual da retina?", options: ["Nervo vago", "Nervo acessório", "Nervo óptico", "Nervo hipoglosso"], answer: 2, explanation: "Os axônios das células ganglionares da retina convergem para formar o nervo óptico, que conduz informação visual ao encéfalo.", sourceId: "openstaxSenses" },
  { id: "mq30", level: "Residência", system: "Sentidos especiais", type: "Múltipla escolha", prompt: "A transdução auditiva começa quando a vibração da membrana basilar desloca células receptoras localizadas em qual estrutura?", options: ["Câmara anterior do olho", "Órgão espiral da cóclea", "Epitélio olfatório", "Glândula parótida"], answer: 1, explanation: "O órgão espiral, localizado sobre a membrana basilar na cóclea, contém células ciliadas que convertem movimento mecânico em sinal receptor.", sourceId: "openstaxSenses" },
  { id: "mq31", level: "Iniciante", system: "Reprodutor", type: "Múltipla escolha", prompt: "Como são chamados os órgãos que produzem gametas?", options: ["Gônadas", "Ureteres", "Linfonodos", "Brônquios"], answer: 0, explanation: "Ovários e testículos são gônadas: órgãos que produzem gametas e também participam da secreção de hormônios reprodutivos.", sourceId: "openstaxReproductive" },
  { id: "mq32", level: "Ciclo básico", system: "Reprodutor", type: "Múltipla escolha", prompt: "Em qual estrutura testicular ocorre a espermatogênese?", options: ["Epidídimo", "Próstata", "Vesícula seminal", "Túbulos seminíferos"], answer: 3, explanation: "A produção de espermatozoides ocorre no epitélio dos túbulos seminíferos; o epidídimo participa de etapas posteriores de maturação.", sourceId: "openstaxReproductive" },
  { id: "mq33", level: "Ciclo clínico", system: "Reprodutor", type: "Caso clínico", prompt: "Qual camada uterina é eliminada durante a menstruação?", options: ["Estrato basal do endométrio", "Camada interna do miométrio", "Estrato funcional do endométrio", "Revestimento seroso do perimétrio"], answer: 2, explanation: "A queda hormonal leva à eliminação do estrato funcional do endométrio; o estrato basal permanece e participa de sua regeneração.", sourceId: "openstaxReproductive" },
  { id: "mq34", level: "Internato", system: "Reprodutor", type: "Múltipla escolha", prompt: "Qual evento hormonal desencadeia diretamente a ovulação no ciclo ovariano típico?", options: ["Queda isolada de ADH", "Pico de LH", "Pico de insulina", "Aumento de paratormônio"], answer: 1, explanation: "O aumento acentuado de hormônio luteinizante desencadeia mudanças no folículo dominante que culminam na liberação do oócito.", sourceId: "openstaxReproductive" },
  { id: "mq35", level: "Residência", system: "Reprodutor", type: "Múltipla escolha", prompt: "Qual sequência descreve corretamente o trajeto do espermatozoide após sair dos túbulos seminíferos?", options: ["Epidídimo → ducto deferente → ducto ejaculatório → uretra", "Epidídimo → ducto deferente → uretra → ducto ejaculatório", "Ducto deferente → epidídimo → ducto ejaculatório → uretra", "Epidídimo → vesícula seminal → ureter → uretra"], answer: 0, explanation: "Após vias intratesticulares, os espermatozoides chegam ao epidídimo, seguem pelo ducto deferente, ducto ejaculatório e finalmente pela uretra.", sourceId: "openstaxReproductive" },
  ...examQuestions,
];
