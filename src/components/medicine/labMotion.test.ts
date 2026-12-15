import { describe, it, expect } from "vitest";
import { Box3, Group, Mesh, PlaneGeometry, Vector3 } from "three";
import { heartShift, phaseAt, pose, prepareMotion } from "./labMotion";
import { incise } from "./labIncision";
import type { LabGroup, LabPart } from "./labModels";

function fixture() {
  const mesh = new Mesh(new PlaneGeometry(2, 2, 22, 22));
  const root = new Group();
  root.add(mesh);
  const part: LabPart = {
    id: 0,
    name: "Teste",
    raw: "VH_F_left_ventricle",
    mesh,
    center: new Vector3(),
    size: 2,
    color: "#fff",
    step: 0,
  };
  const model: LabGroup = { root, items: [part], bounds: new Box3().setFromObject(root) };
  return { mesh, part, model };
}

describe("movimento e incisão do laboratório", () => {
  it("separa a entrada e a ejeção, com as valvas fechadas nos intervalos", () => {
    for (let i = 0; i <= 100; i++) {
      const state = phaseAt(i / 100);
      expect(state.inlet * state.outlet).toBe(0);
    }
    expect(phaseAt(0.17)).toMatchObject({ inlet: 0, outlet: 0 });
    expect(phaseAt(0.34)).toMatchObject({ inlet: 0, outlet: 1 });
    expect(phaseAt(0.52)).toMatchObject({ inlet: 0, outlet: 0 });
    expect(phaseAt(0.82)).toMatchObject({ inlet: 1, outlet: 0 });
    expect(phaseAt(0.42).breath).toBe(1);
    expect(phaseAt(1).ventricular).toBe(phaseAt(0).ventricular);
    expect(phaseAt(1).breath).toBe(0);
  });
  it("mantém a referência da câmera solidária ao deslocamento do coração", () => {
    const { mesh, part, model } = fixture();
    prepareMotion(model, "heart");
    const point = new Vector3().fromBufferAttribute(mesh.geometry.attributes.position, 102);
    for (const time of [0.03, 0.27, 0.42, 0.88]) {
      pose(part, "heart", phaseAt(time), 0);
      const actual = mesh.getVertexPosition(102, new Vector3());
      expect(actual.distanceTo(point.clone().add(heartShift(point, time)))).toBeLessThan(1e-6);
    }
  });
  it("expande mais a base do pulmão e retorna à posição inicial", () => {
    const { mesh, part, model } = fixture();
    prepareMotion(model, "lung");
    pose(part, "lung", phaseAt(0.42), 0);
    const tip = mesh.getVertexPosition(0, new Vector3()),
      base = mesh.getVertexPosition(528, new Vector3());
    expect(tip.y).toBe(1);
    expect(base.y).toBeLessThan(-1.1);
    pose(part, "lung", phaseAt(1), 0);
    expect(mesh.getVertexPosition(528, new Vector3()).y).toBe(-1);
  });
  it("divide triângulos sem alterar a malha original e preserva os movimentos ao afastar", () => {
    const { mesh, part, model } = fixture();
    prepareMotion(model, "heart");
    const before = mesh.geometry;
    const stroke = {
      points: [new Vector3(-0.6, 0.02, 0), new Vector3(0.6, 0.02, 0)],
      toward: new Vector3(0, 0, 1),
    };
    const cut = incise(before, stroke)!;
    expect(cut.index!.count).toBeGreaterThan(before.index!.count);
    expect(cut.morphAttributes.position).toHaveLength(3);
    expect(before.morphAttributes.position).toHaveLength(2);
    expect(cut.attributes.position.count).toBe(cut.morphAttributes.position[0].count);
    mesh.geometry = cut as typeof mesh.geometry;
    mesh.updateMorphTargets();
    pose(part, "heart", phaseAt(0.44), 0.9);
    expect(mesh.morphTargetInfluences![2]).toBe(0.9);
    const next = incise(cut, { ...stroke, points: [new Vector3(0.1, -0.7, 0), new Vector3(0.1, 0.7, 0)] })!;
    expect(next.morphAttributes.position).toHaveLength(3);
    expect(next.morphAttributes.position.every((a) => a.count === next.attributes.position.count)).toBe(true);
  });
});
