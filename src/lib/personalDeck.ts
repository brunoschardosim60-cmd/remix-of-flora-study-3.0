import { z } from "zod";
import type { CardInput } from "ts-fsrs";
import { medicineStorage } from "./medicineStorage";

const progress = z.object({
  due: z.string().datetime(),
  last_review: z.string().datetime(),
  stability: z.number().positive().finite(),
  difficulty: z.number().min(1).max(10),
  reps: z.number().int().nonnegative(),
  lapses: z.number().int().nonnegative(),
  learning_steps: z.number().int().nonnegative(),
  scheduled_days: z.number().int().nonnegative(),
  state: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  elapsed_days: z.number().int().nonnegative().optional(),
});
export const deckFile = z.object({
  version: z.literal(1),
  cards: z
    .array(
      z.object({
        id: z.string().regex(/^desk-[0-9a-f-]{36}$/i),
        question: z.string().trim().min(1).max(400),
        answer: z.string().trim().min(1).max(2400),
        // Só a foto pequena que o corpo 3D tira: nenhum endereço de fora entra por aqui.
        image: z.string().regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/).max(80000).optional(),
        review: progress.optional(),
      }),
    )
    .max(10000),
});
export type PersonalDeck = z.infer<typeof deckFile>;

export function mergeDeck(a: PersonalDeck, b: PersonalDeck): PersonalDeck {
  const map = new Map<string, PersonalDeck["cards"][number]>();
  for (const c of [...a.cards, ...b.cards]) {
    const prev = map.get(c.id);
    if (prev && (prev.question !== c.question || prev.answer !== c.answer))
      throw Error("Um cartão tem textos diferentes nas duas cópias. Nenhum texto foi substituído.");
    if (
      !prev ||
      (c.review && (!prev.review || Date.parse(c.review.last_review) > Date.parse(prev.review.last_review)))
    )
      map.set(c.id, c);
    // Uma cópia antiga pode não ter a foto: ela não some por isso.
    const image = c.image ?? prev?.image;
    if (image) map.set(c.id, { ...map.get(c.id)!, image });
  }
  return deckFile.parse({ version: 1, cards: [...map.values()] });
}

export function personalDeck(userId: string) {
  const store = medicineStorage(userId),
    notes = "desk-cards-v1",
    fsrs = "fsrs-medical-v1";
  function read() {
    const reviews = store.loadMedicineState<Record<string, CardInput>>(fsrs, {});
    const cards = store.loadMedicineState<PersonalDeck["cards"]>(notes, []);
    return deckFile.parse({ version: 1, cards: cards.map((c) => ({ ...c, review: reviews[c.id] })) });
  }
  function restore(incoming: PersonalDeck) {
    const combined = mergeDeck(read(), incoming);
    const reviews = store.loadMedicineState<Record<string, CardInput>>(fsrs, {});
    const cards = combined.cards.map(({ id, question, answer, image, review }) => {
      if (review) reviews[id] = review as CardInput;
      return { id, question, answer, ...(image && { image }) };
    });
    if (!store.saveMedicineState(notes, cards)) throw Error("Sem espaço para os cartões neste navegador.");
    if (!store.saveMedicineState(fsrs, reviews))
      throw Error("Cartões salvos, mas faltou espaço para o agendamento. Libere espaço e tente novamente.");
    return { cards, reviews };
  }
  return { read, restore };
}
