import { it, expect, vi } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import { casesByExam, examQuestions } from "@/lib/diagnosticCases";
import { medicalQuestions, medicalSources } from "@/lib/medicineData";
import { DiagnosticRound } from "./DiagnosticRound";

it("integra as decisões ao simulado sem revelar o laudo na primeira etapa", () => {
  expect(examQuestions).toHaveLength(18);
  for (const c of casesByExam) {
    c.decisions.forEach(([prompt, key, ...options], i) => {
      const q = medicalQuestions.find((q) => q.id === "laudo-" + c.id + "-" + i)!;
      expect(q.prompt).toContain(prompt);
      expect(q.prompt.includes(c.result)).toBe(i > 0);
      expect(q.options[q.answer]).toBe(options[key][0]);
      expect(medicalSources[q.sourceId].url).toBe(c.source);
    });
  }
});
it("libera achados por etapa, preserva a tentativa na troca de caso e permite refazer", () => {
  const record = vi.fn();
  const { container } = render(<DiagnosticRound initial="rim" record={record} />);
  const button = (name: string) => screen.getByRole("button", { name });
  const answer = (n: number) => fireEvent.click(container.querySelectorAll(".dx-choice")[n]);
  expect(screen.queryByText(/Creatinina atual/)).toBeNull();
  expect(button("2 · Laudo")).toBeDisabled();
  answer(2);
  answer(1);
  expect(record).toHaveBeenCalledTimes(1);
  expect(record).toHaveBeenCalledWith(expect.objectContaining({ id: "semiology:laudo-rim-0", correct: true }));
  fireEvent.click(button("Abrir laudo"));
  expect(screen.getByText(/Creatinina atual/)).toBeVisible();
  answer(0);
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "0" } });
  expect(screen.queryByText(/Creatinina atual/)).toBeNull();
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "3" } });
  answer(2);
  expect(screen.getByText("2 de 3 acertos")).toBeVisible();
  fireEvent.click(button("Refazer caso"));
  expect(button("2 · Laudo")).toBeDisabled();
  expect(record).toHaveBeenCalledTimes(3);
});
