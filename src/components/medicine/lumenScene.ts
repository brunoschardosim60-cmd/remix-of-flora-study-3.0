import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  airflowAt,
  angleOf,
  bloodPush,
  breathAt,
  insideOpening,
  landmarkPoint,
  openingRim,
  pumpOf,
  valveOpen,
  vectorOf,
  pointOn,
  prepareRoute,
  travelOf,
  wallColor,
  wallRadius,
  type Annex,
  type Branch,
  type Feature,
  type FlowState,
  type LumenRoute,
  type PreparedRoute,
} from "./lumenRoutes";

/** `sign`: placa maior, com uma frase embaixo do nome. */
export type LumenLabel = { name: string; x: number; y: number; sign?: string };
export type LumenFrame = {
  s: number;
  length: number;
  stop: number;
  breath: number;
  beat: number;
  /** Quanto a deglutição está fechando a via aérea (0 a 1). */
  swallow: number;
  /** O trajeto é percorrido ao contrário, do fim para o começo. */
  reverse: boolean;
  /** Onde a viagem ao contrário termina: um pouco antes do começo, para a câmera ainda ver o tubo. */
  floor: number;
  labels: LumenLabel[];
};

/**
 * Deglutição: uma a cada 5 s enquanto a função está ligada. A fase faríngea dura cerca de 1 s:
 * a via aérea fecha, o bolo passa pela faringe e o esfíncter esofágico superior relaxa.
 */
export function swallowAt(t: number) {
  const c = t % 5;
  const ramp = (x: number) => Math.min(1, Math.max(0, x)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, x)));
  return ramp(c / 0.35) * (1 - ramp((c - 1.15) / 0.45));
}

const RADIAL = 96;
const up = {
  posterior: new T.Vector3(0, 0, -1),
  anterior: new T.Vector3(0, 0, 1),
  inferior: new T.Vector3(0, -1, 0),
  superior: new T.Vector3(0, 1, 0),
  right: new T.Vector3(-1, 0, 0),
  left: new T.Vector3(1, 0, 0),
};

/** Textura de mucosa com capilares finos. Desenhada repetida nas bordas para não deixar emenda. */
let mucosaCanvas: HTMLCanvasElement | undefined;
function mucosaTexture() {
  // O desenho é o mesmo em todos os trajetos: feito uma vez, a troca de etapa não trava.
  mucosaCanvas ??= drawMucosa();
  const texture = new T.CanvasTexture(mucosaCanvas);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.colorSpace = T.NoColorSpace;
  texture.anisotropy = 4;
  return texture;
}
function drawMucosa() {
  const size = 512,
    canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  // Mapa de dados linear. R é a altura, G é o pigmento e B é a rede capilar.
  // O relevo não acompanha o desenho dos vasos, evitando sulcos artificiais.
  g.fillStyle = "#000";
  g.fillRect(0, 0, size, size);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const tile = (count: number) => {
    const values = Float32Array.from({ length: count * count }, () => rand() - .5);
    const ease = (v: number) => v * v * (3 - 2 * v);
    return (x: number, y: number) => {
      const sx = x * count / size, sy = y * count / size;
      const i = Math.floor(sx), j = Math.floor(sy);
      const u = ease(sx - i), v = ease(sy - j);
      const line = (row: number) => values[row * count + i] * (1 - u) + values[row * count + (i + 1) % count] * u;
      return line(j) * (1 - v) + line((j + 1) % count) * v;
    };
  };
  const low = tile(6), medium = tile(19), grain = tile(62), pores = tile(184);
  g.lineCap = "round";
  function branch(x: number, y: number, angle: number, width: number, depth: number) {
    const n = 8 + depth * 5;
    for (let j = 0; j < n; j++) {
      angle += (rand() - .5) * .58;
      const x1 = x + Math.cos(angle) * 7, y1 = y + Math.sin(angle) * 7;
      const r = width * (1 - j / n * .69);
      for (const offsetX of [-size, 0, size]) for (const offsetY of [-size, 0, size]) {
        const px = x + offsetX, py = y + offsetY;
        if (px < -18 || px > size + 18 || py < -18 || py > size + 18) continue;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(x1 + offsetX, y1 + offsetY);
        g.lineWidth = r * 3.4;
        g.strokeStyle = "rgba(0,0,255,.10)";
        g.stroke();
        g.lineWidth = r;
        g.strokeStyle = "rgba(0,0,255,.53)";
        g.stroke();
      }
      x = x1; y = y1;
      if (depth && (j === 4 || j === 11))
        branch(x, y, angle + (j === 4 ? .77 : -.64), width * .59, depth - 1);
    }
  }
  for (let i = 0; i < 10; i++) branch(rand() * size, rand() * size, rand() * Math.PI * 2, 1.45 + rand() * 1.35, 2);
  const pixels = g.getImageData(0, 0, size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = (y * size + x) * 4;
    const a = low(x, y), b = medium(x, y), c = grain(x, y), d = pores(x, y);
    pixels.data[k] = 128 + 56 * b + 65 * c + 40 * d;
    pixels.data[k + 1] = 128 + 130 * a + 65 * b + 44 * c + 16 * d;
  }
  g.putImageData(pixels, 0, 0);
  return canvas;
}

/** Pinta a peça inteira de uma cor, para usar o mesmo material das paredes. */
function painted<G extends T.BufferGeometry>(geometry: G, tint: string | ((x: number, y: number, z: number) => T.Color)) {
  const at = geometry.attributes.position;
  const colors = new Float32Array(at.count * 3);
  const flat = typeof tint === "string" ? new T.Color(tint) : undefined;
  for (let k = 0; k < at.count; k++) {
    const c = flat ?? (tint as (x: number, y: number, z: number) => T.Color)(at.getX(k), at.getY(k), at.getZ(k));
    colors.set([c.r, c.g, c.b], k * 3);
  }
  geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
  return geometry;
}
/** Superfície em grade: `rows` × `cols` pontos dados por `at(v, w)`, com v e w de 0 a 1. */
function sheet(rows: number, cols: number, at: (v: number, w: number, out: T.Vector3) => void) {
  const position = new Float32Array((rows + 1) * (cols + 1) * 3),
    p = new T.Vector3(),
    index: number[] = [];
  for (let a = 0; a <= rows; a++)
    for (let b = 0; b <= cols; b++) {
      at(a / rows, b / cols, p);
      const k = a * (cols + 1) + b;
      position.set([p.x, p.y, p.z], k * 3);
      if (a < rows && b < cols) index.push(k, k + cols + 1, k + 1, k + cols + 1, k + cols + 2, k + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const sample = (list: number[], v: number) => {
  const x = Math.min(list.length - 1.0001, Math.max(0, v * (list.length - 1))),
    i = Math.floor(x);
  return list[i] + (list[i + 1] - list[i]) * (x - i);
};
type Tongue = Extract<Feature, { kind: "tongue" }>;
/** Língua: corpo arredondado que sobe da base, na faringe, e vai até a ponta, com o sulco no meio. */
function tongueGeometry(f: Tongue) {
  const curve = new T.CatmullRomCurve3(f.path.map((p) => new T.Vector3(...p)));
  const lateral = new T.Vector3(1, 0, 0),
    dorsal = new T.Vector3(),
    along = new T.Vector3();
  const base = new T.Color(f.color),
    rose = new T.Color("#dd8f88");
  const g = sheet(72, 48, (v, w, out) => {
    curve.getPoint(v, out);
    curve.getTangent(v, along);
    dorsal.crossVectors(along, lateral).normalize();
    const angle = w * Math.PI * 2;
    const end = Math.min(1, Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.86) / 0.14) ** 2)), Math.sqrt(Math.max(0, 1 - Math.max(0, (0.08 - v) / 0.08) ** 2)));
    const c = Math.cos(angle),
      n = Math.sin(angle);
    const x = sample(f.width, v) * end * Math.sign(c) * Math.abs(c) ** 0.8;
    const height = sample(f.height, v) * end;
    // Dorso com sulco mediano e papilas miúdas; a parte de baixo fica dentro do assoalho da boca.
    const papillae = n > 0 ? 0.012 * Math.sin(x * 26 + v * 9) * Math.sin(v * 210) * end : 0;
    const groove = n > 0 ? 0.13 * Math.exp(-((x / 0.13) ** 2)) * end : 0;
    out.addScaledVector(lateral, x).addScaledVector(dorsal, height * n - height * groove + papillae);
  });
  return painted(g, (x, _y, z) => base.clone().lerp(rose, 0.45 * Math.min(1, Math.abs(x) / 1.5) + 0.2 * Math.max(0, Math.sin(z * 9 + x * 7)) ** 6));
}

type Chunk = { mesh: T.Mesh; from: number; to: number; dynamic: "breath" | "voiding" | "beat" | "wave" | false; built: string };
/** Partículas de cada função: tamanho, cor e brilho. */
const flowLook = {
  air: { radius: 0.006, color: "#dff3ff", emissive: "#6c8fa6", opacity: 0.42, count: 110 },
  urine: { radius: 0.02, color: "#f2cf5b", emissive: "#6e5410", opacity: 0.85, count: 110 },
  blood: { radius: 0.05, color: "#a3121b", emissive: "#3b0306", opacity: 0.95, count: 220 },
  bile: { radius: 0.016, color: "#9a9a32", emissive: "#3b3a08", opacity: 0.9, count: 140 },
  csf: { radius: 0.006, color: "#eef7ff", emissive: "#7f95a8", opacity: 0.4, count: 120 },
  chyme: { radius: 0.026, color: "#c8ae6e", emissive: "#3e3210", opacity: 0.9, count: 170 },
  feces: { radius: 0.034, color: "#8f6a3e", emissive: "#2c1d0b", opacity: 0.92, count: 150 },
} as const;

export function lumenScene(
  canvas: HTMLCanvasElement,
  route: LumenRoute,
  report: (frame: LumenFrame) => void,
  startAt?: string | number | null,
  options: { reverse?: boolean } = {},
) {
  const P: PreparedRoute = prepareRoute(route);
  const reverse = !!options.reverse;
  const sense = reverse ? -1 : 1;
  const { from: start, floor } = travelOf(P, startAt, reverse);
  // Na volta a câmera não passa do fim: atrás do começo do tubo não há nada para ver.
  const low = reverse ? floor : 0;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.background = new T.Color("#050304");
  scene.fog = new T.FogExp2("#050304", 0.07);
  const camera = new T.PerspectiveCamera(80, 1, 0.004, 60);
  const vascular = route.mode === "blood";
  const lamp = new T.PointLight("#ffebdc", .64, 0, 1.65);
  const fill = new T.PointLight(vascular ? "#ffc3b7" : "#ffddd2", .58, 0, 0);
  // Cone amplo com penumbra. A luz acompanha inclusive a rotação livre da câmera.
  const beam = new T.SpotLight("#fff2e6", 2.2, 14, .98, .84, 0);
  beam.position.set(-.035, .018, 0);
  beam.target.position.set(.08, -.04, -3);
  camera.add(lamp, fill, beam, beam.target);
  lamp.position.set(-.035, .04, .02);
  fill.position.set(.15, -.09, -.18);
  scene.add(camera, new T.HemisphereLight("#ffede5", "#e1a397", .28));

  const map = mucosaTexture();
  const material = new T.MeshPhysicalMaterial({
    vertexColors: true,
    map,
    bumpMap: map,
    bumpScale: vascular ? .46 : .78,
    roughness: vascular ? .32 : .38,
    clearcoat: vascular ? .55 : .44,
    clearcoatRoughness: .27,
    side: T.DoubleSide,
  });

  // Projeção triplanar: a textura é lida pela posição no espaço, sem costura e sem estrela no fundo da bexiga.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 vTri;\nvarying vec3 vTriN;\nattribute float aOpen;\nvarying float vOpen;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vTri = position;\n  vTriN = objectNormal;\n  vOpen = aOpen;");
    const tri = `varying vec3 vTri;
varying vec3 vTriN;
varying float vOpen;
vec4 tri(sampler2D t) {
  vec3 w = pow(abs(normalize(vTriN)), vec3(4.0));
  w /= w.x + w.y + w.z;
  return texture2D(t, vTri.yz * 0.5) * w.x + texture2D(t, vTri.xz * 0.5) * w.y + texture2D(t, vTri.xy * 0.5) * w.z;
}
`;
    const bump = T.ShaderChunk.bumpmap_pars_fragment.replace(
      /vec2 dHdxy_fwd\(\) \{[\s\S]*?return vec2\( dBx, dBy \);\s*\}/,
      "vec2 dHdxy_fwd() { float h = bumpScale * tri( bumpMap ).x; return vec2( dFdx( h ), dFdy( h ) ); }",
    );
    shader.fragmentShader = (tri + shader.fragmentShader)
      .replace("#include <bumpmap_pars_fragment>", bump)
      // O vão de uma abertura é recortado ponto a ponto, com a borda lisa. Peças sem `aOpen` valem 0 e ficam inteiras.
      .replace("#include <map_fragment>", `
        if (vOpen > 0.0) discard;
        vec3 tissue = tri(map).rgb;
        float pigment = tissue.g - .5;
        float network = tissue.b * ${vascular ? "0.12" : "0.56"};
        diffuseColor.rgb *= 1. + pigment * vec3(.42,.69,.73) - network * vec3(.46,1.,.86);
      `)
      .replace("#include <roughnessmap_fragment>", `
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + pigment*.22 + (tissue.r-.5)*.17,.26,.56);
      `);
  };

  const pump = pumpOf(route);
  const state: FlowState = { breath: 0.5, voiding: 0, beat: 0.6, time: 0 };
  const color = new T.Color(),
    point = new T.Vector3();

  // A malha é dividida por região. Só as regiões que mudam com a função são refeitas.
  function buildChunk(P: PreparedRoute, from: number, to: number, geo?: T.BufferGeometry) {
    const rows = to - from + 1;
    const positions = new Float32Array(rows * (RADIAL + 1) * 3);
    const colors = new Float32Array(rows * (RADIAL + 1) * 3);
    const uvs = new Float32Array(rows * (RADIAL + 1) * 2);
    const open = geo ? undefined : new Float32Array(rows * (RADIAL + 1));
    for (let i = from; i <= to; i++) {
      const ring = P.rings[i];
      const repeat = Math.max(1, Math.round((2 * Math.PI * ring.r * (ring.aspect > 1 ? 1.6 : 1)) / 2.4));
      for (let j = 0; j <= RADIAL; j++) {
        const theta = (j / RADIAL) * Math.PI * 2;
        const rho = wallRadius(P, i, theta, state);
        pointOn(ring, theta, rho, point);
        const k = (i - from) * (RADIAL + 1) + j;
        positions.set([point.x, point.y, point.z], k * 3);
        wallColor(P, i, theta, rho, color);
        colors.set([color.r, color.g, color.b], k * 3);
        uvs.set([(j / RADIAL) * repeat, ring.s / 1.8], k * 2);
        if (open) open[k] = insideOpening(P, i, theta);
      }
    }
    if (geo) {
      (geo.attributes.position as T.BufferAttribute).copyArray(positions).needsUpdate = true;
      (geo.attributes.color as T.BufferAttribute).copyArray(colors).needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      return geo;
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(positions, 3));
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    g.setAttribute("uv", new T.BufferAttribute(uvs, 2));
    g.setAttribute("aOpen", new T.BufferAttribute(open!, 1));
    const index: number[] = [];
    for (let i = 0; i < rows - 1; i++)
      for (let j = 0; j < RADIAL; j++) {
        const a = i * (RADIAL + 1) + j,
          b = a + RADIAL + 1;
        // Bem dentro de uma abertura não há parede.
        if (Math.min(open![a], open![b], open![a + 1], open![b + 1]) > 0.12) continue;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }
  const chunks: Chunk[] = [];
  route.regions.forEach((region, index) => {
    const rows = P.rings.map((r, i) => [r, i] as const).filter(([r]) => r.region === index);
    if (!rows.length) return;
    // Encosta no trecho anterior, a não ser que aqui comece outro tubo.
    const joined = !route.knots.find((k) => k.region === region.id)?.cut;
    const from = Math.max(0, rows[0][1] - (joined ? 1 : 0)),
      to = rows[rows.length - 1][1];
    const kinds = (region.features ?? []).map((f) => f.kind);
    const beating = (region.features ?? []).some((f) => f.kind === "valve" || (f.kind === "chamber" && !!f.squeeze));
    const dynamic = kinds.includes("glottis")
      ? "breath"
      : beating
        ? "beat"
        : kinds.includes("peristalsis")
          ? "wave"
          : kinds.some((k) => k === "sphincter" || k === "folds" || k === "rugae")
            ? "voiding"
            : false;
    const mesh = new T.Mesh(buildChunk(P, from, to), material);
    scene.add(mesh);
    chunks.push({ mesh, from, to, dynamic, built: "" });
    if (region.mirror) {
      // A outra narina: o mesmo tubo, em espelho.
      const twin = mesh.geometry.clone();
      const at = twin.attributes.position as T.BufferAttribute;
      for (let k = 0; k < at.count; k++) at.setX(k, -at.getX(k));
      twin.computeVertexNormals();
      twin.computeBoundingSphere();
      scene.add(new T.Mesh(twin, material));
    }
  });

  const extras: T.Object3D[] = [];
  // Lâminas que se movem na deglutição (epiglote e úvula).
  type Leaf = Extract<Feature, { kind: "leaf" }>;
  const leaves: { shape: (fold: number) => void; built: number }[] = [];
  const nearby: T.Vector3[] = [];
  const keep = <O extends T.Object3D>(o: O) => {
    scene.add(o);
    extras.push(o);
    return o;
  };

  /** Peça que se move na deglutição: `at(dobra)` devolve a superfície para aquele instante. */
  function foldable(f: Leaf, tint: string, rows: number, cols: number, at: (fold: number) => (v: number, w: number, out: T.Vector3) => void) {
    const body = painted(sheet(rows, cols, at(0)), tint);
    keep(new T.Mesh(body, material));
    // De perto a lâmpada estouraria nestas peças; a luz baixa quando a câmera chega nelas.
    const middle = new T.Vector3(),
      tip = new T.Vector3();
    at(0)(0.6, 0.25, middle);
    at(0)(0.98, 0.25, tip);
    nearby.push(middle, tip);
    if (!f.swallow || pump !== "swallow") return;
    leaves.push({
      built: 0,
      shape(fold) {
        const next = sheet(rows, cols, at(fold));
        (body.attributes.position as T.BufferAttribute).copyArray(next.attributes.position.array).needsUpdate = true;
        (body.attributes.normal as T.BufferAttribute).copyArray(next.attributes.normal.array).needsUpdate = true;
        body.computeBoundingSphere();
        next.dispose();
      },
    });
  }

  /** Úvula: corpo em gota que pende do palato mole. Na deglutição balança para trás e para cima. */
  function uvula(f: Leaf, root: T.Vector3) {
    const down = up.inferior,
      back = up.posterior,
      half = f.width / 2;
    foldable(f, f.color ?? "#dc8580", 40, 28, (fold) => {
      const phi = fold * (f.swallow ?? 0);
      const main = down.clone().multiplyScalar(Math.cos(phi)).addScaledVector(back, Math.sin(phi));
      const curl = back.clone().multiplyScalar(Math.cos(phi)).addScaledVector(down, -Math.sin(phi));
      return (v0, w, out) => {
        // Começa um pouco dentro do palato, para nascer dele sem emenda.
        const v = v0 * 1.18 - 0.18;
        const neck = 0.62 + 0.38 * Math.sin((Math.PI / 2) * Math.min(1, Math.max(0, (v - 0.25) / 0.5))) ** 2;
        const tip = v > 0.76 ? Math.sqrt(Math.max(0, 1 - ((v - 0.76) / 0.24) ** 2)) : 1;
        const flare = Math.exp(-Math.max(0, v + 0.05) / 0.13);
        const angle = w * Math.PI * 2;
        out
          .copy(root)
          .addScaledVector(main, f.length * v * (1 - 0.22 * fold))
          .addScaledVector(curl, 0.1 * f.length * Math.max(0, v) ** 2 + half * neck * tip * (0.82 + 0.5 * flare) * Math.sin(angle))
          .addScaledVector(up.left, half * neck * tip * (1 + 1.9 * flare) * Math.cos(angle));
      };
    });
  }

  /** Epiglote: folha de borda arredondada, côncava para trás, que sobe da parede da frente. Na deglutição se dobra sobre a glote. */
  function epiglottis(f: Leaf, root: T.Vector3, along: T.Vector3, outward: T.Vector3, rho: number) {
    const lateral = new T.Vector3().crossVectors(along, outward).normalize();
    const rise = along.clone().negate(),
      back = outward.clone().negate();
    foldable(f, f.color ?? "#e2ab9a", 34, 44, (fold) => {
      const phi = fold * (f.swallow ?? 0);
      const main = rise.clone().multiplyScalar(Math.cos(phi)).addScaledVector(back, Math.sin(phi));
      const curl = back.clone().multiplyScalar(Math.cos(phi)).addScaledVector(rise, -Math.sin(phi));
      return (v, w, out) => {
        const angle = w * Math.PI * 2;
        const c = Math.cos(angle);
        const x = Math.sign(c) * Math.abs(c) ** 0.8;
        // Estreita na base (pecíolo), larga no meio e redonda na ponta.
        const wide = (f.width / 2) * (v < 0.6 ? 0.5 + 0.5 * Math.sin((Math.PI / 2) * (v / 0.6)) : Math.sqrt(Math.max(0, 1 - ((v - 0.6) / 0.4) ** 2)));
        const thick = 0.075 * Math.min(1, Math.sqrt(Math.max(0, 1 - v)) * 2.4);
        out
          .copy(root)
          .addScaledVector(main, f.length * v)
          .addScaledVector(curl, 0.32 * rho * v * v + 0.24 * x * x * wide * v + thick * Math.sin(angle))
          .addScaledVector(lateral, wide * x);
      };
    });
  }

  // Pelos do vestíbulo: apontam para a narina, como um filtro na entrada.
  for (const region of route.regions)
    for (const f of region.features ?? []) {
      if (f.kind === "hairs") {
        const index = route.regions.indexOf(region);
        const rings = P.rings.map((r, i) => [r, i] as const).filter(([r]) => r.region === index && r.u < 0.85);
        const hair = new T.CylinderGeometry(.00045, .0041, 1, 6, 10).translate(0, .5, 0);
        const shaft = hair.attributes.position;
        for (let j = 0; j < shaft.count; j++) {
          const u = shaft.getY(j);
          shaft.setX(j, shaft.getX(j) + .037 * u * u);
          shaft.setZ(j, shaft.getZ(j) + .009 * Math.sin(3.14 * u));
        }
        hair.computeVertexNormals();
        const mesh = keep(
          new T.InstancedMesh(hair, new T.MeshStandardMaterial({ color: "#56392e", roughness: .64 }), f.count),
        );
        let seed = 11;
        const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
        const m = new T.Matrix4(),
          q = new T.Quaternion();
        for (let h = 0; h < f.count; h++) {
          const [ring, i] = rings[Math.floor(rand() * rings.length)];
          const theta = rand() * Math.PI * 2;
          const rho = wallRadius(P, i, theta, state);
          const root = pointOn(ring, theta, rho * 1.02);
          const inward = root.clone().sub(ring.c).normalize().negate();
          const dir = inward.multiplyScalar(0.75).addScaledVector(ring.t, -0.65).add(new T.Vector3(0, -0.15, 0)).normalize();
          const length = Math.min(rho * 0.85, 0.22 + rand() * 0.38);
          q.setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
          const width = .62 + .48 * rand();
          q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), rand() * 6.28));
          m.compose(root, q, new T.Vector3(width, length, width));
          mesh.setMatrixAt(h, m);
        }
      } else if (f.kind === "leaf") {
        // Epiglote (sobe da parede, ponta para trás no trajeto) ou úvula (`hang`: pende para o centro).
        const s0 = P.sAt(region.id, f.at);
        const i = Math.round(s0 / P.step),
          ring = P.rings[i];
        const theta = angleOf(ring, vectorOf(f.toward ?? { anterior: 1 }));
        const rho = wallRadius(P, i, theta, state);
        const base = pointOn(ring, theta, rho * 0.97);
        const outward = pointOn(ring, theta, 1).sub(ring.c).normalize();
        if (f.hang) uvula(f, base);
        else epiglottis(f, base, ring.t, outward, rho);
      }
    }

  // Continuações depois da última divisão: os dois lúmens seguem e somem no escuro.
  function continuations(P: PreparedRoute, branches?: Branch[]) {
    const final = P.rings[P.rings.length - 1];
    const last = P.route.regions[final.region];
    const split = last.features?.find((f) => f.kind === "split");
    if (!split || split.kind !== "split" || !branches) return;
    for (const branch of branches) {
      const side = pointOn(final, angleOf(final, up[branch.toward]), 1).sub(final.c).normalize();
      const start = final.c.clone().addScaledVector(side, split.child);
      const heading = final.t.clone().applyAxisAngle(new T.Vector3().crossVectors(final.t, side).normalize(), -branch.angle);
      const path = new T.CatmullRomCurve3([
        start,
        start.clone().addScaledVector(final.t, 0.5),
        start.clone().addScaledVector(final.t, 0.5).addScaledVector(heading, branch.length * 0.5),
        start.clone().addScaledVector(final.t, 0.5).addScaledVector(heading, branch.length),
      ]);
      keep(new T.Mesh(painted(new T.TubeGeometry(path, 60, split.child, 48, false), last.color), material));
      const cap = new T.SphereGeometry(split.child, 24, 16).translate(...path.getPoint(1).toArray());
      keep(new T.Mesh(cap, new T.MeshBasicMaterial({ color: "#050304" })));
    }
  }
  continuations(P, route.branches);

  // Luz do dia na saída do corpo: narinas e lábios.
  function daylight(center: T.Vector3, facing: T.Vector3, radius: number) {
    const disc = new T.CircleGeometry(radius, 40);
    disc.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), facing)).translate(center.x, center.y, center.z);
    keep(new T.Mesh(disc, new T.MeshBasicMaterial({ color: "#dcebee", side: T.DoubleSide })));
  }
  if (route.outside) {
    const ring = P.rings[0];
    const at = ring.c.clone().addScaledVector(ring.t, -0.12);
    daylight(at, ring.t, ring.r * 1.5);
    if (route.regions[0].mirror) daylight(at.clone().setX(-at.x), ring.t.clone().setX(-ring.t.x), ring.r * 1.5);
  }
  // Borda de trás do septo (vômer), onde as duas cavidades nasais se juntam.
  route.regions.forEach((region, index) => {
    const f = region.features?.find((x) => x.kind === "split" && x.merge);
    const ring = P.rings.find((r) => r.region === index);
    if (!f || f.kind !== "split" || !ring) return;
    const edge = new T.SphereGeometry(1, 32, 40).scale((f.gap ?? 0) + 0.055, f.child * ring.aspect * 0.8, 0.2);
    edge.translate(ring.c.x, ring.c.y, ring.c.z - 0.02);
    keep(new T.Mesh(painted(edge, "#e6a79d"), material));
  });

  /** Língua e dentes de um trecho. */
  function mouthPieces(features: Feature[] = []) {
    for (const f of features) {
      if (f.kind === "tongue") keep(new T.Mesh(tongueGeometry(f), material));
      if (f.kind !== "teeth") continue;
      const [cx, cy, cz] = f.center;
      // Larguras, alturas e espessuras relativas: incisivos, canino, pré-molares e molares.
      const arches = [
        { up: 1, wide: [0.85, 0.66, 0.76, 0.7, 0.68, 1.0, 0.98, 0.86], tall: [0.95, 0.85, 0.95, 0.8, 0.78, 0.72, 0.7, 0.64] },
        { up: -1, wide: [0.53, 0.59, 0.69, 0.7, 0.71, 1.1, 1.05, 1.0], tall: [0.85, 0.85, 0.98, 0.82, 0.78, 0.72, 0.7, 0.66] },
      ];
      const thick = [0.3, 0.3, 0.42, 0.62, 0.66, 0.95, 0.95, 0.9];
      const teeth = keep(
        new T.InstancedMesh(
          new RoundedBoxGeometry(1, 1, 1, 4, 0.24),
          new T.MeshPhysicalMaterial({ color: "#efe6d2", roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
          32,
        ),
      );
      const m = new T.Matrix4(),
        q = new T.Quaternion();
      let n = 0;
      for (const arch of arches) {
        // A boca está entreaberta: as arcadas se afastam da frente mais do que atrás.
        const gap = (z: number) => 0.07 + 0.3 * Math.max(0, (z - cz) / f.depth);
        const gum: T.Vector3[] = [];
        for (const side of [-1, 1]) {
          let phi = 0;
          const step = (length: number) => {
            for (let left = length; left > 0; left -= 0.01) phi += 0.01 / Math.hypot(f.half * Math.cos(phi), f.depth * Math.sin(phi));
          };
          arch.wide.forEach((w0, k) => {
            const w = w0 * f.scale,
              h = arch.tall[k] * f.scale;
            step(w / 2);
            const x = side * f.half * Math.sin(phi),
              z = cz + f.depth * Math.cos(phi);
            const outward = new T.Vector3((side * Math.sin(phi)) / f.half, 0, Math.cos(phi) / f.depth).normalize();
            q.setFromUnitVectors(up.anterior, outward);
            const y = cy + arch.up * (gap(z) + h / 2);
            m.compose(new T.Vector3(cx + x, y, z), q, new T.Vector3(w * 0.96, h, thick[k] * f.scale));
            teeth.setMatrixAt(n++, m);
            gum[side < 0 ? 7 - k : 8 + k] = new T.Vector3(cx + x, y + arch.up * h * 0.52, z);
            step(w / 2);
          });
        }
        keep(new T.Mesh(painted(new T.TubeGeometry(new T.CatmullRomCurve3(gum), 90, 0.24, 14), "#d5807c"), material));
      }
    }
  }
  for (const region of route.regions) mouthPieces(region.features);

  // Tubos vizinhos: a boca vista da faringe, a nasofaringe vista da boca e o outro brônquio principal.
  function neighbour(annex: Annex) {
    const A = prepareRoute({ regions: annex.regions, knots: annex.knots, stop: [annex.regions[annex.regions.length - 1].id, 1] });
    keep(new T.Mesh(buildChunk(A, 0, A.rings.length - 1), material));
    annex.regions.forEach((r) => mouthPieces(r.features));
    continuations(A, annex.branches);
    const end = A.rings[A.rings.length - 1];
    if (annex.open) daylight(end.c.clone().addScaledVector(end.t, 0.12), end.t, end.r * 1.6);
    if (annex.lamp) {
      const light = new T.PointLight("#ffeadd", annex.lamp, 0, 2);
      light.position.copy(A.rings[Math.round(A.rings.length * 0.42)].c).y += 0.35;
      keep(light);
    }
    for (const region of route.regions)
      for (const f of region.features ?? []) {
        if (f.kind !== "opening" || f.annex !== annex.id) continue;
        // Passagem entre a borda da abertura e o começo do tubo vizinho.
        const first = A.rings[0];
        const outward = vectorOf(f.toward);
        const tube = new T.Color(annex.regions[0].color),
          rim = new T.Color("#c96d68");
        const p0 = new T.Vector3(),
          p1 = new T.Vector3();
        const passage = (v: number, w: number, out: T.Vector3) => {
          openingRim(P, region.id, f, w * Math.PI * 2, state, p0);
          const theta = angleOf(first, p0.clone().sub(first.c));
          pointOn(first, theta, wallRadius(A, 0, theta, state), p1);
          const reach = p0.distanceTo(p1) * 0.6;
          const a = v * v * (3 - 2 * v);
          out
            .copy(p0)
            .lerp(p1, a)
            .addScaledVector(outward, reach * v * (1 - v) ** 2)
            .addScaledVector(first.t, -reach * v * v * (1 - v));
        };
        const sleeve = sheet(14, 72, passage);
        const colors = new Float32Array(sleeve.attributes.position.count * 3);
        for (let k = 0; k < sleeve.attributes.position.count; k++) {
          color.copy(rim).lerp(tube, Math.floor(k / 73) / 14);
          colors.set([color.r, color.g, color.b], k * 3);
        }
        sleeve.setAttribute("color", new T.BufferAttribute(colors, 3));
        keep(new T.Mesh(sleeve, material));
        if (!f.tonsils) continue;
        // Tonsilas palatinas: amêndoas de superfície irregular, dos dois lados da passagem.
        for (const w of [0, 0.5]) {
          const tonsil = new T.SphereGeometry(1, 40, 30);
          const at = tonsil.attributes.position as T.BufferAttribute;
          for (let k = 0; k < at.count; k++) {
            const [x, y, z] = [at.getX(k), at.getY(k), at.getZ(k)];
            const lump = 1 + 0.07 * Math.sin(x * 9 + y * 5) * Math.sin(y * 11 + z * 4) + 0.04 * Math.sin(z * 17 + x * 13);
            at.setXYZ(k, x * 0.3 * lump, y * 0.52 * lump, z * 0.36 * lump);
          }
          tonsil.computeVertexNormals();
          const spot = new T.Vector3();
          passage(0.3, w, spot);
          tonsil.translate(spot.x, spot.y, spot.z);
          keep(new T.Mesh(painted(tonsil, "#cf7a70"), material));
        }
      }
  }
  for (const annex of route.annexes ?? []) neighbour(annex);

  // Papila renal: domo de tecido que entra no cálice, com a ponta voltada para quem chega pelo cálice.
  route.regions.forEach((region) =>
    (region.features ?? []).forEach((f) => {
      if (f.kind !== "papilla") return;
      const ring = P.rings[Math.round(P.sAt(region.id, f.at) / P.step)];
      const profile: T.Vector2[] = [];
      for (let k = 0; k <= 16; k++) {
        const x = 1 - k / 16;
        // Cone de ponta arredondada, como a ponta de uma pirâmide renal.
        profile.push(new T.Vector2(f.radius * x, f.height * (1 - x ** 1.5) ** 0.85));
      }
      const dome = new T.LatheGeometry(profile, 48);
      dome.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), ring.t.clone().negate()));
      dome.translate(ring.c.x, ring.c.y, ring.c.z);
      // Mesma mucosa das paredes (textura e capilares), num tom um pouco mais claro.
      const tint = new T.Color("#e7ab98");
      const colors = new Float32Array(dome.attributes.position.count * 3);
      for (let k = 0; k < dome.attributes.position.count; k++) colors.set([tint.r, tint.g, tint.b], k * 3);
      dome.setAttribute("color", new T.BufferAttribute(colors, 3));
      keep(new T.Mesh(dome, material));
    }),
  );

  // Vilosidades: dedos instanciados só perto da câmera; a janela é refeita quando a câmera anda.
  type Villi = Extract<Feature, { kind: "villi" }>;
  const villusOf = route.regions.map((r) => r.features?.find((f): f is Villi => f.kind === "villi"));
  const villusCap = villusOf.some(Boolean) ? 16000 : 0;
  const finger: T.Vector2[] = [];
  for (let k = 0; k <= 8; k++) {
    const t = k / 8;
    finger.push(new T.Vector2(0.5 * (1 - t ** 5) ** 0.5 + 0.001, t));
  }
  const villusGeo = new T.LatheGeometry(finger, 7);
  const tone = new Float32Array(villusGeo.attributes.position.count * 3);
  const baseTone = new T.Color("#cf8069"),
    tipTone = new T.Color("#f7cbb6");
  for (let k = 0; k < villusGeo.attributes.position.count; k++) {
    const c = baseTone.clone().lerp(tipTone, villusGeo.attributes.position.getY(k));
    tone.set([c.r, c.g, c.b], k * 3);
  }
  villusGeo.setAttribute("color", new T.BufferAttribute(tone, 3));
  const villi = villusCap
    ? keep(new T.InstancedMesh(villusGeo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.48 }), villusCap))
    : undefined;
  let villiAt = -99;
  const hashOf = (a: number, b: number) => {
    const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  function placeVilli(at: number) {
    if (!villi) return;
    villiAt = at;
    const m = new T.Matrix4(),
      q = new T.Quaternion(),
      y = new T.Vector3(0, 1, 0),
      root = new T.Vector3(),
      size = new T.Vector3();
    let n = 0;
    const from = Math.max(0, Math.floor((at - (reverse ? 5.5 : 0.8)) / P.step)),
      to = Math.min(P.rings.length - 1, Math.ceil((at + (reverse ? 0.8 : 5.5)) / P.step));
    for (let i = from; i <= to && n < villusCap; i++) {
      const ring = P.rings[i];
      const f = villusOf[ring.region];
      if (!f) continue;
      const around = Math.round((2 * Math.PI * ring.r) / f.spacing);
      for (let k = 0; k < around && n < villusCap; k++) {
        const h = hashOf(i, k);
        if (h > (f.density ?? 1)) continue;
        const theta = ((k + hashOf(k, i) * 0.8) / around) * Math.PI * 2;
        const rho = wallRadius(P, i, theta, state);
        pointOn(ring, theta, rho * 0.996, root).addScaledVector(ring.t, (h - 0.5) * P.step);
        const inward = ring.c.clone().sub(root).normalize().addScaledVector(ring.t, (hashOf(i + 7, k) - 0.5) * 0.5).normalize();
        q.setFromUnitVectors(y, inward);
        const length = f.length[0] + (f.length[1] - f.length[0]) * hashOf(k + 3, i);
        m.compose(root, q, size.set(0.042, length, 0.042));
        villi.setMatrixAt(n++, m);
      }
    }
    villi.count = n;
    villi.instanceMatrix.needsUpdate = true;
  }

  // Partículas que mostram a função: ar indo e voltando, urina, bile, líquor ou hemácias.
  const style = flowLook[route.mode];
  const flowCount = style.count;
  const droplet = new T.SphereGeometry(style.radius, 8, 6);
  // Hemácia: disco bicôncavo, mais fino no centro. Fora de escala, para ser vista dentro do coração.
  const outline: T.Vector2[] = [];
  for (let k = 0; k <= 12; k++) {
    const x = k / 12;
    outline.push(new T.Vector2(style.radius * x, style.radius * 0.3 * (0.35 + 1.4 * x * x) * Math.sqrt(1 - x * x) + 0.001));
  }
  for (let k = 12; k >= 0; k--) outline.push(new T.Vector2(outline[k].x, -outline[k].y));
  const cell = new T.LatheGeometry(outline, 18);
  const flow = keep(
    new T.InstancedMesh(
      route.mode === "blood" ? cell : droplet,
      new T.MeshStandardMaterial({
        color: style.color,
        emissive: style.emissive,
        transparent: style.opacity < 1,
        opacity: style.opacity,
        roughness: route.mode === "blood" ? 0.45 : 0.2,
        side: T.DoubleSide,
      }),
      flowCount,
    ),
  );
  let seed = 3;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const motes = Array.from({ length: flowCount }, () => ({
    s: rand() * P.length,
    theta: rand() * Math.PI * 2,
    f: rand() * 0.7,
    speed: 0.7 + rand() * 0.6,
    spin: new T.Quaternion().setFromEuler(new T.Euler(rand() * 6.3, rand() * 6.3, 0)),
    bolus: 0.3 + rand() * 0.4,
  }));
  // Onde o fluxo pode ser barrado: valvas cardíacas e o esfíncter da ampola.
  const gates = route.regions.flatMap((region) =>
    (region.features ?? []).flatMap((f) =>
      f.kind === "valve"
        ? [{ s: P.sAt(region.id, f.at), open: () => valveOpen(state.beat ?? 0, f.type) }]
        : f.kind === "sphincter" && (pump === "meal" || pump === "swallow")
          ? [{ s: P.sAt(region.id, f.at), open: () => state.voiding }]
          : [],
    ),
  );
  type Wave = Extract<Feature, { kind: "peristalsis" }>;
  const wave = route.regions.flatMap((r) => r.features ?? []).find((f): f is Wave => f.kind === "peristalsis");
  // No tubo digestivo cada trecho tem o próprio ritmo: a onda do esôfago não vale para o estômago.
  const local = route.mode === "chyme" || route.mode === "feces";
  const contentEnd = route.contentUntil ? P.sAt(...route.contentUntil) : Infinity;
  const waveOf = route.regions.map((r) => r.features?.find((f): f is Wave => f.kind === "peristalsis"));
  const waveAt = (at: number) =>
    local ? waveOf[P.rings[Math.min(P.rings.length - 1, Math.max(0, Math.round(at / P.step)))].region] : wave;
  // O bolo vai logo à frente da onda (esôfago) ou entre duas ondas (ureter).
  const bolusAt = (w: Wave, mote: { bolus: number }) => (w.lead ? w.lead * (mote.bolus + 0.3) : mote.bolus * w.spacing);

  // Cordas tendíneas: fios dos folhetos das valvas atrioventriculares até a ponta dos músculos papilares.
  type Chord = { valveRing: number; tipRing: number; theta: number; tipTheta: number };
  const chords: Chord[] = [];
  route.regions.forEach((region, index) =>
    (region.features ?? []).forEach((f) => {
      if (f.kind !== "valve" || !f.papillary) return;
      const valveRing = Math.round(P.sAt(region.id, f.at) / P.step);
      const next = route.regions[index + 1];
      for (const combo of f.papillary) {
        const mound = next?.features?.find((m) => m.kind === "mound" && m.height > 0 && JSON.stringify(m.toward) === JSON.stringify(combo));
        if (!next || !mound || mound.kind !== "mound") continue;
        const tipRing = Math.round(P.sAt(next.id, mound.at) / P.step);
        const tipTheta = angleOf(P.rings[tipRing], vectorOf(combo));
        const theta0 = angleOf(P.rings[valveRing], vectorOf(combo));
        for (const d of [-0.42, -0.2, 0, 0.2, 0.42]) chords.push({ valveRing, tipRing, theta: theta0 + d, tipTheta: tipTheta + d * 0.15 });
      }
    }),
  );
  const strand = new T.CylinderGeometry(0.014, 0.014, 1, 5, 1).translate(0, 0.5, 0);
  const tendons = chords.length
    ? keep(new T.InstancedMesh(strand, new T.MeshStandardMaterial({ color: "#f0dfd2", roughness: 0.35 }), chords.length))
    : undefined;

  // Troca de gases no saco alveolar: oxigênio do ar para a parede, gás carbônico da parede para o ar.
  const sac = route.regions.find((r) => r.features?.some((f) => f.kind === "alveoli") && r.features.some((f) => f.kind === "sphere"));
  const gasCount = sac ? 90 : 0;
  const gas = sac
    ? keep(new T.InstancedMesh(new T.SphereGeometry(0.018, 8, 6), new T.MeshBasicMaterial({ transparent: true, opacity: 0.9 }), gasCount))
    : undefined;
  const gasSeeds = Array.from({ length: gasCount }, (_, n) => ({
    oxygen: n % 2 === 0,
    s: sac ? P.spans[sac.id][0] + rand() * (P.spans[sac.id][1] - P.spans[sac.id][0]) : 0,
    theta: rand() * Math.PI * 2,
    phase: rand(),
  }));
  if (gas)
    gasSeeds.forEach((g, n) => gas.setColorAt(n, new T.Color(g.oxygen ? "#59b8ff" : "#c08cff")));
  const jets = keep(
    new T.InstancedMesh(
      droplet,
      new T.MeshStandardMaterial({ color: "#f5d877", emissive: "#7a5c12", transparent: true, opacity: 0.85 }),
      60,
    ),
  );
  const orifices = route.landmarks.filter((m) => m.name.startsWith("Óstio ureteral"));
  const jetSeeds = Array.from({ length: 60 }, () => [rand() - 0.5, rand() - 0.5, rand()]);

  let s = start,
    target = start,
    yaw = 0,
    pitch = 0,
    playing = false,
    // A velocidade sobe e desce aos poucos: sem arranque nem freada.
    drive = 0,
    pace = 1,
    breathing = pump === "breath",
    voidingOn = false,
    working = pump === "beat" || pump === "steady",
    swallowClock = 0,
    slow = true,
    beatTime = 0.48,
    flowTime = 0,
    names = true,
    time = 0,
    last = performance.now(),
    frame = 0,
    disposed = false,
    reported = 0;
  const camUp = new T.Vector3(0, 1, 0);
  const lastLook = new T.Vector3();
  let fresh = true;
  // Alcance da parede em cada anel: a luz e a névoa acompanham, como num endoscópio que se ajusta à cavidade.
  const reach = P.rings.map((_, i) => {
    let most = 0;
    for (let k = 0; k < 12; k++) most = Math.max(most, wallRadius(P, i, (k / 12) * Math.PI * 2, state));
    return most;
  });
  // A luz responde ao espaço logo à frente: ao entrar na bexiga ela já abre.
  const span = Math.round(4 / P.step);
  const ahead = reach.map((_, i) => Math.max(...(reverse ? reach.slice(Math.max(0, i - span), i + 1) : reach.slice(i, i + span))));
  let glow = 0;
  const marks = route.landmarks.map((m) => ({ ...m, ...landmarkPoint(P, m, state) }));
  const sight = new T.Raycaster();

  function ringAt(value: number) {
    const x = Math.min(P.rings.length - 1.001, Math.max(0, value / P.step));
    const i = Math.floor(x);
    return { i, k: x - i, a: P.rings[i], b: P.rings[i + 1] ?? P.rings[i] };
  }
  /** Lugar da câmera, entre dois anéis. */
  function eyeAt(value: number) {
    const { a, b, k } = ringAt(value);
    return a.eye.clone().lerp(b.eye, k);
  }
  const glances = (route.glances ?? []).map((g) => ({ ...g, s: P.sAt(g.at[0], (reverse && g.back) || g.at[1]), dir: vectorOf(g.toward) }));
  function resize() {
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const resizer = new ResizeObserver(resize);
  resizer.observe(canvas);
  resize();

  function place() {
    const { a } = ringAt(s);
    const center = eyeAt(s);
    // Mira a média de três pontos à frente: a cabeça gira antes da curva, sem tremer.
    const look = new T.Vector3();
    for (const d of [0.5, 0.95, 1.4]) look.add(eyeAt(Math.max(0, Math.min(P.length, s + d * sense))).sub(center));
    if (look.lengthSq() < 1e-6) look.copy(a.t).multiplyScalar(sense);
    look.normalize();
    const region = route.regions[a.region];
    const wanted = up[region.up].clone();
    wanted.sub(look.clone().multiplyScalar(wanted.dot(look)));
    // Olhando quase na direção do "para cima" do trecho, o alvo fica instável: a câmera só acompanha a curva.
    const steady = wanted.lengthSq() > 0.12;
    if (fresh) {
      if (!steady) wanted.copy(up.superior).sub(look.clone().multiplyScalar(look.y));
      camUp.copy(wanted.normalize());
    } else {
      // A orientação acompanha a curva do tubo (sem girar sozinha) e se ajeita devagar para o lado do trecho.
      camUp.applyQuaternion(new T.Quaternion().setFromUnitVectors(lastLook, look));
      camUp.sub(look.clone().multiplyScalar(camUp.dot(look))).normalize();
      if (steady) camUp.lerp(wanted.normalize(), 0.035).normalize();
    }
    lastLook.copy(look);
    fresh = false;
    const right = new T.Vector3().crossVectors(look, camUp).normalize();
    const dir = look
      .clone()
      .applyAxisAngle(camUp, -yaw)
      .applyAxisAngle(right, pitch)
      .normalize();
    for (const g of glances) {
      const weight = Math.exp(-(((s - g.s) / g.width) ** 2));
      if (weight < 0.01) continue;
      const axis = dir.clone().cross(g.dir);
      if (axis.lengthSq() > 1e-4) dir.applyAxisAngle(axis.normalize(), Math.min(g.turn, dir.angleTo(g.dir)) * weight);
    }
    camera.position.copy(center);
    camera.up.copy(camUp);
    camera.lookAt(center.clone().add(dir));
  }

  function tick(now: number) {
    if (disposed) return;
    frame = requestAnimationFrame(tick);
    if (document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    drive += ((playing ? 0.9 * pace : 0) - drive) * Math.min(1, dt * 3);
    if (drive > 0.01) target = reverse ? Math.max(floor, target - dt * drive) : Math.min(P.stop, target + dt * drive);
    s += (target - s) * Math.min(1, dt * 4.5);
    if (Math.abs(target - s) > 0.02) {
      yaw *= 1 - Math.min(1, dt * 1.6);
      pitch *= 1 - Math.min(1, dt * 1.6);
    }
    state.breath = breathing ? breathAt(time) : 0.55;
    if (pump === "swallow") {
      if (working) swallowClock += dt;
      state.voiding = working ? swallowAt(swallowClock) : 0;
      for (const leaf of leaves)
        if (Math.abs(leaf.built - state.voiding) > 0.01) {
          leaf.shape(state.voiding);
          leaf.built = state.voiding;
        }
    } else state.voiding += ((voidingOn ? 1 : 0) - state.voiding) * Math.min(1, dt * 2.2);
    if (pump === "beat" && working) beatTime += dt * (slow ? 0.3 : 1);
    state.beat = (beatTime / 0.8) % 1;
    if (pump === "steady" && working) flowTime += dt;
    state.time = flowTime;
    for (const c of chunks) {
      if (!c.dynamic) continue;
      const k =
        c.dynamic === "breath"
          ? state.breath.toFixed(3)
          : c.dynamic === "beat"
            ? (state.beat ?? 0).toFixed(3)
            : c.dynamic === "wave"
              ? String(Math.round(flowTime * 30))
              : state.voiding.toFixed(2);
      if (c.built === k) continue;
      const near = s > P.rings[c.from].s - (reverse ? 3 : 6) && s < P.rings[c.to].s + (reverse ? 6 : 3);
      if (!near && c.built) continue;
      buildChunk(P, c.from, c.to, c.mesh.geometry);
      c.built = k;
    }

    if (villi && Math.abs(s - villiAt) > 0.5) placeVilli(s);

    // Fluxo ao longo do trajeto.
    const m = new T.Matrix4(),
      scale = new T.Vector3(1, 1, 1),
      q = new T.Quaternion();
    const airflow = breathing ? airflowAt(time) : 0;
    const urine = state.voiding;
    // Velocidade do fluxo em cm/s (o sinal diz o sentido) e se as partículas aparecem.
    const speed =
      pump === "breath"
        ? airflow * 5
        : pump === "voiding"
          ? -urine * 6.5
          : pump === "beat"
            ? working
              ? bloodPush(state.beat ?? 0) * (slow ? 1.2 : 4)
              : 0
            : pump === "meal"
              ? 0.5 + 1.6 * urine
              : pump === "swallow"
                ? working
                  ? 0.15 + 7 * urine
                  : 0
              : !working
                ? 0
                : wave && !local
                  ? wave.speed
                  : route.drift !== undefined
                    ? route.drift
                    : route.mode === "chyme"
                    ? // Segmentação: vai e volta; peristaltismo: avança devagar.
                      0.3 + 1.1 * Math.sin(flowTime * 1.4)
                    : (route.upstream ? -1 : 1) * 0.6;
    const showFlow = pump === "breath" ? breathing : pump === "voiding" ? urine > 0.15 : true;
    const lo = Math.max(0, s - (reverse ? 7 : 1.5)),
      hi = Math.min(P.length, s + (reverse ? 1.5 : 7));
    let shown = 0;
    for (const mote of motes) {
      const w = waveAt(mote.s);
      const pace = local && working && pump === "steady" && w ? w.speed : speed;
      let next = mote.s + pace * (w ? 1 : mote.speed) * dt;
      // Uma valva fechada ou o esfíncter em jejum seguram o que chega até eles.
      for (const gate of gates)
        if (mote.s < gate.s && next >= gate.s - 0.12 && gate.open() < 0.35) next = Math.min(next, Math.max(mote.s, gate.s - 0.12 - mote.f * 0.4));
      mote.s = next;
      if (mote.s < lo) mote.s = hi - rand() * 0.5;
      if (mote.s > hi) {
        mote.s = lo + rand() * 0.5;
        // No ureter, a urina viaja em bolos entre duas ondas de contração.
        const ww = waveAt(mote.s);
        if (ww) {
          const phase = (((mote.s - flowTime * ww.speed) % ww.spacing) + ww.spacing) % ww.spacing;
          mote.s += bolusAt(ww, mote) - phase;
          if (mote.s < lo) mote.s += ww.spacing;
        }
      }
      const visible = showFlow && Math.abs(mote.s - s) > 0.7 && mote.s <= hi && mote.s <= contentEnd;
      const { i, a } = ringAt(mote.s);
      const rho = wallRadius(P, i, mote.theta, state);
      pointOn(a, mote.theta, rho * mote.f, point);
      scale.setScalar(visible ? 1 : 0);
      m.compose(point, route.mode === "blood" ? mote.spin : q, scale);
      flow.setMatrixAt(shown++, m);
    }
    flow.instanceMatrix.needsUpdate = true;

    if (tendons) {
      const from = new T.Vector3(),
        to = new T.Vector3(),
        y = new T.Vector3(0, 1, 0);
      chords.forEach((c, n) => {
        const vr = P.rings[c.valveRing],
          tr = P.rings[c.tipRing];
        pointOn(vr, c.theta, wallRadius(P, c.valveRing, c.theta, state) * 0.96, from);
        pointOn(tr, c.tipTheta, wallRadius(P, c.tipRing, c.tipTheta, state) * 0.97, to);
        const d = to.sub(from);
        q.setFromUnitVectors(y, d.clone().normalize());
        m.compose(from, q, scale.set(1, d.length(), 1));
        tendons.setMatrixAt(n, m);
      });
      tendons.instanceMatrix.needsUpdate = true;
      scale.set(1, 1, 1);
    }

    if (gas && sac) {
      gasSeeds.forEach((g, n) => {
        const life = (time * 0.35 + g.phase) % 1;
        const near = Math.abs(g.s - s) < 4;
        const i = Math.round(g.s / P.step);
        const rho = wallRadius(P, i, g.theta, state);
        const f = g.oxygen ? 0.25 + 0.75 * life : 1 - 0.75 * life;
        pointOn(P.rings[i], g.theta, rho * f, point);
        m.compose(point, q, scale.setScalar(near ? Math.sin(Math.PI * life) : 0));
        gas.setMatrixAt(n, m);
      });
      gas.instanceMatrix.needsUpdate = true;
      scale.setScalar(1);
    }

    // Jatos de urina pelos óstios ureterais, alternando os lados.
    const inBladder = route.mode === "urine" && !!P.spans.bexiga && s > P.sAt("bexiga", 0.02);
    jetSeeds.forEach(([dx, dy, delay], n) => {
      const side = orifices[n % 2];
      const cycle = ((time + (n % 2) * 3.2) / 6.4) % 1;
      const life = (cycle * 6.4 - delay * 0.6) / 1.6;
      if (!side || !inBladder || life < 0 || life > 1) {
        m.compose(point.set(0, 0, 0), q, scale.setScalar(0));
      } else {
        const mark = marks.find((x) => x.name === side.name)!;
        const ring = P.rings[Math.round(mark.s / P.step)];
        const inward = ring.c.clone().sub(mark.point).normalize();
        point
          .copy(mark.point)
          .addScaledVector(inward, life * 1.6)
          .addScaledVector(ring.t, life * 0.5 + dy * life * 0.4)
          .addScaledVector(new T.Vector3().crossVectors(inward, ring.t), dx * life * 0.5);
        m.compose(point, q, scale.setScalar(1 - life * 0.6));
      }
      jets.setMatrixAt(n, m);
    });
    jets.instanceMatrix.needsUpdate = true;

    const { i: ringIndex, k: fraction, a, b } = ringAt(s);
    const room = ahead[ringIndex];
    const radius = T.MathUtils.lerp(a.r, b.r, fraction);
    const response = 1 - Math.exp(-dt * 5);
    glow += (T.MathUtils.smoothstep(room, .65, 3.1) - glow) * response;
    (scene.fog as T.FogExp2).density = .058 * (1 - .72 * glow);
    place();
    const closest = nearby.reduce((d, p) => Math.min(d, p.distanceTo(camera.position)), 1);
    // Limita a luz direta perto de valvas e nas passagens estreitas.
    const clearance = T.MathUtils.clamp(Math.min(radius, closest * 1.6), .16, 1.1);
    const power = .93 * Math.pow(clearance, 1.55);
    lamp.intensity += (power - lamp.intensity) * response;
    fill.intensity = .56 + (vascular ? .93 : 1.48) * glow;
    beam.intensity = (vascular ? 2.04 : 1.65) + .72 * glow;
    beam.distance = 9 + 10 * glow;
    renderer.render(scene, camera);

    if (now - reported > 90) {
      reported = now;
      const labels: LumenLabel[] = [];
      if (names) {
        const w = canvas.clientWidth,
          h = canvas.clientHeight;
        for (const [n, mark] of marks.entries()) {
          // Só o que está à frente, no sentido em que a câmera anda. As placas aparecem de mais longe.
          const front = (mark.s - s) * sense;
          if (front < -0.4 || front > (mark.sign ? 7 : 4)) continue;
          // Paredes que se movem (esfíncteres, glote) levam o ponto junto.
          Object.assign(mark, landmarkPoint(P, route.landmarks[n], state));
          const p = mark.point.clone().project(camera);
          if (p.z > 1 || Math.abs(p.x) > 0.95 || Math.abs(p.y) > 0.92) continue;
          // Só nomeia o que a câmera enxerga: um esfíncter fechado ou uma curva escondem o que vem depois.
          const toward = mark.point.clone().sub(camera.position);
          const far = toward.length();
          sight.set(camera.position, toward.normalize());
          sight.near = 0.02;
          sight.far = far * 0.95;
          const lo = Math.min(s, mark.s) - 0.5,
            hi = Math.max(s, mark.s) + 0.5;
          const walls = chunks.filter((c) => P.rings[c.to].s >= lo && P.rings[c.from].s <= hi).map((c) => c.mesh);
          if (sight.intersectObjects(walls, false).length) continue;
          labels.push({ name: mark.name, x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h, sign: reverse ? undefined : mark.sign });
        }
      }
      report({ s, length: P.length, stop: P.stop, breath: state.breath, beat: state.beat ?? 0, swallow: pump === "swallow" ? state.voiding : 0, reverse, floor, labels });
    }
  }
  frame = requestAnimationFrame(tick);

  // Arrastar olha em volta; rolar ou setas avançam.
  let drag: { x: number; y: number; id: number } | undefined;
  const events = new AbortController();
  const on = { signal: events.signal };
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
      canvas.setPointerCapture(e.pointerId);
    },
    on,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      yaw = Math.max(-1.1, Math.min(1.1, yaw + (e.clientX - drag.x) * 0.005));
      pitch = Math.max(-0.85, Math.min(0.85, pitch - (e.clientY - drag.y) * 0.005));
      drag = { ...drag, x: e.clientX, y: e.clientY };
    },
    on,
  );
  const release = () => (drag = undefined);
  canvas.addEventListener("pointerup", release, on);
  canvas.addEventListener("pointercancel", release, on);
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      playing = false;
      drive = 0;
      target = Math.max(low, Math.min(P.stop, target - e.deltaY * 0.004 * sense));
    },
    { ...on, passive: false },
  );

  return {
    prepared: P,
    seek(value: number) {
      target = Math.max(low, Math.min(P.stop, value));
    },
    step(delta: number) {
      playing = false;
      drive = 0;
      target = Math.max(low, Math.min(P.stop, target + delta * sense));
    },
    play(on: boolean) {
      playing = on;
      if (on && !reverse && target >= P.stop - 0.05) target = s = 0.05;
      if (on && reverse && target <= floor + 0.05) target = s = P.stop;
    },
    /** Liga ou desliga a função do trajeto: respiração, micção, batimento, refeição ou fluxo. */
    work(on: boolean) {
      if (pump === "breath") breathing = on;
      else if (pump === "voiding" || pump === "meal") voidingOn = on;
      else if (pump === "swallow") {
        working = on;
        swallowClock = 0;
      }
      else working = on;
    },
    /** Câmera lenta do batimento. */
    slow(on: boolean) {
      slow = on;
    },
    /** Velocidade da viagem: 1 é a normal. */
    pace(value: number) {
      pace = value;
    },
    names(on: boolean) {
      names = on;
    },
    center() {
      yaw = pitch = 0;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      events.abort();
      resizer.disconnect();
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          for (const mat of [o.material].flat()) if (mat !== material) mat.dispose();
        }
      });
      material.dispose();
      map.dispose();
      renderer.dispose();
      // Cada etapa tem a sua tela; devolver o contexto evita esgotar os que o navegador permite.
      if (!canvas.isConnected) renderer.forceContextLoss();
    },
  };
}
