import * as T from "three";
import type { Look } from "./deepComposite";
import type { Kit } from "./deepKit";

/** Uma peça da cena: a malha e, nas que se repetem, qual dos exemplares. */
export type Piece = { mesh: T.Mesh; copy?: number };
export type Hit = Partial<Piece> & { name: string; /** Onde ela fica, na unidade da cena. */ point: T.Vector3 };

/** Malhas à vista que tapam o que está atrás; as quase transparentes não contam. */
export function solids(kit: Kit) {
  const list: T.Mesh[] = [];
  (function walk(o: T.Object3D) {
    if (!o.visible) return;
    const mesh = o as T.Mesh, m = mesh.material as T.Material | undefined;
    if (mesh.isMesh && !(m!.transparent && m!.opacity < 0.5)) list.push(mesh);
    for (const c of o.children) walk(c);
  })(kit.root);
  return list.slice(0, 254);
}
const matrix = new T.Matrix4(), ray = new T.Raycaster(), ghost = new T.Mesh();
/** Lugar de um exemplar no espaço da cena. */
export function placeOf({ mesh, copy }: Piece, out = new T.Matrix4()) {
  if (copy === undefined || !(mesh as T.InstancedMesh).isInstancedMesh) return out.copy(mesh.matrixWorld);
  (mesh as T.InstancedMesh).getMatrixAt(copy, matrix);
  return out.multiplyMatrices(mesh.matrixWorld, matrix);
}
/** Meio e tamanho de uma peça. */
export function bulk(piece: Piece) {
  const g = piece.mesh.geometry;
  if (!g.boundingSphere) g.computeBoundingSphere();
  return g.boundingSphere!.clone().applyMatrix4(placeOf(piece));
}
/** Uma estrutura pelo nome: a peça mais perto de `at` (a etiqueta dela) ou, sem etiqueta, a mais perto da chegada. */
export function named(kit: Kit, name: string, at?: T.Vector3): Hit | undefined {
  let best: Piece | undefined, least = Infinity;
  const from = at ?? new T.Vector3(), test = (piece: Piece) => {
    const { center, radius } = bulk(piece), far = piece.copy === undefined ? Math.max(0, center.distanceTo(from) - radius) : center.distanceTo(from);
    if (radius > 1e-4 && far < least) { least = far; best = piece; }
  };
  kit.root.traverse((o) => {
    const mesh = o as T.InstancedMesh;
    if (!mesh.isMesh || mesh.name !== name) return;
    for (let up: T.Object3D | null = mesh; up; up = up.parent) if (!up.visible) return;
    if (mesh.isInstancedMesh) for (let copy = 0; copy < Math.min(mesh.count, 3000); copy++) test({ mesh, copy }); else test({ mesh });
  });
  if (!best && !at) return undefined;
  return { ...best, name, point: at?.clone() ?? bulk(best!).center };
}
/**
 * A peça apontada, entre as que estão perto do dedo. Ganha a mais próxima; entre duas perto, a menor (o tubinho, e não a parede em volta)
 * e a que leva a algum lugar. \`reach\`: meio lado da área olhada, em pixels; \`tall\`: altura da tela, na unidade da cena.
 */
export function pointed(look: Look, list: T.Mesh[], reach: number, tall: number, known: (name: string) => boolean, leads: (name: string) => boolean): (Hit & Piece) | undefined {
  const { cells, cols, rows, eye } = look, found = new Map<string, { i: number; far: number; share: number; mesh: T.Mesh; copy?: number }>();
  for (let i = 0; i < cols * rows; i++) {
    const mesh = list[cells[i * 4] - 1];
    if (!mesh || !known(mesh.name)) continue;
    const copy = (mesh as T.InstancedMesh).isInstancedMesh ? cells[i * 4 + 1] + cells[i * 4 + 2] * 256 : undefined, key = mesh.id + ":" + copy;
    const far = Math.hypot((((i % cols) + 0.5) / cols) * 2 - 1, ((Math.floor(i / cols) + 0.5) / rows) * 2 - 1) * reach, was = found.get(key);
    if (!was) found.set(key, { i, far, share: 1, mesh, copy }); else { was.share++; if (far < was.far) { was.far = far; was.i = i; } }
  }
  const score = (f: { far: number; share: number; mesh: T.Mesh }) => f.far + (f.share / (cols * rows)) * reach * 0.45 - (leads(f.mesh.name) ? reach * 0.35 : 0);
  const best = [...found.values()].sort((a, b) => score(a) - score(b))[0];
  if (!best) return undefined;
  const piece: Piece = { mesh: best.mesh, copy: best.copy }, whole = bulk(piece), name = best.mesh.name;
  // Peça pequena: o alvo é o meio dela. Peça comprida ou grande: o ponto em que se tocou.
  if (whole.radius * 2 < tall * 0.45) return { ...piece, name, point: whole.center };
  const x = (((best.i % cols) + 0.5) / cols) * 2 - 1, y = ((Math.floor(best.i / cols) + 0.5) / rows) * 2 - 1;
  if (best.copy === undefined) {
    const deep = (cells[best.i * 4 + 1] + cells[best.i * 4 + 2] / 255 + cells[best.i * 4 + 3] / 65025) / 255;
    return { ...piece, name, point: new T.Vector3(x, y, deep * 2 - 1).unproject(eye) };
  }
  ghost.geometry = best.mesh.geometry;
  ghost.material = best.mesh.material;
  placeOf(piece, ghost.matrixWorld);
  ray.setFromCamera(new T.Vector2(x, y), eye);
  return { ...piece, name, point: ray.intersectObject(ghost, false)[0]?.point ?? whole.center };
}
/** Os nomes que aparecem perto de um ponto da tela (0 a 1, y para baixo), num raio em quadradinhos. */
export function namesNear(look: Look, list: T.Mesh[], x: number, y: number, r: number) {
  const { cells, cols, rows } = look, cx = Math.floor(x * cols), cy = Math.floor((1 - y) * rows), out = new Set<string>();
  for (let v = Math.max(0, cy - r); v <= Math.min(rows - 1, cy + r); v++) for (let u = Math.max(0, cx - r); u <= Math.min(cols - 1, cx + r); u++) { const mesh = list[cells[(v * cols + u) * 4] - 1]; if (mesh) out.add(mesh.name); }
  return out;
}
