import * as T from "three";
import { airLines } from "./airLines";
import { passClock } from "./anatomyMotion";
import { fitProfile } from "./atlasFit";
import { throughWall } from "./flowDepth";
import { smallBowel } from "./gutPath";
import { setNeighbours } from "./livingAnatomy";
import { commands, pointsOf, slices } from "./motionPieces";
import { lump, mix, smooth } from "./lumenShapes";

/**
 * O que passa pelos tubos no corpo "em movimento": o alimento na digestão, o ar na respiração e o filtrado
 * que vira xixi. O caminho corre pelo meio de cada tubo, medido nas peças do modelo, que são as mesmas nos dois perfis.
 * A ordem dos órgãos segue OpenStax Anatomy and Physiology 2e (22.1, 23.1 e 25.2). O tempo é didático.
 */
type Piece = { raw: string; mesh: T.Mesh };
type Spot = readonly [number, number, number];
const mm = (spots: readonly Spot[]) => spots.map(([x, y, z]) => new T.Vector3(x, y, z).multiplyScalar(0.001));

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

/** Um pedaço do caminho, quando ele é percorrido (0 a 1 da linha do tempo) e o raio do tubo, do começo ao fim dele. */
type Leg = { from: number; to: number; points: T.Vector3[]; tube: number[] };
const SAMPLES = 90;
/** Junta os pedaços: cada um termina onde o seguinte começa. */
function chain(legs: { until: number; points: T.Vector3[]; tube: number[] }[]): Leg[] {
  let from = 0;
  return legs.map(({ until, points, tube }, n) => {
    const next = legs[n + 1]?.points[0];
    const curve = new T.CatmullRomCurve3(next ? [...points, next] : points, false, "centripetal");
    // As alças do delgado têm muito mais curvas que os outros trechos.
    curve.arcLengthDivisions = Math.max(200, points.length * 8);
    const leg = { from, to: until, points: curve.getSpacedPoints(Math.max(SAMPLES, points.length * 2)), tube };
    from = until;
    return leg;
  });
}
function along(points: T.Vector3[], u: number, out: T.Vector3) {
  const x = Math.min(points.length - 1.001, Math.max(0, u * (points.length - 1))),
    k = Math.floor(x);
  return out.lerpVectors(points[k], points[k + 1], x - k);
}
/** Valor no meio de uma lista igualmente espaçada. */
function between(list: readonly number[], u: number) {
  const x = Math.min(list.length - 1.001, Math.max(0, u * (list.length - 1))),
    k = Math.floor(x);
  return mix(list[k], list[k + 1], x - k);
}
/** Põe o ponto no caminho e devolve o raio do tubo ali, em metros. */
function placeOn(legs: Leg[], t: number, out: T.Vector3) {
  const leg = legs.find((l) => t < l.to) ?? legs[legs.length - 1],
    u = (t - leg.from) / (leg.to - leg.from);
  along(leg.points, u, out);
  return between(leg.tube, u) / 1000;
}

/** Quando o alimento está em cada órgão. Cada etapa da tela dura 0,25: esôfago, estômago, delgado e grosso. */
export const mealTimes = { mouth: 0.06, oesophagus: 0.25, stomach: 0.5, duodenum: 0.53, small: 0.75, ascending: 0.81, transverse: 0.875, descending: 0.925, sigmoid: 0.965, end: 1 };
/** Cor e tamanho (raio em metros) do conteúdo ao longo do caminho. */
const looks: { t: number; color: string; size: number }[] = [
  { t: 0, color: "#e6bd6d", size: 0.0068 },
  { t: 0.24, color: "#e0b260", size: 0.0066 },
  { t: 0.4, color: "#d3a04c", size: 0.0098 },
  { t: 0.52, color: "#c4913f", size: 0.0068 },
  { t: 0.74, color: "#a97332", size: 0.0072 },
  { t: 0.8, color: "#8f5f2d", size: 0.0104 },
  { t: 1, color: "#5f3a1b", size: 0.0128 },
];
/** Do alto da língua ao ânus: o meio de cada tubo (x,y,z) e o raio dele, em milímetros. O delgado está em gutPath.ts. */
const food: Record<Exclude<keyof typeof mealTimes, "small">, { spots: Spot[]; tube: number[] }> = {
  // Da língua à garganta. O alimento desce por trás da laringe.
  mouth: { tube: [8, 9, 9, 8, 8], spots: [[0, 1541, 74], [0, 1543.5, 56], [0, 1542, 38], [0, 1534, 21], [0, 1518, 15], [0, 1503, 11], [0, 1488, 5.5]] },
  oesophagus: { tube: [8, 8, 8, 9], spots: [[0, 1474, 3], [0.2, 1450, -2], [0.3, 1428.5, -6.8], [0.3, 1402.8, -13.8], [0.8, 1356.5, -26.2], [1.2, 1326.2, -29.3], [1.6, 1301.9, -26.6], [1.3, 1284.1, -22.4], [0.9, 1255, -12], [0.8, 1238.6, -4.9], [3.3, 1216.5, 5.6], [7.3, 1206, 11]] },
  stomach: { tube: [10, 25, 38, 38, 32, 24, 18, 12], spots: [[14, 1200, 14], [34, 1192, 22], [52, 1179, 34], [60, 1165, 47], [55, 1150, 57], [42, 1134, 64], [22, 1125, 70], [2, 1128, 70], [-12, 1130.5, 63.5], [-19, 1135, 55]] },
  duodenum: { tube: [12, 13, 13, 12], spots: [[-21, 1139, 49], [-33, 1133, 36], [-45.7, 1125.1, 21.9], [-51.6, 1115.2, 18.1], [-53.4, 1103.2, 17], [-53.7, 1090.7, 17.2], [-53, 1078.2, 19], [-47.7, 1066.5, 23.2], [-38.3, 1058.3, 28], [-25.5, 1055.2, 34.3], [-8.2, 1061, 39.5], [3.6, 1071.9, 42.2], [12.5, 1085.8, 41.6], [20, 1088, 41]] },
  ascending: { tube: [16, 20, 20, 18], spots: [[-88, 961, 16], [-91, 988, 15], [-85.5, 1012.8, 15.2], [-83.6, 1040.4, 12.6], [-84, 1067, 11.4], [-83.2, 1079, 14], [-79.5, 1091, 20.5]] },
  transverse: { tube: [18, 18, 18, 17], spots: [[-74, 1097, 30], [-53, 1093, 43], [-31.6, 1089.8, 56.2], [-8.8, 1087, 64], [2.7, 1085.1, 64.9], [14.9, 1086.5, 63.6], [26.3, 1086.7, 60.1], [37.6, 1088.9, 55.3], [48.3, 1092.5, 49.8], [58.4, 1097.2, 44.1], [67.4, 1102.8, 37.3], [75.1, 1111.4, 36], [82, 1118, 31]] },
  descending: { tube: [17, 17, 16], spots: [[85.7, 1109, 19], [86.3, 1096, 15.4], [87, 1078, 11.4], [89, 1040.3, 5.6], [91.8, 1014, 6.5], [93.2, 990.7, 8.5], [92.5, 976, 11]] },
  sigmoid: { tube: [16, 16, 16], spots: [[91, 962, 15], [82.6, 947.1, 14.3], [70, 936, 10.5], [57.9, 926, 6.5], [48.9, 919.4, 3.3], [40.7, 913.2, -1.7], [32, 908.5, -7.5], [23.5, 905.3, -14.2], [15.8, 903, -21.5], [7, 901, -29], [0.5, 898, -36]] },
  end: { tube: [18, 18, 11], spots: [[1.5, 893, -44], [5, 880, -52], [1, 863, -53.5], [-2, 848, -51], [-1.5, 836, -48], [-1, 822, -46], [-1.5, 808, -47.5]] },
};
/** Os órgãos por onde o alimento passa: sem todos eles carregados, não há caminho. */
const mealOrgans = ["tongue", "oesophagus", "stomach", "duodenum", "jejunum", "caecum", "ascending colon", "transverse colon", "descending colon", "sigmoid colon", "rectum and anal canal"];

function meal(find: (re: RegExp) => T.Mesh | undefined): Leg[] | undefined {
  if (mealOrgans.some((name) => !find(new RegExp("^" + name + "$", "i")))) return;
  return chain((Object.keys(mealTimes) as (keyof typeof mealTimes)[]).map((key) => ({
    until: mealTimes[key],
    points: key === "small" ? smallBowel.map((spot) => new T.Vector3(...spot)) : mm(food[key].spots),
    tube: key === "small" ? [12, 11, 11] : food[key].tube,
  })));
}

/** Do nariz à traqueia: narina, por cima do palato, por trás da úvula, garganta e laringe. x,y,z e raio, em milímetros. */
const airway = [[6.5, 1547, 103, 3], [6.5, 1557, 94, 3], [6, 1564, 78, 3], [5.5, 1566, 62, 3], [5, 1564, 48, 4], [3, 1561, 36, 6], [0, 1556, 23, 7], [0, 1546, 12.5, 4], [0, 1534, 15.5, 7], [0, 1518, 16, 7], [0, 1503, 15.5, 6], [0, 1490, 15, 5], [0, 1478, 14, 4], [0, 1467, 11.5, 6], [-0.3, 1457, 8.5, 8], [-0.3, 1434.6, 5.3, 8], [-0.2, 1399.6, -2.6, 8], [-0.2, 1376, -9.5, 8]] as const;
type Breath = { points: T.Vector3[]; tube: number[]; inside: number };
/** O ar: do nariz à traqueia e dela a um brônquio de cada segmento. Uma linha por destino, metade por narina. */
function breaths(find: (re: RegExp) => T.Mesh | undefined): Breath[] | undefined {
  if (!find(/^mucosa of nasal cavity$/i) || !find(/^trachea$/i) || !find(/lobe of (left|right) lung$/i)) return;
  return airLines.map((line, n) => {
    const side = n % 2 ? -1 : 1,
      spots = [...airway.map(([x, y, z, r]) => [(x > 1 ? x * side : x) / 1000, y / 1000, z / 1000, r / 1000]), ...line];
    const curve = new T.CatmullRomCurve3(spots.map(([x, y, z]) => new T.Vector3(x, y, z)), false, "centripetal"),
      reach = curve.getLengths(400);
    // O raio de cada ponto, no mesmo passo do caminho.
    const at = spots.map((_, k) => reach[Math.round((k / (spots.length - 1)) * 400)] / reach[400]);
    const tube = Array.from({ length: SAMPLES + 1 }, (_, k) => {
      const u = k / SAMPLES, i = Math.max(1, at.findIndex((x) => x >= u));
      return mix(spots[i - 1][3], spots[i][3], (u - at[i - 1]) / (at[i] - at[i - 1] || 1));
    });
    return { points: curve.getSpacedPoints(SAMPLES), tube, inside: at[airway.length] };
  });
}

/** O filtrado: do córtex, pela pirâmide, até a papila, o cálice e a pelve do rim; e a urina pelo ureter até a bexiga. */
function filtrate(all: Piece[]) {
  const kidneys: { side: "L" | "R"; mesh: T.Mesh; lines: T.Vector3[][]; ureter: T.Vector3[] }[] = [];
  const centers = (re: RegExp) => all.filter((p) => re.test(p.raw)).map((p) => new T.Box3().setFromObject(p.mesh).getCenter(new T.Vector3()));
  const nearest = (from: T.Vector3, list: T.Vector3[]) => list.reduce<T.Vector3 | undefined>((best, c) => (!best || c.distanceTo(from) < best.distanceTo(from) ? c : best), undefined);
  for (const side of ["L", "R"] as const) {
    const ureter = all.find((p) => new RegExp("^VH_F_" + (side === "L" ? "left" : "right") + "_ureter$").test(p.raw)),
      pyramids = all.filter((p) => new RegExp("renal_pyramid.*_" + side + "(_|$)").test(p.raw));
    if (!ureter || !pyramids.length) continue;
    const line = middle(ureter.mesh, "y", -1, 24);
    const [papillae, minor, major, pelvis] = ["renal_papilla", "minor_calyx", "major_calyx", "renal_pelvis"].map((name) => centers(new RegExp("^VH_F_" + name + "_" + side + "(_|$)")));
    const lines = pyramids.map(({ mesh, raw }) => {
      const center = new T.Box3().setFromObject(mesh).getCenter(new T.Vector3());
      const own = all.find((p) => p.raw === raw.replace("pyramid", "papilla"));
      const tip = own ? new T.Box3().setFromObject(own.mesh).getCenter(new T.Vector3()) : nearest(center, papillae) ?? line[0];
      const cup = nearest(tip, minor), stem = cup && nearest(cup, major);
      const way = [center.clone().addScaledVector(center.clone().sub(tip), 0.7), center, tip, cup, stem, pelvis[0], line[0]].filter((p): p is T.Vector3 => !!p);
      return new T.CatmullRomCurve3(way, false, "centripetal").getSpacedPoints(40);
    });
    kidneys.push({ side, mesh: pyramids[0].mesh, lines, ureter: new T.CatmullRomCurve3(line, false, "centripetal").getSpacedPoints(SAMPLES) });
  }
  return kidneys.length ? kidneys : undefined;
}

/** Da medula ao começo do nervo mediano, pelo plexo braquial, e da ponta da medula ao ciático, pela cauda equina. Lado esquerdo do corpo, em milímetros. */
const toArm: Spot[] = [[14, 1480, -20], [28, 1466, -16], [44, 1458, -13.5], [57.3, 1449.9, -13.8], [66.5, 1440.2, -18.3], [75.8, 1431.8, -24.5], [84.6, 1421.9, -27.3], [93, 1411.6, -26.8], [99.6, 1406, -23.4], [106.3, 1401.7, -17.1]];
const toLeg: Spot[] = [[1.9, 1101, -28], [2, 1074, -24.5], [7.3, 1042.5, -20.8], [9.2, 1015.6, -25.5], [20, 993.9, -26.4]];
type Wire = { side: 1 | -1; points: T.Vector3[]; long: number };
/** O comando do movimento: do córtex motor ao bulbo, onde cruza de lado, e daí pela medula ao nervo da mão ou do pé do outro lado. */
export function wires(find: (re: RegExp) => T.Mesh | undefined): Wire[] | undefined {
  const cord = find(/^lateral corticospinal tract/i);
  if (!cord) return;
  const inCord = pointsOf(cord);
  const list = commands(find).flatMap(({ side, limb, points }): Wire[] => {
    const to = -side, end = to > 0 ? "l" : "r", nerve = (name: string, n: number) => { const m = find(new RegExp("^" + name + " nerve[.]" + end + "$", "i")); return m ? slices(pointsOf(m), n) : []; };
    const down = slices(inCord.filter((p) => Math.sign(p.x) === to), 40).filter((p) => p.y > (limb === "braço" ? 1.487 : 1.108));
    const way = (spots: Spot[]) => mm(spots.map(([x, y, z]) => [x * to, y, z] as const));
    const rest = limb === "braço" ? [...way(toArm), ...nerve("median", 26)] : [...way(toLeg), ...nerve("sciatic", 20), ...nerve("tibial", 14)];
    const curve = new T.CatmullRomCurve3([...points, ...down, ...rest], false, "centripetal");
    curve.arcLengthDivisions = 600;
    return [{ side, points: curve.getSpacedPoints(400), long: curve.getLength() }];
  });
  return list.length ? list : undefined;
}
/** Distância entre um sinal e o seguinte (m), quantos passam por volta da linha do tempo e quantas bolinhas tem cada um. */
const APART = 0.12, PASSES = 30, BEADS = 4;

const PIECES = 9,
  DOTS = 240;
/** Quantas vezes o caminho do nariz ao pulmão uma bolinha anda em cada inspiração. */
const BREATH = 1.25;
/** Marcas dentro dos tubos. A parte tapada por outro órgão fica só como um vulto claro, para não se perder de vista. */
function marks(geometry: T.BufferGeometry, material: T.Material, faint: T.Color, count: number, key: string) {
  const wall = new T.InstancedBufferAttribute(new Float32Array(count), 1);
  wall.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("wall", wall);
  const veiled = new T.MeshBasicMaterial({ color: faint, transparent: true, opacity: 0.2, depthWrite: false, depthFunc: T.GreaterDepth });
  throughWall(material, key);
  throughWall(veiled, key + "-vulto");
  const mesh = new T.InstancedMesh(geometry, material, count), ghost = new T.InstancedMesh(geometry, veiled, count);
  ghost.instanceMatrix = mesh.instanceMatrix;
  mesh.renderOrder = 12;
  ghost.renderOrder = 11;
  for (const m of [mesh, ghost]) {
    m.frustumCulled = false;
    m.visible = false;
  }
  return {
    mesh,
    ghost,
    show(on: boolean) { mesh.visible = ghost.visible = on; },
    put(k: number, matrix: T.Matrix4, color: T.Color, depth: number) {
      mesh.setMatrixAt(k, matrix);
      mesh.setColorAt(k, color);
      wall.setX(k, depth);
    },
    ready() {
      wall.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      for (const m of [mesh, ghost]) {
        (m.material as T.Material).dispose();
        m.dispose();
      }
    },
  };
}

/**
 * O alimento está dentro do órgão: quem olha de fora vê só um vulto por trás da parede. A borda se desfaz e a cor da parede
 * entra na dele, mais no estômago, que é largo, e menos nos tubos finos.
 */
export function behindWall(material: T.Material, color = "#c56f63") {
  const before = material.onBeforeCompile, tint = { value: new T.Color(color) };
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.organ = tint;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying float vDeep;").replace("#include <project_vertex>", "#include <project_vertex>\nvDeep = smoothstep(0.012, 0.05, wall);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vDeep;\nuniform vec3 organ;")
      .replace("#include <opaque_fragment>", `float facing = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
        outgoingLight = mix(outgoingLight, organ * (0.35 + 0.65 * facing), mix(0.12, 0.5, vDeep));
        diffuseColor.a *= smoothstep(0.02, mix(0.5, 0.95, vDeep), facing) * mix(0.9, 0.55, vDeep);
        #include <opaque_fragment>`);
  };
  return material;
}

export function bodyPassage() {
  const soft = { depthWrite: false, transparent: true };
  const bolus = marks(lump([1, 1, 1], 0.16, 22, 2), new T.MeshStandardMaterial({ roughness: 0.55, emissive: "#4a3312", emissiveIntensity: 0.5, ...soft }), new T.Color("#ffd694"), PIECES, "alimento");
  behindWall(bolus.mesh.material as T.Material);
  const dots = marks(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ opacity: 0.92, ...soft }), new T.Color("#ffffff"), DOTS, "ar-e-urina");
  const root = new T.Group();
  root.add(bolus.ghost, bolus.mesh, dots.ghost, dots.mesh);
  let key = "",
    known = "",
    legs: Leg[] | undefined,
    lines: Breath[] | undefined,
    renal: ReturnType<typeof filtrate>,
    motor: Wire[] | undefined;
  const p = new T.Vector3(),
    q = new T.Vector3(),
    m = new T.Matrix4(),
    size = new T.Vector3(),
    turn = new T.Quaternion(),
    axis = new T.Vector3(0.3, 1, 0.2).normalize(),
    tint = new T.Color(),
    other = new T.Color();

  /** Assenta as peças no perfil, procura as do sistema e refaz o caminho quando chega alguma nova. */
  function build(system: string, female: boolean, parts: Iterable<Piece>) {
    const all = [...parts];
    for (const part of all) fitProfile(part.mesh, part.raw, female);
    setNeighbours(system);
    if (!["gut", "lung", "kidney", "nerve"].includes(system)) {
      key = known = "";
      legs = lines = renal = motor = undefined;
      return;
    }
    const now = [system, female, all.length].join("/");
    if (now === known) return;
    known = now;
    key = system;
    const find = (re: RegExp) => all.find((x) => re.test(x.raw))?.mesh;
    legs = system === "gut" ? meal(find) : undefined;
    lines = system === "lung" ? breaths(find) : undefined;
    renal = system === "kidney" ? filtrate(all) : undefined;
    motor = system === "nerve" ? wires(find) : undefined;
  }

  /** `scale`: marcas maiores quando o corpo inteiro está na tela. */
  function tick(t: number, level: number, show: boolean, scale: number) {
    bolus.show(show && !!legs);
    dots.show(show && (!!lines || !!renal || !!motor));
    passClock.at.w = 0;
    if (key === "gut" && legs) {
      placeOn(legs, t, p);
      // A parede abre em volta do bolo e aperta 2,6 cm atrás dele.
      placeOn(legs, Math.min(1, t + 0.004), q);
      const speed = q.distanceTo(p) / 0.004 || 1;
      passClock.at.set(p.x, p.y, p.z, smooth(t / 0.05) * smooth((1 - t) / 0.02));
      placeOn(legs, Math.max(0, t - Math.min(0.06, 0.026 / speed)), q);
      passClock.behind.set(q.x, q.y, q.z, 0);
      for (let k = 0; k < PIECES; k++) {
        const at = t - k * 0.0038;
        const tube = placeOn(legs, Math.max(0, at), p);
        let n = 0;
        while (n < looks.length - 2 && looks[n + 1].t < at) n++;
        const a = looks[n],
          b = looks[n + 1],
          u = smooth((at - a.t) / (b.t - a.t));
        // Nunca maior que o tubo, para não furar a parede.
        const r = Math.min(mix(a.size, b.size, u) * (0.86 + 0.28 * ((k * 0.618) % 1)) * mix(1, scale, 0.4), tube * 0.9) * smooth(at / 0.012) * smooth((1 - at) / 0.01);
        bolus.put(
          k,
          m.compose(p, turn.setFromAxisAngle(axis, k * 1.7 + t * 9), size.setScalar(Math.max(1e-6, r))),
          tint.set(a.color).lerp(other.set(b.color), u).multiplyScalar(0.92 + 0.16 * ((k * 0.37) % 1)),
          tube * 1.35 + 0.004,
        );
      }
      bolus.ready();
    } else if (key === "lung" && lines) {
      // Entra na inspiração e sai na expiração, junto com o movimento dos pulmões: há bolinhas no caminho inteiro o tempo todo,
      // do nariz aos alvéolos, e na virada elas só param e voltam.
      const go = (0.5 - 0.5 * Math.cos(2 * Math.PI * t)) * BREATH, inward = smooth(0.5 + 2.4 * Math.sin(2 * Math.PI * t));
      for (let k = 0; k < DOTS; k++) {
        const line = lines[k % lines.length],
          seed = (k * 0.618034) % 1;
        const u = (go + seed) % 1;
        const seen = smooth(u / 0.03) * smooth((1 - u) / 0.05);
        along(line.points, u, p);
        // Gira dentro do tubo e só se espalha na ponta, já no meio do pulmão.
        const swirl = k * 2.4 + go * 5,
          spread = between(line.tube, u) * 0.5 + 0.008 * smooth((u - 0.92) / 0.08);
        p.x += Math.cos(swirl) * spread * (0.3 + 0.7 * seed);
        p.y += Math.sin(swirl * 1.3) * spread * 0.4;
        p.z += Math.sin(swirl) * spread * (0.3 + 0.7 * seed);
        dots.put(k, m.compose(p, turn.identity(), size.setScalar(Math.max(1e-7, 0.0017 * scale * (0.6 + 0.4 * level) * seen))), tint.set("#c9b8ff").lerp(other.set("#8fe0ff"), inward), u > line.inside ? 0.09 : 0.03);
      }
      dots.ready();
    } else if (key === "nerve" && motor) {
      let n = 0;
      // Com o corpo inteiro na tela, o nervo tem um ou dois pontos de largura: o sinal cresce mais que as outras marcas.
      const grow = Math.max(0.6, (scale / 1.25) ** 4);
      for (const { side, points, long } of motor)
        for (let a = 0; a < Math.ceil(long / APART); a++) {
          const head = (a + ((t * PASSES) % 1)) * APART;
          for (let k = 0; k < BEADS && n < DOTS; k++) {
            const u = (head - k * 0.0042) / long;
            along(points, u, p);
            const r = 0.0021 * grow * (1 - 0.18 * k) * (0.6 + 0.4 * level) * smooth(u / 0.012) * smooth((1 - u) / 0.012);
            dots.put(n++, m.compose(p, turn.identity(), size.setScalar(Math.max(1e-7, r))), tint.set(side > 0 ? "#ffe08a" : "#a5ecff"), 0.1);
          }
        }
      for (; n < DOTS; n++) dots.put(n, m.makeScale(0, 0, 0), tint, 0);
      dots.ready();
    } else if (key === "kidney" && renal) {
      let n = 0;
      // O corte abre os rins: nada fica desenhado na metade que saiu.
      const cut = (renal[0].mesh.material as T.Material).clippingPlanes?.[0];
      const put = (r: number, color: string, wall: number) => {
        if (n >= DOTS) return;
        const gone = cut && cut.distanceToPoint(p) < 0 && wall > 0.02;
        dots.put(n++, m.compose(p, turn.identity(), size.setScalar(gone ? 1e-7 : Math.max(1e-7, r * scale * (0.6 + 0.4 * level)))), tint.set(color), wall);
      };
      for (const kidney of renal) {
        kidney.lines.forEach((line, i) => {
          for (let k = 0; k < 4; k++) {
            // O filtrado anda junto com as etapas: córtex, pirâmide e, na última, a pelve renal.
            const u = t * 1.12 - k * 0.035 - (i % 3) * 0.012;
            along(line, u, p);
            put(0.0011 * smooth(u / 0.04) * smooth((1 - u) / 0.05), "#ffe7a0", 0.045);
          }
        });
        // O rim não para: a urina desce o ureter em pequenos jatos o tempo todo.
        for (let jet = 0; jet < 4; jet++)
          for (let k = 0; k < 5; k++) {
            const u = (t * 3 + jet / 4 + (kidney.side === "L" ? 0.12 : 0)) % 1.06 - k * 0.012;
            along(kidney.ureter, u, p);
            put(0.0016 * smooth(u / 0.03) * smooth((1 - u) / 0.02), "#f6cc45", 0.012);
          }
      }
      for (; n < DOTS; n++) dots.put(n, m.makeScale(0, 0, 0), tint, 0);
      dots.ready();
    }
  }
  return {
    root,
    build,
    tick,
    dispose() {
      bolus.dispose();
      dots.dispose();
    },
  };
}
