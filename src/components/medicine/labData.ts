export const specimens = {
  skull: [
    "Crânio",
    "musculoskeletal",
    "Ossos, dentes e cartilagens nasais. Gire a peça para examinar a base e as órbitas.",
  ],
  face: [
    "Cabeça · superfície",
    "surface",
    "Regiões da cabeça e da orelha. As cores distinguem áreas da superfície.",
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
  chest: [
    "Caixa torácica",
    "musculoskeletal",
    "Costelas, cartilagens costais, esterno e vértebras torácicas.",
  ],
  male: [
    "Homem na maca",
    "male",
    "Manequim de treino · Planos ilustrativos no tronco. Escolha uma camada ou aproxime uma região.",
  ],
  female: [
    "Mulher na maca",
    "female",
    "Manequim de treino · Planos ilustrativos do tronco. Mesma base BodyParts3D, sem anatomia reprodutiva específica.",
  ],
  heart: [
    "Coração",
    "heart-interior",
    "Câmaras, septo, valvas e músculos papilares. O modelo não inclui a superfície coronária externa.",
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
  { title: "Órgãos", items: ["heart", "lung", "brain", "liver", "left", "right"] },
  { title: "Bactérias", items: ["bacillus", "coccus"] },
  { title: "Moléculas", items: ["dna", "hb"] },
  { title: "Maca", items: ["male", "female"] },
  { title: "Regiões", items: ["skull", "face", "hand", "foot", "spine", "chest"] },
];
export const sectionAxes = ["Frontal", "Lateral", "Horizontal"];
export type PartInfo = { name: string; raw: string; color: string; id: number };
export const isMolecule = (s: Specimen) => s === "dna" || s === "hb";
export const isBacterium = (s: Specimen) => s === "bacillus" || s === "coccus";
export function validSpecimen(key: string | null): key is Specimen {
  return !!key && Object.prototype.hasOwnProperty.call(specimens, key);
}
export const isBed = (s: Specimen) => s === "male" || s === "female";
export const isRegion = (s: Specimen) => ["musculoskeletal", "surface"].includes(specimens[s][1]);
export const sourceFor = (s: Specimen) =>
  isRegion(s)
    ? ["Z-Anatomy · CC BY-SA ↗", "/medicine/models/ATTRIBUTION.md"]
    : isBed(s)
      ? ["BodyParts3D · DBCLS ↗", "/medicine/models/ATTRIBUTION.md"]
      : isMolecule(s)
        ? ["PDB · " + specimens[s][1] + " ↗", "https://www.rcsb.org/structure/" + specimens[s][1]]
        : isBacterium(s)
          ? [
              "OpenStax · 3.3 ↗",
              "https://openstax.org/books/microbiology/pages/3-3-unique-characteristics-of-prokaryotic-cells",
            ]
          : ["Human Reference Atlas · NIH 3D ↗", "/medicine/models/ATTRIBUTION.md"];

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
      if (!atom.element || ![atom.x, atom.y, atom.z].every(Number.isFinite))
        throw Error("Coordenadas inválidas");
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
