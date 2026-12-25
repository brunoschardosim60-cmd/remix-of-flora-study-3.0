import * as T from "three";
import { pointOn, ringWall, type Feature, type FlowState, type PreparedRoute } from "./lumenRoutes";
import { closeSeam, mix, sheet, smooth } from "./lumenShapes";

/**
 * Saco alveolar: um fundo de saco com alvéolos em toda a volta. A parede em anéis esticava os alvéolos num leque
 * perto da entrada e numa estrela no fundo; aqui eles ficam espalhados por igual, separados por septos macios.
 */
const CUPS = 64;
const seeds = Array.from({ length: CUPS }, (_, k) => {
  const y = 1 - (2 * (k + 0.5)) / CUPS,
    a = k * 2.399963 + 0.5 * Math.sin(k * 7.3),
    flat = Math.sqrt(1 - y * y);
  return new T.Vector3(flat * Math.cos(a), flat * Math.sin(a), y);
});
const depths = seeds.map((_, k) => 0.7 + 0.3 * Math.abs(Math.sin(k * 12.9)));

/** 0 no alto do septo e até 1 no fundo do alvéolo, na direção `q`. */
export function sacCup(q: T.Vector3) {
  let near = Infinity,
    own = 0;
  const far = seeds.map((s, k) => {
    const d = Math.acos(Math.min(1, Math.max(-1, s.dot(q))));
    if (d < near) {
      near = d;
      own = k;
    }
    return d;
  });
  // O vizinho mais próximo, com a passagem de um para outro alisada.
  let sum = 0;
  far.forEach((d, k) => k !== own && (sum += Math.exp(-22 * (d - near))));
  const gap = Math.max(0, -Math.log(sum) / 22) / 0.42,
    edge = Math.sqrt(gap * gap + 0.012) - 0.11;
  return depths[own] * (1 - (1 - Math.min(1, edge * 1.5)) ** 2.2);
}

export function sacWall(P: PreparedRoute, index: number, color: string, state: FlowState) {
  const rings = P.rings.map((ring, i) => ({ ring, i })).filter(({ ring }) => ring.region === index);
  const region = P.route.regions[index],
    pits = region.features?.find((f): f is Extract<Feature, { kind: "alveoli" }> => f.kind === "alveoli"),
    depth = pits?.depth ?? 0;
  const first = rings[0],
    last = rings[rings.length - 1],
    long = last.ring.s - first.ring.s,
    R = (long - 0.3) / 2,
    mid = long - R,
    wall = ringWall(P, first.i, state, true);
  const start = wall(0),
    open = Math.asin(Math.min(0.9, (start * 1.55) / R)),
    neckZ = mid - R * Math.cos(open),
    neckR = R * Math.sin(open);
  const NECK = 12,
    ROWS = 118,
    COLS = 192;
  const q = new T.Vector3(),
    cups = new Float32Array((ROWS + 1) * (COLS + 1));
  const axis = (z: number, theta: number, rho: number, out: T.Vector3) => {
    const x = Math.min(rings.length - 1.001, Math.max(0, z / P.step)),
      k = Math.floor(x);
    pointOn(rings[k].ring, theta, rho, out).lerp(pointOn(rings[k + 1].ring, theta, rho), x - k);
    // Além do último anel, o fundo do saco continua na mesma direção.
    return out.addScaledVector(last.ring.t, Math.max(0, z - (rings.length - 1) * P.step));
  };
  const g = sheet(
    ROWS,
    COLS,
    (v, w, out) => {
      const row = Math.round(v * ROWS),
        theta = (w === 1 ? 0 : w) * Math.PI * 2;
      if (row <= NECK) {
        // Entrada arredondada: sai reta do ducto e abre até encostar na esfera.
        const k = row / NECK,
          h1 = k * k * (3 - 2 * k),
          m0 = k * (1 - k) ** 2 * neckZ * 1.2,
          m1 = k * k * (k - 1) * neckZ * 1.2;
        const z = neckZ * h1 + m0 + m1 * Math.sin(open),
          rho = mix(wall(theta), neckR, h1) + m1 * Math.cos(open);
        cups[row * (COLS + 1) + Math.round(w * COLS)] = 0;
        axis(z, theta, rho, out);
        return;
      }
      const alpha = open + ((Math.PI - open) * (row - NECK)) / (ROWS - NECK);
      q.set(Math.sin(alpha) * Math.cos(theta), Math.sin(alpha) * Math.sin(theta), -Math.cos(alpha));
      const cup = sacCup(q) * smooth((alpha - open) / 0.35);
      cups[row * (COLS + 1) + Math.round(w * COLS)] = cup;
      const r = R + depth * cup * 0.85;
      axis(mid + r * q.z, theta, r * Math.sin(alpha), out);
    },
    (v, w, tint) => {
      const cup = cups[Math.round(v * ROWS) * (COLS + 1) + Math.round(w * COLS)];
      // O fundo é rosado pelos capilares; o alto do septo, mais claro.
      tint.set("#e6ab9e").lerp(new T.Color(color), smooth(cup * 2)).lerp(new T.Color("#c25f5c"), 0.42 * cup);
      tint.multiplyScalar(0.93);
      // A entrada tem a cor do ducto: sem borda entre os dois.
      const before = P.route.regions[index - 1];
      if (before) tint.lerp(new T.Color(before.color), 1 - smooth((v * ROWS) / (NECK * 1.6)));
    },
  );
  closeSeam(g, ROWS, COLS, "end");
  if (pits?.breath) {
    const count = g.attributes.position.count,
      center = axis(mid, 0, 0, new T.Vector3()),
      hub = new Float32Array(count * 3),
      way = new Float32Array(count * 3),
      along = new Float32Array(count),
      move = new Float32Array(count * 4);
    for (let n = 0; n < count; n++) {
      const row = Math.floor(n / (COLS + 1));
      hub.set([center.x, center.y, center.z], n * 3);
      way.set([last.ring.t.x, last.ring.t.y, last.ring.t.z], n * 3);
      along[n] = first.ring.s;
      const pull = pits.breath * smooth(row / (NECK * 2.5));
      if (pull) move.set([pull, 1, 0, 0], n * 4);
    }
    g.setAttribute("aMid", new T.BufferAttribute(hub, 3));
    g.setAttribute("aTan", new T.BufferAttribute(way, 3));
    g.setAttribute("aS", new T.BufferAttribute(along, 1));
    g.setAttribute("aMove", new T.BufferAttribute(move, 4));
  }
  return g;
}
