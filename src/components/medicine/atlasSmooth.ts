import { BufferAttribute, type BufferGeometry } from "three";

/**
 * Músculos que vieram do modelo com uma luz por triângulo: cada faceta aparecia como um caco e, em movimento,
 * a parede abria nas emendas, porque cada triângulo inchava para um lado. Aqui os pontos iguais viram um só e a luz corre lisa.
 * A forma não muda. Devolve quantos pontos sobravam (0 = a malha já era contínua e ficou como estava).
 */
export function weldFacets(geometry: BufferGeometry, always = false): number {
  const index = geometry.index, position = geometry.attributes.position as BufferAttribute;
  // Numa malha contínua há mais ou menos um ponto para cada dois triângulos.
  if (!index || (!always && position.count < index.count * 0.2)) return 0;
  if (Object.keys(geometry.attributes).some((name) => name !== "position" && name !== "normal")) return 0;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!, p = position.array, count = position.count;
  // Os pontos de uma mesma quina saem do arquivo idênticos; a grade só absorve o arredondamento da conta.
  const cell = Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z) / 60000 || 1;
  // Tabela de busca simples: com 86 mil pontos, bem mais rápida que um Map, e esta conta roda ao abrir a tela.
  let size = 1024;
  while (size < count * 2) size *= 2;
  const slots = new Int32Array(size), at = new Int32Array(count * 3), to = new Uint32Array(count), kept: number[] = [];
  for (let i = 0; i < count; i++) {
    const x = (at[i * 3] = Math.round((p[i * 3] - box.min.x) / cell)), y = (at[i * 3 + 1] = Math.round((p[i * 3 + 1] - box.min.y) / cell)), z = (at[i * 3 + 2] = Math.round((p[i * 3 + 2] - box.min.z) / cell));
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (size - 1);
    for (;;) {
      const k = slots[h] - 1;
      if (k < 0) { slots[h] = kept.push(i); to[i] = kept.length - 1; break; }
      const j = kept[k] * 3;
      if (at[j] === x && at[j + 1] === y && at[j + 2] === z) { to[i] = k; break; }
      h = (h + 1) & (size - 1);
    }
  }
  if (kept.length === count) return 0;
  const points = new Float32Array(kept.length * 3), faces = new Uint32Array(index.count);
  kept.forEach((i, k) => { points[k * 3] = p[i * 3]; points[k * 3 + 1] = p[i * 3 + 1]; points[k * 3 + 2] = p[i * 3 + 2]; });
  let n = 0;
  for (let f = 0; f < index.count; f += 3) {
    const a = to[index.getX(f)], b = to[index.getX(f + 1)], c = to[index.getX(f + 2)];
    if (a === b || b === c || a === c) continue;
    faces[n++] = a; faces[n++] = b; faces[n++] = c;
  }
  geometry.setIndex(new BufferAttribute(faces.slice(0, n), 1));
  geometry.setAttribute("position", new BufferAttribute(points, 3));
  geometry.deleteAttribute("normal");
  geometry.computeVertexNormals();
  return count - kept.length;
}

/**
 * Músculo pequeno visto de perto: a malha do modelo tem triângulos de 2 a 4 mm, e no zoom as pontas viram cacos.
 * Cada triângulo vira quatro, pela regra de Loop, que arredonda as quinas. Nenhum ponto do modelo sai mais de 1,5 mm do lugar.
 */
export function soften(geometry: BufferGeometry, rounds = 1): BufferGeometry {
  const most = 0.0015;
  let p = Float32Array.from((geometry.attributes.position as BufferAttribute).array), f = Uint32Array.from(geometry.index!.array);
  for (let round = 0; round < rounds; round++) {
    const count = p.length / 3, edges = new Map<number, number>(), ends: number[] = [], sides: number[] = [], uses: number[] = [], of = new Uint32Array(f.length);
    for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k++) {
      const a = f[i + k], b = f[i + ((k + 1) % 3)], c = f[i + ((k + 2) % 3)], key = Math.min(a, b) * count + Math.max(a, b);
      let e = edges.get(key);
      if (e === undefined) { e = uses.length; edges.set(key, e); ends.push(a, b); sides.push(c, c); uses.push(1); }
      else { sides[e * 2 + 1] = c; uses[e]++; }
      of[i + k] = e;
    }
    // Vizinhos de cada ponto, e os da beirada, que tem regra própria: assim uma folha aberta não encolhe.
    const sum = new Float32Array(p.length), near = new Uint16Array(count), rim = new Float32Array(p.length), rims = new Uint16Array(count), odd = new Uint8Array(count);
    uses.forEach((n, e) => {
      const a = ends[e * 2], b = ends[e * 2 + 1];
      near[a]++; near[b]++;
      if (n > 2) odd[a] = odd[b] = 1;
      if (n === 1) { rims[a]++; rims[b]++; }
      for (let x = 0; x < 3; x++) {
        sum[a * 3 + x] += p[b * 3 + x]; sum[b * 3 + x] += p[a * 3 + x];
        if (n === 1) { rim[a * 3 + x] += p[b * 3 + x]; rim[b * 3 + x] += p[a * 3 + x]; }
      }
    });
    const next = new Float32Array(p.length + uses.length * 3);
    for (let i = 0; i < count; i++) {
      const n = near[i], beta = n === 3 ? 3 / 16 : 3 / (8 * n), still = odd[i] || !n || (rims[i] > 0 && rims[i] !== 2);
      const move = [0, 1, 2].map((x) => still ? 0 : rims[i] ? rim[i * 3 + x] / 8 - p[i * 3 + x] / 4 : beta * (sum[i * 3 + x] - n * p[i * 3 + x]));
      const cut = Math.min(1, most / rounds / (Math.hypot(move[0], move[1], move[2]) || 1));
      for (let x = 0; x < 3; x++) next[i * 3 + x] = p[i * 3 + x] + move[x] * cut;
    }
    uses.forEach((n, e) => {
      const [a, b, c, d] = [ends[e * 2], ends[e * 2 + 1], sides[e * 2], sides[e * 2 + 1]];
      for (let x = 0; x < 3; x++) next[(count + e) * 3 + x] = n === 2 ? 0.375 * (p[a * 3 + x] + p[b * 3 + x]) + 0.125 * (p[c * 3 + x] + p[d * 3 + x]) : 0.5 * (p[a * 3 + x] + p[b * 3 + x]);
    });
    const faces = new Uint32Array(f.length * 4);
    for (let i = 0; i < f.length; i += 3) {
      const [a, b, c] = [f[i], f[i + 1], f[i + 2]], [u, v, w] = [count + of[i], count + of[i + 1], count + of[i + 2]];
      faces.set([a, u, w, u, b, v, w, v, c, u, v, w], i * 4);
    }
    p = next; f = faces;
  }
  const made = geometry.clone();
  made.deleteAttribute("normal");
  made.setIndex(new BufferAttribute(f, 1));
  made.setAttribute("position", new BufferAttribute(p, 3));
  made.computeVertexNormals();
  made.computeBoundingBox();
  made.computeBoundingSphere();
  return made;
}
