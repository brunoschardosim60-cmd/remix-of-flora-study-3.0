import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const insert = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }) }),
      insert: (rows: unknown) => {
        insert(rows);
        return Promise.resolve({ error: null });
      },
    }),
  },
}));

import { AddTopicForm } from "@/components/AddTopicForm";
import { StudyGoalsCard } from "@/components/StudyGoalsCard";
import { WeeklyRevisionSummary } from "@/components/WeeklyRevisionSummary";
import { scheduleSpacedReviews } from "@/lib/spacedReviews";
import { getWeekRevisionSummary, type StudyTopic } from "@/lib/studyData";

// Segunda-feira, 21/12/2026, 21h30 no relógio do aluno. No Brasil já é terça em UTC.
describe("datas depois das 21h", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 21, 21, 30));
    insert.mockClear();
    localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("agenda a primeira revisão para amanhã, não para depois de amanhã", async () => {
    await scheduleSpacedReviews("u1", "t1", "Biologia", [1, 3]);
    expect(insert.mock.calls[0][0].map((r: { scheduled_date: string }) => r.scheduled_date)).toEqual(["2026-12-22", "2026-12-24"]);
  });

  it("pula o feriado para o dia seguinte", async () => {
    localStorage.setItem("feriados_br_2026", JSON.stringify([{ date: "2026-12-24" }, { date: "2026-12-25" }]));
    await scheduleSpacedReviews("u1", "t1", "Biologia", [3]);
    expect(insert.mock.calls[0][0][0].scheduled_date).toBe("2026-12-26");
  });

  it("marca segunda na revisão da semana", () => {
    const topic = {
      id: "t1", tema: "Coração", materia: "Biologia", studyDate: "2026-12-21",
      revisions: [{ id: "r1", scheduledDate: "2026-12-22", completed: false }],
    } as unknown as StudyTopic;
    render(<WeeklyRevisionSummary topics={[topic]} />);
    expect(screen.getByText("Seg").className).toContain("text-primary");
    expect(screen.getByText("Ter").className).not.toContain("text-primary");
  });

  it("no domingo ainda mostra a semana que está terminando", () => {
    vi.setSystemTime(new Date(2026, 11, 27, 10, 0));
    const { startStr, endStr } = getWeekRevisionSummary([]);
    expect([startStr, endStr]).toEqual(["2026-12-21", "2026-12-27"]);
  });

  it("sugere o dia de hoje ao adicionar um tópico", () => {
    const { container } = render(<AddTopicForm onAdd={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Adicionar tópico/i }));
    expect(container.querySelector<HTMLInputElement>('input[type="date"]')?.value).toBe("2026-12-21");
  });

  it("não soma na semana o estudo de domingo à noite", () => {
    const session = (day: number, hour: number, hours: number) => ({
      id: `${day}`, start: new Date(2026, 11, day, hour).toISOString(), end: null, durationMs: hours * 3_600_000,
    });
    render(
      <StudyGoalsCard
        goals={{ weeklyHours: 10, monthlyHours: 40, weeklyRevisions: 0, weeklyTopics: 0 } as never}
        sessions={[session(20, 22, 5), session(21, 20, 2)]}
        topics={[]}
        isLoggedIn
        onSaveGoals={vi.fn()}
      />,
    );
    expect(document.body.textContent).toContain("Horas/Semana2/");
    expect(document.body.textContent).toContain("Horas/Mês7/");
  });
});
