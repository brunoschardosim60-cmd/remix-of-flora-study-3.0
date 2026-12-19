import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent, renderHook, act } from "@testing-library/react";
import { createTopic } from "@/lib/studyData";
import { anamnesisCases } from "@/lib/anamnesisSimulation";
import { InterviewReview } from "./InterviewReview";
import { recentAnswers, type AnswerRow } from "./AttemptReview";
import { useDayPlan, suggestPlan } from "../dashboard/DayPlan";
import { MedicalLibrary } from "./MedicalLibrary";
afterEach(() => {
  cleanup();
  localStorage.clear();
});
describe("Prática orientada", () => {
  it("prioriza atrasos, divide o tempo e mantém as escolhas por pessoa", () => {
    const topics = ["A", "B", "C"].map((name) => createTopic(name, "Matemática", "2026-06-08", false, [7]));
    topics[1].quizLastScore = 50;
    topics[2].revisions[0].scheduledDate = "2026-06-03";
    const slots = suggestPlan(topics, "2026-06-09", 45);
    expect(slots.map((s) => s.id)).toEqual([topics[2].id, topics[1].id]);
    expect(slots.reduce((n, s) => n + s.minutes, 0)).toBe(45);
    const plan = renderHook(({ user }) => useDayPlan(user, topics), { initialProps: { user: "A" } });
    act(() => plan.result.current.save(slots));
    expect(plan.result.current.topic?.tema).toBe("C");
    plan.rerender({ user: "B" });
    expect(plan.result.current.slots).toHaveLength(0);
    plan.rerender({ user: "A" });
    expect(plan.result.current.slots).toHaveLength(2);
  });
  it("usa a última resposta de cada item e trata a dúvida separadamente", () => {
    const row: AnswerRow = {
      id: "q",
      choice: null,
      correct: false,
      flag: false,
      label: "",
      expected: "a",
      explanation: "",
      prompt: "",
      sourceId: "",
    };
    const history = [{ when: 1, rows: [row] }, { when: 0 }];
    const fixed = { ...row, choice: "a", correct: true };
    expect(recentAnswers([{ when: 2, rows: [fixed] }, ...history]).recovered).toEqual([fixed]);
    expect(recentAnswers([{ when: 2, rows: [{ ...fixed, flag: true }] }, ...history]).open).toHaveLength(1);
  });
  it("permite repetir a pergunta antes de comparar hipóteses", () => {
    const scenario = anamnesisCases[0],
      gap = scenario.questions.find((q) => q.value === "critical")!;
    render(<InterviewReview scenario={scenario} asked={[]} missed={[gap]} summary="Resumo" />);
    expect(screen.queryByText(gap.answer)).toBeNull();
    for (const action of ["Praticar de novo", "Concluir esta revisão"]) {
      fireEvent.change(screen.getByRole("textbox"), { target: { value: "Poderia explicar o que sentiu?" } });
      fireEvent.click(screen.getByText("Comparar com o roteiro"));
      expect(screen.getByText(gap.answer)).toBeVisible();
      fireEvent.click(screen.getByText(action));
    }
    fireEvent.click(screen.getByText(scenario.differentials[0]));
    expect(screen.getByRole("option", { name: gap.answer })).toBeInTheDocument();
  });
  it("oculta as duas colunas e revela uma célula por vez", () => {
    vi.stubGlobal("requestAnimationFrame", () => 0);
    try {
      render(<MedicalLibrary userId="a" tutor={vi.fn()} atlas={vi.fn()} />);
      fireEvent.change(screen.getByLabelText("Tipo de fonte"), { target: { value: "Patologias" } });
      fireEvent.click(screen.getAllByText("Comparar fichas")[0]);
      fireEvent.click(screen.getAllByText("Comparar com esta")[0]);
      fireEvent.click(screen.getByText("Ocultar respostas"));
      const cells = screen.getAllByText("Revelar");
      fireEvent.click(cells[0]);
      expect(screen.getAllByText("Revelar")).toHaveLength(cells.length - 1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
