import { afterEach, expect, it } from "vitest";
import { saveAtlas3DCard, sendPieceToNotebook } from "./atlas3DActions";
import { contextPages, type MedicalNotebookContext } from "./medicalContextPage";
import { medicineStorage } from "./medicineStorage";
import { personalDeck } from "./personalDeck";

const image = "data:image/jpeg;base64,/9j/4AAQ", store = medicineStorage("aluna");
type Card = { id: string; question: string; answer: string; image?: string };
const cards = () => store.loadMedicineState<Card[]>("desk-cards-v1", []);
afterEach(() => localStorage.clear());

it("guarda o cartão com a foto uma vez só, sem a resposta na pergunta", () => {
  const card = { title: "Diafragma", layer: "Músculos", image };
  expect(saveAtlas3DCard("aluna", card)).toBe("saved");
  expect(saveAtlas3DCard("aluna", card)).toBe("duplicate");
  expect(cards()).toEqual([{ id: expect.stringMatching(/^desk-[0-9a-f-]{36}$/i), question: expect.not.stringContaining("Diafragma"), answer: "Diafragma", image }]);
});

it("não cria cartão sem foto nem deixa as fotos ocuparem o navegador todo", () => {
  expect(saveAtlas3DCard("aluna", { title: "Fêmur", layer: "Esqueleto" })).toBe("error");
  for (let i = 0; i < 100; i++) saveAtlas3DCard("aluna", { title: `Peça ${i}`, layer: "Esqueleto", image });
  expect(saveAtlas3DCard("aluna", { title: "Fêmur", layer: "Esqueleto", image })).toBe("full");
  expect(cards()).toHaveLength(100);
});

it("a cópia do baralho leva a foto e a traz de volta", () => {
  saveAtlas3DCard("aluna", { title: "Fêmur", layer: "Esqueleto", image });
  const copy = personalDeck("aluna").read(), older = { ...copy, cards: copy.cards.map(({ image: _photo, ...card }) => card) };
  personalDeck("aluna").restore(older);
  expect(cards()[0].image).toBe(image);
  personalDeck("outra").restore(copy);
  expect(personalDeck("outra").read().cards[0].image).toBe(image);
});

it("junta na mesma página do caderno as peças enviadas em sequência", () => {
  expect(sendPieceToNotebook("aluna", { label: "Diafragma", english: "Diaphragm", explanation: "Separa o tórax do abdome." })).toBe(1);
  expect(sendPieceToNotebook("aluna", { label: "Fêmur", english: "Femur" })).toBe(2);
  expect(sendPieceToNotebook("aluna", { label: "Fêmur", english: "Femur" })).toBe(2);
  const saved = store.loadMedicineState<MedicalNotebookContext | null>("notebook_context", null)!;
  const page = contextPages(saved)[0];
  expect(page.title).toBe("Diafragma e mais 1");
  for (const text of ["<h2>Diafragma</h2>", "Em inglês: Diaphragm. Separa o tórax do abdome.", "<h2>Fêmur</h2>"]) expect(page.html).toContain(text);
});
