import { describe, it, expect } from "vitest";
import { signalSample, matchCycles } from "./signals";
describe("Monitor didático", () => {
  for (const mode of [0, 1, 2])
    for (let round = 0; round < 4; round++) {
      it("gera ciclos em dez segundos " + mode + " / " + round, () => {
        const { starts, count, wave, targets, irregular, tolerance } = signalSample(mode, round);
        expect(starts.length).toBe(count);
        expect(targets.every((t) => t > 0 && t < 10)).toBe(true);
        expect(irregular).toBe(mode === 1 && round % 2 === 0);
        expect(matchCycles(targets, targets, tolerance)).toBe(count);
        expect(matchCycles(targets, Array(count).fill(targets[0]), tolerance)).toBe(1);
        for (let i = 0; i < 1000; i++) if (!Number.isFinite(wave(i / 100))) throw Error("Invalid trace");
      });
    }
  it("distingue B2 do início de um novo ciclo", () => {
    const { targets, gap, tolerance } = signalSample(0, 0);
    expect(
      matchCycles(
        targets,
        targets.map((t) => t + gap),
        tolerance,
      ),
    ).toBe(0);
  });
});
