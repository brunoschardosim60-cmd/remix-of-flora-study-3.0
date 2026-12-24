import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { biologicalMaterial } from "./labTissue";
import { isUnit, unitModel } from "./unitModels";
import { epithelialCell } from "./epithelialCells";
import { mitosisModel } from "./mitosisModel";
type Vec = [number, number, number];
type Add = (mesh: T.Mesh, name: string, detail: string, color: string, step: number) => void;
const ball = (x: number, y: number, z: number, a: number, b = a, c = a) =>
  new T.SphereGeometry(1, 24, 16).scale(a, b, c).translate(x, y, z);
const curve = (points: Vec[], width: number) =>
  new T.TubeGeometry(
    new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v))),
    Math.max(16, points.length * 2),
    width,
    9,
    false,
  );
// Cross-sections with a smooth, flattened lumen and rounded rims.
function cisterna(points: Vec[], radius: number, depth: number) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  const geo = new T.TubeGeometry(path, 56, radius, 14, false);
  const pos = geo.attributes.position;
  for (let j = 0; j <= 56; j++) {
    const c = path.getPointAt(j / 56);
    const taper = 0.06 + 0.94 * Math.min(1, Math.sqrt(Math.min(j, 56 - j) / 3));
    for (let k = 0; k <= 14; k++) {
      const i = j * 15 + k;
      pos.setXYZ(
        i,
        c.x + (pos.getX(i) - c.x) * taper,
        c.y + (pos.getY(i) - c.y) * taper,
        c.z + (pos.getZ(i) - c.z) * depth * taper,
      );
    }
  }
  geo.computeVertexNormals();
  return geo;
}
export const roughPoint = (k: number, t: number): Vec => [
  -0.11 + (0.404 + k * 0.058) * Math.cos(t),
  0.04 + (0.38 + k * 0.056) * Math.sin(t),
  -0.07 + 0.023 * Math.sin(5.5 * t + 0.25 * k),
];
const series = <T>(n: number, fn: (i: number) => T) => Array.from({ length: n }, (_, i) => fn(i));
export function microModel(kind: string, add: Add) {
  if (kind === "hepatocyte" || kind === "proximalCell") return epithelialCell(kind, add);
  if (isUnit(kind)) {
    unitModel(kind, add);
    return;
  }
  if (kind === "mitosis") {
    mitosisModel(add);
    return;
  }
  function part(name: string, info: string, color: string, geos: T.BufferGeometry[], step = 0) {
    const geom = geos.length === 1 ? geos[0] : mergeGeometries(geos);
    const mesh = new T.Mesh(geom, biologicalMaterial(color, "cell"));
    add(mesh, name, info, color, step);
    return mesh;
  }
  if (kind === "cell") {
    part(
      "Membrana plasmática",
      "É a capa da célula, feita de duas camadas de gordura. Escolhe o que entra e o que sai e recebe os sinais de fora.",
      "#419f99",
      [new T.SphereGeometry(1, 96, 72).scale(0.99, 0.87, 0.79)],
      0,
    );
    // Envoltório nuclear: duas bicamadas, com um espaço estreito entre elas. No corte aparecem as duas.
    part(
      "Envoltório nuclear",
      "São as duas membranas em volta do núcleo. Os poros controlam o que entra e o que sai.",
      "#867cc7",
      [ball(-0.12, 0.06, 0, 0.34, 0.32, 0.32), ball(-0.12, 0.06, 0, 0.325, 0.305, 0.305)],
      0,
    );
    // Poros: anéis espalhados de modo uniforme pela superfície (espiral de Fibonacci).
    part(
      "Poros nucleares",
      "São os furos do envoltório do núcleo. Controlam o que entra e o que sai.",
      "#c9c2f2",
      series(70, (i) => {
        const y = 1 - (2 * (i + 0.5)) / 70,
          r = Math.sqrt(1 - y * y),
          a = i * 2.39996;
        const n = new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
        const at = n.clone().multiply(new T.Vector3(0.334, 0.314, 0.314)).add(new T.Vector3(-0.12, 0.06, 0));
        return new T.TorusGeometry(0.016, 0.006, 6, 14)
          .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), n))
          .translate(at.x, at.y, at.z);
      }),
      0.05,
    );
    part("Nucléolo", "É onde começa a montagem dos ribossomos, as máquinas que fabricam proteínas.", "#e28ac1", [
      ball(-0.13, 0.07, -0.07, 0.119),
    ]);
    part(
      "Cromatina",
      "É o DNA enrolado em proteínas. As partes mais soltas são mais fáceis de ler.",
      "#ece2ff",
      [
        curve(
          series(130, (i) => [
            -0.12 + 0.21 * Math.sin(0.19 * i),
            0.06 + 0.19 * Math.cos(0.19 * i),
            0.115 * Math.sin(0.56 * i),
          ]),
          0.014,
        ),
      ],
    );
    const folds = series(4, (k) =>
      cisterna(
        series(32, (i) => roughPoint(k, 1.56 + i * 0.066)),
        0.022,
        3.6,
      ),
    );
    for (const t of [1.72, 2.82, 3.5]) {
      const [x, y, z] = roughPoint(0, t);
      folds.push(curve([[x * 0.837 - 0.019, y * 0.85 + 0.01, z], ...series(4, (k) => roughPoint(k, t))], 0.018));
    }
    part(
      "Retículo rugoso",
      "É um labirinto de membranas coberto de ribossomos. Aqui são feitas as proteínas que vão para fora da célula ou para as membranas.",
      "#6099d5",
      folds,
      0.12,
    );
    part(
      "Ribossomos 80S",
      "São as máquinas que fabricam proteínas, seguindo a receita do RNA mensageiro. Uns ficam soltos; outros, presos ao retículo.",
      "#ffe499",
      series(90, (i) => {
        if (i < 72) {
          const k = i % 4,
            t = 1.713 + Math.floor(i / 4) * 0.101;
          const [x, y, z] = roughPoint(k, t);
          return ball(x, y, z + 0.084, 0.0165, 0.0165, 0.015);
        }
        return ball(0.417 + 0.174 * Math.cos(i * 1.31), 0.03 + 0.193 * Math.sin(i * 1.02), -0.1, 0.018);
      }),
      0.3,
    );
    part(
      "Retículo liso",
      "É uma rede de tubos sem ribossomos. Fabrica gorduras e guarda cálcio.",
      "#78cdc9",
      series(5, (k) =>
        curve(
          series(26, (i) => [
            -0.45 + i * 0.023,
            -0.41 - k * 0.045 + 0.043 * Math.sin(i * 0.6),
            -0.16 + 0.045 * Math.cos(i * 0.7 + k),
          ]),
          0.018,
        ),
      ),
      0.17,
    );
    part(
      "Complexo de Golgi",
      "É o correio da célula: termina as proteínas, separa e manda cada uma para o seu lugar.",
      "#e495ad",
      series(5, (k) =>
        cisterna(
          series(18, (i) => [
            0.28 + i * 0.021,
            0.32 + k * 0.044 + 0.056 * Math.sin(i * 0.18),
            -0.12 + 0.025 * Math.cos(i * 0.32),
          ]),
          0.02,
          3.3,
        ),
      ),
      0.24,
    );
    part(
      "Vesículas",
      "São bolsinhas que levam a carga de uma parte da célula para outra, ou até a superfície.",
      "#ffc8cb",
      series(7, (i) => ball(0.69 + 0.065 * Math.cos(i * 2.3), 0.18 + i * 0.038, -0.14, 0.025)),
      0.28,
    );
    const mito: Vec[] = [
      [0.52, -0.28, -0.078],
      [-0.69, -0.303, -0.078],
      [0.15, 0.656, -0.078],
    ];
    part(
      "Mitocôndrias",
      "São as usinas de energia. A membrana de fora é lisa, e a de dentro é dobrada. Aqui se faz a maior parte do ATP, a energia da célula.",
      "#df7842",
      mito.flatMap(([x, y, z]) => [ball(x, y, z, 0.185, 0.108, 0.125), ball(x, y, z, 0.172, 0.097, 0.113)]),
      -0.098,
    );
    part(
      "Cristas mitocondriais",
      "São as dobras da membrana de dentro. Elas dão mais espaço para fabricar ATP.",
      "#ffcc67",
      mito.flatMap(([x, y, z]) =>
        series(7, (i) => {
          const offset = (i - 3) * 0.041;
          const side = i % 2 ? 1 : -1;
          const limit = 0.092 * Math.sqrt(1 - (offset / 0.185) ** 2);
          return curve(
            series(20, (j) => [
              x + offset + 0.008 * Math.sin(j * 0.33),
              y + side * limit * (1 - j * 0.083),
              z + 0.013 + 0.013 * Math.sin(j * 0.19),
            ]),
            0.009,
          );
        }),
      ),
      0.12,
    );
    part(
      "Lisossomos",
      "São bolsas ácidas que digerem o que a célula engoliu e as peças velhas dela mesma.",
      "#bed45f",
      [ball(0.14, -0.39, -0.14, 0.075), ball(-0.777, 0.217, -0.097, 0.071)],
      0.21,
    );
    part(
      "Peroxissomos",
      "São bolsinhas que quebram gorduras e desfazem substâncias tóxicas, como a água oxigenada.",
      "#9fd17a",
      [
        ball(-0.42, -0.2, 0.22, 0.05),
        ball(0.4, 0.12, 0.3, 0.045),
        ball(-0.3, 0.5, 0.2, 0.048),
        ball(0.6, -0.05, 0.05, 0.04),
        ball(0.4, 0.12, 0.3, 0.018, 0.018, 0.022),
        ball(-0.42, -0.2, 0.22, 0.02, 0.02, 0.024),
      ],
      0.2,
    );

    // Citoesqueleto: as três famílias de filamentos, cada uma como peça própria.
    let seed = 17;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const shell = (n: T.Vector3, k: number) => new T.Vector3(n.x * 0.99 * k, n.y * 0.87 * k, n.z * 0.79 * k);
    const direction = () => {
      const y = rand() * 2 - 1,
        a = rand() * Math.PI * 2,
        r = Math.sqrt(1 - y * y);
      return new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    };
    const nucleus = new T.Vector3(-0.12, 0.06, 0);
    const centre = new T.Vector3(0.36, -0.02, 0.1);
    part(
      "Microtúbulos",
      "São os fios mais grossos do esqueleto da célula. Saem de perto dos centríolos e servem de trilho para a carga.",
      "#b9e7ff",
      series(24, () => {
        const end = shell(direction(), 0.93);
        const mid = centre.clone().lerp(end, 0.5);
        // Contorna o núcleo em vez de atravessá-lo.
        const away = mid.clone().sub(nucleus);
        if (away.length() < 0.42) mid.add(away.normalize().multiplyScalar(0.42 - away.length() + 0.04));
        return curve([centre.toArray(), mid.toArray(), end.toArray()] as Vec[], 0.0055);
      }),
      0.08,
    );
    part(
      "Filamentos intermediários",
      "São cabos resistentes que seguram a forma da célula e o núcleo no lugar.",
      "#d7c6a8",
      series(14, () => {
        const n = direction();
        const from = nucleus.clone().add(n.clone().multiply(new T.Vector3(0.35, 0.33, 0.33)));
        const to = shell(n, 0.92);
        const side = new T.Vector3().crossVectors(n, new T.Vector3(0.3, 1, 0.2)).normalize();
        return curve(
          series(9, (j) => {
            const t = j / 8;
            return from.clone().lerp(to, t).addScaledVector(side, 0.025 * Math.sin(t * 9 + rand())).toArray() as Vec;
          }),
          0.004,
        );
      }),
      0.1,
    );
    part(
      "Microfilamentos",
      "São os fios mais finos do esqueleto da célula. Ficam logo abaixo da membrana e ajudam na forma e no movimento.",
      "#f2a0a0",
      series(150, () => {
        const n = direction();
        const tangent = new T.Vector3().crossVectors(n, direction()).normalize();
        const a = shell(n, 0.955);
        const b = shell(n.clone().addScaledVector(tangent, 0.16).normalize(), 0.955);
        const c = shell(n.clone().addScaledVector(tangent, 0.32).normalize(), 0.955);
        return new T.TubeGeometry(new T.CatmullRomCurve3([a, b, c]), 8, 0.0028, 4, false);
      }),
      0.02,
    );
    // Dois centríolos perpendiculares, cada um com nove grupos de três microtúbulos.
    const centriole = (axis: T.Vector3, at: T.Vector3) =>
      series(27, (i) => {
        const group = Math.floor(i / 3),
          lane = i % 3;
        const a = (group / 9) * Math.PI * 2 + lane * 0.09;
        const r = 0.03 - lane * 0.0035;
        return new T.CylinderGeometry(0.0045, 0.0045, 0.09, 6)
          .translate(Math.cos(a) * r, 0, Math.sin(a) * r)
          .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis))
          .translate(at.x, at.y, at.z);
      });
    part(
      "Centríolos",
      "São dois cilindros iguais perto do núcleo, um em pé e o outro deitado. Organizam os microtúbulos.",
      "#9fe3d8",
      [...centriole(new T.Vector3(0, 1, 0), centre), ...centriole(new T.Vector3(1, 0, 0), centre.clone().add(new T.Vector3(0.05, 0.06, 0)))],
      0.06,
    );

    // Secreção: vesículas saem do Golgi, seguem até a membrana e se fundem a ela.
    const golgiExit = new T.Vector3(0.62, 0.47, -0.12);
    const exits = series(8, (i) => shell(new T.Vector3(0.6 + 0.3 * Math.cos(i * 1.7), 0.55 + 0.35 * Math.sin(i * 2.3), 0.2 * Math.sin(i)).normalize(), 0.965));
    const secretory = new T.InstancedMesh(new T.SphereGeometry(0.028, 14, 10), biologicalMaterial("#ffb3c1", "cell"), exits.length);
    const place = (t: number) => {
      const m = new T.Matrix4(),
        q = new T.Quaternion(),
        p = new T.Vector3(),
        size = new T.Vector3();
      exits.forEach((end, i) => {
        const life = (t * 0.12 + i / exits.length) % 1;
        // Nos últimos 15% do caminho a vesícula achata contra a membrana, como na fusão.
        const fuse = Math.max(0, (life - 0.85) / 0.15);
        p.copy(golgiExit).lerp(end, Math.min(1, life / 0.85));
        m.compose(p, q, size.set(1 + fuse * 0.6, 1 - fuse * 0.85, 1 + fuse * 0.6));
        secretory.setMatrixAt(i, m);
      });
      secretory.instanceMatrix.needsUpdate = true;
    };
    place(0);
    secretory.userData.tick = (_dt: number, t: number) => {
      place(t);
      return true;
    };
    add(
      secretory,
      "Vesículas de secreção",
      "Saem do complexo de Golgi, vão até a membrana, se juntam a ela e soltam a carga fora da célula.",
      "#ffb3c1",
      0.28,
    );
  } else if (kind === "virus") {
    part(
      "Envelope lipídico",
      "É uma capa que o vírus leva da célula que invadiu. Muitos vírus não têm envelope.",
      "#389596",
      [ball(0, 0, 0, 0.754)],
      -0.04,
    );
    const spike: T.BufferGeometry[] = [],
      heads: T.BufferGeometry[] = [];
    for (let i = 0; i < 92; i++) {
      const u = (i + 0.5) / 92,
        y = 1 - 2 * u,
        r = Math.sqrt(1 - y * y),
        a = i * 2.39996,
        x = r * Math.cos(a),
        z = r * Math.sin(a);
      spike.push(
        curve(
          [
            [x * 0.73, y * 0.73, z * 0.73],
            [x * 0.881, y * 0.881, z * 0.881],
          ],
          0.019,
        ),
      );
      heads.push(ball(x * 0.89, y * 0.89, z * 0.89, 0.054));
    }
    part(
      "Hastes das espículas",
      "São as hastes que prendem as pontas de fora ao envelope, neste modelo.",
      "#ffac76",
      spike,
      -0.01,
    );
    part(
      "Domínios de ligação",
      "São as pontas de fora. Elas podem reconhecer a célula em que o vírus vai entrar.",
      "#f28064",
      heads,
      -0.01,
    );
    part(
      "Matriz proteica",
      "Neste exemplo, segura o envelope por dentro e o liga ao resto do vírus.",
      "#e2b268",
      [ball(0, 0, 0, 0.665)],
      0,
    );
    part(
      "Capsídeo",
      "É a casca de proteína que protege as instruções do vírus. Neste modelo ela tem 20 faces.",
      "#8972bf",
      [new T.IcosahedronGeometry(0.61, 0)],
      0.16,
    );
    part(
      "Genoma de RNA",
      "São as instruções do vírus, aqui em RNA. Há vírus de DNA também. O vírus não tem ribossomos: usa os da célula que invade.",
      "#ffcfaa",
      [
        curve(
          series(180, (i) => [0.33 * Math.sin(i * 0.23), 0.32 * Math.cos(i * 0.23), 0.22 * Math.sin(i * 0.45)]),
          0.022,
        ),
      ],
      0.34,
    );
  } else if (kind === "ribosome") {
    part(
      "Subunidade maior · 60S",
      "É a metade maior, que emenda os aminoácidos. O S mede a velocidade com que a peça afunda, e não o peso: por isso 60S com 40S dá 80S, e não 100S.",
      "#4f999b",
      [
        ball(-0.035, 0.32, -0.18, 0.63, 0.38, 0.32),
        ball(-0.34, 0.54, -0.17, 0.215),
        ball(0.36, 0.43, -0.14, 0.26),
      ],
      -0.31,
    );
    part(
      "Subunidade menor · 40S",
      "É a metade menor. Segura o RNA mensageiro e confere se a peça que chegou é a certa.",
      "#6879c1",
      [ball(0, -0.32, -0.13, 0.62, 0.226, 0.32), ball(0.4, -0.265, -0.12, 0.24)],
      0.32,
    );
    part(
      "RNA mensageiro",
      "É a receita da proteína. O ribossomo lê de três em três letras; cada trio se chama códon. A leitura vai da ponta 5′ para a 3′.",
      "#f3a748",
      [
        curve(
          [
            [-0.95, -0.14, 0.16],
            [-0.53, -0.05, 0.19],
            [0, -0.06, 0.21],
            [0.58, -0.05, 0.19],
            [0.95, 0.05, 0.17],
          ],
          0.033,
        ),
      ],
    );
    const titles = ["Sítio E · saída", "Sítio P · peptidil", "Sítio A · entrada"];
    const details = [
      "É a saída (sítio E). O RNA transportador já entregou o aminoácido e vai embora.",
      "É o lugar do meio (sítio P). Segura o RNA transportador que está com a proteína em formação.",
      "É a chegada (sítio A). Aqui entra o RNA transportador com o próximo aminoácido da receita.",
    ];
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.273;
      part(
        titles[i],
        details[i],
        ["#8bcab2", "#ff967b", "#efd16a"][i],
        [
          curve(
            [
              [x, -0.018, 0.215],
              [x + 0.01, 0.1, 0.23],
              [x + 0.081, 0.18, 0.185],
              [x - 0.04, 0.24, 0.16],
              [x - 0.034, 0.36, 0.18],
            ],
            0.034,
          ),
          ball(x, -0.018, 0.22, 0.073, 0.033, 0.046),
        ],
        0.1,
      );
    }
    part(
      "Aminoácido",
      "É a peça que vai entrar na proteína: o aminoácido que acabou de chegar.",
      "#ed7954",
      [ball(0.24, 0.41, 0.18, 0.061)],
      0.12,
    );
    part(
      "Cadeia polipeptídica",
      "É a proteína saindo. Ela cresce um aminoácido por vez.",
      "#ed98b7",
      series(8, (i) => ball(-0.035 - 0.039 * i, 0.406 + 0.059 * i, 0.18 + 0.053 * Math.sin(i), 0.049)),
      0.22,
    );
  } else if (kind === "blood") {
    bloodSmear(part);
  }
}

/**
 * Sangue periférico com todas as células na mesma escala: 1 μm vale 0,068 (hemácia de 7,5 μm).
 * Tamanhos, proporções e funções de OpenStax A&P 2e, 18.3 e 18.4. A quantidade de cada célula é ilustrativa.
 */
const um = 0.068;
export const erythrocyte = (x: number, y: number, z: number, rx: number, ry: number) => {
  const geo = new T.SphereGeometry(1, 40, 28),
    p = geo.attributes.position;
  // Disco bicôncavo: grosso na borda e fino no centro.
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (0.12 + 0.62 * (p.getX(i) ** 2 + p.getY(i) ** 2)));
  geo.computeVertexNormals();
  return geo
    .scale(3.75 * um, 3.75 * um, 3.75 * um)
    .rotateX(rx)
    .rotateY(ry)
    .translate(x, y, z);
};
function bloodSmear(part: (name: string, info: string, color: string, geos: T.BufferGeometry[], step?: number) => T.Mesh) {
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const ring = (n: number, cx: number, cy: number, r: number, size: number, spread: number) =>
    series(n, (i) => {
      const a = i * 2.39996,
        d = r * Math.sqrt((i + 0.5) / n);
      return ball(cx + d * Math.cos(a), cy + d * Math.sin(a), spread * Math.sin(i * 1.7), size);
    });
  const lobes = (centers: Vec[], size: number) => [
    ...centers.map(([x, y, z]) => ball(x, y, z, size, size * 0.82, size * 0.7)),
    curve(centers, size * 0.32),
  ];

  const white: [number, number, number][] = [
    [-1.02, 0.46, 5.5],
    [0.04, 0.56, 5.5],
    [0.98, 0.5, 4.5],
    [-0.62, -0.52, 3.75],
    [0.56, -0.56, 8],
  ];
  // Hemácias espalhadas entre os leucócitos, sem atravessá-los.
  const reds: T.BufferGeometry[] = [];
  for (let tries = 0; reds.length < 24 && tries < 900; tries++) {
    const x = -1.75 + rand() * 3.5,
      y = -1.25 + rand() * 2.5,
      z = -0.35 + rand() * 0.5;
    const clear = white.every(([cx, cy, r]) => Math.hypot(x - cx, y - cy) > r * um + 0.3);
    const taken = reds.some((g) => {
      g.computeBoundingSphere();
      return g.boundingSphere!.center.distanceTo(new T.Vector3(x, y, z)) < 0.5;
    });
    if (clear && !taken) reds.push(erythrocyte(x, y, z, (rand() - 0.5) * 1.8, (rand() - 0.5) * 1.8));
  }
  part(
    "Hemácias",
    "São discos de 7 a 8 milésimos de milímetro, afundados no meio, e isso facilita a troca de gases. Não têm núcleo nem mitocôndrias. Cada uma leva cerca de 300 milhões de moléculas de hemoglobina e vive até 120 dias.",
    "#c1253a",
    reds,
  );

  const [nx, ny] = white[0];
  part(
    "Neutrófilo",
    "É o glóbulo branco mais comum: de 50 a 70% deles. Chega primeiro às infecções e engole os micróbios, sobretudo bactérias. Mede de 10 a 12 milésimos de milímetro.",
    "#d9c7e4",
    [ball(nx, ny, 0, 5.5 * um, 5.5 * um, 4.6 * um)],
  ).userData.glass = 0.36;
  part(
    "Núcleo do neutrófilo",
    "O núcleo é dividido em 2 a 5 partes, ligadas por pontes finas. Quanto mais velha a célula, mais partes.",
    "#5d2e7a",
    lobes(
      [
        [nx - 0.16, ny + 0.06, 0.02],
        [nx - 0.02, ny + 0.17, 0],
        [nx + 0.14, ny + 0.06, 0.02],
        [nx + 0.08, ny - 0.13, 0],
      ],
      0.085,
    ),
  );
  part(
    "Grânulos do neutrófilo",
    "São grãos finos, lilás-claros, com substâncias que matam micróbios.",
    "#e9b7d0",
    ring(70, nx, ny, 0.3, 0.014, 0.18),
  );

  const [ex, ey] = white[1];
  part(
    "Eosinófilo",
    "São de 2 a 4% dos glóbulos brancos. Aumentam nas alergias, nas infecções por vermes e em algumas doenças autoimunes. Medem de 10 a 12 milésimos de milímetro.",
    "#f2d4c6",
    [ball(ex, ey, 0, 5.5 * um, 5.5 * um, 4.6 * um)],
  ).userData.glass = 0.36;
  part(
    "Núcleo do eosinófilo",
    "O núcleo tem 2 ou 3 partes, menos dividido que o do neutrófilo.",
    "#5a2d74",
    lobes(
      [
        [ex - 0.13, ey + 0.05, 0.02],
        [ex + 0.13, ey + 0.05, 0.02],
      ],
      0.1,
    ),
  );
  part(
    "Grânulos do eosinófilo",
    "São grãos grandes, que ficam laranja-avermelhados na lâmina. Têm substâncias contra a histamina e contra vermes.",
    "#e8613c",
    ring(46, ex, ey - 0.03, 0.3, 0.03, 0.18),
  );

  const [bx, by] = white[2];
  part(
    "Basófilo",
    "É o mais raro: menos de 1% dos glóbulos brancos. Solta histamina e heparina e aumenta a inflamação. Mede de 8 a 10 milésimos de milímetro.",
    "#cbc6e6",
    [ball(bx, by, 0, 4.5 * um, 4.5 * um, 3.8 * um)],
  ).userData.glass = 0.36;
  part(
    "Núcleo do basófilo",
    "O núcleo tem duas partes, mas quase não se vê, porque os grãos o cobrem.",
    "#4a2a6c",
    lobes(
      [
        [bx - 0.09, by + 0.03, 0],
        [bx + 0.09, by - 0.02, 0],
      ],
      0.08,
    ),
  );
  part(
    "Grânulos do basófilo",
    "São grãos grandes, que ficam azul-escuros ou roxos na lâmina. São tantos que escondem o núcleo.",
    "#2f2370",
    ring(34, bx, by, 0.25, 0.036, 0.16),
  );

  const [lx, ly] = white[3];
  part(
    "Linfócito",
    "São de 20 a 30% dos glóbulos brancos. Há três tipos: NK, B e T. Alguns guardam a memória das infecções e vivem muitos anos. Medem de 6 a 14 milésimos de milímetro.",
    "#b8cdee",
    [ball(lx, ly, 0, 3.75 * um, 3.75 * um, 3.3 * um)],
  ).userData.glass = 0.36;
  part(
    "Núcleo do linfócito",
    "O núcleo é redondo e inteiro. No linfócito pequeno ele ocupa quase toda a célula, e sobra só uma beirada em volta.",
    "#3f2768",
    [ball(lx + 0.015, ly + 0.01, 0, 0.2, 0.195, 0.17)],
  );

  const [mx, my] = white[4];
  part(
    "Monócito",
    "É o maior glóbulo branco: de 12 a 20 milésimos de milímetro. São de 2 a 8% do total. Quando sai do sangue e entra nos tecidos, vira macrófago, uma célula que engole restos e micróbios.",
    "#c4c8de",
    [ball(mx, my, 0, 8 * um, 7.6 * um, 6.4 * um)],
  ).userData.glass = 0.36;
  part(
    "Núcleo do monócito",
    "Núcleo recortado, em forma de ferradura.",
    "#674a8c",
    [new T.TorusGeometry(0.2, 0.105, 18, 40, 4.2).scale(1, 0.92, 0.72).rotateZ(2.2).translate(mx + 0.04, my - 0.02, 0)],
  );

  const plates: Vec[] = [
    [1.5, -0.2, 0.1],
    [1.62, -0.38, -0.05],
    [1.42, -0.46, 0.12],
    [-1.55, -0.95, 0.05],
    [-0.05, -1.08, 0.15],
    [-1.62, 1.02, -0.1],
    [1.18, 1.12, 0.08],
  ];
  part(
    "Plaquetas",
    "Não são células inteiras: são pedaços de uma célula grande, o megacariócito. Ajudam a parar o sangramento e a consertar o tecido. Vivem cerca de 10 dias e medem de 2 a 4 milésimos de milímetro.",
    "#d9b07e",
    plates.map(([x, y, z], i) => new T.SphereGeometry(1, 18, 12).scale(1.6 * um, 1.3 * um, 0.55 * um).rotateZ(i).rotateX(0.5 * Math.sin(i)).translate(x, y, z)),
  );
}

