import { expect, it } from "vitest";
import { CylinderGeometry, Mesh } from "three";
import { vesselPath } from "./vascularFlow";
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
