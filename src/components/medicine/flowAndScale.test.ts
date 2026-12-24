import { expect, it } from "vitest";
import { CylinderGeometry, Mesh } from "three";
import { vesselPath } from "./vascularFlow";
import { airLines } from "./airLines";
import { vesselLines } from "./vesselLines";
import { loadLab } from "./labModels";

it.each(["cell", "mitosis", "virus", "ribosome", "blood", "bacillus", "coccus"] as const)(
  "oferece identificação, geometria e explicação para cada parte de %s",
  async (id) => {
    const { items } = await loadLab(id, (name) => name, new AbortController().signal);
    expect(new Set(items.map((p) => p.name)).size).toBe(items.length);
    expect(items.length).toBeGreaterThanOrEqual(4);
    for (const part of items) {
      expect(part.mesh.userData.partId).toBe(part.id);
      expect(part.raw.length).toBeGreaterThan(25);
      expect(part.size).toBeGreaterThan(0);
      expect(Number.isFinite(part.center.length())).toBe(true);
    }
  },
);

it.each([
  ["Superior vena cava", -1],
  ["Inferior vena cava (abdominal part)", 1],
  ["Femoral vein.r", 1],
  ["Femoral artery.l", -1],
  ["Ascending aorta", 1],
  ["Thoracic aorta", -1],
] as const)("sentido do fluxo em %s", (name, sign) => {
  const mesh = new Mesh(new CylinderGeometry(0.005, 0.005, 0.2, 8, 12));
  const path = vesselPath(mesh, name);
  expect(Math.sign(path[path.length - 1].y - path[0].y)).toBe(sign);
});

it("tem um caminho medido por tubo, com o direito espelhado do esquerdo", () => {
  const [left, right] = ["Femoral artery.l", "Femoral artery.r"].map(vesselLines);
  expect(left[0].points[0].x).toBeGreaterThan(0);
  expect(right[0].points[0].x).toBeCloseTo(-left[0].points[0].x, 6);
  // Começa na ponta do coração: a artéria da coxa desce.
  expect(left[0].points[0].y).toBeGreaterThan(left[0].points[left[0].points.length - 1].y);
  // A safena magna tem um ramo na perna: um caminho para cada um.
  expect(vesselLines("Great saphenous vein.l").length).toBeGreaterThan(1);
  expect(vesselLines("Peça que não existe")).toEqual([]);
  for (const line of airLines) for (let k = 1; k < line.length; k++) expect(Math.hypot(...[0, 1, 2].map((i) => line[k][i] - line[k - 1][i]))).toBeLessThan(0.04);
});
