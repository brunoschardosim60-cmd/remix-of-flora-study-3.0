import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { biologicalMaterial, type Finish } from "./labTissue";

// Unidades funcionais de cada órgão, em esquema tridimensional sem escala.
// Os textos seguem OpenStax Anatomy and Physiology 2e (seções 12.2, 19.2, 22.1, 23.6 e 25.4).
type Vec = [number, number, number];
type Add = (mesh: T.Mesh, name: string, detail: string, color: string, step: number) => void;
export const unitKinds = ["myocyte", "alveolus", "lobule", "nephron", "neuron"] as const;
export type UnitKind = (typeof unitKinds)[number];
export const isUnit = (kind: string): kind is UnitKind => (unitKinds as readonly string[]).includes(kind);

const V = (p: Vec) => new T.Vector3(...p);
const series = <R>(n: number, fn: (i: number) => R) => Array.from({ length: n }, (_, i) => fn(i));
/** Sequência pseudoaleatória fixa: o modelo é igual em toda abertura. */
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const ball = (p: Vec, a: number, b = a, c = a, detail = 20) =>
  new T.SphereGeometry(1, detail, Math.max(8, Math.round(detail * 0.7))).scale(a, b, c).translate(...p);
/** Cilindro de a até b, com raio inicial e final. */
function rod(a: Vec, b: Vec, r0: number, r1 = r0, segments = 12) {
  const from = V(a),
    dir = V(b).sub(from);
  const length = dir.length();
  const geo = new T.CylinderGeometry(r1, r0, length, segments, 1, false).translate(0, length / 2, 0);
  const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
  return geo.applyMatrix4(new T.Matrix4().compose(from, q, new T.Vector3(1, 1, 1)));
}
/** Tubo curvo com raio que varia de r0 a r1 ao longo do trajeto. */
function tube(points: Vec[], r0: number, r1 = r0, radial = 10) {
  const path = new T.CatmullRomCurve3(points.map(V));
  const n = Math.max(24, points.length * 6);
  const geo = new T.TubeGeometry(path, n, 1, radial, false);
  const pos = geo.attributes.position;
  for (let j = 0; j <= n; j++) {
    const c = path.getPointAt(j / n),
      r = r0 + (r1 - r0) * (j / n);
    for (let k = 0; k <= radial; k++) {
      const i = j * (radial + 1) + k;
      pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * r, c.y + (pos.getY(i) - c.y) * r, c.z + (pos.getZ(i) - c.z) * r);
    }
  }
  geo.computeVertexNormals();
  return geo;
}
/** Elipsoide achatado apoiado sobre uma superfície com a normal indicada. */
function patch(center: Vec, normal: T.Vector3, a: number, b: number, c: number) {
  const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), normal.clone().normalize());
  return new T.SphereGeometry(1, 16, 10)
    .scale(a, b, c)
    .applyMatrix4(new T.Matrix4().compose(V(center), q, new T.Vector3(1, 1, 1)));
}
/** Esfera aberta em cunha voltada para o observador (+z), para mostrar o interior. */
function opened(center: Vec, r: number, gap = 1.9, sy = 1) {
  return new T.SphereGeometry(r, 48, 32, Math.PI / 2 + gap / 2, Math.PI * 2 - gap)
    .scale(1, sy, 1)
    .translate(...center);
}
const ring = (center: Vec, r: number, tubeR: number, normal: T.Vector3) => {
  const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), normal.clone().normalize());
  return new T.TorusGeometry(r, tubeR, 8, 28).applyMatrix4(
    new T.Matrix4().compose(V(center), q, new T.Vector3(1, 1, 1)),
  );
};

export function unitModel(kind: UnitKind, add: Add) {
  function part(
    name: string,
    info: string,
    color: string,
    geos: T.BufferGeometry[],
    finish: Finish = "cell",
    open = false,
  ) {
    const geom = geos.length === 1 ? geos[0] : mergeGeometries(geos.map((g) => g.index ? g.toNonIndexed() : g));
    const material = biologicalMaterial(color, finish);
    if (open) material.side = T.DoubleSide;
    add(new T.Mesh(geom, material), name, info, color, 0);
  }

  if (kind === "myocyte") {
    // Três cardiomiócitos em fila. O do meio está aberto para mostrar o interior.
    const r = 0.2,
      d1 = -0.35,
      d2 = 0.43,
      sarcomere = 0.106;
    const zLines = series(8, (i) => d1 + 0.012 + i * sarcomere).filter((x) => x < d2 - 0.01);
    const fibrils = series(9, (k): [number, number] => [
      0.115 * Math.cos((k / 9) * Math.PI * 2),
      0.115 * Math.sin((k / 9) * Math.PI * 2) - 0.02,
    ]).filter(([, z]) => z < 0.09);
    part(
      "Sarcolema",
      "É a membrana da célula do músculo do coração. As células são curtas e ramificadas, e formam uma rede que aperta junta.",
      "#a8434b",
      [
        new T.CapsuleGeometry(r, 0.42, 8, 28).rotateZ(Math.PI / 2).translate(-0.68, 0, 0),
        new T.CapsuleGeometry(r, 0.34, 8, 28).rotateZ(Math.PI / 2).translate(0.74, 0, 0),
        new T.CylinderGeometry(r, r, d2 - d1, 40, 1, true, Math.PI / 2, Math.PI)
          .rotateZ(Math.PI / 2)
          .translate((d1 + d2) / 2, 0, 0),
        rod([0.16, 0.12, -0.08], [0.6, 0.66, -0.12], 0.14, 0.12, 24),
        ball([0.6, 0.66, -0.12], 0.12, 0.12, 0.12, 24),
      ],
      "muscle",
      true,
    );
    part(
      "Núcleo central",
      "Em geral há um só, no centro da célula. Algumas têm dois ou mais.",
      "#5b3f86",
      [ball([0.04, 0, -0.03], 0.12, 0.07, 0.07), ball([-0.68, 0, 0], 0.11, 0.065, 0.065), ball([0.74, 0, 0], 0.1, 0.06, 0.06)],
    );
    part(
      "Miofibrilas · filamentos finos (actina)",
      "São os fios que encurtam e fazem a célula apertar. As faixas claras têm os filamentos finos, de actina.",
      "#e7a7a2",
      fibrils.map(([y, z]) => rod([d1 + 0.01, y, z], [d2 - 0.01, y, z], 0.03, 0.03, 10)),
      "muscle",
    );
    part(
      "Banda A · filamentos grossos (miosina)",
      "É a faixa escura, com os filamentos grossos, de miosina. A miosina puxa a actina, e o conjunto encurta.",
      "#7d2733",
      fibrils.flatMap(([y, z]) =>
        zLines.slice(0, -1).map((x) => rod([x + sarcomere * 0.24, y, z], [x + sarcomere * 0.76, y, z], 0.036, 0.036, 18)),
      ),
      "muscle",
    );
    part(
      "Discos Z",
      "Marcam o começo e o fim de cada sarcômero, a peça que se repete ao longo do fio. É ela que deixa a célula listrada.",
      "#f3dcc6",
      fibrils.flatMap(([y, z]) => zLines.map((x) => rod([x - 0.004, y, z], [x + 0.004, y, z], 0.042, 0.042, 12))),
    );
    part(
      "Túbulos T",
      "São tubos que a membrana faz para dentro da célula. Por eles o sinal elétrico chega até o fundo. No coração ficam só na altura dos discos Z.",
      "#d9b25f",
      zLines.flatMap((x) => [rod([x, 0.2, -0.02], [x, 0.04, -0.05], 0.011), rod([x, -0.2, -0.02], [x, -0.06, -0.06], 0.011)]),
    );
    part(
      "Retículo sarcoplasmático",
      "É um depósito de cálcio. A cada batimento ele solta o cálcio, e a célula aperta.",
      "#7fb7c4",
      fibrils.slice(0, 5).flatMap(([y, z], f) =>
        zLines.slice(0, -1).map((x) =>
          tube(
            series(9, (i) => {
              const t = i / 8;
              return [x + 0.012 + t * (sarcomere - 0.024), y + 0.04 * Math.cos(t * 6.3 + f), z + 0.04 * Math.sin(t * 6.3 + f)] as Vec;
            }),
            0.006,
          ),
        ),
      ),
    );
    part(
      "Mitocôndrias",
      "Há muitas delas entre os fios. Dão a energia para o coração bater sem parar.",
      "#c9763d",
      series(46, (i) => {
        const angle = Math.PI * (0.55 + 0.9 * rnd(i)),
          radius = 0.07 + 0.1 * rnd(i + 50);
        const x = d1 + 0.05 + (d2 - d1 - 0.1) * rnd(i + 100);
        return ball([x, radius * Math.cos(angle) * 1.1, radius * Math.sin(angle) * 0.9 - 0.03], 0.042, 0.017, 0.017, 14);
      }),
    );
    const disc = (x: number) => [
      new T.CylinderGeometry(r * 0.99, r * 0.99, 0.014, 40, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(x, 0, 0),
      new T.CylinderGeometry(r * 0.99, r * 0.99, 0.014, 40, 1, false, Math.PI, Math.PI)
        .rotateZ(Math.PI / 2)
        .translate(x + 0.035, 0, 0),
      new T.BoxGeometry(0.035, 0.012, 0.39).translate(x + 0.0175, 0, 0),
    ];
    part(
      "Discos intercalares",
      "É a emenda entre duas células, em forma de degraus. Segura uma na outra e deixa o sinal elétrico passar.",
      "#e5c15a",
      [...disc(d1 - 0.02), ...disc(d2 - 0.02)],
    );
    part(
      "Junções comunicantes",
      "São canais entre células vizinhas. O sinal elétrico passa por eles e se espalha depressa.",
      "#5fc29a",
      [d1 - 0.02, d2 - 0.02].flatMap((x) => series(7, (i) => rod([x, 0.012, -0.17 + i * 0.05], [x + 0.035, 0.012, -0.17 + i * 0.05], 0.007))),
    );
    part(
      "Desmossomos",
      "São como botões que prendem uma célula na outra, para não se soltarem quando o coração aperta.",
      "#3e2a2a",
      [d1 - 0.02, d2 - 0.02].flatMap((x) =>
        series(6, (i) => {
          const a = Math.PI * (0.15 + i * 0.14);
          return ball([x + (a < Math.PI / 2 ? 0 : 0.035), 0.17 * Math.cos(a), -0.17 * Math.sin(a) * 0.8], 0.01, 0.03, 0.03, 10);
        }),
      ),
    );
    part(
      "Capilar",
      "O músculo do coração tem muitos capilares, os vasos de sangue mais finos. O sangue deles traz o oxigênio que as mitocôndrias gastam.",
      "#b02c3a",
      [tube([[-1.05, -0.34, -0.2], [-0.4, -0.3, -0.22], [0.2, -0.33, -0.18], [1.05, -0.3, -0.22]], 0.051, 0.043, 24)],
      "vessel",
    );
    return;
  }

  if (kind === "alveolus") {
    const sac: Vec = [0.32, 0, -0.05];
    const around = series(8, (i): Vec => {
      const a = (i / 8) * Math.PI * 2;
      return [sac[0] + 0.3 * Math.cos(a) * 0.95, sac[1] + 0.3 * Math.sin(a), sac[2] - 0.12 - 0.05 * Math.cos(2 * a)];
    });
    const front: Vec = [0.3, -0.02, 0.2];
    const frontR = 0.24;
    part(
      "Bronquíolo respiratório",
      "É o último tipo de bronquíolo. Já tem alguns alvéolos na parede e começa a trocar gases. Depois dele vem o ducto alveolar.",
      "#d58a8a",
      [tube([[-1.05, 0.3, 0], [-0.8, 0.24, 0], [-0.55, 0.14, 0]], 0.095), ball([-0.72, 0.33, 0.02], 0.06), ball([-0.62, 0.06, -0.03], 0.055)],
      "lung",
    );
    part(
      "Ducto alveolar",
      "A parede dele é quase toda feita de entradas de alvéolos. Leva o ar até os sacos alveolares.",
      "#dd9a96",
      [
        tube([[-0.56, 0.14, 0], [-0.3, 0.06, -0.02], [-0.06, 0.02, -0.04]], 0.1),
        ...series(5, (i) => ball([-0.48 + i * 0.1, 0.12 - i * 0.025 + (i % 2 ? 0.07 : -0.07), (i % 2 ? -0.05 : 0.04)], 0.075)),
      ],
      "lung",
    );
    part(
      "Sacos alveolares",
      "São cachos de alvéolos no fim do caminho. Somados, os milhões de alvéolos dão uma área enorme para trocar gases.",
      "#e7aaa6",
      [ball(sac, 0.22, 0.22, 0.22, 32), ...around.map((p) => ball(p, 0.2, 0.2, 0.2, 28))],
      "lung",
    );
    part(
      "Alvéolo em corte",
      "É uma bolsinha de ar de parede muito fina. Aqui o oxigênio passa para o sangue, e o gás carbônico sai dele.",
      "#f0bdb7",
      [opened(front, frontR, 2.2)],
      "lung",
      true,
    );
    const inner = (polar: number, azimuth: number, lift = 0): Vec => {
      const n = new T.Vector3(Math.sin(polar) * Math.cos(azimuth), Math.cos(polar), -Math.sin(polar) * Math.abs(Math.sin(azimuth)) - 0.2).normalize();
      return [front[0] + n.x * (frontR - 0.012 - lift), front[1] + n.y * (frontR - 0.012 - lift), front[2] + n.z * (frontR - 0.012 - lift)];
    };
    const normalAt = (p: Vec) => V(p).sub(V(front)).normalize();
    part(
      "Pneumócitos tipo I",
      "São células chatas e finas, que cobrem até 97% do alvéolo. Com a parede do capilar, somam só cerca de 0,0005 mm entre o ar e o sangue.",
      "#f7d9d2",
      series(6, (i) => {
        const p = inner(0.7 + i * 0.35, 1.1 + i * 0.9);
        return patch(p, normalAt(p), 0.085, 0.07, 0.009);
      }),
    );
    part(
      "Pneumócitos tipo II",
      "São células mais gordinhas, no meio das finas. Soltam o surfactante, que não deixa o alvéolo murchar.",
      "#d77fa0",
      series(3, (i) => {
        const p = inner(1.25 + i * 0.5, 2.2 + i * 1.6, 0.01);
        return ball(p, 0.04, 0.036, 0.036, 16);
      }),
    );
    part(
      "Corpos lamelares (surfactante)",
      "É onde a célula guarda o surfactante, uma mistura de gorduras e proteínas, antes de soltá-lo.",
      "#fbe7a1",
      series(3, (i) => {
        const p = inner(1.25 + i * 0.5, 2.2 + i * 1.6, 0.035);
        return mergeGeometries(series(4, (k) => ball([p[0] + 0.012 * Math.cos(k * 1.6), p[1] + 0.012 * Math.sin(k * 1.6), p[2] + 0.008], 0.01).toNonIndexed()));
      }),
    );
    const macro: Vec = [front[0] - 0.03, front[1] - 0.08, front[2] - 0.05];
    part(
      "Macrófago alveolar",
      "É uma célula de defesa que anda pelo alvéolo e come poeira e micróbios que entraram com o ar.",
      "#9d7bb8",
      [
        ball(macro, 0.06, 0.05, 0.05, 20),
        ...series(4, (i) => {
          const a = i * 1.7;
          return rod(macro, [macro[0] + 0.1 * Math.cos(a), macro[1] + 0.08 * Math.sin(a), macro[2] + 0.02], 0.018, 0.006, 8);
        }),
      ],
    );
    const centers = [sac, ...around];
    part(
      "Rede capilar",
      "Os capilares, os vasos de sangue mais finos, envolvem cada alvéolo como uma rede. Só uma parede finíssima separa o sangue do ar.",
      "#b5455d",
      centers.flatMap((c, k) =>
        series(4, (i) => {
          const tilt = i * 0.8 + k;
          return tube(
            series(13, (j): Vec => {
              const t = -1.2 + (j / 12) * 2.4;
              const n = new T.Vector3(Math.cos(t), Math.sin(t) * Math.cos(tilt), Math.sin(t) * Math.sin(tilt) + 0.15).normalize();
              return [c[0] + n.x * 0.226, c[1] + n.y * 0.226, c[2] + n.z * 0.226];
            }),
            0.015,
          );
        }),
      ),
      "vessel",
    );
    part(
      "Arteríola pulmonar · sangue com pouco oxigênio",
      "É um ramo fino da artéria pulmonar. Traz do coração o sangue com pouco oxigênio e mais gás carbônico.",
      "#4d6fb8",
      [tube([[-1.05, -0.12, -0.08], [-0.5, -0.2, -0.1], [-0.05, -0.28, -0.12], [0.2, -0.3, -0.2]], 0.045, 0.022)],
      "vessel",
    );
    part(
      "Vênula pulmonar · sangue oxigenado",
      "Recolhe o sangue que acabou de receber oxigênio e o leva às veias pulmonares, rumo ao átrio esquerdo.",
      "#c8323c",
      [tube([[0.5, 0.25, -0.28], [0.72, 0.32, -0.25], [1.05, 0.5, -0.2]], 0.022, 0.045)],
      "vessel",
    );
    part(
      "Fibras elásticas",
      "São como elásticos em volta das entradas dos alvéolos. Esticam quando o ar entra e ajudam o pulmão a encolher quando ele sai.",
      "#e9cf6b",
      [ring([sac[0] - 0.19, sac[1] + 0.02, sac[2] + 0.05], 0.09, 0.008, new T.Vector3(1, 0, 0)), ...around.slice(0, 5).map((p) => ring(p, 0.09, 0.007, V(p).sub(V(sac))))],
    );
    part(
      "Poros alveolares",
      "Pequenas aberturas entre alvéolos vizinhos. Ajudam a igualar a pressão do ar entre eles.",
      "#7a3a46",
      series(4, (i) => {
        const a = around[i],
          b = around[(i + 1) % 8];
        const m: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + 0.06];
        return ring(m, 0.022, 0.006, V(b).sub(V(a)));
      }),
    );
    return;
  }

  if (kind === "lobule") {
    const R = 0.88,
      depth = 0.5;
    const corners = series(6, (k): Vec => [R * Math.cos((k * Math.PI) / 3), R * Math.sin((k * Math.PI) / 3), 0]);
    // Distância do centro até a borda do hexágono numa direção.
    const edge = (phi: number) => {
      const local = ((phi % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3);
      return (R * Math.cos(Math.PI / 6)) / Math.cos(local - Math.PI / 6);
    };
    const along = (c: Vec, z: number): [Vec, Vec] => [[c[0], c[1], -depth], [c[0], c[1], z]];
    part(
      "Veia central",
      "Recebe o sangue que passou pelas células do fígado. Daqui ele vai para as veias hepáticas e para a veia cava inferior.",
      "#4b3f7d",
      [rod(...along([0, 0, 0], 0.03), 0.075, 0.075, 28)],
      "vessel",
    );
    const triad = (offset: number) =>
      corners.map((c) => {
        const t = new T.Vector3(-c[1], c[0], 0).normalize().multiplyScalar(offset);
        return [c[0] * 0.97 + t.x, c[1] * 0.97 + t.y, 0] as Vec;
      });
    part(
      "Espaço porta",
      "Fica em cada canto do lóbulo. Junta três canais: um ramo da veia porta, um da artéria hepática e um ducto de bile.",
      "#efe0c8",
      corners.map((c) => rod([c[0] * 0.97, c[1] * 0.97, -depth], [c[0] * 0.97, c[1] * 0.97, 0.005], 0.15, 0.15, 24)),
      "viscera",
    );
    part(
      "Ramo da veia porta",
      "Traz o sangue que vem do intestino, cheio de nutrientes. Fica em cada canto do lóbulo.",
      "#6b5ca8",
      triad(0).map((c) => rod(...along(c, 0.03), 0.055, 0.055, 20)),
      "vessel",
    );
    part(
      "Ramo da artéria hepática",
      "Traz sangue com oxigênio. Ele se mistura ao da veia porta na entrada dos sinusoides.",
      "#c43c3c",
      triad(0.085).map((c) => rod(...along(c, 0.03), 0.024, 0.024, 14)),
      "vessel",
    );
    part(
      "Dúctulo biliar",
      "Recebe a bile que as células do fígado fabricam. Com a veia porta e a artéria hepática, forma a tríade portal.",
      "#4f9a5c",
      triad(-0.085).map((c) => rod(...along(c, 0.03), 0.026, 0.026, 14)),
      "vessel",
    );
    const plates = [
      ...series(16, (i) => [(i / 16) * Math.PI * 2 + 0.08, 0.1] as const),
      ...series(16, (i) => [((i + 0.5) / 16) * Math.PI * 2 + 0.08, 0.34] as const),
    ];
    part(
      "Lâminas de hepatócitos",
      "São fileiras de células em volta da veia central. Elas tratam os nutrientes, fabricam proteínas do sangue e fazem a bile.",
      "#c98d5b",
      plates.flatMap(([phi, start]) => {
        const end = edge(phi) - 0.07;
        const cells = Math.max(1, Math.floor((end - start) / 0.078));
        return series(cells, (j) =>
          series(4, (layer) => {
            const radius = start + 0.039 + j * 0.078;
            return new T.BoxGeometry(0.072, 0.068, depth / 4 - 0.012)
              .rotateZ(phi)
              .translate(radius * Math.cos(phi), radius * Math.sin(phi), -depth + (layer + 0.5) * (depth / 4));
          }),
        ).flat();
      }),
      "viscera",
    );
    const gaps = series(32, (i) => (i / 32) * Math.PI * 2 + 0.08 + Math.PI / 32);
    part(
      "Sinusoides",
      "São capilares cheios de furos entre as fileiras de células. O sangue corre dos cantos para a veia central, bem junto das células.",
      "#9c3550",
      gaps.flatMap((phi) => {
        const end = edge(phi) - 0.05;
        return [-0.06, -0.3].map((z) =>
          tube(
            series(6, (j): Vec => {
              const radius = 0.1 + ((end - 0.1) * j) / 5;
              return [radius * Math.cos(phi), radius * Math.sin(phi), z];
            }),
            0.012,
            0.012,
            8,
          ),
        );
      }),
      "vessel",
    );
    part(
      "Células de Kupffer",
      "São células de defesa em forma de estrela, dentro dos sinusoides. Tiram do sangue micróbios e células velhas.",
      "#6e4126",
      series(10, (i) => {
        const phi = gaps[(i * 7) % 32],
          radius = 0.25 + 0.5 * rnd(i);
        const c: Vec = [radius * Math.cos(phi), radius * Math.sin(phi), -0.04];
        return mergeGeometries([
          ball(c, 0.022, 0.022, 0.022, 12).toNonIndexed(),
          ...series(3, (k) => rod(c, [c[0] + 0.045 * Math.cos(k * 2.1 + i), c[1] + 0.045 * Math.sin(k * 2.1 + i), c[2]], 0.008, 0.003, 6).toNonIndexed()),
        ]);
      }),
    );
    part(
      "Canalículos biliares",
      "São canais finíssimos entre as células do fígado. A bile corre por eles para os cantos, no sentido contrário ao do sangue.",
      "#5cae5f",
      plates.map(([phi, start]) => {
        const end = edge(phi) - 0.06;
        return tube([[start * Math.cos(phi), start * Math.sin(phi), 0.008], [((start + end) / 2) * Math.cos(phi), ((start + end) / 2) * Math.sin(phi), 0.008], [end * Math.cos(phi), end * Math.sin(phi), 0.008]], 0.007, 0.007, 6);
      }),
    );
    return;
  }

  if (kind === "nephron") {
    const G: Vec = [-0.45, 0.6, 0];
    part(
      "Glomérulo",
      "É um novelo de capilares, os vasos de sangue mais finos. A pressão alta empurra água e coisas pequenas do sangue para dentro da cápsula.",
      "#b8323f",
      [
        tube(
          series(240, (i): Vec => {
            const t = (i / 239) * Math.PI;
            const r = 0.085 + 0.025 * Math.sin(t * 9);
            return [G[0] + r * Math.sin(t) * Math.cos(t * 15), G[1] + r * Math.cos(t), G[2] + r * Math.sin(t) * Math.sin(t * 15)];
          }),
          0.013,
          0.013,
          8,
        ),
      ],
      "vessel",
    );
    part(
      "Podócitos",
      "São células que abraçam os capilares com braços em forma de dedos. Os espaços entre os dedos fazem parte do filtro.",
      "#f2d9c6",
      series(12, (i) => {
        const polar = Math.acos(1 - 2 * ((i + 0.5) / 12)),
          az = i * 2.4;
        const n = new T.Vector3(Math.sin(polar) * Math.cos(az), Math.cos(polar), Math.sin(polar) * Math.sin(az));
        return patch([G[0] + n.x * 0.112, G[1] + n.y * 0.112, G[2] + n.z * 0.112], n, 0.03, 0.022, 0.012);
      }),
    );
    part(
      "Cápsula glomerular (de Bowman)",
      "É o copinho em volta do novelo. Recebe o líquido filtrado e o passa para o túbulo.",
      "#e8c9b8",
      [opened(G, 0.17, 1.9)],
      "kidney",
      true,
    );
    const pole: Vec = [G[0] - 0.06, G[1] + 0.16, 0];
    part(
      "Arteríola aferente",
      "Leva o sangue para o novelo. É mais larga que a de saída, e isso ajuda a manter a pressão alta lá dentro.",
      "#c8323c",
      [tube([[-1.05, 1.0, 0.05], [-0.8, 0.92, 0.03], [-0.6, 0.82, 0.01], pole, [G[0] - 0.03, G[1] + 0.07, 0]], 0.038, 0.03)],
      "vessel",
    );
    part(
      "Células justaglomerulares",
      "São células da parede da arteríola de entrada. Quando a pressão ou o fluxo caem, soltam renina, que ajuda a subir a pressão.",
      "#e07a8a",
      series(8, (i) => {
        const a = (i / 8) * Math.PI * 2;
        return ball([-0.6 + 0.012 * Math.cos(a), 0.82 + 0.045 * Math.cos(a), 0.045 * Math.sin(a)], 0.018);
      }),
    );
    part(
      "Arteríola eferente",
      "Leva o sangue para fora do novelo e é mais estreita. Depois se divide nos capilares que envolvem os túbulos.",
      "#a4304a",
      [tube([[G[0] + 0.02, G[1] + 0.07, 0], [G[0] + 0.02, G[1] + 0.18, 0.01], [-0.32, 0.92, 0.04], [-0.15, 0.98, 0.06], [0.05, 0.95, 0.08]], 0.026, 0.024)],
      "vessel",
    );
    const pct: Vec[] = [
      [G[0] + 0.1, G[1] - 0.13, 0],
      [-0.2, 0.42, 0.05],
      [-0.08, 0.55, 0.1],
      [-0.22, 0.66, 0.12],
      [-0.06, 0.74, 0.02],
      [0.06, 0.62, -0.06],
      [-0.1, 0.46, -0.08],
      [0.04, 0.36, -0.04],
      [-0.06, 0.24, 0],
    ];
    part(
      "Túbulo contorcido proximal",
      "É o primeiro trecho do tubo, cheio de curvas e com uma franja por dentro. Devolve ao sangue a maior parte da água, do sódio, da glicose e dos aminoácidos.",
      "#d98f5f",
      [tube(pct, 0.045)],
      "kidney",
    );
    part(
      "Alça do néfron · ramo descendente",
      "Desce para o fundo do rim. A parte fina deixa a água sair.",
      "#e0b070",
      [tube([[-0.06, 0.24, 0], [-0.07, 0.1, 0], [-0.07, -0.05, 0]], 0.042, 0.03), tube([[-0.07, -0.05, 0], [-0.075, -0.5, 0], [-0.06, -0.8, 0], [-0.02, -0.88, 0]], 0.022)],
      "kidney",
    );
    part(
      "Alça do néfron · ramo ascendente",
      "Sobe de volta. Começa fina e fica grossa. A parte grossa tira sódio e cloro do líquido e não deixa a água passar.",
      "#c9a04a",
      [tube([[-0.02, -0.88, 0], [0.03, -0.8, 0], [0.05, -0.6, 0]], 0.022), tube([[0.05, -0.6, 0], [0.06, -0.2, 0], [0.07, 0.15, 0], [0.08, 0.32, 0.02]], 0.036, 0.04)],
      "kidney",
    );
    const contact: Vec = [-0.5, 0.82, 0.07];
    part(
      "Túbulo contorcido distal",
      "É o último trecho do tubo, também cheio de curvas. Passa encostado no próprio glomérulo antes de chegar ao ducto coletor.",
      "#7fb0c9",
      [tube([[0.08, 0.32, 0.02], [0.02, 0.52, 0.08], [-0.22, 0.74, 0.12], contact, [-0.32, 0.9, 0.1], [-0.02, 0.86, 0.12], [0.22, 0.8, 0.06], [0.42, 0.72, 0.02], [0.53, 0.66, 0]], 0.038)],
      "kidney",
    );
    part(
      "Mácula densa",
      "É um grupo de células na parede do túbulo distal, encostado na arteríola de entrada. Percebe o sódio do líquido e ajuda a controlar quanto o rim filtra.",
      "#3c6f99",
      [ball([contact[0] + 0.02, contact[1], contact[2] + 0.035], 0.05, 0.032, 0.022, 20)],
    );
    part(
      "Ducto coletor",
      "Junta o líquido de vários néfrons e desce até a papila. Aqui o hormônio ADH decide quanta água volta para o sangue.",
      "#6c8fb2",
      [tube([[0.58, 1.02, 0], [0.57, 0.6, 0], [0.56, 0, 0], [0.55, -0.6, 0], [0.54, -1.02, 0]], 0.05, 0.075)],
      "kidney",
    );
    part(
      "Capilares peritubulares e vasos retos",
      "São capilares em volta dos túbulos. Recebem de volta a água e as coisas boas que o tubo devolveu.",
      "#a24a6a",
      [
        tube([[0.05, 0.95, 0.08], [0.15, 0.7, 0.14], [0.02, 0.5, 0.16], [0.14, 0.35, 0.12], [0.25, 0.2, 0.1], [0.26, -0.7, 0.08], [0.32, -0.84, 0.08], [0.38, -0.7, 0.08], [0.38, 0.2, 0.08], [0.45, 0.5, 0.1]], 0.012),
        tube([[-0.15, 0.98, 0.06], [-0.3, 0.6, -0.12], [-0.12, 0.42, -0.14], [0.0, 0.3, -0.12], [0.18, 0.15, -0.1], [0.18, -0.62, -0.1], [0.22, -0.74, -0.1], [0.27, -0.62, -0.1], [0.27, 0.15, -0.1]], 0.012),
      ],
      "vessel",
    );
    return;
  }

  // Neurônio multipolar do sistema nervoso central.
  const S: Vec = [-0.42, 0.08, 0];
  part(
    "Corpo celular (soma)",
    "É o centro do neurônio, com o núcleo. Junta os sinais que chegam pelos dendritos.",
    "#c48fb0",
    [opened(S, 0.2, 1.6, 0.92)],
    "brain",
    true,
  );
  part(
    "Núcleo e nucléolo",
    "Guarda o DNA. A bolinha dentro dele, o nucléolo, é grande porque o neurônio fabrica muita proteína.",
    "#5b3f86",
    [ball(S, 0.085, 0.08, 0.08, 24), ball([S[0] + 0.02, S[1] + 0.02, S[2] + 0.06], 0.03)],
  );
  part(
    "Retículo endoplasmático rugoso",
    "São membranas com ribossomos, espalhadas pelo corpo da célula. Fabricam as proteínas do neurônio.",
    "#8a6fc0",
    series(14, (i) => {
      const a = i * 2.39,
        b = 0.3 + 0.5 * rnd(i);
      return ball([S[0] + 0.14 * Math.cos(a) * Math.sin(b * 3), S[1] + 0.13 * Math.sin(a) * Math.sin(b * 3), S[2] - 0.05 - 0.07 * rnd(i + 9)], 0.03, 0.012, 0.022, 10);
    }),
  );
  const branches: T.BufferGeometry[] = [];
  const tips: Vec[] = [];
  function grow(from: Vec, angle: number, length: number, radius: number, level: number, seed: number) {
    const lean = (rnd(seed) - 0.5) * 0.4;
    const to: Vec = [from[0] + length * Math.cos(angle), from[1] + length * Math.sin(angle), from[2] + lean * length];
    const mid: Vec = [(from[0] + to[0]) / 2 + 0.05 * (rnd(seed + 3) - 0.5), (from[1] + to[1]) / 2 + 0.05 * (rnd(seed + 4) - 0.5), (from[2] + to[2]) / 2];
    branches.push(tube([from, mid, to], radius, radius * 0.62, 8));
    if (level >= 2) {
      tips.push(to);
      return;
    }
    grow(to, angle + 0.45, length * 0.72, radius * 0.62, level + 1, seed * 3 + 1);
    grow(to, angle - 0.4, length * 0.68, radius * 0.62, level + 1, seed * 3 + 2);
  }
  [1.0, 1.9, 2.6, 3.5, 4.4].forEach((angle, i) =>
    grow([S[0] + 0.17 * Math.cos(angle), S[1] + 0.16 * Math.sin(angle), S[2]], angle, 0.3, 0.04, 0, i + 1),
  );
  part(
    "Dendritos",
    "São os galhos que recebem os sinais de outros neurônios e os levam até o corpo da célula.",
    "#b97ba6",
    branches,
    "brain",
  );
  part(
    "Terminais de outros neurônios",
    "São os pontos em que outros neurônios entregam o sinal. Cada ponto é uma sinapse.",
    "#e6a15f",
    tips.filter((_, i) => i % 2 === 0).map((p, i) => ball([p[0] + 0.02, p[1] + 0.02, p[2] + 0.01], 0.022 + 0.006 * rnd(i))),
  );
  const hill: Vec = [S[0] + 0.19, S[1] - 0.02, 0];
  part(
    "Cone de implantação",
    "É o lugar em que o axônio começa. Aqui os sinais que chegaram são somados.",
    "#d59bbd",
    [rod(hill, [hill[0] + 0.12, hill[1] - 0.01, 0], 0.075, 0.024, 20)],
    "brain",
  );
  const axonStart: Vec = [hill[0] + 0.12, hill[1] - 0.01, 0];
  part(
    "Segmento inicial",
    "É o começo do axônio, sem a capa de mielina. É aqui que o sinal elétrico, o potencial de ação, costuma disparar.",
    "#e3a9c7",
    [rod(axonStart, [axonStart[0] + 0.1, axonStart[1], 0], 0.024, 0.022, 14)],
    "brain",
  );
  const axonPath = (x: number): Vec => [x, -0.1 * Math.sin((x + 0.1) * 2.2) - 0.02, 0.04 * Math.sin(x * 4)];
  const x0 = axonStart[0] + 0.1,
    x1 = 0.86;
  part(
    "Axônio",
    "É o cabo que leva o sinal do corpo da célula até as pontas, às vezes bem longe.",
    "#d8b3c9",
    [tube(series(16, (i) => axonPath(x0 + ((x1 - x0) * i) / 15)), 0.021, 0.019)],
    "brain",
  );
  const internode = 0.14,
    node = 0.028;
  const sheaths = series(6, (i) => x0 + 0.02 + i * (internode + node)).filter((x) => x + internode < x1);
  part(
    "Bainha de mielina",
    "É uma capa enrolada no axônio, feita por células de apoio. Ela isola o cabo e faz o sinal andar muito mais rápido.",
    "#f2ede0",
    sheaths.map((x) => tube(series(6, (j) => axonPath(x + (internode * j) / 5)), 0.048)),
  );
  part(
    "Nós de Ranvier",
    "São os intervalos entre um pedaço de mielina e outro. O sinal pula de nó em nó.",
    "#f0a04b",
    sheaths.slice(0, -1).map((x) => {
      const p = axonPath(x + internode + node / 2);
      return ring(p, 0.026, 0.006, new T.Vector3(1, 0, 0));
    }),
  );
  const oligo: Vec = [0.32, 0.42, -0.06];
  part(
    "Oligodendrócito",
    "É a célula de apoio que faz a mielina no cérebro e na medula espinal. Uma só encapa pedaços de vários axônios.",
    "#8fbf9a",
    [
      ball(oligo, 0.065, 0.06, 0.06, 20),
      ...sheaths.slice(1, 4).map((x) => {
        const p = axonPath(x + internode / 2);
        return tube([oligo, [(oligo[0] + p[0]) / 2, (oligo[1] + p[1]) / 2 + 0.05, -0.03], [p[0], p[1] + 0.045, p[2]]], 0.012, 0.008, 8);
      }),
    ],
  );
  const end = axonPath(x1);
  part(
    "Terminais axonais",
    "O axônio termina em botões. Eles soltam substâncias, os neurotransmissores, que passam o sinal para a célula seguinte.",
    "#e89a6a",
    series(4, (i) => {
      const a = -0.75 + i * 0.5;
      const tip: Vec = [end[0] + 0.17 * Math.cos(a), end[1] + 0.17 * Math.sin(a), end[2] + 0.03 * (i - 1.5)];
      return mergeGeometries([tube([end, [end[0] + 0.08 * Math.cos(a), end[1] + 0.06 * Math.sin(a), end[2]], tip], 0.012, 0.009, 8).toNonIndexed(), ball(tip, 0.035, 0.032, 0.032, 14).toNonIndexed()]);
    }),
    "brain",
  );
}
