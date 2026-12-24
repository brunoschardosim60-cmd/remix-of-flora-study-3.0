import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { Mesh, BoxGeometry, Vector3 } from "three";
import { fitProfile, joinUreter, registerArm, registerLeg, registerSkull } from "./atlasFit";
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
    for (const name of ["Radial artery.L", "Femoral artery.R", "Lateral head of gastrocnemius.l", "Flexor digitorum longus.l", "VH_F_left_ureter"]) {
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
  it("assenta as peças do outro corpo uma vez só e nos dois perfis", () => {
    const at = (name: string, [x, y, z]: number[], female = false) => {
      const mesh = new Mesh(new BoxGeometry(0.004, 0.004, 0.004));
      mesh.position.set(x, y, z).multiplyScalar(0.001);
      mesh.updateMatrixWorld();
      const center = () => { mesh.geometry.computeBoundingBox(); return mesh.geometry.boundingBox!.getCenter(new Vector3()).applyMatrix4(mesh.matrixWorld).multiplyScalar(1000); };
      fitProfile(mesh, name, female);
      const first = center();
      fitProfile(mesh, name, !female);
      fitProfile(mesh, name, female);
      expect(center().distanceTo(first), name).toBeLessThan(0.01);
      return first;
    };
    // O alto da medula encontra a ponta de baixo do bulbo (1539 a 1545 mm de altura, 28 mm para trás).
    expect(at("VH_F_C1_segment_of_cervical_spinal_cord", [-1.7, 1555, -10.5]).distanceTo(new Vector3(0, 1543, -28.6))).toBeLessThan(4);
    // O disco entre L3 e L4 fica entre os corpos das duas (1034 e 1028 mm de altura, de -18 a 18 mm).
    for (const female of [false, true]) {
      const disc = at("VH_F_intervertebral_disk_of_third_lumbar_vertebra", [7.5, 1073.7, -36.1], female);
      expect(Math.abs(disc.x)).toBeLessThan(1);
      expect(Math.abs(disc.y - 1031)).toBeLessThan(2);
      expect(Math.abs(disc.z)).toBeLessThan(3);
    }
    // A cricóidea apoia na traqueia (alto em 1461 mm, 9 mm à frente).
    const ring = at("VH_F_cricoid_cartilage", [-1, 1462, 29]);
    expect(Math.abs(ring.y - 1466)).toBeLessThan(4);
    expect(Math.abs(ring.z - 9)).toBeLessThan(3);
    // Linfonodos poplíteos: atrás do joelho nos dois perfis.
    for (const female of [false, true]) expect(at("Yao_medulla_of_lymph_node_a", [133, 536, 22], female).z).toBeLessThan(-30);
  });
  it("leva braço e perna para dentro da pele feminina, sem degrau nem lado trocado", () => {
    const mm = (x: number, y: number, z: number) => new Vector3(x, y, z).multiplyScalar(0.001);
    // Meio do membro medido em cortes da pele feminina: cotovelo, punho, ponta do dedo médio, joelho e ponta do pé.
    for (const [move, from, to, near] of [
      [registerArm, mm(226, 1095, -40), mm(255, 1140, -14), 0.003],
      [registerArm, mm(262, 867, 15), mm(360, 958, 17), 0.003],
      [registerArm, mm(287.5, 698.7, 95.2), mm(453.6, 799.7, 62.3), 0.003],
      [registerArm, mm(334, 767.7, 71.9), mm(463.4, 917.1, 81.6), 0.003],
      [registerLeg, mm(82, 430, -27), mm(122, 442, -19), 0.003],
      [registerLeg, mm(103, 12, 137), mm(150, 71, 150), 0.012],
    ] as const) {
      expect(move(from.clone()).distanceTo(to)).toBeLessThan(near);
      const other = move(from.clone().setX(-from.x));
      // O corpo da pele não é um espelho perfeito: o lado direito cai perto do esquerdo, sem trocar de lado.
      expect(other.setX(-other.x).distanceTo(move(from.clone()))).toBeLessThan(0.03);
    }
    for (const [move, x, z, top, low] of [[registerArm, 260, 10, 1.46, 0.7], [registerArm, -260, 10, 1.46, 0.7], [registerLeg, 90, -30, 0.98, 0.01], [registerLeg, -90, -30, 0.98, 0.01]] as const) {
      let before = move(new Vector3(x / 1000, top, z / 1000));
      for (let y = top - 0.001; y > low; y -= 0.001) {
        const now = move(new Vector3(x / 1000, y, z / 1000));
        expect(now.distanceTo(before), "altura " + y.toFixed(3)).toBeLessThan(0.0045);
        before = now;
      }
    }
  });
  it("põe a nuca dentro da pele feminina sem tirar o crânio de cima da coluna", () => {
    expect(registerSkull(new Vector3(0, 1.6, -0.103)).z).toBeCloseTo(-0.087, 3);
    expect(registerSkull(new Vector3(0, 1.55, -0.02)).z).toBeCloseTo(-0.02, 6);
    expect(registerSkull(new Vector3(0, 1.59, 0.1)).z).toBeCloseTo(0.111, 6);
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
