import { fitProfile } from "./atlasFit";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { makeMicro, smooth } from "./journeyMicro";
import { vesselPath } from "./vascularFlow";
import { biologicalMaterial } from "./labTissue";
import type { Destination, Lesson } from "./journeyData";

const V = T.Vector3;
type State = { dest: Destination; lesson: Lesson; position: number; phase: number; angle: number; tilt: number };
function release(group: T.Object3D) {
  group.traverse((m) => {
    if (m instanceof T.Mesh) {
      m.geometry.dispose();
      for (const mat of [m.material].flat()) mat.dispose();
      if (m instanceof T.InstancedMesh) m.dispose();
    }
  });
}
export function journeyScene(
  canvas: HTMLCanvasElement,
  pin: HTMLSpanElement,
  map: HTMLCanvasElement,
  report: (note: string) => void,
) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.localClippingEnabled = true;
  renderer.setPixelRatio(Math.min(1.45, devicePixelRatio));
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(41, 1, 0.00001, 8);
  const body = new T.Group(),
    trip = new T.Group();
  const key = new T.DirectionalLight("#ffede0", 2.2);
  key.position.set(1, 2, 3);
  const rim = new T.DirectionalLight("#b8defb", 1.5);
  rim.position.set(-1, 1, -2);
  const lamp = new T.PointLight("#ffd6a0", 0.00021, 0.048, 2);
  scene.add(body, trip, lamp, key, rim, new T.HemisphereLight("#f6ffff", "#927477", 1.4));
  const draco = new DRACOLoader().setDecoderPath("/medicine/models/draco/").setWorkerLimit(2);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const pieces = new Map<string, T.Mesh>();
  let disposed = false,
    ready = false,
    state: State,
    micro: Awaited<ReturnType<typeof makeMicro>>;
  const chosen = { left: "kidney.l", right: "kidney.r", liver: "liver", spleen: "spleen" };
  const vessel =
    /vena cava|^aortic arch|aorta$|^pulmonary trunk|pulmonary (artery|vein)$|^(?:left|right) renal artery|^(?:anterior|posterior) branch of renal artery|^splenic artery|hepatic artery|coeliac trunk|femoral (artery|vein)|jugular vein|brachial artery|^axillary artery|^(?:left|right) (?:subclavian (?:artery|vein)|common carotid artery|brachiocephalic vein)|^brachiocephalic trunk|^common iliac|^external iliac|^great saphenous vein/;
  const heart = /^(left|right) (atrium|ventricle)$/;
  async function load(file: string) {
    const { scene: model } = await loader.loadAsync("/medicine/models/" + file + ".glb");
    if (disposed) {
      release(model);
      return;
    }
    if (file === "flora-hra-female") model.position.set(0.009, 0.846, 0.06);
    model.updateMatrixWorld(true);
    model.traverse((m) => {
      if (!(m instanceof T.Mesh)) return;
      const raw = String(m.userData.anatomyName || m.userData.structureId || m.name).toLowerCase();
      const surface = raw === "vh_f_skin";
      const organ = Object.values(chosen).includes(raw) || /lobe of (left|right) lung/.test(raw);
      const include = file.startsWith("vayu")
        ? /^kidney\.|^spleen$/.test(raw)
        : file.startsWith("flora")
          ? surface
          : organ || heart.test(raw) || vessel.test(raw);
      m.material.dispose();
      if (!include) {
        m.geometry.dispose();
        return;
      }
      if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals();
      const color = surface
        ? "#78abbc"
        : organ
          ? /lung/.test(raw)
            ? "#bf898c"
            : "#a44748"
          : heart.test(raw)
            ? "#a83937"
            : /vein|vena cava/.test(raw)
              ? "#4077aa"
              : "#d04440";
      const mat = surface
        ? new T.MeshStandardMaterial({ color })
        : biologicalMaterial(color, organ ? "viscera" : "vessel");
      mat.transparent = true;
      mat.depthWrite = false;
      const part = new T.Mesh(m.geometry, mat);
      part.matrix.copy(m.matrixWorld);
      part.matrixWorld.copy(m.matrixWorld);
      fitProfile(part, raw, true);
      part.matrixAutoUpdate = false;
      part.userData = { raw, organ, surface };
      body.add(part);
      pieces.set(raw, part);
    });
  }
  const dot = new T.Mesh(
    new T.SphereGeometry(0.008, 20, 14),
    new T.MeshBasicMaterial({ color: "#ffea9d", depthTest: false }),
  );
  dot.renderOrder = 10;
  scene.add(dot);
  const wall = new T.Mesh(new T.BufferGeometry(), biologicalMaterial("#9d393c", "vessel", 8));
  wall.material.side = T.BackSide;
  const disc = new T.SphereGeometry(1, 28, 20),
    attr = disc.attributes.position;
  for (let i = 0; i < attr.count; i++)
    attr.setZ(i, attr.getZ(i) * (0.13 + 0.6 * (attr.getX(i) ** 2 + attr.getY(i) ** 2)));
  disc.computeVertexNormals();
  const cells = new T.InstancedMesh(disc, new T.MeshStandardMaterial({ color: "#ea443d", roughness: 0.42 }), 90);
  cells.frustumCulled = false;
  trip.add(wall, cells);
  const dummy = new T.Object3D();
  const trail = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshBasicMaterial({ color: "#fdd286", depthTest: false, transparent: true, opacity: 0.88 }),
  );
  trail.renderOrder = 9;
  scene.add(trail);
  let curve: T.CatmullRomCurve3,
    frames: ReturnType<T.CatmullRomCurve3["computeFrenetFrames"]>,
    target: T.Vector3,
    knots: number[],
    built: Destination;
  // Cache a second projection of this exact route, then only redraw its location marker.
  const mini = new T.OrthographicCamera(-0.32, 0.32, 1.54, 0.72, 0.01, 4);
  mini.position.z = 1;
  const image = document.createElement("canvas");
  image.width = map.width;
  image.height = map.height;
  function overview(dest: Destination) {
    body.visible = true;
    trail.visible = true;
    trip.visible = false;
    dot.visible = false;
    micro.layers.visible = false;
    lamp.visible = false;
    for (const m of pieces.values())
      (m.material as T.MeshStandardMaterial).opacity =
        m === pieces.get(chosen[dest]) ? 0.94 : m.userData.surface ? 0.24 : m.userData.organ ? 0.4 : 0.83;
    renderer.render(scene, mini);
    image.getContext("2d")?.drawImage(canvas, 0, 0, image.width, image.height);
  }
  function mark(point: T.Vector3) {
    const pos = point.clone().project(mini);
    const ctx = map.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, map.width, map.height);
    ctx.drawImage(image, 0, 0);
    ctx.fillStyle = "#fff0ab";
    ctx.strokeStyle = "#ff8158";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(((pos.x + 1) * map.width) / 2, ((1 - pos.y) * map.height) / 2, 8, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
  }
  function createRoute(dest: Destination) {
    body.updateMatrixWorld(true);
    const center = (key: string) => new T.Box3().setFromObject(pieces.get(key)!).getCenter(new V());
    const ends = (key: string) => {
      const p = vesselPath(pieces.get(key)!, key);
      return [p[0], p[p.length - 1]];
    };
    target = center(chosen[dest]);
    const [start] = ends("inferior vena cava (abdominal part)");
    const art =
      dest === "liver" ? "proper hepatic artery" : dest === "spleen" ? "splenic artery" : dest + " renal artery";
    const abdominal = center("abdominal aorta"),
      branch = center(art);
    const renal = dest === "left" || dest === "right";
    const origin = renal ? abdominal.clone().setY(branch.y) : center("coeliac trunk");
    const groups = [
      [start, center("inferior vena cava (abdominal part)"), center("inferior vena cava (thoracic part)")],
      [center("right atrium"), center("right ventricle"), center("pulmonary trunk")],
      [
        center("left pulmonary artery"),
        center("superior lobe of left lung").add(new V(0, -0.012, 0)),
        center("left superior pulmonary vein"),
      ],
      [center("left atrium"), center("left ventricle"), center("ascending aorta")],
      [center("aortic arch"), center("thoracic aorta"), new V(abdominal.x, origin.y + 0.04, abdominal.z)],
      [
        origin,
        ...(dest === "liver" ? [center("common hepatic artery")] : []),
        branch,
        ...(renal ? [center("posterior branch of renal artery." + (dest === "left" ? "l" : "r"))] : []),
      ],
      [target],
    ];
    const points = groups.flat();
    curve = new T.CatmullRomCurve3(points);
    curve.arcLengthDivisions = 1200;
    const lengths = curve.getLengths(1200);
    let index = 0;
    knots = groups.map((g) => {
      const fraction = lengths[Math.round((index * 1200) / (points.length - 1))] / lengths[1200];
      index += g.length;
      return fraction;
    });
    frames = curve.computeFrenetFrames(640, false);
    wall.geometry.dispose();
    trail.geometry.dispose();
    wall.geometry = new T.TubeGeometry(curve, 640, 0.0062, 28, false);
    trail.geometry = new T.TubeGeometry(curve, 400, 0.0018, 8, false);
    // Wider passages mark the two cardiac chambers on each side.
    const pos = wall.geometry.attributes.position,
      verts = new V();
    for (let i = 0; i <= 640; i++) {
      const u = i / 640,
        center = curve.getPointAt(u);
      const room = [1, 3].reduce((v, k) => {
        const f = (u - knots[k]) / (knots[k + 1] - knots[k]);
        return v + Math.exp(-((f / 0.14) ** 2)) + 0.86 * Math.exp(-(((f - 0.38) / 0.17) ** 2));
      }, 0);
      for (let j = 0; j <= 28; j++) {
        const id = i * 29 + j;
        verts
          .fromBufferAttribute(pos, id)
          .sub(center)
          .multiplyScalar(1 + 0.84 * room + 0.028 * Math.sin(110 * u + (j * Math.PI) / 7))
          .add(center);
        pos.setXYZ(id, verts.x, verts.y, verts.z);
      }
    }
    wall.geometry.computeVertexNormals();
    built = dest;
    overview(dest);
    micro.layers.position.copy(target);
    micro.layers.scale.setScalar(0.004);
  }
  function locate(pos: number) {
    const i = T.MathUtils.clamp(Math.floor(pos) - 1, 0, 5);
    return T.MathUtils.lerp(knots[i], knots[i + 1], T.MathUtils.clamp(pos - i - 1, 0, 1));
  }
  const projected = new V(),
    focus = new V();
  function draw() {
    if (!ready || disposed || !state) return;
    const { dest, position: q, phase, angle, tilt, lesson } = state;
    if (built !== dest) createRoute(dest);
    const u = locate(q),
      inside = q >= 0.99 && q < 6.87,
      small = q >= 7.5;
    const base = curve.getPointAt(u);
    const destination = pieces.get(chosen[dest])!;
    if (q >= 0.99) mark(base);
    trip.visible = inside;
    body.visible = !inside && !small;
    trail.visible = q < 0.99 || (q >= 6.87 && q < 7.5);
    dot.visible = trail.visible;
    lamp.visible = inside;
    camera.fov = inside ? 82 : 41;
    camera.updateProjectionMatrix();
    const ratio = Math.min(1, camera.aspect);
    if (inside) {
      const advance = 0.0011 * Math.sin(phase * 4 * Math.PI);
      const here = Math.min(0.987, u + advance + 0.0012);
      const dir = curve.getTangentAt(here);
      camera.position.copy(curve.getPointAt(here));
      camera.up.copy(frames.normals[Math.round(here * 640)]);
      camera.lookAt(camera.position.clone().add(dir));
      camera.rotateY(0.43 * Math.sin(angle));
      camera.rotateX(tilt * 0.48);
      lamp.position.copy(camera.position).addScaledVector(dir, 0.005);
      lamp.intensity = 0.000235 + 0.000055 * Math.sin(phase * 10 * Math.PI);
      cells.material.color.set(q < 3.55 ? "#b52834" : "#ee4837");
      let count = 0;
      for (let i = 0; i < 90; i++) {
        const offset = ((i / 90 + (phase * 5) / 90) % 1) * 0.085;
        const t = here + offset;
        if (t >= 1) continue;
        const k = Math.round(t * 640),
          a = i * 2.399 + phase * Math.PI * 2,
          r = 0.0016 + (0.003 * (i % 9)) / 9;
        dummy.position
          .copy(curve.getPointAt(t))
          .addScaledVector(frames.normals[k], r * Math.sin(a))
          .addScaledVector(frames.binormals[k], r * Math.cos(a));
        dummy.quaternion.setFromUnitVectors(new V(0, 0, 1), dir);
        dummy.rotateX(Math.sin(a * 2) * 1.18);
        dummy.rotateY(i * 0.63);
        dummy.scale.setScalar(0.00079 * Math.min(1, offset * 480));
        dummy.updateMatrix();
        cells.setMatrixAt(count++, dummy.matrix);
        if (i === 9) focus.copy(dummy.position);
      }
      cells.count = count;
      cells.instanceMatrix.needsUpdate = true;
    } else {
      camera.up.set(0, 1, 0);
      const zoom = smooth(q, 0, 1);
      const mid = new V(0, 1.155, 0).lerp(base, zoom);
      const dir = new V(Math.sin(angle) * Math.cos(tilt), Math.sin(tilt), Math.cos(angle) * Math.cos(tilt));
      let distance = 1.15 * Math.pow(0.008, zoom);
      if (q >= 6.87) {
        const span = new T.Box3().setFromObject(destination).getSize(new V()).length();
        const far = span * 1.72;
        distance =
          q < 7 ? T.MathUtils.lerp(0.028, far, smooth(q, 6.87, 7)) : far * Math.pow(0.013 / far, smooth(q, 7, 8));
        if (q > 8) distance = 0.013 * (1 - 0.69 * smooth(q, 8, 8.6) + 0.69 * smooth(q, 8.6, 9));
      }
      dot.position.copy(base);
      focus.copy(base);
      if (small) {
        mid.copy(target);
        if (q < 8.6) mid.addScaledVector(new V(-0.184, 0.527, 0.012), 0.004 * smooth(q, 8, 8.6));
        if (lesson === "translation" && q >= 8.6) mid.y += 0.0007;
      }
      camera.position.copy(mid).addScaledVector(dir, distance / ratio);
      camera.lookAt(mid);
      for (const m of pieces.values()) {
        const mat = m.material as T.MeshStandardMaterial;
        mat.opacity = m === destination ? 0.93 : m.userData.surface ? 0.14 : m.userData.organ ? 0.24 : 0.61;
      }
    }
    micro.update(q, lesson, phase);
    if (small) focus.copy(micro.anchor).multiplyScalar(0.004).add(target);
    renderer.render(scene, camera);
    projected.copy(focus).project(camera);
    pin.style.left = 50 + 50 * projected.x + "%";
    pin.style.top = 50 - 50 * projected.y + "%";
    pin.style.visibility =
      Math.abs(projected.x) < 0.91 && Math.abs(projected.y) < 0.9 && Math.abs(projected.z) <= 1
        ? "visible"
        : "hidden";
  }
  function resize() {
    if (canvas.clientHeight) {
      camera.aspect = canvas.clientWidth / canvas.clientHeight;
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      draw();
    }
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  Promise.all(
    [
      "flora-hra-female",
      "zanatomy-cardiovascular-hd-v2",
      "zanatomy-organs-hd-v2",
      "vayu-human-internal-systems-v1",
    ]
      .map(load)
      .concat([
        makeMicro().then((m) => {
          if (disposed) release(m.layers);
          else {
            micro = m;
            scene.add(m.layers);
          }
        }),
      ]),
  )
    .then(() => {
      if (disposed) return;
      ready = true;
      draw();
      report("");
    })
    .catch((e) => {
      ready = false;
      console.warn(e);
      if (!disposed) report("Não foi possível montar a rota 3D.");
    })
    .finally(() => draco.dispose());
  return {
    update(next: State) {
      state = next;
      draw();
    },
    pick(x: number, y: number) {
      if (!ready || !micro.layers.visible) return;
      const rect = canvas.getBoundingClientRect(),
        ray = new T.Raycaster();
      ray.setFromCamera(
        new T.Vector2(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2),
        camera,
      );
      const objects: T.Object3D[] = [];
      micro.layers.traverseVisible((m) => {
        if (m instanceof T.Mesh) objects.push(m);
      });
      const hit = ray
        .intersectObjects(objects, false)
        .find(
          (h) =>
            !(h.object as T.Mesh<T.BufferGeometry, T.Material>).material.clippingPlanes?.some(
              (p) => p.distanceToPoint(h.point) < 0,
            ),
        );
      return hit?.object.userData as { title?: string; detail?: string } | undefined;
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      release(scene);
      renderer.dispose();
    },
  };
}
