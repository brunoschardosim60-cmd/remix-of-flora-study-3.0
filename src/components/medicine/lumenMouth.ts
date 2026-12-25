import * as T from "three";
import { mouthKnots, uvulaTip } from "./lumenAirway";
import { lump, mix, painted, sample, sheet, smooth } from "./lumenShapes";

/**
 * Peças da boca, nas coordenadas dela (z para a frente, dentes entre z 2 e z 6,5).
 * Coroas com largura e altura médias de dentes permanentes; a arcada tem cerca de 5,5 cm de largura, como no adulto;
 * o número e a ordem dos dentes, o palato mole e os arcos seguem OpenStax Anatomy and Physiology 2e (23.3).
 */
const rad = Math.PI / 180;

/** Ponto na parede da boca: `z` ao longo dela e `a` o ângulo a partir do teto. */
function wall(z: number, a: number, out = new T.Vector3()) {
  let k = 0;
  while (k < mouthKnots.length - 2 && mouthKnots[k + 1].p[2] > z) k++;
  const from = mouthKnots[k],
    to = mouthKnots[k + 1];
  const u = smooth((z - from.p[2]) / (to.p[2] - from.p[2]));
  const r = mix(from.r, to.r, u),
    high = r * mix(from.aspect ?? 1, to.aspect ?? 1, u);
  const rho = 1 / Math.sqrt((Math.cos(a) / high) ** 2 + (Math.sin(a) / r) ** 2);
  return out.set(rho * Math.sin(a), mix(from.p[1], to.p[1], u) + rho * Math.cos(a), z);
}

/** Altura do céu da boca em cima do ponto (x, z). */
function ceiling(x: number, z: number) {
  const top = wall(z, 0, scratch).y,
    middle = (top + wall(z, Math.PI, scratch).y) / 2,
    side = wall(z, Math.PI / 2, scratch).x;
  return middle + (top - middle) * Math.sqrt(Math.max(0, 1 - (x / side) ** 2));
}
const scratch = new T.Vector3();

// ───────────── Dentes ─────────────

type Kind = "incisivo" | "canino" | "premolar" | "molar";
/** Da linha média para trás: largura, altura e espessura da coroa em cm. */
const crowns: Record<"upper" | "lower", [Kind, number, number, number][]> = {
  upper: [
    ["incisivo", 0.85, 1.02, 0.7],
    ["incisivo", 0.65, 0.9, 0.6],
    ["canino", 0.76, 1.0, 0.78],
    ["premolar", 0.7, 0.84, 0.88],
    ["premolar", 0.68, 0.8, 0.88],
    ["molar", 1.02, 0.75, 1.08],
    ["molar", 0.96, 0.7, 1.05],
    ["molar", 0.86, 0.62, 0.98],
  ],
  lower: [
    ["incisivo", 0.53, 0.88, 0.58],
    ["incisivo", 0.59, 0.9, 0.6],
    ["canino", 0.69, 1.02, 0.74],
    ["premolar", 0.7, 0.86, 0.75],
    ["premolar", 0.71, 0.8, 0.8],
    ["molar", 1.12, 0.75, 1.02],
    ["molar", 1.06, 0.7, 1.0],
    ["molar", 1.0, 0.66, 0.95],
  ],
};
/** Meia largura, profundidade e centro de cada arcada. */
const arch = { upper: { half: 2.72, depth: 4.95 }, lower: { half: 2.6, depth: 4.72 } };
const square = 2.7;
const back = 1.7;
/** Meia abertura entre as arcadas: a mandíbula abre mais na frente. */
const gape = (z: number) => 0.36 + 0.36 * smooth((z - 2) / 4.4);
const level = 0.12;

/** Coroa num cubo de lado 1: colo em y 0, borda em y 1, face de fora em +z. */
function crown(kind: Kind) {
  const broad = kind === "molar" || kind === "premolar",
    power = kind === "molar" ? 3.4 : kind === "premolar" ? 2.7 : 2.4;
  const across = (v: number) => (kind === "incisivo" ? mix(0.42, 0.5, smooth(v / 0.5)) : kind === "canino" ? mix(0.36, 0.5, smooth(v / 0.6)) - 0.05 * smooth((v - 0.7) / 0.3) : mix(0.4, 0.5, smooth(v / 0.5)) - 0.05 * smooth((v - 0.8) / 0.2));
  const outer = (v: number) => (broad ? 0.42 + 0.08 * Math.sin(Math.PI * Math.min(1, v * 1.1)) - 0.09 * v * v : 0.42 + 0.08 * Math.sin(Math.PI * v) - 0.24 * v * v);
  const inner = (v: number) => (broad ? -0.42 - 0.07 * Math.sin(Math.PI * Math.min(1, v * 1.1)) + 0.07 * v * v : -0.44 + (kind === "canino" ? 0.42 : 0.5) * smooth(v * 0.95));
  const cusps = (x: number, z: number) => {
    if (kind === "molar") {
      let y = -0.1;
      for (const cx of [-0.22, 0.22]) for (const cz of [-0.23, 0.23]) y += (cz > 0 ? 0.15 : 0.135) * Math.exp(-(((x - cx) / 0.16) ** 2) - ((z - cz) / 0.16) ** 2);
      return y;
    }
    if (kind === "premolar") return -0.07 + 0.15 * Math.exp(-(((z - 0.22) / 0.17) ** 2) - (x / 0.26) ** 2) + 0.12 * Math.exp(-(((z + 0.23) / 0.16) ** 2) - (x / 0.24) ** 2);
    return 0;
  };
  const neck = new T.Color("#dcc397"),
    body = new T.Color("#f3ead6"),
    edge = new T.Color("#e9eef0"),
    groove = new T.Color("#c2a679");
  return sheet(
    30,
    30,
    (row, w, out) => {
      const side = Math.min(1, row / 0.62),
        cap = Math.max(0, (row - 0.62) / 0.38),
        v = side * 1.16 - 0.16,
        level = Math.max(0, v);
      const a = -w * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a),
        k = 1 / (Math.abs(c) ** power + Math.abs(s) ** power) ** (1 / power);
      const round = v > 0.86 ? 1 - (broad ? 0.1 : 0.035) * ((v - 0.86) / 0.14) ** 2 : 1;
      const x = across(level) * k * c * round * (1 - cap),
        half = (outer(level) - inner(level)) / 2,
        z = (outer(level) + inner(level)) / 2 + half * k * s * round * (1 - cap);
      let y = v;
      if (kind === "canino") y -= 0.3 * (Math.abs(x) / 0.45) * smooth((v - 0.45) / 0.55);
      if (broad) y += (cusps(x, z) + 0.02) * smooth((v - 0.7) / 0.3) * (cap ? 1 : 0.8);
      out.set(x, y, z);
    },
    (row, _w, out, p) => {
      out.copy(neck).lerp(body, smooth((p.y + 0.05) / 0.4));
      if (!broad) out.lerp(edge, 0.6 * smooth((p.y - 0.78) / 0.22));
      else if (row > 0.7) out.lerp(groove, 0.7 * smooth((0.02 - cusps(p.x, p.z)) / 0.09));
    },
  );
}

type Placed = { kind: Kind; matrix: T.Matrix4 };
/** Onde fica cada dente e o contorno da gengiva em volta dele. */
function dentition(jaw: "upper" | "lower") {
  const { half, depth } = arch[jaw],
    list = crowns[jaw],
    dir = jaw === "upper" ? 1 : -1;
  // Arcada mais achatada na frente do que uma elipse: os incisivos ficam lado a lado, quase em linha.
  const bend = (x: number, e: number) => Math.sign(x) * Math.abs(x) ** e;
  const spot = (phi: number, out = new T.Vector3()) => out.set(half * bend(Math.sin(phi), 2 / square), 0, back + depth * bend(Math.cos(phi), 2 / square));
  const facing = (phi: number) => new T.Vector3(bend(Math.sin(phi), 2 - 2 / square) / half, 0, bend(Math.cos(phi), 2 - 2 / square) / depth).normalize();
  // A soma das coroas ocupa a arcada até 82 graus.
  const limit = 82 * rad,
    arc: number[] = [0];
  for (let k = 1; k <= 400; k++) arc.push(arc[k - 1] + spot((k / 400) * limit).distanceTo(spot(((k - 1) / 400) * limit)));
  const size = arc[400] / list.reduce((sum, t) => sum + t[1], 0);
  const phiAt = (length: number) => {
    let k = 0;
    while (k < 399 && arc[k + 1] < length) k++;
    return ((k + (length - arc[k]) / (arc[k + 1] - arc[k])) / 400) * limit;
  };
  const teeth: Placed[] = [],
    contacts: number[] = [0],
    necks: [number, number][] = [];
  let run = 0;
  list.forEach(([kind, w, h, t]) => {
    const phi = phiAt(run + (w * size) / 2);
    run += w * size;
    contacts.push(run);
    const tall = h * 0.98;
    for (const side of [-1, 1]) {
      const at = spot(side * phi),
        out = facing(side * phi);
      const neck = level + dir * (gape(at.z) + tall);
      if (side > 0) necks.push([phi, neck]);
      // Os da frente se inclinam um pouco para fora.
      const rise = new T.Vector3(0, -dir, 0).addScaledVector(out, kind === "incisivo" ? 0.16 : kind === "canino" ? 0.1 : 0).normalize();
      const x = new T.Vector3().crossVectors(rise, out).normalize(),
        z = new T.Vector3().crossVectors(x, rise).normalize();
      const matrix = new T.Matrix4().makeBasis(x, rise, z).scale(new T.Vector3(w * size * 1.01, tall, t * 0.92));
      matrix.setPosition(at.x, neck, at.z);
      teeth.push({ kind, matrix });
    }
  });
  const neckAt = (phi: number) => {
    const p = Math.abs(phi);
    if (p <= necks[0][0]) return necks[0][1];
    for (let k = 1; k < necks.length; k++) if (p <= necks[k][0]) return mix(necks[k - 1][1], necks[k][1], (p - necks[k - 1][0]) / (necks[k][0] - necks[k - 1][0]));
    return necks[necks.length - 1][1];
  };
  // Gengiva: crista que abraça o colo dos dentes e sobe em bico entre eles.
  const pink = new T.Color("#dd8f89"),
    pale = new T.Color("#eab4a8");
  const end = 90 * rad;
  const papilla = (phi: number) => {
    const p = Math.abs(phi);
    const at = Math.min(400, (p / limit) * 400),
      k = Math.min(399, Math.floor(at)),
      length = mix(arc[k], arc[k + 1], at - k);
    // 1 no encontro de dois dentes, 0 no meio de cada dente: a margem da gengiva faz um arco em volta do colo.
    const n = contacts.findIndex((c) => c >= length);
    if (n < 1) return n ? 0 : 1;
    const wide = (contacts[n] - contacts[n - 1]) / 2;
    return (1 - Math.min(length - contacts[n - 1], contacts[n] - length) / wide) ** 1.8;
  };
  const gum = sheet(
    260,
    22,
    (v, w, out) => {
      const phi = mix(-end, end, v),
        thick = mix(0.36, 0.62, smooth(Math.abs(phi) / (55 * rad)));
      const c = Math.cos(Math.PI * w),
        s = Math.sin(Math.PI * w);
      spot(phi, out).addScaledVector(facing(phi), thick * c * (1.08 - 0.12 * s));
      const crest = neckAt(phi) - dir * (0.13 + mix(0.36, 0.2, smooth(Math.abs(phi) / (55 * rad))) * papilla(phi)) * s ** 0.3;
      out.y = crest + dir * 1.15 * (1 - s ** 0.2);
      // A raiz da gengiva de cima acaba no céu da boca: logo acima dele está o chão do nariz.
      if (jaw === "upper") out.y = Math.min(out.y, Math.max(crest, ceiling(out.x, out.z) + 0.1));
    },
    (v, w, out) => {
      out.copy(pink).lerp(pale, 0.55 * (1 - papilla(mix(-end, end, v))) * Math.sin(Math.PI * w) ** 2);
    },
  );
  return { teeth, gum };
}

// ───────────── Língua ─────────────

/** Corpo arredondado que sobe da base, na faringe, e vai até a ponta, atrás dos incisivos de baixo. */
function tongue() {
  const curve = new T.CatmullRomCurve3([
    new T.Vector3(0, -2.3, 0.95),
    new T.Vector3(0, -1.55, 1.25),
    new T.Vector3(0, -1.12, 2.3),
    new T.Vector3(0, -1.08, 3.6),
    new T.Vector3(0, -1.16, 4.9),
    new T.Vector3(0, -1.1, 5.95),
  ]);
  const width = [0.95, 1.4, 1.95, 2.0, 1.72, 1.3, 0.8],
    height = [0.3, 0.46, 0.6, 0.62, 0.54, 0.4, 0.22];
  const lateral = new T.Vector3(1, 0, 0),
    dorsal = new T.Vector3(),
    along = new T.Vector3();
  const body = new T.Color("#d9817c"),
    rose = new T.Color("#eba79f"),
    coat = new T.Color("#ecc4b8"),
    deep = new T.Color("#b95f60");
  return sheet(
    110,
    64,
    (v, w, out) => {
      curve.getPoint(v, out);
      curve.getTangent(v, along);
      dorsal.crossVectors(along, lateral).normalize();
      const angle = w * Math.PI * 2,
        c = Math.cos(angle),
        n = Math.sin(angle);
      const end = Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.84) / 0.16) ** 2)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (0.08 - v) / 0.08) ** 2));
      const x = sample(width, v) * end * Math.sign(c) * Math.abs(c) ** 0.72,
        tall = sample(height, v) * end;
      // Dorso com sulco no meio e papilas miúdas; atrás, a fileira em V das papilas maiores.
      const top = smooth(n / 0.35);
      const papillae = 0.011 * top * Math.sin(x * 34 + v * 9) * Math.sin(v * 300 + x * 8) * end;
      const vee = 0.075 * top * Math.exp(-(((v - 0.33 - 0.055 * Math.abs(x)) / 0.012) ** 2)) * Math.max(0, Math.cos(x * 9)) ** 2;
      const groove = 0.15 * top * Math.exp(-((x / 0.12) ** 2)) * end;
      out.addScaledVector(lateral, x).addScaledVector(dorsal, tall * n - tall * groove + papillae + vee);
    },
    (v, w, out, p) => {
      const top = smooth(Math.sin(w * Math.PI * 2) / 0.4);
      out.copy(deep).lerp(body, 0.4 + 0.6 * top).lerp(rose, 0.5 * top * Math.min(1, Math.abs(p.x) / 1.2));
      out.lerp(coat, 0.45 * top * Math.exp(-((p.x / 0.8) ** 2)) * smooth((v - 0.3) / 0.15) * (1 - smooth((v - 0.8) / 0.15)));
      out.lerp(deep, 0.4 * top * Math.exp(-((p.x / 0.05) ** 2)));
    },
  );
}

// ───────────── Palato mole ─────────────

const edgeZ = uvulaTip[2];
/** Borda livre do palato mole: um arco que desce dos dois lados até a língua. */
function rim(a: number, fold: number, out: T.Vector3) {
  const lift = fold * Math.max(0, Math.cos(a)) ** 0.7;
  wall(edgeZ, a, out);
  // Embaixo o arco se desfaz na parede, ao lado da língua.
  const melt = smooth((Math.abs(a) - 1.75) / 0.6);
  return out.set(mix(1.5 * Math.sin(a), out.x, melt), mix(0.08 + 0.92 * Math.cos(a), out.y, melt) + 0.5 * lift, edgeZ - 0.42 * lift);
}
/** Cortina do palato mole: sai do teto, atrás do palato duro, vai até a borda livre e volta por trás. */
const velum = (fold: number) => {
  const from = new T.Vector3(),
    to = new T.Vector3();
  return (v: number, w: number, out: T.Vector3) => {
    const a = mix(-138, 138, w) * rad,
      side = smooth((Math.abs(a) - 0.6) / 0.9);
    rim(a, fold, to);
    if (v < 0.62) {
      const k = v / 0.62;
      wall(mix(2.15, 1.5, side), a, from);
      out.lerpVectors(from, to, k);
      // O teto continua a curva do palato duro antes de cair.
      const hang = Math.sin(Math.PI * k) * mix(0.2, 0.06, side);
      out.x += hang * Math.sin(a);
      out.y += hang * Math.cos(a);
    } else {
      const k = (v - 0.62) / 0.38;
      wall(0.72, a, from).multiplyScalar(1.01);
      from.z = 0.7;
      out.lerpVectors(to, from, k);
      // Borda arredondada, com espessura.
      out.z -= 0.1 * Math.sin(Math.PI * k);
    }
  };
};
/** Úvula: gota que nasce da borda livre, no meio do arco, larga em cima e de ponta redonda. */
const uvula = (fold: number) => {
  const root = rim(0, fold, new T.Vector3()),
    length = root.y - uvulaTip[1] - 0.5 * fold;
  const tilt = 1.0 * fold,
    main = new T.Vector3(0, -Math.cos(tilt), -Math.sin(tilt)),
    front = new T.Vector3(0, -Math.sin(tilt), Math.cos(tilt));
  return (v0: number, w: number, out: T.Vector3) => {
    const v = v0 * 1.08 - 0.08,
      a = w * Math.PI * 2;
    const flare = Math.exp(-Math.max(0, v + 0.06) / 0.17),
      body = 0.155 + 0.05 * smooth((v - 0.3) / 0.45),
      tip = v > 0.74 ? Math.sqrt(Math.max(0, 1 - ((v - 0.74) / 0.26) ** 2)) : 1;
    out
      .copy(root)
      .addScaledVector(main, length * v)
      .addScaledVector(front, (body * 0.86 + 0.05 * flare) * tip * Math.sin(a));
    out.x += (body + 0.2 * flare) * tip * Math.cos(a);
  };
};

// ───────────── Lábios ─────────────

/** Lábios vistos de fora: mucosa por dentro, vermelhão e a pele em volta. Com `shut`, o de baixo sobe junto com a mandíbula. */
function lips(shut = 0) {
  const reach = [0, -0.06, -0.12, -0.1, 0.03, 0.2, 0.36, 0.46],
    depth = [6.95, 7.1, 7.28, 7.45, 7.56, 7.55, 7.46, 7.38];
  const around = (w: number, offset: number, z: number, out: T.Vector3) => {
    const a = w * Math.PI * 2,
      x = 2.0 * Math.cos(a),
      y = 1.2 * Math.sin(a),
      lift = y < 0 ? -0.68 * shut * y : 0;
    const nx = x / 4,
      ny = y / 1.44,
      l = Math.hypot(nx, ny),
      rise = Math.abs(Math.sin(a));
    const full = 0.3 + 0.7 * rise * rise;
    // Arco do cupido no lábio de cima; o de baixo é mais cheio.
    const bow = y > 0 ? 0.13 * Math.exp(-(((Math.abs(x) - 0.42) / 0.26) ** 2)) - 0.1 * Math.exp(-((x / 0.17) ** 2)) : 0.1 * Math.exp(-((x / 0.9) ** 2));
    const spread = offset > 0 ? offset * full + bow * smooth(offset / 0.5) : offset * full;
    return out.set(x + (nx / l) * spread, 0.05 + y + lift + (ny / l) * spread, 6.95 + (z - 6.95) * (0.62 + 0.38 * rise));
  };
  const inside = new T.Color("#d98a86"),
    red = new T.Color("#bd6663"),
    border = new T.Color("#c98573"),
    face = new T.Color("#d9a488"),
    shade = new T.Color("#b57f68");
  const red3d = sheet(
    48,
    264,
    (v, w, out) => {
      around(w, sample(reach, v), sample(depth, v), out);
      // Sulcos finos de cima a baixo no vermelhão.
      out.z += 0.008 * Math.sin(w * Math.PI * 2 * 44) * smooth((v - 0.3) / 0.15) * (1 - smooth((v - 0.55) / 0.2));
    },
    (v, _w, out) => {
      out.copy(inside).lerp(red, smooth((v - 0.15) / 0.3)).lerp(border, smooth((v - 0.82) / 0.18));
    },
  );
  const skin = sheet(
    40,
    264,
    (v, w, out) => {
      const far = v ** 1.6 * 8.5;
      around(w, 0.46 + far, 7.38 - 0.015 * far * far + 0.1 * Math.sin(Math.min(1, v * 4) * Math.PI), out);
      // Filtro: o sulco entre o nariz e o lábio.
      if (out.y > 1) out.z -= 0.1 * Math.exp(-((out.x / 0.28) ** 2)) * smooth(v / 0.1) * (1 - smooth((v - 0.4) / 0.2));
    },
    (v, _w, out) => {
      out.copy(border).lerp(face, smooth(v / 0.08)).lerp(shade, 0.6 * smooth((v - 0.35) / 0.6));
    },
  );
  red3d.name = skin.name = "Lábios";
  return { red: red3d, skin };
}

/** Peça que muda de forma na deglutição. */
export type Moving = { geometry: T.BufferGeometry; shape: (fold: number) => (v: number, w: number, out: T.Vector3) => void; rows: number; cols: number };

/** Dobradiça da mandíbula: um eixo de lado a lado, atrás. `close` é o giro que encosta os dentes. */
export const jawHinge = { y: level, z: -2.4, close: 0.158 };
/** Leva um ponto (nas coordenadas da boca) junto com a mandíbula. */
export function withJaw(p: T.Vector3, shut: number, side = 0) {
  const a = jawHinge.close * shut,
    y = p.y - jawHinge.y,
    z = p.z - jawHinge.z;
  return p.set(p.x + side, jawHinge.y + y * Math.cos(a) + z * Math.sin(a), jawHinge.z + z * Math.cos(a) - y * Math.sin(a));
}

/** Um dente, a gengiva ou a língua tapam este ponto para quem olha de `eye`? A própria estrutura (`own`: a grossura de um dente) não conta. */
export function hiddenInMouth(veils: T.Object3D[], eye: T.Vector3, point: T.Vector3, ray = new T.Raycaster(), own = 0.9) {
  const way = point.clone().sub(eye),
    far = way.length() - own;
  if (far <= 0.05) return false;
  ray.set(eye, way.normalize());
  ray.near = 0.02;
  ray.far = far;
  return ray.intersectObjects(veils, false).length > 0;
}

/** Os lábios abertos com a forma fechada guardada junto: a placa de vídeo passa de uma para a outra. */
function movingLips() {
  const open = lips(),
    shut = lips(1);
  for (const key of ["red", "skin"] as const) {
    open[key].morphAttributes = { position: [shut[key].attributes.position], normal: [shut[key].attributes.normal] };
  }
  return open;
}

/** Todas as peças da boca. `soft` usa o material da mucosa; `teeth` e `skin` têm o seu. As de `jaw` andam com a mandíbula. */
export function mouthPieces(withLips: boolean) {
  const called = (g: T.BufferGeometry, name: string) => {
    g.name = name;
    return g;
  };
  const soft: T.BufferGeometry[] = [],
    jaw: T.BufferGeometry[] = [called(tongue(), "Língua")],
    teeth: { geometry: T.BufferGeometry; matrices: T.Matrix4[]; jaw: boolean }[] = [];
  const shapes = new Map<Kind, T.BufferGeometry>();
  for (const side of ["upper", "lower"] as const) {
    const d = dentition(side),
      lower = side === "lower";
    (lower ? jaw : soft).push(called(d.gum, "Gengiva"));
    for (const kind of new Set(d.teeth.map((t) => t.kind))) {
      if (!shapes.has(kind)) shapes.set(kind, called(crown(kind), kind === "premolar" ? "Dente pré-molar" : `Dente ${kind}`));
      teeth.push({ geometry: shapes.get(kind)!, matrices: d.teeth.filter((t) => t.kind === kind).map((t) => t.matrix), jaw: lower });
    }
  }
  for (const side of [-1, 1]) {
    // Arco palatoglosso: prega da própria parede, na frente da tonsila palatina.
    const ridge = (v: number, w: number) => Math.exp(-(((v - 0.5) / 0.2) ** 2)) * smooth(w / 0.3) * smooth((1 - w) / 0.25);
    soft.push(
      called(sheet(
        26,
        40,
        (v, w, out) => {
          wall(mix(2.15, 1.3, v), side * mix(38, 142, w) * rad, out);
          const axis = 0.12,
            pull = 1.012 - 0.25 * ridge(v, w);
          out.set(out.x * pull, axis + (out.y - axis) * pull, out.z);
        },
        (v, w, out) => out.set("#d98a86").lerp(new T.Color("#c96a66"), 0.8 * ridge(v, w)),
      ), "Arco palatoglosso"),
    );
    const spot = wall(1.2, side * 98 * rad);
    soft.push(called(painted(lump([0.46, 0.92, 0.5], 0.13, 48, side), "#cc7069").translate(spot.x * 0.97, spot.y, spot.z), "Tonsila palatina"));
  }
  const moving: Moving[] = [
    { rows: 34, cols: 72, shape: velum, geometry: called(painted(sheet(34, 72, velum(0)), (p, out) => out.set("#dd8f89").lerp(new T.Color("#c96d68"), smooth((1.3 - p.z) / 0.4))), "Palato mole") },
    { rows: 40, cols: 28, shape: uvula, geometry: called(painted(sheet(40, 28, uvula(0)), (p, out) => out.set("#d98a85").lerp(new T.Color("#c96d68"), smooth((p.y - 0.55) / 0.4))), "Úvula") },
  ];
  return {
    soft,
    jaw,
    moving,
    teeth,
    ...(withLips ? { lips: movingLips() } : {}),
    /** Pontos que passam perto da câmera: ali a luz baixa. */
    near: [new T.Vector3(0, 0.6, edgeZ), new T.Vector3(...uvulaTip), new T.Vector3(0, 0.78, 6.4), new T.Vector3(0, -0.52, 6.2), new T.Vector3(0, -0.45, 3.4)],
  };
}
