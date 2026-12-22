export const specimens = {
  skull: [
    "Crânio",
    "musculoskeletal",
    "Ossos, dentes e cartilagens nasais. Gire a peça para examinar a base e as órbitas.",
  ],
  face: [
    "Cabeça · superfície",
    "surface",
    "Regiões da cabeça e da orelha, com os olhos no lugar. Toque numa área para ver o nome.",
  ],
  hand: [
    "Mão direita",
    "musculoskeletal",
    "Carpo, metacarpo e falanges. Selecione uma peça para estudar seus contornos.",
  ],
  foot: [
    "Pé direito",
    "musculoskeletal",
    "Tarso, metatarso e falanges. Gire a peça para examinar a face plantar.",
  ],
  spine: [
    "Coluna vertebral",
    "musculoskeletal",
    "Vértebras, sacro e cóccix. Use a separação para explorar peças adjacentes.",
  ],
  chest: ["Caixa torácica", "musculoskeletal", "Costelas, cartilagens costais, esterno e vértebras torácicas."],
  male: ["Homem em pé", "male", "Z-Anatomy · Encaixe aproximado. D e E indicam os lados do corpo."],
  female: [
    "Mulher em pé",
    "female",
    "Z-Anatomy · Mesma base interna com proporções adaptadas. D e E indicam os lados do corpo.",
  ],
  heart: [
    "Coração",
    "heart-interior",
    "Vista interna com câmaras, septo, valvas e músculos papilares. Ative Fluxo para seguir o sangue.",
  ],
  lung: [
    "Pulmões",
    "lung-female",
    "Segmentos, hilos e ramificações brônquicas. Sem traqueia, brônquios principais ou alvéolos individuais.",
  ],
  brain: ["Encéfalo", "brain-female", "Regiões corticais, núcleos, ventrículos e tronco encefálico."],
  liver: ["Fígado", "liver-female", "Segmentos, superfícies, impressões e ligamentos."],
  left: ["Rim esquerdo", "kidney-left-female", "Cápsula, córtex, coluna, hilo e pirâmides renais."],
  right: ["Rim direito", "kidney-right-female", "Cápsula, córtex, coluna, hilo e pirâmides renais."],
  cell: [
    "Célula humana",
    "",
    "Célula animal nucleada em corte. Selecione uma organela para ver sua função e use Isolar para examiná-la.",
  ],
  hepatocyte: [
    "Hepatócito",
    "",
    "Célula do fígado em corte. Compare a face sinusoidal com o canalículo biliar na lateral. As dimensões das organelas são ilustrativas.",
  ],
  proximalCell: [
    "Célula do túbulo proximal",
    "",
    "Epitélio renal em corte. A borda em escova fica no alto, voltada para o filtrado. Observe as mitocôndrias entre as pregas da base.",
  ],
  mitosis: [
    "Mitose",
    "",
    "Uma célula humana se dividindo em duas. Deixe a animação seguir ou escolha uma fase; toque numa peça para ver o nome.",
  ],
  ribosome: [
    "Ribossomo 80S",
    "",
    "Tradução no citosol humano. Compare as subunidades, os três sítios com RNA transportador e a proteína nascente.",
  ],
  virus: [
    "Vírus de RNA envelopado",
    "",
    "Exemplo esquemático de vírion. Remova o envelope e o capsídeo para encontrar o genoma. A arquitetura varia entre vírus.",
  ],
  blood: [
    "Sangue periférico",
    "",
    "Hemácias, os cinco tipos de leucócito e plaquetas na mesma escala. A quantidade é ilustrativa: no sangue há cerca de 500 a 1.000 hemácias para cada leucócito. Cores como no esfregaço corado.",
  ],
  bacillus: [
    "Bacilo Gram-negativo",
    "",
    "Esquema sem escala. Duas membranas e uma camada fina de peptidoglicano entre elas.",
  ],
  coccus: [
    "Coco Gram-positivo",
    "",
    "Esquema sem escala. Parede espessa de peptidoglicano sobre a membrana plasmática.",
  ],
  myocyte: [
    "Cardiomiócitos",
    "",
    "Três células do músculo cardíaco unidas por discos intercalares. A do meio está aberta para mostrar miofibrilas, sarcômeros e mitocôndrias. Esquema sem escala.",
  ],
  alveolus: [
    "Alvéolos pulmonares",
    "",
    "Bronquíolo respiratório, ducto e sacos alveolares envolvidos pela rede capilar. Um alvéolo está aberto. Esquema sem escala.",
  ],
  lobule: [
    "Lóbulo hepático",
    "",
    "Lâminas de hepatócitos entre a veia central e as seis tríades portais. Esquema sem escala; no fígado humano os limites do lóbulo são pouco nítidos.",
  ],
  eye: [
    "Olho em corte",
    "",
    "Olho direito visto pelo lado, cortado ao meio: as três túnicas, o cristalino, os humores e os seis músculos que movem o olho. Os raios de luz e o objeto não estão em escala.",
  ],
  nephron: [
    "Néfron",
    "",
    "Do corpúsculo renal ao ducto coletor, com os vasos que acompanham os túbulos. Esquema sem escala; o néfron real é mais longo e enovelado.",
  ],
  neuron: [
    "Neurônio",
    "",
    "Neurônio multipolar do sistema nervoso central, com mielina formada por um oligodendrócito. Esquema sem escala.",
  ],
  dna: [
    "DNA · forma B",
    "1BNA",
    "Dupla hélice sintética de 12 pares de bases. Raio X · 1,9 Å. Cores por fita e elemento.",
  ],
  hb: [
    "Hemoglobina",
    "2DN2",
    "Hemoglobina humana desoxigenada. Raio X · 1,25 Å. Isole um grupo heme para ver o ferro.",
  ],
} as const;

export type Specimen = keyof typeof specimens;
export const collections: { title: string; items: Specimen[] }[] = [
  { title: "Órgãos", items: ["heart", "lung", "brain", "eye", "liver", "left", "right"] },
  { title: "Unidades dos órgãos", items: ["myocyte", "alveolus", "lobule", "nephron", "neuron"] },
  { title: "Microscopia", items: ["cell", "hepatocyte", "proximalCell", "mitosis", "blood", "ribosome", "bacillus", "coccus", "virus"] },
  { title: "Moléculas", items: ["dna", "hb"] },
  { title: "Corpo", items: ["male", "female"] },
  { title: "Regiões", items: ["skull", "face", "hand", "foot", "spine", "chest"] },
];
export const sectionAxes = ["Frontal", "Lateral", "Horizontal"];
export type BodySystem = "skin" | "fat" | "muscle" | "bone" | "nervous" | "artery" | "vein" | "organ";
export type PartInfo = { system?: BodySystem; name: string; raw: string; color: string; id: number };
export const isMolecule = (s: Specimen) => s === "dna" || s === "hb";
export const isBacterium = (s: Specimen) => s === "bacillus" || s === "coccus";
export const isUnit = (s: Specimen) => ["myocyte", "alveolus", "lobule", "nephron", "neuron"].includes(s);
export const isMicro = (s: Specimen) =>
  isBacterium(s) || isUnit(s) || ["cell", "hepatocyte", "proximalCell", "mitosis", "blood", "ribosome", "virus"].includes(s);
const unitSources: Partial<Record<Specimen, [string, string]>> = {
  hepatocyte: ["Colorado State University · Hepatócitos ↗", "https://vivo.colostate.edu/hbooks/pathphys/digestion/liver/histo_hcytes.html"],
  proximalCell: ["Loyola University Chicago · Túbulo proximal ↗", "https://www.stritch.luc.edu/lumen/meded/histo/frames/histo16.html"],
  myocyte: ["OpenStax · Músculo cardíaco ↗", "https://openstax.org/books/anatomy-and-physiology-2e/pages/19-2-cardiac-muscle-and-electrical-activity"],
  alveolus: ["OpenStax · Sistema respiratório ↗", "https://openstax.org/books/anatomy-and-physiology-2e/pages/22-1-organs-and-structures-of-the-respiratory-system"],
  lobule: ["OpenStax · Fígado ↗", "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder"],
  nephron: ["OpenStax · Néfron ↗", "https://openstax.org/books/anatomy-and-physiology-2e/pages/25-4-microscopic-anatomy-of-the-kidney"],
  neuron: ["OpenStax · Tecido nervoso ↗", "https://openstax.org/books/anatomy-and-physiology-2e/pages/12-2-nervous-tissue"],
  mitosis: ["OpenStax · Divisão celular ↗", "https://openstax.org/books/anatomy-and-physiology-2e/pages/3-5-cell-growth-and-division"],
  eye: ["OpenStax · Os sentidos: visão ↗", "https://openstax.org/books/anatomy-and-physiology-2e/pages/14-1-sensory-perception"],
};
export function validSpecimen(key: string | null): key is Specimen {
  return !!key && Object.prototype.hasOwnProperty.call(specimens, key);
}
export const isBody = (s: Specimen) => s === "male" || s === "female";
export const isRegion = (s: Specimen) => ["musculoskeletal", "surface"].includes(specimens[s][1]);
export const sourceFor = (s: Specimen) =>
  unitSources[s] ??
  (s === "cell"
    ? [
        "OpenStax · Células ↗",
        "https://openstax.org/books/microbiology/pages/3-4-unique-characteristics-of-eukaryotic-cells",
      ]
    : s === "ribosome"
      ? [
          "OpenStax · Tradução ↗",
          "https://openstax.org/books/biology-2e/pages/15-5-ribosomes-and-protein-synthesis",
        ]
      : s === "virus"
        ? ["OpenStax · Vírus ↗", "https://openstax.org/books/microbiology/pages/6-1-viruses"]
        : s === "blood"
          ? [
              "OpenStax · Leucócitos e plaquetas ↗",
              "https://openstax.org/books/anatomy-and-physiology-2e/pages/18-4-leukocytes-and-platelets",
            ]
          : isRegion(s)
            ? ["Z-Anatomy · CC BY-SA ↗", "/medicine/models/ATTRIBUTION.md"]
            : isBody(s)
              ? ["BodyParts3D · DBCLS e Z-Anatomy ↗", "/medicine/models/ATTRIBUTION.md"]
              : isMolecule(s)
                ? ["PDB · " + specimens[s][1] + " ↗", "https://www.rcsb.org/structure/" + specimens[s][1]]
                : isBacterium(s)
                  ? [
                      "OpenStax · 3.3 ↗",
                      "https://openstax.org/books/microbiology/pages/3-3-unique-characteristics-of-prokaryotic-cells",
                    ]
                  : ["Human Reference Atlas · NIH 3D ↗", "/medicine/models/ATTRIBUTION.md"]);

export const elements: Record<string, string> = {
  C: "Carbono",
  N: "Nitrogênio",
  O: "Oxigênio",
  P: "Fósforo",
  S: "Enxofre",
  FE: "Ferro",
};
export type Atom = {
  name: string;
  residue: string;
  number: number;
  chain: string;
  element: string;
  x: number;
  y: number;
  z: number;
};
export function parseAtoms(text: string) {
  return text
    .split(/\r?\n/)
    .filter((line) => /^(ATOM {2}|HETATM)/.test(line))
    .map((line) => {
      const atom: Atom = {
        name: line.slice(12, 16).trim(),
        residue: line.slice(17, 20).trim(),
        chain: line[21],
        number: Number(line.slice(22, 26)),
        element: line.slice(76, 78).trim(),
        x: Number(line.slice(30, 38)),
        y: Number(line.slice(38, 46)),
        z: Number(line.slice(46, 54)),
      };
      if (!atom.element || ![atom.x, atom.y, atom.z].every(Number.isFinite)) throw Error("Coordenadas inválidas");
      return atom;
    });
}
export function groupAtoms(atoms: Atom[]) {
  const groups = new Map<string, Atom[]>();
  for (const atom of atoms) {
    const id = (atom.residue === "HEM" ? "Heme · " : "Cadeia ") + atom.chain;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id)!.push(atom);
  }
  return groups;
}

export const bodyRegions: [string, number, number, number, "posterior"?][] = [
  // Label, vertical center, lateral center, framing height, optional view mode.
  ["Cabeça e pescoço", 2.84, 0, 1.58],
  ["Tórax", 1.75, 0, 1.95],
  ["Abdome", 0.91, 0, 1.78],
  ["Costas", 1.41, 0, 2.62, "posterior"],
  ["Pelve", 0, 0, 1.92],
  ["Braço direito", 1.14, -0.93, 2.6],
  ["Braço esquerdo", 1.14, 0.93, 2.6],
  ["Mão direita", -0.35, -1.1, 1.48],
  ["Mão esquerda", -0.35, 1.1, 1.48],
  ["Coxas", -0.88, 0, 1.95],
  ["Joelhos", -1.82, 0, 1.46],
  ["Pernas", -2.35, 0, 2.27],
  ["Pés", -3.23, 0, 1.52],
];

export const bodyViews: { title: string; systems: BodySystem[] }[] = [
  { title: "Pele", systems: ["skin", "fat", "muscle", "bone", "nervous", "artery", "vein", "organ"] },
  { title: "Subcutâneo", systems: ["fat", "muscle", "bone", "nervous", "artery", "vein", "organ"] },
  { title: "Músculos", systems: ["muscle", "bone", "nervous", "artery", "vein", "organ"] },
  { title: "Ossos", systems: ["bone"] },
  { title: "Nervos", systems: ["nervous"] },
  { title: "Artérias", systems: ["artery"] },
  { title: "Veias", systems: ["vein"] },
  { title: "Vasos", systems: ["artery", "vein"] },
  { title: "Ver órgãos", systems: ["organ"] },
  { title: "Ossos, nervos e vasos", systems: ["bone", "nervous", "artery", "vein"] },
];
export function bodyMask(parts: PartInfo[], systems: BodySystem[]) {
  return parts.filter((p) => p.system && !systems.includes(p.system)).map((p) => p.id);
}
