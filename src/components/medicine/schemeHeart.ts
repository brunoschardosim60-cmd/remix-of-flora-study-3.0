import * as T from "three";
import { atrial, emptied, inletOpen, outletOpen, tension } from "./heartBeat";
import { Bench, TAU, along, carve, clamp, curve, during, egg, light, mix, pipe, ramp, random, rod, smax, smin, smooth, vec, type P3 } from "./schemeKit";

/**
 * Coração em corte, visto de frente: quatro câmaras com a parede de cada uma, quatro valvas que abrem e fecham e o sangue dos dois lados.
 * O lado direito do coração fica à esquerda da tela. A ordem das etapas está em heartBeat.ts.
 */
const CUT = 0.12;
const RA: P3 = [-1.04, 0.72, -0.08], LA: P3 = [1.02, 0.74, -0.08];
const right = (x: number, y: number, z: number) => smin(egg(x, y, z, [-0.62, -0.4, -0.08], [0.47, 0.5, 0.42]), rod(x, y, z, [-0.5, -0.55, -0.05], [0.12, -1.2, 0], 0.32, 0.17), 0.16);
const left = (x: number, y: number, z: number) => smin(egg(x, y, z, [0.7, -0.5, -0.08], [0.36, 0.6, 0.38]), rod(x, y, z, [0.7, -0.7, -0.05], [0.66, -1.28, 0], 0.27, 0.16), 0.12);
/** Dobras de músculo no fundo dos ventrículos. */
const folds = (x: number, y: number, z: number) => 0.016 * Math.sin(x * 30 + 2.4 * Math.sin(y * 5) + z * 16) * ramp(-0.15, -0.6, y);
const IN_R: P3 = [-0.84, 0.12, -0.02], IN_L: P3 = [0.87, 0.12, -0.02], OUT_R: P3 = [-0.19, 0.16, 0.02], OUT_L: P3 = [0.41, 0.2, 0.06];
const lungTrunk: P3[] = [[-0.36, -0.2, 0], OUT_R, [-0.12, 0.62, 0.08], [0.0, 1.06, 0.1], [0.28, 1.48, 0.02]], aorta: P3[] = [[0.54, -0.14, 0.03], OUT_L, [0.36, 0.58, -0.02], [0.18, 0.88, -0.4], [-0.16, 1.14, -0.48], [-0.3, 1.5, -0.4], [-0.1, 1.86, -0.42], [0.36, 1.98, -0.46], [0.78, 1.78, -0.52], [0.9, 1.3, -0.6]];
const TOP_R: P3 = [-0.14, 0.42, 0.05], TOP_L: P3 = [0.385, 0.44, 0.05];

type Valve = { set: (open: number) => void; tips: T.Vector3[]; /** De que lado do anel cada ponta nasce. */ sides: number[]; mesh: T.Mesh; group: T.Group };
/** Valva em meia volta (a metade da frente saiu com o corte): folhetos presos no anel, que se encontram no meio ou se abrem no sentido do sangue. */
function valve(b: Bench, name: string, at: P3, flow: P3, R: number, long: number, tint: string): Valve {
  const S = 9, A = 28, row = A + 1, n = (S + 1) * row, pos = new Float32Array(n * 6), index: number[] = [], g = new T.BufferGeometry(), group = new T.Group(), thick = 0.018;
  for (let s = 0; s < S; s++) for (let a = 0; a < A; a++) { const p = s * row + a, q = p + row; index.push(p, q, p + 1, p + 1, q, q + 1, n + p, n + p + 1, n + q, n + p + 1, n + q + 1, n + q); }
  for (let a = 0; a < A; a++) { const p = S * row + a; index.push(p, n + p, p + 1, p + 1, n + p, n + p + 1); }
  for (let s = 0; s < S; s++) for (const a of [0, A]) { const p = s * row + a, q = p + row; if (a) index.push(p, q, n + p, n + p, q, n + q); else index.push(p, n + p, q, n + p, n + q, q); }
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setIndex(index);
  group.position.set(...at);
  group.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), vec(flow).normalize());
  b.root.add(group);
  const mesh = b.add(name, g, tint, { both: true, rough: 0.5, parent: group }), tips = [0, 0.16, 0.84, 1].map(() => new T.Vector3()), sides = [0, 0, 0, 0];
  let last = -1;
  function set(open: number) {
    if (Math.abs(open - last) < 0.002) return;
    last = open;
    for (let s = 0; s <= S; s++) for (let a = 0; a <= A; a++) {
      const u = s / S, f = (a / A) * Math.PI, c = Math.cos(f), z = Math.sin(f), l = long * (0.55 + 0.45 * Math.abs(c) ** 0.6), k = s * row + a;
      // Fechada: a borda livre vai até o meio, com a barriga virada para trás. Aberta: corre ao longo do sangue.
      const shutX = R * c * (1 - u) + Math.sign(c) * 0.008, shutY = 0.32 * R * u - 0.3 * R * Math.sin(u * Math.PI) * Math.abs(c), openX = R * c * (1 - 0.22 * u + 0.1 * Math.sin(u * Math.PI)), openY = l * u;
      const x = mix(shutX, openX, open), y = mix(shutY, openY, open), d = -R * z * mix(1, 1 - 0.2 * u, open);
      pos.set([x, y, d], k * 3);
      pos.set([x - Math.sign(c || 1) * thick * open, y + thick * (1 - 0.5 * open), d + thick * 0.4], (n + k) * 3);
    }
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
    [0, 0.16, 0.84, 1].forEach((q, i) => tips[i].fromArray(pos, (S * row + Math.round(q * A)) * 3).applyQuaternion(group.quaternion).add(group.position));
  }
  set(1);
  tips.forEach((p, i) => (sides[i] = Math.sign(p.x - at[0])));
  set(0);
  return { set, tips, sides, mesh, group };
}

export function heartScheme() {
  const b = new Bench(), rnd = random(5), v = new T.Vector3(), w = new T.Vector3(), q = new T.Quaternion();
  b.frames = [{ at: [0, 0.02, 0], half: [1.5, 1.95] }, { at: [0, -0.35, 0], half: [1.3, 1.45] }, { at: [0.02, 0.22, 0], half: [1.45, 1.95] }, { at: [0, -0.2, 0], half: [1.4, 1.6] }];
  const caval: P3[] = [[-1.22, 2.05, -0.05], [-1.18, 1.6, -0.05], [-1.08, 1.05, -0.05]], lower: P3[] = [[-1.62, -0.72, -0.12], [-1.6, -0.1, -0.12], [-1.3, 0.5, -0.08]], veins: P3[][] = [[[2.05, 1.12, -0.05], [1.65, 1.02, -0.05], [1.25, 0.86, -0.05]], [[2.05, 0.5, -0.05], [1.68, 0.56, -0.05], [1.25, 0.66, -0.05]]];
  const atria = (x: number, y: number, z: number) => Math.min(egg(x, y, z, RA, [0.44, 0.5, 0.42], 0.15), egg(x, y, z, LA, [0.44, 0.42, 0.42], -0.15));
  const muscles: [P3, P3][] = [[[-0.86, -0.82, -0.16], [-0.8, -0.56, -0.08]], [[-0.12, -1.1, -0.1], [-0.38, -0.66, -0.08]], [[1.06, -1.12, -0.1], [0.92, -0.66, -0.06]], [[0.42, -1.16, -0.1], [0.62, -0.7, -0.08]]];
  const heart = (x: number, y: number, z: number) => {
    const r = right(x, y, z), l = left(x, y, z), a = atria(x, y, z);
    let shell = smin(smin(r - 0.13, l - 0.31, 0.1), smin(a - 0.09, pipe(x, y, z, [[-1.02, 0.15, -0.1], [-0.2, 0.1, -0.05], [0.3, 0.1, -0.12], [1.02, 0.15, -0.1]], 0.2), 0.1), 0.12);
    shell = smin(shell, Math.min(rod(x, y, z, OUT_R, TOP_R, 0.24), rod(x, y, z, OUT_L, TOP_L, 0.23)), 0.08);
    // Miolo do coração, entre as câmaras e as saídas: sem ele a parede de trás ficava furada.
    shell = smin(shell, Math.min(egg(x, y, z, [0.04, 0, -0.16], [0.42, 0.34, 0.3]), egg(x, y, z, [-0.5, 0.14, -0.16], [0.34, 0.24, 0.32]), rod(x, y, z, [-0.94, 0.42, -0.04], [-0.82, -0.1, -0.04], 0.37), rod(x, y, z, [0.96, 0.42, -0.04], [0.84, -0.1, -0.04], 0.36)), 0.08);
    let hollow = Math.min(r + folds(x, y, z), l + folds(x, y, z), a);
    hollow = smin(hollow, Math.min(rod(x, y, z, [-0.9, 0.45, -0.04], [-0.8, -0.2, -0.04], 0.27), rod(x, y, z, [0.93, 0.45, -0.04], [0.82, -0.2, -0.04], 0.25)), 0.05);
    hollow = Math.min(hollow, rod(x, y, z, lungTrunk[0], TOP_R, 0.185), rod(x, y, z, aorta[0], TOP_L, 0.17), pipe(x, y, z, caval, 0.17), pipe(x, y, z, lower, 0.17), pipe(x, y, z, veins[0], 0.11), pipe(x, y, z, veins[1], 0.11));
    let d = smax(shell, -hollow, 0.03);
    for (const [p, tip] of muscles) d = smin(d, rod(x, y, z, p, tip, 0.1, 0.05), 0.05);
    return d;
  };
  const cutTone = new T.Color("#c4574e"), cutPale = new T.Color("#e08a78"), out = new T.Color("#a83c3a"), fat = new T.Color("#e8b968"), blueIn = new T.Color("#8d76b8"), redIn = new T.Color("#d8776b");
  const body = b.add((p) => {
    if (left(p.x, p.y, p.z) < 0.33 && p.y < 0.1) return Math.abs(left(p.x, p.y, p.z)) < 0.05 ? "Ventrículo esquerdo" : p.x < 0.36 && right(p.x, p.y, p.z) < 0.36 ? "Septo entre os ventrículos" : "Parede do ventrículo esquerdo";
    if (p.y < 0.1) return Math.abs(right(p.x, p.y, p.z)) < 0.05 ? "Ventrículo direito" : "Parede do ventrículo direito";
    return p.x < 0 ? "Átrio direito" : "Átrio esquerdo";
  }, carve({
    body: heart, min: [-1.75, -1.95, -0.85], max: [1.75, 1.5, 0.24], cell: 0.042, cut: CUT, shade: 0.62,
    paint: (p, zone, c) => {
      if (zone === "corte") { const d = Math.min(right(p.x, p.y, p.z), left(p.x, p.y, p.z)); c.copy(cutTone).lerp(cutPale, 0.3 + 0.3 * Math.sin(d * 74 + 1.5 * Math.sin(p.x * 7 + p.y * 9))); return; }
      const inside = Math.min(right(p.x, p.y, p.z), left(p.x, p.y, p.z), atria(p.x, p.y, p.z), rod(p.x, p.y, p.z, [-0.88, 0.4, -0.04], [-0.8, -0.2, -0.04], 0.27), rod(p.x, p.y, p.z, [0.91, 0.4, -0.04], [0.82, -0.2, -0.04], 0.25), rod(p.x, p.y, p.z, lungTrunk[0], TOP_R, 0.185), rod(p.x, p.y, p.z, aorta[0], TOP_L, 0.17));
      if (inside < 0.045) { const r = Math.min(right(p.x, p.y, p.z), egg(p.x, p.y, p.z, RA, [0.44, 0.5, 0.42], 0.15), rod(p.x, p.y, p.z, lungTrunk[0], TOP_R, 0.185), rod(p.x, p.y, p.z, [-0.88, 0.4, -0.04], [-0.8, -0.2, -0.04], 0.27)); c.copy(r < 0.05 ? blueIn : redIn); }
      else c.copy(out).lerp(fat, 0.75 * ramp(0.24, 0.02, Math.abs(p.y - 0.12)) * (0.6 + 0.4 * Math.sin(p.x * 9)));
    },
  }), "#ffffff", { bump: 0.2 });
  // Para onde cada ponto anda quando o ventrículo (a) e o átrio (b) apertam.
  const at = body.geometry.attributes.position as T.BufferAttribute, rest = Float32Array.from(at.array), dv = new Float32Array(rest.length), da = new Float32Array(rest.length);
  const squeezeV = (p: T.Vector3, o: T.Vector3) => {
    const r = right(p.x, p.y, p.z), l = left(p.x, p.y, p.z), hold = ramp(0.12, -0.35, p.y);
    const wl = (1 - ramp(0, 0.75, l)) * hold, wr = (1 - ramp(0, 0.5, r)) * hold * (l < 0.33 ? ramp(0.05, 0.33, l) : 1), y = clamp(p.y, -1.15, -0.3);
    const cl = 0.68, cr = mix(-0.6, 0.02, ramp(-0.5, -1.2, y));
    o.set((cl - p.x) * wl * 0.4 + (cr - p.x) * wr * 0.4 * (p.x > cr ? 0.35 : 1), (-0.45 - p.y) * 0.17 * Math.max(wl, wr), (-0.1 - p.z) * 0.36 * Math.max(wl, wr));
    if (p.z > CUT - 0.01) o.z = 0;
    return o;
  };
  const squeezeA = (p: T.Vector3, o: T.Vector3) => {
    const c = p.x < 0 ? RA : LA, k = (1 - ramp(0, 0.35, atria(p.x, p.y, p.z))) * ramp(0.2, 0.5, p.y);
    o.set((c[0] - p.x) * 0.22 * k, (c[1] - p.y) * 0.22 * k, p.z > CUT - 0.01 ? 0 : (c[2] - p.z) * 0.22 * k);
    return o;
  };
  for (let i = 0; i < at.count; i++) { v.fromArray(rest, i * 3); squeezeV(v, w).toArray(dv, i * 3); squeezeA(v, w).toArray(da, i * 3); }

  // Vasos: azuis levam sangue pobre em oxigênio, vermelhos levam sangue rico.
  const wide = { open: () => 1.25, wall: 0.045 }, blue = { fora: "#5c78bd", corte: "#b9c6ea", dentro: "#7d93cf" }, warm = { fora: "#c8453f", corte: "#f1ada0", dentro: "#d9665c" };
  const pa = b.tube("Tronco pulmonar", curve([[-0.14, 0.3, 0.04], ...lungTrunk.slice(2)], 40), { radius: () => 0.185, ...wide }, blue, { sides: 20 });
  const forks = [curve([[0.3, 1.44, 0], [0.62, 1.62, -0.05], [1.2, 1.66, -0.1], [2.05, 1.72, -0.12]], 40), curve([[0.28, 1.46, -0.03], [0.14, 1.52, -0.45], [-0.15, 1.52, -0.9], [-0.7, 1.52, -0.9], [-1.3, 1.52, -0.6], [-2.05, 1.52, -0.42]], 40)];
  forks.forEach((f) => b.tube("Artéria pulmonar", f, { radius: () => 0.12, wall: 0.035, open: () => 1.15 }, blue, { sides: 18 }));
  const ao = b.tube("Aorta", curve([[0.395, 0.36, 0.055], ...aorta.slice(2)], 90), { radius: () => 0.185, wall: 0.055, open: () => 1.2 }, warm, { sides: 20 });
  for (const [path, r, name, skin] of [[caval, 0.17, "Veia cava superior", blue], [lower, 0.17, "Veia cava inferior", blue], [veins[0], 0.11, "Veia pulmonar", warm], [veins[1], 0.11, "Veia pulmonar", warm]] as const) b.tube(name, curve(path.slice(0, 3).map((p, i) => (i === 2 ? (path[1].map((x, k) => mix(x, p[k], name.startsWith("Veia cava") ? 0.72 : 0.55)) as unknown as P3) : p)), 24), { radius: () => r, wall: 0.035, open: () => 1.2 }, skin, { sides: 18 });

  const tri = valve(b, "Valva tricúspide", IN_R, [0.12, -1, 0], 0.285, 0.36, "#f6e3c8"), mit = valve(b, "Valva mitral", IN_L, [-0.1, -1, 0], 0.265, 0.36, "#f6e3c8"), pul = valve(b, "Valva pulmonar", [-0.145, 0.34, 0.04], [0.1, 1, 0.04], 0.185, 0.2, "#f3ead8"), aor = valve(b, "Valva aórtica", [0.395, 0.34, 0.06], [-0.12, 1, 0], 0.172, 0.2, "#f3ead8");
  // Cordas finas dos folhetos até os músculos papilares.
  const cords = b.many("Cordas tendíneas", new T.CylinderGeometry(1, 1, 1, 5, 1, true), "#f7ead2", 24, { glow: 0.05 }), ups = new T.Vector3(0, 1, 0), m = new T.Matrix4(), size = new T.Vector3(), heads = muscles.map(([, p]) => vec(p));
  function string() {
    let k = 0;
    [tri, mit].forEach((one, s) => one.tips.forEach((tip, i) => { for (const side of [-1, 1]) {
      const head = heads[s * 2 + ((s === 0) === (one.sides[i] < 0) ? 0 : 1)];
      w.copy(head).sub(tip); const l = w.length();
      v.copy(tip).lerp(head, 0.5); v.x += side * 0.008; v.z += i * 0.004;
      cords.mesh.setMatrixAt(k++, m.compose(v, q.setFromUnitVectors(ups, w.multiplyScalar(1 / l)), size.set(0.0065, l, 0.0065)));
    } }));
    cords.mesh.count = k;
    cords.mesh.instanceMatrix.needsUpdate = true;
  }

  // Sangue: cada hemácia chega pela veia, espera no átrio, desce, espera no ventrículo e sai pela artéria. Uma volta e três quartos de batida.
  const disc = new T.LatheGeometry([[0, -0.16], [0.6, -0.3], [1, 0], [0.6, 0.3], [0, 0.16]].map(([x, y]) => new T.Vector2(x, y)), 9), poor = b.many("Sangue pobre em oxigênio", disc, "#5a8be6", 200, { glow: 0.3 }), rich = b.many("Sangue rico em oxigênio", disc.clone(), "#ff5548", 200, { glow: 0.3 });
  type Drop = { atrium: T.Vector3; room: T.Vector3; from: T.Vector3[]; exit: T.Vector3[]; gate: T.Vector3; door: T.Vector3; lag: number; spin: number; stay: boolean; age: number; spread: T.Vector3 };
  const pick = (f: (x: number, y: number, z: number) => number, lo: P3, hi: P3, gap: number) => { for (let k = 0; k < 400; k++) { v.set(mix(lo[0], hi[0], rnd()), mix(lo[1], hi[1], rnd()), mix(lo[2], hi[2], rnd())); if (f(v.x, v.y, v.z) < -gap) return v.clone(); } return v.clone(); };
  const trunkR = [pa.path.concat(forks[0].slice(4)), pa.path.concat(forks[1].slice(4))], make = (s: 0 | 1, i: number): Drop => ({
    atrium: s ? pick((x, y, z) => egg(x, y, z, LA, [0.44, 0.42, 0.42], -0.15), [0.5, 0.35, -0.3], [1.5, 1.2, 0.1], 0.07) : pick((x, y, z) => egg(x, y, z, RA, [0.44, 0.5, 0.42], 0.15), [-1.5, 0.3, -0.3], [-0.5, 1.3, 0.1], 0.07),
    room: s ? pick(left, [0.3, -1.4, -0.25], [1.1, -0.15, 0.1], 0.06) : pick(right, [-1.1, -1.3, -0.25], [0.3, -0.1, 0.1], 0.06),
    from: curve(s ? veins[i % 2] : i % 2 ? lower : caval, 20), exit: s ? ao.path : trunkR[i % 2], gate: vec(s ? IN_L : IN_R), door: vec(s ? OUT_L : OUT_R),
    lag: rnd(), spin: rnd() * TAU, stay: i % 3 === 0, age: i % 2, spread: new T.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5),
  });
  const drops = ([0, 1] as const).map((s) => Array.from({ length: 200 }, (_, i) => make(s, i))), tilt = new T.Vector3(1, 0.3, 0).normalize();
  function place(d: Drop, t: number) {
    const shrink = (p: T.Vector3) => { squeezeV(p, w); return v.copy(p).addScaledVector(w, emptied(t)); };
    v.copy(d.room);
    if (d.stay) { shrink(d.room); return 1; }
    const a = t + d.age;
    if (a < 0.25) return 0;
    if (a < 1) { const u = smooth((a - 0.25 - d.lag * 0.45) / 0.3); along(d.from, u, v); v.addScaledVector(d.spread, 0.14); v.lerp(d.atrium, smooth((u - 0.6) / 0.4)); return ramp(0, 0.1, u); }
    if (a < 1.25) {
      // A maior parte desce sozinha; o aperto dos átrios empurra o resto no fim.
      const u = clamp((a - 1 - d.lag * 0.13 - (d.lag > 0.8 ? 0.05 : 0)) / 0.085), e = smooth(u);
      w.copy(d.atrium).lerp(d.gate, Math.min(1, e * 2)).addScaledVector(d.spread, 0.26 * Math.sin(Math.min(1, e * 2) * Math.PI * 0.5));
      v.copy(w).lerp(d.room, smooth(e * 2 - 1));
      return 1;
    }
    if (a < 1.5) { shrink(d.room); return 1; }
    const go = clamp((a - 1.5 - d.lag * 0.13) / 0.36);
    if (go <= 0) { shrink(d.room); return 1; }
    const lift = smooth(go / 0.22);
    shrink(d.room);
    if (lift < 1) { v.lerp(d.door, lift); return 1; }
    along(d.exit, (go - 0.22) / 0.78, v);
    v.addScaledVector(d.spread, 0.2);
    return 1 - ramp(0.93, 1, go);
  }

  const cream = "#fff0cf", sky = "#a9d2ff";
  const down = [b.arrow("Sangue desce", [[-0.84, 0.62, 0.22], [-0.8, 0.2, 0.24], [-0.74, -0.24, 0.24]], sky, 0.045), b.arrow("Sangue desce", [[0.84, 0.62, 0.22], [0.8, 0.2, 0.24], [0.74, -0.24, 0.24]], "#ffb9a6", 0.045)];
  const press = ([[-1.2, -0.45, 1, 0], [-0.98, -0.98, 1, 0.45], [1.42, -0.5, -1, 0], [1.34, -1.05, -1, 0.35]] as const).map(([x, y, dx, dy]) => b.arrow("A parede aperta", [[x, y, 0.24], [x + dx * 0.16, y + dy * 0.16, 0.25], [x + dx * 0.32, y + dy * 0.32, 0.24]], cream, 0.036));
  const rise = [b.arrow("Sangue sai para o pulmão", [[-0.24, 0.1, 0.26], [-0.12, 0.6, 0.3], [0.04, 1.14, 0.3]], sky, 0.045), b.arrow("Sangue sai para o corpo", [[0.62, -0.46, 0.26], [0.53, -0.04, 0.28], [0.42, 0.4, 0.28]], "#ffb9a6", 0.045), b.arrow("Sangue sai para o corpo", [[-0.26, 1.42, 0.0], [-0.1, 1.8, 0], [0.34, 1.95, -0.02]], "#ffb9a6", 0.04)];
  const loosen = ([[-0.74, -0.5, -1, 0], [-0.5, -0.86, -0.8, -0.5], [0.84, -0.55, 1, 0], [0.8, -0.98, 0.9, -0.3]] as const).map(([x, y, dx, dy]) => b.arrow("A parede relaxa", [[x, y, 0.24], [x + dx * 0.14, y + dy * 0.14, 0.25], [x + dx * 0.3, y + dy * 0.3, 0.24]], "#9fe8c8", 0.032));

  b.mark("Átrio direito", [-1.2, 0.86, 0.1]);
  b.mark("Átrio esquerdo", [1.2, 0.9, 0.1]);
  b.mark("Ventrículo direito", [-0.62, -0.62, 0.1]);
  b.mark("Ventrículo esquerdo", [0.72, -0.8, 0.1]);
  b.mark("Tricúspide aberta", [-1.06, 0.02, 0.12], [0]);
  b.mark("Mitral aberta", [1.06, 0.02, 0.12], [0]);
  b.mark("Septo", [0.22, -0.62, 0.12], [1], "left");
  b.mark("Tricúspide fechada", [-0.84, 0.08, 0.1], [1, 3], "left");
  b.mark("Mitral fechada", [0.87, 0.08, 0.1], [1, 3], "right");
  b.mark("Valva pulmonar fechada", [-0.1, 0.38, 0.1], [1, 3], "left");
  b.mark("Valva aórtica fechada", [0.4, 0.38, 0.1], [1, 3], "right");
  b.mark("Valva pulmonar aberta", [-0.18, 0.46, 0.12], [2], "left");
  b.mark("Valva aórtica aberta", [0.46, 0.44, 0.1], [2], "right");
  b.mark("Tronco pulmonar", [0.06, 1.2, 0.1], [2], "right");
  b.mark("Aorta", [-0.24, 1.72, -0.25], [2], "left");
  b.mark("Veia cava superior", [-1.2, 1.7, 0.1], [0]);
  b.mark("Veias pulmonares", [1.75, 1.04, 0.05], [0]);

  let seenV = -1, seenA = -1;
  b.update = (t, step, level) => {
    const u = t * 4 - step, on = (s: number) => (step === s ? during(0.06, 0.97, u, 0.14) : 0), beat = (k: number) => 0.86 + 0.14 * Math.sin(t * TAU * 10 - k), vq = emptied(t) * (0.45 + 0.55 * level), aq = atrial(t);
    if (Math.abs(vq - seenV) + Math.abs(aq - seenA) > 0.001) {
      seenV = vq; seenA = aq;
      const a = at.array as Float32Array;
      for (let i = 0; i < a.length; i++) a[i] = rest[i] + dv[i] * vq + da[i] * aq;
      at.needsUpdate = true;
    }
    heads.forEach((h, i) => { v.set(...muscles[i][1]); squeezeV(v, w); h.copy(v).addScaledVector(w, vq); });
    const inlet = inletOpen(t), outlet = outletOpen(t);
    tri.set(inlet); mit.set(inlet); pul.set(outlet); aor.set(outlet);
    string();
    // A valva que acabou de mudar fica acesa.
    const flash = step === 1 || step === 3 ? 0.5 : 0;
    for (const x of [tri, mit]) light(x.mesh, step === 0 ? 0.35 : flash, "#9dffcf");
    for (const x of [pul, aor]) light(x.mesh, step === 2 ? 0.35 : flash, "#9dffcf");
    light(body, 0.35 * tension(t), "#ff7a55");
    down.forEach((a, k) => a.show(on(0) * beat(k)));
    press.forEach((a, k) => a.show(on(1) * beat(k)));
    rise.forEach((a, k) => a.show(on(2) * beat(k)));
    loosen.forEach((a, k) => a.show(on(3) * beat(k)));
    [poor, rich].forEach((flow, s) => {
      flow.start();
      const count = Math.round(80 + 120 * level);
      for (let k = 0; k < count; k++) { const d = drops[s][k], grow = place(d, t); if (grow > 0.02) { q.setFromAxisAngle(tilt, d.spin + Math.sin(t * TAU * 3 + d.spin) * 0.6); flow.put(v, 0.043 * grow, q); } }
      flow.end();
    });
  };
  return b;
}
