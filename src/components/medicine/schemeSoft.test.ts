import { describe, expect, it } from "vitest";
import * as T from "three";
import { Soft } from "./schemeSoft";

const path = Array.from({ length: 101 }, (_, i) => new T.Vector3(i / 50 - 1, 0, 0));
const tube = () => {
  const g = new T.CylinderGeometry(0.3, 0.3, 1.8, 24, 60, true);
  g.rotateZ(Math.PI / 2);
  return new T.Mesh(g);
};

describe("tubo que aperta no Esquema", () => {
  it("em repouso não muda nem a forma nem a luz", () => {
    const mesh = tube(), pos = Float32Array.from(mesh.geometry.attributes.position.array), nor = Float32Array.from(mesh.geometry.attributes.normal.array);
    new Soft(mesh, path).set(() => 1);
    mesh.geometry.attributes.position.array.forEach((v, i) => expect(v).toBeCloseTo(pos[i], 5));
    mesh.geometry.attributes.normal.array.forEach((v, i) => expect(v).toBeCloseTo(nor[i], 5));
  });
  it("ao apertar, a luz acompanha a parede inclinada", () => {
    const mesh = tube(), g = mesh.geometry;
    new Soft(mesh, path).set((u) => 1 - 0.5 * Math.exp(-(((u - 0.5) / 0.15) ** 2)));
    const mine = Float32Array.from(g.attributes.normal.array), at = g.attributes.position;
    g.computeVertexNormals();
    const real = g.attributes.normal.array;
    let worst = 1, tilt = 0;
    for (let i = 0; i < at.count; i++) {
      // Fora as bordas e a emenda, onde a média das faces não serve de medida.
      if (Math.abs(at.getX(i)) > 0.8 || i % 25 === 0 || i % 25 === 24) continue;
      worst = Math.min(worst, mine[i * 3] * real[i * 3] + mine[i * 3 + 1] * real[i * 3 + 1] + mine[i * 3 + 2] * real[i * 3 + 2]);
      tilt = Math.max(tilt, Math.abs(mine[i * 3]));
    }
    expect(tilt).toBeGreaterThan(0.3);
    expect(worst).toBeGreaterThan(0.98);
  });
});
