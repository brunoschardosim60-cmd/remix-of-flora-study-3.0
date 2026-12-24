export type MedicalAssetCategory = "Camadas" | "Órgãos" | "Sistemas" | "Patologia" | "Desenvolvimento";

export interface NotebookMedicalAsset {
  id: string;
  label: string;
  description: string;
  src: string;
  category: MedicalAssetCategory;
  orientation?: "Anterior" | "Posterior";
  /** O arquivo contém canal alfa real e entra no papel como recorte. */
  transparent: boolean;
  suggestedWidth?: number;
}

const atlasAsset = (
  id: string,
  label: string,
  description: string,
  layer: string,
  orientation: "Anterior" | "Posterior",
): NotebookMedicalAsset => ({
  id: `${id}-${orientation.toLocaleLowerCase("pt-BR")}`,
  label: `${label} · vista ${orientation.toLocaleLowerCase("pt-BR")}`,
  description,
  src: `/medicine/atlas/${layer}-${orientation.toLocaleLowerCase("pt-BR")}-v4.webp`,
  category: "Camadas",
  orientation,
  transparent: true,
  suggestedWidth: 430,
});

export const notebookMedicalAssets: NotebookMedicalAsset[] = [
  atlasAsset("surface", "Superfície corporal", "As partes do corpo vistas por fora.", "surface", "Anterior"),
  atlasAsset("surface", "Superfície corporal", "As partes do corpo vistas por fora.", "surface", "Posterior"),
  atlasAsset("muscular", "Sistema muscular", "Os principais músculos, vistos de frente.", "muscular", "Anterior"),
  atlasAsset("muscular", "Sistema muscular", "Os músculos das costas, dos braços e das pernas.", "muscular", "Posterior"),
  atlasAsset("skeletal", "Esqueleto", "Os ossos do corpo, vistos de frente.", "skeletal", "Anterior"),
  atlasAsset("skeletal", "Esqueleto", "Os ossos do corpo, vistos de costas.", "skeletal", "Posterior"),
  atlasAsset("vascular", "Vasos sanguíneos", "O caminho das principais artérias e veias.", "vascular", "Anterior"),
  atlasAsset("vascular", "Vasos sanguíneos", "Trajetos vasculares em vista posterior.", "vascular", "Posterior"),
  atlasAsset("nervous", "Sistema nervoso", "O encéfalo, a medula espinal e os nervos.", "nervous", "Anterior"),
  atlasAsset("nervous", "Sistema nervoso", "A medula espinal e o caminho dos nervos, vistos de costas.", "nervous", "Posterior"),
  atlasAsset("organs", "Órgãos internos", "Onde fica cada órgão, visto de frente.", "organs", "Anterior"),
  atlasAsset("organs", "Órgãos internos", "Onde fica cada órgão, visto de costas.", "organs", "Posterior"),
  ...([
    ["organ-heart", "Coração · vista anterior", "O coração por fora, com as coronárias e a saída dos grandes vasos.", "heart-anterior-v1.png", 390],
    ["organ-brain", "Encéfalo · vista lateral", "O cérebro, o cerebelo e o tronco do encéfalo, vistos de lado.", "brain-lateral-v1.png", 520],
    ["organ-lungs", "Pulmões e vias aéreas", "A traqueia, os brônquios, os lobos e o hilo, por onde entram os vasos.", "lungs-anterior-v1.png", 410],
    ["organ-liver", "Fígado e vesícula biliar", "O fígado visto por baixo, com a vesícula e os vasos que entram nele.", "liver-inferior-v1.png", 540],
    ["organ-urinary", "Sistema urinário isolado", "Os rins, as suprarrenais, os ureteres e a bexiga, ligados como no corpo.", "urinary-system-anterior-v1.png", 390],
    ["organ-digestive", "Trato digestório isolado", "O esôfago, o estômago, o fígado, o pâncreas e os intestinos juntos.", "digestive-system-anterior-v1.png", 400],
  ] as Array<[string, string, string, string, number]>).map(([id, label, description, file, suggestedWidth]) => ({
    id,
    label,
    description,
    src: `/medicine/organs/${file}`,
    category: "Órgãos" as const,
    transparent: true,
    suggestedWidth: Number(suggestedWidth),
  })),
  ...[
    ["cardiovascular", "Sistema cardiovascular", "O coração, os grandes vasos e o caminho do sangue pelo corpo.", "cardiovascular-v1.png"],
    ["respiratory", "Sistema respiratório", "O caminho do ar, os pulmões e o lugar em que ele troca gases com o sangue.", "respiratory-v1.png"],
    ["nervous-system", "Sistema nervoso", "O encéfalo e a medula espinal, e os nervos que saem deles.", "nervous-v1.png"],
    ["digestive", "Sistema digestório", "O caminho da comida e os órgãos que ajudam na digestão.", "digestive-v1.png"],
    ["musculoskeletal", "Sistema musculoesquelético", "Os ossos, as articulações e os músculos trabalhando juntos.", "musculoskeletal-v1.png"],
    ["endocrine", "Sistema endócrino", "As glândulas que fabricam os hormônios.", "endocrine-v1.png"],
    ["urinary", "Sistema urinário", "Os rins, os ureteres, a bexiga e o caminho da urina.", "urinary-v1.png"],
    ["immune", "Sistema imune e linfático", "Os órgãos de defesa e o caminho da linfa.", "immune-v1.png"],
    ["integumentary", "Sistema tegumentar", "A pele, os pelos e as unhas, e como eles protegem o corpo.", "integumentary-v1.png"],
    ["special-senses", "Órgãos dos sentidos", "Os órgãos da visão, da audição, do equilíbrio, do olfato e do paladar.", "special-senses-v1.png"],
  ].map(([id, label, description, file]) => ({ id, label, description, src: `/medicine/systems/${file}`, category: "Sistemas" as const, transparent: true, suggestedWidth: 460 })),
  ...[
    ["pathology-lungs", "Pulmões · saudável e enfisema", "O pulmão sadio ao lado do pulmão com enfisema.", "lungs-emphysema-comparison-v1.png"],
    ["pathology-heart", "Coração · saudável e pós-infarto", "O coração sadio ao lado do coração com a cicatriz do infarto.", "heart-infarction-comparison-v1.png"],
    ["pathology-liver", "Fígado · saudável e cirrose", "O fígado sadio, liso, ao lado do fígado com cirrose, cheio de nódulos.", "liver-cirrhosis-comparison-v1.png"],
    ["pathology-kidney", "Rim · saudável e hidronefrose", "O rim sadio ao lado do rim dilatado, com a urina represada.", "kidney-hydronephrosis-comparison-v1.png"],
    ["pathology-brain", "Cérebro · saudável e AVC isquêmico", "O cérebro sadio ao lado do cérebro com uma área sem sangue. O lugar é ilustrativo.", "brain-stroke-comparison-v1.png"],
  ].map(([id, label, description, file]) => ({ id, label, description, src: `/medicine/pathology/${file}`, category: "Patologia" as const, transparent: true, suggestedWidth: 620 })),
  ...[
    ["week-1", "Primeira semana após a fecundação", "O óvulo fecundado se divide e vira uma bolinha de células.", "week-1-v1.png"],
    ["weeks-2-3", "Semanas 2 e 3 após a fecundação", "O embrião gruda no útero e forma as três camadas que dão origem ao corpo.", "weeks-2-3-v1.png"],
    ["weeks-3-8", "Semanas 3 a 8 após a fecundação", "O corpo se dobra, e os órgãos começam a se formar.", "weeks-3-8-v2.png"],
    ["fetal-period", "Período fetal", "O corpo cresce, e os órgãos amadurecem.", "fetal-period-v1.png"],
    ["neonatal", "Transição neonatal", "O que muda no corpo do bebê quando ele nasce.", "neonatal-transition-v1.png"],
    ["infancy", "Lactente e primeira infância", "O bebê cresce e aprende a se mexer, a andar e a falar.", "infancy-toddler-v1.png"],
    ["childhood", "Infância", "Como o corpo cresce durante a infância.", "childhood-v1.png"],
    ["adolescence", "Adolescência", "O que muda no corpo na puberdade.", "adolescence-v1.png"],
    ["adult", "Adulto jovem", "O corpo no começo da vida adulta.", "early-adulthood-v1.png"],
    ["middle-adulthood", "Meia-idade", "O que muda aos poucos no corpo na meia-idade.", "middle-adulthood-v1.png"],
    ["late-adulthood", "Envelhecimento", "O que muda no corpo com a idade. Varia muito de pessoa para pessoa.", "late-adulthood-v1.png"],
  ].map(([id, label, description, file]) => ({ id, label, description, src: `/medicine/development/${file}`, category: "Desenvolvimento" as const, transparent: false, suggestedWidth: 600 })),
];

/** Adiciona metadados de edição às figuras médicas já existentes nos templates. */
export function prepareMedicalNotebookHtml(html: string) {
  return html.replace(/<img\s+([^>]*src=["']\/medicine\/(?:atlas|organs|systems|pathology)\/[^"']+["'][^>]*)>/gi, (match, attributes: string) => {
    if (/data-medical-asset=/i.test(attributes)) return match;
    return `<img ${attributes} data-medical-asset="template" data-transparent="true" data-wrap="true" data-alignment="left" width="430">`;
  });
}
