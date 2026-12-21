import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { biologicalMaterial } from "./labTissue";
import { isUnit, unitModel } from "./unitModels";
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
  if (isUnit(kind)) {
    unitModel(kind, add);
    return;
  }
  function part(name: string, info: string, color: string, geos: T.BufferGeometry[], step = 0) {
    const geom = geos.length === 1 ? geos[0] : mergeGeometries(geos);
    add(new T.Mesh(geom, biologicalMaterial(color, "cell")), name, info, color, step);
  }
  if (kind === "cell") {
    part(
      "Membrana plasmática",
      "Bicamada lipídica que seleciona o trânsito de substâncias e recebe sinais.",
      "#419f99",
      [new T.SphereGeometry(1, 96, 72).scale(0.99, 0.87, 0.79)],
      0,
    );
    part(
      "Envoltório nuclear",
      "Duas membranas separam o nucleoplasma do citosol. Os poros controlam a passagem de RNA e proteínas.",
      "#867cc7",
      [ball(-0.12, 0.06, 0, 0.34, 0.32, 0.32)],
      0,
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
      "A membrana interna abriga a cadeia respiratória. Acompanhe suas dobras em Cristas.",
      "#df7842",
      mito.map(([x, y, z]) => ball(x, y, z, 0.185, 0.108, 0.125)),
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
    const red = (x: number, y: number, z: number, angle: number) => {
      const geo = new T.SphereGeometry(1, 44, 32),
        p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (0.12 + 0.62 * (p.getX(i) ** 2 + p.getY(i) ** 2)));
      geo.computeVertexNormals();
      return geo.scale(0.255, 0.255, 0.255).rotateY(angle).translate(x, y, z);
    };
    part(
      "Hemácias",
      "Discos bicôncavos. Na circulação humana, as hemácias maduras transportam oxigênio pela hemoglobina e não têm núcleo.",
      "#c1253a",
      [red(-0.64, 0.28, 0.1, 0.52), red(-0.63, -0.32, 0, 1.06), red(0.63, -0.35, 0.02, -0.42)],
      -0.3,
    );
    part(
      "Neutrófilo",
      "Leucócito da imunidade inata. O núcleo segmentado e os grânulos ajudam a reconhecê-lo.",
      "#af92ca",
      [ball(0.11, 0.125, 0, 0.425)],
      0,
    );
    part(
      "Núcleo multilobulado",
      "Os lobos pertencem ao mesmo núcleo, unidos por pontes estreitas.",
      "#673779",
      [
        ball(-0.064, 0.17, 0.02, 0.13),
        ball(0.14, 0.275, 0, 0.14),
        ball(0.243, 0.04, 0.01, 0.14),
        curve(
          [
            [-0.064, 0.17, 0.02],
            [0.14, 0.275, 0],
            [0.243, 0.04, 0.01],
          ],
          0.039,
        ),
      ],
      0.19,
    );
    part(
      "Grânulos",
      "Compartimentos com proteínas e enzimas que participam da defesa.",
      "#f5c5c0",
      series(50, (i) =>
        ball(0.11 + 0.327 * Math.sin(i * 2.4), 0.125 + 0.316 * Math.cos(i * 2.4), 0.155 * Math.sin(i), 0.018),
      ),
      0.24,
    );
    part(
      "Plaquetas",
      "Fragmentos derivados de megacariócitos. Participam da formação do tampão hemostático.",
      "#d7a867",
      series(6, (i) => ball(0.72 + 0.108 * Math.sin(i * 2), 0.19 + 0.072 * i, 0.035, 0.073, 0.041, 0.052)),
      0.3,
    );
  }
}
