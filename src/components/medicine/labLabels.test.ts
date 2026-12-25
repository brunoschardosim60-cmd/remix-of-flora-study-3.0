import { describe, expect, it } from "vitest";
import { pinsFromPixels, spreadRows } from "./labLabels";

const W = 80, H = 80;
const picture = (id: (x: number, y: number) => number) => {
  const b = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const n = id(x, y); if (n) { b[4 * (y * W + x)] = n; b[4 * (y * W + x) + 3] = 255; } }
  return b;
};

describe("nomes na cena", () => {
  it("numa peça em anel, a ponta fica no miolo da faixa e não na beira do furo", () => {
    // Pupila com raio 8, íris até 18 e o branco do olho até 34.
    const pins = pinsFromPixels(picture((x, y) => { const d = Math.hypot(x - 40, y - 40); return d < 8 ? 1 : d < 18 ? 2 : d < 34 ? 3 : 0; }), W, H, new Set([0, 1, 2]), 6);
    const far = (id: number) => { const p = pins.find((q) => q.id === id)!; return Math.hypot(p.x * W - 40, (1 - p.y) * H - 40); };
    expect(far(0)).toBeLessThan(2);
    expect(far(1)).toBeGreaterThan(10); expect(far(1)).toBeLessThan(16);
    expect(far(2)).toBeGreaterThan(21); expect(far(2)).toBeLessThan(31);
  });
  it("as etiquetas ficam na altura do que nomeiam, em ordem e sem encostar", () => {
    expect(spreadRows([100, 300, 500], 30, 600, 48)).toEqual([100, 300, 500]);
    expect(spreadRows([100, 110, 120], 30, 600, 48)).toEqual([100, 148, 196]);
    expect(spreadRows([590, 595, 700], 30, 600, 48)).toEqual([504, 552, 600]);
    const tight = spreadRows(Array.from({ length: 9 }, () => 5), 30, 230, 48);
    expect(tight[0]).toBe(30); expect(tight[8]).toBeLessThanOrEqual(230);
    tight.slice(1).forEach((y, i) => expect(y - tight[i]).toBeGreaterThanOrEqual(24.9));
  });
});
