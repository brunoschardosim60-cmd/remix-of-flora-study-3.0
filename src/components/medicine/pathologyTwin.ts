import { BufferAttribute, Box3, Color, Group, Mesh, SphereGeometry, Vector3, type BufferGeometry, type MeshStandardMaterial } from "three";
import { biologicalMaterial } from "./labTissue";

/**
 * Patologia no próprio atlas: cópia do órgão do modelo, ao lado dele, com as alterações da doença.
 * As mudanças seguem só o que as etapas de `medicalPathology` descrevem (representação ilustrativa):
 * coração com cicatriz no ventrículo esquerdo, pulmões hiperinsuflados com bolhas, fígado em nódulos
 * separados por fibrose, rim com a pelve dilatada e cérebro com o território do infarto.
 */
export type TwinKind = "heart" | "lungs" | "liver" | "kidney" | "brain";
export type TwinSource = { mesh: Mesh; raw: string; base: MeshStandardMaterial };
type Piece = { g: BufferGeometry; raw: string; base: Color; tint: Float32Array };

/** O que mudou na cópia doente, para a legenda. */
export const twinNotes: Record<TwinKind, string> = {
  heart: "A área clara do ventrículo esquerdo é a cicatriz que tomou o lugar do músculo perdido.",
  lungs: "Os pulmões estão maiores e mais pálidos, porque o ar fica preso. As bolhas são espaços de ar que se emendaram.",
  liver: "A superfície está cheia de caroços, os nódulos, separados por faixas claras de cicatriz.",
  kidney: "No rim esquerdo, a pelve renal está alargada e aparece saindo pelo hilo.",
  brain: "A área alterada, no lado de fora do hemisfério esquerdo, é a parte que ficou sem sangue.",
};

const finish: Record<TwinKind, Parameters<typeof biologicalMaterial>[1]> = {
  heart: "muscle",
  lungs: "lung",
  liver: "viscera",
  kidney: "viscera",
  brain: "brain",
};

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Pinta a peça: mistura a cor que o vértice já tem com `target` na proporção `w`. */
function paint(p: Piece, i: number, target: Color, w: number) {
  const k = Math.min(1, Math.max(0, w));
  p.tint[i * 3] = p.tint[i * 3] * (1 - k) + (target.r / Math.max(0.02, p.base.r)) * k;
  p.tint[i * 3 + 1] = p.tint[i * 3 + 1] * (1 - k) + (target.g / Math.max(0.02, p.base.g)) * k;
  p.tint[i * 3 + 2] = p.tint[i * 3 + 2] * (1 - k) + (target.b / Math.max(0.02, p.base.b)) * k;
}

function eachVertex(p: Piece, fn: (v: Vector3, i: number, n: Vector3) => void) {
  const pos = p.g.getAttribute("position") as BufferAttribute;
  const nor = p.g.getAttribute("normal") as BufferAttribute;
  const v = new Vector3(),
    n = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(nor, i);
    fn(v, i, n);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
}

const alter: Record<TwinKind, (pieces: Piece[], center: Vector3, size: Vector3, rand: () => number, extra: Group) => void> = {
  heart(pieces, _c, size) {
    const lv = pieces.filter((p) => /left ventricle|ventrículo esquerdo/i.test(p.raw));
    const target = lv.length ? lv : pieces;
    const box = new Box3();
    for (const p of target) box.union(new Box3().setFromBufferAttribute(p.g.getAttribute("position") as BufferAttribute));
    const s = box.getSize(new Vector3());
    // Parede anterior do ventrículo esquerdo, perto da ponta.
    const spot = new Vector3(box.max.x - 0.35 * s.x, box.min.y + 0.32 * s.y, box.max.z - 0.12 * s.z);
    const r = 0.36 * Math.max(s.x, s.y, s.z, size.x * 0.3);
    const scar = new Color("#eadccb");
    for (const p of target)
      eachVertex(p, (v, i) => {
        const wobble = 0.12 * Math.sin(v.x * 180) * Math.cos(v.y * 150);
        paint(p, i, scar, 1 - smooth(0.55, 1, v.distanceTo(spot) / r + wobble));
      });
  },
  lungs(pieces, c, size, rand) {
    const pale = new Color("#ecd0c8");
    const apex = c.y + 0.28 * size.y;
    const bumps: Vector3[] = [];
    for (const p of pieces) {
      const pos = p.g.getAttribute("position") as BufferAttribute;
      for (let k = 0; k < 40 && bumps.length < 9; k++) {
        const v = new Vector3().fromBufferAttribute(pos, Math.floor(rand() * pos.count));
        if (v.y > apex && bumps.every((b) => b.distanceTo(v) > 0.03)) bumps.push(v);
      }
    }
    const r = 0.022;
    for (const p of pieces)
      eachVertex(p, (v, i, n) => {
        let lift = 0;
        for (const b of bumps) {
          const d = v.distanceTo(b) / r;
          if (d < 1) lift = Math.max(lift, (1 - d * d) ** 2);
        }
        v.addScaledVector(n, 0.013 * lift);
        // Hiperinsuflação: o pulmão todo um pouco maior, a partir do centro.
        v.sub(c).multiplyScalar(1.08).add(c);
        paint(p, i, pale, 0.4 + 0.4 * lift);
      });
  },
  liver(pieces, _c, size, rand) {
    const seeds: Vector3[] = [];
    for (const p of pieces) {
      const pos = p.g.getAttribute("position") as BufferAttribute;
      const n = Math.round((pos.count / pieces.reduce((a, q) => a + q.g.getAttribute("position").count, 0)) * 520);
      for (let k = 0; k < n; k++) seeds.push(new Vector3().fromBufferAttribute(pos, Math.floor(rand() * pos.count)));
    }
    const spacing = Math.max(size.x, size.y, size.z) / 16;
    const nodule = new Color("#b9864f"),
      septum = new Color("#e6d5b3");
    for (const p of pieces)
      eachVertex(p, (v, i, n) => {
        let d1 = Infinity,
          d2 = Infinity;
        for (const s of seeds) {
          const d = v.distanceToSquared(s);
          if (d < d1) {
            d2 = d1;
            d1 = d;
          } else if (d < d2) d2 = d;
        }
        // Perto da borda entre duas sementes fica a faixa de fibrose; no meio, o nódulo abaulado.
        const edge = Math.sqrt(d2) - Math.sqrt(d1);
        const dome = smooth(0, spacing * 0.5, edge);
        v.addScaledVector(n, 0.0035 * dome);
        const col = septum.clone().lerp(nodule, smooth(0, spacing * 0.22, edge));
        paint(p, i, col, 1);
      });
  },
  kidney(pieces, _c, size, _rand, extra) {
    const left = pieces.filter((p) => /kidney[.]l\b|left kidney|rim esquerdo/i.test(p.raw));
    const target = left.length ? left : pieces.slice(0, 1);
    const box = new Box3();
    for (const p of target) box.union(new Box3().setFromBufferAttribute(p.g.getAttribute("position") as BufferAttribute));
    const s = box.getSize(new Vector3()),
      k = box.getCenter(new Vector3());
    // O hilo fica na borda medial, voltada para a linha média do corpo (x = 0 no modelo).
    const medial = -Math.sign(k.x) || -1;
    const pelvis = new Mesh(new SphereGeometry(1, 36, 24), biologicalMaterial("#e6c7a6", "viscera", 9));
    // Pelve dilatada saindo pelo hilo, na borda medial, com o começo do ureter.
    pelvis.scale.set(0.3 * s.x, 0.24 * s.y, 0.34 * s.z);
    pelvis.position.set(k.x + medial * 0.6 * s.x, k.y - 0.05 * s.y, k.z);
    extra.add(pelvis);
    const ureter = new Mesh(new SphereGeometry(1, 16, 12), pelvis.material);
    ureter.scale.set(0.07 * s.x, 0.3 * s.y, 0.07 * s.x);
    ureter.position.set(k.x + medial * 0.7 * s.x, k.y - 0.38 * s.y, k.z);
    extra.add(ureter);
    void size;
  },
  brain(pieces, c, size) {
    const spot = new Vector3(c.x + 0.5 * size.x, c.y + 0.05 * size.y, c.z + 0.02 * size.z);
    const r = 0.3 * size.y;
    const infarct = new Color("#d8c3b4");
    for (const p of pieces)
      eachVertex(p, (v, i, n) => {
        const wobble = 0.1 * Math.sin(v.y * 140) * Math.cos(v.z * 120);
        const w = v.x > c.x ? 1 - smooth(0.6, 1, v.distanceTo(spot) / r + wobble) : 0;
        // Edema: a área incha um pouco e apaga os sulcos.
        v.addScaledVector(n, 0.0015 * w);
        paint(p, i, infarct, w);
      });
  },
};

/** Peças que ficam fora da comparação: a medula espinal some do lado do encéfalo, para o órgão não ficar minúsculo. */
export const twinSkip: Partial<Record<TwinKind, RegExp>> = {
  brain: /spinal cord|medula espinal|spinothalamic|spinocerebellar|\btract\b|branch to|tentorium|falx|cauda equina|filum terminale|nerve|nervo|ganglion|gânglio/i,
  // Lado a lado cabem só o órgão e os vasos dele: nem os ramos do arco da aorta, nem o ureter.
  heart: /^(brachiocephalic trunk|left (common carotid|subclavian) artery)$/i,
  kidney: /^ureter|^renal pelvis/i,
};

/** Monta a cópia doente das peças, já deslocada para a direita do órgão sadio. */
export function diseaseTwin(kind: TwinKind, sources: TwinSource[]) {
  const twin = new Group();
  twin.name = "pathology-twin";
  const box = new Box3();
  for (const s of sources) box.expandByObject(s.mesh);
  const size = box.getSize(new Vector3()),
    center = box.getCenter(new Vector3());
  const pieces: Piece[] = sources.map((s) => {
    s.mesh.updateWorldMatrix(true, false);
    const g = s.mesh.geometry.clone().applyMatrix4(s.mesh.matrixWorld);
    // Peças espelhadas (lado esquerdo) invertem a ordem dos triângulos; volta ao normal para as normais apontarem para fora.
    if (s.mesh.matrixWorld.determinant() < 0 && g.index) {
      const idx = g.index.array as Uint16Array | Uint32Array;
      for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
      g.index.needsUpdate = true;
    }
    g.computeVertexNormals();
    // Se a peça já tem cores por vértice (a gordura do coração isolado), a doença parte delas.
    const had = g.getAttribute("color");
    const tint = had ? Float32Array.from(had.array as ArrayLike<number>) : new Float32Array(g.getAttribute("position").count * 3).fill(1);
    return { g, raw: s.raw, base: s.base.color.clone(), tint };
  });
  const extra = new Group();
  alter[kind](pieces, center, size, seeded(11), extra);
  for (const p of pieces) {
    p.g.setAttribute("color", new BufferAttribute(p.tint, 3));
    p.g.computeVertexNormals();
    const mat = biologicalMaterial("#" + p.base.getHexString(), finish[kind], 7);
    mat.vertexColors = true;
    twin.add(new Mesh(p.g, mat));
  }
  twin.add(extra);
  // O cérebro é comparado pela face lateral esquerda (onde está a lesão); os outros, de frente.
  const lateral = kind === "brain";
  const side = lateral ? new Vector3(0, 0, -1) : new Vector3(1, 0, 0);
  twin.position.copy(side).multiplyScalar((lateral ? size.z : size.x) * 1.2 + 0.02);
  twin.userData.side = side;
  twin.userData.view = lateral ? new Vector3(1, 0.08, 0) : new Vector3(0, 0.05, 1);
  return twin;
}

export function disposeTwin(twin: Group) {
  const seen = new Set<unknown>();
  twin.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    if (!seen.has(o.material)) {
      seen.add(o.material);
      (o.material as MeshStandardMaterial).dispose();
    }
  });
}
