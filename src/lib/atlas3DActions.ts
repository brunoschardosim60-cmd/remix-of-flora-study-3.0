import type { MedicalNotebookContext } from "./medicalContextPage";
import { medicineStorage } from "./medicineStorage";

type PersonalCard = { id: string; question: string; answer: string; image?: string };
/** As fotos dividem com a agenda o espaço de 5 MB do navegador: cem ocupam perto de 1 MB. */
const photoLimit = 100;

/** Cartão pessoal com a foto da peça. Sem a foto, a pergunta não teria como ser respondida. */
export function saveAtlas3DCard(userId: string, { title, layer, image }: { title: string; layer: string; image?: string }) {
  if (!image) return "error" as const;
  const store = medicineStorage(userId), key = "desk-cards-v1";
  const saved = store.loadMedicineState<PersonalCard[]>(key, []);
  const question = `Que estrutura é esta, em destaque? · ${layer}`;
  if (saved.some((card) => card.question === question && card.answer === title)) return "duplicate" as const;
  if (saved.filter((card) => card.image).length >= photoLimit) return "full" as const;
  const card = { id: "desk-" + crypto.randomUUID(), question, answer: title, image };
  return store.saveMedicineState(key, [...saved, card]) ? "saved" as const : "error" as const;
}

/** Guarda a peça para o caderno, junto com as que ainda esperam. Devolve quantas são, ou 0 se não coube. */
export function sendPieceToNotebook(userId: string, piece: { label: string; english: string; explanation?: string }) {
  const store = medicineStorage(userId), key = "notebook_context";
  const waiting = store.loadMedicineState<MedicalNotebookContext | null>(key, null)?.pieces ?? [];
  const summary = [`Em inglês: ${piece.english}.`, piece.explanation].filter(Boolean).join(" ");
  const pieces = [...waiting.filter((other) => other.label !== piece.label), { label: piece.label, summary }];
  const label = pieces.length > 1 ? `${pieces[0].label} e mais ${pieces.length - 1}` : piece.label;
  return store.saveMedicineState(key, { section: "atlas3d", origin: "Corpo 3D", label, pieces }) ? pieces.length : 0;
}
