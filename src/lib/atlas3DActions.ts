import { medicineStorage } from "./medicineStorage";

type PersonalCard = { id: string; question: string; answer: string };
type NotebookContext = {
  section: string;
  origin?: string;
  label: string;
  summary?: string;
};

export function saveAtlas3DCard(userId: string, question: string, answer: string) {
  const store = medicineStorage(userId);
  const key = "desk-cards-v1";
  const saved = store.loadMedicineState<PersonalCard[]>(key, []);
  const front = question.trim();
  const back = answer.trim();
  const layer = front.slice(front.lastIndexOf(" · ") + 3);
  if (saved.some((card) => card.answer === back && card.question.startsWith("Que estrutura é esta: ") && card.question.endsWith(` · ${layer}`)))
    return "duplicate" as const;
  if (!store.saveMedicineState(key, [...saved, { id: "desk-" + crypto.randomUUID(), question: front, answer: back }]))
    return "error" as const;
  return "saved" as const;
}

export function atlas3DNotebookContext(label: string, english: string, explanation?: string) {
  return {
    section: "atlas" as const,
    label,
    summary: [`Em inglês: ${english}`, explanation].filter(Boolean).join(" "),
  };
}

export function saveNotebookContext(userId: string, context: NotebookContext) {
  return medicineStorage(userId).saveMedicineState("notebook_context", context);
}
