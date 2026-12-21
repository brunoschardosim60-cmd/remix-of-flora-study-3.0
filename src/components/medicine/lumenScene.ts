import * as T from "three";
import {
  airflowAt,
  angleOf,
  breathAt,
  landmarkPoint,
  pointOn,
  prepareRoute,
  wallColor,
  wallRadius,
  type FlowState,
  type LumenRoute,
  type PreparedRoute,
} from "./lumenRoutes";

export type LumenLabel = { name: string; x: number; y: number };
export type LumenFrame = { s: number; length: number; stop: number; breath: number; labels: LumenLabel[] };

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

type Chunk = { mesh: T.Mesh; from: number; to: number; dynamic: "breath" | "voiding" | false; built: string };

export function lumenScene(
  canvas: HTMLCanvasElement,
  route: LumenRoute,
  report: (frame: LumenFrame) => void,
  startRegion?: string | null,
) {
  const P: PreparedRoute = prepareRoute(route);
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

  const state: FlowState = { breath: 0.5, voiding: 0 };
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
    const dynamic = kinds.includes("glottis")
      ? "breath"
      : kinds.some((k) => k === "sphincter" || k === "folds" || k === "rugae")
        ? "voiding"
        : false;
    const mesh = new T.Mesh(buildChunk(from, to), material);
    scene.add(mesh);
    chunks.push({ mesh, from, to, dynamic, built: "" });
  });

  const extras: T.Object3D[] = [];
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
        // Epiglote: lâmina presa à parede anterior, com a ponta voltada para cima e para trás.
        const s = P.sAt(region.id, f.at);
        const i = Math.round(s / P.step),
          ring = P.rings[i];
        const ant = angleOf(ring, up.anterior);
        const rho = wallRadius(P, i, ant, state);
        const base = pointOn(ring, ant, rho * 0.97);
        const forward = pointOn(ring, ant, 1).sub(ring.c).normalize();
        const lateral = new T.Vector3().crossVectors(ring.t, forward).normalize();
        const rows = 18,
          cols = 16;
        const positions: number[] = [],
          index2: number[] = [];
        for (let a = 0; a <= rows; a++)
          for (let b = 0; b <= cols; b++) {
            const v = a / rows,
              w = (b / cols) * 2 - 1;
            const width = (f.width / 2) * Math.sin(Math.PI * (0.18 + 0.82 * v)) ** 0.7;
            const p = base
              .clone()
              .addScaledVector(ring.t, -f.length * v)
              .addScaledVector(forward, -(0.5 * rho * v * v + 0.12 * (1 - w * w) * v))
              .addScaledVector(lateral, width * w);
            positions.push(p.x, p.y, p.z);
          }
        for (let a = 0; a < rows; a++)
          for (let b = 0; b < cols; b++) {
            const p = a * (cols + 1) + b;
            index2.push(p, p + cols + 1, p + 1, p + cols + 1, p + cols + 2, p + 1);
          }
        const leaf = new T.BufferGeometry();
        leaf.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
        leaf.setIndex(index2);
        leaf.computeVertexNormals();
        keep(new T.Mesh(leaf, new T.MeshPhysicalMaterial({ color: "#e7b3a2", roughness: 0.3, clearcoat: 0.8, side: T.DoubleSide })));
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

  // Partículas que mostram a função: ar indo e voltando ou urina descendo.
  const flowCount = 110;
  const droplet = new T.SphereGeometry(route.mode === "air" ? 0.006 : 0.02, 8, 6);
  const flow = keep(
    new T.InstancedMesh(
      droplet,
      new T.MeshStandardMaterial({
        color: route.mode === "air" ? "#dff3ff" : "#f2cf5b",
        emissive: route.mode === "air" ? "#6c8fa6" : "#6e5410",
        transparent: true,
        opacity: route.mode === "air" ? 0.42 : 0.85,
        roughness: 0.2,
      }),
      flowCount,
    ),
  );
  let seed = 3;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const motes = Array.from({ length: flowCount }, () => ({ s: rand() * P.length, theta: rand() * Math.PI * 2, f: rand() * 0.7, speed: 0.7 + rand() * 0.6 }));
  const jets = keep(
    new T.InstancedMesh(
      droplet,
      new T.MeshStandardMaterial({ color: "#f5d877", emissive: "#7a5c12", transparent: true, opacity: 0.85 }),
      60,
    ),
  );
  const orifices = route.landmarks.filter((m) => m.name.startsWith("Óstio ureteral"));
  const jetSeeds = Array.from({ length: 60 }, () => [rand() - 0.5, rand() - 0.5, rand()]);

  const start = startRegion && P.spans[startRegion] ? Math.min(P.stop, P.spans[startRegion][0] + 0.15) : 0.05;
  let s = start,
    target = start,
    yaw = 0,
    pitch = 0,
    playing = false,
    breathing = route.mode === "air",
    voidingOn = false,
    names = true,
    time = 0,
    last = performance.now(),
    frame = 0,
    disposed = false,
    reported = 0;
  const camUp = new T.Vector3(0, 1, 0);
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
    const ahead = ringAt(Math.min(P.length, s + 0.9));
    const look = ahead.a.c.clone().lerp(ahead.b.c, ahead.k).sub(center);
    if (look.lengthSq() < 1e-6) look.copy(a.t);
    look.normalize();
    const region = route.regions[a.region];
    const wanted = up[region.up].clone();
    wanted.sub(look.clone().multiplyScalar(wanted.dot(look)));
    if (wanted.lengthSq() < 0.05) wanted.copy(up.superior).sub(look.clone().multiplyScalar(look.y));
    // No primeiro quadro a orientação já começa certa; depois acompanha as curvas aos poucos.
    if (fresh) camUp.copy(wanted.normalize());
    else camUp.lerp(wanted.normalize(), 0.08).normalize();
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
    if (playing) target = Math.min(P.stop, target + dt * 0.9);
    s += (target - s) * Math.min(1, dt * 4.5);
    if (Math.abs(target - s) > 0.02) {
      yaw *= 1 - Math.min(1, dt * 1.6);
      pitch *= 1 - Math.min(1, dt * 1.6);
    }
    state.breath = breathing ? breathAt(time) : 0.55;
    state.voiding += ((voidingOn ? 1 : 0) - state.voiding) * Math.min(1, dt * 2.2);
    for (const c of chunks) {
      if (!c.dynamic) continue;
      const k = c.dynamic === "breath" ? state.breath.toFixed(3) : state.voiding.toFixed(2);
      if (c.built === k) continue;
      const near = s > P.rings[c.from].s - 6 && s < P.rings[c.to].s + 3;
      if (!near && c.built) continue;
      buildChunk(c.from, c.to, c.mesh.geometry);
      c.built = k;
    }

    // Fluxo ao longo do trajeto.
    const m = new T.Matrix4(),
      scale = new T.Vector3(1, 1, 1),
      q = new T.Quaternion();
    const airflow = breathing ? airflowAt(time) : 0;
    const urine = state.voiding;
    let shown = 0;
    for (const mote of motes) {
      const v = route.mode === "air" ? airflow * 5 : -urine * 6.5;
      mote.s += v * mote.speed * dt;
      const lo = Math.max(0, s - 1.5),
        hi = Math.min(P.length, s + 7);
      if (mote.s < lo) mote.s = hi - rand() * 0.5;
      if (mote.s > hi) mote.s = lo + rand() * 0.5;
      const visible = (route.mode === "air" ? breathing : urine > 0.15) && Math.abs(mote.s - s) > 0.7;
      const { i, a } = ringAt(mote.s);
      const rho = wallRadius(P, i, mote.theta, state);
      pointOn(a, mote.theta, rho * mote.f, point);
      scale.setScalar(visible ? 1 : 0);
      m.compose(point, q, scale);
      flow.setMatrixAt(shown++, m);
    }
    flow.instanceMatrix.needsUpdate = true;

    // Jatos de urina pelos óstios ureterais, alternando os lados.
    const inBladder = route.mode === "urine" && s > P.sAt("bexiga", 0.02);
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
    fill.intensity = 3 * glow;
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
      report({ s, length: P.length, stop: P.stop, breath: state.breath, labels });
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
      target = Math.max(0, Math.min(P.stop, target - e.deltaY * 0.004));
    },
    { ...on, passive: false },
  );

  return {
    prepared: P,
    seek(value: number) {
      target = Math.max(0, Math.min(P.stop, value));
    },
    step(delta: number) {
      playing = false;
      target = Math.max(0, Math.min(P.stop, target + delta));
    },
    play(on: boolean) {
      playing = on;
      if (on && target >= P.stop - 0.05) target = s = 0.05;
    },
    breathe(on: boolean) {
      breathing = on;
    },
    void(on: boolean) {
      voidingOn = on;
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
