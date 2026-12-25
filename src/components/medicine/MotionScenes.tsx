import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { ArrowUpRight, ChevronDown, RotateCcw } from "lucide-react";
import { spreadRows, type Pin } from "./labLabels";
import type { BodyProgram } from "./bodySystems";
import type { MotionClock } from "./motionClock";
import { processScene } from "./processScene";
import { schemeScenes } from "./schemeScenes";
import { schemeStage, type SchemePin } from "./schemeStage";

/** Etiquetas com linha até a peça, sempre no espaço livre entre os painéis. */
export function PinLayer({ pins, names, selected, onPick, layout, near, hide = false }: {
  pins: (Pin & { key: string; index: number })[];
  layout: string;
  names: string[];
  selected: number;
  onPick: (index: number) => void;
  /** Corpo inteiro: ele é estreito, e os nomes ficam perto dele em vez de irem para as beiradas da cena. */
  near: boolean;
  /** Testar: cada etiqueta vira "?" e um toque mostra o nome dela. */
  hide?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [told, tell] = useState<number[]>([]);
  const [edge, setEdge] = useState({ w: 0, h: 0, l: 0, r: 0, floor: 1 });
  useLayoutEffect(() => {
    const el = box.current;
    const scene = el?.closest(".ia-scene") ?? el?.parentElement;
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
      setEdge((e) => (e.w === area.width && e.h === area.height && e.l === l && e.r === r && Math.abs(e.floor - floor) < 0.01 ? e : { w: area.width, h: area.height, l, r, floor }));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    for (const p of scene.querySelectorAll(".mv-panel, .mv-steps, .mv-caption")) watch.observe(p);
    return () => watch.disconnect();
  }, [layout, near]);
  const rows = new Map<string, number>();
  for (const left of [true, false]) {
    const side = pins.filter((p) => p.left === left).sort((a, b) => a.y - b.y);
    const wish = side.map((p, i) => {
      // Etiqueta que cairia em cima do próprio ponto sai um pouco para cima ou para baixo.
      const wide = 26 + 8 * names[p.index].length, x = p.x * edge.w;
      const covers = left ? x < edge.l + wide + 12 : x > edge.w - edge.r - wide - 12;
      return p.y * edge.h + (covers ? (i < side.length / 2 ? -46 : 46) : 0);
    });
    spreadRows(wish, 30, Math.max(60, edge.floor * edge.h - 30), 48).forEach((y, i) => rows.set(side[i].key, y));
  }
  return (
    <div className="mv-pins" ref={box}>
      <svg aria-hidden="true">
        {edge.w > 0 && pins.map((p) => (
          <g key={p.key}>
            <line x1={p.left ? edge.l + 40 : edge.w - edge.r - 30} y1={rows.get(p.key)} x2={p.x * 100 + "%"} y2={p.y * 100 + "%"} />
            <circle cx={p.x * 100 + "%"} cy={p.y * 100 + "%"} r="3" />
          </g>
        ))}
      </svg>
      {edge.w > 0 && pins.map((p, n) => {
        const secret = hide && !told.includes(p.index);
        return (
          <button key={p.key} aria-pressed={secret ? undefined : selected === p.index} data-secret={secret || undefined}
            aria-label={secret ? `Estrutura ${n + 1}, nome escondido. Toque para ver` : undefined}
            onClick={() => (secret ? tell([...told, p.index]) : hide ? tell(told.filter((i) => i !== p.index)) : onPick(p.index))}
            style={{ top: rows.get(p.key), ...(p.left ? { left: edge.l } : { right: edge.r }) }}>
            {secret ? "?" : names[p.index]}
          </button>
        );
      })}
    </div>
  );
}

/** O que fazer com os nomes: mostrar, esconder atrás de um "?" para se testar, ou tirar. */
export type NamesMode = "all" | "quiz" | "off";
const modes: [NamesMode, string][] = [["all", "Nomes"], ["quiz", "Testar"], ["off", "Sem nomes"]];
export function NamesSwitch({ mode, onMode }: { mode: NamesMode; onMode: (mode: NamesMode) => void }) {
  return (
    <>
      <div className="mv-names mv-names-full" role="group" aria-label="Nomes na cena">
        {modes.map(([id, text]) => <button key={id} aria-pressed={mode === id} onClick={() => onMode(id)}>{text}</button>)}
      </div>
      <select className="mv-names mv-names-compact" aria-label="Nomes na cena" value={mode} onChange={(e) => onMode(e.target.value as NamesMode)}>
        {modes.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
      </select>
    </>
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
export function StepCaption({ box, order, name, inside, onInside, open, onOpen, aside, extra, ...step }: Step & Omit<Inside, "inside"> & {
  box: RefObject<HTMLElement>;
  /** Em tela larga, fica ao lado do corpo inteiro, que assim usa a altura toda. */
  aside: boolean;
  order: number;
  name: string;
  inside: Inside["inside"] | null;
  open: boolean;
  onOpen: (open: boolean) => void;
  /** Faixa embaixo do texto, mesmo com a legenda recolhida: o traçado do coração. */
  extra?: ReactNode;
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
      {extra}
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
export function Schematic({ program, growth, clock, level, pause, names, layout }: {
  program: BodyProgram; growth: boolean; clock: MotionClock; level: number; pause: () => void;
  names: NamesMode;
  /** Muda quando um painel abre ou fecha: as etiquetas medem o espaço de novo. */
  layout: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<{ paint: (t: number, level: number) => void; reset: () => void }>();
  const hold = useRef(pause);
  hold.current = pause;
  const [name, setName] = useState("");
  const [fail, setFail] = useState(false);
  const [pins, setPins] = useState<SchemePin[]>([]);
  const force = useRef(level);
  force.current = level / 100;
  // Cada sistema tem a sua cena: ao trocar, a anterior é solta da memória junto com a tela dela.
  useEffect(() => {
    const el = canvas.current!, pick = (value: string) => { setName(value); if (value) hold.current(); };
    let end = () => {};
    setName(""); setPins([]); setFail(false);
    try {
      const make = growth ? undefined : schemeScenes[program.key];
      if (make) {
        const stage = schemeStage(el, pick, setPins);
        end = stage.dispose;
        stage.show(make());
        engine.current = stage;
      } else {
        const old = processScene(el, pick);
        end = old.dispose;
        engine.current = { paint: (t, k) => old.paint(program.key, growth, t, k), reset: old.reset };
      }
      engine.current.paint(clock.now(), force.current);
    } catch (e) {
      console.error(e);
      setFail(true);
    }
    const stop = clock.listen((t) => engine.current?.paint(t, force.current));
    return () => { stop(); end(); engine.current = undefined; };
  }, [program, growth, clock]);
  useEffect(() => { engine.current?.paint(clock.now(), level / 100); }, [level, name, clock]);
  // Sem etiquetas na cena não há o que testar: o toque continua dizendo o nome.
  const quiz = names === "quiz" && pins.length > 0;
  // A dica de uso sai da frente da cena no primeiro toque ou depois de alguns segundos.
  const [hint, setHint] = useState(true);
  useEffect(() => { setHint(true); const id = window.setTimeout(() => setHint(false), 5000); return () => clearTimeout(id); }, [program, growth, quiz]);
  const help = quiz ? "Toque em cada ? para ver o nome" : "Esquema 3D · gire, amplie ou toque para identificar";
  return (
    <div className="mv-schematic" onPointerDown={() => setHint(false)}>
      <canvas key={program.key + growth} data-full={(!growth && !!schemeScenes[program.key]) || undefined} ref={canvas} aria-label={(growth ? program.emb : program.phys) + " em esquema 3D"} />
      {(fail || hint || (!quiz && name)) && <span role="status">{fail ? "WebGL indisponível" : (!quiz && name) || help}</span>}
      {names !== "off" && pins.length > 0 && (
        <PinLayer key={program.key + names} hide={quiz} near={false} layout={layout} pins={pins} names={names3d(pins)} selected={pins.find((p) => p.name === name)?.index ?? -1}
          onPick={(i) => { const hit = pins.find((p) => p.index === i)?.name ?? ""; setName(hit === name ? "" : hit); if (hit) hold.current(); }} />
      )}
      <button aria-label="Recentrar esquema" onClick={() => { engine.current?.reset(); setName(""); }}><RotateCcw /></button>
    </div>
  );
}
/** Nome de cada etiqueta, na posição do índice dela. */
const names3d = (pins: SchemePin[]) => pins.reduce<string[]>((list, p) => { list[p.index] = p.name; return list; }, []);
