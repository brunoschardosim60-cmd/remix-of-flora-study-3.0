import * as T from "three";
import { lump } from "./lumenShapes";
import { Bench, TAU, along, ball, carve, clamp, curve, during, light, mix, pipe, ramp, random, smin, smooth, type P3 } from "./schemeKit";
import { Soft, alongPath } from "./schemeSoft";

/**
 * Do esôfago ao cólon, em corte. O músculo aperta atrás do alimento e relaxa na frente; o estômago mistura; o delgado mistura
 * com bile e suco do pâncreas e absorve; o grosso tira a água (NIDDK, "Your Digestive System & How it Works"; MedlinePlus, "Peristalsis").
 */
const CUT = 0.08;
export function gutScheme() {
  const b = new Bench(), rnd = random(29), v = new T.Vector3(), w = new T.Vector3(), q = new T.Quaternion(), spin = new T.Vector3(0.4, 1, 0.3).normalize();
  b.frames = [{ at: [0.12, 1.5, 0], half: [1.3, 1.62] }, { at: [0.02, 0.35, 0], half: [1.35, 1.3] }, { at: [0.3, -2.42, 0], half: [2.0, 1.2] }, { at: [4.45, -0.45, 0], half: [1.6, 2.05] }];
  const muscle = new T.Color("#c2574c"), muscleCut = new T.Color("#d97a68"), lining = new T.Color("#f0a894"), liningCut = new T.Color("#fbd3c1"), skin = new T.Color("#c96a5b"), fold = new T.Color("#d98474");
  const paint = (depth: (p: T.Vector3) => number, wall: number, tone = 0) => (p: T.Vector3, zone: "corte" | "pele", c: T.Color) => {
    const k = clamp(-depth(p) / wall);
    if (zone === "corte") c.copy(k > 0.58 ? liningCut : k > 0.52 ? lining : muscleCut).lerp(muscle, k < 0.52 ? 0.35 + 0.35 * Math.sin(k * 40) : 0);
    else c.copy(k > 0.5 ? lining : skin).lerp(fold, k > 0.5 ? tone : 0);
  };

  // 1 e 2. Esôfago, estômago e começo do duodeno numa peça só.
  const eso: P3[] = [[0.02, 3.2, 0], [0, 2.3, 0], [0, 1.5, 0], [0.16, 1.1, 0]], sac: P3[] = [[0.46, 0.86, 0], [0.62, 0.38, 0], [0.5, -0.08, 0], [0.12, -0.36, 0], [-0.3, -0.36, 0]], out: P3[] = [[-0.3, -0.36, 0], [-0.62, -0.28, 0], [-0.92, -0.34, 0], [-1.12, -0.68, 0], [-1.14, -1.25, 0]];
  const outer = (x: number, y: number, z: number) => smin(smin(pipe(x, y, z, eso, 0.17), smin(pipe(x, y, z, sac, [0.36, 0.47, 0.45, 0.36, 0.25], 0.12), ball(x, y, z, [0.6, 1.02, 0], 0.42), 0.12), 0.1), pipe(x, y, z, out, [0.22, 0.13, 0.19, 0.21, 0.21], 0.04), 0.05);
  const thick = (x: number, y: number) => (y > 1.45 ? 0.07 : x < -0.8 ? 0.055 : 0.085);
  const inner = (x: number, y: number, z: number) => { const e = outer(x, y, z), body = ramp(1.5, 1.2, y) * ramp(-0.5, -0.2, x); return e + thick(x, y) + (e > -0.25 ? 0.024 * Math.sin(outer(x, y, 0) * 46 + 1.5 * Math.sin(y * 5)) * body * ramp(0.1, -0.2, z) : 0); };
  const tract = b.add((p) => (p.y > 1.25 && p.x < 0.35 ? "Esôfago" : p.x > -0.48 ? "Estômago" : p.x > -0.78 && p.y > -0.6 ? "Piloro" : "Duodeno"), carve({ body: (x, y, z) => { const e = outer(x, y, z); return Math.max(e, -inner(x, y, z), y - 3.05, -1.2 - y); }, min: [-1.45, -1.3, -0.62], max: [1.22, 3.12, 0.2], cell: 0.038, cut: CUT, shade: 0.5, paint: paint((p) => outer(p.x, p.y, p.z), 0.085, 0.35) }), "#ffffff", { both: true, bump: 0.3 });
  const line = curve([...eso.slice(0, 3), [0.18, 1.12, 0], ...sac.slice(0, 4), ...out], 220), soft = new Soft(tract, line);
  const room = line.map((p) => Math.max(0.04, -inner(p.x, p.y, 0))), place = (x: number, y: number) => { let best = 0; line.forEach((p, i) => { if (Math.hypot(p.x - x, p.y - y) < Math.hypot(line[best].x - x, line[best].y - y)) best = i; }); return best / 220; };
  const door = place(0.2, 1.1), body = place(0.6, 0.35), pylorus = place(-0.62, -0.28);
  const food = b.many("Alimento", lump([1, 1, 1], 0.16, 14, 2), "#e2b25c", 90), chyme = b.many("Quimo", lump([1, 1, 1], 0.14, 10, 4), "#d39d4a", 150), juice = b.many("Suco gástrico", new T.SphereGeometry(1, 9, 7), "#bfe6ff", 60, { glow: 0.35, rough: 0.3 });
  const mixers = Array.from({ length: 80 }, () => ({ u: mix(body - 0.03, pylorus - 0.05, rnd() ** 1.1), r: Math.sqrt(rnd()) * 0.8, a: rnd() * TAU, s: 0.035 + rnd() * 0.04, k: rnd() }));

  // 3. Delgado: anéis que apertam em lugares alternados, vilos, bile e suco do pâncreas.
  const small: P3[] = [[-1.14, -1.2, 0], [-1.32, -1.75, 0], [-1.08, -2.32, 0], [-0.4, -2.56, 0], [0.5, -2.46, 0], [1.4, -2.55, 0], [2.4, -2.48, 0]], wide = [0.21, 0.26, 0.36, 0.42, 0.42, 0.42, 0.42];
  const bowel = (x: number, y: number, z: number) => pipe(x, y, z, small, wide, 0.12), ducts = (x: number, y: number, z: number) => Math.min(pipe(x, y, z, [[-1.98, -1.3, 0], [-1.7, -1.62, 0], [-1.42, -1.8, 0]], 0.05), pipe(x, y, z, [[-2.05, -1.98, 0], [-1.75, -1.92, 0], [-1.42, -1.84, 0]], 0.045));
  const lumen = (x: number, y: number, z: number) => bowel(x, y, z) + 0.075 + 0.02 * Math.sin(x * 17) * ramp(-1.2, -0.7, x);
  const ductSkin = new T.Color("#6f9a4a"), ductPale = new T.Color("#dcb77a");
  const gutTube = b.add((p) => (ducts(p.x, p.y, p.z) < 0.05 && p.x < -1.5 ? (p.y > -1.8 ? "Canal da bile" : "Canal do pâncreas") : p.y > -2 && p.x < -1 ? "Duodeno" : "Intestino delgado"), carve({
    body: (x, y, z) => { const e = bowel(x, y, z), t = ducts(x, y, z); return Math.max(Math.min(e, t - 0.06), -Math.min(lumen(x, y, z), t), y + 1.2, x - 2.3); }, min: [-2.15, -3.1, -0.55], max: [2.4, -1.12, 0.2], cell: 0.04, cut: CUT, shade: 0.45,
    paint: (p, zone, c) => { const e = bowel(p.x, p.y, p.z); if (e > 0.004) c.copy(p.y > -1.8 ? ductSkin : ductPale); else paint((x) => bowel(x.x, x.y, x.z), 0.075, 0.2)(p, zone, c); },
  }), "#ffffff", { both: true, bump: 0.3 });
  const run = curve(small, 200), flex = new Soft(gutTube, run), space = run.map((p) => Math.max(0.06, -lumen(p.x, p.y, 0)));
  const hairG = new T.CapsuleGeometry(0.019, 0.085, 2, 6), villi = b.many("Vilos", hairG, "#f4b3a2", 620, { glow: 0.02 }), hairs = Array.from({ length: 600 }, (_, i) => ({ u: mix(0.3, 0.975, (i + rnd() * 0.8) / 600), a: Math.PI * (0.5 + ((i * 0.618034) % 1)) }));
  const ringA = [0.44, 0.6, 0.76, 0.92], ringB = [0.52, 0.68, 0.84], bits = Array.from({ length: 84 }, () => ({ u: mix(0.3, 0.97, rnd()), r: Math.sqrt(rnd()) * 0.62, a: rnd() * TAU, s: 0.032 + rnd() * 0.032, k: rnd() }));
  const gather = (u: number, a: number, c: number) => { let k = u; for (const x of ringA) { const e = (u - x) / 0.045; k += a * 0.034 * e * Math.exp(-e * e); } for (const x of ringB) { const e = (u - x) / 0.045; k += c * 0.034 * e * Math.exp(-e * e); } return k; };
  const vein = curve([[-0.75, -3.3, 0.02], [0.2, -3.2, 0.02], [1.2, -3.3, 0.02], [2.25, -3.22, 0.02]], 80);
  b.tube("Vaso de sangue", vein, { radius: () => 0.1, wall: 0.025, open: () => 0.95 }, { fora: "#c7423d", corte: "#f0a090", dentro: "#8f2b2c" }, { sides: 14 });
  const cells = b.many("Sangue", new T.SphereGeometry(1, 9, 6).scale(1, 0.45, 1), "#ff5a4c", 26), feed = b.many("Nutrientes", new T.IcosahedronGeometry(1, 1), "#ffe169", 90, { glow: 0.6 }), bile = b.many("Bile", new T.SphereGeometry(1, 9, 7), "#8fd14f", 26, { glow: 0.45 }), enzyme = b.many("Suco do pâncreas", new T.SphereGeometry(1, 9, 7), "#fff0b8", 26, { glow: 0.45 });
  const bileWay = curve([[-1.98, -1.3, 0.03], [-1.7, -1.62, 0.03], [-1.42, -1.82, 0.03], [-1.2, -2.05, 0.03], [-0.95, -2.4, 0.03]], 40), juiceWay = curve([[-2.05, -1.98, 0.03], [-1.75, -1.92, 0.03], [-1.42, -1.86, 0.03], [-1.22, -2.12, 0.03], [-0.9, -2.5, 0.03]], 40);

  // 4. Cólon com as saculações; a água sai pela parede e uma onda forte empurra o que sobra.
  const big: P3[] = [[3.42, -1.75, 0], [3.4, -0.9, 0], [3.42, 0, 0], [3.5, 0.72, 0], [3.95, 1.1, 0], [4.45, 0.98, 0], [4.95, 1.12, 0], [5.4, 0.8, 0], [5.48, 0.1, 0], [5.46, -0.7, 0], [5.3, -1.22, 0], [4.85, -1.42, 0], [4.5, -1.68, 0], [4.42, -2.35, 0]], where = alongPath(big);
  const sacs = (u: number) => 0.2 + 0.125 * Math.abs(Math.sin(u * 21 * Math.PI * 0.5)) ** 0.7 * (1 - ramp(0.82, 0.9, u)) + 0.04 * ramp(0.84, 0.92, u);
  const colon = (x: number, y: number, z: number) => { const n = where(x, y, z); return (n.d - sacs(n.u)) * 0.85; }, ileum = (x: number, y: number, z: number) => pipe(x, y, z, [[2.5, -1.3, 0], [3.0, -1.3, 0], [3.4, -1.25, 0]], 0.12);
  const whole = (x: number, y: number, z: number) => smin(colon(x, y, z), ileum(x, y, z), 0.05), coat = 0.06;
  const colonMesh = b.add((p) => (p.x < 3.08 ? "Íleo" : p.y < -1.5 && p.x > 4.1 ? "Reto" : "Intestino grosso"), carve({ body: (x, y, z) => { const e = whole(x, y, z); return Math.max(e, -(e + coat), 2.8 - x, -2.28 - y); }, min: [2.7, -2.36, -0.45], max: [5.95, 1.55, 0.2], cell: 0.042, cut: CUT, shade: 0.5, paint: paint((p) => whole(p.x, p.y, p.z), coat, 0.2) }), "#ffffff", { both: true, bump: 0.3 });
  const tour = curve(big, 220), push = new Soft(colonMesh, tour);
  const wet = b.many("Resto líquido", lump([1, 1, 1], 0.12, 10, 5), "#c08a45", 70), firm = b.many("Fezes", lump([1, 1, 1], 0.18, 12, 6), "#7c4d26", 80), water = b.many("Água", new T.SphereGeometry(1, 9, 7), "#7cc8ff", 70, { glow: 0.45, rough: 0.3 });
  const load = Array.from({ length: 120 }, (_, i) => ({ u: (i + rnd()) / 120, r: Math.sqrt(rnd()) * 0.62, a: rnd() * TAU, k: rnd() }));

  const down = b.arrow("Sentido do alimento", [[0.42, 2.75, 0.2], [0.42, 2.4, 0.22], [0.42, 1.95, 0.2]], "#ffe3a3", 0.04), pinch = [-1, 1].map((s) => b.arrow("O músculo aperta", [[s * 0.62, 0, 0.12], [s * 0.45, 0, 0.12], [s * 0.2, 0, 0.12]], "#ff9f7a", 0.036));
  const knead = [b.arrow("O estômago amassa", [[1.42, 0.2, 0.15], [1.3, 0.16, 0.18], [1.08, 0.1, 0.15]], "#ff9f7a", 0.042), b.arrow("O estômago amassa", [[0.32, -1.12, 0.15], [0.3, -0.98, 0.18], [0.24, -0.76, 0.15]], "#ff9f7a", 0.042)], leave = b.arrow("O quimo sai", [[-0.42, 0.06, 0.2], [-0.66, 0.1, 0.24], [-0.96, -0.02, 0.2]], "#ffe3a3", 0.036);
  const squeeze = ringA.slice(0, 4).map((u) => { along(run, u, v); return b.arrow("Anel que aperta", [[v.x, v.y + 0.78, 0.12], [v.x, v.y + 0.62, 0.14], [v.x, v.y + 0.36, 0.12]], "#ff9f7a", 0.034); }), absorb = [0.0, 1.0, 1.9].map((x) => b.arrow("Nutrientes vão para o sangue", [[x, -2.86, 0.2], [x, -3.0, 0.22], [x, -3.2, 0.18]], "#ffe169", 0.03));
  const dry = [[3.05, -0.35, -1, 0], [3.1, 0.45, -1, 0.1], [4.42, 1.36, 0, 1]].map(([x, y, i, j]) => b.arrow("A água volta para o corpo", [[x, y, 0.15], [x + i * 0.16, y + j * 0.16, 0.18], [x + i * 0.36, y + j * 0.36, 0.15]], "#8fd0ff", 0.038)), mass = b.arrow("Movimento de massa", [[5.08, 0.35, 0.2], [5.06, -0.2, 0.22], [5.0, -0.82, 0.2]], "#ffe3a3", 0.045);

  const bite = new T.Vector3(), grip = new T.Vector3(), site = new T.Vector3(), wave = new T.Vector3();
  b.mark("Esôfago", [0.13, 2.86, CUT], [0], "right");
  b.mark("Músculo aperta atrás", grip, [0], "left");
  b.mark("Alimento", bite, [0], "right");
  b.mark("Relaxa na frente", site, [0], "left");
  b.mark("Estômago", [0.98, 0.8, CUT], [0, 1], "right");
  b.mark("Suco gástrico", [0.72, 0.62, CUT], [1], "right");
  b.mark("Quimo", [0.3, -0.2, 0.1], [1], "right");
  b.mark("Piloro", [-0.62, -0.17, CUT], [1], "left");
  b.mark("Duodeno", [-1.14, -0.72, CUT], [1], "left");
  b.mark("Dobras do estômago", [0.42, 0.95, -0.2], [1], "left");
  b.mark("Bile", [-1.75, -1.56, 0.05], [2], "left");
  b.mark("Suco do pâncreas", [-1.8, -1.93, 0.05], [2], "left");
  along(run, ringA[1], v); b.mark("Anel que aperta", [v.x, v.y + 0.2, CUT], [2], "right");
  b.mark("Vilos", [1.0, -2.78, 0.0], [2], "right");
  b.mark("Sangue leva os nutrientes", [0.4, -3.2, 0.1], [2], "right");
  b.mark("Quimo", [-0.45, -2.5, 0.06], [2], "left");
  b.mark("Chega do delgado", [2.95, -1.36, CUT], [3], "left");
  b.mark("Água volta para o corpo", [2.92, 0.47, 0.18], [3], "left");
  b.mark("Cólon", [4.45, 1.2, CUT], [3], "left");
  b.mark("Onda forte empurra", wave, [3], "right");
  b.mark("Fezes", [5.42, -0.85, 0.1], [3], "right");
  b.mark("Reto", [4.66, -1.98, CUT], [3], "right");

  const put = (flow: { put(p: T.Vector3, r: number, q?: T.Quaternion): void }, path: T.Vector3[], hall: number[], s: Soft, u: number, r: number, a: number, size: number, turn: number) => {
    const k = clamp(u) * (path.length - 1), i = Math.min(path.length - 2, Math.floor(k)), p = path[i], n = path[i + 1], free = Math.max(0.012, hall[i] * s.scale[i] - size * 0.7), l = Math.hypot(n.x - p.x, n.y - p.y) || 1, side = Math.cos(a) * r * free;
    along(path, clamp(u), v);
    v.x += (-(n.y - p.y) / l) * side; v.y += ((n.x - p.x) / l) * side; v.z = -Math.abs(Math.sin(a)) * r * free * 0.8 + 0.02;
    flow.put(v, Math.min(size, hall[i] * s.scale[i] * 0.8), q.setFromAxisAngle(spin, turn));
  };
  const bump = (x: number, w0: number) => Math.exp(-((x / w0) ** 2));
  let shown = -1;
  b.update = (t, step, level) => {
    // Ao trocar de etapa, os órgãos que saem de cena voltam ao repouso.
    if (step !== shown) { shown = step; for (const s of [soft, flex, push]) s.set(() => 1); }
    const u = t * 4 - step, on = (s: number) => (step === s ? during(0.08, 0.97, u, 0.14) : 0), force = 0.55 + 0.45 * level;
    food.start(); chyme.start(); juice.start(); villi.start(); cells.start(); feed.start(); bile.start(); enzyme.start(); wet.start(); firm.start(); water.start();
    // O bolo desce com a onda logo atrás dele.
    const bolus = step === 0 ? mix(0.02, door + 0.05, u ** 0.9) : 9, beat = (t * 8) % 1;
    if (step < 2) {
      soft.set((x) => {
        let s = 1;
        if (step === 0) s += (0.16 * bump(x - bolus, 0.022) - 0.62 * force * bump(x - bolus + 0.052, 0.018)) * (1 - ramp(door - 0.02, door + 0.02, x));
        else for (const j of [0, 0.5]) { const c = mix(body - 0.05, pylorus - 0.02, (beat + j) % 1), k = (beat + j) % 1; s -= force * mix(0.1, 0.42, k) * bump(x - c, 0.028) * smooth(k * 6) * smooth((1 - k) * 8); }
        const shut = step === 1 ? 0.55 - 0.45 * during(0.35, 0.95, u, 0.12) : 0.55;
        return s * (1 - shut * bump(x - pylorus, 0.014));
      });
      if (step === 0) for (let k = 0; k < 7; k++) put(food, line, room, soft, bolus + (k % 3) * 0.01 - 0.01, 0.5 * ((k * 0.618) % 1), k * 2.4, 0.062, k * 1.7 + t * 12);
      for (const m of mixers) {
        const swing = 0.022 * Math.sin(t * 50 + m.k * 9), churn = step === 1 ? 1 : 0.25;
        put(m.k > 0.55 ? food : chyme, line, room, soft, m.u + swing * churn, m.r, m.a + t * 22 * churn * (m.k - 0.3), m.s * (step === 1 ? 1 - 0.3 * u : 1), m.k * 9 + t * 18 * churn);
      }
      if (step === 1) {
        for (let k = 0; k < 34; k++) { const f = (t * 9 + k * 0.618) % 1, x = mix(body - 0.06, pylorus - 0.06, (k * 0.7549) % 1); put(juice, line, room, soft, x, 1.05 - 0.75 * f, k * 2.4, 0.022 * smooth(f * 6) * smooth((1 - f) * 5) + 0.001, 0); }
        for (let k = 0; k < 14; k++) { const x = (u - 0.35) * 1.5 - k * 0.055; if (x > 0 && x < 1) put(chyme, line, room, soft, mix(pylorus - 0.03, 0.985, x), 0.6 * ((k * 0.618) % 1), k * 2.1, 0.042, k); }
      }
    }
    if (step === 2) {
      const turn = 0.5 - 0.5 * Math.cos(TAU * (u * 2 + 0.2)), a = turn * force, c = (1 - turn) * force;
      flex.set((x) => { let s = 1; for (const r of ringA) s -= 0.55 * a * bump(x - r, 0.02); for (const r of ringB) s -= 0.55 * c * bump(x - r, 0.02); return s; });
      for (const m of bits) put(m.k > 0.75 ? food : chyme, run, space, flex, gather(m.u, a, c), m.r, m.a + t * 20 * (m.k - 0.4), m.s, m.k * 8 + t * 20);
      for (const h of hairs) {
        const k = h.u * 200, i = Math.min(199, Math.floor(k)), p = run[i], n = run[i + 1], l = Math.hypot(n.x - p.x, n.y - p.y), nx = -(n.y - p.y) / l, ny = (n.x - p.x) / l, r = space[i] * flex.scale[i] - 0.03, up = Math.sin(h.a), back = Math.cos(h.a);
        along(run, h.u, v); v.x += nx * up * r; v.y += ny * up * r; v.z = back * r * 0.86;
        w.set(-nx * up, -ny * up, -back).normalize();
        villi.put(v, 0.9, q.setFromUnitVectors(site.set(0, 1, 0), w));
      }
      for (let k = 0; k < 13; k++) { const x = (t * 6 + k / 13) % 1; along(bileWay, x, v); bile.put(v, 0.036 * smooth(x * 10) * smooth((1 - x) * 4)); along(juiceWay, x, v); enzyme.put(v, 0.034 * smooth(x * 10) * smooth((1 - x) * 4)); }
      // Os nutrientes atravessam a parede de baixo e seguem no sangue.
      for (let k = 0; k < 44; k++) { const f = (t * 7 + k * 0.618) % 1, x = mix(-0.55, 1.75, (k * 0.7549 + 0.1) % 1), go = smooth(f / 0.55), drift = Math.max(0, f - 0.55) * 1.1; v.set(x + drift, mix(-2.62, -3.25, go) + 0.02 * Math.sin(k), 0.1); feed.put(v, 0.027 * smooth(f * 8) * smooth((1 - f) * 8)); }
      for (let k = 0; k < 20; k++) { const x = (t * 3 + k / 20) % 1; along(vein, x, v); v.y += 0.03 * Math.sin(k * 2.4); v.z = 0.0; cells.put(v, 0.05 * smooth(x * 16) * smooth((1 - x) * 16)); }
    }
    if (step === 3) {
      const c = mix(0.52, 0.74, smooth(u * 1.15)), hit = force * during(0.12, 1, u, 0.12);
      push.set((x) => 1 - 0.58 * hit * bump(x - c, 0.05) - 0.05 * Math.sin(x * 60 + t * 40) * (x < 0.5 ? 1 : 0));
      for (const m of load) {
        let x = m.u < 0.5 ? m.u + 0.03 * u : m.u + 0.02 * u;
        if (hit > 0 && x > 0.5 && x < c + 0.07) x = mix(x, c + 0.075 + 0.16 * m.k * (0.4 + 0.6 * u), hit);
        const dryness = ramp(0.2, 0.6, x);
        put(dryness > 0.5 ? firm : wet, tour, hallway, push, x, m.r, m.a, mix(0.05, 0.095, dryness), m.k * 9);
      }
      for (let k = 0; k < 60; k++) { const f = (t * 8 + k * 0.618) % 1, x = 0.04 + 0.5 * ((k * 0.7549) % 1), i = Math.floor(x * 220), p = tour[i], n = tour[i + 1], l = Math.hypot(n.x - p.x, n.y - p.y), s = k % 2 ? 1 : -1, r = mix(0.1, 0.52, f) * s; v.set(p.x - ((n.y - p.y) / l) * r, p.y + ((n.x - p.x) / l) * r, 0.11); water.put(v, 0.03 * smooth(f * 6) * smooth((1 - f) * 5)); }
      along(tour, c, wave); wave.x += 0.1; wave.z = CUT;
    }
    food.end(); chyme.end(); juice.end(); villi.end(); cells.end(); feed.end(); bile.end(); enzyme.end(); wet.end(); firm.end(); water.end();
    if (step === 0) {
      along(line, bolus, bite); bite.z = 0.1; along(line, Math.max(0, bolus - 0.052), grip); grip.x -= 0.08; grip.z = CUT; along(line, Math.min(door, bolus + 0.05), site); site.x -= 0.14; site.z = CUT;
      pinch.forEach((x) => { x.mesh.position.y = grip.y; x.mesh.position.x = grip.x + 0.08; });
    }
    light(tract, step === 1 ? 0.22 : 0, "#ff9a7a");
    down.show(on(0)); pinch.forEach((x) => x.show(on(0) * (1 - ramp(0.85, 0.95, u))));
    knead.forEach((x) => x.show(on(1))); leave.show(on(1));
    squeeze.forEach((x) => x.show(step === 2 ? Math.min(on(2), 0.5 - 0.5 * Math.cos(TAU * (u * 2 + 0.2))) : 0)); absorb.forEach((x) => x.show(on(2)));
    dry.forEach((x) => x.show(on(3))); mass.show(on(3));
  };
  const hallway = tour.map((_, i) => sacs(i / 220) - coat);
  return b;
}
