import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { biologicalMaterial, type Finish } from "./labTissue";

type Add = (mesh: T.Mesh, name: string, detail: string, color: string, step?: number) => unknown;

/** Escolhas dos botões do laboratório: objeto perto ou longe, luz forte ou fraca. */
export const eyeControl = { near: false, bright: false };

/**
 * Olho direito. No quadro do olho o raio do globo vale 1 (cerca de 12 mm), o eixo óptico aponta para +z
 * e o lado lateral fica em -x. No fim tudo gira 90° em y: o olho passa a ser visto pelo lado direito do
 * paciente, com a córnea à direita da tela e o lado lateral voltado para a câmera, que o corte retira.
 */
const toWorld = (g: T.BufferGeometry) => g.rotateY(Math.PI / 2);
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

/** Perfil (raio, altura) girado em torno do eixo óptico. */
function lathe(profile: [number, number][], segments = 96) {
  return new T.LatheGeometry(
    profile.map(([r, z]) => new T.Vector2(Math.max(0, r), z)),
    segments,
  ).rotateX(Math.PI / 2);
}
/** Casca esférica fechada, do polo posterior até o ângulo `to` (radianos acima do equador). */
function shell(outer: number, inner: number, to: number, n = 48, center = 0) {
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + ((to + Math.PI / 2) * i) / n;
    pts.push([outer * Math.cos(a), center + outer * Math.sin(a)]);
  }
  for (let i = n; i >= 0; i--) {
    const a = -Math.PI / 2 + ((to + Math.PI / 2) * i) / n;
    pts.push([inner * Math.cos(a), center + inner * Math.sin(a)]);
  }
  pts.push(pts[0]);
  return lathe(pts);
}
/** Faixa achatada ao longo de uma curva: músculos e tendões. A largura acompanha a superfície do globo. */
function band(points: T.Vector3[], width: (u: number) => number, thick: (u: number) => number, rows = 64, around = 14) {
  const path = new T.CatmullRomCurve3(points);
  const pos: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const u = i / rows;
    const p = path.getPointAt(u),
      t = path.getTangentAt(u);
    const out = p.clone().normalize();
    const side = new T.Vector3().crossVectors(t, out).normalize();
    const normal = new T.Vector3().crossVectors(side, t).normalize();
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2;
      const q = p
        .clone()
        .addScaledVector(side, Math.cos(a) * width(u))
        .addScaledVector(normal, Math.sin(a) * thick(u));
      pos.push(q.x, q.y, q.z);
      uv.push(u, j / around);
    }
  }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < around; j++) {
      const a = i * (around + 1) + j,
        b = a + around + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
function glass(color: string, opacity: number) {
  return new T.MeshPhysicalMaterial({
    color,
    roughness: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity,
    depthWrite: false,
    side: T.DoubleSide,
  });
}
/**
 * Textura polar da íris: x é a volta em torno da pupila e y vai da borda da pupila (0) até a raiz da íris (1).
 * Assim o colarete e as criptas acompanham a pupila quando ela abre e fecha, como o tecido de verdade.
 */
function irisTexture() {
  const w = 1024,
    h = 256,
    c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  // Faixas: borda escura da pupila, zona pupilar mais clara, colarete, zona ciliar e anel da raiz.
  const fill = g.createLinearGradient(0, 0, 0, h);
  fill.addColorStop(0, "#160b05");
  fill.addColorStop(0.04, "#3a2210");
  fill.addColorStop(0.08, "#8f6036");
  fill.addColorStop(0.3, "#7d5230");
  fill.addColorStop(0.36, "#a7774a");
  fill.addColorStop(0.42, "#6a4426");
  fill.addColorStop(0.85, "#5a391f");
  fill.addColorStop(1, "#2a1a0e");
  g.fillStyle = fill;
  g.fillRect(0, 0, w, h);
  const wrap = (draw: (dx: number) => void) => [0, -w, w].forEach(draw);
  // Fibras radiais (trabéculas do estroma), com leve ondulação.
  for (let k = 0; k < 900; k++) {
    const x = rnd() * w,
      light = rnd() < 0.55,
      top = 0.06 + rnd() * 0.2,
      bottom = 0.6 + rnd() * 0.38;
    g.strokeStyle = light ? `rgba(214,170,112,${0.1 + rnd() * 0.18})` : `rgba(28,14,6,${0.12 + rnd() * 0.2})`;
    g.lineWidth = 0.6 + rnd() * 1.6;
    wrap((dx) => {
      g.beginPath();
      g.moveTo(x + dx, top * h);
      g.bezierCurveTo(x + dx + (rnd() - 0.5) * 10, h * 0.35, x + dx + (rnd() - 0.5) * 12, h * 0.6, x + dx + (rnd() - 0.5) * 8, bottom * h);
      g.stroke();
    });
  }
  // Colarete: a linha em zigue-zague que separa a zona pupilar da ciliar.
  g.strokeStyle = "rgba(222,184,124,0.55)";
  g.lineWidth = 3;
  g.beginPath();
  for (let x = 0; x <= w; x += 4) {
    const y = h * (0.36 + 0.025 * Math.sin(x * 0.07) + 0.012 * Math.sin(x * 0.23));
    if (x) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.stroke();
  // Criptas: aberturas escuras perto do colarete, alongadas no sentido radial.
  for (let k = 0; k < 46; k++) {
    const x = rnd() * w,
      y = h * (0.4 + rnd() * 0.16),
      rx = 4 + rnd() * 7,
      ry = 7 + rnd() * 14;
    wrap((dx) => {
      const spot = g.createRadialGradient(x + dx, y, 0, x + dx, y, ry);
      spot.addColorStop(0, "rgba(20,9,3,0.75)");
      spot.addColorStop(1, "rgba(20,9,3,0)");
      g.fillStyle = spot;
      g.beginPath();
      g.ellipse(x + dx, y, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    });
  }
  // Sulcos de contração: arcos interrompidos na zona ciliar.
  for (const band of [0.62, 0.73, 0.83]) {
    g.strokeStyle = "rgba(24,12,5,0.35)";
    g.lineWidth = 1.6;
    for (let x = 0; x < w; x += 40 + rnd() * 60) {
      const len = 30 + rnd() * 70;
      g.beginPath();
      g.moveTo(x, band * h);
      g.quadraticCurveTo(x + len / 2, band * h + (rnd() - 0.5) * 6, x + len, band * h);
      g.stroke();
    }
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

// Medidas do modelo, no quadro do olho.
const cornea = { center: 0.439, outer: 0.65, inner: 0.61 };
const limbus = Math.acos(0.48 / cornea.outer); // ângulo da junção córnea-esclera na esfera da córnea
const irisZ = 0.78,
  irisOuter = 0.53;
const retinaR = 0.905;
const nodal = v(0, 0, 0.5);
const pupil = { dim: 0.27, bright: 0.1 };
const lensShape = (near: number) => ({ radius: 0.4 - 0.03 * near, front: 0.12 + 0.05 * near, back: 0.18 + 0.05 * near, z: 0.58 });

function lensGeometry(near: number) {
  const { radius, front, back, z } = lensShape(near);
  const pts: [number, number][] = [];
  for (let i = 0; i <= 32; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / 32;
    pts.push([radius * Math.cos(a) ** 0.9, z + (a < 0 ? back : front) * Math.sin(a)]);
  }
  return lathe(pts, 64);
}
/**
 * Íris como um anel levemente abaulado para a frente (ela se apoia no cristalino), com coordenadas polares
 * de textura: a margem da pupila fica sempre na borda escura da textura.
 */
export function irisGeometry(radius: number) {
  const around = 128,
    rows = 12;
  const pos: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const f = i / rows,
      r = radius + (irisOuter - radius) * f,
      z = irisZ + 0.03 * (1 - f) ** 1.6;
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2;
      pos.push(r * Math.cos(a), r * Math.sin(a), z);
      uv.push(j / around, 1 - f);
    }
  }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < around; j++) {
      const a = i * (around + 1) + j,
        b = a + around + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return toWorld(geo);
}

/** Vasos finos na superfície da esclera, do equador até perto do limbo. */
function scleralVessels() {
  let seed = 31;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const top = Math.asin(Math.sqrt(1 - 0.48 * 0.48)) - 0.06;
  const onSphere = (lat: number, az: number) => v(Math.cos(lat) * Math.cos(az), Math.cos(lat) * Math.sin(az), Math.sin(lat)).multiplyScalar(1.004);
  const parts: T.BufferGeometry[] = [];
  for (let k = 0; k < 16; k++) {
    const az0 = (k / 16) * Math.PI * 2 + rnd() * 0.3,
      wiggle = 0.08 + rnd() * 0.1,
      start = 0.15 + rnd() * 0.25;
    const pts: T.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10,
        lat = start + (top - start) * u;
      pts.push(onSphere(lat, az0 + wiggle * Math.sin(u * 5 + k)));
    }
    const path = new T.CatmullRomCurve3(pts);
    parts.push(new T.TubeGeometry(path, 40, 0.0055 - 0.0015 * (k % 3) * 0.5, 5, false));
    // Um ramo que sai do meio e se afasta.
    const mid = start + (top - start) * (0.35 + rnd() * 0.3),
      side = rnd() < 0.5 ? -1 : 1;
    const branch: T.Vector3[] = [];
    for (let i = 0; i <= 6; i++) {
      const u = i / 6;
      branch.push(onSphere(mid + (top - mid) * u * 0.8, az0 + wiggle * Math.sin(k) + side * 0.18 * u));
    }
    parts.push(new T.TubeGeometry(new T.CatmullRomCurve3(branch), 24, 0.0035, 5, false));
  }
  return mergeGeometries(parts);
}

/** Onde a linha que sai de `from` na direção `dir` encontra a retina. */
function onRetina(from: T.Vector3, dir: T.Vector3) {
  const b = from.dot(dir),
    c = from.lengthSq() - retinaR * retinaR;
  const t = -b + Math.sqrt(Math.max(0, b * b - c));
  return from.clone().addScaledVector(dir, t);
}

export function eyeModel(add: Add) {
  const part = (name: string, detail: string, color: string, geo: T.BufferGeometry, finish: Finish, step = 0) => {
    const mesh = new T.Mesh(toWorld(geo), biologicalMaterial(color, finish));
    add(mesh, name, detail, color, step);
    return mesh;
  };
  const clear = (name: string, detail: string, color: string, geo: T.BufferGeometry, opacity: number) => {
    const mesh = new T.Mesh(toWorld(geo), glass(color, opacity));
    mesh.userData.glass = opacity;
    add(mesh, name, detail, color, 0);
    return mesh;
  };

  // Estado animado, dividido entre as peças: cada uma avança só uma vez por quadro.
  const live = { lens: eyeControl.near ? 1 : 0, pupil: eyeControl.bright ? pupil.bright : pupil.dim, at: -1, moving: false };
  const ease = (t: number, dt: number) => {
    if (live.at === t) return live.moving;
    live.at = t;
    const lens = eyeControl.near ? 1 : 0,
      size = eyeControl.bright ? pupil.bright : pupil.dim;
    // A acomodação leva um pouco mais que o reflexo da pupila.
    live.lens += (lens - live.lens) * Math.min(1, dt * 1.6);
    live.pupil += (size - live.pupil) * Math.min(1, dt * 3.5);
    live.moving = Math.abs(lens - live.lens) > 0.002 || Math.abs(size - live.pupil) > 0.0005;
    return live.moving;
  };

  // Túnica fibrosa.
  const scleraTop = Math.asin(Math.sqrt(1 - 0.48 * 0.48));
  part(
    "Esclera",
    "A parte branca e resistente da túnica fibrosa, a camada externa do olho. Na frente ela continua como a córnea.",
    "#efe9e1",
    shell(1, 0.95, scleraTop),
    "skin",
  );
  const corneaPts: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const a = limbus + ((Math.PI / 2 - limbus) * i) / 24;
    corneaPts.push([cornea.outer * Math.cos(a), cornea.center + cornea.outer * Math.sin(a)]);
  }
  for (let i = 24; i >= 0; i--) {
    const a = limbus + ((Math.PI / 2 - limbus) * i) / 24;
    corneaPts.push([cornea.inner * Math.cos(a), cornea.center + cornea.inner * Math.sin(a)]);
  }
  corneaPts.push(corneaPts[0]);
  part(
    "Vasos episclerais",
    "Vasos finos na superfície da esclera, que levam sangue à parede externa do olho.",
    "#b2352e",
    scleralVessels(),
    "vessel",
  );
  clear(
    "Córnea",
    "Parte transparente da túnica fibrosa, na frente do olho. É ela que mais desvia a luz: cerca de dois terços do poder de foco do olho.",
    "#f1faff",
    lathe(corneaPts),
    0.18,
  );

  // Túnica vascular.
  part(
    "Coroide",
    "Camada da túnica vascular, cheia de vasos, entre a esclera e a retina.",
    "#5b2a24",
    shell(0.948, 0.925, 0.72),
    "vessel",
  );
  const ciliary: T.BufferGeometry[] = [new T.TorusGeometry(0.6, 0.05, 12, 96).scale(1, 1, 1.9).translate(0, 0, 0.66)];
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * Math.PI * 2;
    ciliary.push(
      new T.SphereGeometry(1, 8, 6)
        .scale(0.075, 0.018, 0.05)
        .translate(0.06, 0, 0)
        .rotateZ(a)
        .translate(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.69),
    );
  }
  part(
    "Corpo ciliar",
    "Estrutura muscular da túnica vascular, atrás da íris. Segura o cristalino pelas fibras da zônula e muda a forma dele para focalizar.",
    "#4c2a25",
    mergeGeometries(ciliary),
    "muscle",
  );
  const iris = new T.Mesh(
    irisGeometry(live.pupil),
    (() => {
      const map = irisTexture();
      return new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.6, roughness: 0.72, side: T.DoubleSide });
    })(),
  );
  add(
    iris,
    "Íris",
    "Parte colorida da túnica vascular. Na luz forte ela fecha a pupila; na luz fraca, abre. Use o botão de luz para ver.",
    "#6b4a2b",
    0,
  );
  let irisBuilt = live.pupil;
  iris.userData.tick = (dt: number, t: number) => {
    const moving = ease(t, dt);
    if (Math.abs(irisBuilt - live.pupil) > 0.001) {
      iris.geometry.dispose();
      iris.geometry = irisGeometry(live.pupil);
      irisBuilt = live.pupil;
    }
    return moving;
  };

  // Cristalino e zônula.
  const lens = clear(
    "Cristalino",
    "Lente atrás da pupila. Para ver de perto, o músculo ciliar deixa o cristalino mais grosso; olhando ao longe, o olho fica relaxado.",
    "#f6edcf",
    lensGeometry(live.lens),
    0.55,
  );
  let lensBuilt = live.lens;
  lens.userData.tick = (dt: number, t: number) => {
    const moving = ease(t, dt);
    if (Math.abs(lensBuilt - live.lens) > 0.004) {
      lens.geometry.dispose();
      lens.geometry = toWorld(lensGeometry(live.lens));
      lensBuilt = live.lens;
    }
    return moving;
  };
  const fibres: T.BufferGeometry[] = [];
  const { radius: lr, z: lz } = lensShape(0);
  for (let k = 0; k < 72; k++) {
    const a = (k / 72) * Math.PI * 2;
    const from = v(Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0.66 + (k % 2 ? 0.04 : -0.03));
    const to = v(Math.cos(a) * (lr - 0.01), Math.sin(a) * (lr - 0.01), lz + (k % 2 ? 0.05 : -0.05));
    const d = to.clone().sub(from);
    fibres.push(
      new T.CylinderGeometry(0.004, 0.004, d.length(), 4, 1, true)
        .translate(0, d.length() / 2, 0)
        .applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0, 1, 0), d.normalize()))
        .translate(from.x, from.y, from.z),
    );
  }
  part(
    "Fibras da zônula",
    "Fibras finas que ligam o corpo ciliar ao cristalino e o mantêm no lugar.",
    "#efe4cc",
    mergeGeometries(fibres),
    "valve",
  );

  // Túnica nervosa.
  part(
    "Retina",
    "A túnica nervosa, camada mais interna do olho. É nela que a luz forma a imagem.",
    "#e39b78",
    shell(0.925, 0.91, 0.62),
    "brain",
  );
  part(
    "Fóvea",
    "O centro da retina, no eixo do olhar. É a região de maior acuidade visual.",
    "#b9763c",
    new T.SphereGeometry(1, 24, 12).scale(0.07, 0.07, 0.012).translate(0, 0, -0.9),
    "cell",
  );
  const disc = v(Math.sin(0.27), 0.03, -Math.cos(0.27)).normalize().multiplyScalar(0.9);
  part(
    "Disco óptico",
    "Onde as fibras do nervo óptico deixam o olho. Ali não há fotorreceptores: é o ponto cego.",
    "#f3dfab",
    new T.SphereGeometry(1, 24, 12)
      .scale(0.085, 0.1, 0.02)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0, 0, 1), disc.clone().normalize().negate()))
      .translate(disc.x, disc.y, disc.z),
    "cell",
  );
  part(
    "Nervo óptico",
    "Leva os sinais da retina para o encéfalo. Sai do olho pelo disco óptico.",
    "#efe7d8",
    new T.TubeGeometry(
      new T.CatmullRomCurve3([disc.clone().multiplyScalar(1.03), disc.clone().multiplyScalar(1.15), v(0.38, 0.02, -1.5), v(0.5, 0.04, -2.2)]),
      40,
      0.14,
      20,
      false,
    ),
    "brain",
  );
  // Arcadas dos vasos da retina: saem do disco e contornam a fóvea.
  const onSphere = (ax: number, ay: number) => v(Math.tan(ax), Math.tan(ay), -1).normalize().multiplyScalar(0.902);
  const arcades: [number, number][][] = [
    [[0.27, 0.03], [0.15, 0.24], [-0.05, 0.31], [-0.3, 0.28], [-0.6, 0.2]],
    [[0.27, 0.03], [0.15, -0.2], [-0.05, -0.28], [-0.3, -0.27], [-0.6, -0.2]],
    [[0.27, 0.03], [0.42, 0.2], [0.62, 0.34]],
    [[0.27, 0.03], [0.44, -0.16], [0.66, -0.3]],
    [[0.0, 0.3], [-0.1, 0.5], [-0.2, 0.62]],
    [[-0.3, 0.28], [-0.4, 0.45]],
    [[0.0, -0.28], [-0.12, -0.48], [-0.25, -0.6]],
    [[-0.3, -0.27], [-0.42, -0.42]],
    [[0.15, 0.24], [0.2, 0.5]],
    [[0.15, -0.2], [0.22, -0.46]],
  ];
  part(
    "Vasos da retina",
    "Artérias e veias que chegam pelo disco óptico e se ramificam sobre a retina, contornando a fóvea.",
    "#a3232b",
    mergeGeometries(
      arcades.map((pts, k) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(([x, y]) => onSphere(x, y))), 32, k < 4 ? 0.011 : 0.007, 6, false)),
    ),
    "vessel",
  );

  // Humores.
  const aqueous: [number, number][] = [[0, cornea.center + cornea.inner]];
  for (let i = 1; i <= 16; i++) {
    const a = Math.PI / 2 - ((Math.PI / 2 - limbus) * i) / 16;
    aqueous.push([cornea.inner * Math.cos(a), cornea.center + cornea.inner * Math.sin(a)]);
  }
  aqueous.push([irisOuter, irisZ], [0.3, irisZ + 0.005], [0.12, 0.72], [0, 0.71], [0, cornea.center + cornea.inner]);
  clear("Humor aquoso", "Líquido da cavidade anterior, entre a córnea e o cristalino.", "#e3f1ff", lathe(aqueous), 0.06);
  const vitreousPts: [number, number][] = [];
  for (let i = 0; i <= 32; i++) {
    const a = -Math.PI / 2 + ((Math.asin(0.5 / retinaR) + Math.PI / 2) * i) / 32;
    vitreousPts.push([retinaR * Math.cos(a) - 0.004, retinaR * Math.sin(a)]);
  }
  vitreousPts.push([0.42, 0.52], [0.25, 0.4], [0, 0.36], [0, -retinaR]);
  const vitreous = clear(
    "Humor vítreo",
    "Gel da cavidade posterior, atrás do cristalino. Os raios mostram a imagem real e invertida que se forma na retina.",
    "#dbeeff",
    lathe(vitreousPts),
    0.1,
  );

  // Músculos extraoculares.
  const apex = v(0.25, 0, -2.35);
  const rectus = (name: string, dir: T.Vector3, place: string) => {
    const pts: T.Vector3[] = [];
    for (const a of [0.36, 0.2, 0.02, -0.2, -0.42])
      pts.push(dir.clone().multiplyScalar(1.03 * Math.cos(a)).add(v(0, 0, 1.03 * Math.sin(a))));
    pts.push(dir.clone().multiplyScalar(0.7).add(v(0.1, 0, -1.45)), apex.clone().addScaledVector(dir, 0.18));
    part(
      name,
      "Um dos seis músculos extraoculares, quatro retos e dois oblíquos, que movem o olho. Este se prende " + place + ".",
      "#a8443b",
      band(
        pts,
        (u) => 0.08 + 0.3 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.5,
        (u) => (u < 0.15 ? 0.025 : 0.025 + 0.07 * Math.sin(Math.PI * (u - 0.15) / 0.85)),
      ),
      "muscle",
    );
  };
  rectus("Reto superior", v(0, 1, 0), "em cima do olho");
  rectus("Reto inferior", v(0, -1, 0), "embaixo do olho");
  rectus("Reto medial", v(1, 0, 0), "no lado do nariz");
  rectus("Reto lateral", v(-1, 0, 0), "no lado de fora");
  const pulley = v(0.95, 0.95, 0.75);
  part(
    "Oblíquo superior",
    "Um dos dois músculos oblíquos. Corre pela parede de cima da órbita e o tendão faz uma curva antes de se prender atrás, em cima do olho.",
    "#a8443b",
    mergeGeometries([
      band(
        [apex.clone().add(v(0.12, 0.18, 0)), v(0.72, 0.72, -1.15), v(0.92, 0.94, 0.1), pulley],
        (u) => 0.05 + 0.05 * Math.sin(Math.PI * u),
        (u) => 0.04 + 0.04 * Math.sin(Math.PI * u),
      ),
      band([pulley, v(0.45, 1.06, 0.45), v(-0.1, 1.05, 0.05), v(-0.44, 0.88, -0.32)], (u) => 0.03 + 0.12 * u * u, () => 0.02),
      new T.TorusGeometry(0.06, 0.018, 8, 20).rotateY(Math.PI / 4).translate(pulley.x, pulley.y, pulley.z),
    ]),
    "muscle",
  );
  part(
    "Oblíquo inferior",
    "O outro músculo oblíquo. Sai da frente do assoalho da órbita, passa por baixo do olho e se prende atrás, no lado de fora.",
    "#a8443b",
    band(
      [v(0.88, -0.9, 0.72), v(0.42, -1.17, 0.35), v(-0.2, -1.13, 0.02), v(-0.63, -0.68, -0.37)],
      (u) => 0.06 + 0.07 * Math.sin(Math.PI * u),
      (u) => 0.03 + 0.03 * Math.sin(Math.PI * u),
    ),
    "muscle",
  );

  // Raios de luz de um objeto: os do topo (amarelos) e os da base (azuis) cruzam no eixo e formam
  // na retina uma imagem invertida. Com o cristalino errado, o foco cai antes ou depois da retina.
  const rays = new T.Group();
  rays.rotation.y = Math.PI / 2;
  vitreous.add(rays);
  const colors = ["#ffd166", "#6fd3ff"];
  const rayMats = colors.map((c) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthWrite: false }));
  const lines = colors.map((_, k) => new T.Mesh(new T.BufferGeometry(), rayMats[k]));
  const arrowMat = new T.MeshBasicMaterial({ color: "#ffffff" });
  const object = new T.Mesh(new T.BufferGeometry(), arrowMat);
  const image = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0 }));
  rays.add(...lines, object, image);
  const photonCount = 40;
  const photons = new T.InstancedMesh(new T.SphereGeometry(0.022, 8, 6), new T.MeshBasicMaterial({ color: "#ffffff" }), photonCount);
  for (let n = 0; n < photonCount; n++) photons.setColorAt(n, new T.Color(colors[n % 2]));
  rays.add(photons);
  let paths: { pts: T.Vector3[]; length: number; bundle: number }[] = [];
  let built = "";

  const segment = (a: T.Vector3, b: T.Vector3, r: number) => {
    const d = b.clone().sub(a);
    return new T.CylinderGeometry(r, r, d.length(), 6, 1, true)
      .translate(0, d.length() / 2, 0)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0, 1, 0), d.clone().normalize()))
      .translate(a.x, a.y, a.z);
  };
  const arrow = (from: T.Vector3, to: T.Vector3, r: number) => {
    const d = to.clone().sub(from).normalize();
    const tip = new T.ConeGeometry(r * 3, r * 8, 10)
      .translate(0, -r * 4, 0)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0, 1, 0), d))
      .translate(to.x, to.y, to.z);
    return mergeGeometries([segment(from, to.clone().addScaledVector(d, -r * 6), r), tip]);
  };

  function buildRays() {
    const near = eyeControl.near,
      opening = live.pupil;
    const distance = 1.6;
    const k = 1 + 0.42 * ((near ? 1 : 0) - live.lens);
    paths = [];
    const starts: T.Vector3[] = [],
      images: T.Vector3[] = [];
    [0.2, -0.2].forEach((phi, bundle) => {
      const source = v(-0.01, distance * Math.tan(phi), 1.09 + distance);
      const chief = near ? nodal.clone().sub(source).normalize() : v(0, -Math.sin(phi), -Math.cos(phi));
      const img = onRetina(nodal, chief);
      images.push(img);
      const focus = nodal.clone().lerp(img, k);
      for (const a of [-1, -0.5, 0, 0.5, 1]) {
        const y = a * opening * 0.95 + (near ? source.y * 0.12 : 0.27 * Math.tan(phi));
        const at = v(-0.01, y * 1.3, 0);
        at.z = cornea.center + Math.sqrt(cornea.outer ** 2 - at.y ** 2);
        const inward = near ? at.clone().sub(source).normalize() : v(0, -Math.sin(phi), -Math.cos(phi));
        const start = near ? source.clone() : at.clone().addScaledVector(inward, -distance);
        const pupilPoint = v(-0.01, a * opening * 0.95, irisZ - 0.01);
        const end = onRetina(pupilPoint, focus.clone().sub(pupilPoint).normalize());
        const pts = [start, at, pupilPoint, end];
        let length = 0;
        for (let i = 1; i < pts.length; i++) length += pts[i].distanceTo(pts[i - 1]);
        paths.push({ pts, length, bundle });
        if (a === 0) starts.push(start);
      }
    });
    lines.forEach((mesh, bundle) => {
      mesh.geometry.dispose();
      mesh.geometry = mergeGeometries(
        paths.filter((p) => p.bundle === bundle).flatMap((p) => p.pts.slice(1).map((b, i) => segment(p.pts[i], b, 0.007))),
      );
    });
    // O objeto fica em pé fora do olho; a imagem aparece de cabeça para baixo na retina quando está em foco.
    const base = near ? v(-0.01, -distance * Math.tan(0.2), 1.09 + distance) : starts[1];
    const top = near ? v(-0.01, distance * Math.tan(0.2), 1.09 + distance) : starts[0];
    object.geometry.dispose();
    object.geometry = arrow(base, top, 0.012);
    image.geometry.dispose();
    image.geometry = arrow(images[1].clone().multiplyScalar(0.985), images[0].clone().multiplyScalar(0.985), 0.008);
    (image.material as T.MeshBasicMaterial).opacity = Math.max(0, 1 - Math.abs(k - 1) / 0.08);
  }

  // Os raios já existem antes do primeiro quadro, para entrar no enquadramento do modelo.
  buildRays();
  built = [eyeControl.near, live.lens.toFixed(3), live.pupil.toFixed(3)].join();

  vitreous.userData.tick = (dt: number, t: number) => {
    const moving = ease(t, dt);
    // Ao separar as peças, os raios somem: eles só fazem sentido com o olho montado.
    rays.visible = vitreous.position.lengthSq() < 1e-8;
    if (!rays.visible) return moving;
    const key = [eyeControl.near, live.lens.toFixed(3), live.pupil.toFixed(3)].join();
    if (key !== built) {
      buildRays();
      built = key;
    }
    const m = new T.Matrix4(),
      q = new T.Quaternion(),
      p = new T.Vector3();
    for (let n = 0; n < photonCount; n++) {
      const path = paths[(n * 3) % paths.length];
      let along = ((t * 0.55 + n / photonCount) % 1) * path.length;
      let i = 1;
      while (i < path.pts.length - 1 && along > path.pts[i].distanceTo(path.pts[i - 1])) {
        along -= path.pts[i].distanceTo(path.pts[i - 1]);
        i++;
      }
      p.copy(path.pts[i - 1]).lerp(path.pts[i], Math.min(1, along / path.pts[i].distanceTo(path.pts[i - 1])));
      photons.setColorAt(n, new T.Color(colors[path.bundle]));
      m.compose(p, q, new T.Vector3(1, 1, 1));
      photons.setMatrixAt(n, m);
    }
    photons.instanceMatrix.needsUpdate = true;
    if (photons.instanceColor) photons.instanceColor.needsUpdate = true;
    return true;
  };
}
