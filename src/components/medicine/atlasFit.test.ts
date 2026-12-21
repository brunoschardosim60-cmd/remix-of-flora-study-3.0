import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { Mesh, BoxGeometry, Vector3 } from "three";
import { fitProfile, joinUreter } from "./atlasFit";
import { fitPlacenta, wallRadius, umbilicalPaths, navel } from "./gestationFit";
import { microModel } from "./microModels";

describe("Registro das malhas do atlas", () => {
  it("acomoda as placas e conecta os três vasos à malha da placenta da semana 11 à 40", () => {
    const b = readFileSync("public/medicine/models/flora-hra-placenta.glb");
    const len = b.readUInt32LE(12);
    const doc = JSON.parse(b.subarray(20, 20 + len).toString());
    function points(name: string) {
      const mesh = doc.meshes[doc.nodes.find((n: { name: string }) => n.name === name).mesh];
      const acc = doc.accessors[mesh.primitives[0].attributes.POSITION],
        view = doc.bufferViews[acc.bufferView];
      return new Float32Array(
        b.buffer,
        b.byteOffset + 28 + len + (view.byteOffset ?? 0) + (acc.byteOffset ?? 0),
        acc.count * 3,
      );
    }
    const layers = ["VH_F_basal_plate", "VH_F_chorionic_plate", "VH_F_placenta_vessels"].map(points);
    const v = new Vector3();
    for (let w = 11; w <= 40; w++) {
      const start = navel.clone().multiplyScalar(0.48 + (0.62 * (w - 4)) / 36);
      if (w >= 32) start.y *= -1;
      const { center, vessels } = umbilicalPaths(w, start.add(new Vector3(-0.04, 0, 0.055)));
      let max = 0;
      const distance = [Infinity, Infinity, Infinity];
      for (const pos of layers)
        for (let i = 0; i < pos.length; i += 3) {
          fitPlacenta(v.fromArray(pos, i), w);
          max = Math.max(max, wallRadius(v));
          if (pos === layers[2])
            for (let k = 0; k < 3; k++) distance[k] = Math.min(distance[k], v.distanceTo(vessels[k][160]));
        }
      expect(max).toBeLessThan(1);
      expect(Math.max(...distance)).toBeLessThan(0.006);
      for (const path of vessels)
        for (let j = 0; j <= 160; j++) {
          const c = center.getPointAt(j / 160);
          max = Math.max(max, wallRadius(c) + 0.046 / 0.91);
          if (path[j].distanceTo(c) + 0.016 > 0.046) throw Error("Vaso fora do cordão");
        }
      expect(max).toBeLessThan(1);
    }
  });
  it("não acumula deformações ao alternar o perfil", () => {
    for (const name of ["Radial artery.L", "Femoral artery.R", "VH_F_left_ureter"]) {
      const mesh = new Mesh(new BoxGeometry(0.002, 0.002, 0.002));
      mesh.position.set(
        name.startsWith("Radial") ? 0.252 : 0.1,
        name.startsWith("Radial") ? 0.9 : name.includes("ureter") ? 0.856 : 0.5,
        0,
      );
      mesh.updateMatrixWorld();
      const data = () => Array.from(mesh.geometry.attributes.position.array);
      fitProfile(mesh, name, false);
      const base = data();
      fitProfile(mesh, name, true);
      const aligned = data();
      expect(aligned).not.toEqual(base);
      fitProfile(mesh, name, false);
      expect(data()).toEqual(base);
      fitProfile(mesh, name, true);
      expect(data()).toEqual(aligned);
    }
    expect(
      joinUreter(new Vector3(0.0208, 0.8561, 0.0069), true, true).distanceTo(new Vector3(0.0184, 0.8562, 0.0091)),
    ).toBeLessThan(0.0001);
  });
  it("mantém as organelas na célula e as cristas nas mitocôndrias", () => {
    microModel("cell", (mesh, name) => {
      const p = mesh.geometry.attributes.position;
      let max = 0;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        max = Math.max(max, Math.hypot(x / 0.99, y / 0.87, z / 0.79));
        if (name === "Cristas mitocondriais")
          max = Math.max(
            max,
            Math.min(
              ...[
                [0.52, -0.28],
                [-0.69, -0.303],
                [0.15, 0.656],
              ].map(([a, b]) => Math.hypot((x - a) / 0.185, (y - b) / 0.108, (z + 0.078) / 0.125)),
            ),
          );
      }
      expect(max, name).toBeLessThan(1.001);
    });
  });
});
