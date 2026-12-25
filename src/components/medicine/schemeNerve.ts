import * as T from "three";
import { Bench, along, carve, curve, during, egg, light, mix, pipe, ramp, random, rod, smax, smin, smooth, type P3 } from "./schemeKit";

/**
 * Neurônio com axônio mielinizado e, embaixo, um pedaço da membrana do nó bem ampliado.
 * Limiar, canais só nos nós, sódio que entra e potássio que sai: TeachMePhysiology, Action Potential.
 */
const SOMA: P3 = [-1.45, 0.95, 0];
export function nerveScheme() {
  const b = new Bench(), rnd = random(33), v = new T.Vector3(), w = new T.Vector3();
  b.frames = [{ at: [-1.4, 0.95, 0], half: [1.0, 1.0] }, { at: [-0.9, -1.24, 0], half: [1.1, 0.95] }, { at: [-0.25, -0.08, 0], half: [1.75, 2.12] }, { at: [-0.9, -1.24, 0], half: [1.1, 0.95] }];
  // Corpo celular e dendritos em corte, com o núcleo.
  const limbs: P3[][] = [[[-1.7, 1.15, 0], [-2.0, 1.42, 0.02], [-2.25, 1.82, 0]], [[-2.0, 1.42, 0.02], [-2.4, 1.38, -0.05]], [[-1.45, 1.25, -0.02], [-1.38, 1.62, 0], [-1.6, 1.98, -0.04]], [[-1.38, 1.62, 0], [-1.05, 1.95, 0]], [[-1.75, 0.85, 0], [-2.12, 0.72, 0], [-2.42, 0.9, 0]], [[-2.12, 0.72, 0], [-2.38, 0.4, -0.04]], [[-1.55, 0.68, 0], [-1.68, 0.3, 0], [-1.98, 0.0, 0]], [[-1.68, 0.3, 0], [-1.42, -0.02, -0.05]]];
  const thin = [[0.13, 0.085, 0.05], [0.07, 0.04], [0.12, 0.075, 0.045], [0.065, 0.04], [0.12, 0.08, 0.045], [0.065, 0.04], [0.12, 0.08, 0.045], [0.065, 0.04]];
  const cell = (x: number, y: number, z: number) => { let d = egg(x, y, z, SOMA, [0.4, 0.38, 0.36]); limbs.forEach((l, i) => (d = smin(d, pipe(x, y, z, l, thin[i], 0.03), 0.1))); return smin(d, rod(x, y, z, [-1.3, 0.9, 0], [-0.86, 0.72, 0], 0.17, 0.085), 0.12); };
  const outer = new T.Color("#c98a62"), inner = new T.Color("#f2d0a4"), nissl = new T.Color("#c78fb0"), nuc = (x: number, y: number, z: number) => egg(x, y, z, [-1.47, 0.96, 0.05], [0.17, 0.17, 0.17]);
  const soma = b.add((p) => (nuc(p.x, p.y, p.z) < 0.02 ? "Núcleo" : Math.hypot(p.x - SOMA[0], p.y - SOMA[1]) < 0.45 ? "Corpo celular" : p.x > -1.1 && p.y < 1.1 ? "Começo do axônio" : "Dendrito"), carve({
    body: cell, min: [-2.5, -0.12, -0.42], max: [-0.8, 2.1, 0.16], cell: 0.038, cut: 0.06, shade: 0.4,
    paint: (p, zone, c) => { if (zone !== "corte") { c.copy(outer); return; } c.copy(inner).lerp(nissl, 0.3 * Math.max(0, Math.sin(p.x * 31 + 2 * Math.sin(p.y * 17)) * Math.sin(p.y * 29)) * ramp(0.1, -0.12, cell(p.x, p.y, 0))); if (cell(p.x, p.y, p.z) > -0.03) c.copy(outer); },
  }), "#ffffff");
  for (const [at, r, color, name] of [[[-1.47, 0.96, 0.05], [0.18, 0.17, 0.06], "#9a72b8", "Núcleo"], [[-1.5, 0.99, 0.1], [0.055, 0.055, 0.03], "#5a2f74", "Nucléolo"]] as const) { const m = b.add(name, new T.SphereGeometry(1, 24, 16), color); m.position.fromArray(at); m.scale.fromArray(r); }
  // Axônio e a bainha em voltas, aberta pela frente.
  const axis = curve([[-0.88, 0.73, 0], [-0.35, 0.6, 0], [0.3, 0.32, 0], [0.82, -0.16, 0], [1.12, -0.8, 0], [1.28, -1.45, 0], [1.4, -2.2, 0]], 260), SEG = 4, first = 0.14, span = (1 - first) / SEG, gap = 0.028;
  b.tube("Axônio", axis, { radius: () => 0.076 }, { fora: "#e9b06c" }, { sides: 14, tint: (u, _z, c) => c.multiplyScalar(0.94 + 0.06 * Math.sin(u * 300)) });
  const slice = (a: number, z: number) => axis.slice(Math.round(a * 260), Math.round(z * 260) + 1), knots: number[] = [];
  for (let k = 0; k < SEG; k++) {
    const a = first + k * span + gap, z = first + (k + 1) * span - gap;
    if (k) knots.push(first + k * span);
    ["#7cc0ae", "#e9f5e4", "#7cc0ae", "#a6dccb"].forEach((color, i) => { const cut = i * 0.004; b.tube("Bainha de mielina", slice(a + cut, z - cut), { radius: (u) => (0.082 + i * 0.03) * (0.82 + 0.18 * smooth(Math.min(u, 1 - u) * 9)), wall: 0.0285, open: () => 0.86 }, { fora: color, corte: i % 2 ? "#f6fbf0" : "#5fa794", dentro: color }, { sides: 16, bump: 0.05 }); });
    along(axis, (a + z) / 2, v);
    b.add("Núcleo da célula de Schwann", new T.SphereGeometry(1, 14, 10), "#7a64ad").position.set(v.x, v.y + 0.2, v.z - 0.04);
    b.meshes[b.meshes.length - 1].scale.set(0.1, 0.045, 0.07);
  }
  knots.unshift(first); knots.push(1 - 0.004);
  // Terminais de outros neurônios encostados nos dendritos.
  const seats: { p: P3; from: P3; road: P3[] }[] = [
    { p: [-2.02, 1.6, 0.1], from: [-2.45, 1.75, 0.25], road: [[-2.05, 1.5, 0.1], [-1.75, 1.2, 0.12], [-1.45, 0.95, 0.12], [-0.9, 0.74, 0.12]] }, { p: [-1.2, 1.62, 0.1], from: [-0.75, 1.72, 0.25], road: [[-1.36, 1.6, 0.1], [-1.42, 1.25, 0.12], [-1.35, 0.95, 0.12], [-0.9, 0.74, 0.12]] },
    { p: [-2.2, 0.98, 0.1], from: [-2.55, 1.16, 0.2], road: [[-2.15, 0.76, 0.1], [-1.8, 0.85, 0.12], [-1.45, 0.92, 0.12], [-0.9, 0.74, 0.12]] }, { p: [-1.9, 0.3, 0.1], from: [-2.35, 0.14, 0.2], road: [[-1.72, 0.3, 0.1], [-1.56, 0.66, 0.12], [-1.38, 0.86, 0.12], [-0.9, 0.74, 0.12]] },
  ];
  const buds = seats.map(({ p, from }) => b.add("Terminal de outro neurônio", carve({ body: (x, y, z) => smin(egg(x, y, z, p, [0.13, 0.11, 0.11]), pipe(x, y, z, [p, [(p[0] + from[0]) / 2, (p[1] + from[1]) / 2 + 0.04, from[2]], from], [0.07, 0.035, 0.03]), 0.05), min: [Math.min(p[0], from[0]) - 0.18, Math.min(p[1], from[1]) - 0.18, -0.08], max: [Math.max(p[0], from[0]) + 0.18, Math.max(p[1], from[1]) + 0.2, 0.36], cell: 0.036, shade: 0.3, paint: (_p, _z, c) => c.set("#6fa7c9") }), "#ffffff"));
  const roads = seats.map((s) => curve(s.road, 40)), pulse = b.many("Sinal", new T.SphereGeometry(1, 10, 8), "#ffe45e", 60, { glow: 0.9 });

  const lens = new T.Group(), OFF = new T.Vector3(-1.02, -0.34, 0), before = () => b.meshes.length;
  lens.position.copy(OFF);
  b.root.add(lens);
  const firstOfLens = before();
  // A membrana do nó, bem de perto: duas camadas de gordura com canais. Em cima é fora; embaixo, dentro.
  const TOP = -0.72, LOW = -1.12, half = 1.2, wave = (x: number) => 0.03 * Math.sin(x * 2.6 + 0.4), gates = [{ x: -0.62, na: true }, { x: 0.1, na: false }, { x: 0.78, na: true }];
  const beads: { p: T.Vector3; s: number; c: T.Color }[] = [], tails: { p: T.Vector3; s: T.Vector3 }[] = [];
  for (let k = 0; k < 4; k++) for (let i = 0; i < 27; i++) {
    const x = -half + (i + (k % 2) * 0.5) * (2.4 / 26.5), z = 0.02 - k * 0.095;
    if (gates.some((g) => Math.abs(x - g.x) < 0.19 && k < 3)) continue;
    for (const s of [0, 1]) { const y = (s ? LOW : TOP) + wave(x); beads.push({ p: new T.Vector3(x, y, z), s: 0.049, c: new T.Color(k ? "#c98d5c" : s ? "#e3a469" : "#eeb87c") }); if (k < 2) tails.push({ p: new T.Vector3(x + 0.016, y + (s ? 0.105 : -0.105), z), s: new T.Vector3(0.0105, 0.15, 0.0105) }, { p: new T.Vector3(x - 0.016, y + (s ? 0.105 : -0.105), z - 0.02), s: new T.Vector3(0.0105, 0.15, 0.0105) }); }
  }
  b.crowd("Membrana do axônio", new T.SphereGeometry(1, 9, 7), "#ffffff", beads);
  b.crowd("Membrana do axônio", new T.CylinderGeometry(1, 1, 1, 5, 1, true), "#f7dfb4", tails);
  const lobes = gates.map((g) => {
    const y = (TOP + LOW) / 2 + wave(g.x), color = g.na ? "#5c8fd6" : "#d98a3d", cut = g.na ? "#a8c8f2" : "#f5c48a", group = [-1, 1].map((s) => {
      const hold = new T.Group();
      hold.position.set(g.x, y, 0);
      b.root.add(hold);
      const c1 = new T.Color(color), c2 = new T.Color(cut);
      // Metade de um barril em corte: a cintura estreita é a porta.
      b.add(g.na ? "Canal de sódio" : "Canal de potássio", carve({ body: (x, yy, z) => { const r = 0.062 + 0.09 * Math.min(1, (Math.abs(yy) / 0.26) ** 2), d = Math.hypot(x, z); return smax(smax(egg(x, yy, z, [0, 0, 0], [0.2, 0.31, 0.2]), -(d - r), 0.03), -s * x + 0.004, 0.01); }, min: [s < 0 ? -0.26 : -0.03, -0.36, -0.26], max: [s < 0 ? 0.03 : 0.26, 0.36, 0.1], cell: 0.026, cut: 0.05, shade: 0.5, paint: (_p, zone, c) => c.copy(zone === "corte" ? c2 : c1) }), "#ffffff", { parent: hold });
      return hold;
    });
    const plug = b.add(g.na ? "Porta do canal de sódio" : "Porta do canal de potássio", new T.SphereGeometry(1, 14, 10), g.na ? "#2f5fa8" : "#a85f1c");
    plug.scale.set(0.07, 0.05, 0.06);
    plug.position.set(g.x, y - 0.02, 0);
    return { ...g, y, group, plug };
  });
  const sodium = b.many("Sódio", new T.SphereGeometry(1, 10, 8), "#7ec3ff", 60, { glow: 0.35, rough: 0.35 }), potassium = b.many("Potássio", new T.SphereGeometry(1, 10, 8), "#ffab52", 60, { glow: 0.35, rough: 0.35 });
  const plusG = new T.BoxGeometry(0.075, 0.02, 0.02).toNonIndexed(), cross = new T.BoxGeometry(0.02, 0.075, 0.02).toNonIndexed(), both = new T.BufferGeometry();
  for (const name of ["position", "normal"]) both.setAttribute(name, new T.BufferAttribute(Float32Array.from([...plusG.attributes[name].array, ...cross.attributes[name].array]), 3));
  cross.dispose();
  const plus = b.many("Carga positiva", both, "#ffd76b", 40, { glow: 0.6 }), minus = b.many("Carga negativa", plusG, "#9fd8ff", 40, { glow: 0.6 });
  const na = Array.from({ length: 34 }, (_, i) => ({ gate: i % 2 ? 0 : 2, out: new T.Vector3(mix(-1.1, 1.1, rnd()), mix(-0.14, -0.52, rnd()), 0.02 + rnd() * 0.12), inn: new T.Vector3((rnd() - 0.5) * 0.62, mix(-1.4, -1.72, rnd()), 0.02 + rnd() * 0.12), lag: rnd(), go: i < 24 }));
  const ka = Array.from({ length: 30 }, (_, i) => ({ inn: new T.Vector3(mix(-1.1, 1.1, rnd()), mix(-1.34, -1.74, rnd()), 0.02 + rnd() * 0.12), out: new T.Vector3(0.1 + (rnd() - 0.5) * 0.8, mix(-0.16, -0.5, rnd()), 0.06 + rnd() * 0.1), lag: rnd(), go: i < 14 }));
  for (const h of lobes) lens.add(...h.group);
  for (const m of b.meshes.slice(firstOfLens)) if (m.parent === b.root) lens.add(m);
  // O cone liga o nó de verdade ao pedaço ampliado.
  const node = along(axis, knots[1], new T.Vector3()).clone();
  for (const s of [-1, 1]) b.tube("Nó de Ranvier ampliado", curve([[node.x - 0.02 + s * 0.02, node.y - 0.1, 0.02], [mix(node.x, OFF.x + s * 1.2, 0.5), mix(node.y - 0.1, -0.5, 0.5), 0.01], [OFF.x + s * 1.2, -0.5, 0]], 12), { radius: () => 0.008 }, { fora: "#cfe5e1" }, { sides: 5, glow: 0.3 });
  const into = [gates[0], gates[2]].map((g) => b.arrow("Sódio entra", [[g.x, -0.42, 0.16], [g.x, -0.9, 0.18], [g.x, -1.4, 0.16]], "#8fccff", 0.036)), leave = [b.arrow("Potássio sai", [[0.1, -1.4, 0.16], [0.1, -0.9, 0.18], [0.1, -0.4, 0.16]], "#ffb765", 0.036)];
  lens.add(...into.map((a) => a.mesh), ...leave.map((a) => a.mesh));
  const hop = knots.slice(0, -1).map((k, i) => { along(axis, k, v); along(axis, knots[i + 1], w); return b.arrow("O sinal pula", [[v.x + 0.18, v.y + 0.18, 0.1], [(v.x + w.x) / 2 + 0.36, (v.y + w.y) / 2 + 0.26, 0.12], [w.x + 0.18, w.y + 0.14, 0.1]], "#ffe45e", 0.024); });

  const near = (x: number, y: number, z: number) => new T.Vector3(x, y, z).add(OFF);
  b.mark("Dendritos", [-1.98, 1.36, 0.08], [0], "left");
  b.mark("Corpo celular", [-1.3, 1.1, 0.08], [0], "right");
  b.mark("Núcleo", [-1.47, 0.95, 0.08], [0], "left");
  b.mark("Sinapse", [-1.27, 1.58, 0.14], [0], "right");
  b.mark("Começo do axônio", [-0.9, 0.74, 0.08], [0, 2], "right").z = 0.08;
  b.mark("Fora da célula", near(-0.98, -0.25, 0.05), [1, 3], "left");
  b.mark("Dentro da célula", near(-0.98, -1.62, 0.05), [1, 3], "left");
  b.mark("Membrana do nó", near(-1.02, -0.74, 0.05), [1, 3], "left");
  b.mark("Canal de sódio aberto", near(0.92, -0.86, 0.06), [1], "right");
  b.mark("Sódio entra", near(0.78, -1.32, 0.16), [1], "right");
  b.mark("Canal de sódio fechado", near(0.92, -0.86, 0.06), [3], "right");
  b.mark("Potássio sai", near(0.1, -0.46, 0.18), [3], "right");
  b.mark("Canal de potássio", near(0.22, -1.0, 0.06), [1, 3], "right");
  along(axis, first + span * 1.5, v); b.mark("Bainha de mielina", [v.x + 0.13, v.y + 0.08, 0.08], [2], "right");
  b.mark("Nó de Ranvier", [node.x, node.y - 0.06, 0.07], [2]);
  along(axis, knots[2] , v); b.mark("Axônio", [v.x + 0.0, v.y, 0.09], [2], "right");

  b.update = (t, step, level) => {
    const u = t * 4 - step, on = (s: number) => (step === s ? during(0.1, 0.96, u, 0.14) : 0);
    // Etapa 1: os sinais chegam, se somam no corpo e só então o impulso dispara.
    const rounds = 1 + Math.round(level * 3);
    pulse.start();
    if (step === 0) roads.forEach((road, k) => { for (let j = 0; j < 5; j++) { const x = u * 1.75 - (k % rounds) * 0.2 - j * 0.03 - k * 0.07; if (x > 0 && x < 1.05) { along(road, x, v); pulse.put(v, 0.046 * (1 - j * 0.14)); } } });
    const sum = step === 0 ? ramp(0.2, 0.75, u) : 0;
    light(soma, 0.55 * sum, "#ffd24a");
    buds.forEach((m, k) => light(m, step === 0 ? 0.6 * during(0, 0.5, u * 1.3 - k * 0.07, 0.1) : 0, "#ffe45e"));
    // Etapa 3: o impulso é renovado em cada nó, um depois do outro.
    const trips = 2 * u, at = step === 2 ? (trips % 1) * (knots.length - 0.4) : -9;
    if (step === 2) for (let j = 0; j < 12; j++) { const k = Math.min(knots.length - 1.001, at - j * 0.05); if (k < 0) continue; const i = Math.floor(k); along(axis, mix(knots[i], knots[i + 1], smooth(k - i)), v); v.z += 0.09; pulse.put(v, 0.056 * (1 - j / 15)); }
    if (step === 2) knots.forEach((k, i) => { const flash = Math.exp(-(((at - i) / 0.4) ** 2)); along(axis, k, v); v.z += 0.02; if (i < knots.length - 1) pulse.put(v, 0.06 + 0.075 * flash); });
    pulse.end();
    hop.forEach((a, i) => a.show(step === 2 ? ramp(i - 0.1, i + 0.7, at) * on(2) : 0));
    // Canais.
    const naOpen = step === 1 ? ramp(0.1, 0.25, u) * (1 - ramp(0.9, 1, u)) : 0, kOpen = step === 3 ? ramp(0.05, 0.2, u) * (1 - ramp(0.85, 0.98, u)) : 0;
    for (const g of lobes) { const o = g.na ? naOpen : kOpen; g.group.forEach((h, i) => { h.position.x = g.x + (i ? 1 : -1) * 0.035 * o; h.rotation.z = (i ? -1 : 1) * 0.05 * o; }); g.plug.position.set(g.x + 0.17 * o, g.y - 0.02 - 0.24 * o, 0.0); }
    const inFlow = step < 1 ? 0 : step === 1 ? u : 1, outFlow = step < 3 ? 0 : u;
    sodium.start(); potassium.start();
    for (const i of na) {
      const k = i.go ? smooth((inFlow - 0.14 - i.lag * 0.45) / 0.3) : 0, back = step === 3 ? ramp(0.9, 1, u) : 0, x = gates[i.gate].x;
      v.copy(i.out); if (k > 0) { w.set(x, mix(-0.42, -1.38, k), 0.03); v.lerp(w, smooth(k * 4)); w.set(x + i.inn.x, i.inn.y, i.inn.z); v.lerp(w, smooth((k - 0.7) / 0.3)); }
      sodium.put(v, 0.042 * (k > 0 ? 1 - back : 1)); if (back > 0 && k > 0) sodium.put(i.out, 0.042 * back);
    }
    for (const i of ka) {
      const k = i.go ? smooth((outFlow - 0.12 - i.lag * 0.4) / 0.3) : 0, back = step === 3 ? ramp(0.94, 1, u) : 0;
      v.copy(i.inn); if (k > 0) { w.set(0.1, mix(-1.38, -0.44, k), 0.03); v.lerp(w, smooth(k * 4)); v.lerp(i.out, smooth((k - 0.7) / 0.3)); }
      potassium.put(v, 0.046 * (k > 0 ? 1 - back : 1)); if (back > 0 && k > 0) potassium.put(i.inn, 0.046 * back);
    }
    sodium.end(); potassium.end();
    // Sinal de cada lado da membrana: a carga troca e depois volta.
    const flip = step === 1 ? ramp(0.4, 0.62, u) : step === 2 ? 1 : step === 3 ? 1 - ramp(0.45, 0.65, u) : 0;
    plus.start(); minus.start();
    for (let k = 0; k < 9; k++) { const x = -1.02 + k * 0.262; if (gates.some((g) => Math.abs(g.x - x) < 0.13)) continue; for (const s of [0, 1]) { v.set(x, s ? LOW - 0.14 + wave(x) : TOP + 0.14 + wave(x), 0.09); const pos = s ? flip : 1 - flip; plus.put(v, pos > 0.5 ? 1 : 0); minus.put(v, pos > 0.5 ? 0 : 1); } }
    plus.end(); minus.end();
    into.forEach((a) => a.show(on(1)));
    leave.forEach((a) => a.show(on(3)));
  };
  return b;
}
