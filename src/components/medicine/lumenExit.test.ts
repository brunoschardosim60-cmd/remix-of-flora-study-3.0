import { describe, expect, it } from "vitest";
import { lumenRoutes, prepareRoute, ringWall, type FlowState } from "./lumenRoutes";
import { cellsOf } from "./lumenScene";

const rest: FlowState = { breath: 0.5, voiding: 1, beat: 0.6, time: 0 };
const around = Array.from({ length: 96 }, (_, k) => (k / 96) * Math.PI * 2);

describe("saídas do corpo e parede dos túbulos", () => {
  it("o canal anal fecha aos poucos até um orifício pequeno, sem degrau", () => {
    const P = prepareRoute(lumenRoutes.digestao);
    const wide = P.rings.slice(-30).map((_, k) => Math.max(...around.map(ringWall(P, P.rings.length - 30 + k, rest))));
    expect(wide[29]).toBeLessThan(0.1);
    wide.slice(1).forEach((r, k) => expect(Math.abs(r - wide[k]), `anel ${k}`).toBeLessThan(0.16));
  });

  it("o óstio externo da uretra é uma fenda em pé", () => {
    for (const id of ["urina", "urina-feminina"] as const) {
      const P = prepareRoute(lumenRoutes[id]);
      const rim = around.map(ringWall(P, P.rings.length - 1, rest));
      expect(Math.max(...rim) / Math.min(...rim), id).toBeGreaterThan(3);
    }
  });

  it("o ramo fino tem células largas e achatadas; o distal e o coletor, muitas células cúbicas", () => {
    const P = prepareRoute(lumenRoutes.urina);
    const at = (id: string, u: number) => cellsOf(P, P.rings[Math.round(P.sAt(id, u) / P.step)]);
    expect(at("alca-descendente", 0.5)).toBe(at("alca-ascendente", 0.2));
    for (const [id, u] of [["alca-ascendente", 0.8], ["distal", 0.5], ["coletor", 0.5]] as const) expect(at(id, u), id).toBeGreaterThan(at("alca-descendente", 0.5));
    expect(at("bexiga", 0.5)).toBe(0);
  });
});
