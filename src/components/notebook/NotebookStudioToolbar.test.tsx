import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NotebookStudioToolbar } from "./NotebookStudioToolbar";

const base = () => ({
  mode: "text" as const, onModeChange: vi.fn(), drawTool: "pen" as const, onDrawToolChange: vi.fn(),
  drawBrush: "ballpoint" as const, onDrawBrushChange: vi.fn(), penColor: "#18221f", onColorChange: vi.fn(),
  penWidth: 3, onWidthChange: vi.fn(), onClear: vi.fn(), onUndo: vi.fn(), onRedo: vi.fn(), canUndo: false, canRedo: false,
  onAddSticky: vi.fn(), onToggleFlora: vi.fn(), floraOpen: false, mathStatus: "idle" as const,
  autoSolveEnabled: false, onToggleAutoSolve: vi.fn(), solvingMath: false,
});

describe("barra do caderno (estilo Samsung Notes)", () => {
  it("texto, caneta, marca-texto, borracha e seleção ficam a um toque", () => {
    const props = base();
    render(<NotebookStudioToolbar {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /Borracha/ }));
    expect(props.onModeChange).toHaveBeenCalledWith("draw");
    expect(props.onDrawToolChange).toHaveBeenCalledWith("eraser");
    expect(screen.getByRole("button", { name: /Texto/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("oferece 'Desenhar com o dedo' depois que uma caneta foi usada", () => {
    const props = base();
    const onPenOnlyChange = vi.fn();
    const { rerender } = render(<NotebookStudioToolbar {...props} mode="draw" />);
    expect(screen.queryByRole("button", { name: /Desenhar com o dedo/ })).not.toBeInTheDocument();
    rerender(<NotebookStudioToolbar {...props} mode="draw" penSeen penOnly onPenOnlyChange={onPenOnlyChange} />);
    fireEvent.click(screen.getByRole("button", { name: /Desenhar com o dedo/ }));
    expect(onPenOnlyChange).toHaveBeenCalledWith(false);
  });

  it("guarda o resto em 'Mais' e deixa desfazer, cor e espessura à vista", () => {
    render(<NotebookStudioToolbar {...base()} mode="draw" />);
    for (const name of ["Desfazer", "Refazer", "Cor", "Espessura"]) expect(screen.getByRole("button", { name })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Retângulo/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Mais/ }));
    expect(screen.getByRole("button", { name: /Retângulo/ })).toBeInTheDocument();
  });
});
