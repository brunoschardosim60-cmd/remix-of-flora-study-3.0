import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
vi.mock("@/components/BottomNav", () => ({ BottomNav: () => null }));

import SimuladoSemanal from "./SimuladoSemanal";

const questao = {
  enunciado: "Qual câmara recebe o sangue das veias pulmonares?",
  alternativas: { A: "Átrio direito", B: "Átrio esquerdo", C: "Ventrículo direito", D: "Ventrículo esquerdo", E: "Aorta" },
  correta: "B", explicacao: "As veias pulmonares chegam ao átrio esquerdo.", materia: "Biologia",
};
const open = () => render(<MemoryRouter><SimuladoSemanal /></MemoryRouter>);

describe("SimuladoSemanal", () => {
  beforeEach(() => invoke.mockReset());
  afterEach(cleanup);

  it("explica a falha em português, sem relógio, e deixa tentar de novo", async () => {
    invoke.mockResolvedValueOnce({ data: null, error: new Error("Failed to send a request to the Edge Function") });
    open();
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Não consegui montar o simulado agora");
    expect(document.body.textContent).not.toMatch(/Failed|Edge Function|\d\d:\d\d/);

    invoke.mockResolvedValueOnce({ data: { questoes: [questao], weakTopics: ["Biologia"] }, error: null });
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(await screen.findByText(questao.enunciado)).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("00:00")).toBeTruthy();
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it("trata uma resposta sem questões como falha", async () => {
    invoke.mockResolvedValueOnce({ data: { questoes: [] }, error: null });
    open();
    expect((await screen.findByRole("alert")).textContent).toContain("Tente de novo");
  });
});
