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
      "Bicamada lipídica que seleciona o trânsito de substâncias e recebe sinais.",
      "#419f99",
      [new T.SphereGeometry(1, 96, 72).scale(0.99, 0.87, 0.79)],
      0,
    );
    // Envoltório nuclear: duas bicamadas, com um espaço estreito entre elas. No corte aparecem as duas.
    part(
      "Envoltório nuclear",
      "Duas membranas separam o nucleoplasma do citosol. Os poros controlam a passagem de RNA e proteínas.",
      "#867cc7",
      [ball(-0.12, 0.06, 0, 0.34, 0.32, 0.32), ball(-0.12, 0.06, 0, 0.325, 0.305, 0.305)],
      0,
    );
    // Poros: anéis espalhados de modo uniforme pela superfície (espiral de Fibonacci).
    part(
      "Poros nucleares",
      "Aberturas que atravessam as duas membranas do envoltório nuclear e controlam o que entra e sai do núcleo.",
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
    part("Nucléolo", "Local de processamento do RNA ribossômico e montagem inicial das subunidades.", "#e28ac1", [
      ball(-0.13, 0.07, -0.07, 0.119),
    ]);
    part(
      "Cromatina",
      "DNA associado a proteínas. Regiões menos compactas costumam ser mais acessíveis à transcrição.",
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
      "Recebe proteínas destinadas à secreção e às membranas durante a tradução.",
      "#6099d5",
      folds,
      0.12,
    );
    part(
      "Ribossomos 80S",
      "Complexos de RNA e proteínas que traduzem RNA mensageiro. Aqui aparecem livres e ligados ao retículo.",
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
      "Rede tubular envolvida na síntese de lipídios e no armazenamento de cálcio.",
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
      "Cisternas modificam e separam proteínas para diferentes destinos.",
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
      "Transportam carga entre compartimentos e até a superfície celular.",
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
      "Têm duas membranas: a externa, lisa, e a interna, dobrada em cristas. É nelas que se produz a maior parte do ATP da célula.",
      "#df7842",
      mito.flatMap(([x, y, z]) => [ball(x, y, z, 0.185, 0.108, 0.125), ball(x, y, z, 0.172, 0.097, 0.113)]),
      -0.098,
    );
    part(
      "Cristas mitocondriais",
      "Dobras da membrana interna ampliam a superfície disponível para a produção de ATP.",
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
      "Compartimentos ácidos cujas enzimas degradam material captado ou reciclado.",
      "#bed45f",
      [ball(0.14, -0.39, -0.14, 0.075), ball(-0.777, 0.217, -0.097, 0.071)],
      0.21,
    );
    part(
      "Peroxissomos",
      "Pequenas vesículas com enzimas do metabolismo de lipídios e da desintoxicação, como a que desfaz o peróxido de hidrogênio.",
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
      "Os filamentos mais grossos do citoesqueleto. Partem da região dos centríolos e servem de trilho para vesículas e organelas.",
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
      "Cabos resistentes do citoesqueleto que dão sustentação mecânica e ligam o envoltório nuclear à periferia.",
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
      "Os filamentos mais finos do citoesqueleto. Formam uma malha logo abaixo da membrana e participam da forma e do movimento da célula.",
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
      "Dois centríolos idênticos ficam perto do núcleo, perpendiculares entre si. Organizam os microtúbulos.",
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
      "Brotam do complexo de Golgi, levam a carga até a membrana plasmática e se fundem a ela para liberar o conteúdo fora da célula.",
      "#ffb3c1",
      0.28,
    );
  } else if (kind === "virus") {
    part(
      "Envelope lipídico",
      "Membrana adquirida da célula hospedeira. Muitos vírus não possuem envelope.",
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
      "Ancoram as glicoproteínas de superfície ao envelope deste modelo.",
      "#ffac76",
      spike,
      -0.01,
    );
    part(
      "Domínios de ligação",
      "Regiões externas que podem reconhecer receptores celulares.",
      "#f28064",
      heads,
      -0.01,
    );
    part(
      "Matriz proteica",
      "Neste exemplo, sustenta o envelope e o conecta aos componentes internos.",
      "#e2b268",
      [ball(0, 0, 0, 0.665)],
      0,
    );
    part(
      "Capsídeo",
      "Conjunto proteico que protege o material genético. Aqui foi representado com simetria icosaédrica.",
      "#8972bf",
      [new T.IcosahedronGeometry(0.61, 0)],
      0.16,
    );
    part(
      "Genoma de RNA",
      "Este exemplo contém RNA. Há também vírus com genoma de DNA. O vírion não possui ribossomos.",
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
      "O RNA ribossômico participa da catálise da ligação peptídica. S indica sedimentação, por isso 60S e 40S formam 80S.",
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
      "Posiciona o RNA mensageiro e participa da conferência entre códon e anticódon.",
      "#6879c1",
      [ball(0, -0.32, -0.13, 0.62, 0.226, 0.32), ball(0.4, -0.265, -0.12, 0.24)],
      0.32,
    );
    part(
      "RNA mensageiro",
      "A sequência de códons é lida no sentido 5′ para 3′. Cada códon tem três nucleotídeos.",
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
      "O RNA transportador sem aminoácido deixa o ribossomo.",
      "Mantém o RNA transportador ligado à cadeia antes da transferência.",
      "Recebe o RNA transportador com o próximo aminoácido, de acordo com o códon.",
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
      "Carga do RNA transportador no sítio A, antes da formação da nova ligação.",
      "#ed7954",
      [ball(0.24, 0.41, 0.18, 0.061)],
      0.12,
    );
    part(
      "Cadeia polipeptídica",
      "A cadeia em formação se alonga a cada ciclo de tradução.",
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
    "Discos bicôncavos de 7 a 8 μm, grossos na borda e finos no centro, o que aumenta a superfície para as trocas de gases. Não têm núcleo nem mitocôndrias. Cada uma leva cerca de 300 milhões de moléculas de hemoglobina e vive até 120 dias.",
    "#c1253a",
    reds,
  );

  const [nx, ny] = white[0];
  part(
    "Neutrófilo",
    "O leucócito mais comum: 50 a 70% dos leucócitos, com 10 a 12 μm. Chega primeiro às infecções e fagocita, sobretudo bactérias.",
    "#d9c7e4",
    [ball(nx, ny, 0, 5.5 * um, 5.5 * um, 4.6 * um)],
  ).userData.glass = 0.36;
  part(
    "Núcleo do neutrófilo",
    "Núcleo de 2 a 5 lobos unidos por pontes finas; os lobos aumentam com a idade da célula.",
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
    "Grânulos finos, lilás-claros, com lisozima, peróxido de hidrogênio e defensinas.",
    "#e9b7d0",
    ring(70, nx, ny, 0.3, 0.014, 0.18),
  );

  const [ex, ey] = white[1];
  part(
    "Eosinófilo",
    "2 a 4% dos leucócitos, com 10 a 12 μm. Aumenta nas alergias, nas infecções por vermes parasitas e em algumas doenças autoimunes.",
    "#f2d4c6",
    [ball(ex, ey, 0, 5.5 * um, 5.5 * um, 4.6 * um)],
  ).userData.glass = 0.36;
  part(
    "Núcleo do eosinófilo",
    "Núcleo de 2 a 3 lobos, menos segmentado que o do neutrófilo.",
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
    "Grânulos grandes, vermelho-alaranjados na coloração com eosina. Contêm moléculas anti-histamínicas e toxinas contra vermes parasitas.",
    "#e8613c",
    ring(46, ex, ey - 0.03, 0.3, 0.03, 0.18),
  );

  const [bx, by] = white[2];
  part(
    "Basófilo",
    "Menos de 1% dos leucócitos, com 8 a 10 μm. Libera histamina e heparina e intensifica a inflamação.",
    "#cbc6e6",
    [ball(bx, by, 0, 4.5 * um, 4.5 * um, 3.8 * um)],
  ).userData.glass = 0.36;
  part(
    "Núcleo do basófilo",
    "Núcleo de dois lobos, difícil de ver porque os grânulos o cobrem.",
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
    "Grânulos grandes, azul-escuros a roxos na coloração básica. São tantos que escondem o núcleo.",
    "#2f2370",
    ring(34, bx, by, 0.25, 0.036, 0.16),
  );

  const [lx, ly] = white[3];
  part(
    "Linfócito",
    "20 a 30% dos leucócitos. Os pequenos medem 6 a 9 μm, os grandes 10 a 14 μm. Há três tipos, NK, B e T, e as células de memória vivem por muitos anos.",
    "#b8cdee",
    [ball(lx, ly, 0, 3.75 * um, 3.75 * um, 3.3 * um)],
  ).userData.glass = 0.36;
  part(
    "Núcleo do linfócito",
    "Núcleo simples, sem lobos. No linfócito pequeno ele ocupa quase toda a célula, e o citoplasma fica como um halo.",
    "#3f2768",
    [ball(lx + 0.015, ly + 0.01, 0, 0.2, 0.195, 0.17)],
  );

  const [mx, my] = white[4];
  part(
    "Monócito",
    "O maior leucócito: 12 a 20 μm e 2 a 8% do total. Nos tecidos, vira macrófago.",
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
    "Não são células: são fragmentos do citoplasma de megacariócitos, com 2 a 4 μm. Vivem cerca de 10 dias, atuam na hemostasia e liberam fatores de crescimento para o reparo dos tecidos.",
    "#d9b07e",
    plates.map(([x, y, z], i) => new T.SphereGeometry(1, 18, 12).scale(1.6 * um, 1.3 * um, 0.55 * um).rotateZ(i).rotateX(0.5 * Math.sin(i)).translate(x, y, z)),
  );
}

