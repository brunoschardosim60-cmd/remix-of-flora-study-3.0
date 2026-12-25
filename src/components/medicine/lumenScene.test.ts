import { describe, expect, it } from "vitest";
import { lumenRoutes, prepareRoute } from "./lumenRoutes";
import { SINGLE_GAP, singleFileS } from "./lumenScene";

describe("hemácias em fila no capilar", () => {
  it("mantém distância mínima de pelo menos 1,2 vez o comprimento de uma hemácia", () => {
    const P = prepareRoute(lumenRoutes.sangue);
    const [capStart, capEnd] = P.spans.capilar;
    const capRings = P.rings.filter((ring) => ring.s >= capStart && ring.s <= capEnd && ring.r < 0.32);
    const maxRadius = Math.max(...capRings.map((ring) => ring.r));
    // Comprimento da hemácia no modo single: diâmetro = 2 × (ring.r × 0,74).
    const maxCellLength = 2 * maxRadius * 0.74;
    expect(SINGLE_GAP).toBeGreaterThanOrEqual(1.2 * maxCellLength);

    // Mesma garantia até o limite superior do modo single (r < 0,32).
    expect(SINGLE_GAP).toBeGreaterThanOrEqual(1.2 * (2 * 0.32 * 0.74));

    const lo = Math.max(0, capStart - 1.5);
    const hi = Math.min(P.length, capStart + 7);
    const count = 21;
    for (const offset of [0, 0.31, 4.7, 19.8]) {
      const positions = Array.from({ length: count }, (_, slot) => singleFileS(slot, count, lo, offset, SINGLE_GAP))
        .filter((pos) => pos >= lo && pos <= hi)
        .sort((a, b) => a - b);
      expect(positions.length).toBeGreaterThan(5);
      for (let i = 1; i < positions.length; i++) {
        expect(positions[i] - positions[i - 1]).toBeCloseTo(SINGLE_GAP, 6);
        expect(positions[i] - positions[i - 1]).toBeGreaterThanOrEqual(1.2 * maxCellLength);
      }
    }
  });
});
