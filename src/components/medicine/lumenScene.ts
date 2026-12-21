import * as T from "three";
import {
  airflowAt,
  angleOf,
  bloodPush,
  breathAt,
  landmarkPoint,
  pumpOf,
  valveOpen,
  vectorOf,
  pointOn,
  prepareRoute,
  wallColor,
  wallRadius,
  type Feature,
  type FlowState,
  type LumenRoute,
  type PreparedRoute,
} from "./lumenRoutes";

export type LumenLabel = { name: string; x: number; y: number };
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
function mucosaTexture() {
  const size = 512,
    canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, size, size);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2400; i++) {
    g.fillStyle = `rgba(${150 + rand() * 60},${60 + rand() * 40},${60 + rand() * 30},${0.05 + rand() * 0.07})`;
    const r = 1 + rand() * 5;
    g.beginPath();
    g.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
    g.fill();
  }
  const paths: [number, number][][] = [];
  for (let k = 0; k < 70; k++) {
    let x = rand() * size,
      y = rand() * size,
      a = rand() * Math.PI * 2;
    const path: [number, number][] = [[x, y]];
    for (let j = 0; j < 18 + rand() * 30; j++) {
      a += (rand() - 0.5) * 0.9;
      x += Math.cos(a) * 7;
      y += Math.sin(a) * 7;
      path.push([x, y]);
    }
    paths.push(path);
  }
  for (const [ox, oy] of [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => [i * size, j * size]))) {
    paths.forEach((path, k) => {
      g.strokeStyle = `rgba(${120 + (k % 3) * 20},20,${36 + (k % 4) * 8},${0.22 + (k % 5) * 0.06})`;
      g.lineWidth = 0.7 + (k % 4) * 0.45;
      g.beginPath();
      path.forEach(([x, y], j) => (j ? g.lineTo(x + ox, y + oy) : g.moveTo(x + ox, y + oy)));
      g.stroke();
    });
  }
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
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
  startRegion?: string | null,
  options: { reverse?: boolean } = {},
) {
  const P: PreparedRoute = prepareRoute(route);
  const reverse = !!options.reverse;
  const sense = reverse ? -1 : 1;
  const floor = reverse ? Math.min(1.2, P.stop * 0.15) : 0.05;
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
  const lamp = new T.PointLight("#fff1e2", 0.85, 0, 2);
  // A lâmpada cai com a distância (paredes próximas); o preenchimento não cai e só acende em cavidades grandes.
  const fill = new T.PointLight("#ffeadd", 0, 0, 0);
  camera.add(lamp, fill);
  lamp.position.set(0, 0.04, 0.02);
  scene.add(camera, new T.AmbientLight("#ffe9e2", 0.05));

  const map = mucosaTexture();
  const material = new T.MeshPhysicalMaterial({
    vertexColors: true,
    map,
    bumpMap: map,
    bumpScale: 1.4,
    roughness: 0.34,
    clearcoat: 0.85,
    clearcoatRoughness: 0.22,
    side: T.DoubleSide,
  });

  // Projeção triplanar: a textura é lida pela posição no espaço, sem costura e sem estrela no fundo da bexiga.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 vTri;\nvarying vec3 vTriN;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vTri = position;\n  vTriN = objectNormal;");
    const tri = `varying vec3 vTri;
varying vec3 vTriN;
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
      .replace("#include <map_fragment>", "#ifdef USE_MAP\n  diffuseColor *= tri( map );\n#endif");
  };

  const pump = pumpOf(route);
  const state: FlowState = { breath: 0.5, voiding: 0, beat: 0.6, time: 0 };
  const color = new T.Color(),
    point = new T.Vector3();

  // A malha é dividida por região. Só as regiões que mudam com a função são refeitas.
  function buildChunk(from: number, to: number, geo?: T.BufferGeometry) {
    const rows = to - from + 1;
    const positions = new Float32Array(rows * (RADIAL + 1) * 3);
    const colors = new Float32Array(rows * (RADIAL + 1) * 3);
    const uvs = new Float32Array(rows * (RADIAL + 1) * 2);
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
    const index: number[] = [];
    for (let i = 0; i < rows - 1; i++)
      for (let j = 0; j < RADIAL; j++) {
        const a = i * (RADIAL + 1) + j,
          b = a + RADIAL + 1;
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
    const from = Math.max(0, rows[0][1] - 1),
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
    const mesh = new T.Mesh(buildChunk(from, to), material);
    scene.add(mesh);
    chunks.push({ mesh, from, to, dynamic, built: "" });
  });

  const extras: T.Object3D[] = [];
  // Lâminas que se movem na deglutição (epiglote e úvula).
  const leaves: { shape: (fold: number) => void; built: number }[] = [];
  const keep = <O extends T.Object3D>(o: O) => {
    scene.add(o);
    extras.push(o);
    return o;
  };

  // Pelos do vestíbulo: apontam para a narina, como um filtro na entrada.
  for (const region of route.regions)
    for (const f of region.features ?? []) {
      if (f.kind === "hairs") {
        const index = route.regions.indexOf(region);
        const rings = P.rings.map((r, i) => [r, i] as const).filter(([r]) => r.region === index && r.u < 0.85);
        const hair = new T.CylinderGeometry(0.0035, 0.011, 1, 5, 1).translate(0, 0.5, 0);
        const mesh = keep(
          new T.InstancedMesh(hair, new T.MeshStandardMaterial({ color: "#2e211b", roughness: 0.42, metalness: 0.05 }), f.count),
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
          m.compose(root, q, new T.Vector3(1, length, 1));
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
        const lateral = new T.Vector3().crossVectors(ring.t, outward).normalize();
        const main0 = f.hang ? outward.clone().negate() : ring.t.clone().negate();
        const curl0 = f.hang ? ring.t.clone() : outward.clone().negate();
        const bend = f.hang ? 0.12 : 0.5;
        const rows = 18,
          cols = 16;
        const index2: number[] = [];
        for (let a = 0; a < rows; a++)
          for (let b = 0; b < cols; b++) {
            const p = a * (cols + 1) + b;
            index2.push(p, p + cols + 1, p + 1, p + cols + 1, p + cols + 2, p + 1);
          }
        const leaf = new T.BufferGeometry();
        leaf.setAttribute("position", new T.Float32BufferAttribute(new Float32Array((rows + 1) * (cols + 1) * 3), 3));
        leaf.setIndex(index2);
        const shape = (fold: number) => {
          const phi = fold * (f.swallow ?? 0);
          const main = main0.clone().multiplyScalar(Math.cos(phi)).addScaledVector(curl0, Math.sin(phi));
          const curl = curl0.clone().multiplyScalar(Math.cos(phi)).addScaledVector(main0, -Math.sin(phi));
          const pos = leaf.getAttribute("position") as T.BufferAttribute;
          let n = 0;
          for (let a = 0; a <= rows; a++)
            for (let b = 0; b <= cols; b++) {
              const v = a / rows,
                w = (b / cols) * 2 - 1;
              const width = (f.width / 2) * Math.sin(Math.PI * (0.18 + 0.82 * v)) ** 0.7;
              const p = base
                .clone()
                .addScaledVector(main, f.length * v)
                .addScaledVector(curl, bend * rho * v * v + 0.12 * (1 - w * w) * v)
                .addScaledVector(lateral, width * w);
              pos.setXYZ(n++, p.x, p.y, p.z);
            }
          pos.needsUpdate = true;
          leaf.computeVertexNormals();
          leaf.computeBoundingSphere();
        };
        shape(0);
        keep(new T.Mesh(leaf, new T.MeshPhysicalMaterial({ color: f.color ?? "#e7b3a2", roughness: 0.3, clearcoat: 0.8, side: T.DoubleSide })));
        if (f.swallow) leaves.push({ shape, built: 0 });
      }
    }

  // Continuações depois da última divisão: os dois lúmens seguem e somem no escuro.
  const final = P.rings[P.rings.length - 1];
  const split = route.regions.at(-1)?.features?.find((f) => f.kind === "split");
  if (split && split.kind === "split" && route.branches)
    for (const branch of route.branches) {
      const side = pointOn(final, angleOf(final, up[branch.toward]), 1).sub(final.c).normalize();
      const start = final.c.clone().addScaledVector(side, split.child);
      const heading = final.t.clone().applyAxisAngle(new T.Vector3().crossVectors(final.t, side).normalize(), -branch.angle);
      const path = new T.CatmullRomCurve3([
        start,
        start.clone().addScaledVector(final.t, 0.5),
        start.clone().addScaledVector(final.t, 0.5).addScaledVector(heading, branch.length * 0.5),
        start.clone().addScaledVector(final.t, 0.5).addScaledVector(heading, branch.length),
      ]);
      const tube = new T.TubeGeometry(path, 60, split.child, 48, false);
      const colors = new Float32Array(tube.attributes.position.count * 3);
      const base = new T.Color(route.regions.at(-1)!.color);
      for (let k = 0; k < tube.attributes.position.count; k++) colors.set([base.r, base.g, base.b], k * 3);
      tube.setAttribute("color", new T.BufferAttribute(colors, 3));
      keep(new T.Mesh(tube, material));
      const cap = new T.SphereGeometry(split.child, 24, 16).translate(...path.getPoint(1).toArray());
      keep(new T.Mesh(cap, new T.MeshBasicMaterial({ color: "#050304" })));
    }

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
    const from = Math.max(0, Math.floor((at - 0.8) / P.step)),
      to = Math.min(P.rings.length - 1, Math.ceil((at + 5.5) / P.step));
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

  // Trecho inicial: "regiao" (logo depois do começo dela) ou "regiao:0.6" (nessa fração dela).
  const [startId, startFrac] = (startRegion ?? "").split(":");
  const start =
    startId && P.spans[startId]
      ? Math.min(P.stop, startFrac ? P.sAt(startId, Number(startFrac)) : P.spans[startId][0] + 0.15)
      : reverse
        ? P.stop
        : 0.05;
  let s = start,
    target = start,
    yaw = 0,
    pitch = 0,
    playing = false,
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
  const ahead = reach.map((_, i) => Math.max(...reach.slice(i, i + span)));
  let glow = 0;
  const marks = route.landmarks.map((m) => ({ ...m, ...landmarkPoint(P, m, state) }));
  const sight = new T.Raycaster();

  function ringAt(value: number) {
    const x = Math.min(P.rings.length - 1.001, Math.max(0, value / P.step));
    const i = Math.floor(x);
    return { i, k: x - i, a: P.rings[i], b: P.rings[i + 1] ?? P.rings[i] };
  }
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
    const { a, b, k } = ringAt(s);
    const center = a.c.clone().lerp(b.c, k);
    const ahead = ringAt(Math.max(0, Math.min(P.length, s + 0.9 * sense)));
    const look = ahead.a.c.clone().lerp(ahead.b.c, ahead.k).sub(center);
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
    if (playing) target = reverse ? Math.max(floor, target - dt * 0.9) : Math.min(P.stop, target + dt * 0.9);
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
      const near = s > P.rings[c.from].s - 6 && s < P.rings[c.to].s + 3;
      if (!near && c.built) continue;
      buildChunk(c.from, c.to, c.mesh.geometry);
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
    const lo = Math.max(0, s - 1.5),
      hi = Math.min(P.length, s + 7);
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

    const room = ahead[ringAt(s).i];
    glow += (Math.min(1, Math.max(0, (room - 0.7) / 2)) - glow) * Math.min(1, dt * 3);
    // No coração as câmaras são grandes, mas a valva fechada fica perto da lâmpada: luz de apoio mais fraca.
    fill.intensity = (route.mode === "blood" ? 1.8 : 3) * glow;
    (scene.fog as T.FogExp2).density = 0.07 * (1 - 0.8 * glow);
    place();
    renderer.render(scene, camera);

    if (now - reported > 90) {
      reported = now;
      const labels: LumenLabel[] = [];
      if (names) {
        const w = canvas.clientWidth,
          h = canvas.clientHeight;
        for (const [n, mark] of marks.entries()) {
          if (mark.s < s - 0.4 || mark.s > s + 4) continue;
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
          labels.push({ name: mark.name, x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h });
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
    },
  };
}
