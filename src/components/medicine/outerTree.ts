import { Vector3, type Matrix4 } from "three";

/**
 * Uma árvore de vasos (ou de brônquios) lida das malhas do modelo: cada malha traz vários tubos soltos, um por ramo.
 * Aqui eles são ligados uns aos outros a partir da raiz, para saber quanto o sangue andou até cada ponto.
 */
export type Tube = { position: ArrayLike<number>; index: ArrayLike<number> | null; matrix: Matrix4 };
/** Um corte do vaso: o centro, o raio e a distância percorrida desde a raiz, em metros. */
export type Section = { p: Vector3; r: number; along: number; mesh: number; branch: number };
/** Um tubo solto: de qual malha veio, em qual tubo nasce, a que distância da raiz isso acontece e onde ele acaba. */
export type Branch = { mesh: number; parent: number; from: number; to: number };
export type Tree = {
  sections: Section[];
  branches: Branch[];
  /** Distância desde a raiz e o ramo de cada vértice de cada malha. */
  along: Float32Array[];
  branch: Int32Array[];
  /** Pontos sem repetição: onde estão, a distância desde a raiz, o ramo, o ponto anterior no caminho e de quem são. */
  points: { at: Vector3[]; far: Float64Array; branch: Int32Array; before: Int32Array; maps: Int32Array[] };
  /** Distância da raiz até a ponta mais longe. */
  length: number;
};

const weld = 1e5;
/** Tamanho de cada fatia do vaso. */
const slice = 0.002;
/** Tubos do mesmo desenho que correm colados até esta distância são o mesmo vaso naquele trecho. */
const glued = 0.0012;

export function treeOf(tubes: Tube[], root: Vector3): Tree {
  // Junta os vértices repetidos nas emendas da malha.
  const x: number[] = [], y: number[] = [], z: number[] = [], owner: number[] = [], maps: Int32Array[] = [], v = new Vector3();
  tubes.forEach((tube, m) => {
    const total = tube.position.length / 3, map = new Int32Array(total), start = x.length;
    // Tabela de números: acha o vértice repetido sem montar um texto para cada ponto.
    let room = 16;
    while (room < total * 2) room *= 2;
    const slots = new Int32Array(room).fill(-1), cell = new Int32Array(total * 3);
    for (let i = 0; i < total; i++) {
      v.fromArray(tube.position, i * 3).applyMatrix4(tube.matrix);
      const a = Math.round(v.x * weld), b = Math.round(v.y * weld), c = Math.round(v.z * weld);
      let spot = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & (room - 1), at = slots[spot];
      while (at >= 0 && (cell[(at - start) * 3] !== a || cell[(at - start) * 3 + 1] !== b || cell[(at - start) * 3 + 2] !== c)) { spot = (spot + 1) & (room - 1); at = slots[spot]; }
      if (at < 0) {
        at = x.length; slots[spot] = at;
        cell[(at - start) * 3] = a; cell[(at - start) * 3 + 1] = b; cell[(at - start) * 3 + 2] = c;
        x.push(v.x); y.push(v.y); z.push(v.z); owner.push(m);
      }
      map[i] = at;
    }
    maps.push(map);
  });
  const count = x.length, near: number[][] = Array.from({ length: count }, () => []);
  const gap = (a: number, b: number) => { const u = x[a] - x[b], v = y[a] - y[b], w = z[a] - z[b]; return Math.sqrt(u * u + v * v + w * w); };
  tubes.forEach((tube, m) => {
    const { index } = tube, map = maps[m], total = index ? index.length : map.length;
    for (let i = 0; i < total; i += 3) {
      const a = map[index ? index[i] : i], b = map[index ? index[i + 1] : i + 1], c = map[index ? index[i + 2] : i + 2];
      near[a].push(b, c); near[b].push(a, c); near[c].push(a, b);
    }
  });

  // Separa os ramos: pedaços da malha que não se tocam.
  const branch = new Int32Array(count).fill(-1), branches: number[][] = [];
  for (let i = 0; i < count; i++) {
    if (branch[i] >= 0) continue;
    const id = branches.length, list = [i];
    branch[i] = id;
    for (let k = 0; k < list.length; k++) for (const n of near[list[k]]) if (branch[n] < 0) { branch[n] = id; list.push(n); }
    branches.push(list);
  }

  // Liga cada ramo ao que já está ligado à raiz, sempre pelo par de pontos mais próximo.
  const some = branches.map((list) => list.filter((_, i) => i % Math.max(1, Math.floor(list.length / 220)) === 0));
  // Caixa de cada ramo: quem está longe demais nem precisa ser medido.
  const boxes = branches.map((list) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const i of list) for (let k = 0; k < 3; k++) { const q = k === 0 ? x[i] : k === 1 ? y[i] : z[i]; if (q < lo[k]) lo[k] = q; if (q > hi[k]) hi[k] = q; }
    return { lo, hi };
  });
  const apart = (a: number, b: number) => Math.hypot(...[0, 1, 2].map((k) => Math.max(0, boxes[a].lo[k] - boxes[b].hi[k], boxes[b].lo[k] - boxes[a].hi[k])));
  const outside = (i: number, b: number, reach: number) => {
    const { lo, hi } = boxes[b];
    return x[i] < lo[0] - reach || x[i] > hi[0] + reach || y[i] < lo[1] - reach || y[i] > hi[1] + reach || z[i] < lo[2] - reach || z[i] > hi[2] + reach;
  };
  let first = 0, best = Infinity;
  for (let i = 0; i < count; i++) { const d = Math.hypot(x[i] - root.x, y[i] - root.y, z[i] - root.z); if (d < best) { best = d; first = i; } }
  const link = branches.map(() => ({ d: Infinity, from: -1, to: -1 })), done = new Set<number>();
  for (let next = count ? branch[first] : -1; next >= 0;) {
    done.add(next);
    if (link[next].from >= 0) {
      const { from, to } = link[next];
      near[from].push(to); near[to].push(from);
      // Ramos desenhados por cima do tronco: valem todos os pontos em que os dois se tocam, não só um.
      const over = some[branch[from]].filter((p) => !outside(p, next, glued)), own = some[next].filter((q) => !outside(q, branch[from], glued));
      for (const p of over) for (const q of own) if (gap(p, q) < glued) { near[p].push(q); near[q].push(p); }
    }
    for (let b = 0; b < branches.length; b++) {
      if (done.has(b) || apart(next, b) >= link[b].d) continue;
      for (const p of some[next]) {
        if (outside(p, b, link[b].d)) continue;
        for (const q of some[b]) { const d = gap(p, q); if (d < link[b].d) link[b] = { d, from: p, to: q }; }
      }
    }
    next = -1;
    for (let b = 0; b < branches.length; b++) if (!done.has(b) && (next < 0 || link[b].d < link[next].d)) next = b;
  }

  // Caminho mais curto desde a raiz.
  const far = new Float64Array(count).fill(Infinity), before = new Int32Array(count).fill(-1), heap: [number, number][] = [];
  const push = (d: number, i: number) => {
    let k = heap.push([d, i]) - 1;
    while (k > 0) { const up = (k - 1) >> 1; if (heap[up][0] <= heap[k][0]) break; [heap[up], heap[k]] = [heap[k], heap[up]]; k = up; }
  };
  const pop = () => {
    const top = heap[0], end = heap.pop()!;
    if (heap.length) {
      heap[0] = end;
      for (let k = 0; ;) {
        let low = k;
        for (const c of [2 * k + 1, 2 * k + 2]) if (c < heap.length && heap[c][0] < heap[low][0]) low = c;
        if (low === k) break;
        [heap[low], heap[k]] = [heap[k], heap[low]];
        k = low;
      }
    }
    return top;
  };
  if (count) { far[first] = 0; push(0, first); }
  while (heap.length) {
    const [d, i] = pop();
    if (d > far[i]) continue;
    for (const n of near[i]) { const to = d + gap(i, n); if (to < far[n]) { far[n] = to; before[n] = i; push(to, n); } }
  }

  // Fatias de cada ramo: o centro e o raio do vaso ao longo do caminho.
  const sections: Section[] = [];
  branches.forEach((list, b) => {
    const cuts = new Map<number, number[]>();
    for (const i of list) { const k = Math.floor(far[i] / slice), cut = cuts.get(k); if (cut) cut.push(i); else cuts.set(k, [i]); }
    for (const [k, whole] of [...cuts].sort((p, q) => p[0] - q[0])) {
      // Um tubo ligado pelo meio cresce para os dois lados: a mesma distância aparece em dois lugares.
      const left = new Set(whole);
      while (left.size) {
        const cut = [left.values().next().value as number];
        left.delete(cut[0]);
        for (let c = 0; c < cut.length; c++) for (const n of near[cut[c]]) if (left.delete(n)) cut.push(n);
        if (cut.length < 4) continue;
        const p = new Vector3();
        for (const i of cut) p.add(v.set(x[i], y[i], z[i]));
        p.divideScalar(cut.length);
        const r = cut.reduce((sum, i) => sum + Math.hypot(x[i] - p.x, y[i] - p.y, z[i] - p.z), 0) / cut.length;
        sections.push({ p, r, along: (k + 0.5) * slice, mesh: owner[list[0]], branch: b });
      }
    }
  });
  const tips = branches.map((list) => list.reduce((most, i) => (far[i] < Infinity ? Math.max(most, far[i]) : most), 0));
  return {
    sections,
    branches: branches.map((list, b) => ({ mesh: owner[list[0]], parent: link[b].from < 0 ? -1 : branch[link[b].from], from: link[b].from < 0 ? 0 : far[link[b].from], to: tips[b] })),
    along: maps.map((map) => Float32Array.from(map, (i) => far[i])),
    branch: maps.map((map) => Int32Array.from(map, (i) => branch[i])),
    points: { at: x.map((_, i) => new Vector3(x[i], y[i], z[i])), far, branch, before, maps },
    length: Math.max(0, ...tips),
  };
}

/** Os tubos da raiz até `end`: o caminho principal por onde o sangue chega à ponta dele. */
export function chainTo(tree: Tree, end: number) {
  const chain = new Set<number>();
  for (let b = end; b >= 0 && !chain.has(b); b = tree.branches[b].parent) chain.add(b);
  return chain;
}

/**
 * Em que distância o caminho até cada ponto deixa o caminho principal: quem sai depois do entupimento perde o sangue.
 * Devolve o valor por vértice de cada malha e por fatia.
 */
export function leavesOf(tree: Tree, chain: Set<number>) {
  const { at, far, branch, before, maps } = tree.points;
  // Cada tubo do caminho só conta até o ponto em que nasce o próximo: dali em diante ele já é um ramo.
  const limit = new Map<number, number>();
  for (const b of chain) { if (!limit.has(b)) limit.set(b, Infinity); const { parent, from } = tree.branches[b]; if (chain.has(parent)) limit.set(parent, from + slice); }
  const trunk = tree.sections.filter((s) => s.along <= (limit.get(s.branch) ?? -1));
  // Um ramo desenhado por cima do tronco ainda é tronco enquanto os dois correm colados.
  const on = (i: number) => far[i] <= (limit.get(branch[i]) ?? -1) || trunk.some((s) => Math.abs(s.along - far[i]) < 0.006 && s.p.distanceTo(at[i]) < s.r + glued);
  const leave = new Float64Array(at.length).fill(Infinity);
  for (const i of [...far.keys()].filter((k) => far[k] < Infinity).sort((a, b) => far[a] - far[b])) leave[i] = before[i] < 0 || on(i) ? far[i] : leave[before[i]];
  const sums = tree.sections.map(() => [0, 0]), byBranch = new Map<number, number[]>();
  tree.sections.forEach((s, k) => { const list = byBranch.get(s.branch); if (list) list.push(k); else byBranch.set(s.branch, [k]); });
  for (let i = 0; i < at.length; i++) for (const k of byBranch.get(branch[i]) ?? []) {
    const s = tree.sections[k];
    if (Math.abs(s.along - far[i]) <= slice / 2 && s.p.distanceTo(at[i]) < s.r * 2) { sums[k][0] += leave[i]; sums[k][1]++; }
  }
  return {
    vertex: maps.map((map) => Float32Array.from(map, (i) => leave[i])),
    section: Float32Array.from(sums, ([sum, n], k) => (n ? sum / n : tree.sections[k].along)),
  };
}

/** O corte mais perto de um ponto e a distância até a parede dele (negativa dentro do vaso). */
export function nearestSection(sections: Section[], p: Vector3) {
  let at = -1, best = Infinity;
  for (let i = 0; i < sections.length; i++) {
    const s = sections[i], d = Math.hypot(s.p.x - p.x, s.p.y - p.y, s.p.z - p.z) - s.r;
    if (d < best) { best = d; at = i; }
  }
  return { section: sections[at], at, gap: best };
}
