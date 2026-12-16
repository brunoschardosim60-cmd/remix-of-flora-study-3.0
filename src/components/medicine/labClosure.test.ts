import { describe, expect, it } from "vitest";
import { Mesh, PlaneGeometry, Vector3, Ray } from "three";
import { incise } from "./labIncision";
import { channel } from "./labRunoff";
import { clearShifts, prepareStitchPicking, stitches } from "./labStitches";

describe("fechamento progressivo e aspiração", () => {
  it("aproxima cada par na malha 3D e permite retirar apenas o último ponto", () => {
    const g = incise(new PlaneGeometry(2, 2, 50, 50), {
      points: [new Vector3(0.012, 0.55, 0), new Vector3(0.012, -0.55, 0)],
      toward: new Vector3(0, 0, 1),
    })!;
    const mesh = new Mesh(g);
    prepareStitchPicking(mesh);
    mesh.morphTargetInfluences![0] = 0.8;
    const cut = stitches(mesh);
    const i = Math.floor(cut.slots.length / 2);
    const width = (k: number) => {
      const { left, right } = cut.slots[k];
      return mesh
        .getVertexPosition(left.i, new Vector3())
        .distanceTo(mesh.getVertexPosition(right.i, new Vector3()));
    };
    const step = (t: number) => {
      clearShifts(g);
      cut.deform(t);
    };
    const before = width(i),
      far = width(1);
    expect(before).toBeGreaterThan(0.1);
    cut.slots[i].order = 1;
    step(0.18);
    expect(width(i)).toBeGreaterThan(0.01);
    expect(width(i)).toBeLessThan(before);
    step(0.5);
    expect(width(i)).toBeLessThan(0.0001);
    expect(width(1)).toBeCloseTo(far);
    cut.slots.forEach((s, j) => {
      s.order = j + 1;
    });
    step(0.5);
    expect(cut.slots.every((_, j) => width(j) < 0.0001)).toBe(true);
    cut.slots[i].order = 0;
    step(0.5);
    expect(width(i)).toBeCloseTo(before);
    expect(width(1)).toBeLessThan(0.0001);
    cut.dispose();
  });
  it("distingue interromper a entrada, aspirar e retomar o fluxo", () => {
    const points = [1, 0.9, 0.8, 0.7, 0.6].map((y) => new Vector3(0, y, 0));
    const flow = channel(points.length),
      offset = new Vector3();
    const nozzle = {
      ray: new Ray(new Vector3(0, 0.8, 2), new Vector3(0, 0, -1)),
      radius: 0.55,
      end: 3,
      point: points[2],
    };
    flow.step(0.4, 0.8, points, offset);
    const total = () => flow.volume.reduce((a, b) => a + b, 0);
    expect(total()).toBeCloseTo(0.32);
    flow.step(0.1, 0, points, offset);
    expect(total()).toBeCloseTo(0.32);
    expect(flow.step(0.2, 0, points, offset, nozzle)).toBeCloseTo(0.32);
    expect(total()).toBeLessThan(0.001);
    flow.step(0.2, 1, points, offset);
    expect(total()).toBeCloseTo(0.2);
  });
  it("produz gotas com queda quando há acúmulo e não aspira fora do raio", () => {
    const points = [new Vector3(0, 0.5, 0), new Vector3(0, 0.4, 0)];
    const flow = channel(2),
      offset = new Vector3();
    const nozzle = {
      ray: new Ray(new Vector3(4, 0, 1), new Vector3(0, 0, -1)),
      radius: 0.3,
      end: 4,
      point: points[0],
    };
    for (let i = 0; i < 15; i++) expect(flow.step(0.05, 1, points, offset, nozzle)).toBe(0);
    expect(flow.falling.length).toBeGreaterThan(0);
    const y = flow.falling[0].point.y;
    flow.step(0.04, 0, points, offset);
    expect(flow.falling[0].point.y).toBeLessThan(y);
  });
});
