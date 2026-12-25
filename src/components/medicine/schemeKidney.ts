import * as T from "three";
import { tuftLoops } from "./lumenShapes";
import { Bench, TAU, along, ball, carve, curve, during, light, mix, pipe, ramp, random, smax, smooth, vec, type P3 } from "./schemeKit";

/**
 * Néfron: glomérulo na cápsula, túbulo proximal, alça, túbulo distal e ducto coletor, num pedaço de rim.
 * O que sai em cada trecho segue TeachMePhysiology (Glomerulus, Proximal Convoluted Tubule, Loop of Henle, Distal Tubule and Collecting Duct).
 */
const way: P3[] = [
  [-0.76, 0.96, 0], [-0.6, 0.94, 0.01], [-0.46, 1.12, 0.05], [-0.46, 1.48, 0.02], [-0.2, 1.72, -0.03], [0.16, 1.7, 0], [0.37, 1.48, 0.05], [0.24, 1.27, 0.08], [-0.02, 1.2, 0.05], [-0.2, 0.99, 0.02], [-0.06, 0.78, 0], [0.18, 0.73, 0], [0.36, 0.54, 0.02], [0.24, 0.32, 0.02], [0.0, 0.24, 0.03], [-0.19, 0.06, 0.02],
  [-0.25, -0.2, 0], [-0.24, -0.6, 0], [-0.22, -1.2, 0], [-0.17, -1.6, 0], [-0.02, -1.8, 0], [0.15, -1.66, 0], [0.22, -1.25, 0], [0.28, -0.75, 0], [0.4, -0.2, 0], [0.66, 0.15, 0], [0.82, 0.5, 0], [0.8, 0.86, 0], [0.7, 1.2, 0.03], [0.82, 1.55, 0], [1.12, 1.62, 0], [1.24, 1.34, 0.03], [1.08, 1.08, 0.05], [1.12, 0.8, 0.02], [1.38, 0.72, 0], [1.56, 0.62, 0],
];
const N = 330;
export function kidneyScheme() {
  const b = new Bench(), rnd = random(11), v = new T.Vector3(), w = new T.Vector3(), q = new T.Quaternion();
  const path = curve(way, N), near = (p: P3) => { const a = vec(p); let best = 0; path.forEach((x, i) => { if (x.distanceTo(a) < path[best].distanceTo(a)) best = i; }); return best / N; };
  // Onde cada trecho começa, ao longo do caminho.
  const thin = near(way[15]), bend = near(way[19]), thick = near([0.25, -1, 0]), distal = near(way[27]);
  const radius = (u: number) => mix(mix(mix(mix(0.115, 0.05, ramp(thin - 0.012, thin + 0.012, u)), 0.078, ramp(thick - 0.012, thick + 0.012, u)), 0.09, ramp(distal - 0.02, distal + 0.02, u)), 0.09, 0);
  const wall = (u: number) => mix(mix(mix(0.055, 0.016, ramp(thin - 0.012, thin + 0.012, u)), 0.042, ramp(thick - 0.012, thick + 0.012, u)), 0.032, ramp(distal - 0.02, distal + 0.02, u));
  const parts = [["#d9995f", "#f1c899", "#eab07c"], ["#e8c9a4", "#f8e6cc", "#dcb890"], ["#c17f62", "#e6b195", "#cf9073"], ["#cf9a92", "#efc9bf", "#dba79e"]].map((c) => c.map((x) => new T.Color(x)));
  const part = (u: number) => (u < thin ? 0 : u < thick ? 1 : u < distal ? 2 : 3);
  const names = ["Túbulo proximal", "Alça · ramo fino", "Alça · ramo grosso", "Túbulo distal"];

  // O pedaço de rim atrás: córtex claro em cima e medula escura, com riscos, embaixo.
  const cortex = new T.Color("#8d4a45"), medulla = new T.Color("#5a2438"), pale = new T.Color("#b56a5c");
  const edge = (x: number) => -0.12 + 0.12 * Math.sin(x * 1.7 + 0.6);
  b.add((p) => (p.y > edge(p.x) ? "Córtex do rim" : "Medula do rim"), carve({
    body: (x, y, z) => { const dx = Math.abs(x) - 2.15, dy = Math.abs(y) - 1.98, dz = Math.abs(z + 0.95) - 0.12; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(0, Math.max(dx, dy, dz)) - 0.16 - 0.02 * Math.sin(x * 5 + y * 3) * Math.sin(y * 4.4 - x); },
    min: [-2.45, -2.3, -1.35], max: [2.45, 2.3, -0.55], cell: 0.1, shade: 0.3,
    paint: (p, _z, c) => { const k = ramp(edge(p.x) - 0.12, edge(p.x) + 0.12, p.y); c.copy(medulla).lerp(cortex, k); const streak = Math.sin(p.x * 23 + 1.4 * Math.sin(p.y * 1.3)) * (1 - k), dots = Math.sin(p.x * 13 + p.y * 4) * Math.sin(p.y * 15 - p.x * 3) * k; c.lerp(pale, Math.max(0, 0.2 * streak + 0.22 * dots)); },
  }), "#ffffff", { bump: 0.25, grain: 0.14 });

  // Cápsula em corte, contínua com o começo do túbulo.
  const C: P3 = [-1.28, 1.14, 0], pole = new T.Vector3(-0.42, 0.9, 0).normalize(), shellIn = new T.Color("#f3d3b4"), shellOut = new T.Color("#dda878"), shellCut = new T.Color("#fbe6cc");
  const into: P3[] = [[-1.05, 1.04, 0], way[0], way[1]];
  b.add("Cápsula glomerular", carve({
    body: (x, y, z) => { const d = ball(x, y, z, C, 0.6), hole = Math.min(pipe(x, y, z, into, 0.115), pipe(x, y, z, [[C[0], C[1], 0], [C[0] + pole.x, C[1] + pole.y, 0]], 0.17)); return smax(Math.max(d, -(d + 0.055)), -hole, 0.04); },
    min: [-1.98, 0.45, -0.7], max: [-0.62, 1.85, 0.2], cell: 0.042, cut: 0.1, shade: 0.5,
    paint: (p, zone, c) => { const r = Math.hypot(p.x - C[0], p.y - C[1], p.z); c.copy(zone === "corte" ? shellCut : r < 0.575 ? shellIn : shellOut); },
  }), "#ffffff");
  const tubule = b.tube("", path, { radius, wall, open: () => 0.98 }, { fora: "#ffffff" }, {
    sides: 14, tint: (u, zone, c) => { const f = u * N, k = part(u), set = parts[k], z = zone === "fora" ? 0 : zone === "corte" ? 1 : 2; c.copy(set[z]); const next = parts[Math.min(3, k + 1)][z], stop = [thin, thick, distal, 9][k]; c.lerp(next, smooth((u - stop + 0.012) / 0.012)); if (zone !== "corte") c.multiplyScalar(0.94 + 0.06 * Math.sin(f * 1.6)); },
  });
  const index = (p: T.Vector3) => { let best = 0, d = 9; path.forEach((x, i) => { const e = x.distanceToSquared(p); if (e < d) { d = e; best = i; } }); return best / N; };
  tubule.mesh.userData.name = (p: T.Vector3) => names[part(index(p))];
  // Núcleos das células na borda do corte e a borda em escova do túbulo proximal.
  const nuclei: { p: T.Vector3; s: number }[] = [], hairs: { p: T.Vector3; s: T.Vector3; q: T.Quaternion }[] = [], up = new T.Vector3(0, 1, 0), tilt = new T.Vector3(1, 0, 0.35).normalize();
  for (let i = 3; i < N; i += part(i / N) === 1 ? 5 : 3) for (const s of [-1, 1] as const) nuclei.push({ p: tubule.wallAt(i, s, 0.55, new T.Vector3()), s: part(i / N) === 1 ? 0.0095 : 0.0145 });
  b.crowd("Células da parede", new T.SphereGeometry(1, 5, 4), "#7a4a72", nuclei);
  for (let i = 2; i < thin * N; i += 1.5) for (let a = 0; a < 7; a++) { const p = tubule.wallAt(Math.floor(i), null, 0, new T.Vector3(), 1.12 + ((a + (Math.floor(i / 1.5) % 2) * 0.5) / 7) * (TAU - 2.24), w); hairs.push({ p: p.addScaledVector(w, -0.012), s: new T.Vector3(0.008, 0.032, 0.008), q: new T.Quaternion().setFromUnitVectors(up, w.clone().negate()) }); }
  b.crowd("Borda em escova", new T.ConeGeometry(1, 1, 4, 1, true), "#f6d6ac", hairs);
  const duct = b.tube("Ducto coletor", curve([[1.72, 1.9, 0], [1.7, 1.2, 0], [1.7, 0.5, 0], [1.7, -0.6, 0], [1.72, -1.5, 0], [1.7, -2.1, 0]], 90), { radius: (u) => 0.12 + 0.045 * u, wall: 0.045, open: () => 1.02 }, { fora: "#c48a6e", corte: "#f3cfae", dentro: "#dfa587" }, { sides: 16 });
  const cells: { p: T.Vector3; s: number }[] = [];
  for (let i = 1; i < 90; i += 3) for (const s of [-1, 1] as const) cells.push({ p: duct.wallAt(i, s, 0.55, new T.Vector3()), s: 0.018 });
  b.crowd("Células da parede", new T.SphereGeometry(1, 5, 4), "#7a4a72", cells);

  // Glomérulo: alças de capilar, com a arteríola que chega (larga) e a que sai (estreita).
  const spin = new T.Quaternion().setFromUnitVectors(up, pole), knot = new T.Group();
  b.root.add(knot);
  const tuft = tuftLoops(11, 0.125).map((loop) => { const c = new T.CatmullRomCurve3(loop.map((p) => p.clone().multiplyScalar(0.43).applyQuaternion(spin).add(vec(C))), true).getSpacedPoints(34); return b.tube("Glomérulo", c, { radius: () => 0.05 }, { fora: "#d2473f" }, { sides: 9, tint: (_u, _z, col, a) => col.multiplyScalar(0.86 + 0.14 * Math.cos(a * TAU)), bump: 0.18, parent: knot }); });
  const gate = vec(C).addScaledVector(pole, 0.4);
  const inlet = curve([[-2.15, 1.62, 0.02], [-1.95, 1.86, 0.02], [-1.68, 1.84, 0.02], [gate.x - 0.04, gate.y + 0.02, 0.02]], 40), outlet = curve([[gate.x + 0.05, gate.y, -0.03], [-1.36, 1.86, -0.04], [-1.1, 2.0, -0.1], [-0.6, 1.98, -0.2], [0, 2.02, -0.25], [0.5, 1.92, -0.26], [0.62, 1.5, -0.28], [0.56, 1.05, -0.28], [0.6, 0.55, -0.32], [0.1, 0.02, -0.34], [-0.42, -0.1, -0.2], [-0.56, -0.6, -0.08], [-0.58, -1.25, -0.02], [-0.66, -1.62, 0], [-0.84, -1.62, 0], [-0.92, -1.2, 0], [-0.94, -0.5, -0.05], [-1.15, 0.0, -0.1], [-1.6, 0.18, -0.1], [-2.15, 0.2, -0.1]], 200);
  b.tube("Arteríola que chega", inlet, { radius: (u) => mix(0.09, 0.075, u), wall: 0.03, open: () => 0.95 }, { fora: "#c93f3c", corte: "#f0a596", dentro: "#a92d33" }, { sides: 14 });
  const veinous = new T.Color("#5563a8");
  b.tube("Capilares em volta do túbulo", outlet, { radius: (u) => mix(0.045, 0.052, ramp(0.1, 0.2, u)), wall: 0.018, open: () => 0.95 }, { fora: "#c93f3c", corte: "#eda79a", dentro: "#a92d33" }, { sides: 12, tint: (u, zone, c) => c.lerp(veinous, ramp(0.35, 0.95, u) * (zone === "corte" ? 0.5 : 0.85)) });

  // O que corre: hemácias, água, sal, glicose e hormônio.
  const disc = new T.LatheGeometry([[0, 0.14], [0.35, 0.17], [0.7, 0.3], [0.93, 0.24], [1, 0], [0.93, -0.24], [0.7, -0.3], [0.35, -0.17], [0, -0.14]].map(([x, y]) => new T.Vector2(x, y)).reverse(), 11);
  const red = b.many("Hemácia", disc, "#e8483d", 46), water = b.many("Água", new T.SphereGeometry(1, 8, 5), "#5fc4ff", 150, { rough: 0.25, glow: 0.35 }), salt = b.many("Sal", new T.BoxGeometry(1.5, 1.5, 1.5), "#fff6e2", 240, { glow: 0.3 }), sugar = b.many("Glicose", new T.OctahedronGeometry(1.35), "#ffc648", 60, { glow: 0.35 }), adh = b.many("Hormônio antidiurético (ADH)", new T.IcosahedronGeometry(1, 0), "#c79bff", 26, { glow: 0.35 });
  const spots = Array.from({ length: 130 }, () => { const y = mix(-2, -0.35, Math.sqrt(rnd()) < 0.5 ? rnd() * 0.5 : rnd()); return new T.Vector3((rnd() - 0.5) * 3.5, y, -0.62 + rnd() * 0.12); });
  /** Quem sai do túbulo: onde (u), para que lado e em que fração da corrida. */
  const seeds = Array.from({ length: 330 }, (_, i) => ({ at: (i * 0.618034) % 1, a: rnd() * TAU, r: Math.sqrt(rnd()) * 0.62, out: rnd(), pick: rnd(), way: 1.2 + rnd() * (TAU - 2.4) }));
  const end = near([1.56, 0.62, 0]);
  function ride(k: number, type: "water" | "salt" | "sugar", t: number, level: number, flow: typeof water, size: number) {
    const s = seeds[k], run = (s.at + t * 2) % 1;
    // Do novelo para o espaço da cápsula e daí para o túbulo.
    const start = 0.12, total = run * 1.28;
    let grow = size * (0.55 + 0.45 * level);
    if (total < start) {
      const u = total / start, ang = s.a, r0 = mix(0.3, 0.52, smooth(u * 1.6));
      v.set(Math.cos(ang) * r0, Math.sin(ang) * r0, 0.05 + 0.1 * s.r);
      v.x += C[0]; v.y += C[1];
      w.set(-0.86, 0.98, 0);
      v.lerp(w, smooth((u - 0.45) / 0.55));
      return flow.put(v, grow * smooth(u * 5));
    }
    const u = Math.min(1, (total - start) / (1 - start));
    // Água: 65% no proximal, parte no ramo que desce, e o hormônio decide no coletor. Sal: proximal e ramo que sobe. Glicose: toda no proximal.
    const leave = type === "sugar" ? mix(0.02, thin * 0.75, s.out) : type === "water" ? (s.pick < 0.62 ? mix(0.02, thin, s.out) : s.pick < 0.8 ? mix(thin + 0.03, bend - 0.02, s.out) : 2) : s.pick < 0.62 ? mix(0.02, thin, s.out) : s.pick < 0.86 ? mix(bend + 0.03, distal + 0.03, s.out) : 2;
    const f = Math.min(u, leave) * end, i = Math.min(N - 1, Math.floor(f * N)), rr = radius(f) * s.r;
    tubule.wallAt(i, null, 0, v, s.way, w);
    along(path, f, v);
    if (u > leave) {
      const go = (u - leave) / 0.05;
      if (go > 1) return;
      const reach = radius(f) + wall(f);
      v.addScaledVector(w, mix(rr, reach + 0.2, smooth(go)));
      grow *= 1 - go * go;
    } else {
      v.addScaledVector(w, rr);
      if (u >= 1) {
        const down = (total - 1) / 0.28;
        if (type === "sugar") return;
        const drop = mix(0.62, -2.1, smooth(down) * 0.4 + down * 0.6), out = type === "water" && s.pick < 0.93 ? (s.out - 0.05) * 0.8 : 2;
        v.set(1.7 + (s.r - 0.3) * 0.16, drop, 0.02 + 0.05 * Math.sin(s.a));
        if (down > out) { const go = (down - out) / 0.16; if (go > 1) return; v.x -= smooth(go) * 0.5; grow *= 1 - go * go; }
        grow *= smooth((1 - down) / 0.05);
      }
    }
    flow.put(v, grow);
  }

  // Setas: uma ideia por etapa.
  const push = [[-0.35, -0.62], [0.55, 0.3], [-0.72, 0.18], [0.1, -0.7]].map(([x, y]) => { const l = Math.hypot(x, y), a = [x / l, y / l]; return b.arrow("Filtrado", [[C[0] + a[0] * 0.3, C[1] + a[1] * 0.3, 0.36], [C[0] + a[0] * 0.44, C[1] + a[1] * 0.44, 0.34], [C[0] + a[0] * 0.56, C[1] + a[1] * 0.56, 0.22]], "#ffd98c", 0.022); });
  push.push(b.arrow("Filtrado", [[-1.12, 0.86, 0.2], [-0.92, 0.86, 0.2], [-0.72, 0.86, 0.2]], "#ffd98c", 0.026));
  const back = [
    b.arrow("Água volta ao sangue", [[-0.02, 1.72, 0.1], [0.02, 1.88, 0.06], [0.08, 2.02, -0.08]], "#6cc9ff", 0.026), b.arrow("Água volta ao sangue", [[0.32, 1.46, 0.12], [0.48, 1.42, 0.08], [0.62, 1.4, -0.12]], "#6cc9ff", 0.026),
    b.arrow("Glicose volta ao sangue", [[-0.4, 1.6, 0.12], [-0.46, 1.8, 0.06], [-0.44, 1.96, -0.08]], "#ffc648", 0.024), b.arrow("Sal volta ao sangue", [[0.34, 0.6, 0.12], [0.46, 0.7, 0.08], [0.6, 0.8, -0.14]], "#fff3dc", 0.024),
  ];
  const outWater = [-0.45, -0.85, -1.25].map((y) => b.arrow("Água sai", [[-0.23, y, 0.05], [-0.36, y - 0.01, 0.06], [-0.52, y, 0.02]], "#6cc9ff", 0.026)), outSalt = [[0.3, -0.72], [0.36, -0.42], [0.24, -1.08]].map(([x, y]) => b.arrow("Sal sai", [[x, y, 0.06], [x + 0.18, y, 0.07], [x + 0.38, y - 0.01, 0.04]], "#fff3dc", 0.028));
  const keep = [-0.35, -0.85, -1.35].map((y) => b.arrow("Água volta ao sangue", [[1.66, y, 0.06], [1.42, y, 0.08], [1.12, y - 0.01, 0.04]], "#6cc9ff", 0.034)), urine = b.arrow("Urina", [[1.71, -1.55, 0.16], [1.71, -1.8, 0.17], [1.71, -2.12, 0.16]], "#ffd24d", 0.05);

  b.frames = [{ at: [-1.12, 1.24, 0], half: [0.86, 0.86] }, { at: [-0.02, 1.12, 0], half: [0.84, 1.0] }, { at: [0.1, -0.72, 0], half: [1.02, 1.28] }, { at: [1.2, -0.35, 0], half: [0.95, 1.75] }];
  b.mark("Glomérulo", [C[0] - 0.02, C[1] + 0.12, 0.36], [0]);
  b.mark("Cápsula glomerular", [C[0] - 0.42, C[1] - 0.4, 0.1], [0]);
  b.mark("Arteríola que chega", inlet[12].clone().setZ(0.1), [0]);
  b.mark("Arteríola que sai", outlet[14].clone().setZ(0.03), [0]);
  b.mark("Túbulo proximal", [-0.46, 1.3, 0.12], [0]);
  b.mark("Túbulo proximal", [0.1, 1.24, 0.14], [1]);
  b.mark("Borda em escova", [-0.2, 0.96, 0.0], [1]);
  b.mark("Água", [0.06, 1.98, 0], [1]);
  b.mark("Glicose", [-0.45, 1.9, 0.02], [1]);
  b.mark("Sal", [0.56, 0.8, -0.05], [1]);
  b.mark("Capilar", [0.63, 1.24, -0.2], [1], "right");
  b.mark("Ramo que desce", [-0.22, -1.12, 0.06], [2]);
  b.mark("Ramo que sobe", [0.4, -0.2, 0.08], [2], "right");
  b.mark("Água sai", [-0.44, -0.85, 0.05], [2]);
  b.mark("Sal sai", [0.56, -0.72, 0.05], [2]);
  b.mark("Túbulo distal", [0.72, 1.22, 0.1], [2]);
  b.mark("Medula do rim", [-1.35, -0.75, -0.6], [2], "left");
  b.mark("Ducto coletor", [1.7, 0.2, 0.1], [3]);
  b.mark("Água volta ao sangue", [1.28, -0.85, 0.05], [3], "left");
  b.mark("Hormônio (ADH)", [1.98, -0.5, 0.08], [3], "right");
  b.mark("Urina", [1.72, -1.9, 0.18], [3], "right");
  b.mark("Túbulo distal", [1.1, 1.0, 0.1], [3], "left");

  b.update = (t, step, level) => {
    const u = t * 4 - step, on = (s: number, a = 0.12, z = 0.98) => (step === s ? during(a, z, u, 0.14) : 0), beat = (k: number) => 0.8 + 0.2 * Math.sin(t * TAU * 8 - k * 0.9);
    for (const a of tuft) light(a.mesh, 0.5 * on(0, 0, 1));
    push.forEach((a, k) => a.show(on(0) * beat(k)));
    back.forEach((a, k) => a.show(on(1) * beat(k)));
    outWater.forEach((a, k) => a.show(on(2) * beat(k)));
    outSalt.forEach((a, k) => a.show(on(2) * beat(k + 2)));
    keep.forEach((a, k) => a.show(on(3) * beat(k) * (0.4 + 0.6 * level)));
    urine.show(on(3) * beat(1));
    // O sangue corre o tempo todo; no glomérulo as hemácias não passam para a cápsula.
    red.start();
    for (let k = 0; k < 12; k++) { const x = (k / 12 + t * 6) % 1; along(inlet, x, v); q.setFromAxisAngle(tilt, 0.9 + 0.5 * Math.sin(k * 2.1 + t * 25)); red.put(v, 0.056 * smooth(x * 12) * smooth((1 - x) * 8), q); }
    for (let k = 0; k < 34; k++) { const x = (k / 34 + t * 2) % 1; along(outlet, x, v); q.setFromAxisAngle(tilt, 0.9 + 0.5 * Math.sin(k * 1.7 + t * 25)); red.put(v, 0.036 * smooth(x * 30) * smooth((1 - x) * 20), q); }
    red.end();
    water.start(); salt.start(); sugar.start();
    for (let k = 0; k < 150; k++) ride(k, "water", t, level, water, 0.02);
    for (let k = 150; k < 260; k++) ride(k, "salt", t, level, salt, 0.0135);
    for (let k = 260; k < 310; k++) ride(k, "sugar", t, level, sugar, 0.018);
    // A medula fica salgada: mais sal quanto mais fundo.
    const salty = step === 2 ? smooth(u * 2) : step === 3 ? 1 : 0.35;
    spots.forEach((p, k) => { const deep = ramp(-0.2, -1.9, p.y); if (k / 130 < 0.35 + deep * 0.65) salt.put(p, 0.017 * (0.4 + 0.6 * deep) * salty); });
    water.end(); salt.end(); sugar.end();
    adh.start();
    if (step === 3) for (let k = 0; k < 14; k++) { const x = Math.min(1, u * 2.4 - k * 0.05), y = 0.35 - k * 0.135; v.set(mix(2.3, 1.93, smooth(x)), y + 0.03 * Math.sin(t * 40 + k), 0.08); adh.put(v, 0.03 * smooth(x * 3) * (0.4 + 0.6 * level)); }
    adh.end();
  };
  return b;
}
