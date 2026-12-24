import { BufferAttribute, BufferGeometry, Mesh, Vector3, type Object3D } from "three";
import { gutNames } from "./anatomyNameRepair";

/**
 * No arquivo do boneco o intestino vem com partes juntas e um nome trocado. Aqui cada parte vira uma peça:
 *  - "Sigmoid colon" é, pela posição, o reto com o canal anal: começa na altura de S3, segue a curva do sacro e
 *    termina dentro do esfíncter externo do ânus;
 *  - o sigmoide está no fim de "Descending colon", a partir do ponto em que o cólon vira para o meio;
 *  - o ceco está no começo de "Ascending colon", abaixo da chegada do íleo;
 *  - o íleo está no fim de "Jejunum". Entre os dois não há limite nítido por fora: o corte em 2/5 é convenção.
 * Limites segundo o TeachMeAnatomy (páginas do intestino delgado, ceco, cólon e reto). O arquivo continua igual.
 */
type Cut = { at: number[]; along: number[]; reach?: number; start?: number[] };
/** Lugar e sentido de cada corte, em metros. Com `reach`, corta só a alça que passa ali; `start` é o começo do tubo. */
const cuts: Record<string, Cut> = {
  "Ascending colon": { at: [-0.085, 0.973, 0.015], along: [0, 1, 0] },
  "Descending colon": { at: [0.088, 0.967, 0.011], along: [-0.42, -0.9, 0] },
  Jejunum: { at: [-0.041, 1.0355, 0.0655], along: [-0.98, 0.1, -0.17], reach: 0.013, start: [0.025, 1.086, 0.04] },
};

/** Corta a malha por um disco. Devolve o que vem antes e o que vem depois dele, no sentido de `along`. */
export function slice(mesh: Mesh, { at, along, reach = Infinity, start }: Cut): [BufferGeometry, BufferGeometry] {
  const { geometry } = mesh, position = geometry.attributes.position, count = position.count;
  const index = geometry.index ? Array.from(geometry.index.array) : Array.from({ length: count }, (_, i) => i);
  mesh.updateWorldMatrix(true, false);
  const centre = new Vector3().fromArray(at), axis = new Vector3().fromArray(along).normalize(), v = new Vector3();
  const height = new Float32Array(count), near = new Uint8Array(count);
  let first = 0, closest = Infinity;
  const origin = start && new Vector3().fromArray(start);
  for (let i = 0; i < count; i++) {
    v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    if (origin && v.distanceToSquared(origin) < closest) { closest = v.distanceToSquared(origin); first = i; }
    v.sub(centre);
    height[i] = v.dot(axis);
    near[i] = v.length() < reach ? 1 : 0;
  }

  // Cada triângulo atravessado vira três; os pontos novos existem uma vez em cada lado.
  const added: { a: number; b: number; t: number }[] = [], known = new Map<string, number>();
  const between = (a: number, b: number, side: number) => {
    if (a > b) [a, b] = [b, a];
    const key = a + "/" + b + "/" + side;
    if (!known.has(key)) { known.set(key, count + added.length); added.push({ a, b, t: height[a] / (height[a] - height[b]) }); }
    return known.get(key)!;
  };
  const after = (i: number) => (height[i] >= 0 ? 1 : 0);
  const faces: number[] = [], sides: number[] = [];
  const face = (side: number, ...corners: number[]) => { faces.push(...corners); sides.push(side); };
  for (let k = 0; k < index.length; k += 3) {
    const [a, b, c] = [index[k], index[k + 1], index[k + 2]];
    if ((after(a) === after(b) && after(b) === after(c)) || !(near[a] && near[b] && near[c])) { face(after(a), a, b, c); continue; }
    const [lone, next, last] = after(b) === after(c) ? [a, b, c] : after(a) === after(c) ? [b, c, a] : [c, a, b];
    const own = after(lone), other = 1 - own;
    face(own, lone, between(lone, next, own), between(lone, last, own));
    face(other, between(lone, next, other), next, last);
    face(other, between(lone, next, other), last, between(lone, last, other));
  }

  // Cortando uma alça só, o lado de cada triângulo é decidido por quem ainda está ligado ao começo do tubo.
  if (origin) {
    const root = Int32Array.from({ length: count + added.length }, (_, i) => i);
    const find = (i: number) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
    for (let k = 0; k < faces.length; k += 3) { const r = find(faces[k]); root[find(faces[k + 1])] = r; root[find(faces[k + 2])] = r; }
    const begin = find(first);
    sides.forEach((_, f) => { sides[f] = find(faces[f * 3]) === begin ? 0 : 1; });
  }

  const half = (side: number) => {
    const place = new Map<number, number>(), order: number[] = [], list: number[] = [];
    sides.forEach((s, f) => {
      if (s !== side) return;
      for (let j = 0; j < 3; j++) {
        const i = faces[f * 3 + j];
        if (!place.has(i)) { place.set(i, order.length); order.push(i); }
        list.push(place.get(i)!);
      }
    });
    const part = new BufferGeometry();
    for (const [name, source] of Object.entries(geometry.attributes)) {
      const size = source.itemSize, read = (i: number, j: number) => source.getComponent(i, j);
      const target = new BufferAttribute(new Float32Array(order.length * size), size);
      order.forEach((i, n) => {
        for (let j = 0; j < size; j++) {
          const cut = added[i - count];
          target.setComponent(n, j, cut ? read(cut.a, j) + (read(cut.b, j) - read(cut.a, j)) * cut.t : read(i, j));
        }
      });
      part.setAttribute(name, target);
    }
    if (part.attributes.normal) part.normalizeNormals();
    part.setIndex(list);
    return part;
  };
  return [half(0), half(1)];
}

/** Separa e nomeia as partes do intestino num modelo recém-aberto. */
export function cutGut(root: Object3D) {
  root.updateMatrixWorld(true);
  const found: Mesh[] = [];
  root.traverse((object) => { if (object instanceof Mesh && gutNames[String(object.userData.anatomyName)]) found.push(object); });
  const rename = (mesh: Mesh, raw: string) => { mesh.userData = { ...mesh.userData, anatomyName: raw }; mesh.name = raw.replace(/ /g, "_"); };
  for (const mesh of found) {
    const raw = String(mesh.userData.anatomyName), [name, second] = gutNames[raw], cut = cuts[raw];
    if (cut && second) {
      const whole = mesh.geometry, [before, after] = slice(mesh, cut), other = mesh.clone();
      mesh.geometry = before;
      other.geometry = after;
      rename(other, second);
      mesh.parent!.add(other);
      whole.dispose();
    }
    rename(mesh, name);
  }
}
