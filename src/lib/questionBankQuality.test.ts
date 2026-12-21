import { describe, expect, it } from "vitest";
import { medicalQuestions } from "@/lib/medicineData";

/**
 * Pistas de forma deixam o estudante acertar sem ler o caso.
 * Estes limites valem para o banco inteiro e falham quando uma nova leva de questões
 * repete o padrão "a certa é a mais longa" ou concentra o gabarito numa letra.
 */
const multipleChoice = medicalQuestions.filter((q) => q.options.length >= 3);

describe("qualidade do banco de questões de Medicina", () => {
  it("não deixa a alternativa correta ser sistematicamente a mais longa", () => {
    const cued = multipleChoice.filter((q) => {
      const lengths = q.options.map((o) => o.length);
      const longest = Math.max(...lengths);
      return lengths[q.answer] === longest && lengths.filter((l) => l === longest).length === 1;
    });
    // Ao acaso, com 4 alternativas, a correta seria a mais longa em cerca de 25% das questões.
    expect(cued.length / multipleChoice.length, cued.map((q) => q.id).join(", ")).toBeLessThanOrEqual(0.35);
  });

  it("distribui o gabarito entre as letras", () => {
    const fourOptions = medicalQuestions.filter((q) => q.options.length === 4);
    const counts = [0, 1, 2, 3].map((i) => fourOptions.filter((q) => q.answer === i).length);
    for (const count of counts) expect(count / fourOptions.length, counts.join("/")).toBeLessThanOrEqual(0.4);
  });

  it("usa quatro alternativas nas questões de múltipla escolha e casos clínicos", () => {
    const short = medicalQuestions.filter((q) => q.type !== "Verdadeiro ou falso" && q.options.length < 4);
    expect(short.map((q) => q.id)).toEqual([]);
  });

  it("mantém o gabarito dentro das alternativas e sem alternativas repetidas", () => {
    for (const q of medicalQuestions) {
      expect(q.answer, q.id).toBeGreaterThanOrEqual(0);
      expect(q.answer, q.id).toBeLessThan(q.options.length);
      expect(new Set(q.options).size, q.id).toBe(q.options.length);
    }
  });
});
