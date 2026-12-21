import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WeeklySchedule } from "./WeeklySchedule";
import { dayIndex, nowAndNext } from "@/lib/weeklySchedule";
import type { Subject, WeeklySlot } from "@/lib/studyData";

vi.mock("sonner", () => ({ toast: vi.fn() }));

const grid = (horarios: string[], fill: Record<string, Subject> = {}): WeeklySlot[] =>
  horarios.flatMap((horario) =>
    [0, 1, 2, 3, 4, 5, 6].map((dia) => ({
      id: `${horario}-${dia}`,
      dia,
      horario,
      materia: fill[`${horario}-${dia}`] ?? null,
      descricao: "",
      concluido: false,
    })),
  );

function Harness({ start }: { start: WeeklySlot[] }) {
  const [slots, setSlots] = useState(start);
  return (
    <>
      <WeeklySchedule slots={slots} onChange={setSlots} subjects={["Matemática", "Biologia"]} />
      <output data-testid="state">{JSON.stringify(slots.filter((s) => s.materia).map((s) => [s.id, s.materia, s.concluido]))}</output>
    </>
  );
}
const state = () => JSON.parse(screen.getByTestId("state").textContent || "[]") as [string, string, boolean][];

afterEach(() => vi.useRealTimers());

describe("cronograma semanal: horários", () => {
  it("segunda é o dia 0 e domingo o 6", () => {
    expect(dayIndex(new Date(2026, 11, 21))).toBe(0); // segunda-feira
    expect(dayIndex(new Date(2026, 11, 27))).toBe(6); // domingo
  });

  it("acha o bloco de agora (até o próximo horário) e o próximo do dia", () => {
    const slots = grid(["08:00", "10:00", "14:00"], { "08:00-0": "Matemática", "14:00-0": "Biologia" });
    const at = (h: number, m = 0) => nowAndNext(slots, new Date(2026, 11, 21, h, m));
    expect(at(9, 30).current?.materia).toBe("Matemática"); // 08:00 vale até 10:00
    expect(at(9, 30).next?.materia).toBe("Biologia");
    expect(at(10, 5).current).toBeUndefined(); // 10:00 está vazio
    expect(at(14, 59).current?.materia).toBe("Biologia"); // último bloco vale 1 hora
    expect(at(15, 0).current).toBeUndefined();
    expect(nowAndNext(slots, new Date(2026, 11, 22, 9)).current).toBeUndefined(); // terça não tem nada
  });
});

describe("cronograma semanal: tela", () => {
  it("mostra hoje com o bloco de agora e marca como feito", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 21, 8, 20));
    render(<Harness start={grid(["08:00", "09:00"], { "08:00-0": "Matemática", "09:00-0": "Biologia" })} />);
    expect(screen.getByText(/Hoje, segunda/)).toBeInTheDocument();
    expect(screen.getByText("agora")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^08:00 Matemática\. Marcar como feito/ }));
    expect(state()).toContainEqual(["08:00-0", "Matemática", true]);
    expect(screen.getByText("1 de 2 feitos")).toBeInTheDocument();
  });

  it("o pincel preenche vários horários sem abrir o editor e a borracha apaga", () => {
    render(<Harness start={grid(["08:00", "09:00"])} />);
    fireEvent.click(screen.getByRole("button", { name: "Biologia" }));
    const cell = screen.getByRole("button", { name: "Colocar Biologia em Terça às 08:00" });
    fireEvent.pointerDown(cell, { button: 0 });
    fireEvent.pointerEnter(screen.getByRole("button", { name: "Colocar Biologia em Terça às 09:00" }));
    act(() => { window.dispatchEvent(new Event("pointerup")); });
    fireEvent.pointerEnter(screen.getByRole("button", { name: "Colocar Biologia em Quarta às 09:00" }));
    expect(state().map(([id]) => id).sort()).toEqual(["08:00-1", "09:00-1"]);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Apagar" }));
    fireEvent.pointerDown(screen.getByRole("button", { name: "Apagar Terça às 08:00" }), { button: 0 });
    expect(state().map(([id]) => id)).toEqual(["09:00-1"]);

    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: /Biologia, Terça às 09:00/ }));
    expect(screen.getByRole("combobox", { name: "Matéria de Terça às 09:00" })).toBeInTheDocument();
  });

  it("mostra as horas por matéria e começa uma nova semana sem apagar o plano", () => {
    const start = grid(["08:00", "09:00"], { "08:00-0": "Matemática", "09:00-0": "Matemática", "08:00-2": "Biologia" });
    start[0].concluido = true;
    render(<Harness start={start} />);
    expect(screen.getByRole("img", { name: "Horas por matéria: Matemática 2h, Biologia 1h" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Começar nova semana/ }));
    expect(state()).toEqual([
      ["08:00-0", "Matemática", false],
      ["08:00-2", "Biologia", false],
      ["09:00-0", "Matemática", false],
    ]);
  });
});
