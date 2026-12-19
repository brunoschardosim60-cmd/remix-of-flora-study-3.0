import { describe, it, expect } from "vitest";
import { PlaneGeometry, Vector3, Mesh, MeshStandardMaterial, BufferGeometry } from "three";
import { incise } from "./labIncision";
import { tissueVolume } from "./labVolume";
import { pinsFromPixels } from "./labLabels";
import { regionalName } from "./labRegions";
import { readFileSync } from "node:fs";
import { refineHead } from "./labRefine";
describe("Tecido em profundidade", () => {
  it("mantém espessura limitada em 24 passagens cruzadas, tração e relaxamento", () => {
    let g: BufferGeometry = new PlaneGeometry(1.6, 1.6, 32, 32);
    let cuts = 0;
    for (let i = 0; i < 24; i++) {
      const a = new Vector3(0.5 * Math.cos(i * 1.7), 0.5 * Math.sin(i * 1.7), 0);
      const next = incise(g, { points: [a, a.clone().negate()], toward: new Vector3(0, 0, 1) });
      if (!next) continue;
      cuts++;
      g = next;
      const mesh = new Mesh(g, new MeshStandardMaterial());
      mesh.userData.thickness = 0.041;
      mesh.userData.partId = 1;
      const volume = tissueVolume(mesh)!;
      expect(volume.triangles.length).toBeGreaterThan(0);
      for (const pull of [1, 0]) {
        mesh.morphTargetInfluences![0] = pull;
        volume.update();
        const p = volume.shell.geometry.attributes.position,
          count = p.count / 3;
        expect(p.array.every(Number.isFinite)).toBe(true);
        let min = 1,
          max = 0;
        for (let j = 0; j < count; j++) {
          const d = p.getZ(j) - p.getZ(j + 2 * count);
          min = Math.min(min, d);
          max = Math.max(max, d);
        }
        expect(min).toBeGreaterThan(0.025);
        expect(max).toBeLessThan(0.045);
        if (!pull) expect(min).toBeCloseTo(0.041);
      }
      volume.dispose();
      expect(mesh.children).toHaveLength(0);
    }
    expect(cuts).toBeGreaterThan(6);
  });
  it("refina a cabeça sem alterar os vértices do tronco", () => {
    const g = new PlaneGeometry(1, 2, 8, 16).translate(0, 2, 0);
    const old = g.attributes.position;
    refineHead(g);
    expect(g.attributes.position.count).toBeGreaterThan(old.count);
    for (let i = 0; i < old.count; i++)
      if (old.getY(i) < 2.39) expect(g.attributes.position.getY(i)).toBe(old.getY(i));
  });
});
describe("Pranchas interativas", () => {
  it("ancora em uma superfície visível mesmo com um orifício central e IDs acima de 255", () => {
    const pixels = new Uint8Array(100 * 4);
    for (let i = 0; i < 100; i++)
      if (i % 10 < 3 || i % 10 > 6 || i < 30 || i > 69) pixels.set([1, 1, 0, 255], 4 * i);
    const pins = pinsFromPixels(pixels, 10, 10, null, 3);
    expect(pins).toHaveLength(1);
    const { id, x, y } = pins[0];
    expect(id).toBe(256);
    expect(pixels[4 * (Math.floor(x * 10) + 10 * Math.floor((1 - y) * 10)) + 3]).toBe(255);
  });
  it("encontra os seis conjuntos nas fontes locais, sem misturar lados", () => {
    for (const s of ["skull", "face", "hand", "foot", "spine", "chest"] as const) {
      const b = readFileSync(
        "public/medicine/models/zanatomy-" + (s === "face" ? "surface" : "musculoskeletal") + "-hd-v2.glb",
      );
      const nodes = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12))).nodes;
      const chosen = nodes.filter((o: { extras: { anatomyType: string; anatomyName: string } }) =>
        regionalName(s, o.extras?.anatomyName ?? "", o.extras?.anatomyType),
      );
      expect(chosen.length).toBeGreaterThan(24);
      if (s === "hand" || s === "foot")
        expect(
          chosen.every((o: { extras: { anatomyName: string } }) => o.extras.anatomyName.endsWith(".r")),
        ).toBe(true);
    }
  });
});
