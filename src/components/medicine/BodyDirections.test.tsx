import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { anatomyStructures, type AnatomyStructure } from "@/lib/medicineData";
import { BodyAtlas } from "./BodyAtlas";
import {
  ANATOMICAL_DIRECTIONS,
  ANATOMICAL_PLANES,
  ANATOMICAL_POSITION_TEXT,
  BODY_SIDES_NOTE,
} from "./BodyDirections";

function DirectionsAtlasHarness() {
  const initial = anatomyStructures.find((structure) => structure.id === "heart") as AnatomyStructure;
  const [selected, setSelected] = useState<AnatomyStructure | null>(initial);

  return (
    <BodyAtlas
      level="Iniciante"
      activeLayer="organs"
      onLayerChange={() => undefined}
      selected={selected}
      onSelect={setSelected}
    />
  );
}

// A tela do Atlas é grande: com o computador cheio, percorrer todas as direções passa de 5 segundos.
vi.setConfig({ testTimeout: 20000 });

describe("BodyDirections guide in BodyAtlas", () => {
  it("esconde os pontos do atlas ao ligar Posições e devolve todos ao desligar", () => {
    render(<DirectionsAtlasHarness />);

    const pinsBefore = screen.getAllByRole("button", { name: /^Selecionar / });
    expect(pinsBefore.length).toBeGreaterThan(0);

    const toggle = screen.getByRole("button", { name: "Posições" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryAllByRole("button", { name: /^Selecionar / })).toHaveLength(0);
    expect(screen.getByText(ANATOMICAL_POSITION_TEXT)).toBeInTheDocument();
    expect(screen.getByText(BODY_SIDES_NOTE)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /direção Superior/i })).toBeInTheDocument();

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByText(ANATOMICAL_POSITION_TEXT)).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Selecionar / })).toHaveLength(pinsBefore.length);
  });

  it("mostra a frase, o exemplo e o desenho SVG de cada direção anatômica", () => {
    const { container } = render(<DirectionsAtlasHarness />);
    fireEvent.click(screen.getByRole("button", { name: "Posições" }));

    for (const item of ANATOMICAL_DIRECTIONS) {
      fireEvent.click(screen.getByRole("button", { name: item.label }));

      expect(screen.getByRole("heading", { level: 3, name: item.label })).toBeInTheDocument();
      expect(screen.getByText(item.sentence)).toBeInTheDocument();
      expect(screen.getByText(item.example)).toBeInTheDocument();
      expect(container.querySelector(`svg.bd-svg [data-direction="${item.id}"]`)).toBeInTheDocument();
    }
  });

  it("alterna para a aba Cortes e mostra frase, exemplo e plano SVG de cada corte", () => {
    const { container } = render(<DirectionsAtlasHarness />);
    fireEvent.click(screen.getByRole("button", { name: "Posições" }));
    fireEvent.click(screen.getByRole("tab", { name: "Cortes" }));

    for (const plane of ANATOMICAL_PLANES) {
      fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${plane.label.replace(/[()]/g, "\\$&")}`) }));

      expect(screen.getByRole("heading", { level: 3, name: plane.label })).toBeInTheDocument();
      expect(screen.getByText(plane.sentence)).toBeInTheDocument();
      expect(screen.getByText(plane.example)).toBeInTheDocument();
      expect(container.querySelector(`svg.bd-svg [data-plane="${plane.id}"]`)).toBeInTheDocument();
    }
  });

  it("acompanha direita e esquerda da pessoa do desenho ao virar de costas", () => {
    const { container } = render(<DirectionsAtlasHarness />);
    fireEvent.click(screen.getByRole("button", { name: "Posições" }));
    fireEvent.click(screen.getByRole("tab", { name: "Cortes" }));

    const svgTextFront = Array.from(container.querySelectorAll("svg.bd-svg text")).map((node) => node.textContent);
    expect(svgTextFront).toEqual(["Direita", "Esquerda", "Mediano"]);

    fireEvent.click(screen.getByRole("button", { name: "Ver de costas" }));

    const svgTextBack = Array.from(container.querySelectorAll("svg.bd-svg text")).map((node) => node.textContent);
    expect(svgTextBack).toEqual(["Esquerda", "Direita", "Mediano"]);
  });

  it("pratica sem desenho antes da resposta e mostra a resposta certa no boneco", () => {
    const { container } = render(<DirectionsAtlasHarness />);
    fireEvent.click(screen.getByRole("button", { name: "Posições" }));
    fireEvent.click(screen.getByRole("tab", { name: "Praticar" }));

    expect(container.querySelector("svg.bd-svg")).toBeNull();
    fireEvent.click(within(screen.getByRole("group", { name: "Opções de resposta" })).getAllByRole("button")[0]);

    expect(screen.getByText(/^(Certo|Errado): /)).toBeInTheDocument();
    expect(container.querySelector("svg.bd-svg [data-direction], svg.bd-svg [data-plane]")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(container.querySelector("svg.bd-svg")).toBeNull();
  });
});
