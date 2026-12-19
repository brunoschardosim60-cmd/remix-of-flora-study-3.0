import {NeuralLab} from "./NeuralLab"
import { useState, useEffect, useRef } from "react";
import {
  Scene,
  PerspectiveCamera,
  WebGLRenderer,
  Mesh,
  SphereGeometry,
  MeshPhysicalMaterial,
  DirectionalLight,
  HemisphereLight,
  Group,
  Vector3,
  Raycaster,
  Vector2,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { embryologyTimeline } from "@/lib/medicineData";

const phases = ["Zigoto", "Clivagem · 2", "Clivagem · 4", "Clivagem · 8", "Mórula", "Blastocisto"];
function Cells() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [index, change] = useState(5),
    [section, cut] = useState(true),
    [picked, pick] = useState(""),
    [error, fail] = useState(false);
  const update = useRef<(i: number, section: boolean) => void>();
  useEffect(() => {
    const canvas = ref.current!;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      fail(true);
      return;
    }
    renderer.setPixelRatio(Math.min(1.6, window.devicePixelRatio));
    const scene = new Scene(),
      camera = new PerspectiveCamera(35, 1, 0.05, 60);
    camera.position.set(0.45, 0.46, 4.3);
    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.minDistance = 1.7;
    controls.maxDistance = 7;
    const geometry = new SphereGeometry(1, 44, 32),
      cluster = new Group();
    const materials = [0xc88778, 0x713e61, 0xe6b475, 0x66b6b2, 0x99ceda].map(
      (color, i) =>
        new MeshPhysicalMaterial({
          color,
          roughness: 0.34,
          clearcoat: 0.27,
          transparent: i === 4,
          opacity: i === 4 ? 0.1 : 1,
          depthWrite: i !== 4,
        }),
    );
    const key = new DirectionalLight(0xffe1c0, 2.9);
    key.position.set(3, 4, 4);
    const rim = new DirectionalLight(0x89f1ff, 3.2);
    rim.position.set(-3, 0, -3);
    scene.add(cluster, key, rim, new HemisphereLight(0xfff2ed, 0x926073, 1.42));
    function render() {
      renderer.render(scene, camera);
    }
    controls.addEventListener("change", render);
    const resize = new ResizeObserver(() => {
      if (!canvas.clientHeight || !canvas.clientWidth) return;
      camera.aspect = canvas.clientWidth / canvas.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      render();
    });
    resize.observe(canvas);
    update.current = (i, opened) => {
      cluster.clear();
      const sphere = (p: Vector3, r: number, m: number, title: string) => {
        const obj = new Mesh(geometry, materials[m]);
        obj.position.copy(p);
        obj.scale.setScalar(r);
        obj.name = title;
        cluster.add(obj);
      };
      const cell = (p: Vector3, r: number, m: number, title: string) => {
        if (opened && p.z > 0.01 && i >= 3) return;
        sphere(p, r, m, title);
        sphere(p.clone().addScaledVector(p.clone().normalize(), r * 0.78), r * 0.25, 1, "Núcleo esquemático");
      };
      const ring = (n: number, d: number, r: number, m: number, name: string) => {
        for (let k = 0; k < n; k++) {
          const y = 1 - (2 * (k + 0.5)) / n,
            a = k * 2.399963,
            rad = Math.sqrt(1 - y * y);
          cell(new Vector3(rad * Math.cos(a), y, rad * Math.sin(a)).multiplyScalar(d), r, m, name);
        }
      };
      if (i === 0) cell(new Vector3(), 0.89, 0, "Zigoto");
      else if (i <= 3) {
        for (let k = 0; k < 2 ** i; k++)
          cell(
            new Vector3(
              k & 1 ? 1 : -1,
              i >= 2 ? (k & 2 ? 1 : -1) : 0,
              i === 3 ? (k & 4 ? 1 : -1) : 0,
            ).multiplyScalar([0, 0.45, 0.38, 0.31][i]),
            [0, 0.5, 0.43, 0.36][i],
            0,
            "Blastômero",
          );
      } else if (i === 4) {
        ring(16, 0.62, 0.31, 0, "Célula da mórula");
        cell(new Vector3(), 0.33, 0, "Célula da mórula");
      } else {
        ring(58, 0.83, 0.203, 3, "Trofoblasto");
        for (let k = 0; k < 10; k++)
          cell(
            new Vector3(
              -0.39 + 0.195 * Math.cos(k * 2.4),
              0.055 * k - 0.23,
              -0.18 + 0.14 * Math.sin(k * 2.4),
            ),
            0.175,
            2,
            "Embrioblasto",
          );
      }
      if (!opened || i < 3) sphere(new Vector3(), 1.07, 4, "");
      render();
    };
    const ray = new Raycaster();
    let down = new Vector2();
    function start(e: PointerEvent) {
      down.set(e.clientX, e.clientY);
    }
    function end(e: PointerEvent) {
      if (down.distanceTo(new Vector2(e.clientX, e.clientY)) > 5) return;
      const rect = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          1 - ((e.clientY - rect.top) / rect.height) * 2,
        ),
        camera,
      );
      pick(ray.intersectObjects(cluster.children, false).find((h) => h.object.name)?.object.name ?? "");
    }
    canvas.addEventListener("pointerdown", start);
    canvas.addEventListener("pointerup", end);
    return () => {
      canvas.removeEventListener("pointerdown", start);
      canvas.removeEventListener("pointerup", end);
      resize.disconnect();
      controls.dispose();
      geometry.dispose();
      materials.forEach((m) => m.dispose());
      renderer.dispose();
      update.current = undefined;
    };
  }, []);
  useEffect(() => {
    pick("");
    update.current?.(index, section);
  }, [index, section]);
  return (
    <div className="dev-cell">
      <div>
        <canvas ref={ref} aria-label="Modelo de desenvolvimento celular em 3D" />
        <strong aria-live="polite">{error ? "WebGL indisponível" : picked || phases[index]}</strong>
      </div>
      <article>
        <small>SEMANA 1 · MODELO ESQUEMÁTICO</small>
        <h2>{phases[index]}</h2>
        <p>{embryologyTimeline[0].milestones[index === 0 ? 0 : index === 5 ? 2 : 1]}</p>
        <input
          type="range"
          aria-label="Etapa celular"
          min={0}
          max={5}
          value={index}
          onChange={(e) => change(+e.target.value)}
        />
        <div className="study-actions">
          {phases.map((name, i) => (
            <button key={name} aria-pressed={index === i} onClick={() => change(i)}>
              {name}
            </button>
          ))}
        </div>
        <button disabled={index < 3} onClick={() => cut(!section)}>
          {section ? "Recompor modelo" : "Ocultar células da frente"}
        </button>
        <p>
          Arraste para girar, aproxime e toque nas células para identificá-las. Quantidades, cores e posições
          ilustrativas.
        </p>
      </article>
    </div>
  );
}
export function DevelopmentLab({ active, select, record }: { record?:(e:{id:string;label:string;correct:boolean})=>void; active: number; select: (n: number) => void }) {
  const [neural, show] = useState(false);
  const [open, set] = useState(false),
    [answer, respond] = useState<number>();
  const stage = embryologyTimeline[active];
  const start = Math.max(0, Math.min(active - 1, embryologyTimeline.length - 3));
  const indices = [start, start + 1, start + 2];
  const target = indices[(active + 1) % 3];
  useEffect(() => respond(undefined), [active]);
  return (
    <section className="guided-lab">
      <div className="study-actions">
        <button aria-expanded={open} onClick={() => {show(false);set(!open)}}>
          {open ? "Fechar laboratório" : "Explorar a primeira semana em 3D"}
        </button>
        <button aria-expanded={neural} onClick={()=>{set(false);show(!neural)}}>{neural?"Fechar neurulação":"Explorar neurulação em 3D"}</button>
        <strong>
          {stage.period} · {stage.title}
        </strong>
      </div>
      {open && <Cells />}
      {neural && <NeuralLab record={record}/>}
      <details>
        <summary>Praticar a sequência de desenvolvimento</summary>
        <p>Qual fase corresponde a este marco?</p>
        <strong>{embryologyTimeline[target].milestones[0]}</strong>
        <div className="study-actions">
          {indices.map((i) => (
            <button key={i} aria-pressed={answer === i} onClick={() => respond(i)}>
              {embryologyTimeline[i].period}
            </button>
          ))}
        </div>
        {answer !== undefined && (
          <div role="status">
            <b>{answer === target ? "Correto" : "Compare as duas fases"}</b>
            <p>{embryologyTimeline[answer].detail}</p>
            {answer !== target && (
              <p>
                {embryologyTimeline[target].period} · {embryologyTimeline[target].detail}
              </p>
            )}
            <button onClick={() => select((active + 1) % embryologyTimeline.length)}>Próxima fase</button>
          </div>
        )}
      </details>
    </section>
  );
}
