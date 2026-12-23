import { describe, expect, it } from "vitest";
import { advanceScale, lastScale, scaleIndex, scalePair } from "./scaleTimeline";
import { organKeys, zoomLevels, zoomOrgans } from "./zoomPath";

describe("viagem contínua entre escalas", () => {
  it("mantém o par de modelos e os extremos da interpolação dentro dos limites", () => {
    for (const [index, step] of zoomLevels.entries()) {
      expect(scaleIndex(step.id)).toBe(index);
      const { from, to, blend } = scalePair(index);
      expect(to).toBe(from + 1);
      expect(from + blend).toBe(index);
      if (index > 0) expect(scalePair(index - .0001).blend).toBeCloseTo(1, 5);
      if (index < lastScale) expect(scalePair(index + .0001).blend).toBeCloseTo(0, 5);
    }
    expect(scalePair(-.5)).toEqual(scalePair(0));
    expect(scalePair(12)).toEqual(scalePair(lastScale));
  });
  it("aguarda a próxima peça sem tela vazia e retoma sem pular o tecido", () => {
    expect(advanceScale(1, 4, 1, 10, false)).toBe(1);
    expect(advanceScale(1, 4, 3, 10, false)).toBeLessThan(1.13);
    expect(advanceScale(2, 0, 2, 1 / 60, true)).toBeLessThan(2);
  });
  it("passa por todas as escalas nos dois sentidos e para exatamente no destino", () => {
    for (const tour of [true, false]) for (const target of [0, lastScale]) {
      let current = lastScale - target;
      const seen = new Set<number>();
      for (let i = 0; current !== target && i < 1300; i++) {
        const next = advanceScale(current, target, lastScale, 1 / 60, tour);
        expect(Math.abs(next - current)).toBeLessThan(.023);
        seen.add(Math.round(next));
        current = next;
      }
      expect(current).toBe(target);
      expect(seen.size).toBe(zoomLevels.length);
    }
  });
  it("leva hemácias à hemoglobina e células nucleadas ao DNA", () => {
    for (const key of organKeys) {
      const { cell, molecule } = zoomOrgans[key];
      expect(molecule.lab).toBe(cell.lab === "blood" ? "hb" : "dna");
    }
  });
});
