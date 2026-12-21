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

  it("mostra o botão de só caneta depois que uma caneta foi usada", () => {
    const props = base();
    const onPenOnlyChange = vi.fn();
    const { rerender } = render(<NotebookStudioToolbar {...props} mode="draw" />);
    expect(screen.queryByRole("button", { name: /Só caneta|Dedo risca/ })).not.toBeInTheDocument();
    rerender(<NotebookStudioToolbar {...props} mode="draw" penSeen penOnly onPenOnlyChange={onPenOnlyChange} />);
    fireEvent.click(screen.getByRole("button", { name: /Só caneta/ }));
    expect(onPenOnlyChange).toHaveBeenCalledWith(false);
  });
});
