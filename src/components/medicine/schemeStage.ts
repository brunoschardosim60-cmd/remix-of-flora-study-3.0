import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Pin } from "./labLabels";
import { mix, smooth, type Bench, type Frame } from "./schemeKit";

export type SchemePin = Pin & { key: string; index: number; name: string };
/** Quantas etiquetas cabem de cada lado. */
const room = (width: number) => (width < 620 ? 2 : 5);

/** Onde vão as etiquetas: lado mais perto, no máximo `limit` por lado, em ordem de altura para as linhas não se cruzarem. */
export function layPins(spots: { name: string; index: number; x: number; y: number; side?: "left" | "right"; now: boolean }[], limit: number): SchemePin[] {
  const chosen = { left: [] as typeof spots, right: [] as typeof spots };
  for (const s of [...spots].sort((a, b) => +b.now - +a.now)) {
    const near = s.side ?? (s.x < 0.5 ? "left" : "right"), other = near === "left" ? "right" : "left";
    if (chosen[near].length < limit) chosen[near].push(s);
    else if (limit > 2 && !s.side && chosen[other].length < limit) chosen[other].push(s);
  }
  return (["left", "right"] as const).flatMap((side) =>
    chosen[side].sort((a, b) => a.y - b.y).map((s, i, col) => ({ id: s.index, key: s.name, index: s.index, name: s.name, x: s.x, y: s.y, left: side === "left", narrow: limit === 2, row: 0.19 + (0.54 * (i + 0.5)) / col.length })),
  );
}

/** Palco do Esquema: luz, câmera, sombra, toque e etiquetas. As cenas vêm prontas de `schemeScenes`. */
export function schemeStage(canvas: HTMLCanvasElement, onSelect: (name: string) => void, onPins: (pins: SchemePin[]) => void) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, 0.5, 60), orbit = new OrbitControls(camera, canvas), holder = new T.Group();
  orbit.enablePan = false;
  const key = new T.DirectionalLight("#fff1df", 2.35), rim = new T.DirectionalLight("#a9d6ff", 1.1), fill = new T.DirectionalLight("#ffe3d4", 0.45);
  key.position.set(-2.6, 4.4, 6.5);
  rim.position.set(3.5, 2, -4);
  fill.position.set(4, -2, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 1, far: 16 });
  key.shadow.radius = 5;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.025;
  scene.add(holder, key, rim, fill, new T.HemisphereLight("#fff6ee", "#7a6472", 1.35));
  let bench: Bench | undefined, step = 0, chosen = "", last: SchemePin[] = [], at = 0;
  const HALF = 2, base = () => HALF / Math.tan((camera.fov * Math.PI) / 360);
  const center = new T.Vector3(), v = new T.Vector3();
  function home() {
    if (!bench) return;
    camera.position.set(...bench.eye).normalize().multiplyScalar(base());
    orbit.target.set(0, 0, 0);
    orbit.minDistance = base() * 0.3;
    orbit.maxDistance = base() * 2.2;
    orbit.update();
  }
  /** O espaço livre da cena, em pontos da tela: sem a dica de cima, a legenda e os painéis abertos. */
  const free = { l: 0, r: 0, t: 0, b: 0, w: 0, open: "" };
  function measure() {
    const r = canvas.getBoundingClientRect(), scene = canvas.closest(".ia-scene");
    if (!r.width) return;
    const open = scene?.querySelector(".mv-caption")?.getAttribute("data-open") ?? "";
    // Legenda recolhida devolve o espaço para a cena.
    if (free.w !== r.width || free.open !== open) Object.assign(free, { w: r.width, b: 0, open });
    const of = (q: string) => scene?.querySelector(q)?.getBoundingClientRect();
    const caption = of(".mv-caption"), left = of(".mv-panel"), right = of(".mv-steps");
    // A dica some depois do primeiro toque, mas o lugar dela continua sendo o do nome tocado.
    free.t = 52;
    // A legenda muda de altura com o texto: vale a maior, para a cena não subir e descer.
    free.b = caption ? Math.max(free.b, r.bottom - caption.top + 6) : 0;
    free.l = left && left.width < r.width * 0.6 ? left.right - r.left : 0;
    free.r = right && right.width < r.width * 0.6 ? r.right - right.left : 0;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    camera.setViewOffset(w, h, (free.r - free.l) / 2, (free.b - free.t) / 2, w, h);
  }
  /** Cada etapa tem o seu enquadramento; a passagem é suave e não mexe no giro feito com a mão. */
  function frame(t: number) {
    if (!bench) return;
    const h = canvas.clientHeight || 1, s = Math.min(3, Math.floor(t * 4 + 1e-6)), u = t * 4 - s, k = smooth(u / 0.32), a = bench.frames[(s + 3) % 4], b = bench.frames[s];
    // As beiradas ficam para os nomes.
    const wide = ((canvas.clientWidth - free.l - free.r) / h) * HALF * (canvas.clientWidth < 620 ? 0.94 : 0.82), tall = ((h - free.t - free.b) / h) * HALF, fit = (f: Frame) => Math.min(wide / f.half[0], tall / f.half[1]);
    const close = mix(fit(a), fit(b), k);
    for (const c of [0, 1, 2] as const) center.setComponent(c, mix(a.at[c], b.at[c], k));
    holder.scale.setScalar(close);
    holder.position.copy(center).multiplyScalar(-close);
  }
  function pins(force = false) {
    const now = performance.now();
    if (!bench || !canvas.clientWidth || (!force && now - at < 90)) return;
    at = now;
    holder.updateWorldMatrix(true, true);
    const box = canvas.parentElement!.getBoundingClientRect(), r = canvas.getBoundingClientRect();
    const spots = bench.marks.flatMap((m, index) => {
      if (m.steps && !m.steps.includes(step)) return [];
      v.copy(m.at).applyMatrix4(holder.matrixWorld).project(camera);
      if (Math.abs(v.x) > 0.97 || Math.abs(v.y) > 0.97) return [];
      return [{ name: m.name, index, side: m.side, now: !!m.steps, x: (r.left - box.left + ((v.x + 1) / 2) * r.width) / box.width, y: (r.top - box.top + ((1 - v.y) / 2) * r.height) / box.height }];
    });
    const next = layPins(spots, room(canvas.clientWidth));
    if (next.length === last.length && next.every((p, i) => p.key === last[i].key && Math.hypot(p.x - last[i].x, p.y - last[i].y) < 0.003)) return;
    last = next;
    onPins(next);
  }
  let late = 0;
  function render() {
    if (!bench) return;
    renderer.render(scene, camera);
    pins();
    clearTimeout(late);
    late = window.setTimeout(() => pins(true), 120);
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(w, h, false);
    measure();
    frame(clock);
    render();
  }
  let clock = 0;
  const watch = new ResizeObserver(resize);
  watch.observe(canvas);
  // A legenda e os painéis nascem e somem depois da cena.
  const around = canvas.closest(".ia-scene"), seen = new Set<Element>();
  const look = () => {
    for (const el of around?.querySelectorAll(".mv-caption, .mv-panel, .mv-steps") ?? []) if (!seen.has(el)) { seen.add(el); watch.observe(el); }
    for (const el of seen) if (!el.isConnected) { seen.delete(el); watch.unobserve(el); resize(); }
  };
  const births = new MutationObserver(look);
  if (around) { births.observe(around, { childList: true }); look(); }
  orbit.addEventListener("change", render);
  const ray = new T.Raycaster(), from = new T.Vector2(), spot = new T.Vector2();
  let pressed = false;
  const down = (e: PointerEvent) => { pressed = true; from.set(e.clientX, e.clientY); };
  const up = (e: PointerEvent) => {
    if (!pressed || !bench || from.distanceTo(spot.set(e.clientX, e.clientY)) > 6) return void (pressed = false);
    pressed = false;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(spot.set(((e.clientX - r.x) * 2) / r.width - 1, 1 - ((e.clientY - r.y) * 2) / r.height), camera);
    const hits = ray.intersectObjects(bench.meshes.filter((m) => m.visible), false), solid = hits.find((h) => !((h.object as T.Mesh).material as T.Material).transparent) ?? hits[0];
    const name = solid?.object.userData.name as string | ((p: T.Vector3) => string) | undefined;
    chosen = !solid ? "" : typeof name === "function" ? name(solid.object.worldToLocal(solid.point.clone())) : name ?? "";
    onSelect(chosen);
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointerup", up);
  return {
    /** Troca de cena: a anterior é solta da memória. */
    show(next: Bench) {
      bench?.dispose();
      bench = next;
      holder.add(next.root);
      last = [];
      chosen = "";
      home();
      resize();
    },
    paint(t: number, level: number) {
      if (!bench) return;
      clock = t;
      step = Math.min(3, Math.floor(t * 4 + 1e-6));
      bench.update(t, step, level);
      frame(t);
      render();
    },
    reset() { chosen = ""; home(); render(); },
    get info() { return { triangles: renderer.info.render.triangles, made: bench?.triangles ?? 0, geometries: renderer.info.memory.geometries }; },
    dispose() {
      clearTimeout(late);
      watch.disconnect();
      births.disconnect();
      orbit.dispose();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointerup", up);
      bench?.dispose();
      key.shadow.dispose();
      renderer.dispose();
    },
  };
}
