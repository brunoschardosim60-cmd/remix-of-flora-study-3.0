import * as T from "three";
import { describe, expect, it } from "vitest";
import { hiddenInMouth, jawHinge, mouthPieces } from "./lumenMouth";
import { lumenRoutes, type Vec } from "./lumenRoutes";

/** Dentes, gengivas e língua montados como na cena, com a mandíbula aberta (0) ou fechada (1). */
function mouth(shut: number) {
  const set = mouthPieces(false), veils: T.Object3D[] = [], group = new T.Group(), hinge = new T.Group(), lower = new T.Group(), look = new T.MeshBasicMaterial();
  hinge.position.set(0, jawHinge.y, jawHinge.z);
  hinge.rotation.x = -jawHinge.close * shut;
  lower.position.set(0, -jawHinge.y, -jawHinge.z);
  group.add(hinge.add(lower));
  const add = (o: T.Object3D, to: T.Object3D) => { to.add(o); veils.push(o); };
  for (const g of set.soft) if (g.name === "Gengiva") add(new T.Mesh(g, look), group);
  for (const g of set.jaw) add(new T.Mesh(g, look), lower);
  for (const t of set.teeth) {
    const row = new T.InstancedMesh(t.geometry, look, t.matrices.length);
    t.matrices.forEach((m, n) => row.setMatrixAt(n, m));
    add(row, t.jaw ? lower : group);
  }
  group.updateMatrixWorld(true);
  return veils;
}
const outside = new T.Vector3(0, 0.15, 10.5), inside = new T.Vector3(0, 0.3, 5.2);
/** Os pontos que o aluno vê, nas coordenadas da boca. */
const at = (lumenRoutes.digestao.regions[0].features![0] as { at: Vec }).at;
const spot = (name: string) => new T.Vector3(...lumenRoutes.digestao.landmarks.find((m) => m.name === name)!.p!).sub(new T.Vector3(...at));
const incisors = spot("Dentes incisivos"), molars = spot("Molares"), palate = spot("Palato mole");

describe("nomes dentro da boca", () => {
  const shut = mouth(1), open = mouth(0);
  it("com os dentes fechados, de fora só se nomeia o que está na frente", () => {
    expect(hiddenInMouth(shut, outside, incisors)).toBe(false);
    expect(hiddenInMouth(shut, outside, molars)).toBe(true);
    expect(hiddenInMouth(shut, outside, palate)).toBe(true);
  });
  it("cada ponto cai na própria peça", () => {
    const set = mouthPieces(false), near = 0.12;
    const boxes = (name: string) => [
      ...[...set.soft, ...set.jaw, ...set.moving.map((m) => m.geometry)].filter((g) => g.name === name).map((g) => new T.Box3().setFromBufferAttribute(g.attributes.position as T.BufferAttribute)),
      ...set.teeth.filter((t) => !t.jaw && t.geometry.name === name).flatMap((t) => t.matrices.map((m) => new T.Box3().setFromBufferAttribute(t.geometry.attributes.position as T.BufferAttribute).applyMatrix4(m))),
    ];
    for (const [name, piece] of [["Dentes incisivos", "Dente incisivo"], ["Molares", "Dente molar"], ["Língua", "Língua"], ["Palato mole", "Palato mole"], ["Úvula", "Úvula"], ["Tonsila palatina", "Tonsila palatina"]])
      expect(boxes(piece).some((b) => b.expandByScalar(near).containsPoint(spot(name))), name).toBe(true);
  });
  it("com a boca aberta, o palato mole aparece no fundo", () => {
    expect(hiddenInMouth(open, outside, palate)).toBe(false);
  });
  it("já dentro da boca, os molares e o palato mole estão à vista", () => {
    expect(hiddenInMouth(open, inside, molars)).toBe(false);
    expect(hiddenInMouth(open, inside, palate)).toBe(false);
  });
});
