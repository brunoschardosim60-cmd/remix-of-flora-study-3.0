import { expect, it } from "vitest";
import { InstancedMesh, Mesh, MeshStandardMaterial, PlaneGeometry, Raycaster, Vector3 } from "three";
import { flowAt, vesselInjury, type VesselKind } from "./labVessel";
import { cuttingSurface, maxWindows } from "./labTissue";
function fixture(system: VesselKind) {
  const mesh = new Mesh(new PlaneGeometry(3, 2, 16, 12), new MeshStandardMaterial());
  const part = {
    mesh,
    system,
    windows: cuttingSurface(),
    name: system,
    raw: system,
    color: "",
    id: 3,
    step: 0,
    center: new Vector3(),
    size: 3,
  };
  const hit = (x: number) =>
    new Raycaster(new Vector3(x, 0.02, 1), new Vector3(0, 0, -1)).intersectObject(mesh, false)[0];
  return { part, hit };
}
it("separa o pulso da artéria e o escoamento da veia", () => {
  expect(flowAt("artery", 0.15, 1, false)).toBeGreaterThan(5 * flowAt("artery", 0.55, 1, false));
  expect(flowAt("vein", 0.15, 1, false)).toBe(flowAt("vein", 0.55, 1, false));
  for (const type of ["vein", "artery"] as const) {
    expect(flowAt(type, 0.15, 1, true)).toBe(0);
    expect(flowAt(type, 0.15, 0, false)).toBe(0);
  }
});
it("mantém pinças locais independentes e retoma só a lesão liberada", () => {
  const { part, hit } = fixture("vein");
  const a = vesselInjury(part, hit(0.1), 1)!,
    b = vesselInjury(part, hit(0.3), 2)!;
  expect(vesselInjury(part, hit(0.101), 3)).toBeUndefined();
  a.tick(0.05, 0, 1, true);
  a.status.clamped = true;
  for (let i = 1; i < 20; i++) a.tick(0.05, i * 0.05, 1, true);
  expect(a.tick(0.04, 1, 1, true)).toBe(false);
  expect(b.tick(0.04, 1, 1, true)).toBe(true);
  a.status.clamped = false;
  expect(a.tick(0.04, 1, 1, true)).toBe(true);
  part.mesh.visible = false;
  expect(a.tick(0.04, 1, 1, true)).toBe(false);
  b.dispose();
  a.dispose();
  expect(part.mesh.children).toHaveLength(0);
  expect(part.windows.count.value).toBe(0);
});
it("limita aberturas, partículas e recursos mesmo em quadros lentos", () => {
  const { part, hit } = fixture("artery");
  const wounds = Array.from({ length: maxWindows }, (_, i) => vesselInjury(part, hit(-1.2 + i * 0.08), i)!);
  expect(vesselInjury(part, hit(1.1), 100)).toBeUndefined();
  for (let t = 0; t < 60; t++)
    for (const injury of wounds) injury.tick(t % 3 ? 0.03 : 0.22, t * 0.06, 1, true);
  for (const m of part.mesh.children)
    if (m instanceof InstancedMesh) {
      expect(m.count).toBeLessThanOrEqual(48);
      expect(m.instanceMatrix.array.every(Number.isFinite)).toBe(true);
    }
  for (const w of wounds.reverse()) w.dispose();
  expect(part.mesh.children).toHaveLength(0);
  expect(part.windows.count.value).toBe(0);
});
