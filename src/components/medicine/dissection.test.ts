import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { PlaneGeometry, Vector3, Mesh, MeshStandardMaterial } from "three";
import { bodyMask, bodyViews, type BodySystem } from "./labData";
import { incise } from "./labIncision";
import { innerLayer } from "./labBed";
import { tissueVolume } from "./labVolume";
const file = readFileSync("public/medicine/models/zanatomy-dissection-v1.glb");
const glb = JSON.parse(file.toString("utf8", 20, 20 + file.readUInt32LE(12)));
type Node = { mesh: number; extras: { region: string; type: BodySystem; names: string[]; title: string } };
const nodes: Node[] = glb.nodes;
it("preserva o inventário regional, os lados e os dados comprimidos", () => {
  expect(file.readUInt32LE(8)).toBe(file.length);
  for (const region of [
    "cabeça e pescoço",
    "braço",
    "antebraço",
    "mão",
    "coxa",
    "perna",
    "pé",
    "tronco",
    "abdome e pelve",
  ]) {
    const local = nodes.filter((n) => n.extras.region === region);
    for (const type of ["bone", "muscle", "nervous", "artery", "vein"]) {
      const names = local.filter((n) => n.extras.type === type).flatMap((n) => n.extras.names);
      expect(names.length, region + " / " + type).toBeGreaterThan(0);
      if (["mão", "pé", "braço", "perna"].includes(region))
        for (const side of [".l", ".r"])
          expect(
            names.some((n) => n.endsWith(side)),
            region + " / " + type + side,
          ).toBe(true);
    }
  }
  expect(nodes.filter((n) => n.extras.region === "thorax")).toHaveLength(59);
  for (const n of nodes) {
    const p = glb.meshes[n.mesh].primitives[0];
    expect(glb.bufferViews[p.extensions.KHR_draco_mesh_compression.bufferView].byteLength).toBeGreaterThan(0);
  }
});
it("separa os sistemas sem descartar os identificadores de sutura", () => {
  const parts = nodes.map(({ extras: e }, id) => ({
    id,
    name: e.title,
    color: "",
    raw: e.names.join(" "),
    system: e.type,
  }));
  for (const view of bodyViews) {
    const hidden = new Set(bodyMask(parts, view.systems));
    for (const p of parts) expect(hidden.has(p.id)).toBe(!view.systems.includes(p.system));
  }
});
for (const [x, y] of [
  [-1.1, -0.35],
  [0.3, -3.18],
  [0, 2.9],
  [0.86, 1.3],
  [0.41, -2],
  [0, 1.5],
])
  it("mantém a profundidade no plano lateral " + x + " / " + y, () => {
    const g = new PlaneGeometry(0.4, 0.4, 24, 24).rotateY(Math.PI / 2).translate(x, y, 0);
    const sub = innerLayer(g);
    expect(sub.attributes.position.getX(0)).toBeLessThan(x);
    for (const plane of [g, sub]) {
      const px = plane.attributes.position.getX(0);
      const cut = incise(
        plane,
        {
          points: [new Vector3(px, y + 0.011, -0.1), new Vector3(px, y + 0.011, 0.1)],
          toward: new Vector3(1, 0, 0),
        },
        true,
      )!;
      expect(cut.userData.cut.pairs.length).toBeGreaterThan(0);
      const m = new Mesh(cut, new MeshStandardMaterial());
      m.userData = { partId: 0, bodyLayer: true, thickness: 0.038 };
      const volume = tissueVolume(m)!;
      volume.update();
      const p = volume.shell.geometry.attributes.position;
      expect(p.array.every(Number.isFinite)).toBe(true);
      expect(p.getX((p.count * 2) / 3)).toBeLessThan(p.getX(0));
      volume.dispose();
    }
  });
