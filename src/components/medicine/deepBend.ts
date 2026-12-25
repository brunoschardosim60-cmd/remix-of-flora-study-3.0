import * as T from "three";
import type { Kit, P3 } from "./deepKit";

/**
 * O corte visto de lado foge para o fundo e acabava dentro da tela. Aqui o que está longe da chegada sobe em X, para a frente,
 * como uma folha que se curva: o tecido passa das beiradas sem precisar de mais peças. Perto da chegada nada muda.
 * `lift` diz quanto sobe em cada ponto (y, z) do corte.
 */
export function bender(lift: (y: number, z: number) => number) {
  const sag = ([x, y, z]: P3): P3 => [x + lift(y, z), y, z], e = 1e-3;
  const bend = (kit: Kit) => {
    const done = new Set<T.BufferGeometry>();
    for (const o of kit.root.children) o.traverse((child) => {
      const mesh = child as T.InstancedMesh, g = mesh.geometry;
      if (!g) return;
      if (mesh.isInstancedMesh) {
        const m = mesh.instanceMatrix.array;
        for (let i = 0; i < mesh.count; i++) m[i * 16 + 12] += lift(m[i * 16 + 13], m[i * 16 + 14]);
        mesh.instanceMatrix.needsUpdate = true;
        mesh.boundingSphere = null;
        return;
      }
      // Peça posta no lugar por `position`: anda inteira.
      if (mesh.position.lengthSq() > 0) { mesh.position.x += lift(mesh.position.y, mesh.position.z); return; }
      if (done.has(g)) return;
      done.add(g);
      const p = g.attributes.position as T.BufferAttribute, n = g.attributes.normal as T.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i), z = p.getZ(i), up = lift(y, z);
        if (!up) continue;
        const x = n.getX(i), b = n.getY(i) - ((lift(y + e, z) - up) / e) * x, c = n.getZ(i) - ((lift(y, z + e) - up) / e) * x, l = Math.hypot(x, b, c) || 1;
        p.setX(i, p.getX(i) + up);
        n.setXYZ(i, x / l, b / l, c / l);
      }
      p.needsUpdate = n.needsUpdate = true;
      g.boundingSphere = null;
      g.boundingBox = null;
    });
    for (const m of kit.marks) if (!m.on && !m.any) m.p = sag(m.p);
  };
  return { sag, bend };
}
/** Curva só para o lado fundo do corte (Z negativo): começa em `from`, e em `to` já subiu `rise`; dali em diante segue reta. */
export const deepSide = (from: number, to: number, rise: number) => bender((_, z) => {
  const q = Math.max(0, (from - z) / (from - to));
  return rise * (q < 1 ? q * q : 2 * q - 1);
});
