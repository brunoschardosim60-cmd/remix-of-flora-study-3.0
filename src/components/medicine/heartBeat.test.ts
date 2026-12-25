import { describe, expect, it } from "vitest";
import { atrial, atrialStart, emptied, inletOpen, outletOpen, tension, trace, waves } from "./heartBeat";
import { holdAt, phaseOf } from "./motionSteps";

const [P, QRS, T] = waves;
describe("traçado e batida", () => {
  it("as ondas vêm na ordem P, QRS, T, cada uma na sua etapa", () => {
    expect(waves.map((w) => w.id)).toEqual(["P", "QRS", "T"]);
    expect(P.to).toBeLessThan(QRS.from);
    expect(QRS.to).toBeLessThan(T.from);
    for (const w of waves) expect(phaseOf((w.from + w.to) / 2)).toBe(w.step);
  });
  it("P antes do aperto dos átrios, QRS no começo da contração, T durante a ejeção", () => {
    expect(P.from).toBeLessThan(atrialStart);
    expect(atrial(P.from)).toBe(0);
    expect(tension(QRS.from)).toBe(0);
    expect(tension(QRS.to)).toBeGreaterThan(0);
    expect(Math.abs(QRS.from - 0.25)).toBeLessThan(0.01);
    expect(outletOpen((T.from + T.to) / 2)).toBe(1);
    // Os ventrículos já esvaziaram boa parte quando a T está no alto, e a T acaba antes de as valvas de saída fecharem de todo.
    expect(emptied((T.from + T.to) / 2)).toBeGreaterThan(0.5);
    expect(outletOpen(T.to)).toBeGreaterThan(0.5);
  });
  it("a etapa parada mostra P e T acesas e nada desenhado fora das ondas", () => {
    expect(trace(holdAt(0))).toBeGreaterThan(0.1);
    expect(trace(holdAt(2))).toBeGreaterThan(0.25);
    for (const t of [0.02, 0.4, holdAt(3), 0.98]) expect(Math.abs(trace(t))).toBeLessThan(0.01);
  });
  it("nas etapas isovolumétricas o volume não muda e as quatro valvas ficam fechadas", () => {
    for (const [a, b] of [[0.28, 0.49], [0.76, 0.99]]) for (let t = a; t < b; t += 0.01) {
      expect(emptied(t)).toBeCloseTo(emptied(a), 6);
      expect(inletOpen(t)).toBe(0);
      expect(outletOpen(t)).toBe(0);
    }
    // Nunca há caminho aberto direto da veia para a artéria.
    for (let t = 0; t < 1; t += 0.002) expect(inletOpen(t) * outletOpen(t)).toBe(0);
  });
});
