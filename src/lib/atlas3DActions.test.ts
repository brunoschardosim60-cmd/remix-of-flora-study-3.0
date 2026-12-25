import { afterEach, expect, it } from "vitest";
import { contextPages } from "./medicalContextPage";
import { atlas3DNotebookContext, saveAtlas3DCard, saveNotebookContext } from "./atlas3DActions";
import { medicineStorage } from "./medicineStorage";

afterEach(() => localStorage.clear());

it("salva o cartão pessoal uma vez, no formato da Mesa de estudo", () => {
  const question = "Que estrutura é esta: Tronco · Músculos";
  expect(saveAtlas3DCard("aluna", question, "Diafragma")).toBe("saved");
  expect(saveAtlas3DCard("aluna", "Que estrutura é esta: Braço · Músculos", "Diafragma")).toBe("duplicate");
  const cards = medicineStorage("aluna").loadMedicineState<{ id: string; question: string; answer: string }[]>("desk-cards-v1", []);
  expect(cards).toHaveLength(1);
  expect(cards[0]).toMatchObject({ id: expect.stringMatching(/^desk-[0-9a-f-]{36}$/i), question, answer: "Diafragma" });
});

it("guarda a seleção para o caderno com o nome e os textos já exibidos no 3D", () => {
  const context = atlas3DNotebookContext("Diafragma", "Diaphragm", "Separa as cavidades torácica e abdominal.");
  const notebookContext = { ...context, origin: "Órgãos e camadas" };
  expect(saveNotebookContext("aluna", notebookContext)).toBe(true);
  const saved = medicineStorage("aluna").loadMedicineState<typeof notebookContext | null>("notebook_context", null);
  expect(saved).toEqual(notebookContext);
  const page = contextPages(saved!)[0].html;
  expect(page).toContain("<h1>Diafragma</h1>");
  expect(page).toContain("Em inglês: Diaphragm");
  expect(page).toContain("Separa as cavidades torácica e abdominal.");
});
