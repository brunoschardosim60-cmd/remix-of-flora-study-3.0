import { fitPlacenta, navel, umbilicalPaths } from "./gestationFit";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { fetalModel, oval, material, tube } from "./fetalModel";
import { stage } from "./gestation";
import { drawToNeck, hornShift, neckTop, placeCervix, uterusSeat } from "./gestationSeat";

export const views = ["Corpo", "Útero", "Bebê", "Cordão"] as const;
export type GState = {
  week: number;
  view: (typeof views)[number];
  body: boolean;
  wall: boolean;
  baby: boolean;
  placenta: boolean;
  cord: boolean;
  flow: boolean;
  motion: boolean;
  speed: number;
  side: boolean;
};
const V = T.Vector3;
function clear(group: T.Object3D) {
  group.traverse((m) => {
    if (m instanceof T.Mesh) {
      m.geometry.dispose();
      for (const mat of [m.material].flat()) mat.dispose();
    }
  });
  group.clear();
}
export function pregnancyScene(canvas: HTMLCanvasElement, report: (message: string) => void) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(34, 1, 0.0001, 15);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  const orbit = new OrbitControls(camera, canvas);
  orbit.minDistance = 0.006;
  orbit.maxDistance = 5;
  orbit.enablePan = true;
  const light = new T.DirectionalLight("#ffeadc", 2.2);
  light.position.set(2, 3, 4);
  const rim = new T.DirectionalLight("#ffd7ad", 2);
  rim.position.set(-3, 2, -2);
  const fill = new T.DirectionalLight("#afdfff", 1.25);
  fill.position.set(-2, -1, 3);
  const mom = new T.Group(),
    unit = new T.Group(),
    placenta = new T.Group(),
    baby = new T.Group(),
    cord = new T.Group(),
    wall = new T.Group();
  scene.add(light, rim, fill, new T.HemisphereLight("#fff1e2", "#603342", 1.38), mom, unit);
  unit.add(placenta, baby, cord, wall);
  const skin = material("#7fb7b8", 0.14),
    bone = material("#ffe3c0", 0.095);
  const uterine = material("#d67066", 0.14);
  // As duas camadas da parede descem até o colo do útero, em forma de pera.
  const layers = [oval(wall, uterine, [0, 0, 0], [0.95, 1.11, 0.91]), oval(wall, material("#f7b097", 0.13), [0, 0, 0], [0.903, 1.05, 0.87])].map((mesh, i) => {
    mesh.geometry.dispose();
    mesh.geometry = new T.SphereGeometry(1, 72, 60).scale(mesh.scale.x, mesh.scale.y, mesh.scale.z);
    mesh.scale.setScalar(1);
    return { geo: mesh.geometry, rest: new Float32Array(mesh.geometry.attributes.position.array), reach: i ? 0.94 : 1 };
  });
  function fitWall() {
    const neck = neckTop.clone().sub(unit.position).divideScalar(unit.scale.x), v = new V();
    for (const { geo, rest, reach } of layers) {
      const at = geo.attributes.position;
      for (let i = 0; i < at.count; i++) {
        drawToNeck(v.fromArray(rest, i * 3), neck, reach);
        at.setXYZ(i, v.x, v.y, v.z);
      }
      at.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
    }
  }
  // A view-dependent edge follows the actual wall in lateral and oblique views.
  uterine.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      float edge=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
      diffuseColor.a=.042+.55*pow(edge,2.6);
      #include <opaque_fragment>`,
    );
  };
  let state: GState,
    disposed = false,
    raf = 0,
    time = 0,
    last = 0;
  const movers: { path: T.CatmullRomCurve3; dot: T.Mesh; shift: number; sign: number }[] = [];
  const references = new Map<T.BufferGeometry, Float32Array>();
  function fitDisc(week: number) {
    if (week < 11) return;
    const v = new V();
    for (const [geo, points] of references) {
      const attr = geo.attributes.position;
      for (let i = 0; i < attr.count; i++) {
        fitPlacenta(v.fromArray(points, i * 3), week);
        attr.setXYZ(i, v.x, v.y, v.z);
      }
      attr.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
    }
  }
  const loader = new GLTFLoader();
  let surface: T.BufferAttribute, original: Float32Array;
  function draw() {
    if (!disposed) renderer.render(scene, camera);
  }
  function placeMother() {
    if (!state) return;
    const w = state.week;
    mom.traverse((m) => {
      if (m instanceof T.Mesh) {
        const raw = m.name;
        m.visible =
          /skin|compact_bone|_sacrum|_coccyx|mammary_lobes|lactiferous|cervix|Flora_/.test(raw) ||
          (w < 13 && /ovary|fibria|uterine_tube|fallopian/.test(raw)) ||
          (w <= 4 && /uterus/.test(raw));
        if (/_cervix$/.test(raw)) placeCervix(m, w);
        // Tubas e ovários sobem com o útero; o ponto de entrada do útero não grávido some.
        if (/ovary|fibria|uterine_tube|fallopian/.test(raw)) {
          if (w < 5) m.position.set(0, 0, 0);
          else if (/abdominal_ostium/.test(raw)) m.visible = false;
          else hornShift(/left|_L$/.test(raw) ? "L" : "R", w, m.position);
        }
      }
    });
    if (!surface) return;
    const grow = Math.max(0, (w - 11) / 29);
    for (let i = 0; i < surface.count; i++) {
      const x = original[3 * i],
        y = original[3 * i + 1],
        z = original[3 * i + 2];
      const bulge =
        Math.exp(-((x / 0.156) ** 2 + ((y - 0.15) / 0.192) ** 2) * 1.42) * T.MathUtils.smoothstep(z, -0.045, 0.04);
      surface.setZ(i, z + 0.162 * grow * bulge);
    }
    surface.needsUpdate = true;

    mom.traverse((m) => {
      if (m instanceof T.Mesh && m.name === "VH_F_skin") m.geometry.computeVertexNormals();
    });
  }
  async function load(which: string) {
    const { scene: model } = await loader.loadAsync("/medicine/models/flora-hra-" + which + ".glb");
    if (disposed) {
      clear(model);
      return;
    }
    model.traverse((m) => {
      if (!(m instanceof T.Mesh)) return;
      m.material.dispose();
      if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals();
      const n = m.name;
      if (which === "placenta") {
        m.visible = /basal_plate|chorionic_plate|placenta_vessels/.test(n);
        if (m.visible) references.set(m.geometry, new Float32Array(m.geometry.attributes.position.array));
        m.material = /vessels/.test(n)
          ? material("#ae3641")
          : /chorionic/.test(n)
            ? material("#c87571", 0.4)
            : material("#a64b51");
      } else {
        if (n === "VH_F_skin") {
          surface = m.geometry.attributes.position;
          original = new Float32Array(surface.array);
        }
        m.material =
          n === "VH_F_skin" ? skin : /compact_bone|sacrum|coccyx/.test(n) ? bone : material("#dc9586", 0.38);
      }
    });
    if (which === "placenta") {
      if (state) fitDisc(state.week);
      placenta.add(model);
    } else {
      mom.add(model);
      placeMother();
    }
    draw();
  }
  Promise.all(["female", "pelvic", "placenta"].map(load))
    .then(() => {
      if (!disposed) report("");
    })
    .catch(() => {
      if (!disposed) report("Falha ao carregar os modelos anatômicos. Recarregue a página.");
    });
  function rebuild(w: number) {
    clear(baby);
    clear(cord);
    movers.length = 0;
    const progress = Math.max(0, (w - 4) / 36);
    const { radius } = uterusSeat(w, unit.position);
    unit.scale.setScalar(radius);
    fitWall();
    const child = fetalModel(w);
    baby.add(child);
    const inverted = w >= 32;
    baby.rotation.x = inverted ? Math.PI : 0;
    const scale = w <= 4 ? 0.24 : w < 9 ? 0.21 + (w - 5) * 0.062 : 0.48 + 0.62 * progress;
    baby.scale.setScalar(scale);
    baby.position.set(
      w === 2 ? 0.058 / radius : w === 3 ? 0.034 / radius : w === 4 ? -0.25 : -0.04,
      w === 2 ? 0.025 / radius : w === 3 ? 0.006 / radius : w === 4 ? 0.25 : 0,
      w === 2 ? 0.005 / radius : w === 3 ? 0.25 : 0.055,
    );
    if (w >= 5 && w < 11) {
      oval(cord, material("#f8c789", 0.8), [0.27, -0.07, 0.01], [0.14, 0.14, 0.14]);
      oval(cord, material("#cb7165", 0.76), [0.77, 0.16, -0.42], [0.09, 0.23, 0.19]);
      tube(
        cord,
        material("#edaf7b"),
        [
          [0.07, 0, -0.05],
          [0.18, -0.02, -0.02],
          [0.27, -0.07, 0.01],
        ],
        0.025,
      );
      tube(
        cord,
        material("#d36b65"),
        [
          [w < 9 ? -0.04 - 0.34 * scale : -0.04, -0.12 * scale, 0.055],
          [0.19, 0.055, -0.16],
          [0.77, 0.16, -0.42],
        ],
        0.048,
      );
    }
    if (!stage(w).flow) return;
    fitDisc(w);
    const start = navel.clone().applyQuaternion(baby.quaternion).multiplyScalar(scale).add(baby.position);
    const { center, vessels } = umbilicalPaths(w, start);
    const wrap = material("#ffe1c5", 0.31);
    cord.add(new T.Mesh(new T.TubeGeometry(center, 210, 0.046, 20, false), wrap));
    for (let k = 0; k < 3; k++) {
      const vein = k === 2;
      const points = vessels[k].map((v) => v.toArray() as [number, number, number]);
      const path = tube(cord, material(vein ? "#d4444c" : "#346b99"), points, vein ? 0.016 : 0.012);
      const mat = material(vein ? "#ffb487" : "#85f3ff");
      mat.emissive.set(vein ? "#fd6224" : "#15bdff");
      for (let j = 0; j < 7; j++) {
        const dot = oval(cord, mat, [0, 0, 0], [0.0165, 0.0165, 0.0165]);
        movers.push({ path, dot, shift: j / 7, sign: vein ? -1 : 1 });
      }
    }
  }
  function focus() {
    if (!state || !canvas.clientHeight) return;
    const { view, week, side } = state;
    const r = unit.scale.x,
      aspect = camera.aspect;
    const center = unit.position.clone();
    let extent = (r * 2.52) / Math.min(1, aspect);
    if (view === "Corpo") {
      center.set(-0.01, 0.054, 0);
      extent = Math.max(1.84, 1.04 / aspect);
    }
    if (view === "Bebê" && week >= 2) {
      center.addScaledVector(baby.position, r);
      extent = (r * baby.scale.x * 2) / Math.min(1, aspect);
    }
    if (view === "Cordão") {
      center.addScaledVector(new V(0.33, 0, 0.1), r);
      extent = (r * 1.04) / Math.min(1, aspect);
    }
    if (view === "Útero" && week <= 4) extent = 0.125 / Math.min(1, aspect);
    // Sobra um lugar embaixo para o colo aparecer inteiro.
    if (view === "Útero" && week >= 5) {
      center.y -= r * 0.12;
      extent *= 1.07;
    }
    orbit.target.copy(center);
    camera.position
      .copy(center)
      // No útero já crescido a câmera olha um pouco de baixo: assim o colo, que fica no fundo da pelve, aparece embaixo dele.
      .addScaledVector(side ? new V(-1, 0.06, 0.05) : new V(0.035, view === "Útero" && week >= 5 ? -0.05 - 0.13 * Math.min(1, (week - 5) / 20) : 0.05, 1), extent * 1.67);
    orbit.update();
    draw();
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!h || !w) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    focus();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  orbit.addEventListener("change", draw);
  function motion() {
    const beat = 0.5 + 0.5 * Math.sin(time * 7);
    for (const { path, dot, shift, sign } of movers) {
      dot.visible = state.flow;
      dot.position.copy(path.getPointAt((shift + ((sign * (time * 0.16 + 0.004 * beat)) % 1) + 1) % 1));
    }
    if (baby.children[0]?.userData.flex) baby.children[0].userData.flex.value = time;
    const fetus = baby.children[0];
    if (fetus) {
      fetus.rotation.z = state.week >= 7 ? 0.032 * Math.sin(time * 1.45) : 0;
      // Rotate about the umbilical attachment, never about the model origin.
      if (state.week >= 11) fetus.position.copy(navel).applyQuaternion(fetus.quaternion).negate().add(navel);
    }
    draw();
  }
  function tick(now: number) {
    if (disposed) return;
    if (last) time += Math.min(0.08, (now - last) / 1000) * state.speed;
    last = now;
    motion();
    raf = requestAnimationFrame(tick);
  }
  return {
    focus,
    update(next: GState) {
      const changed = state?.week !== next.week;
      const reset = changed || state?.view !== next.view || state?.side !== next.side;
      state = next;
      if (changed) {
        rebuild(next.week);
        placeMother();
      }
      mom.visible = next.body;
      wall.visible = next.week >= 5 && next.wall;
      cord.visible = next.cord && next.week >= 5;
      placenta.visible = next.placenta && next.week >= 11;
      baby.visible = next.baby;
      if (reset) focus();
      cancelAnimationFrame(raf);
      last = 0;
      motion();
      if (next.motion) raf = requestAnimationFrame(tick);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      orbit.dispose();
      clear(scene);
      renderer.dispose();
    },
  };
}
