import * as T from "three";
import { Bench, TAU, along, carve, curve, during, egg, light, mix, ramp, random, rod, smax, smin, smooth, type P3 } from "./schemeKit";

/** Sarcômero: a membrana com os túbulos T, o estoque de cálcio e os filamentos que deslizam sem mudar de tamanho. */
const REST = 1.78, THIN = 1.28, THICK = 0.86;
const rows = [0.42, -0.2, -0.82, -1.44], thick = [0.11, -0.51, -1.13];
export function muscleScheme() {
  const b = new Bench(), rnd = random(21), v = new T.Vector3(), q = new T.Quaternion(), X = new T.Vector3(1, 0, 0), Z = new T.Vector3(0, 0, 1);
  b.frames = [{ at: [0, 0.72, 0], half: [1.35, 1.15] }, { at: [0.86, -0.18, 0], half: [0.62, 0.62] }, { at: [0, -0.5, 0], half: [2.0, 1.25] }, { at: [0, 0.16, 0], half: [2.0, 1.8] }];
  // Membrana da fibra, túbulos T que mergulham nela e o retículo que guarda cálcio, tudo em corte.
  const skin = new T.Color("#d98f7c"), rim = new T.Color("#f2c3ae"), tank = new T.Color("#5f9fae"), tankIn = new T.Color("#a9d4d2"), tankCut = new T.Color("#d4eeea");
  const T_AT = [-0.92, 0.92], store = (x: number, y: number, z: number) => {
    let d = 1e9;
    for (const c of T_AT) d = Math.min(d, egg(x, y, z, [c - 0.27, 1.12, -0.06], [0.17, 0.27, 0.3]), egg(x, y, z, [c + 0.27, 1.12, -0.06], [0.17, 0.27, 0.3]));
    for (const y0 of [1.22, 1.0]) d = smin(d, rod(x, y, z, [-0.7, y0, -0.08], [0.7, y0, -0.08], 0.075), 0.08);
    return smin(d, Math.min(rod(x, y, z, [-1.9, 1.1, -0.08], [-1.2, 1.1, -0.08], 0.085), rod(x, y, z, [1.2, 1.1, -0.08], [1.9, 1.1, -0.08], 0.085)), 0.08);
  };
  const wells = (x: number, y: number, z: number) => Math.min(rod(x, y, z, [T_AT[0], 2.2, 0], [T_AT[0], 0.86, 0], 0.065), rod(x, y, z, [T_AT[1], 2.2, 0], [T_AT[1], 0.86, 0], 0.065));
  const shellAt = (x: number, y: number, z: number) => { const flat = Math.abs(y - 1.66 - 0.02 * Math.sin(x * 4)) - 0.05, w = wells(x, y, z); return smax(smin(flat, Math.max(w - 0.045, y - 1.7), 0.09), -w, 0.02); };
  b.add((p) => (shellAt(p.x, p.y, p.z) < store(p.x, p.y, p.z) - 0.02 ? (p.y > 1.55 ? "Membrana da fibra" : "Túbulo T") : "Retículo sarcoplasmático · estoque de cálcio"), carve({
    body: (x, y, z) => Math.min(shellAt(x, y, z), Math.max(store(x, y, z), -(store(x, y, z) + 0.06))), min: [-2.02, 0.76, -0.5], max: [2.02, 1.82, 0.12], cell: 0.04, cut: 0.03, shade: 0.5,
    paint: (p, zone, c) => { const s = store(p.x, p.y, p.z), m = shellAt(p.x, p.y, p.z); if (m < Math.abs(s) - 0.02) c.copy(zone === "corte" ? rim : skin); else c.copy(zone === "corte" ? tankCut : s < -0.045 ? tankIn : tank); },
  }), "#ffffff", { both: true });

  // Filamentos grossos com as cabeças; os finos ficam presos nos discos Z e andam com eles.
  for (const y of thick) for (const z of [0, -0.42]) b.tube("Miosina · filamento grosso", curve([[-THICK, y - (z ? 0.31 : 0), z], [0, y - (z ? 0.31 : 0), z], [THICK, y - (z ? 0.31 : 0), z]], 40), { radius: (u) => 0.066 * (0.55 + 0.45 * smooth(Math.min(u, 1 - u) * 9)) }, { fora: z ? "#39647f" : "#4f8fb5" }, { sides: 12, bump: 0.35 });
  const mid = b.tube("Linha M", curve([[0, 0.38, -0.2], [0.02, -0.2, -0.2], [-0.02, -0.8, -0.2], [0, -1.45, -0.2]], 30), { radius: () => 0.03 }, { fora: "#7f98a8" }, { sides: 8 });
  mid.mesh.receiveShadow = true;
  const halves = [-1, 1].map((s) => { const g = new T.Group(); b.root.add(g); return { s, g, belts: [] as T.Group[] }; });
  const bead = new T.SphereGeometry(0.052, 8, 6), pearl: { p: T.Vector3; s: number; c: T.Color }[][] = [[], []], hooks: { p: T.Vector3; s: T.Vector3 }[][] = [[], []];
  for (const [h, half] of halves.entries()) {
    rows.forEach((y, r) => {
      for (const z of [0, -0.42]) {
        const y0 = y - (z ? 0.31 : 0);
        if (z && r === 3) continue;
        const n = z ? 13 : 24, step = THIN / n;
        for (let i = 0; i < n; i++) for (const e of z ? [0] : [0, 1]) { const a = i * 0.52 + e * Math.PI; pearl[h].push({ p: new T.Vector3(-half.s * (i + 0.5 + e * 0.5) * step, y0 + Math.cos(a) * 0.034, z + Math.sin(a) * 0.034), s: z ? 1.35 : 1, c: new T.Color(z ? "#7d4a4a" : (i + e) % 2 ? "#e2675c" : "#d4574f") }); }
      }
      // Tropomiosina, o fio que tapa a actina, e a troponina, onde o cálcio se prende.
      const belt = new T.Group();
      belt.position.y = y;
      half.g.add(belt);
      half.belts.push(belt);
      for (const e of [0, 1]) b.tube("Tropomiosina", curve(Array.from({ length: 12 }, (_, i): P3 => { const u = i / 11, a = 1.05 + e * Math.PI + u * 2.6; return [-half.s * (0.04 + u * (THIN - 0.08)), Math.cos(a) * 0.088, Math.sin(a) * 0.088]; }), 48), { radius: () => 0.014 }, { fora: "#f3d59c" }, { sides: 5, parent: belt, bump: 0 });
      for (let i = 0; i < 4; i++) hooks[h].push({ p: new T.Vector3(-half.s * (0.3 + i * 0.28), y + 0.095 * (i % 2 ? -1 : 1), 0.055), s: new T.Vector3(0.048, 0.034, 0.034) });
    });
    const a = b.crowd("Actina · filamento fino", bead, "#ffffff", pearl[h]), t = b.crowd("Troponina", new T.SphereGeometry(1, 9, 7), "#8f7bd6", hooks[h]);
    half.g.add(a, t);
    // Disco Z: uma malha em zigue-zague.
    for (const z of [0, -0.42]) b.tube("Disco Z", curve(Array.from({ length: 17 }, (_, i): P3 => [half.s * (0.05 + (i % 2 ? 0.035 : -0.035)), 0.62 - i * 0.145, z]), 90), { radius: () => 0.036 }, { fora: z ? "#a8936f" : "#efd9ab" }, { sides: 8, parent: half.g });
  }
  // Cabeças: uma peça alongada que muda de ângulo.
  const headG = new T.SphereGeometry(1, 9, 7);
  headG.scale(0.03, 0.075, 0.032).translate(0, 0.155, 0);
  const neck = new T.CylinderGeometry(0.011, 0.014, 0.1, 6);
  neck.translate(0, 0.055, 0);
  const heads = b.many("Cabeça da miosina", headG, "#ffc34f", 110, { glow: 0.1 }), necks = b.many("Cabeça da miosina", neck, "#4f8fb5", 110, { glow: 0 });
  const arms = thick.flatMap((y, r) => [-1, 1].flatMap((s) => Array.from({ length: 9 }, (_, i) => [1, -1].map((up) => ({ x: s * (0.17 + i * 0.076), y, s, up, seed: rnd(), r })))).flat());
  const ca = b.many("Cálcio", new T.IcosahedronGeometry(1, 1), "#c4f06a", 150, { glow: 0.45 }), atp = b.many("ATP", new T.OctahedronGeometry(1, 0), "#ff9df0", 30, { glow: 0.45 }), spark = b.many("Impulso do nervo", new T.SphereGeometry(1, 9, 7), "#fff27a", 26, { glow: 0.8 });
  const wires = T_AT.map((x) => curve([[-2.0, 1.76, 0.08], [x - 0.35, 1.76, 0.08], [x - 0.05, 1.72, 0.08], [x, 1.5, 0.08], [x, 0.95, 0.08]], 60));
  // Cada cálcio tem um lugar no estoque e uma troponina de destino.
  const ions = Array.from({ length: 96 }, (_, i) => { const c = T_AT[i % 2] + (i % 4 < 2 ? -0.27 : 0.27), h = c > 0 ? 1 : 0, k = Math.floor(rnd() * 16); return { home: new T.Vector3(c + (rnd() - 0.5) * 0.2, 1.12 + (rnd() - 0.5) * 0.34, -0.02 + rnd() * 0.05), h, seat: hooks[h][k].p, lag: rnd(), bound: i < 64, side: rnd() - 0.5 }; });

  const pull = [b.arrow("Os discos Z se aproximam", [[-2.12, -0.5, 0.25], [-1.95, -0.5, 0.25], [-1.72, -0.5, 0.25]], "#ffe9b0", 0.045), b.arrow("Os discos Z se aproximam", [[2.12, -0.5, 0.25], [1.95, -0.5, 0.25], [1.72, -0.5, 0.25]], "#ffe9b0", 0.045)];
  const spread = [b.arrow("Volta ao comprimento", [[-1.35, -1.68, 0.2], [-1.6, -1.68, 0.2], [-1.86, -1.68, 0.2]], "#9fe8c8", 0.04), b.arrow("Volta ao comprimento", [[1.35, -1.68, 0.2], [1.6, -1.68, 0.2], [1.86, -1.68, 0.2]], "#9fe8c8", 0.04)];
  const zAt = new T.Vector3(-REST, 0.3, 0.05), tip = new T.Vector3(), head = new T.Vector3(), troponin = new T.Vector3();
  b.mark("Membrana da fibra", [-0.2, 1.68, 0.04], [0], "left");
  b.mark("Túbulo T", [0.92, 1.36, 0.02], [0], "right");
  b.mark("Estoque de cálcio", [-1.16, 1.08, 0.04], [0, 3], "left");
  b.mark("Cálcio", [0.66, 0.86, 0.05], [0], "right");
  b.mark("Impulso", [0.55, 1.77, 0.08], [0], "right");
  b.mark("Actina", tip, [1, 2, 3]);
  b.mark("Miosina", [0.36, 0.11, 0.06], [1, 2, 3], "left");
  b.mark("Cabeça encaixada", head, [1], "right");
  b.mark("Cálcio na troponina", troponin, [1], "right");
  b.mark("Disco Z", zAt, [2, 3], "left");
  b.mark("Cabeças puxam", head, [2], "right");
  b.mark("ATP solta a cabeça", head, [3], "right");

  b.update = (t, step, level) => {
    const u = t * 4 - step, on = (s: number) => (step === s ? during(0.08, 0.97, u, 0.14) : 0), short = 0.46 * (0.35 + 0.65 * level) * ramp(0.52, 0.74, t) * (1 - ramp(0.82, 0.97, t)), w = REST - short;
    const bound = ramp(0.2, 0.32, t) * (1 - ramp(0.77, 0.86, t)), grip = ramp(0.31, 0.38, t) * (1 - ramp(0.755, 0.8, t));
    for (const { s, g, belts } of halves) { g.position.x = s * w; belts.forEach((x) => (x.rotation.x = s * 0.75 * bound)); }
    zAt.x = -w;
    heads.start(); necks.start(); atp.start();
    let n = 0;
    for (const a of arms) {
      // Só encaixa quem tem actina à frente. No deslizamento cada cabeça solta, arma e puxa de novo, em tempos diferentes.
      const reach = Math.abs(a.x) > w - THIN + 0.02 ? 1 : 0, cycle = (a.seed + (t - 0.5) * 18) % 1, work = step === 2 ? 1 : 0, hold = grip * reach * (work ? (cycle < 0.62 ? 1 : 0.25) : 1);
      const tilt = work ? (cycle < 0.62 ? smooth(cycle / 0.6) : 1 - smooth((cycle - 0.62) / 0.38)) * 0.85 * reach : step === 1 ? 0 : 0.12;
      const lean = a.s * a.up * tilt + (1 - hold) * a.up * a.s * -0.28;
      q.setFromAxisAngle(Z, (a.up < 0 ? Math.PI : 0) + lean);
      v.set(a.x, a.y + a.up * (0.045 + 0.028 * hold), 0.012);
      heads.put(v, 1, q); necks.put(v, 1, q);
      if (a.x > 0.7 && a.x < 0.8 && a.up > 0 && a.r === 0) head.set(0, 0.19, 0.03).applyQuaternion(q).add(v);
      if (step === 3 && n < 28 && a.seed > 0.35) { const go = smooth(u * 3 - a.seed * 0.6); v.set(a.x + a.s * 0.06, a.y + a.up * mix(0.5, 0.17, go), 0.13); atp.put(v, 0.034 * smooth(u * 6), q.setFromAxisAngle(X, t * 30 + a.seed * 9)); n++; }
    }
    heads.end(); necks.end(); atp.end();
    ca.start();
    for (const i of ions) {
      const out = ramp(0.08 + i.lag * 0.05, 0.17 + i.lag * 0.05, t), sit = i.bound ? ramp(0.18 + i.lag * 0.06, 0.29 + i.lag * 0.03, t) : 0, back = ramp(0.77 + i.lag * 0.05, 0.9 + i.lag * 0.05, t);
      tip.copy(i.seat); tip.x += (i.h ? 1 : -1) * w; tip.z += 0.05;
      v.copy(i.home);
      v.x += i.side * 0.9 * out; v.y -= out * (0.42 + 0.35 * i.lag); v.z += out * 0.12;
      if (!i.bound) v.y -= out * 0.25 * Math.sin(i.side * 9);
      v.lerp(tip, sit).lerp(i.home, back);
      v.x += 0.012 * Math.sin(t * 90 + i.lag * 30) * out * (1 - sit);
      ca.put(v, 0.024);
    }
    ca.end();
    // O impulso corre pela membrana e desce pelos túbulos T.
    spark.start();
    if (step === 0) wires.forEach((path, k) => { for (let j = 0; j < 11; j++) { const x = u * 1.55 - j * 0.028 - k * 0.12; if (x > 0 && x < 1) { along(path, x, v); spark.put(v, 0.05 * (1 - j / 13)); } else if (j < 3 && u > 0.5) { along(path, 0.7 + j * 0.13, v); spark.put(v, 0.034); } } });
    spark.end();
    for (const { belts } of halves) for (const x of belts) for (const m of x.children) light(m as T.Mesh, step === 1 ? 0.5 : 0, "#ffe08a");
    light(heads.mesh, step === 2 ? 0.5 : 0, "#ff9a3c");
    pull.forEach((a) => a.show(on(2)));
    spread.forEach((a) => a.show(on(3)));
    tip.set(w - THIN + 0.24, rows[1] - 0.02, 0.06);
    troponin.copy(hooks[1][5].p); troponin.x += w; troponin.z += 0.05;
  };
  return b;
}
