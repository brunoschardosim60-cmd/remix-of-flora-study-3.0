import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AcademicHome } from "./AcademicHome";
import { emptyAgenda } from "@/lib/academicPlan";
import { emptyMedicineLearningState, medicineCompetencyProgress } from "@/lib/medicineLearning";
import { toLocalDateStr } from "@/lib/dateUtils";

const storageKey = "flora.medicine.user.test.agenda";
const renderHome = (pending = 0, go = vi.fn()) => render(<MemoryRouter><AcademicHome
  userId="test"
  level="Primeiro semestre"
  hours={8}
  competencies={medicineCompetencyProgress(emptyMedicineLearningState)}
  pending={pending}
  go={go}
  open3D={vi.fn()}
  tutor={vi.fn()}
/></MemoryRouter>);

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it("prioriza erros, depois cartões vencidos e abre o atalho Cartões", () => {
  const course = crypto.randomUUID();
  const today = toLocalDateStr(new Date());
  localStorage.setItem(storageKey, JSON.stringify({
    ...emptyAgenda,
    courses: [{ id: course, name: "Anatomia", semester: 1, difficulty: "Média" }],
    entries: [{
      id: crypto.randomUUID(), course, title: "Estudo de hoje", module: "",
      type: "Estudo", date: today, time: "09:00", minutes: 50, done: false,
    }],
  }));
  localStorage.setItem("flora.medicine.user.test.fsrs-medical-v1", JSON.stringify({
    card: { due: "2000-01-01T00:00:00.000Z" },
  }));
  const go = vi.fn();

  renderHome(1, go);
  expect(screen.getByRole("heading", { name: "Retome seus erros" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Abrir revisão" }));
  expect(go).toHaveBeenLastCalledWith("review");

  cleanup();
  renderHome(0, go);
  expect(screen.getByRole("heading", { name: "Revise 1 cartão de hoje" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Abrir cartões" }));
  expect(go).toHaveBeenLastCalledWith("cards");
});

describe("montagem do primeiro semestre", () => {
  it("mostra a opção na agenda vazia e cria somente disciplinas marcadas", () => {
    renderHome();
    fireEvent.click(screen.getByRole("button", { name: "Montar meu 1º semestre" }));
    expect(screen.getByText("Cada faculdade monta a grade de um jeito. Ajuste para a sua.")).toBeVisible();
    fireEvent.click(screen.getByRole("checkbox", { name: "Histologia" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Embriologia" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Fisiologia" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Nome de Anatomia" }), { target: { value: "Anatomia I" } });
    fireEvent.click(screen.getByRole("button", { name: "Montar meu 1º semestre" }));

    const saved = JSON.parse(localStorage.getItem(storageKey)!);
    expect(saved.courses.map((course: { name: string }) => course.name)).toEqual(["Anatomia I", "Bioquímica"]);
    expect(screen.queryByRole("button", { name: "Montar meu 1º semestre" })).toBeNull();
  });

  it("não mostra a opção quando já existe uma disciplina", () => {
    localStorage.setItem(storageKey, JSON.stringify({
      ...emptyAgenda,
      courses: [{ id: crypto.randomUUID(), name: "Anatomia", semester: 1, difficulty: "Média" }],
    }));

    renderHome();
    expect(screen.queryByRole("button", { name: "Montar meu 1º semestre" })).toBeNull();
  });

  it("em outro semestre só oferece cadastrar a disciplina", () => {
    localStorage.setItem(storageKey, JSON.stringify({ ...emptyAgenda, semester: 5 }));
    renderHome();
    expect(screen.queryByRole("button", { name: "Montar meu 1º semestre" })).toBeNull();
    expect(screen.getByRole("button", { name: "Nova disciplina" })).toBeVisible();
  });
});
