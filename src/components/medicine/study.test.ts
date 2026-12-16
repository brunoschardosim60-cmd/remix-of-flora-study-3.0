import { it, expect } from "vitest";
import { reviewCard } from "./medicalFsrs";
import { redistribute, emptyAgenda, type Entry, type Agenda } from "@/lib/academicPlan";

it("retoma um cartão FSRS salvo sem mexer no baralho SM-2", () => {
  const start = new Date(2026, 11, 16, 10);
  const first = reviewCard(undefined, 3, start);
  const again = reviewCard(undefined, 1, start);
  expect(first.due.getTime()).toBeGreaterThan(again.due.getTime());
  const next = reviewCard(JSON.parse(JSON.stringify(first)), 3, first.due);
  expect(next.reps).toBe(2);
  expect(next.due.getTime()).toBeGreaterThan(first.due.getTime());
});
const task: Entry = {
  id: "1",
  course: "A",
  title: "Estudo atrasado",
  minutes: 30,
  date: "2026-12-14",
  time: "08:00",
  type: "Estudo",
  done: false,
  module: "",
};
const agenda: Agenda = {
  ...emptyAgenda,
  courses: [
    { id: "A", name: "A", semester: 1, difficulty: "Alta" },
    { id: "B", name: "B", semester: 2, difficulty: "Leve" },
  ],
  entries: [
    task,
    { ...task, id: "2", type: "Prova", date: "2026-12-16", time: "10:00" },
    { ...task, id: "3", course: "B", date: "2026-12-16", time: "08:00", minutes: 45, type: "Aula" },
  ],
};
it("só sugere horários livres, antes da prova, sem duplicar a atividade", () => {
  const plan = redistribute(agenda, new Date(2026, 11, 16, 7), 480, 1200, 10, 0, 0);
  expect(plan).toEqual([{ ...task, date: "2026-12-16", time: "08:45" }]);
  expect(agenda.entries[0].date).toBe("2026-12-14");
  expect(redistribute(agenda, new Date(2026, 11, 16, 9, 40), 480, 1200, 10, 0, 0)).toHaveLength(0);
  expect(redistribute(agenda, new Date(2026, 11, 16, 7), 540, 480, 10, 0, 0)).toHaveLength(0);
  expect(redistribute(agenda, new Date(2026, 11, 16, 7), 480, 1200, 10, 600, 0)).toHaveLength(0);
});
