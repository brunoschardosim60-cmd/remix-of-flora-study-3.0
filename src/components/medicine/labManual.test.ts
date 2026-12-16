import { it, expect } from "vitest";
import { Mesh, PlaneGeometry, Vector3, type BufferGeometry } from "three";
import { wind } from "./labNeedle";
import { incise } from "./labIncision";
import { prepareStitchPicking, stitches, clearShifts } from "./labStitches";

it("acompanha a tensão antes do nó e relaxa ao cancelar", () => {
  const g = incise(new PlaneGeometry(2, 2, 44, 44), {
    points: [new Vector3(0.01, 0.65, 0), new Vector3(0.01, -0.65, 0)],
    toward: new Vector3(0, 0, 1),
  })!;
  const mesh = new Mesh(g);
  prepareStitchPicking(mesh);
  mesh.morphTargetInfluences![0] = 0.75;
  const wound = stitches(mesh),
    s = wound.slots[4];
  const gap = () => {
    clearShifts(g);
    wound.deform(0.5);
    return mesh
      .getVertexPosition(s.left.i, new Vector3())
      .distanceTo(mesh.getVertexPosition(s.right.i, new Vector3()));
  };
  const full = gap();
  s.tension = 0.5;
  expect(gap()).toBeCloseTo(full * 0.5);
  expect(s.order).toBe(0);
  s.tension = 1;
  expect(gap()).toBeCloseTo(0);
  delete s.tension;
  expect(gap()).toBeCloseTo(full);
  wound.dispose();
});
it("soma voltas nos dois sentidos sem contar saltos ou vaivém", () => {
  expect(wind(0, 0, Math.PI)).toBe(0);
  const a = wind(0, 3, -3);
  expect(a).toBeCloseTo(2 * Math.PI - 6);
  expect(wind(a, -3, 3)).toBeCloseTo(0);
});
it("mantém o afastamento limitado e não altera a base após cortes sobrepostos", () => {
  const base = new PlaneGeometry(2, 2, 35, 35);
  let mesh: BufferGeometry = base;
  for (let i = 0; i < 16; i++) {
    const a = new Vector3(Math.cos(0.31 * i), Math.sin(0.31 * i), 0).multiplyScalar(0.76);
    const next = incise(mesh, { points: [a, a.clone().negate()], toward: new Vector3(0, 0, 1) });
    if (next) mesh = next;
  }
  expect(mesh).not.toBe(base);
  expect(base.userData.cut).toBeUndefined();
  const attr = mesh.morphAttributes.position.at(-1)!;
  let max = 0;
  for (let i = 0; i < attr.count; i++) max = Math.max(max, new Vector3().fromBufferAttribute(attr, i).length());
  expect(max).toBeLessThan(0.21);
  expect(mesh.userData.severed.size).toBeGreaterThan(20);
});
