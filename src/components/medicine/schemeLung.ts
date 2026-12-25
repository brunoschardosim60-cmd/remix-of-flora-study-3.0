import * as T from "three";
import { Bench, TAU, along, carve, clamp, curve, during, egg, light, mix, ramp, random, rod, smax, smin, smooth, type P3 } from "./schemeKit";

/** Tórax em corte com o diafragma e, na ponta de um bronquíolo, um saco de alvéolos com os capilares em volta. */
const CUT = 0.1;
/** Quanto ar há nos pulmões, de 0 a 1: enche nas duas primeiras etapas e esvazia nas duas últimas. */
export const breath = (t: number) => (t < 0.5 ? smooth(t / 0.46) : 1 - smooth((t - 0.5) / 0.46));
export function lungScheme() {
  const b = new Bench(), rnd = random(17), v = new T.Vector3(), w = new T.Vector3(), n = new T.Vector3(), q = new T.Quaternion();
  const SAC: P3 = [1.0, -0.52, 0.24], S = 0.17;
  // O saco desce com o pulmão cheio: o enquadramento e os nomes dele vão junto.
  const here: [number, number, number] = [...SAC], pinned: { at: T.Vector3; x: number; y: number; z: number }[] = [];
  b.frames = [{ at: [0, 0.1, 0], half: [1.65, 1.85] }, { at: here, half: [0.31, 0.3] }, { at: [0, 0.1, 0], half: [1.65, 1.85] }, { at: here, half: [0.31, 0.3] }];
  // Pulmões em corte: o direito (à esquerda da tela) com dois sulcos, o esquerdo com um e com o lugar do coração.
  const right = (x: number, y: number, z: number) => smax(smin(egg(x, y, z, [-0.86, -0.1, -0.12], [0.56, 0.98, 0.56]), egg(x, y, z, [-0.72, 0.62, -0.12], [0.36, 0.5, 0.4]), 0.12), -egg(x, y, z, [-0.72, -1.42, -0.1], [0.75, 0.62, 0.9]), 0.08);
  const left = (x: number, y: number, z: number) => smax(smax(smin(egg(x, y, z, [0.88, -0.1, -0.12], [0.54, 0.98, 0.56]), egg(x, y, z, [0.74, 0.62, -0.12], [0.34, 0.5, 0.4]), 0.12), -egg(x, y, z, [0.8, -1.42, -0.1], [0.75, 0.62, 0.9]), 0.08), -egg(x, y, z, [0.24, -0.42, 0.05], [0.34, 0.42, 0.5]), 0.08);
  const seam = (x: number, y: number) => (x < 0 ? Math.min(Math.abs(y + 0.42 + 0.7 * (x + 0.8)), x < -0.72 ? Math.abs(y - 0.06 + 0.12 * (x + 0.8)) : 9) : Math.abs(y + 0.05 - 0.75 * (x - 0.85)));
  const flesh = new T.Color("#dd9088"), pit = new T.Color("#b76468"), pleura = new T.Color("#f3c4b8"), back = new T.Color("#cf7f7c");
  const lungs = b.add((p) => (p.x < 0 ? "Pulmão direito" : "Pulmão esquerdo"), carve({
    body: (x, y, z) => smax(Math.min(right(x, y, z), left(x, y, z)), 0.018 - seam(x, y), 0.012) , min: [-1.55, -1.1, -0.75], max: [1.55, 1.18, 0.2], cell: 0.052, cut: CUT, shade: 0.45,
    paint: (p, zone, c) => { const d = Math.min(right(p.x, p.y, 0), left(p.x, p.y, 0)); if (zone === "corte") { c.copy(flesh).lerp(pit, clamp(0.5 + 0.9 * Math.sin(p.x * 41 + 3 * Math.sin(p.y * 13)) * Math.sin(p.y * 37 + 2 * Math.sin(p.x * 11))) * 0.75); if (d > -0.05) c.copy(pleura); } else c.copy(back); },
  }), "#ffffff", { bump: 0.35 });
  const at = lungs.geometry.attributes.position as T.BufferAttribute, rest = Float32Array.from(at.array), HUB: P3 = [0.34, 0.42, -0.1];
  /** Para onde um ponto do pulmão vai quando ele enche: para baixo, para os lados e para a frente. */
  const swell = (x: number, y: number, z: number, out: T.Vector3) => { const s = x < 0 ? -1 : 1; return out.set((x - s * HUB[0]) * 0.12, (y - 0.75) * 0.19, z > CUT - 0.01 ? 0 : (z + 0.1) * 0.12); };
  // Traqueia com os anéis de cartilagem e a árvore de brônquios, em relevo na face cortada.
  const windpipe = curve([[0, 1.95, 0.08], [0, 1.4, 0.08], [0, 0.78, 0.08]], 60), air = { fora: "#e8c6a8", corte: "#fbe7d2", dentro: "#d59b8b" };
  b.tube("Traqueia", windpipe, { radius: () => 0.115, wall: 0.028, open: (u) => 0.95 * ramp(0.35, 0.6, u) }, air, { sides: 18 });
  for (let i = 0; i < 9; i++) { const y = 1.86 - i * 0.12; b.tube("Cartilagem da traqueia", curve(Array.from({ length: 12 }, (_, k): P3 => { const lim = i > 4 ? 0.98 : 0.02, a = lim + (k / 11) * (TAU - 2 * lim); return [Math.sin(a) * 0.15, y, 0.08 + Math.cos(a) * 0.15]; }), 26), { radius: () => 0.026 }, { fora: "#f4e6cf" }, { sides: 7 }); }
  const trees: { path: T.Vector3[]; rest: T.Vector3[]; r: number; sweep: { update: () => void } }[] = [], routes: P3[][] = [];
  const twig = (pts: P3[], r0: number, r1: number) => { const path = curve(pts, Math.max(10, Math.round(r0 * 260))), sweep = b.tube("Brônquios", path, { radius: (u) => mix(r0, r1, u) }, { fora: "#efd2b6" }, { sides: r0 > 0.05 ? 12 : 7, bump: 0.05 }); trees.push({ path, rest: path.map((p) => p.clone()), r: r0, sweep }); };
  for (const s of [-1, 1]) {
    const k = s < 0 ? 1 : 0.96, root: P3 = [s * 0.4, 0.42 + (s > 0 ? -0.04 : 0), 0.1];
    twig([[0, 0.82, 0.08], [s * 0.17, 0.62, 0.09], root], 0.1, 0.075);
    const stems: P3[][] = [[root, [s * 0.58, 0.62, 0.1], [s * 0.72, 0.86, 0.1]], [root, [s * 0.68, 0.3, 0.11], [s * 1.02 * k, 0.26, 0.11]], [root, [s * 0.62, 0.05, 0.11], [s * 0.9, -0.32, 0.11]]];
    if (s > 0) stems[2] = [root, [0.66, 0.1, 0.11], [0.92, -0.26, 0.11]];
    stems.forEach((stem, i) => {
      twig(stem, 0.058, 0.04);
      const end = stem[2], base = [Math.PI / 2 - s * 0.25, s > 0 ? 0.1 : Math.PI - 0.1, -Math.PI / 2 + s * 0.35][i];
      for (const f of [-0.75, 0, 0.7]) {
        const a = base + f, l = 0.24, m: P3 = [end[0] + Math.cos(a) * l, end[1] + Math.sin(a) * l, 0.11];
        if (s > 0 && i === 2 && f === 0) { twig([end, [0.98, -0.35, 0.14], [SAC[0], SAC[1] + S * 0.62, SAC[2]]], 0.036, 0.016); routes.push([[0, 1.95, 0.12], [0, 0.85, 0.12], [0.17, 0.62, 0.14], root, ...stem.slice(1), [0.98, -0.35, 0.17], [SAC[0], SAC[1] + S * 0.4, SAC[2]]]); continue; }
        if (Math.min(right(m[0], m[1], 0), left(m[0], m[1], 0)) > -0.05) continue;
        twig([end, [end[0] + Math.cos(a - 0.2) * l * 0.5, end[1] + Math.sin(a - 0.2) * l * 0.5, 0.115], m], 0.034, 0.02);
        routes.push([[0, 1.95, 0.12], [0, 0.85, 0.12], [s * 0.17, 0.62, 0.14], root, ...stem.slice(1), m]);
        for (const g of [-0.6, 0.55]) { const e: P3 = [m[0] + Math.cos(a + g) * 0.15, m[1] + Math.sin(a + g) * 0.15, 0.108]; if (Math.min(right(e[0], e[1], 0), left(e[0], e[1], 0)) < -0.03) twig([m, [(m[0] + e[0]) / 2, (m[1] + e[1]) / 2, 0.112], e], 0.019, 0.01); }
      }
    });
  }
  // Costelas cortadas dos lados e o diafragma, uma cúpula que achata quando contrai.
  const ribs = [0, 1, 2, 3, 4, 5].flatMap((i) => [-1, 1].map((s) => { const y = 0.98 - i * 0.37, wide = [1.12, 1.4, 1.56, 1.64, 1.66, 1.62][i], g = new T.Group(); b.root.add(g); b.tube("Costela", curve([[s * wide, y, 0.12], [s * wide * 0.97, y + 0.06, -0.35], [s * wide * 0.72, y + 0.16, -0.78], [s * 0.2, y + 0.24, -0.95]], 26), { radius: () => 0.07 }, { fora: "#e9dcc0" }, { sides: 10, parent: g }); const core = b.add("Costela", new T.SphereGeometry(0.052, 12, 8), "#c98f77", { parent: g }); core.position.set(s * wide, y - 0.004, 0.172); core.scale.z = 0.3; return { g, s, i }; }));
  b.tube("Coluna", curve([[0, 1.6, -0.95], [0, 0, -0.9], [0, -1.7, -0.95]], 40), { radius: (u) => 0.16 + 0.025 * Math.sin(u * 60) }, { fora: "#cdbfa6" }, { sides: 12 });
  const NX = 44, NZ = 9, muscle = new T.BufferGeometry(), dome = new Float32Array((NX + 1) * (NZ + 1) * 2 * 3), idx: number[] = [], shade = new Float32Array(dome.length), row = NX + 1, sheet = row * (NZ + 1), ca = new T.Color("#b8443f"), cb = new T.Color("#e9c9b0");
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const k = j * row + i, mid = Math.abs(i / NX - 0.5) * 2, c = new T.Color().copy(cb).lerp(ca, ramp(0.2, 0.55, mid)).multiplyScalar(0.94 + 0.06 * Math.sin(i * 2.4)); for (const o of [0, sheet]) shade.set([c.r, c.g, c.b], (k + o) * 3); if (i < NX && j < NZ) { const a = k, d = k + row; idx.push(a, a + 1, d, a + 1, d + 1, d, a + sheet, d + sheet, a + 1 + sheet, a + 1 + sheet, d + sheet, d + 1 + sheet); } if (i < NX && j === 0) idx.push(k, k + sheet, k + 1, k + 1, k + sheet, k + 1 + sheet); }
  muscle.setAttribute("position", new T.BufferAttribute(dome, 3)); muscle.setAttribute("color", new T.BufferAttribute(shade, 3)); muscle.setIndex(idx);
  const diaphragm = b.add("Diafragma", muscle, "#ffffff", { both: true, bump: 0.2 });
  const roof = (x: number, a: number) => { const u = Math.min(1, Math.abs(x) / 1.62), top = 0.66 * (1 - u * u) ** 0.8 - 0.13 * Math.exp(-((x / 0.3) ** 2)); return -1.62 + top * mix(1, 0.55, a) - 0.05 * a * (1 - u); };
  const domeTop = new T.Vector3(), lungEdge = new T.Vector3();

  // O saco de alvéolos, muito ampliado, com a parede fina e os capilares em volta. Montado grande e posto pequeno na ponta do bronquíolo.
  const sac = new T.Group();
  sac.position.set(...SAC); sac.scale.setScalar(S);
  b.root.add(sac);
  const cups: P3[] = [[0, 0.32, 0], [0.72, 0.36, 0.02], [-0.72, 0.34, 0.02], [0.92, -0.36, 0], [-0.92, -0.38, 0], [0.42, -0.98, 0.02], [-0.42, -0.98, 0.02], [0.02, -0.34, 0], [0.4, -0.2, -0.6], [-0.42, -0.24, -0.6], [0, -0.75, -0.55], [0.02, 0.62, -0.5]], size = [0.3, 0.46, 0.46, 0.46, 0.46, 0.47, 0.47, 0.5, 0.46, 0.46, 0.46, 0.42];
  const hollow = (x: number, y: number, z: number) => { let d = rod(x, y, z, [0, 1.7, 0], [0, 0.1, 0], 0.17, 0.3); cups.forEach((c, i) => (d = i === 7 || i === 0 ? smin(d, Math.sqrt((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2) - size[i], 0.06) : smin(d, Math.sqrt((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2) - size[i], 0.045))); return d; };
  const thinIn = new T.Color("#f2b9ac"), thinOut = new T.Color("#d98a84"), thinCut = new T.Color("#ffe1d2");
  const cluster = b.add((p) => (p.y > 0.9 ? "Bronquíolo" : "Alvéolo"), carve({
    body: (x, y, z) => { const d = hollow(x, y, z); return Math.max(d - 0.05, -(d + 0.025)); }, min: [-1.5, -1.55, -1.15], max: [1.5, 1.62, 0.2], cell: 0.062, cut: 0.1, shade: 0.5,
    paint: (p, zone, c) => c.copy(zone === "corte" ? thinCut : hollow(p.x, p.y, p.z) < 0.02 ? thinIn : thinOut),
  }), "#ffffff", { parent: sac, both: true });
  const cat = cluster.geometry.attributes.position as T.BufferAttribute, crest = Float32Array.from(cat.array);
  const bulge = (x: number, y: number, out: T.Vector3) => out.set(x * 0.2, (y - 1) * 0.16, 0).multiplyScalar(1 - ramp(0.7, 1.3, y));
  // Capilar que passa rente aos alvéolos: chega azul e sai vermelho.
  const loop = curve([[-1.75, 0.9, 0.12], [-1.28, 0.62, 0.12], [-1.5, -0.32, 0.12], [-1.28, -0.98, 0.12], [-0.75, -1.56, 0.12], [0, -1.42, 0.12], [0.75, -1.56, 0.12], [1.28, -0.98, 0.12], [1.5, -0.32, 0.12], [1.28, 0.62, 0.12], [1.75, 0.9, 0.12]], 150), loopRest = loop.map((p) => p.clone());
  const deep = new T.Color("#5470c4"), bright = new T.Color("#d8443d"), vessel = b.tube("Capilar", loop, { radius: () => 0.088, wall: 0.022, open: () => 0.95 }, { fora: "#ffffff", corte: "#ffffff", dentro: "#ffffff" }, { sides: 12, parent: sac, tint: (u, zone, c) => { c.copy(deep).lerp(bright, ramp(0.25, 0.6, u)); if (zone === "corte") c.lerp(thinCut, 0.55); else if (zone === "dentro") c.multiplyScalar(0.8); } });
  const disc = new T.LatheGeometry([[0, -0.16], [0.6, -0.3], [1, 0], [0.6, 0.3], [0, 0.16]].map(([x, y]) => new T.Vector2(x, y)), 9), poor = b.many("Hemácia", disc, "#5a8be6", 24, { glow: 0.3 }), rich = b.many("Hemácia", disc.clone(), "#ff5548", 24, { glow: 0.3 }), o2 = b.many("Ar", new T.SphereGeometry(1, 7, 5), "#c9f1ff", 135, { glow: 0.5 }), co2 = b.many("Gás carbônico", new T.SphereGeometry(1, 7, 5), "#c5a6f2", 12, { glow: 0.45 }), breeze = b.many("Ar", new T.SphereGeometry(1, 7, 5), "#c9f1ff", 150, { glow: 0.5 });
  for (const f of [poor, rich, o2, co2]) sac.add(f.mesh);
  const ways = routes.map((p) => curve(p, 60)), free = Array.from({ length: 95 }, () => { for (let k = 0; k < 300; k++) { v.set((rnd() - 0.5) * 2.7, mix(-1.45, 0.75, rnd()), (rnd() - 0.6) * 0.35); if (hollow(v.x, v.y, v.z) < -0.09) return v.clone(); } return v.clone(); });
  const cross = Array.from({ length: 14 }, (_, k) => ({ u: 0.16 + (k / 14) * 0.68, lag: rnd() }));

  const down = [-0.8, 0.8].map((x) => b.arrow("O diafragma desce", [[x, -0.98, 0.42], [x, -1.2, 0.44], [x, -1.5, 0.42]], "#ffe3a3", 0.05)), widen = [-1, 1].map((s) => b.arrow("O peito aumenta", [[s * 1.42, -0.1, 0.42], [s * 1.6, -0.08, 0.42], [s * 1.86, -0.04, 0.4]], "#ffe3a3", 0.045));
  const lift = [-0.8, 0.8].map((x) => b.arrow("O diafragma sobe", [[x, -1.72, 0.42], [x, -1.48, 0.44], [x, -1.2, 0.42]], "#a9e6c9", 0.05)), exhale = b.arrow("O ar sai", [[0, 1.2, 0.34], [0, 1.6, 0.36], [0, 2.05, 0.34]], "#c9f1ff", 0.055);
  const enter = b.arrow("O ar entra", [[0, 1.5, 0.3], [0, 1.0, 0.34], [0, 0.42, 0.32]], "#c9f1ff", 0.075), pass = [[1.12, -1.12, 1], [-1.14, -1.1, -1], [1.2, 0.2, 1]].map(([x, y, s]) => b.arrow("Oxigênio passa ao sangue", [[x - s * 0.3, y + (y < 0 ? 0.25 : 0), 0.3], [x - s * 0.12, y + (y < 0 ? 0.12 : 0.02), 0.36], [x + s * 0.12, y, 0.3]], "#ff9d8c", 0.045));
  sac.add(enter.mesh, ...pass.map((p) => p.mesh));
  const spot = (x: number, y: number, z = 0.12) => { const at = new T.Vector3(); pinned.push({ at, x, y, z }); return at; };
  b.mark("Traqueia", [0.1, 1.25, 0.2], [0, 2], "right");
  b.mark("Brônquios", [-0.3, 0.52, 0.18], [0, 2], "left");
  b.mark("Pulmão direito", [-1.05, -0.05, 0.12], [0, 2]);
  b.mark("Pulmão esquerdo", lungEdge, [0, 2], "right");
  b.mark("Costelas", [-1.52, 0.24, 0.16], [0, 2], "left");
  b.mark("Diafragma", domeTop, [0], "right");
  b.mark("Diafragma relaxado", domeTop, [2], "right");
  b.mark("Alvéolo", spot(-0.85, -0.45), [1, 3], "left");
  b.mark("Alvéolo mais vazio", spot(0.85, -0.42), [3], "right");
  b.mark("Bronquíolo", spot(0.2, 1.1), [1, 3], "right");
  b.mark("Sangue pobre em oxigênio", spot(-1.38, 0.3), [1], "left");
  b.mark("Sangue rico em oxigênio", spot(1.38, 0.3), [1], "right");
  b.mark("Oxigênio passa ao sangue", spot(1.1, -1.05, 0.3), [1], "right");
  b.mark("Ar que sempre sobra", spot(0.02, -0.42), [3], "left");

  let seen = -1;
  b.update = (t, step, level) => {
    const u = t * 4 - step, on = (s: number) => (step === s ? during(0.08, 0.97, u, 0.14) : 0), a = breath(t) * (0.35 + 0.65 * level), whole = step % 2 === 0 || u < 0.3;
    if (Math.abs(a - seen) > 0.0008) {
      seen = a;
      const p = at.array as Float32Array;
      for (let i = 0; i < p.length; i += 3) { swell(rest[i], rest[i + 1], rest[i + 2], w); p[i] = rest[i] + w.x * a; p[i + 1] = rest[i + 1] + w.y * a; p[i + 2] = rest[i + 2] + w.z * a; }
      at.needsUpdate = true;
      for (const tr of trees) { tr.path.forEach((x, i) => { const r = tr.rest[i]; swell(r.x, r.y, 9, w); x.copy(r).addScaledVector(w, a * ramp(0.1, 0.4, Math.abs(r.x))); }); tr.sweep.update(); }
      swell(SAC[0], SAC[1], 9, w); sac.position.set(SAC[0] + w.x * a, SAC[1] + w.y * a, SAC[2]).toArray(here);
      for (const s of pinned) s.at.set(s.x, s.y, s.z).multiplyScalar(S).add(sac.position);
      for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const x = (i / NX - 0.5) * 2 * (1.62 + 0.05 * a), z = 0.12 - (j / NZ) * 1.0, y = roof(x, a) - 0.35 * (j / NZ) ** 2 * (1 - a * 0.4), k = (j * row + i) * 3; dome[k] = x; dome[k + 1] = y; dome[k + 2] = z; dome[k + sheet * 3] = x; dome[k + sheet * 3 + 1] = y - 0.075; dome[k + sheet * 3 + 2] = z; }
      muscle.attributes.position.needsUpdate = true;
      muscle.computeVertexNormals();
      domeTop.set(0.72, roof(0.72, a) - 0.03, 0.13);
      swell(1.1, -0.72, 9, w); lungEdge.set(1.1 + w.x * a, -0.72 + w.y * a, 0.12);
      for (const { g, s, i } of ribs) g.position.set(s * 0.07 * a * (0.5 + i * 0.1), 0.05 * a, 0);
      const c = cat.array as Float32Array;
      for (let i = 0; i < c.length; i += 3) { bulge(crest[i], crest[i + 1], w); c[i] = crest[i] + w.x * (a - 0.35); c[i + 1] = crest[i + 1] + w.y * (a - 0.35); }
      cat.needsUpdate = true;
      loop.forEach((x, i) => { bulge(loopRest[i].x, loopRest[i].y, w); x.copy(loopRest[i]).addScaledVector(w, a - 0.35); });
      vessel.update();
    }
    const act = t < 0.25 ? ramp(0, 0.05, t) : 1 - ramp(0.4, 0.5, t);
    light(diaphragm, 0.5 * act, "#ff8a5c");
    // Ar no caminho: entra enquanto o pulmão enche, sai enquanto esvazia.
    const go = breath(t);
    breeze.start();
    for (let k = 0; k < 150; k++) { const x = (go * 1.4 + k * 0.618034) % 1; along(ways[k % ways.length], x, v); swell(v.x, v.y, 9, w); v.addScaledVector(w, a * ramp(0.1, 0.4, Math.abs(v.x))); v.x += 0.05 * Math.sin(k * 2.4) * (1 - x * 0.7); v.z += 0.05; breeze.put(v, 0.017 * smooth(x * 12) * smooth((1 - x) * 10) * (whole ? 1 : 0.35)); }
    breeze.end();
    o2.start(); co2.start(); poor.start(); rich.start();
    const many = Math.round(mix(22, 95, a));
    for (let k = 0; k < many; k++) { const p = free[k]; bulge(p.x, p.y, w); v.copy(p).addScaledVector(w, a - 0.35); v.x += 0.03 * Math.sin(t * 60 + k); v.y += 0.03 * Math.cos(t * 50 + k * 1.7); v.z += 0.04; o2.put(v, 0.042); }
    for (let k = 0; k < 20; k++) { const x = (go * 0.8 + k * 0.618) % 1; v.set(0.09 * Math.sin(k * 2.4), mix(1.6, 0.1, x), 0.06); o2.put(v, 0.042 * smooth(x * 9) * smooth((1 - x) * 9)); }
    cross.forEach(({ u: x, lag }, k) => {
      const f = (t * 7 + lag) % 1, i = Math.round(x * 150);
      n.copy(loop[i]); w.set(n.x * 0.62, n.y > 0 ? n.y * 0.7 : n.y * 0.68, 0.16);
      v.copy(w).lerp(n, smooth(f)); v.z = 0.2; o2.put(v, 0.045 * smooth(f * 6) * smooth((1 - f) * 6));
      if (k % 2) { v.copy(n).lerp(w, smooth(f)); v.x += 0.1; v.z = 0.2; co2.put(v, 0.045 * smooth(f * 6) * smooth((1 - f) * 6)); }
    });
    for (let k = 0; k < 30; k++) { const x = (k / 30 + t * 3) % 1; along(loop, x, v); v.z += 0.01; q.setFromAxisAngle(n.set(1, 0.3, 0).normalize(), 0.9 + 0.5 * Math.sin(k * 2.1 + t * 25)); (x < 0.36 ? poor : rich).put(v, 0.075 * smooth(x * 20) * smooth((1 - x) * 20), q); }
    o2.end(); co2.end(); poor.end(); rich.end();
    down.forEach((x) => x.show(on(0))); widen.forEach((x) => x.show(on(0)));
    lift.forEach((x) => x.show(on(2))); exhale.show(on(2));
    enter.show(on(1)); pass.forEach((x) => x.show(on(1)));
  };
  return b;
}
