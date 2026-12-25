import * as T from "three";
import { describe, expect, it } from "vitest";
import { activity } from "./anatomyMotion";
import { bodyPassage, wires } from "./bodyPassage";
import { keepFront } from "./labLabels";
import { eyePose, frontPiece, livingEntries, rearPiece } from "./livingAnatomy";
import { programs } from "./bodySystems";
import { motionPieces } from "./motionPieces";

const box = (raw: string, [x, y, z]: number[], [w, h, d]: number[]) => {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d, 6, 12, 6));
  mesh.position.set(x, y, z);
  mesh.name = raw;
  mesh.updateMatrixWorld();
  return mesh;
};
const gyri = [box("Precentral gyrus.l", [0.036, 1.668, -0.006], [0.049, 0.062, 0.055]), box("Precentral gyrus.r", [-0.036, 1.668, -0.006], [0.049, 0.062, 0.055])];
const body = [...gyri, box("Lateral corticospinal tract", [0, 1.3, -0.045], [0.0126, 0.49, 0.01]),
  ...[1, -1].flatMap((s) => { const e = s > 0 ? ".l" : ".r"; return [box("Median nerve" + e, [s * 0.18, 1.11, 0], [0.01, 0.55, 0.01]), box("Sciatic nerve" + e, [s * 0.06, 0.76, -0.04], [0.01, 0.43, 0.01]), box("Tibial nerve" + e, [s * 0.08, 0.3, -0.05], [0.01, 0.48, 0.01])]; })];

describe("peças feitas para o Em movimento", () => {
  it("no olho, o furo da íris se chama Pupila, e o cristalino só com o olho aberto", () => {
    const names = livingEntries(programs.find((p) => p.key === "vision")!, true), of = (raw: string) => names.filter((e) => new RegExp(e.pattern, "i").test(raw)).map((e) => e.name);
    expect(of("Lens through pupil.l")).toEqual(["Pupila"]);
    expect(of("Lens.l")).toEqual(["Cristalino"]);
    expect(of("Sclera.r")).toEqual(["Esclera"]);
    expect(eyePose(["Lens through pupil.l", "Iris.l"])).toBe("frente");
    expect(eyePose(["Lens.l"])).toBe("corte");
    expect(eyePose(["Retina.r", "Optic nerve (II).r"])).toBe("corte");
    expect(eyePose(["Cornea.l"])).toBe("lado");
    expect(activity("Iris.l", "nervous")).toBe(activity("Lens through pupil.l", "nervous"));
  });

  it("desenha pupila e borda para cada íris e um trato para cada lado do cérebro", () => {
    const root = new T.Group();
    root.add(box("Iris.l", [0.031, 1.591, 0.073], [0.013, 0.013, 0.003]), box("Iris.r", [-0.031, 1.591, 0.073], [0.013, 0.013, 0.003]), ...gyri);
    const made = motionPieces(root);
    expect(made.map((m) => m.raw).sort()).toEqual(["Corticospinal tract.l", "Corticospinal tract.r", "Lens through pupil.l", "Lens through pupil.r", "Sclera rim.l", "Sclera rim.r"]);
    for (const { geometry, title } of made) { expect(geometry.attributes.normal).toBeTruthy(); expect(title).toMatch(/esquerdo|direito/); }
  });

  it("o comando nasce de um lado do cérebro, cruza no bulbo e chega à mão e ao pé do outro lado, sem saltos", () => {
    const list = wires((re) => body.find((m) => re.test(m.name)))!;
    expect(list).toHaveLength(4);
    for (const { side, points } of list) {
      for (const p of points) if (p.y > 1.565) expect(Math.sign(p.x)).toBe(side); else if (p.y < 1.545) expect(Math.sign(p.x)).toBe(-side);
      points.slice(1).forEach((p, i) => expect(p.distanceTo(points[i])).toBeLessThan(0.006));
    }
    expect(list.filter((w) => w.points[400].y < 0.1)).toHaveLength(2);
  });

  it("há bolinhas de ar no caminho durante toda a entrada e toda a saída", () => {
    const passage = bodyPassage(), m = new T.Matrix4(), size = new T.Vector3(), at = new T.Vector3();
    passage.build("lung", false, ["Mucosa of nasal cavity", "Trachea", "Superior lobe of left lung"].map((raw) => ({ raw, mesh: box(raw, [0, 1.4, 0], [0.1, 0.1, 0.1]) })));
    const dots = passage.root.children[3] as T.InstancedMesh;
    for (let t = 0; t <= 1; t += 0.02) {
      passage.tick(t, 0.75, true, 1);
      let nose = 0, lungs = 0;
      for (let k = 0; k < dots.count; k++) {
        dots.getMatrixAt(k, m);
        if (size.setFromMatrixScale(m).x < 0.0008) continue;
        at.setFromMatrixPosition(m);
        if (at.y > 1.46) nose++; else if (at.y < 1.36) lungs++;
      }
      expect(nose, "garganta em " + t.toFixed(2)).toBeGreaterThan(25);
      expect(lungs, "pulmões em " + t.toFixed(2)).toBeGreaterThan(25);
    }
    passage.dispose();
  });

  it("o que está atrás da parede meio transparente só leva nome quando é o assunto da etapa", () => {
    const behind = Uint8Array.from([5, 0, 0, 255, 6, 0, 0, 255, 0, 0, 0, 0]), front = Uint8Array.from([9, 0, 0, 255, 9, 0, 0, 255, 9, 0, 0, 255]);
    keepFront(behind, front, (id) => id === 5);
    expect([behind[0], behind[4], behind[8]]).toEqual([9, 6, 9]);
  });

  it("de frente, a batata da perna não leva nome; o tibial anterior leva", () => {
    expect(rearPiece.test("Medial head of gastrocnemius.l")).toBe(true);
    expect(rearPiece.test("Tibialis anterior muscle.l")).toBe(false);
    expect(frontPiece.test("Tibialis anterior muscle.l")).toBe(true);
  });
});
