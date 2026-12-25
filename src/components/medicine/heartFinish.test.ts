import { describe, expect, it } from "vitest";
import { CylinderGeometry, Group, Mesh, MeshBasicMaterial, Plane, SphereGeometry, Vector3 } from "three";
import { finishHeart, mouths, sliceMouth } from "./heartFinish";
import { archCut } from "./outerHeart";

const piece = (raw: string, geometry: Mesh["geometry"], y = 0) => {
  const mesh = new Mesh(geometry, new MeshBasicMaterial());
  mesh.userData.anatomyName = raw;
  mesh.position.y = y;
  return mesh;
};
const pipe = (raw: string, y = 0, r = 0.01) => piece(raw, new CylinderGeometry(r, r, 0.04, 12, 6, true), y);
const build = (...list: Mesh[]) => { const root = new Group(); root.add(...list); finishHeart(root); return list; };
/** Pontos do forro: ficam por dentro da parede do cano. */
const lining = (mesh: Mesh, keep: (y: number) => boolean) => {
  const { position } = mesh.geometry.attributes;
  let count = 0;
  for (let i = 0; i < position.count; i++) if (Math.hypot(position.getX(i), position.getZ(i)) < 0.0093 && keep(position.getY(i))) count++;
  return count;
};

describe("acabamento dos grandes vasos do coração", () => {
  it("dá espessura às duas pontas soltas de um vaso", () => {
    const [vein] = build(pipe("Superior vena cava"));
    expect(lining(vein, (y) => y > 0)).toBeGreaterThan(20);
    expect(lining(vein, (y) => y < 0)).toBeGreaterThan(20);
    expect(Array.from(vein.geometry.attributes.normal.array).every(Number.isFinite)).toBe(true);
  });
  it("não põe forro na boca colada no coração, para não furar a raiz do vaso", () => {
    const [vein] = build(pipe("Superior vena cava"), piece("Right atrium", new SphereGeometry(0.0102, 40, 24), -0.02));
    expect(lining(vein, (y) => y > 0)).toBeGreaterThan(20);
    expect(lining(vein, (y) => y < 0)).toBe(0);
  });
  it("costura um vaso no que continua dele, sem degrau nem forro no meio", () => {
    const [trunk, fork] = build(pipe("Pulmonary trunk"), pipe("Bifurcation of pulmonary trunk", 0.0405, 0.0104));
    expect(lining(trunk, (y) => y > 0)).toBe(0);
    const at = (mesh: Mesh, y: number) => { const { position } = mesh.geometry.attributes, out: number[] = []; for (let i = 0; i < position.count; i++) if (Math.abs(position.getY(i) + mesh.position.y - y) < 0.0002) out.push(Math.hypot(position.getX(i), position.getZ(i))); return out; };
    const low = at(trunk, 0.0205), high = at(fork, 0.0205); // a ponta do primeiro encosta na do segundo
    expect(low.length).toBeGreaterThan(10);
    expect(high.length).toBeGreaterThan(10);
    expect(Math.abs(Math.max(...low) - Math.max(...high))).toBeLessThan(0.0002);
  });
  it("acha a volta em que um plano corta o cano", () => {
    const tube = pipe("Left subclavian artery", archCut), [cut] = (finishHeart(new Group().add(tube)), sliceMouth(tube, new Plane(new Vector3(0, -1, 0), archCut)));
    expect(cut.center.y).toBeCloseTo(archCut, 4);
    expect(cut.radius).toBeGreaterThan(0.008);
    expect(cut.into.y).toBeLessThan(-0.9);
  });
  it("não acha boca numa peça fechada", () => {
    const ball = piece("Right atrium", new SphereGeometry(0.02, 24, 16));
    build(ball);
    expect(mouths(ball)).toHaveLength(0);
  });
});
