import { it, expect, vi } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import { casesByExam, examQuestions } from "@/lib/diagnosticCases";
import { medicalQuestions, medicalSources } from "@/lib/medicineData";
import { DiagnosticRound } from "./DiagnosticRound";

it("integra as decisões ao simulado sem revelar o laudo na primeira etapa", () => {
  expect(examQuestions).toHaveLength(18);
  for (const c of casesByExam) {
    c.decisions.forEach((d, i) => {
      const q = medicalQuestions.find((q) => q.id === "laudo-" + c.id + "-" + i)!;
      expect(q.prompt).toContain(d.prompt);
      expect(q.prompt.includes(c.result)).toBe(i > 0);
      expect(q.options).toHaveLength(4);
      expect(q.options[q.answer]).toBe(d.options[d.answer][0]);
      expect(q.level).toBe(d.level);
      expect(medicalSources[q.sourceId].url).toBe(c.source);
      expect(medicalSources[q.sourceId].clinicalReview).toBeUndefined();
    });
  }
});
it("libera achados por etapa, preserva a tentativa na troca de caso e permite refazer", () => {
  const record = vi.fn();
  const { container } = render(<DiagnosticRound initial="rim" record={record} />);
  const button = (name: string) => screen.getByRole("button", { name });
  const answer = (n: number) => fireEvent.click(container.querySelectorAll(".dx-choice")[n]);
  const rim = casesByExam.find((c) => c.id === "rim")!;
  const wrong = (stage: number) => (rim.decisions[stage].answer + 1) % 4;
  expect(screen.queryByText(/Creatinina atual/)).toBeNull();
  expect(button("2 · Laudo")).toBeDisabled();
  answer(rim.decisions[0].answer);
  answer(wrong(0));
  expect(record).toHaveBeenCalledTimes(1);
  expect(record).toHaveBeenCalledWith(expect.objectContaining({ id: "semiology:laudo-rim-0", correct: true }));
  fireEvent.click(button("Abrir laudo"));
  expect(screen.getByText(/Creatinina atual/)).toBeVisible();
  answer(rim.decisions[1].answer);
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "0" } });
  expect(screen.queryByText(/Creatinina atual/)).toBeNull();
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "3" } });
  answer(wrong(2));
  expect(screen.getByText("2 de 3 acertos")).toBeVisible();
  fireEvent.click(button("Refazer caso"));
  expect(button("2 · Laudo")).toBeDisabled();
  expect(record).toHaveBeenCalledTimes(3);
});
it("numera os casos pelo total cadastrado", () => {
  render(<DiagnosticRound initial="rim" />);
  const total = String(casesByExam.length).padStart(2, "0");
  expect(screen.getByText("CASO 04 / " + total)).toBeVisible();
});
