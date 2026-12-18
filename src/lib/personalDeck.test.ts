import { afterEach, expect, it } from "vitest";
import { deckFile, mergeDeck, personalDeck } from "./personalDeck";
import { medicineStorage } from "./medicineStorage";
import { reviewCard } from "@/components/medicine/medicalFsrs";

const card = { id: "desk-00000000-0000-4000-8000-000000000005", question: "Pergunta", answer: "Resposta" };
const copy = (when: number) =>
  deckFile.parse(
    JSON.parse(
      JSON.stringify({ version: 1, cards: [{ ...card, review: reviewCard(undefined, 3, new Date(when)) }] }),
    ),
  );
afterEach(() => localStorage.clear());
it("preserva a revisão mais recente em ambas as ordens sem duplicar", () => {
  const old = copy(1000),
    current = copy(3000);
  expect(mergeDeck(old, current)).toEqual(current);
  expect(mergeDeck(current, old)).toEqual(current);
  expect(mergeDeck(current, current)).toEqual(current);
});
it("bloqueia conteúdo conflitante, datas inválidas e ids de outros baralhos", () => {
  const data = copy(1000);
  expect(() => mergeDeck(data, { version: 1, cards: [{ ...card, answer: "Outro texto" }] })).toThrow();
  expect(() => deckFile.parse({ version: 1, cards: [{ ...card, id: "atlas-1" }] })).toThrow();
  data.cards[0].review!.due = "sem data";
  expect(() => deckFile.parse(data)).toThrow();
});
it("mantém a conta e os outros baralhos separados", () => {
  const local = medicineStorage("aluna");
  local.saveMedicineState("fsrs-medical-v1", { "atlas-1": { reps: 3 } });
  personalDeck("aluna").restore(copy(2000));
  expect(personalDeck("aluna").read()).toEqual(copy(2000));
  expect(personalDeck("outra").read().cards).toHaveLength(0);
  expect(local.loadMedicineState("fsrs-medical-v1", {})).toMatchObject({ "atlas-1": { reps: 3 } });
});
