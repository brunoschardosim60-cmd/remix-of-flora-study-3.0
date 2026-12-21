import * as T from "three";
import { roughPoint } from "./microModels";
import { loadLab } from "./labModels";
import { material, oval, tube } from "./fetalModel";
import type { Lesson } from "./journeyData";

export const smooth = (x: number, a: number, b: number) => T.MathUtils.smoothstep(x, a, b);
export async function makeMicro() {
  const signal = new AbortController().signal;
  const [cell, ribo, germ, virus] = await Promise.all(
    (["cell", "ribosome", "bacillus", "virus"] as const).map((s) => loadLab(s, (n) => n, signal)),
  );
  for (const group of [cell, ribo, germ, virus])
    for (const part of group.items) {
      part.mesh.userData.title = part.name;
      part.mesh.userData.detail = part.raw;
    }
  const cytoplasm = cell.root,
    translation = ribo.root;
  const layers = new T.Group();
  const bacteria = new T.Group(),
    viral = new T.Group();
  layers.add(cytoplasm, translation, bacteria, viral);
  // All planes use the local tissue coordinate frame and are transformed with the organ.
  const planes = cell.items.map((p) => {
    const plane = new T.Plane(new T.Vector3(0, 0, -1), 0.08 + 1.55 * p.step);
    (p.mesh.material as T.Material).clippingPlanes = [plane];
    return { plane, local: plane.clone() };
  });
  const [, , rna, e, p, a, amino, chain] = ribo.items.map((it) => it.mesh);
  const transport = [e, p, a];
  const growth = oval(translation, material("#eaa0bb"), [-0.034, 0.402, 0.18], [0.047, 0.047, 0.047]);
  growth.userData.title = "Novo resíduo da cadeia";
  const macro = oval(bacteria, material("#60c5b4", 0.39), [-0.33, 0, 0], [0.63, 0.62, 0.58]);
  macro.userData.title = "Macrófago";
  const nucleus = oval(bacteria, material("#8575bb"), [-0.55, 0.04, -0.18], [0.23, 0.31, 0.19]);
  nucleus.userData.title = "Núcleo do macrófago";
  const vesicle = oval(bacteria, material("#96dfef", 0.35), [0, 0, 0], [1, 1, 1]);
  vesicle.userData.title = "Fagossomo";
  const arms = [-1, 1].map((s) => {
    const m = oval(bacteria, material("#72cabe", 0.7), [0.19, 0.18 * s, 0], [0.01, 0.092, 0.131]);
    m.userData.title = "Pseudópode";
    return m;
  });
  const lysosomes = Array.from({ length: 7 }, (_, i) => {
    const m = oval(bacteria, material("#f8bd60"), [0, 0, 0], [0.058, 0.058, 0.058]);
    m.userData.title = "Lisossomo";
    m.userData.angle = i * 2.4;
    return m;
  });
  bacteria.add(germ.root);
  const host = oval(viral, material("#489f9c"), [1.28, 0, -0.15], [0.93, 1, 1]);
  host.userData.title = "Célula hospedeira";
  for (let j = -3; j <= 3; j++) {
    const y = j * 0.17,
      x = 1.28 - 0.93 * Math.sqrt(1 - y * y);
    const m = oval(viral, material("#9ae3cc"), [x, y, 0.025], [0.066, 0.032, 0.032]);
    m.userData.title = "Receptor celular";
  }
  viral.add(virus.root);
  virus.root.scale.setScalar(0.398);
  const antibodies = Array.from({ length: 9 }, (_, i) => {
    const group = new T.Group();
    viral.add(group);
    for (const s of [-1, 1])
      tube(
        group,
        material(s === 1 ? "#ffdc8b" : "#ffd36e"),
        [
          [0, 0.17, 0],
          [0, 0.077, 0],
          [s * 0.059, 0, 0],
        ],
        0.014,
      );
    group.children.forEach((o) => (o.userData.title = "Anticorpo neutralizante"));
    group.rotation.z = (i * Math.PI * 2) / 9 - Math.PI / 2;
    return group;
  });
  const anchor = new T.Vector3();
  function animate(lesson: Lesson, t: number) {
    const phase = Math.min(3, Math.floor(t * 4));
    if (lesson === "translation") {
      const enter = 1 - smooth(t, 0, 0.225),
        transfer = smooth(t, 0.25, 0.49),
        move = smooth(t, 0.5, 0.74),
        exit = smooth(t, 0.75, 0.99);
      rna.position.x = -move * 0.273;
      transport.forEach((m, i) => {
        m.position.x = -move * 0.273;
        m.visible = i !== 0;
      });
      p.position.x -= exit * 0.25;
      p.position.y = exit * 0.36;
      a.position.x += enter * 0.34;
      a.position.y = enter * 0.35;
      amino.position.copy(a.position);
      amino.visible = transfer < 0.95;
      chain.position.set((transfer - move) * 0.273, transfer * 0.062, 0);
      growth.position.x = 0.24 - 0.273 * move;
      growth.visible = !amino.visible;
      anchor.set([0.26, 0.18, -0.03, -0.275][phase], phase === 1 ? 0.42 : 0.165, 0.21);
    } else if (lesson === "bacteria") {
      const reach = smooth(t, 0, 0.26),
        engulf = smooth(t, 0.26, 0.51),
        digest = smooth(t, 0.72, 0.98);
      germ.root.position.set(0.72 - 0.37 * reach - 0.424 * engulf, 0.01, 0.122);
      germ.root.scale.setScalar(0.152 * (1 - 0.97 * digest));
      germ.root.rotation.z = t * 0.63;
      germ.root.visible = t < 0.96;
      vesicle.position.copy(germ.root.position);
      vesicle.scale.setScalar(0.25 * engulf * (1 - 0.6 * digest));
      arms.forEach((arm, i) => {
        arm.scale.x = 0.028 + 0.23 * reach * (1 - engulf);
        arm.position.x = 0.15 + 0.13 * reach - 0.21 * engulf;
        arm.position.y = (i ? 1 : -1) * (0.25 - 0.096 * reach);
        arm.rotation.z = (i ? -1 : 1) * 0.31 * reach;
      });
      lysosomes.forEach((m) => {
        const r = 0.46 - 0.31 * smooth(t, 0.48, 0.73);
        m.position.set(
          -0.247 + r * Math.cos(m.userData.angle + t) + engulf * 0.15,
          r * Math.sin(m.userData.angle + t),
          0.13,
        );
        m.scale.setScalar(0.051 * (1 - 0.74 * digest));
      });
      anchor.copy(germ.root.position);
    } else {
      const approach = smooth(t, 0, 0.26),
        bind = smooth(t, 0.23, 0.54),
        block = smooth(t, 0.68, 0.98);
      virus.root.position.x = -0.65 + 0.42 * approach - 0.25 * block;
      virus.root.rotation.y = 0.56 * Math.min(t, 0.3);
      antibodies.forEach((m, i) => {
        const angle = (i * Math.PI * 2) / 9,
          r = 0.36 + 0.52 * (1 - bind);
        m.position.set(virus.root.position.x + Math.cos(angle) * r, Math.sin(angle) * r, 0.06);
        m.visible = t > 0.13;
      });
      anchor.copy(phase === 1 ? antibodies[1].position : virus.root.position);
    }
  }
  return {
    layers,
    anchor,
    update(progress: number, lesson: Lesson, t: number) {
      layers.visible = progress >= 7.5;
      cytoplasm.visible = progress < 8.6;
      translation.visible = !cytoplasm.visible && lesson === "translation";
      bacteria.visible = !cytoplasm.visible && lesson === "bacteria";
      viral.visible = !cytoplasm.visible && lesson === "virus";
      if (!layers.visible) return;
      layers.updateMatrixWorld(true);
      for (const { plane, local } of planes) plane.copy(local).applyMatrix4(layers.matrixWorld);
      if (cytoplasm.visible) anchor.set(...roughPoint(2, 1.713));
      else animate(lesson, t);
    },
  };
}
