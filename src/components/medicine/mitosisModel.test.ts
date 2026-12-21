import { describe, expect, it } from "vitest";
import { chromatidAt, mitosisPhases, mitosisState, phaseAt, phaseMoments } from "./mitosisModel";

describe("mitose · OpenStax A&P 2e 3.5", () => {
  it("segue as fases na ordem do livro", () => {
    expect(mitosisPhases.map((p) => p.name.split(" · ")[0])).toEqual([
      "Intérfase",
      "Prófase",
      "Prometáfase",
      "Metáfase",
      "Anáfase",
      "Telófase",
      "Citocinese",
    ]);
    phaseMoments.forEach((t, i) => expect(phaseAt(t)).toBe(i));
  });

  it("na intérfase o DNA é cromatina e o núcleo está inteiro", () => {
    const k = mitosisState(0.5);
    expect(k.chromatin).toBe(1);
    expect(k.chromosomes).toBe(0);
    expect(k.envelope).toBe(1);
    expect(k.spindle).toBe(0);
  });

  it("na metáfase as cromátides ficam na placa, presas ao fuso, sem envoltório", () => {
    const k = mitosisState(3.5);
    expect(k.envelope).toBe(0);
    expect(k.nucleolus).toBe(0);
    expect(k.spindle).toBe(1);
    expect(k.attach).toBe(1);
    expect(k.separate).toBe(0);
    for (let c = 0; c < 4; c++)
      for (const sign of [-1, 1] as const) expect(Math.abs(chromatidAt(3.5, c, sign).kinetochore.x)).toBeLessThan(0.08);
  });

  it("na anáfase cada cromátide irmã vai para um polo", () => {
    for (let c = 0; c < 4; c++) {
      expect(chromatidAt(4.95, c, -1).kinetochore.x).toBeLessThan(-0.5);
      expect(chromatidAt(4.95, c, 1).kinetochore.x).toBeGreaterThan(0.5);
    }
  });

  it("na telófase os núcleos se refazem e o fuso some; o sulco só aperta depois", () => {
    const k = mitosisState(5.8);
    expect(k.daughterEnvelope).toBe(1);
    expect(k.spindle).toBe(0);
    expect(k.daughterNucleolus).toBeGreaterThan(0.5);
    for (const t of [0.5, 2.5, 3.5, 4.5, 5.4]) expect(mitosisState(t).furrow).toBe(0);
    expect(mitosisState(6.9).furrow).toBe(1);
  });
});
