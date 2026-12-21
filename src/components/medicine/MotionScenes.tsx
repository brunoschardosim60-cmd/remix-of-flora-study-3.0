import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import type { Pin } from "./labLabels";
import type { BodyProgram } from "./bodySystems";
import { processScene } from "./processScene";

/** Etiquetas com linha até a peça, sempre no espaço livre entre os painéis. */
export function PinLayer({ pins, names, selected, onPick, layout }: {
  pins: (Pin & { key: string; index: number })[];
  layout: string;
  names: string[];
  selected: number;
  onPick: (index: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ w: 0, l: 0, r: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    const scene = el?.parentElement;
    if (!el || !scene) return;
    const measure = () => {
      const area = el.getBoundingClientRect();
      // Só contam os painéis laterais; no celular eles cobrem a cena e as etiquetas ficam por baixo.
      const side = (selector: string) => {
        const r = scene.querySelector(selector)?.getBoundingClientRect();
        return r && r.width < area.width * 0.6 ? r : undefined;
      };
      const panel = side(".mv-panel"), steps = side(".mv-steps");
      const l = panel ? panel.right - area.left + 8 : area.width * 0.01;
      const r = steps ? area.right - steps.left + 8 : area.width * 0.1;
      setEdge((e) => (e.w === area.width && e.l === l && e.r === r ? e : { w: area.width, l, r }));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    for (const p of scene.querySelectorAll(".mv-panel, .mv-steps")) watch.observe(p);
    return () => watch.disconnect();
  }, [layout]);
  return (
    <div className="mv-pins" ref={box}>
      <svg aria-hidden="true">
        {edge.w > 0 && pins.map((p) => (
          <g key={p.key}>
            <line x1={p.left ? edge.l + 40 : edge.w - edge.r - 30} y1={p.row * 100 + "%"} x2={p.x * 100 + "%"} y2={p.y * 100 + "%"} />
            <circle cx={p.x * 100 + "%"} cy={p.y * 100 + "%"} r="3" />
          </g>
        ))}
      </svg>
      {edge.w > 0 && pins.map((p) => (
        <button key={p.key} aria-pressed={selected === p.index} onClick={() => onPick(p.index)}
          style={{ top: p.row * 100 + "%", ...(p.left ? { left: edge.l } : { right: edge.r }) }}>
          {names[p.index]}
        </button>
      ))}
    </div>
  );
}

/** Esquema didático do processo, em cena própria sobre o corpo. */
export function Schematic({ program, growth, t, level, pause }: { program: BodyProgram; growth: boolean; t: number; level: number; pause: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof processScene>>();
  const hold = useRef(pause);
  hold.current = pause;
  const [name, setName] = useState("");
  const [fail, setFail] = useState(false);
  useEffect(() => {
    try {
      engine.current = processScene(canvas.current!, (value) => { setName(value); if (value) hold.current(); });
    } catch {
      setFail(true);
    }
    return () => { engine.current?.dispose(); engine.current = undefined; };
  }, []);
  useEffect(() => { setName(""); engine.current?.reset(); }, [program, growth]);
  useEffect(() => { engine.current?.paint(program.key, growth, t, level / 100); }, [program, growth, t, level, name]);
  return (
    <div className="mv-schematic">
      <canvas ref={canvas} aria-label={(growth ? program.emb : program.phys) + " em esquema 3D"} />
      <span>{fail ? "WebGL indisponível" : name || "Esquema 3D · gire, amplie ou toque para identificar"}</span>
      <button aria-label="Recentrar esquema" onClick={() => { engine.current?.reset(); setName(""); }}><RotateCcw /></button>
    </div>
  );
}
