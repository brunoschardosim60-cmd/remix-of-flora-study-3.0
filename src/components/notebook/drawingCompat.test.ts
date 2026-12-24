import { beforeAll, describe, expect, it } from "vitest";
import { renderStrokesToDataUrl as novo } from "./KonvaDrawingCanvas";
import { renderStrokesToDataUrl as antigo } from "./__fixtures__/desenhoAntigo";
import type { Stroke } from "./drawingTypes";

// Anota tudo o que é pedido à tela, para comparar os dois desenhos.
let calls: unknown[] = [];
beforeAll(() => {
  const log = (name: string) => (...args: unknown[]) => { calls.push([name, ...args]); };
  globalThis.Path2D = class { moveTo = log("moveTo"); lineTo = log("lineTo"); quadraticCurveTo = log("curve"); closePath = log("close"); } as unknown as typeof Path2D;
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (_t, key: string) => log(key),
    set: (_t, key: string, value) => { calls.push(["set", key, value]); return true; },
  });
  HTMLCanvasElement.prototype.getContext = (() => ctx) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.toDataURL = () => "data:image/png;base64,x";
});
const run = (render: typeof novo, strokes: Stroke[]) => { calls = []; render(strokes); return JSON.parse(JSON.stringify(calls)) as unknown[]; };

const points = Array.from({ length: 12 }, (_, i) => ({ x: 10 + i * 6, y: 40 + Math.sin(i) * 8, pressure: 0.2 + i / 20, width: 3 }));
const old: Stroke[] = (["ballpoint", "gel", "pencil", "fineliner", "marker", "highlighter", undefined] as const)
  .map((brush) => ({ points, color: "#123", width: 3, tool: "pen" as const, brush }))
  .concat([{ points, color: "#000", width: 6, tool: "eraser" as never, brush: undefined }]);

describe("cadernos e desenhos entre versões", () => {
  it("caderno antigo (sem o campo novo) é desenhado exatamente igual", () => {
    expect(run(novo, old)).toEqual(run(antigo, old));
  });

  it("desenho salvo pela versão nova abre na antiga sem erro e com o mesmo traçado", () => {
    const saved: Stroke[] = JSON.parse(JSON.stringify(old.map((s) => ({ ...s, pressureReal: true }))));
    // A versão antiga ignora o campo: desenha os mesmos pontos, como se ele não existisse.
    expect(run(antigo, saved)).toEqual(run(antigo, old));
    expect(run(antigo, saved).length).toBeGreaterThan(20);
  });
});
