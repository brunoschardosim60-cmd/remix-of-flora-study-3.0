import {
  AmbientLight,
  DirectionalLight,
  InstancedMesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  CylinderGeometry,
  WebGLRenderer,
  Vector3,
  Object3D,
  Color,
  Raycaster,
  Vector2,
  type BufferGeometry,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

type Point = [number, number, number];
const red = "#eb786b",
  pink = "#c35468",
  blue = "#63b6ea",
  gold = "#ffc665",
  mint = "#71e7bd",
  ivory = "#ffe0bf",
  violet = "#ba96ef";
const tau = 2 * Math.PI,
  { sin, cos } = Math;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
export function processScene(canvas: HTMLCanvasElement, onSelect: (name: string) => void, host?:{root:Object3D; camera:PerspectiveCamera; render:()=>void}) {
  const renderer = host ? null : new WebGLRenderer({ canvas, alpha: true, antialias: true });
  const scene = new Scene(),
    camera = host?.camera ?? new PerspectiveCamera(37, 1, 0.1, 70);
  const controls = host?null:new OrbitControls(camera, canvas);
  if (controls){
  camera.position.set(0, 0.6, 8);
  controls.enablePan = false;
  controls.minDistance = 2;
  controls.maxDistance = 18;
  controls.update();
  controls.saveState();
  }
  const light = new DirectionalLight("#fff2db", 2.6),
    rim = new DirectionalLight("#95cfff", 2.8);
  light.position.set(4, 6, 6);
  rim.position.set(-4, 1, -3);
  scene.add(light, rim, new AmbientLight("#f3faff", 1.15));
  const make = (geometry: BufferGeometry, glass = false) => {
    const mesh = new InstancedMesh(
      geometry,
      new MeshStandardMaterial({
        roughness: 0.49,
        metalness: 0.06,
        transparent: glass,
        opacity: glass ? 0.23 : 1,
        depthWrite: !glass,
      }),
      420,
    );
    mesh.frustumCulled = false;
    (host?.root??scene).add(mesh);
    mesh.count=0;
    return mesh;
  };
  const sphere = make(new SphereGeometry(1, 22, 16)),
    shell = make(new SphereGeometry(1, 22, 16), true),
    rod = make(new CylinderGeometry(1, 1, 1, 14));
  const batches = [sphere, rod, shell];
  const transform = new Object3D(),
    color = new Color(),
    axis = new Vector3(0, 1, 0),
    v = new Vector3();
  const names = new Map(batches.map((m) => [m, [] as string[]]));
  let target = "";
  function place(mesh: typeof sphere, c: string, name: string) {
    transform.updateMatrix();
    names.get(mesh)![mesh.count] = name;
    mesh.setMatrixAt(mesh.count, transform.matrix);
    mesh.setColorAt(mesh.count++, color.set(target === name ? "#beff87" : c));
  }
  function ball(p: Point, r: number, c: string, name: string, h = r, d = r, glass = false) {
    transform.position.set(...p);
    transform.scale.set(r, h, d);
    transform.quaternion.identity();
    place(glass ? shell : sphere, c, name);
  }
  function line(a: Point, b: Point, r: number, c: string, name: string) {
    v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (v.length() < 0.0001) return;
    transform.position.set(...a).addScaledVector(v, 0.5);
    transform.scale.set(r, v.length(), r);
    transform.quaternion.setFromUnitVectors(axis, v.normalize());
    place(rod, c, name);
  }
  function chain(points: Point[], r: number, c: string, n: string) {
    points.forEach((p, i) => {
      ball(p, r, c, n);
      if (i) line(points[i - 1], p, r, c, n);
    });
  }
  function trail(path: Point[], t: number, n: string, c: string, count = 8) {
    for (let i = 0; i < count; i++) {
      const u = ((t + 1 - i * 0.022) % 1) * (path.length - 1),
        j = Math.floor(u);
      const a = path[j],
        b = path[j + 1];
      if (!b) continue;
      ball(
        [a[0] + (b[0] - a[0]) * (u - j), a[1] + (b[1] - a[1]) * (u - j), a[2] + (b[2] - a[2]) * (u - j)],
        0.073,
        c,
        n,
      );
    }
  }
  function paint(key: string, growth: boolean, t: number, k: number) {
    for (const mesh of batches) mesh.count = 0;
    const phase = Math.min(3, Math.floor(t * 4)),
      wave = (1 - cos(t * tau)) * 0.5;
    const sides = [-1, 1];
    const a = clamp(t * 4),
      b = clamp(t * 4 - 1),
      c = clamp(t * 4 - 2),
      d = clamp(t * 4 - 3);
    if (key === "liver" || key === "ovary") {
      switch (key) {
        case "liver": {
          if (growth) {
            line([-1.38, -1.35, 0], [-1.38, 1.35, 0], 0.34, ivory, "Intestino anterior");
            ball(
              [-0.9 + 0.94 * a, 0.28, 0],
              0.38 + 1.03 * a,
              red,
              "Broto hepático",
              0.28 + 0.78 * a,
              0.39 + 0.36 * a,
              true,
            );
            for (let j = -2; j <= 2; j++)
              line([j * 0.42, 0.24 - 0.63 * b, 0], [j * 0.42, 0.24 + 0.73 * b, 0.23], 0.084, blue, "Sinusoides · vasos do fígado");
            if (c > 0) {
              line([0.84, -1.36, 0], [0.84, 1.39, 0], 0.125, blue, "Veia cava inferior");
              const shunt: Point[] = [
                [-0.98, -1.44, 0.3],
                [-0.48, 0, 0.3],
                [0.85, 0.89, 0],
              ];
              chain(
                shunt,
                0.057 + 0.047 * (1 - d),
                d > 0.6 ? ivory : mint,
                d > 0.6 ? "Ligamentos · antigos vasos" : "Veia umbilical e ducto venoso",
              );
              if (d < 0.65) trail(shunt, t * 4, "Sangue da placenta", gold);
            }
          } else {
            ball([-0.36, 0.69, -0.24], 1.59, pink, "Fígado", 0.83, 0.78, true);
            const trunk: Point = [0.09, 0.27, 0.19];
            for (let i = -3; i <= 2; i++) {
              const source: Point = [i * 0.46, 0.96 + 0.17 * sin(i), 0.3];
              line(source, trunk, 0.049, mint, "Ductos dentro do fígado");
              if (phase === 0) trail([source, trunk], 4 * t, "Bile", gold, 3);
            }
            const gb: Point = [-0.91, -0.58, 0.14],
              duct: Point = [0.07, -0.15, 0.21],
              bowel: Point = [0.18, -1.12, 0.19];
            ball(gb, 0.31 + 0.1 * wave, mint, "Vesícula biliar", 0.48 + 0.24 * wave, 0.35, true);
            chain([gb, [-0.61, -0.21, 0.22], duct], 0.074, mint, "Ducto cístico");
            chain([trunk, duct, bowel], 0.092, mint, "Caminho da bile");
            chain(
              [
                [1.65, 0.26, 0],
                [1.45, -0.61, 0],
                [1.32, -1.15, 0],
                [0.22, -1.19, 0],
                [-0.29, -1.44, 0],
              ],
              0.23,
              ivory,
              "Duodeno",
            );
            if (phase === 1 || phase === 2)
              trail([trunk, duct, gb], (t - 0.25) * 2, "Bile", gold, 3 + Math.floor(k * 9));
            if (phase === 3) trail([gb, duct, bowel], 4 * t, "Bile", gold, 3 + Math.floor(k * 9));
          }
          break;
        }
        case "ovary": {
          for (const s of sides) {
            const gap = growth ? 0.91 - 0.8 * b - 0.11 * c : 0;
            const tract: Point[] = [
              [1.85 * s, 0.44, 0.03],
              [1.65 * s, 0.94, 0],
              [1.13 * s, 1.06, -0.12],
              [s * (0.52 + 0.41 * gap), 0.73, 0],
              [gap * s, 0.25, 0],
              [gap * s, -1.31, 0],
            ];
            chain(tract, 0.113, red, growth ? "Ducto paramesonéfrico" : "Tuba e útero");
            if (!growth) {
              for (let i = -2; i <= 2; i++)
                line([1.85 * s, 0.44, 0.03], [1.81 * s + 0.1 * i, 0.19, 0.12 * i], 0.047, red, "Fímbrias");
              ball([1.46 * s, 0, 0], 0.42, pink, "Ovário", 0.34, 0.31);
            }
          }
          if (!growth || c > 0.01) {
            const amount = growth ? c : 1;
            ball([0, 0.04, 0], 0.73 * amount, red, "Útero", 0.93 * amount, 0.51 * amount, true);
            if (growth && d < 1)
              line([0, 0.69, 0], [0, -0.72 * (1 - d) + 0.69 * d, 0], 0.074, ivory, "Parede que some");
            if (!growth) {
              ball(
                [-1.61, 0.1, 0.26],
                0.09 + Math.min(0.22, t * 0.49) * k,
                phase === 3 ? gold : mint,
                phase === 3 ? "Corpo lúteo" : "Folículo",
              );
              if (phase === 2)
                ball([-1.61 - 0.25 * (t - 0.5) * 4, 0.19 + (t - 0.5) * 1.13, 0.39], 0.087, ivory, "Ovócito");
            }
          }
          break;
        }
      }
    } else if (growth) {
      switch (key) {
        case "heart": {
          if (t < 0.25) {
            for (const s of sides)
              chain(
                [
                  [s * 0.72 * (1 - a), 1.45, 0],
                  [s * 0.65 * (1 - a), 0, 0],
                  [s * 0.72 * (1 - a), -1.45, 0],
                ],
                0.3,
                s === 1 ? red : blue,
                "Tubo endocárdico",
              );
          } else if (t < 0.5) {
            const p: Point[] = [];
            for (let i = 0; i <= 39; i++) {
              const z = i / 39;
              p.push([
                b * 1.22 * sin(z * tau),
                1.5 - 3 * z - b * 0.68 * sin(2 * z * tau),
                b * 0.72 * cos(z * tau),
              ]);
            }
            chain(p, 0.36, red, "Alça cardíaca");
          } else {
            for (const s of sides) {
              ball([0.67 * s, 0.79, 0], 0.84, s === 1 ? red : blue, "Átrios", 0.72, 0.86, true);
              ball([0.67 * s, -0.64, 0], 0.87, s === 1 ? red : blue, "Ventrículos", 0.97, 0.87, true);
            }
            line([0, -1.45, 0], [0, -1.45 + c * 2.1, 0], 0.1, ivory, "Parede em formação · septo");
            line([0, 1.48, 0], [0, 1.48 - c * (0.44 + 0.5 * d), 0], 0.1, ivory, "Septo interatrial");
            if (d < 0.85)
              trail(
                [
                  [-0.96, 0.71, 0.25],
                  [0, 0.82, 0.25],
                  [0.96, 0.84, 0.28],
                ],
                t * 4,
                "Sangue do feto",
                mint,
              );
          }
          break;
        }
        case "lung":
        case "kidney":
        case "lymph": {
          const lung = key === "lung",
            renal = key === "kidney";
          const tint = lung ? blue : renal ? gold : mint;
          const label = lung ? "Traqueia e brônquios em formação" : renal ? "Broto ureteral" : "Vaso linfático";
          const sign = lung ? 1 : -1;
          if (renal) ball([0, 0.65, 0], 1.9, pink, "Mesênquima", 1.28, 1.25, true);
          if (!lung && !renal) line([-1.6, -1.3, 0], [1.6, -1.3, 0], 0.24, blue, "Veia");
          line([0, 1.45 * sign, 0], [0, (1.35 - 0.79 * a) * sign, 0], 0.18, tint, label);
          if (phase > 0)
            for (const s of sides) {
              const p: Point = [s * b, (0.56 - 0.75 * b) * sign, 0];
              line([0, 0.56 * sign, 0], p, 0.133, tint, label);
              for (const q of sides) {
                const end: Point = [p[0] + 0.54 * q * c, p[1] - 0.65 * c * sign, 0.42 * q * c];
                line(p, end, 0.098, tint, label);
                if (c > 0)
                  for (let j = 0; j < 5; j++) {
                    const theta = (j * tau) / 5;
                    ball(
                      [
                        end[0] + 0.29 * d * cos(theta),
                        end[1] - 0.27 * d * sign + 0.24 * d * sin(theta),
                        end[2] + 0.22 * d * sin(theta),
                      ],
                      0.09 * c + 0.115 * d,
                      renal ? red : lung ? pink : mint,
                      renal ? "Néfrons em formação" : lung ? "Futuros alvéolos" : "Novos vasos linfáticos",
                    );
                  }
              }
            }
          break;
        }
        case "gut": {
          const p: Point[] = [];
          for (let i = 0; i <= 60; i++) {
            const u = i / 60,
              h = sin(Math.PI * u),
              theta = 4.7 * (0.35 * c + 0.65 * d);
            const x = h * sin(tau * u) * b * (1.32 + 0.34 * d);
            p.push([
              x * cos(theta) + 1.48 * h * c * (1 - d),
              1.65 - 3.3 * u + 0.52 * b * sin(2 * tau * u) + 0.17 * d * sin(tau * 6 * u),
              x * sin(theta) + h * c * (1 - d) * 1.55,
            ]);
          }
          chain(p, 0.149, red, "Intestino médio");
          if (b > 0) line([0, 0, -1], [0, 0, 0.74], 0.055, gold, "Artéria mesentérica superior");
          break;
        }
        case "nerve": {
          for (let i = 0; i < 32; i++) {
            const u = i / 31 - 0.5,
              ang = u * (0.16 + b * 2 + c * 4.1),
              radius = 3.55 / (0.16 + b * 2 + c * 4.1);
            const x = radius * sin(ang),
              z = radius * (1 - cos(ang)) - 0.55 * (b + c) * 0.5;
            line([x, -1.32, z], [x, 1.22, z], 0.075, mint, "Placa neural");
          }
          if (d > 0)
            for (let i = 0; i < 3; i++)
              ball(
                [0, 1.14 - i * 0.6, 0],
                0.57 + d * (0.29 - 0.085 * i),
                [red, gold, violet][i],
                ["Prosencéfalo · futuro cérebro", "Mesencéfalo · parte do meio", "Rombencéfalo · futuros cerebelo, ponte e bulbo"][i],
                0.49,
                0.74,
              );
          break;
        }
        case "vision": {
          line([-1.89, 0, 0], [-0.9, 0, 0], 0.23, gold, "Futuro nervo óptico");
          ball([-0.66, 0, 0], 0.64 + 0.42 * a, blue, "Vesícula óptica", 0.67 + 0.57 * a, 1.05, true);
          for (let i = 0; i < 25; i++) {
            const r = (tau * i) / 25;
            line(
              [-0.9, 0, 0],
              [0.28 + 0.4 * c, cos(r) * (1.05 - 0.34 * c), sin(r) * (1.05 - 0.34 * c)],
              0.065,
              pink,
              "Cálice óptico",
            );
          }
          ball([1.4 - 0.82 * c, 0, 0], 0.09 + 0.28 * b, ivory, "Futuro cristalino", 0.68, 0.68);
          if (d > 0) ball([-0.55, 0, 0], 1.08, mint, "Retina em formação", 1.25, 1.16, true);
          break;
        }
        case "endo": {
          line([0, -1.46, 0], [0, 1.46, 0], 0.35, gold, "Duodeno");
          ball([-0.74, 0, 0], 0.26 + 0.75 * a, pink, "Broto dorsal", 0.38 + 0.2 * a, 0.49);
          ball(
            [0.84 * cos(b * 2.9), -0.6 + 0.24 * c, 0.84 * sin(b * 2.9)],
            0.18 + 0.45 * a,
            red,
            "Broto ventral",
            0.43,
            0.47,
          );
          if (c > 0) line([-1.52 * c, 0, 0.43], [0, 0, 0.43], 0.06, ivory, "Ducto do pâncreas");
          if (d > 0)
            for (let i = 0; i < 9; i++)
              ball([-0.79 + 0.65 * sin(i * 2), 0.3 * cos(i * 3), 0.45], 0.11 * d, mint, "Ilhotas");
          break;
        }
        case "muscle":
        case "skin":
        case "bone": {
          if (key === "bone") {
            line([0, -1.28, 0], [0, 1.28, 0], 0.47, blue, "Molde de cartilagem");
            for (const s of sides) ball([0, s * 1.26, 0], 0.77, blue, "Epífise", 0.44, 0.66);
            if (b > 0) line([0, -0.98 * b, 0], [0, 0.98 * b, 0], 0.49, ivory, "Centro primário");
            if (c > 0) line([1.27, 0, 0], [0.26, 0, 0], 0.08, pink, "Vaso de sangue");
            if (d > 0)
              for (const s of sides) ball([0, 1.32 * s, 0.2], 0.76 * d, ivory, "Centro secundário", 0.39, 0.68);
            break;
          }
          if (key === "skin") {
            for (let j = 0; j < 1 + Math.floor(b * 3) + Math.floor(2 * d); j++)
              for (let i = 0; i < 9; i++)
                for (let h = 0; h < 3; h++)
                  ball(
                    [i * 0.36 - 1.44, 0.17 + j * 0.203, h * 0.37 - 0.37],
                    0.21,
                    j > 3 ? ivory : red,
                    "Camada epitelial",
                    0.127,
                    0.22,
                  );
            if (c > 0)
              chain(
                [
                  [0, 0.16, 0],
                  [0, -0.7 * c, 0],
                  [0.46 * c, -1.14 * c, 0.2],
                  [-0.24 * c, -1.36 * c, 0.1],
                ],
                0.12,
                mint,
                "Glândula em formação",
              );
            break;
          }
          for (let j = -1; j <= 1; j++)
            for (let i = 0; i < 9; i++) {
              const x = i * 0.36 - 1.44;
              ball(
                [x, j * 0.5 + (1 - b) * sin(i * 4 + j) * 0.27, (1 - b) * cos(i) * 0.71],
                0.145 + 0.13 * c,
                red,
                "Mioblastos",
                0.16,
                0.16,
              );
              if (d > 0)
                line([x, j * 0.5 - 0.16, 0.13], [x, j * 0.5 + 0.16, 0.13], 0.034 * d, ivory, "Miofibrilas");
            }
          break;
        }
        case "repro": {
          for (const s of sides) {
            if (phase !== 3)
              chain(
                [
                  [1.4 * s, 1.24, 0],
                  [1.19 * s, 0.49, 0],
                  [0.72 * s, -0.7, 0.1],
                  [0.35 * s, -1.35, 0.2],
                ],
                0.11,
                blue,
                "Ducto mesonéfrico",
              );
            if (phase !== 2)
              chain(
                [
                  [1.64 * s, 1.16, 0.22],
                  [0.79 * s, 0.94, 0.28],
                  [0.13 * s, 0.22, 0],
                  [0.13 * s, -1.23, 0],
                ],
                0.108,
                red,
                "Ducto paramesonéfrico",
              );
            ball([1.36 * s, 0.51 - b * 0.22, 0.3], 0.27, gold, "Gônada · futuro testículo ou ovário", 0.39, 0.31);
          }
          if (phase === 3) ball([0, -0.18, 0], 0.61, pink, "Útero em formação", 0.79, 0.42);
          break;
        }
      }
    } else {
      switch (key) {
        case "gut":
        case "lymph":
        case "repro": {
          const lymph = key === "lymph",
            sperm = key === "repro";
          const curve = (u: number): Point => [
            -1.94 + 3.88 * u,
            (sperm ? 0.67 : 0.36) * sin(tau * u),
            0.21 * cos(tau * u),
          ];
          for (let i = 0; i < 42; i++) {
            const u = i / 41,
              constriction = Math.exp(-130 * (u - t + 0.12) ** 2),
              p = curve(u);
            const r = (sperm ? 0.19 : 0.34) * (1 - 0.58 * k * constriction);
            ball(
              p,
              0.14,
              lymph ? mint : pink,
              lymph ? "Vaso linfático" : sperm ? "Ducto deferente" : "Músculo em anel",
              r,
              r,
              true,
            );
          }
          if (lymph) {
            ball([0.4, -0.15, 0], 0.52, gold, "Linfonodo", 0.67, 0.5, true);
            for (const x of [-1.49, 1.5])
              for (const s of sides)
                line(
                  [x, Math.sign(-x) * 0.33 + 0.27 * s, 0],
                  [x + 0.27, Math.sign(-x) * 0.33 + 0.054 * s, 0],
                  0.04,
                  ivory,
                  "Válvula",
                );
          }
          if (sperm) {
            ball([-1.71, -0.32, 0], 0.42, gold, "Testículo", 0.67, 0.4);
            ball([1.5, 0.13, 0], 0.34, red, "Glândula do sêmen", 0.55, 0.35);
          }
          for (let j = 0; j < (sperm || lymph ? 2 + Math.floor(k * 12) : 1); j++)
            ball(
              curve((t + 1 - j * 0.014) % 1),
              sperm || lymph ? 0.066 : 0.28,
              gold,
              lymph ? "Linfa" : sperm ? "Espermatozoides" : "Bolo alimentar",
            );
          break;
        }
        case "heart": {
          const fill = phase === 0 ? 4 * t : phase === 1 ? 1 : phase === 2 ? 3 - 4 * t : 0;
          for (const s of sides) {
            const col = s === 1 ? red : blue;
            const av: Point = [s * 0.7, 0.72, 0],
              vent: Point = [s * 0.7, -0.56, 0];
            ball(av, 0.53, col, "Átrio", 0.53, 0.56, true);
            ball(vent, 0.48 + 0.21 * fill * k, col, "Ventrículo", 0.72 + 0.16 * fill * k, 0.65, true);
            const out: Point[] = [vent, [s * 0.17, 0.31, 0.24], [s * 0.23, 1.36, 0.19], [s * 0.94, 1.64, 0.1]];
            chain(out, 0.118, col, "Saída do ventrículo");
            for (const q of sides)
              line(
                [s * 0.7 + 0.29 * q, 0.14, 0.35],
                [s * 0.7 + 0.19 * q * (phase === 0 ? 1 : 0), phase === 0 ? -0.1 : 0.14, 0.35],
                0.045,
                ivory,
                "Valva atrioventricular",
              );
            if (!phase) trail([av, vent], t * 4, "Enchimento", gold);
            if (phase === 2) trail(out, 4 * t - 2, "Ejeção", gold, Math.round(10 * k) + 2);
          }
          break;
        }
        case "lung": {
          const air = wave * k;
          line([0, 1.64, 0], [0, 0.56, 0], 0.15, ivory, "Traqueia");
          for (const s of sides) {
            ball(
              [0.92 * s, 0.12 - 0.16 * air, 0],
              0.69 + 0.15 * air,
              pink,
              "Pulmão",
              1.02 + 0.22 * air,
              0.78 + 0.15 * air,
              true,
            );
            const pipe: Point[] = [
              [0, 1.64, 0.1],
              [0, 0.56, 0.1],
              [s * 0.71, 0.1, 0.1],
              [s * 1.24, -0.51, 0.16],
            ];
            chain(pipe, 0.09, ivory, "Brônquios");
            if (phase > 1) pipe.reverse();
            trail(pipe, t * 2, "Ar", mint, Math.floor(12 * k) + 2);
          }
          const p: Point[] = [];
          for (let j = -12; j <= 12; j++) p.push([j * 0.15, -1.48 + 0.53 * (1 - air) * cos(j * 0.123), 0]);
          chain(p, 0.1, red, "Diafragma");
          break;
        }
        case "kidney": {
          ball([-1.32, 0.8, 0], 0.67, ivory, "Cápsula", 0.67, 0.67, true);
          const cap: Point[] = [];
          for (let i = 0; i < 55; i++)
            cap.push([-1.32 + 0.36 * sin(i * 0.45), 0.8 + 0.35 * cos(i * 0.66), 0.32 * cos(i * 0.35)]);
          chain(cap, 0.077, red, "Glomérulo");
          const neph: Point[] = [
            [-1.34, 0.8, 0.35],
            [-0.67, 0.74, 0.2],
            [-0.37, 1.22, 0.1],
            [0.13, 0.72, 0.2],
            [0.04, -1.23, 0],
            [0.39, -1.56, 0],
            [0.78, -1.25, 0],
            [0.87, 0.79, 0.2],
            [1.41, 0.58, 0.12],
            [1.43, -1.49, 0.24],
          ];
          chain(neph.slice(1), 0.111, gold, "Túbulo e ducto coletor");
          trail(neph, t, "Líquido filtrado", mint, 3 + Math.floor(k * 14));
          if (phase === 1)
            trail(
              [
                [0.02, 0.75, 0.22],
                [0.29, 1.12, 0.44],
                [0.91, 1.34, 0.21],
              ],
              t * 4,
              "Reabsorção",
              blue,
            );
          break;
        }
        case "nerve": {
          ball([-1.62, 0, 0], 0.51, red, "Corpo celular");
          for (let j = -2; j <= 2; j++)
            line([-1.62, 0, 0], [-2.08, 0.53 * j, 0.29 * cos(j)], 0.058, red, "Dendrito");
          line([-1.58, 0, 0], [1.96, 0, 0], 0.062, gold, "Axônio");
          for (let i = 0; i < 5; i++)
            ball([-0.91 + i * 0.594, 0, 0], 0.24, mint, "Bainha de mielina", 0.157, 0.157);
          for (let j = 0; j <= Math.floor(k * 3); j++) {
            const x = ((t + j / (1 + Math.floor(k * 3))) % 1) * 6,
              i = Math.floor(x);
            ball([-1.2 + 0.594 * i, 0, 0], 0.12 + 0.075 * sin(x * Math.PI) ** 2, gold, "Nó de Ranvier");
          }
          break;
        }
        case "vision": {
          ball([0.38, 0, 0], 1.6, blue, "Olho", 1.54, 1.54, true);
          ball([-1.14, 0, 0], 0.28, mint, "Córnea", 0.88, 0.88, true);
          ball([-0.61, 0, 0], 0.13 + 0.29 * k, ivory, "Cristalino", 0.65, 0.65, true);
          for (let i = -5; i <= 5; i++)
            ball([0.38 + 1.53 * cos(i * 0.175), 1.46 * sin(i * 0.175), 0], 0.153, pink, "Retina");
          for (let i = -2; i <= 2; i++) {
            const path: Point[] = [
              [-2.17, i * 0.34, 0.2],
              [-1.18, i * 0.34, 0.2],
              [-0.61, i * 0.23, 0.2],
              [1.9, i * (0.1 - 0.18 * k), 0.2],
            ];
            chain(path, 0.012, gold, "Raios de luz");
            trail(path, t, "Luz", gold, 2);
          }
          break;
        }
        case "endo": {
          const path: Point[] = [
            [-1.87, -0.88, 0],
            [-1.87, 0.47, 0.4],
            [-0.92, 0.91, 0.1],
            [0.32, 1.12, 0.16],
            [1.5, 0.64, 0],
            [1.71, -0.8, 0.36],
          ];
          ball([0, 0, 0], 0.71, pink, "Célula beta", 0.84, 0.63, true);
          for (let i = 0; i < Math.ceil(k * 13); i++)
            ball([-0.22 + 0.39 * cos(i * 3), 0.52 * sin(i * 3), 0.23], 0.087, mint, "Vesículas de insulina");
          trail(path, t, "Glicose", gold, 4 + Math.floor(k * 14));
          if (t > 0.43)
            trail(
              [
                [0, 0.01, 0.42],
                [0.5, 0.36, 0.62],
                [1.29, 0.18, 0.68],
                [1.57, -0.68, 0.44],
              ],
              (t - 0.43) / 0.57,
              "Insulina",
              mint,
            );
          ball([1.65, -0.94, 0], 0.53, blue, "Célula que recebe a insulina", 0.68, 0.51, true);
          break;
        }
        case "muscle": {
          const width = 1.98 - wave * k * 0.86;
          for (const s of sides) {
            line([s * width, -1.04, 0], [s * width, 1.04, 0], 0.084, ivory, "Disco Z");
            for (let j = -2; j <= 2; j++)
              line([s * width, j * 0.47, 0.12], [s * (width - 1.2), j * 0.47, 0.12], 0.058, red, "Actina");
          }
          for (let j = -1.5; j <= 1.5; j++) {
            line([-1, j * 0.47, 0], [1, j * 0.47, 0], 0.087, blue, "Miosina");
            for (let i = -4; i <= 4; i++)
              line(
                [i * 0.21, j * 0.47, 0],
                [i * 0.21 + 0.117 * cos(t * tau), j * 0.47 + 0.17, 0.09],
                0.036,
                gold,
                "Cabeças de miosina",
              );
          }
          break;
        }
        case "bone": {
          for (let i = -8; i <= 8; i++) {
            const y = 0.32 - k * wave * 1.04 * Math.exp((-i * i) / 11);
            for (let j = -1; j <= 1; j++)
              line([i * 0.22, -1.18, j * 0.22], [i * 0.22, y, j * 0.22], 0.152, ivory, "Matriz óssea");
            if (phase > 1) ball([i * 0.22, y + 0.21, 0], 0.133, mint, "Osteoblastos");
          }
          if (phase < 2) ball([0, 0.65 - wave * k, 0], 0.62, red, "Osteoclasto", 0.36, 0.49);
          break;
        }
        case "skin": {
          for (let i = -7; i <= 7; i++)
            if (i !== 0)
              for (let j = 0; j < 3; j++)
                ball([i * 0.25, 0.54 + 0.21 * j, 0], 0.174, j === 2 ? ivory : red, "Epiderme", 0.144, 0.45);
          const duct: Point[] = [];
          for (let j = 0; j < 56; j++) duct.push([0.48 * sin(j * 0.41), -1.26 + j * 0.014, 0.47 * cos(j * 0.41)]);
          duct.push([0, -0.27, 0], [0, 0.98, 0]);
          chain(duct, 0.085, pink, "Glândula écrina");
          if (t > 0.15)
            trail(
              [
                [-0.22, -1, 0.52],
                [0, -0.46, 0.4],
                [0, 0.95, 0.39],
                [0.19, 1.71, 0.23],
              ],
              (t - 0.15) / 0.85,
              "Suor",
              blue,
              2 + Math.floor(12 * k),
            );
          break;
        }
      }
    }
    for (const mesh of batches) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.boundingSphere = null;
    }
    render();
  }
  function render() {
    if(host)host.render();else renderer?.render(scene, camera);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || !renderer) return;
    camera.aspect = w / h;
    camera.zoom = Math.min(1, camera.aspect * 0.98);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
    renderer.setSize(w, h, false);
    render();
  }
  const observer = new ResizeObserver(resize);
  if(!host)observer.observe(canvas);
  controls?.addEventListener("change", render);
  const ray = new Raycaster();
  let start: Vector2 | undefined;
  function down(e: PointerEvent) {
    start = new Vector2(e.clientX, e.clientY);
  }
  function up(e: PointerEvent) {
    if (host && !host.root.visible)return;
    if (!start || start.distanceTo(new Vector2(e.clientX, e.clientY)) > 6) return;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new Vector2(((e.clientX - r.x) * 2) / r.width - 1, 1 - ((e.clientY - r.y) * 2) / r.height),
      camera,
    );
    const hit = ray
      .intersectObjects(batches, false)
      .sort((a, b) => Number(a.object === shell) - Number(b.object === shell))[0];
    target = hit ? (names.get(hit.object as typeof sphere)?.[hit.instanceId!] ?? "") : "";
    onSelect(target);
  }
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointerup", up);
  resize();
  return {
    paint,
    clear() {
      target = "";
    },
    reset() {
      controls?.reset();
      target = "";
    },
    dispose() {
      observer.disconnect();
      controls?.dispose();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointerup", up);
      for (const m of batches) {
        m.removeFromParent();
        m.geometry.dispose();
        m.material.dispose();
        m.dispose();
      }
      renderer?.dispose();
    },
  };
}
