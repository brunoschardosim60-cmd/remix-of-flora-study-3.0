import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { ArrowUpRight, ChevronDown, RotateCcw } from "lucide-react";
import type { Pin } from "./labLabels";
import type { BodyProgram } from "./bodySystems";
import type { MotionClock } from "./motionClock";
import { processScene } from "./processScene";

/** Etiquetas com linha até a peça, sempre no espaço livre entre os painéis. */
export function PinLayer({ pins, names, selected, onPick, layout, near }: {
  pins: (Pin & { key: string; index: number })[];
  layout: string;
  names: string[];
  selected: number;
  onPick: (index: number) => void;
  /** Corpo inteiro: ele é estreito, e os nomes ficam perto dele em vez de irem para as beiradas da cena. */
  near: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ w: 0, l: 0, r: 0, floor: 1 });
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
      const far = near ? area.width / 2 - 340 : 0;
      const l = Math.max(far, panel ? panel.right - area.left + 8 : area.width * 0.01);
      const r = Math.max(far, steps ? area.right - steps.left + 8 : Math.max(54, area.width * 0.1));
      // As etiquetas param acima da legenda da etapa.
      const caption = scene.querySelector(".mv-caption")?.getBoundingClientRect();
      const floor = caption && area.height ? Math.max(0.4, (caption.top - area.top) / area.height) : 1;
      setEdge((e) => (e.w === area.width && e.l === l && e.r === r && Math.abs(e.floor - floor) < 0.01 ? e : { w: area.width, l, r, floor }));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    for (const p of scene.querySelectorAll(".mv-panel, .mv-steps, .mv-caption")) watch.observe(p);
    return () => watch.disconnect();
  }, [layout, near]);
  return (
    <div className="mv-pins" ref={box}>
      <svg aria-hidden="true">
        {edge.w > 0 && pins.map((p) => (
          <g key={p.key}>
            <line x1={p.left ? edge.l + 40 : edge.w - edge.r - 30} y1={p.row * edge.floor * 100 + "%"} x2={p.x * 100 + "%"} y2={p.y * 100 + "%"} />
            <circle cx={p.x * 100 + "%"} cy={p.y * 100 + "%"} r="3" />
          </g>
        ))}
      </svg>
      {edge.w > 0 && pins.map((p) => (
        <button key={p.key} aria-pressed={selected === p.index} onClick={() => onPick(p.index)}
          style={{ top: p.row * edge.floor * 100 + "%", ...(p.left ? { left: edge.l } : { right: edge.r }) }}>
          {names[p.index]}
        </button>
      ))}
    </div>
  );
}

/** Legenda da etapa sobre a cena: o que está acontecendo, onde olhar e o mesmo sistema visto por dentro. */
type Step = {
  info: string;
  /** Estruturas da etapa, com o índice delas na lista do sistema. */
  watch: { index: number; name: string }[];
  selected: number;
  onLook: (index: number) => void;
};
type Inside = { inside: { label: string; href: string }; onInside: (href: string) => void };
/** O que acontece na etapa e onde olhar no corpo. */
export function StepText({ info, watch, selected, onLook }: Step) {
  return (
    <div className="mv-told">
      <p aria-live="polite" key={info}>{info}</p>
      {watch.length > 0 && (
        <div className="mv-look">
          <small>Onde olhar</small>
          {watch.map((w) => (
            <button key={w.name} aria-pressed={selected === w.index} onClick={() => onLook(w.index)}>{w.name}</button>
          ))}
        </div>
      )}
    </div>
  );
}
export function InsideButton({ inside, onInside }: Inside) {
  return (
    <button className="mv-inside" onClick={() => onInside(inside.href)} aria-label={"Ver por dentro: " + inside.label}>
      Por dentro<em>· {inside.label}</em> <ArrowUpRight />
    </button>
  );
}
export function StepCaption({ box, order, name, inside, onInside, open, onOpen, aside, ...step }: Step & Omit<Inside, "inside"> & {
  box: RefObject<HTMLElement>;
  /** Em tela larga, fica ao lado do corpo inteiro, que assim usa a altura toda. */
  aside: boolean;
  order: number;
  name: string;
  inside: Inside["inside"] | null;
  open: boolean;
  onOpen: (open: boolean) => void;
}) {
  return (
    <section className="mv-caption" aria-label="Etapa atual" ref={box} data-open={open} data-aside={aside}>
      <header>
        <h3>
          <button aria-expanded={open} onClick={() => onOpen(!open)}>
            <span>{order}</span>
            {name}
            <ChevronDown />
          </button>
        </h3>
        {inside && <InsideButton inside={inside} onInside={onInside} />}
      </header>
      {open && <StepText {...step} />}
    </section>
  );
}

/** Linha do tempo do processo. Só ela é refeita a cada quadro, e não o atlas inteiro. */
export function Timeline({ clock, order, name, onSeek }: { clock: MotionClock; order: number; name: string; onSeek: (t: number) => void }) {
  const [t, show] = useState(clock.now);
  useEffect(() => {
    show(clock.now());
    return clock.listen(show);
  }, [clock]);
  return (
    <div className="mv-time ia-range">
      <small>Etapa {order} de 4 · {name}</small>
      <input aria-label="Tempo do processo" type="range" min="0" max="1000" value={Math.round(t * 1000)}
        onChange={(e) => onSeek(+e.target.value / 1000)} style={{ "--depth": t * 100 + "%" } as CSSProperties} />
    </div>
  );
}

/** Esquema didático do processo, em cena própria sobre o corpo. */
export function Schematic({ program, growth, clock, level, pause }: { program: BodyProgram; growth: boolean; clock: MotionClock; level: number; pause: () => void }) {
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
  useEffect(() => {
    const paint = (t: number) => engine.current?.paint(program.key, growth, t, level / 100);
    paint(clock.now());
    return clock.listen(paint);
  }, [program, growth, clock, level, name]);
  return (
    <div className="mv-schematic">
      <canvas ref={canvas} aria-label={(growth ? program.emb : program.phys) + " em esquema 3D"} />
      <span>{fail ? "WebGL indisponível" : name || "Esquema 3D · gire, amplie ou toque para identificar"}</span>
      <button aria-label="Recentrar esquema" onClick={() => { engine.current?.reset(); setName(""); }}><RotateCcw /></button>
    </div>
  );
}
