import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PracticeLab } from "./PracticeLab";

const key = "flora.practice.aluna.exams-v1";
function exam(userId = "aluna", record = vi.fn()) {
  return render(
    <PracticeLab station={false} userId={userId} record={record} review={vi.fn()} tutor={vi.fn()} cards={vi.fn()} />,
  );
}
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  localStorage.clear();
});

describe("Continuidade do simulado", () => {
  it("mantém escolhas e prazo na aba e separa contas", () => {
    const view = exam();
    fireEvent.click(screen.getByText("Iniciar simulado"));
    fireEvent.click(view.container.querySelector(".ms-choice")!);
    const before = JSON.parse(sessionStorage.getItem(key)!);
    view.unmount();
    const other = exam("outra");
    expect(screen.getByText("Iniciar simulado")).toBeVisible();
    other.unmount();
    const restored = exam();
    expect(restored.container.querySelector(".ms-choice")).toHaveAttribute("aria-pressed", "true");
    expect(JSON.parse(sessionStorage.getItem(key)!).deadline).toBe(before.deadline);
  });

  it("entrega automaticamente uma única vez quando o prazo já passou", () => {
    const view = exam();
    fireEvent.click(screen.getByText("Iniciar simulado"));
    view.unmount();
    const run = JSON.parse(sessionStorage.getItem(key)!);
    sessionStorage.setItem(key, JSON.stringify({ ...run, start: Date.now() - 60000, deadline: Date.now() - 1 }));
    const record = vi.fn();
    const restored = exam("aluna", record);
    expect(record).toHaveBeenCalledTimes(run.items.length);
    expect(sessionStorage.getItem(key)).toBeNull();
    restored.unmount();
    exam("aluna", record);
    expect(record).toHaveBeenCalledTimes(run.items.length);
  });

  it("descarta um rascunho inválido sem perder o acesso à prova", () => {
    sessionStorage.setItem(key, '{"items":[]}');
    exam();
    expect(screen.getByText("Iniciar simulado")).toBeVisible();
    expect(sessionStorage.getItem(key)).toBeNull();
  });
});
