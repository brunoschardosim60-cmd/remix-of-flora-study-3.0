import { describe, expect, it } from "vitest";
import { PAPER, inkBox, noteTitle, strokePaths } from "./notebookThumb";

describe("miniatura das notas", () => {
  it("transforma traços em caminhos, com borracha na cor do papel e marca-texto translúcido", () => {
    const paths = strokePaths({
      strokes: [
        { points: [{ x: 10, y: 20 }, { x: 30, y: 40 }], color: "#3278d4", width: 3, tool: "pen" },
        { points: [{ x: 5, y: 5 }, { x: 50, y: 5 }], color: "#ffe066", width: 6, tool: "marker" },
        { points: [{ x: 12, y: 22 }], color: "#000", width: 4, tool: "eraser" },
        { points: [], color: "#000", width: 2, tool: "pen" },
      ],
    });
    expect(paths).toHaveLength(3);
    expect(paths[0]).toEqual({ d: "M10.0 20.0L30.0 40.0", color: "#3278d4", width: 3.5999999999999996, opacity: 1 });
    expect(paths[1].opacity).toBeLessThan(1);
    expect(paths[2].color).toBe(PAPER);
    expect(paths[2].d).toBe("M12.0 22.0h0.1");
  });

  it("aguenta dados vazios ou estranhos e reduz traços longos", () => {
    expect(strokePaths(null)).toEqual([]);
    expect(strokePaths({ strokes: "x" })).toEqual([]);
    const long = { strokes: [{ points: Array.from({ length: 600 }, (_, i) => ({ x: i, y: i })), color: "#000", width: 2, tool: "pen" }] };
    expect(strokePaths(long)[0].d.split("L").length).toBeLessThanOrEqual(62);
  });

  it("recorta a área com tinta, ignorando a borracha", () => {
    const paths = strokePaths({ strokes: [
      { points: [{ x: 100, y: 400 }, { x: 500, y: 460 }], color: "#000", width: 2, tool: "pen" },
      { points: [{ x: 0, y: 0 }, { x: 790, y: 1100 }], color: "#000", width: 2, tool: "eraser" },
    ] });
    expect(inkBox(paths)).toEqual({ x: 76, y: 376, width: 448, height: 108 });
    expect(inkBox([])).toBeNull();
  });

  it("usa a primeira frase quando a nota está sem título", () => {
    expect(noteTitle("Ciclo de Krebs", "qualquer")).toBe("Ciclo de Krebs");
    expect(noteTitle("Sem título", "Revisar a aula de quarta. Depois fazer exercícios.")).toBe("Revisar a aula de quarta.");
    expect(noteTitle("", "")).toBe("Sem título");
  });
});
