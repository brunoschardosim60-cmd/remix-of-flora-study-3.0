import { useEffect, useRef, useState } from "react";
import {
  Scene,
  PerspectiveCamera,
  WebGLRenderer,
  Shape,
  ExtrudeGeometry,
  Mesh,
  MeshStandardMaterial,
  DirectionalLight,
  HemisphereLight,
  Raycaster,
  Vector2,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import "./immersive.css";
const parts = [
  [
    "Neuroectoderma",
    "#83cfff",
    "Na linha média, parte do ectoderma se espessa em placa neural. A dobra delimita o lúmen do tubo, precursor do sistema nervoso central.",
    "Qual tecido se dobra para formar o tubo neural?",
  ],
  [
    "Ectoderma superficial",
    "#77e2c2",
    "Acompanha as pregas e se une sobre o tubo. Compare a continuidade da superfície antes e depois do fechamento.",
    "Qual camada recobre o tubo após a separação?",
  ],
  [
    "Notocorda",
    "#ffcf68",
    "Estrutura axial de origem mesodérmica. Observe a posição ventral à placa neural e seu papel na sinalização do desenvolvimento neural.",
    "Qual estrutura axial sinaliza sob a placa neural?",
  ],
  [
    "Mesoderma paraxial",
    "#ed8f90",
    "Disposto em pares ao lado do eixo. Ao longo do tronco, organiza-se em somitos. Aqui aparece sem segmentação.",
    "Qual tecido lateral à notocorda forma os somitos?",
  ],
  [
    "Endoderma",
    "#eca968",
    "Camada ventral do disco trilaminar. Use-a como referência de orientação ao girar a cena.",
    "Qual é o folheto mais ventral do disco trilaminar?",
  ],
];
const phases = [
  [
    0,
    "Placa",
    "Localize o espessamento central sobre a notocorda. Na vista transversal, o dorso fica para cima.",
  ],
  [
    38,
    "Sulco",
    "O centro se aprofunda enquanto as pregas se elevam. A face côncava ainda se comunica com o exterior.",
  ],
  [70, "Pregas", "As bordas se aproximam na linha média dorsal. Gire para acompanhar o sulco longitudinal."],
  [
    100,
    "Tubo",
    "O neuroectoderma se separa da superfície. Observe o lúmen em corte e o ectoderma contínuo acima dele.",
  ],
] as const;
type View = { phase: number; hidden: number[]; selected: number; flat: boolean };
function build(scene: Scene, phase: number) {
  const f = Math.min(1, phase / 92),
    a = Math.max(0.001, f * Math.PI),
    r = 0.94 / a,
    base = 0.18 - 0.37 * f;
  const meshes: Mesh<ExtrudeGeometry, MeshStandardMaterial>[] = [];
  function add(id: number, shape: Shape) {
    const geometry = new ExtrudeGeometry(shape, { depth: 2.35, bevelEnabled: false, curveSegments: 32 });
    const mesh = new Mesh(geometry, new MeshStandardMaterial({ color: parts[id][1], roughness: 0.53 }));
    mesh.position.z = -1.175;
    mesh.userData.id = id;
    scene.add(mesh);
    meshes.push(mesh);
  }
  const arc = new Shape();
  for (const sign of [1, -1]) {
    for (let i = 0; i <= 80; i++) {
      const t = sign * a * (i / 40 - 1),
        rad = r + sign * 0.082;
      const x = rad * Math.sin(t),
        y = base + r - rad * Math.cos(t);
      if (sign === 1 && !i) arc.moveTo(x, y);
      else arc.lineTo(x, y);
    }
  }
  add(0, arc);
  for (const side of [-1, 1]) {
    const edge = r * Math.sin(a),
      height = base + r - r * Math.cos(a) + 0.048 + 0.19 * Math.max(0, (phase - 89) / 11);
    const sheet = new Shape();
    sheet.moveTo(side * edge, height);
    sheet.bezierCurveTo(side * (edge + 0.26), height, side * 1.18, 0.18, side * 1.72, 0.13);
    sheet.lineTo(side * 1.72, 0.035);
    sheet.bezierCurveTo(
      side * 1.18,
      0.085,
      side * (edge + 0.26),
      height - 0.095,
      side * edge,
      height - 0.095,
    );
    add(1, sheet);
    const para = new Shape();
    para.absellipse(side * 0.94, -0.315, 0.548, 0.245, 0, 2 * Math.PI, false, 0);
    add(3, para);
  }
  const chord = new Shape();
  chord.absarc(0, base - 0.245, 0.112, 0, 2 * Math.PI, false);
  add(2, chord);
  const floor = new Shape();
  floor.moveTo(-1.72, -0.59);
  floor.quadraticCurveTo(0, -0.81, 1.72, -0.59);
  floor.lineTo(1.72, -0.7);
  floor.quadraticCurveTo(0, -0.92, -1.72, -0.7);
  add(4, floor);
  return meshes;
}
function Model({ view, pick }: { view: View; pick: (n: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null),
    change = useRef<(v: View) => void>(),
    select = useRef(pick);
  const [failed, F] = useState(false);
  useEffect(() => {
    select.current = pick;
  }, [pick]);
  useEffect(() => {
    const canvas = ref.current!;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      F(true);
      return;
    }
    const scene = new Scene(),
      camera = new PerspectiveCamera(33, 1, 0.05, 50),
      controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.minDistance = 2;
    controls.maxDistance = 16;
    const key = new DirectionalLight(0xfffafa, 2.1);
    key.position.set(3, 5, 4);
    scene.add(key, new HemisphereLight(0xffffff, 0xacaabb, 1.85));
    let meshes: ReturnType<typeof build> = [],
      phase = -1,
      flat: boolean | undefined;
    const dispose = () =>
      meshes.forEach((m) => {
        scene.remove(m);
        m.geometry.dispose();
        m.material.dispose();
      });
    function render() {
      renderer.render(scene, camera);
    }
    function reset() {
      const d = Math.max(5.1, 6.45 / camera.aspect);
      if (flat) camera.position.set(0, 0, d + 1.175);
      else
        camera.position
          .set(0.45, 0.46, 1)
          .normalize()
          .multiplyScalar(d + 1);
      controls.update();
      render();
    }
    const observer = new ResizeObserver(() => {
      camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      reset();
    });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
    observer.observe(canvas);
    controls.addEventListener("change", render);
    change.current = (v) => {
      if (phase !== v.phase) {
        dispose();
        phase = v.phase;
        meshes = build(scene, phase);
      }
      for (const m of meshes) {
        m.visible = !v.hidden.includes(m.userData.id);
        m.material.emissive.setHex(v.selected === m.userData.id ? 0x30312a : 0);
      }
      if (flat !== v.flat) {
        flat = v.flat;
        reset();
      } else render();
    };
    const start = new Vector2();
    function down(e: PointerEvent) {
      start.set(e.clientX, e.clientY);
    }
    function up(e: PointerEvent) {
      if (start.distanceTo(new Vector2(e.clientX, e.clientY)) > 5) return;
      const box = canvas.getBoundingClientRect(),
        ray = new Raycaster();
      ray.setFromCamera(
        new Vector2(
          ((e.clientX - box.left) * 2) / box.width - 1,
          1 - ((e.clientY - box.top) * 2) / box.height,
        ),
        camera,
      );
      const hit = ray.intersectObjects(meshes.filter((m) => m.visible))[0];
      if (hit) select.current(hit.object.userData.id);
    }
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointerup", up);
    return () => {
      observer.disconnect();
      controls.dispose();
      dispose();
      renderer.dispose();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointerup", up);
    };
  }, []);
  useEffect(() => change.current?.(view), [view]);
  return failed ? (
    <p>WebGL indisponível. Explore as fases e responda pela lista de estruturas.</p>
  ) : (
    <canvas
      ref={ref}
      style={{ display: "block", width: "100%", height: "clamp(280px,43vh,480px)", touchAction: "none" }}
      aria-label="Neurulação em três dimensões. Arraste para girar, use a roda para ampliar ou selecione pelo nome."
    />
  );
}
export function NeuralLab({
  record,
}: {
  record?: (e: { id: string; label: string; correct: boolean }) => void;
}) {
  const [phase, T] = useState(38),
    [playing, P] = useState(false),
    [flat, V] = useState(false),
    [hidden, H] = useState<number[]>([]),
    [selected, S] = useState(0),
    [quiz, Q] = useState(-1),
    [answer, A] = useState<number>();
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => T((n) => Math.min(100, n + 1)), 100);
    return () => clearInterval(id);
  }, [playing]);
  useEffect(() => {
    if (phase === 100) P(false);
  }, [phase]);
  const step = phase < 16 ? 0 : phase < 55 ? 1 : phase < 95 ? 2 : 3;
  function choose(i: number) {
    if (quiz >= 0) {
      if (answer !== undefined) return;
      A(i);
      record?.({
        id: "development:neural-" + quiz,
        label: "Neurulação · " + parts[quiz][0],
        correct: i === quiz,
      });
    }
    S(i);
    H(hidden.filter((x) => x !== i));
  }
  function test(i: number) {
    Q(i);
    A(undefined);
    S(-1);
    H([]);
  }
  return (
    <section className="flora-scope">
      <div className="scope-tag">Semanas 3 e 4 · Neurulação primária</div>
      <h2>Da placa ao tubo neural</h2>
      <div className="scope-grid">
        <div className="scope-col">
          <div
            className="scope-screen"
            style={{ background: "radial-gradient(ellipse at 50% 38%,#33585c,#07181c)" }}
          >
            <Model view={{ phase, flat, hidden, selected }} pick={choose} />
          </div>
          <div className="scope-row">
            <button
              className="scope-main"
              onClick={() => {
                if (phase === 100) T(0);
                P(!playing);
              }}
            >
              {playing ? "Pausar dobra" : "Animar dobra"}
            </button>
            <button onClick={() => V(!flat)}>{flat ? "Vista oblíqua" : "Corte transversal"}</button>
            <small>Arraste para girar · Role para ampliar</small>
          </div>
          <input
            aria-label="Fase da neurulação"
            type="range"
            min="0"
            max="100"
            value={phase}
            onChange={(e) => {
              P(false);
              T(+e.target.value);
            }}
          />
          <div className="scope-row">
            {phases.map(([t, label], i) => (
              <button
                key={t}
                aria-pressed={step === i}
                onClick={() => {
                  T(t);
                  P(false);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <p>{phases[step][2]}</p>
        </div>
        <div className="scope-col">
          <strong>
            {quiz < 0 ? "Toque no modelo ou escolha uma camada" : quiz + 1 + "/5 · " + parts[quiz][3]}
          </strong>
          {parts.map(([name, color], i) => (
            <div key={name} className="scope-row">
              <button
                style={{ flex: 1, justifyContent: "start" }}
                onClick={() => choose(i)}
                aria-pressed={selected === i}
                disabled={quiz >= 0 && answer !== undefined}
              >
                <span style={{ background: color, width: 12, height: 12, borderRadius: "50%" }} />
                {name}
              </button>
              {quiz < 0 && (
                <button
                  aria-label={(hidden.includes(i) ? "Mostrar " : "Ocultar ") + name}
                  disabled={hidden.length === 4 && !hidden.includes(i)}
                  onClick={() => {
                    if (selected === i) S(-1);
                    H(hidden.includes(i) ? hidden.filter((x) => x !== i) : [...hidden, i]);
                  }}
                >
                  {hidden.includes(i) ? "Mostrar" : "Ocultar"}
                </button>
              )}
            </div>
          ))}
          {quiz < 0 ? (
            <>
              {selected >= 0 && (
                <>
                  <p className="scope-note">{parts[selected][2]}</p>
                  <button onClick={() => H([0, 1, 2, 3, 4].filter((i) => i !== selected))}>
                    Isolar seleção
                  </button>
                </>
              )}
              <div className="scope-row">
                <button onClick={() => H([])}>Mostrar tudo</button>
                <button className="scope-main" onClick={() => test(0)}>
                  Testar identificação
                </button>
              </div>
            </>
          ) : (
            <>
              {answer !== undefined && (
                <>
                  <div role="status" className="scope-note">
                    <strong>{answer === quiz ? "Correto" : "Resposta esperada · " + parts[quiz][0]}</strong>
                    <p>{parts[quiz][2]}</p>
                  </div>
                  <button className="scope-main" onClick={() => test(quiz === 4 ? -1 : quiz + 1)}>
                    {quiz === 4 ? "Concluir treino" : "Próxima estrutura"}
                  </button>
                </>
              )}
              <button onClick={() => test(-1)}>Sair do teste</button>
            </>
          )}
        </div>
      </div>
      <p>
        Segmento esquemático do tronco, sem escala. A dobra é uniforme para estudo em corte. O modelo omite a
        migração da crista neural e o fechamento progressivo ao longo do eixo.{" "}
        <a href="https://www.ncbi.nlm.nih.gov/books/NBK10080/" target="_blank" rel="noreferrer">
          Formação do tubo ↗
        </a>{" "}
        ·{" "}
        <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC4902132/" target="_blank" rel="noreferrer">
          Morfogênese ↗
        </a>
      </p>
    </section>
  );
}
