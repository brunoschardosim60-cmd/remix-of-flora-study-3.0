import { useEffect, useRef, useState } from "react";
import {
  WebGLRenderer,
  Scene,
  HemisphereLight,
  DirectionalLight,
  PerspectiveCamera,
  Raycaster,
  Vector2,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { MedicalPathology } from "@/lib/medicalPathology";
import { pathologyPair, pairTitle } from "./pathologyPairs";
import "./pathologyCompare.css";

export default function PathologyCompare({ pathology: p }: { pathology: MedicalPathology }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const api = useRef<{
    zoom: (factor: number) => void;
    seek: (v: number) => void;
    play: (v: boolean) => void;
  } | null>(null);
  const [failed, fail] = useState(false);
  const [picked, pick] = useState("");
  const [playing, setPlaying] = useState(false);
  const slider = useRef<HTMLInputElement>(null);
  const dynamic = ["heart", "brain", "lungs"].includes(p.id);
  useEffect(() => {
    const el = canvas.current!;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas: el, alpha: true, antialias: true });
    } catch {
      fail(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setScissorTest(true);
    const camera = new PerspectiveCamera(34, 1, 0.05, 60);
    camera.position.z = 4.45;
    const controls = new OrbitControls(camera, el);
    controls.enablePan = false;
    controls.minDistance = 1.4;
    controls.maxDistance = 10;
    const views = [false, true].map((changed) => {
      const pair = pathologyPair(p.id, changed);
      const scene = new Scene();
      const light = new DirectionalLight(0xfff3de, 2.6);
      light.position.set(-2, 4, 5);
      scene.add(pair.root, new HemisphereLight(0xfff5f2, 0xe1c3d5, 1.65), light);
      return { scene, pair };
    });
    let w = 0,
      h = 0,
      phase = 0.34,
      frame = 0,
      last = 0;
    function draw() {
      if (!w || !h) return;
      views.forEach(({ scene, pair }, i) => {
        pair.tick(phase * 2 * Math.PI);
        renderer.setViewport(w * i, 0, w, h);
        renderer.setScissor(w * i, 0, w, h);
        renderer.render(scene, camera);
      });
    }
    const observer = new ResizeObserver(() => {
      w = Math.floor(el.clientWidth / 2);
      h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(2 * w, h, false);
      camera.aspect = w / h;
      camera.zoom = Math.min(1, camera.aspect);
      camera.updateProjectionMatrix();
      draw();
    });
    observer.observe(el);
    controls.addEventListener("change", draw);
    let x = 0,
      y = 0;
    function start(e: PointerEvent) {
      x = e.clientX;
      y = e.clientY;
    }
    function identify(e: PointerEvent) {
      if (Math.hypot(x - e.clientX, y - e.clientY) > 5) return;
      const rect = el.getBoundingClientRect(),
        u = (2 * (e.clientX - rect.left)) / rect.width;
      const side = u >= 1 ? 1 : 0;
      const ray = new Raycaster();
      ray.setFromCamera(
        new Vector2((u - side) * 2 - 1, 1 - (2 * (e.clientY - rect.top)) / rect.height),
        camera,
      );
      const hits = ray.intersectObjects(views[side].pair.root.children).filter((hit) => hit.object.visible);
      const hit = hits.find((hit) => !["Artéria", "Ramo arterial"].includes(hit.object.name)) ?? hits[0];
      pick(hit ? (side ? p.condition : "Sadio") + " · " + hit.object.name : "");
    }
    el.addEventListener("pointerdown", start);
    el.addEventListener("pointerup", identify);
    function animate(time: number) {
      if (last) phase = (phase + Math.min(time - last, 100) / 3200) % 1;
      last = time;
      if (slider.current) slider.current.value = String(phase * 100);
      draw();
      frame = requestAnimationFrame(animate);
    }
    api.current = {
      zoom(f) {
        if (!f) controls.reset();
        else camera.position.setLength(Math.min(10, Math.max(1.4, camera.position.length() * f)));
        controls.update();
        draw();
      },
      play(v) {
        cancelAnimationFrame(frame);
        last = 0;
        if (v) frame = requestAnimationFrame(animate);
        setPlaying(v);
      },
      seek(v) {
        this.play(false);
        phase = v / 100;
        draw();
      },
    };
    return () => {
      api.current = null;
      cancelAnimationFrame(frame);
      observer.disconnect();
      el.removeEventListener("pointerdown", start);
      el.removeEventListener("pointerup", identify);
      controls.dispose();
      views.forEach((v) => v.pair.dispose());
      renderer.dispose();
    };
  }, [p.id, p.condition]);
  if (failed) return <p>O 3D não abriu neste aparelho. Use as imagens abaixo para comparar.</p>;
  return (
    <div className="path-pair">
      <strong>{pairTitle[p.id]}</strong>
      <div className="pair-frame">
        <div className="pair-columns">
          <b>Sadio</b>
          <b>{p.condition}</b>
        </div>
        <canvas ref={canvas} aria-label={pairTitle[p.id] + " em dois modelos sincronizados"} />
        <output>{picked || "Arraste para girar os dois modelos · Toque para identificar"}</output>
      </div>
      <div className="study-actions">
        <button aria-label="Aproximar" onClick={() => api.current?.zoom(0.8)}>
          ＋
        </button>
        <button aria-label="Afastar" onClick={() => api.current?.zoom(1.25)}>
          −
        </button>
        <button onClick={() => api.current?.zoom(0)}>Vista inicial</button>
        {dynamic && (
          <>
            <button onClick={() => api.current?.play(!playing)}>{playing ? "Pausar" : "Reproduzir"}</button>
            <input
              ref={slider}
              type="range"
              aria-label="Fase do movimento"
              defaultValue="34"
              onChange={(e) => api.current?.seek(+e.target.value)}
            />
          </>
        )}
      </div>
      <div className="pair-columns">
        <span>{p.healthy}</span>
        <span>{p.pathological}</span>
      </div>
      <small>
        Esquemas didáticos sem escala. O movimento é ilustrativo e não representa medidas clínicas.
      </small>
    </div>
  );
}
