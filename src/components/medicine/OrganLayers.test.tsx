import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { OrganLayers } from "./OrganLayers";
import { organStudies, organFor } from "./organStudies";
import { guidedRoutes } from "./guidedRoutes";
import { medicalPathologies } from "@/lib/medicalPathology";
import type { Specimen } from "./labData";

describe("Percursos integrados", () => {
  it.each([
    ["heart", 5.25, 4.5],
    ["lungs", 4.2, 2.4],
    ["brain", 80, 80],
    ["kidney", 10, 2],
    ["liver", 1500, 1250],
  ] as const)("confere o valor de referência e a previsão em %s", (id, base, target) => {
    const study = organStudies[id];
    expect(study.calculate(study.dials.map((d) => d[5]))).toBeCloseTo(base);
    expect(study.calculate(study.experiment[1])).toBeCloseTo(target);
    expect(study.features).toHaveLength(3);
    expect(study.development).toHaveLength(4);
    const pathology = medicalPathologies.find((p) => p.id === id)!;
    expect(pathology.visuals[1].source.url).toMatch(/^https:/);
  });

  it("marca como certa a estrutura que a pergunta da lâmina descreve", () => {
    const right = Object.fromEntries(Object.entries(organStudies).map(([id, s]) => [id, s.features[s.answer][2]]));
    expect(right).toEqual({
      heart: "Disco intercalar",
      lungs: "Pneumócito tipo II",
      kidney: "Espaço capsular",
      liver: "Espaço porta",
      brain: "Bainha de mielina",
    });
  });

  it("conecta os seis modelos às disciplinas e a perguntas distintas", () => {
    const keys = Object.keys(organFor) as Specimen[];
    expect(keys).toHaveLength(6);
    for (const id of keys) {
      const steps = guidedRoutes[id]!.steps;
      expect(new Set(steps.map((s) => s.name)).size).toBe(steps.length);
      steps.forEach((step) => expect(new Set(step.options).size).toBe(3));
    }
  });

  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
      this.dispatchEvent(new Event("close"));
    };
  });
  afterEach(() => {
    cleanup();
    localStorage.removeItem("test.layers");
  });
  function launch() {
    const jump = vi.fn();
    render(
      <OrganLayers
        organ="lungs"
        storageKey="test.layers"
        location="Hilo"
        landmarks={["Hilo", "Brônquio"]}
        jump={jump}
      />,
    );
    fireEvent.click(screen.getByText("Fisiologia"));
    return { jump, dialog: within(screen.getByRole("dialog")) };
  }
  it("mantém o experimento entre disciplinas e permite voltar à anatomia", () => {
    const { jump, dialog } = launch();
    fireEvent.click(dialog.getByText("Diminui"));
    expect(JSON.parse(localStorage.getItem("test.layers")!)[0]).toBe(true);
    fireEvent.click(dialog.getByText("Histologia", { selector: "nav button" }));
    fireEvent.click(dialog.getByText("Lâmina real"));
    expect(dialog.getByRole("img").getAttribute("src")).toContain("emphysema");
    fireEvent.click(dialog.getByText("Fisiologia", { selector: "nav button" }));
    expect(dialog.getByLabelText("Volume por respiração")).toHaveValue("250");
    fireEvent.click(dialog.getByText("Brônquio"));
    expect(jump).toHaveBeenCalledWith(1);
  });
  it("separa os acertos independentes das sequências com pista", () => {
    const { dialog } = launch();
    fireEvent.click(dialog.getByText("Embriologia", { selector: "nav button" }));
    expect(dialog.getByRole("img").getAttribute("aria-label")).toContain("Um broto");
    fireEvent.click(dialog.getByText("Pôr as etapas em ordem"));
    fireEvent.click(dialog.getByText("Os alvéolos"));
    for (const [name] of organStudies.lungs.development) fireEvent.click(dialog.getByRole("button", { name }));
    expect(JSON.parse(localStorage.getItem("test.layers")!)[2]).toBe(false);
  });
});
