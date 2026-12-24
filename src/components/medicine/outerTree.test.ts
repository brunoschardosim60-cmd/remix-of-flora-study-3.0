import { describe, expect, it } from "vitest";
import { CatmullRomCurve3, Matrix4, TubeGeometry, Vector3 } from "three";
import { chainTo, leavesOf, nearestSection, treeOf } from "./outerTree";

const tube = (points: [number, number, number][], r: number) => {
  const shape = new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 40, r, 10);
  return { position: shape.attributes.position.array, index: shape.index!.array, matrix: new Matrix4() };
};

describe("árvore de vasos lida das malhas", () => {
  const trunk = tube([[0, 0, 0], [0, -0.03, 0], [0, -0.06, 0]], 0.002);
  const side = tube([[0.0005, -0.03, 0], [0.015, -0.034, 0], [0.03, -0.04, 0]], 0.001);
  const tree = treeOf([trunk, side], new Vector3(0, 0, 0));

  it("mede a distância desde a raiz, passando pelo tronco até a ponta do ramo", () => {
    expect(Math.max(...tree.along[0])).toBeGreaterThan(0.056);
    expect(Math.max(...tree.along[0])).toBeLessThan(0.066);
    // O ramo nasce no meio do tronco (3 cm) e anda mais uns 3 cm.
    expect(Math.min(...tree.along[1])).toBeGreaterThan(0.024);
    expect(Math.max(...tree.along[1])).toBeGreaterThan(0.054);
    expect(Math.max(...tree.along[1])).toBeLessThan(0.07);
  });

  it("acha o centro e o raio de cada fatia", () => {
    const middle = tree.sections.filter((s) => s.mesh === 0 && s.along > 0.01 && s.along < 0.05);
    expect(middle.length).toBeGreaterThan(10);
    for (const s of middle) {
      expect(Math.hypot(s.p.x, s.p.z)).toBeLessThan(0.0006);
      expect(s.r).toBeGreaterThan(0.0016);
      expect(s.r).toBeLessThan(0.0026);
    }
  });

  it("sabe onde cada ramo deixa o tronco", () => {
    const chain = chainTo(tree, tree.branches.findIndex((b) => b.mesh === 0)), { vertex, section } = leavesOf(tree, chain);
    // O ramo inteiro depende do que passa pelos 3 cm do tronco, por mais longe que vá.
    for (const v of vertex[1]) { expect(v).toBeGreaterThan(0.024); expect(v).toBeLessThan(0.036); }
    expect(Math.max(...vertex[0])).toBeGreaterThan(0.056);
    tree.sections.forEach((s, i) => { if (s.mesh === 1) expect(section[i]).toBeLessThan(0.036); else expect(section[i]).toBeCloseTo(s.along, 2); });
  });

  it("um ramo desenhado por cima do tronco só deixa o tronco onde se afasta dele", () => {
    const over = tube([[0.0004, -0.01, 0], [0.0004, -0.02, 0], [0.0004, -0.03, 0], [0.012, -0.04, 0], [0.024, -0.045, 0]], 0.001);
    const both = treeOf([trunk, over], new Vector3(0, 0, 0));
    const { vertex } = leavesOf(both, chainTo(both, both.branches.findIndex((b) => b.mesh === 0)));
    const tip = Math.max(...both.along[1]), at = both.along[1].indexOf(tip);
    expect(tip).toBeGreaterThan(0.054);
    expect(vertex[1][at]).toBeGreaterThan(0.026);
    expect(vertex[1][at]).toBeLessThan(0.04);
  });

  it("depois do ponto em que nasce o ramo seguido, o tronco também conta como desvio", () => {
    const chain = chainTo(tree, tree.branches.findIndex((b) => b.mesh === 1)), { vertex } = leavesOf(tree, chain);
    // Seguindo o ramo, o fim do tronco não depende do que acontece dentro dele.
    expect(Math.max(...vertex[0])).toBeLessThan(0.036);
    expect(Math.max(...vertex[1])).toBeGreaterThan(0.054);
  });

  it("diz qual fatia está mais perto de um ponto", () => {
    const { section, gap } = nearestSection(tree.sections, new Vector3(0.03, -0.044, 0));
    expect(section.mesh).toBe(1);
    expect(gap).toBeLessThan(0.005);
  });

  it("não quebra sem nenhuma malha", () => {
    expect(treeOf([], new Vector3()).sections).toEqual([]);
  });
});
