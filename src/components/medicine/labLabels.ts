import {
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Scene,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type WebGLRenderer,
} from "three";
import type { LabPart } from "./labModels";
export type Pin = { id: number; x: number; y: number; row: number; left: boolean; narrow: boolean };
/** O pedaço da cena sem barras nem cartões por cima (frações de cada lado) e a distância mínima entre dois nomes. */
export type FreeArea = { left: number; right: number; top: number; bottom: number; gap: number };
const whole: FreeArea = { left: 0, right: 0, top: 0, bottom: 0, gap: 0.06 };
// Read the front-most object ID at low resolution. Anchors lie on real
// visible fragments even for a concave part whose centroid lies outside it.
export function pinsFromPixels(bytes: Uint8Array, w: number, h: number, selected: number | null | ReadonlySet<number>, limit: number, free = whole, groupOf?: (id: number) => number) {
  const wanted = (id: number) => (typeof selected === "object" && selected ? selected.has(id) : id === selected);
  const regions = new Map<number, number[]>();
  for (let i = 0; i < w * h; i++) {
    const id = bytes[4 * i] + 256 * bytes[4 * i + 1] - 1;
    if (id < 0 || bytes[4 * i + 3] === 0) continue;
    const u = (i % w) / w, v = 1 - Math.floor(i / w) / h;
    if (u < free.left || u > 1 - free.right || v < free.top || v > 1 - free.bottom) continue;
    if (!regions.has(id)) regions.set(id, []);
    regions.get(id)!.push(i);
  }
  const pins: Pin[] = [];
  for (const [id, points] of [...regions].sort((a, b) =>
    +wanted(b[0]) - +wanted(a[0]) || b[1].length - a[1].length,
  )) {
    if (points.length < 5 && !wanted(id)) continue;
    // Uma estrutura feita de várias peças (os brônquios) leva um nome só e não tira o lugar das outras.
    if (groupOf && pins.some((p) => groupOf(p.id) === groupOf(id))) continue;
    let x = 0,
      y = 0;
    for (const i of points) {
      x += i % w;
      y += Math.floor(i / w);
    }
    x /= points.length;
    y /= points.length;
    let best = Infinity,
      px = 0,
      py = 0;
    // Peça grande tem milhares de pontos: uma amostra basta para achar o miolo.
    const skip = Math.max(1, Math.floor(points.length / 1500));
    for (let n = 0; n < points.length; n += skip) {
      const i = points[n];
      const u = i % w,
        v = Math.floor(i / w);
      // Prefer an interior patch over the edge of a tooth or a thin rim.
      // Numa peça com furo no meio (a íris), o centro cai fora dela: vale mais ficar no miolo da faixa.
      let radius = 0;
      for (let d = 1; d <= 12; d++) {
        if (u < d || u + d >= w || v < d || v + d >= h) break;
        if ([i - d, i + d, i - d * w, i + d * w].some((k) => bytes[4 * k] + 256 * bytes[4 * k + 1] !== id + 1))
          break;
        radius = d;
      }
      const score = (u - x) ** 2 + (v - y) ** 2 - 25 * radius ** 2;
      if (score < best) {
        best = score;
        px = (u + 0.5) / w;
        py = 1 - (v + 0.5) / h;
      }
    }
    const left = px < 0.5, gap = wanted(id) ? free.gap * 0.55 : free.gap;
    if (
      pins.filter((p) => p.left === left).length >= limit ||
      pins.some((p) => Math.hypot(p.x - px, p.y - py) < gap)
    )
      continue;
    pins.push({ id, x: px, y: py, left, narrow: limit === 2, row: 0 });
  }
  for (const left of [true, false]) {
    const col = pins.filter((p) => p.left === left).sort((a, b) => a.y - b.y);
    col.forEach((p, i) => (p.row = 0.19 + (0.54 * (i + 0.5)) / col.length));
  }
  return pins;
}
/** Altura de cada etiqueta de um lado, em pontos: perto da altura do que ela nomeia, na mesma ordem e sem encostar na vizinha. */
export function spreadRows(wanted: number[], low: number, high: number, gap: number) {
  const step = Math.min(gap, wanted.length > 1 ? (high - low) / (wanted.length - 1) : gap);
  const rows = wanted.map((y) => Math.min(high, Math.max(low, y)));
  for (let i = 1; i < rows.length; i++) rows[i] = Math.max(rows[i], rows[i - 1] + step);
  for (let i = rows.length - 1; i >= 0; i--) rows[i] = Math.min(rows[i], high - (rows.length - 1 - i) * step);
  return rows;
}
/** `behind`: quem se vê através da parede meio transparente; `front`: a parede. Fica o de trás só se `wanted`. */
export function keepFront(behind: Uint8Array, front: Uint8Array, wanted: (id: number) => boolean) {
  for (let k = 0; k < behind.length; k += 4) {
    if (behind[k] === front[k] && behind[k + 1] === front[k + 1]) continue;
    if (behind[k + 3] && wanted(behind[k] + 256 * behind[k + 1] - 1)) continue;
    for (let c = 0; c < 4; c++) behind[k + c] = front[k + c];
  }
}
export function labelPass(
  items: Pick<LabPart, "id" | "mesh" | "system">[],
  renderer: WebGLRenderer,
  camera: PerspectiveCamera,
) {
  const scene = new Scene(),
    target = new WebGLRenderTarget(1, 1, { stencilBuffer: items[0]?.system === "skin" });
  const copies = items.map(({ mesh, id }) => {
    const mat = new MeshBasicMaterial({ side: (mesh.material as MeshStandardMaterial).side });
    mat.color.setRGB(((id + 1) % 256) / 255, Math.floor((id + 1) / 256) / 255, 0);
    const copy =
      mesh instanceof InstancedMesh
        ? new InstancedMesh(mesh.geometry, mat, mesh.count)
        : new Mesh(mesh.geometry, mat);
    if (copy instanceof InstancedMesh && mesh instanceof InstancedMesh) {
      copy.instanceMatrix.copy(mesh.instanceMatrix);
      copy.frustumCulled = false;
    }
    copy.matrixAutoUpdate = false;
    scene.add(copy);
    return copy;
  });
  let bytes = new Uint8Array(), walls = new Uint8Array();
  const veiled = (m: Mesh) => m.visible && !!(m.material as MeshStandardMaterial).userData.veil;
  /** Com `free`, a leitura é mais fina (com o corpo inteiro na tela, cada órgão tem poucos pontos) e só vale o que está à vista. */
  function read(selected: number | null | ReadonlySet<number>, free?: FreeArea, groupOf?: (id: number) => number, limit?: number) {
    const el = renderer.domElement,
      w = free ? Math.max(128, Math.min(512, el.clientWidth)) : 128,
      h = Math.max(32, Math.min(2 * w, Math.round((w * el.clientHeight) / (el.clientWidth || 1))));
    target.setSize(w, h);
    if (bytes.length !== 4 * w * h) { bytes = new Uint8Array(w * h * 4); walls = new Uint8Array(w * h * 4); }
    copies.forEach((c, i) => {
      const m = items[i].mesh;
      c.visible = m.visible && m.layers.isEnabled(0);
      // No corpo, o que é transparente (córnea, cápsula do rim) só leva nome onde nada cheio aparece através dele.
      const clear = !!free && (m.material as MeshStandardMaterial).transparent && (m.material as MeshStandardMaterial).opacity < 0.5;
      c.renderOrder = clear ? -100 : m.renderOrder;
      c.material.depthWrite = !clear;
      const mat = m.material as MeshStandardMaterial;
      c.material.stencilWrite = mat.stencilWrite;
      c.material.stencilFunc = mat.stencilFunc;
      c.material.stencilRef = i < 2 ? mat.stencilRef : 0;
      c.material.stencilZPass = mat.stencilZPass;
      c.geometry = m.geometry;
      c.matrix.copy(m.matrixWorld);
      c.matrixWorldNeedsUpdate = true;
      c.material.clippingPlanes = (m.material as MeshStandardMaterial).clippingPlanes;
      c.morphTargetInfluences = m.morphTargetInfluences;
    });
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, bytes);
      if (free && items.some(({ mesh }) => veiled(mesh))) {
        // Outra leitura com a parede meio transparente cheia: o que só se vê através dela leva nome quando é o assunto da etapa.
        copies.forEach((c, i) => {
          if (!veiled(items[i].mesh)) return;
          c.renderOrder = items[i].mesh.renderOrder;
          c.material.depthWrite = true;
        });
        renderer.render(scene, camera);
        renderer.readRenderTargetPixels(target, 0, 0, w, h, walls);
        keepFront(bytes, walls, (id) => (typeof selected === "object" && selected ? selected.has(id) : id === selected));
      }
    } finally {
      renderer.setRenderTarget(previous);
    }
    return pinsFromPixels(bytes, w, h, selected, limit ?? (el.clientWidth < 620 ? 2 : el.clientHeight < 550 ? 3 : 5), free, groupOf);
  }
  /** A peça que está à frente num ponto da última leitura (frações da tela), ou -1. */
  function idAt(x: number, y: number) {
    const u = Math.floor(x * target.width), v = Math.floor((1 - y) * target.height), k = 4 * (v * target.width + u);
    return u < 0 || v < 0 || u >= target.width || v >= target.height || !bytes[k + 3] ? -1 : bytes[k] + 256 * bytes[k + 1] - 1;
  }
  /** Que parte da tela a peça ocupou na última leitura, de 0 a 1. */
  function share(id: number) {
    let n = 0;
    for (let k = 0; k < bytes.length; k += 4) if (bytes[k + 3] && bytes[k] + 256 * bytes[k + 1] - 1 === id) n++;
    return (4 * n) / (bytes.length || 1);
  }
  return {
    read,
    idAt,
    share,
    dispose() {
      target.dispose();
      copies.forEach((c) => {
        if (c instanceof InstancedMesh) c.dispose();
        c.material.dispose();
      });
    },
  };
}
