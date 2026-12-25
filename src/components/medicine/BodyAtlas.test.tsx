import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { anatomyPositionFor, anatomyStructures, type AnatomyStructure } from "@/lib/medicineData";
import { atlasCanvasStructures, atlasPinLimitForZoom, BodyAtlas, minAtlasPinGapPx } from "./BodyAtlas";

function AtlasHarness() {
  const initial = anatomyStructures.find((structure) => structure.id === "heart") as AnatomyStructure;
  const [selected, setSelected] = useState<AnatomyStructure | null>(initial);

  return <BodyAtlas
    level="Iniciante"
    activeLayer="organs"
    onLayerChange={() => undefined}
    selected={selected}
    onSelect={setSelected}
  />;
}

function SurfaceAtlasHarness() {
  const initial = anatomyStructures.find((structure) => structure.id === "skin") as AnatomyStructure;
  const [selected, setSelected] = useState<AnatomyStructure | null>(initial);

  return <BodyAtlas
    level="Iniciante"
    activeLayer="surface"
    onLayerChange={() => undefined}
    selected={selected}
    onSelect={setSelected}
  />;
}

function LevelAtlasHarness() {
  const initial = (anatomyStructures.find((structure) => structure.id === "aorta")
    ?? anatomyStructures.find((structure) => structure.layer === "vascular")) as AnatomyStructure;
  const [selected, setSelected] = useState<AnatomyStructure | null>(initial);
  const [level, setLevel] = useState<"Iniciante" | "Residência">("Iniciante");

  return <>
    <button onClick={() => setLevel("Iniciante")}>Nível Iniciante</button>
    <button onClick={() => setLevel("Residência")}>Nível Residência</button>
    <BodyAtlas
      level={level}
      activeLayer="vascular"
      onLayerChange={() => undefined}
      selected={selected}
      onSelect={setSelected}
    />
  </>;
}

function dispatchPointer(target: Element, type: string, values: { pointerId: number; button?: number; clientX?: number; clientY?: number; pointerType?: string; isPrimary?: boolean }) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(event, {
    pointerId: { value: values.pointerId },
    button: { value: values.button ?? 0 },
    clientX: { value: values.clientX ?? 0 },
    clientY: { value: values.clientY ?? 0 },
    pointerType: { value: values.pointerType ?? "mouse" },
    isPrimary: { value: values.isPrimary ?? true },
  });
  fireEvent(target, event);
}

describe("BodyAtlas selection flow", () => {
  it("prioritizes the main visible structures in every atlas layer", () => {
    const expectedByLayer = {
      surface: ["skin", "sternal-region", "abdominal-region"],
      muscular: ["deltoid", "pectoralis-major", "rectus-abdominis"],
      skeletal: ["rib-1", "humerus", "femur", "tibia"],
      vascular: ["aorta", "superior-vena-cava", "femoral-artery"],
      nervous: ["cerebrum", "vagus-nerve", "median-nerve"],
      organs: ["heart", "lungs", "liver", "stomach"],
    } as const;

    for (const [layer, expectedIds] of Object.entries(expectedByLayer)) {
      const visible = anatomyStructures.filter((structure) => structure.layer === layer && anatomyPositionFor(structure, "anterior"));
      const prioritized = atlasCanvasStructures(visible, 18, false).map((structure) => structure.id);
      for (const id of expectedIds) expect(prioritized, `${layer}: ${id}`).toContain(id);
    }

    // Os rins ficam no fundo da barriga: só aparecem de costas.
    const fromBehind = anatomyStructures.filter((structure) => structure.layer === "organs" && anatomyPositionFor(structure, "posterior"));
    expect(atlasCanvasStructures(fromBehind, 18, false).map((structure) => structure.id)).toContain("kidneys");

    const anteriorSkeleton = anatomyStructures.filter((structure) => structure.layer === "skeletal" && anatomyPositionFor(structure, "anterior"));
    expect(atlasCanvasStructures(anteriorSkeleton, 18, false).map((structure) => structure.id)).not.toContain("stapes");
  });

  it("reveals fine structures progressively across the zoom range", () => {
    const base = atlasPinLimitForZoom(18, 80, 1);
    const intermediate = atlasPinLimitForZoom(18, 80, 1.3);
    const maximum = atlasPinLimitForZoom(18, 80, 1.5);

    expect(base).toBe(18);
    expect(intermediate).toBeGreaterThan(base);
    expect(intermediate).toBeLessThan(maximum);
    expect(maximum).toBe(80);
  });

  it("selects a structure without opening the detail dialog", () => {
    render(<AtlasHarness />);

    fireEvent.click(screen.getByRole("button", { name: /^Pulmões/ }));

    expect(screen.getByRole("heading", { level: 3, name: "Pulmões" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps the visible marker set stable when a body marker is selected", () => {
    render(<AtlasHarness />);
    const markersBefore = screen.getAllByRole("button", { name: /^Selecionar / });
    const labelsBefore = markersBefore.map((marker) => marker.getAttribute("aria-label"));

    fireEvent.click(markersBefore[1]);

    const labelsAfter = screen.getAllByRole("button", { name: /^Selecionar / })
      .map((marker) => marker.getAttribute("aria-label"));
    expect(labelsAfter).toEqual(labelsBefore);
  });

  it("controls atlas zoom with the mouse wheel", () => {
    render(<AtlasHarness />);
    const stage = screen.getByLabelText(/use a roda do mouse para controlar o zoom/i);
    const initialMarkerCount = screen.getAllByRole("button", { name: /^Selecionar / }).length;

    expect(fireEvent.wheel(stage, { deltaY: -100 })).toBe(false);
    expect(screen.getByText("110%")).toBeInTheDocument();

    fireEvent.wheel(stage, { deltaY: 100 });
    expect(screen.getByText("100%")).toBeInTheDocument();

    fireEvent.wheel(stage, { deltaY: -100 });
    fireEvent.wheel(stage, { deltaY: -100 });
    fireEvent.wheel(stage, { deltaY: -100 });
    expect(screen.getByText("130%")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Selecionar / }).length).toBeGreaterThan(initialMarkerCount);
  });

  it("counter-scales markers and reduces their visible size while zooming", () => {
    render(<AtlasHarness />);
    const stage = screen.getByLabelText(/use a roda do mouse para controlar o zoom/i);
    const marker = screen.getAllByRole("button", { name: /^Selecionar / })[0] as HTMLElement;

    expect(marker.style.getPropertyValue("--atlas-pin-counter-scale")).toBe("1");
    expect(marker.style.getPropertyValue("--atlas-pin-visual-scale")).toBe("1");

    fireEvent.wheel(stage, { deltaY: -100 });
    fireEvent.wheel(stage, { deltaY: -100 });
    fireEvent.wheel(stage, { deltaY: -100 });

    const zoomedMarker = screen.getAllByRole("button", { name: /^Selecionar / })[0] as HTMLElement;
    expect(Number(zoomedMarker.style.getPropertyValue("--atlas-pin-counter-scale"))).toBeCloseTo(1 / 1.3);
    expect(Number(zoomedMarker.style.getPropertyValue("--atlas-pin-visual-scale"))).toBeLessThan(1);
  });

  it("keeps the layer count synchronized with markers shown for each level", () => {
    render(<LevelAtlasHarness />);
    const vesselsButton = screen.getByRole("button", { name: /^Vasos/ });
    const beginnerMarkers = screen.getAllByRole("button", { name: /^Selecionar / }).length;

    expect(within(vesselsButton).getByLabelText(`${beginnerMarkers} estruturas visíveis na imagem`)).toBeInTheDocument();
    expect(screen.getByText(`${beginnerMarkers} pontos na imagem, 66 de frente`)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Nível Residência" }));
    const residencyMarkers = screen.getAllByRole("button", { name: /^Selecionar / }).length;

    expect(residencyMarkers).toBeGreaterThan(beginnerMarkers);
    expect(within(vesselsButton).getByLabelText(`${residencyMarkers} estruturas visíveis na imagem`)).toBeInTheDocument();
    expect(screen.getByText(`${residencyMarkers} pontos na imagem, 66 de frente`)).toBeInTheDocument();
  });

  it("pans the zoomed atlas while keeping the body inside its limits", () => {
    render(<AtlasHarness />);
    const stage = screen.getByLabelText(/arraste para navegar/i);
    const viewport = stage.querySelector(".med-body-viewport") as HTMLElement;

    fireEvent.wheel(stage, { deltaY: -100 });
    fireEvent.wheel(stage, { deltaY: -100 });
    fireEvent.wheel(stage, { deltaY: -100 });
    dispatchPointer(stage, "pointerdown", { pointerId: 7, button: 0, clientX: 100, clientY: 100 });
    dispatchPointer(stage, "pointermove", { pointerId: 7, clientX: 1_000, clientY: 1_000 });

    expect(viewport.style.transform).toContain("translate3d(60px, 210px, 0) scale(1.3)");

    dispatchPointer(stage, "pointerup", { pointerId: 7 });
    dispatchPointer(stage, "pointerdown", { pointerId: 8, button: 0, clientX: 100, clientY: 100 });
    dispatchPointer(stage, "pointermove", { pointerId: 8, clientX: -1_000, clientY: -1_000 });
    expect(viewport.style.transform).toContain("translate3d(-60px, 0px, 0) scale(1.3)");
  });

  it("aproxima com dois dedos e não escolhe o ponto que ficou embaixo deles", () => {
    render(<AtlasHarness />);
    const stage = screen.getByLabelText(/dois dedos no celular/i);
    const marker = screen.getByRole("button", { name: "Selecionar Fígado" });
    const touch = (target: Element, type: string, pointerId: number, clientX: number) =>
      dispatchPointer(target, type, { pointerId, clientX, clientY: 300, pointerType: "touch", isPrimary: pointerId === 1 });

    touch(marker, "pointerdown", 1, 100);
    touch(stage, "pointerdown", 2, 200);
    touch(stage, "pointermove", 2, 300);
    expect(screen.getByText("200%")).toBeInTheDocument();
    touch(stage, "pointermove", 2, 900);
    expect(screen.getByText("300%")).toBeInTheDocument();
    touch(stage, "pointerup", 2, 900);
    touch(stage, "pointerup", 1, 100);
    fireEvent.click(marker);
    expect(screen.getByRole("heading", { level: 3, name: "Coração" })).toBeInTheDocument();

    // O toque seguinte, parado, volta a escolher.
    touch(marker, "pointerdown", 1, 100);
    touch(marker, "pointerup", 1, 100);
    fireEvent.click(marker);
    expect(screen.getByRole("heading", { level: 3, name: "Fígado" })).toBeInTheDocument();
  });

  it("acha na busca o que está em outra camada, também com palavra do dia a dia", () => {
    const onLayerChange = vi.fn(), onSelect = vi.fn();
    render(<BodyAtlas level="Iniciante" activeLayer="organs" onLayerChange={onLayerChange} selected={anatomyStructures.find((structure) => structure.id === "heart")!} onSelect={onSelect} />);

    fireEvent.change(screen.getByLabelText("Buscar uma parte do corpo"), { target: { value: "batata da perna" } });
    fireEvent.click(screen.getByRole("button", { name: /^Região sural/ }));

    expect(onLayerChange).toHaveBeenCalledWith("surface");
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ id: "sural-region" }));
  });

  it("opens the detail dialog only from the explicit button", () => {
    render(<AtlasHarness />);

    fireEvent.click(screen.getByRole("button", { name: /^Pulmões/ }));
    fireEvent.click(screen.getByRole("button", { name: "Abrir em detalhe" }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Pulmões" })).toBeInTheDocument();
  });

  it("keeps the detail dialog open when the focused structure changes", () => {
    render(<AtlasHarness />);

    fireEvent.click(screen.getByRole("button", { name: /^Pulmões/ }));
    fireEvent.click(screen.getByRole("button", { name: "Abrir em detalhe" }));
    fireEvent.click(screen.getByRole("button", { name: /Próxima estrutura/ }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("separates female and male reproductive anatomy", () => {
    render(<AtlasHarness />);

    expect(screen.getAllByRole("button", { name: /^(Homem|Mulher)$/ }).map((button) => button.getAttribute("aria-label"))).toEqual(["Homem", "Mulher"]);
    expect(screen.queryByRole("button", { name: /^Útero/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Próstata/ })).toBeInTheDocument();
    expect(screen.getByAltText(/corpo humano masculino/)).toHaveAttribute("src", "/medicine/atlas/organs-anterior-v4.webp");

    fireEvent.click(screen.getByRole("button", { name: "Mulher" }));

    expect(screen.getByRole("button", { name: /^Útero/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Próstata/ })).not.toBeInTheDocument();
    expect(screen.getByAltText(/corpo humano feminino/)).toHaveAttribute("src", "/medicine/atlas/organs-female-anterior-v4.webp");
  });

  it("shows reproductive profile controls only where they change the artwork", () => {
    render(<SurfaceAtlasHarness />);

    expect(screen.queryByRole("button", { name: "Homem" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mulher" })).not.toBeInTheDocument();
    expect(screen.getByText("18 pontos na imagem, 40 de frente")).toBeInTheDocument();
    expect(screen.getByAltText(/referência adulta/)).toHaveAttribute("src", "/medicine/atlas/surface-anterior-v4.webp");
  });

  it("avisa quando o desenho não mostra a parte e marca o lugar com um ponto diferente", () => {
    render(<AtlasHarness />);
    const note = "Este desenho não mostra esta parte. O ponto marca o lugar dela.";
    expect(screen.queryByText(note)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Ventrículo esquerdo/ }));
    expect(screen.getByText(note)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Abrir em detalhe" }));
    expect(within(screen.getByRole("dialog")).getByText(note)).toBeInTheDocument();
  });

  it("mostra primeiro as partes que aparecem no desenho", () => {
    const front = anatomyStructures.filter((structure) => structure.layer === "organs" && anatomyPositionFor(structure, "anterior"));
    const hidden = (structure: AnatomyStructure) => !!anatomyPositionFor(structure, "anterior")?.hidden;
    expect(atlasCanvasStructures(front, 40, false, hidden).filter(hidden)).toEqual([]);
  });

  it("presents a loading state without replacing the high-resolution image", () => {
    render(<AtlasHarness />);
    const image = screen.getByAltText(/corpo humano masculino/);

    expect(screen.getByText("Carregando o desenho")).toBeInTheDocument();
    fireEvent.load(image);
    expect(screen.queryByText("Carregando o desenho")).not.toBeInTheDocument();
    expect(image).toHaveAttribute("src", "/medicine/atlas/organs-anterior-v4.webp");
  });

  it("esconde pontos a menos de 26 px no rosto e pescoço e revela ao aproximar sem tirar da lista", () => {
    const frontOrgans = anatomyStructures.filter((structure) => structure.layer === "organs" && anatomyPositionFor(structure, "anterior"));
    const pos = (structure: AnatomyStructure) => anatomyPositionFor(structure, "anterior");
    const hidden = (structure: AnatomyStructure) => !!pos(structure)?.hidden;

    const at100 = atlasCanvasStructures(frontOrgans, 26, false, hidden, { position: pos, width: 420, height: 735 });
    for (let i = 0; i < at100.length; i++) {
      const a = pos(at100[i])!;
      for (let j = i + 1; j < at100.length; j++) {
        const b = pos(at100[j])!;
        const gap = Math.hypot(((a.x - b.x) / 100) * 420, ((a.y - b.y) / 100) * 735);
        expect(gap).toBeGreaterThanOrEqual(minAtlasPinGapPx);
      }
    }

    const at250 = atlasCanvasStructures(frontOrgans, 70, false, hidden, { position: pos, width: 420 * 2.5, height: 735 * 2.5 });
    expect(at250.length).toBeGreaterThan(at100.length);
    expect(atlasCanvasStructures(frontOrgans, 26, true, hidden, { position: pos, width: 420, height: 735 })).toHaveLength(frontOrgans.length);
  });

  it("mostra Direita e Esquerda (e Dir./Esq. no celular) ao lado de DE FRENTE e inverte de costas", () => {
    const { container } = render(<AtlasHarness />);
    const sides = () => Array.from(container.querySelectorAll(".med-orientation-side .full")).map((node) => node.textContent);
    const shortSides = () => Array.from(container.querySelectorAll(".med-orientation-side .short")).map((node) => node.textContent);

    expect(sides()).toEqual(["Direita", "Esquerda"]);
    expect(shortSides()).toEqual(["Dir.", "Esq."]);

    fireEvent.click(screen.getByRole("button", { name: "Ver de costas" }));

    expect(sides()).toEqual(["Esquerda", "Direita"]);
    expect(shortSides()).toEqual(["Esq.", "Dir."]);
  });
});
