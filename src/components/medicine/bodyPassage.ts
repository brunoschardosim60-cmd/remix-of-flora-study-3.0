import * as T from "three";
import { passClock } from "./anatomyMotion";
import { smallBowel } from "./gutPath";
import { lump, mix, smooth } from "./lumenShapes";

/**
 * O que passa pelos tubos no corpo "em movimento": o alimento na digestão, o ar na respiração e o filtrado
 * que vira xixi. O caminho é tirado das próprias peças do corpo, então acompanha o perfil feminino e o masculino.
 * A ordem dos órgãos segue OpenStax Anatomy and Physiology 2e (22.1, 23.1 e 25.2). O tempo é didático.
 */
type Piece = { raw: string; mesh: T.Mesh };
type Spot = readonly [number, number, number];

/** Pontos no meio de um tubo, em fatias ao longo de um eixo. */
export function middle(mesh: T.Mesh, axis: "x" | "y", sense: 1 | -1, count = 14) {
  const box = new T.Box3().setFromObject(mesh),
    at = mesh.geometry.attributes.position,
    long = box.max[axis] - box.min[axis] || 1,
    p = new T.Vector3();
  const bins = Array.from({ length: count }, () => ({ sum: new T.Vector3(), n: 0 }));
  for (let k = 0; k < at.count; k++) {
    p.fromBufferAttribute(at, k).applyMatrix4(mesh.matrixWorld);
    const bin = bins[Math.min(count - 1, Math.max(0, Math.floor(((p[axis] - box.min[axis]) / long) * count)))];
    bin.sum.add(p);
    bin.n++;
  }
  const line = bins.filter((b) => b.n).map((b) => b.sum.divideScalar(b.n));
  return sense < 0 ? line.reverse() : line;
}
/** Pontos dados em frações da caixa da peça (0 a 1 em cada eixo). */
function within(mesh: T.Mesh, spots: readonly Spot[]) {
  const { min, max } = new T.Box3().setFromObject(mesh);
  return spots.map(([x, y, z]) => new T.Vector3(mix(min.x, max.x, x), mix(min.y, max.y, y), mix(min.z, max.z, z)));
}

/** Um pedaço do caminho e quando ele é percorrido (0 a 1 da linha do tempo). */
type Leg = { from: number; to: number; points: T.Vector3[] };
const SAMPLES = 90;
/** Junta os pedaços: cada um termina onde o seguinte começa. */
function chain(legs: { until: number; points: T.Vector3[] }[]): Leg[] {
  let from = 0;
  return legs.map(({ until, points }, n) => {
    const next = legs[n + 1]?.points[0];
    const curve = new T.CatmullRomCurve3(next ? [...points, next] : points, false, "centripetal");
    // As alças do delgado têm muito mais curvas que os outros trechos.
    curve.arcLengthDivisions = Math.max(200, points.length * 8);
    const leg = { from, to: until, points: curve.getSpacedPoints(Math.max(SAMPLES, points.length * 2)) };
    from = until;
    return leg;
  });
}
function along(points: T.Vector3[], u: number, out: T.Vector3) {
  const x = Math.min(points.length - 1.001, Math.max(0, u * (points.length - 1))),
    k = Math.floor(x);
  return out.lerpVectors(points[k], points[k + 1], x - k);
}
function placeOn(legs: Leg[], t: number, out: T.Vector3) {
  const leg = legs.find((l) => t < l.to) ?? legs[legs.length - 1];
  return along(leg.points, (t - leg.from) / (leg.to - leg.from), out);
}

/** Quando o alimento está em cada órgão. Cada etapa da tela dura 0,25: esôfago, estômago, delgado e grosso. */
export const mealTimes = { mouth: 0.06, oesophagus: 0.25, stomach: 0.5, duodenum: 0.53, small: 0.75, ascending: 0.81, transverse: 0.875, descending: 0.925, sigmoid: 0.965, end: 1 };
/** Cor e tamanho (raio em metros) do conteúdo ao longo do caminho. */
const looks: { t: number; color: string; size: number }[] = [
  { t: 0, color: "#e6bd6d", size: 0.0072 },
  { t: 0.24, color: "#e0b260", size: 0.0078 },
  { t: 0.4, color: "#d3a04c", size: 0.0098 },
  { t: 0.52, color: "#c4913f", size: 0.0068 },
  { t: 0.74, color: "#a97332", size: 0.0072 },
  { t: 0.8, color: "#8f5f2d", size: 0.0104 },
  { t: 1, color: "#5f3a1b", size: 0.0128 },
];

function meal(find: (re: RegExp) => T.Mesh | undefined): Leg[] | undefined {
  const tongue = find(/^tongue$/i),
    oesophagus = find(/^oesophagus$/i),
    stomach = find(/^stomach$/i),
    duodenum = find(/^duodenum$/i),
    small = find(/^jejunum$/i),
    caecum = find(/^caecum$/i),
    ascending = find(/^ascending colon$/i),
    transverse = find(/^transverse colon$/i),
    descending = find(/^descending colon$/i),
    sigmoid = find(/^sigmoid colon$/i),
    rectum = find(/^rectum and anal canal$/i);
  if (!tongue || !oesophagus || !stomach || !duodenum || !small || !caecum || !ascending || !transverse || !descending || !sigmoid || !rectum) return;
  return chain([
    { until: mealTimes.mouth, points: within(tongue, [[0.5, 0.95, 0.95], [0.5, 1, 0.45], [0.5, 0.7, -0.15], [0.5, 0, -0.35]]) },
    { until: mealTimes.oesophagus, points: middle(oesophagus, "y", -1, 18) },
    { until: mealTimes.stomach, points: within(stomach, [[0.34, 0.76, 0.22], [0.62, 0.72, 0.32], [0.76, 0.46, 0.5], [0.58, 0.2, 0.68], [0.3, 0.16, 0.74], [0.08, 0.26, 0.68]]) },
    { until: mealTimes.duodenum, points: within(duodenum, [[0.35, 0.92, 0.6], [0.12, 0.78, 0.5], [0.1, 0.42, 0.42], [0.32, 0.1, 0.4], [0.66, 0.12, 0.42], [0.92, 0.36, 0.5]]) },
    { until: mealTimes.small, points: smallBowel.map((spot) => new T.Vector3(...spot)) },
    { until: mealTimes.ascending, points: [...within(caecum, [[0.5, 0.5, 0.5]]), ...middle(ascending, "y", 1, 10)] },
    { until: mealTimes.transverse, points: middle(transverse, "x", 1, 12) },
    { until: mealTimes.descending, points: middle(descending, "y", -1, 12) },
    { until: mealTimes.sigmoid, points: middle(sigmoid, "x", -1, 8) },
    { until: mealTimes.end, points: middle(rectum, "y", -1, 10) },
  ]);
}

/** O ar: do nariz à traqueia e dela a cada lobo. Uma linha por destino. */
function breaths(find: (re: RegExp) => T.Mesh | undefined): T.Vector3[][] | undefined {
  const nose = find(/^mucosa of nasal cavity$/i),
    throat = find(/^laryngopharynx$/i),
    trachea = find(/^trachea$/i);
  if (!nose || !trachea) return;
  const down = middle(trachea, "y", -1, 8);
  const head = [
    ...within(nose, [[0.5, 0.1, 1.12], [0.5, 0.4, 0.75], [0.5, 0.42, 0.1], [0.5, 0.1, -0.35]]),
    ...(throat ? within(throat, [[0.5, 0.95, 0.4], [0.5, 0.35, 0.5]]) : []),
    ...down,
  ];
  const lines: T.Vector3[][] = [];
  for (const [side, lobes] of [
    ["right", ["superior", "middle", "inferior"]],
    ["left", ["superior", "inferior"]],
  ] as const) {
    const main = find(new RegExp("^" + side + " main bronchus$", "i"));
    const sense = side === "left" ? 1 : -1;
    const root = main ? middle(main, "x", sense, 5) : [];
    for (const lobe of lobes) {
      const mesh = find(new RegExp("^" + lobe + " lobe of " + side + " lung$", "i"));
      if (!mesh) continue;
      const out = side === "left" ? 0.72 : 0.28;
      const spots: Spot[] = lobe === "superior" ? [[out, 0.72, 0.42], [out, 0.4, 0.72]] : lobe === "middle" ? [[out, 0.5, 0.7]] : [[out, 0.62, 0.3], [out, 0.24, 0.5], [0.5, 0.2, 0.25]];
      for (const end of within(mesh, spots)) lines.push(new T.CatmullRomCurve3([...head, ...root, end], false, "centripetal").getSpacedPoints(SAMPLES));
    }
  }
  return lines.length ? lines : undefined;
}

/** O filtrado: do córtex, pela pirâmide, até a pelve renal; e a urina pelo ureter até a bexiga. */
function filtrate(all: Piece[]) {
  const kidneys: { side: "L" | "R"; lines: T.Vector3[][]; ureter: T.Vector3[] }[] = [];
  for (const side of ["L", "R"] as const) {
    const ureter = all.find((p) => new RegExp("^VH_F_" + (side === "L" ? "left" : "right") + "_ureter$").test(p.raw)),
      pyramids = all.filter((p) => new RegExp("renal_pyramid.*_" + side + "(_|$)").test(p.raw));
    if (!ureter) continue;
    const line = middle(ureter.mesh, "y", -1, 24);
    const lines = pyramids.map(({ mesh }) => {
      const center = new T.Box3().setFromObject(mesh).getCenter(new T.Vector3());
      const outer = center.clone().addScaledVector(center.clone().sub(line[0]), 0.42);
      return new T.CatmullRomCurve3([outer, center, line[0].clone().lerp(center, 0.35), line[0]], false, "centripetal").getSpacedPoints(40);
    });
    kidneys.push({ side, lines, ureter: new T.CatmullRomCurve3(line, false, "centripetal").getSpacedPoints(SAMPLES) });
  }
  return kidneys.length ? kidneys : undefined;
}

const PIECES = 9,
  DOTS = 220;
export function bodyPassage() {
  const over = { depthTest: false, depthWrite: false, transparent: true };
  const food = new T.InstancedMesh(lump([1, 1, 1], 0.16, 22, 2), new T.MeshStandardMaterial({ roughness: 0.55, emissive: "#4a3312", emissiveIntensity: 0.5, ...over }), PIECES);
  const dots = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ opacity: 0.92, ...over }), DOTS);
  const root = new T.Group();
  for (const mesh of [food, dots]) {
    mesh.frustumCulled = false;
    mesh.renderOrder = 12;
    mesh.visible = false;
    root.add(mesh);
  }
  let key = "",
    known = "",
    legs: Leg[] | undefined,
    lines: T.Vector3[][] | undefined,
    renal: ReturnType<typeof filtrate>;
  const p = new T.Vector3(),
    q = new T.Vector3(),
    m = new T.Matrix4(),
    size = new T.Vector3(),
    turn = new T.Quaternion(),
    axis = new T.Vector3(0.3, 1, 0.2).normalize(),
    tint = new T.Color(),
    other = new T.Color();

  /** Procura as peças do sistema e refaz o caminho quando chega alguma nova. */
  function build(system: string, female: boolean, parts: Iterable<Piece>) {
    if (!["gut", "lung", "kidney"].includes(system)) {
      key = known = "";
      legs = lines = renal = undefined;
      return;
    }
    const all = [...parts],
      now = [system, female, all.length].join("/");
    if (now === known) return;
    known = now;
    key = system;
    const find = (re: RegExp) => all.find((x) => re.test(x.raw))?.mesh;
    legs = system === "gut" ? meal(find) : undefined;
    lines = system === "lung" ? breaths(find) : undefined;
    renal = system === "kidney" ? filtrate(all) : undefined;
  }

  /** `scale`: marcas maiores quando o corpo inteiro está na tela. */
  function tick(t: number, level: number, show: boolean, scale: number) {
    food.visible = show && !!legs;
    dots.visible = show && (!!lines || !!renal);
    passClock.at.w = 0;
    if (key === "gut" && legs) {
      placeOn(legs, t, p);
      // A parede abre em volta do bolo e aperta 2,6 cm atrás dele.
      const speed = placeOn(legs, Math.min(1, t + 0.004), q).distanceTo(p) / 0.004 || 1;
      passClock.at.set(p.x, p.y, p.z, smooth(t / 0.05) * smooth((1 - t) / 0.02));
      placeOn(legs, Math.max(0, t - Math.min(0.06, 0.026 / speed)), q);
      passClock.behind.set(q.x, q.y, q.z, 0);
      for (let k = 0; k < PIECES; k++) {
        const at = t - k * 0.0038;
        placeOn(legs, Math.max(0, at), p);
        let n = 0;
        while (n < looks.length - 2 && looks[n + 1].t < at) n++;
        const a = looks[n],
          b = looks[n + 1],
          u = smooth((at - a.t) / (b.t - a.t));
        const r = mix(a.size, b.size, u) * (0.86 + 0.28 * ((k * 0.618) % 1)) * smooth(at / 0.012) * smooth((1 - at) / 0.01);
        food.setMatrixAt(k, m.compose(p, turn.setFromAxisAngle(axis, k * 1.7 + t * 9), size.setScalar(Math.max(1e-6, r * mix(1, scale, 0.4)))));
        food.setColorAt(k, tint.set(a.color).lerp(other.set(b.color), u).multiplyScalar(0.92 + 0.16 * ((k * 0.37) % 1)));
      }
      food.instanceMatrix.needsUpdate = true;
      if (food.instanceColor) food.instanceColor.needsUpdate = true;
    } else if (key === "lung" && lines) {
      // Entra na inspiração e sai na expiração, junto com o movimento dos pulmões.
      const inward = t < 0.5,
        go = inward ? smooth(t / 0.46) : 1 - smooth((t - 0.5) / 0.46);
      for (let k = 0; k < DOTS; k++) {
        const line = lines[k % lines.length],
          seed = (k * 0.618034) % 1;
        const u = go * 1.7 - 0.7 * seed;
        const seen = smooth(u / 0.04) * smooth((1 - u) / 0.05);
        along(line, u, p);
        const swirl = k * 2.4 + t * 12,
          spread = 0.0032 + 0.012 * smooth((u - 0.8) / 0.2);
        p.x += Math.cos(swirl) * spread * (0.3 + 0.7 * seed);
        p.y += Math.sin(swirl * 1.3) * spread * 0.4;
        p.z += Math.sin(swirl) * spread * (0.3 + 0.7 * seed);
        dots.setMatrixAt(k, m.compose(p, turn.identity(), size.setScalar(Math.max(1e-7, 0.0017 * scale * (0.6 + 0.4 * level) * seen))));
        dots.setColorAt(k, tint.set(inward ? "#8fe0ff" : "#c9b8ff"));
      }
      dots.instanceMatrix.needsUpdate = true;
      if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
    } else if (key === "kidney" && renal) {
      let n = 0;
      const put = (r: number, color: string) => {
        if (n >= DOTS) return;
        dots.setMatrixAt(n, m.compose(p, turn.identity(), size.setScalar(Math.max(1e-7, r * scale * (0.6 + 0.4 * level)))));
        dots.setColorAt(n++, tint.set(color));
      };
      for (const kidney of renal) {
        kidney.lines.forEach((line, i) => {
          for (let k = 0; k < 4; k++) {
            // O filtrado anda junto com as etapas: córtex, pirâmide e, na última, a pelve renal.
            const u = t * 1.12 - k * 0.035 - (i % 3) * 0.012;
            along(line, u, p);
            put(0.0011 * smooth(u / 0.04) * smooth((1 - u) / 0.05), "#ffe7a0");
          }
        });
        // O rim não para: a urina desce o ureter em pequenos jatos o tempo todo.
        for (let jet = 0; jet < 4; jet++)
          for (let k = 0; k < 5; k++) {
            const u = (t * 3 + jet / 4 + (kidney.side === "L" ? 0.12 : 0)) % 1.06 - k * 0.012;
            along(kidney.ureter, u, p);
            put(0.0016 * smooth(u / 0.03) * smooth((1 - u) / 0.02), "#f6cc45");
          }
      }
      for (; n < DOTS; n++) dots.setMatrixAt(n, m.makeScale(0, 0, 0));
      dots.instanceMatrix.needsUpdate = true;
      if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
    }
  }
  return {
    root,
    build,
    tick,
    dispose() {
      for (const mesh of [food, dots]) {
        mesh.geometry.dispose();
        (mesh.material as T.Material).dispose();
        mesh.dispose();
      }
    },
  };
}
