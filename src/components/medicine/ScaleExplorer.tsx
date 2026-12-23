import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Crosshair, Minus, Pause, Play, Plus, RotateCcw, Tags, X } from "lucide-react";
import type { createAtlas } from "./atlasRenderer";
import type { Detail, NamedPin } from "./scaleInspection";
import { createFlight } from "./scaleFlight";
import { CoronaryJourney } from "./CoronaryJourney";
import { HeartPulse } from "lucide-react";
import { cardiacFilters, cardiacLegend, type CardiacFilter } from "./cardiacVessels";
import { lastScale, scaleIndex } from "./scaleTimeline";
import { zoomHref, zoomLevels, zoomStep, type ZoomLevel, type OrganKey } from "./zoomPath";
import "./scale-explorer.css";

export type Destination = { organ: OrganKey; level: ZoomLevel; tour?: boolean; exit?: boolean; coronary?:boolean };
type Point = { x: number; y: number };
const separation = (points: Map<number, Point>) => {
  const [a, b] = [...points.values()];
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
};

export function ScaleExplorer({ atlas, destination, onStep, onExit }: {
  atlas: ReturnType<typeof createAtlas>;
  destination: Destination;
  onStep: (level: ZoomLevel) => void;
  onExit: () => void;
}) {
  const { organ } = destination;
  const navigate = useNavigate();
  const control = useRef<ReturnType<typeof createFlight>>();
  const viewport = useRef<HTMLDivElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const [level, setLevel] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selected, select] = useState<Detail>();
  const [pins, setPins] = useState<NamedPin[]>([]);
  const [names, setNames] = useState(false);
  const [filter, setFilter] = useState<CardiacFilter>("all");
  const [atHeart, setAtHeart] = useState(false);
  const [coronary, setCoronary] = useState<number | null>(destination.coronary ? 0 : null);
  const travelling = atHeart && coronary!==null;
  function followBlood() {
    const route=selected?.name.toLowerCase() ?? "";
    setCoronary(route.includes("circunflex") ? 1 : route.includes("coronária direita") ? 2 : 0);
    setFilter("all"); setNames(false); select(undefined);
  }
  const [pulse, setPulse] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [atEnd, setEnd] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [retry, reload] = useState(0);
  const points = useRef(new Map<number, Point>());
  const tap = useRef<Point>();
  const callbacks = useRef({ onStep, onExit });
  callbacks.current = { onStep, onExit };
  useEffect(() => {
    setFailed(false);
    let previous = -1;
    setPins([]); select(undefined);
    const flight = createFlight(atlas, organ, (position, moving, loading, magnification) => {
      setEnd(position === lastScale);
      setAtHeart(organ === "heart" && position === 1);
      if (position !== 1) setFilter("all");
      setZoom(Math.round(magnification * 10) / 10);
      const current = Math.round(position);
      if (current !== previous) {
        previous = current;
        select(undefined);
        setLevel(current);
        callbacks.current.onStep(zoomLevels[current].id);
      }
      if (range.current) {
        range.current.value = String(position);
        range.current.style.setProperty("--travel", position * 100 / lastScale + "%");
        range.current.setAttribute("aria-valuetext", zoomLevels[current].label);
      }
      setPlaying(moving);
      setWaiting(loading);
    }, () => callbacks.current.onExit(), () => setFailed(true), select, setPins);
    control.current = flight;
    const surface = viewport.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!e.deltaY) return;
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 360 : 1);
      if (e.shiftKey && !flight.inCircuit()) { flight.magnify(Math.exp(-dy*.002)); return; }
      flight.shift(Math.max(-.35, Math.min(.35, -dy * .002)));
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement) {
        if (flight.inCircuit()) setCoronary(null);
        else flight.seek(0);
      }
    };
    window.addEventListener("keydown", key);
    surface.addEventListener("wheel", wheel, { passive: false });
    return () => {
      surface.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", key);
      control.current = undefined;
      flight.dispose();
    };
  }, [atlas, organ, retry]);

  useEffect(() => {
    setCoronary(destination.coronary ? 0 : null);
    if (destination.coronary) { setNames(false); setFilter("all"); }
    if (destination.tour && !destination.coronary) control.current?.play();
    else control.current?.seek(scaleIndex(destination.level), !!destination.exit);
  }, [destination, retry, atlas]);

  useEffect(() => { control.current?.names(names); }, [names, atlas, organ, retry]);
  const beating = atHeart && !travelling && pulse && !names && !selected;
  useEffect(() => { control.current?.pulse(beating); }, [beating, atlas, organ, retry]);

  const step = zoomLevels[level];
  const info = zoomStep(organ, step.id);
  const end = () => control.current?.seek(0);
  return <>
    <div className="sf-view" ref={viewport}
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const point = { x: e.clientX, y: e.clientY };
        points.current.set(e.pointerId, point);
        tap.current = points.current.size === 1 ? point : undefined;
      }}
      onPointerMove={e => {
        const touched = points.current;
        const old = touched.get(e.pointerId);
        if (!old) return;
        const distance = separation(touched);
        const x = e.clientX, y = e.clientY;
        touched.set(e.pointerId, { x, y });
        if (tap.current && Math.hypot(x - tap.current.x, y - tap.current.y) > 4) tap.current = undefined;
        if (distance > 0) control.current?.shift(Math.log(Math.max(1, separation(touched)) / distance) * .9);
        else if (touched.size === 1) control.current?.turn(x - old.x, y - old.y);
      }}
      onPointerUp={e => {
        if (!travelling && tap.current && Math.hypot(e.clientX - tap.current.x, e.clientY - tap.current.y) < 5) {
          const box = e.currentTarget.getBoundingClientRect();
          control.current?.pick(2 * (e.clientX - box.left) / box.width - 1, 1 - 2 * (e.clientY - box.top) / box.height);
        }
        points.current.delete(e.pointerId);
        tap.current = undefined;
      }}
      onLostPointerCapture={e => points.current.delete(e.pointerId)}>
      {!travelling && <div className="sf-caption">
        <small>{step.label} · {step.scale}{info.general ? " · modelo geral" : ""}</small>
        <strong>{info.label}</strong>
        {!selected && !names && <p>{atHeart ? cardiacLegend : info.note}</p>}
      </div>}
      {!travelling && !selected && <div className="sf-hint">{waiting ? "Preparando a próxima escala…" : level === 0 ? "Use a roda ou a barra para aproximar" : "Arraste para girar · toque para identificar · use a roda ou a pinça para viajar"}</div>}
    </div>
    {travelling && control.current ? <CoronaryJourney flight={control.current} start={coronary} leave={()=>setCoronary(null)}/> : level > 0 && <div className="sf-overlay">
      {atHeart && <div className="sf-vessels" role="group" aria-label="Vasos do coração">
        {cardiacFilters.map(([id, label]) => <button key={id} aria-pressed={id === filter}
          onClick={() => { control.current?.vessels(id); setFilter(id); }}>{label}</button>)}
        <button aria-pressed={beating} onClick={() => {
          control.current?.pause();
          if (!beating) { setNames(false); control.current?.clearSelection(); }
          setPulse(!beating);
        }}>{beating ? <Pause/> : <Play/>}Batimento</button>
        <button className="cj-launch" onClick={followBlood}><HeartPulse/>Seguir o sangue</button>
      </div>}
      <div className="sf-tools" role="group" aria-label="Explorar esta escala">
        <button onClick={() => { if (!names) control.current?.pause(); setNames(!names); }} aria-pressed={names} aria-label="Nomes das estruturas"><Tags/><span>Nomes</span></button>
        <button disabled={zoom <= 1} aria-label="Diminuir detalhe" onClick={() => control.current?.magnify(1/1.55)}><Minus/></button>
        <output aria-label="Ampliação local">{zoom.toLocaleString("pt-BR")}×</output>
        <button disabled={zoom >= 5} aria-label="Ampliar detalhe" onClick={() => control.current?.magnify(1.55)}><Plus/></button>
        <button aria-label="Recentralizar peça" onClick={() => control.current?.reset()}><Crosshair/></button>
      </div>
      {names && pins.map(p => <div key={p.id} className="sf-marker" data-left={p.left}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <line x1={p.left ? 7 : 93} y1={p.row*100} x2={p.x*100} y2={p.y*100} />
        </svg>
        <i style={{left:p.x*100+"%",top:p.y*100+"%"}}/>
        <button aria-pressed={p.name === selected?.name} style={{top:p.row*100+"%"}}
          onClick={() => control.current?.pick(p.x*2-1,1-p.y*2,p.id)}>{p.name}</button>
      </div>)}
      {selected && <div className="sf-insight" role="status">
        <div><strong>{selected.name}</strong>{selected.note && <p>{selected.note}</p>}</div>
        <button title="Ampliar estrutura" aria-label="Ampliar estrutura" disabled={zoom >= 5} onClick={()=>control.current?.magnify(2)}><Plus/></button>
        <button aria-label="Fechar identificação" onClick={()=>control.current?.clearSelection()}><X/></button>
      </div>}
    </div>}
    {failed && <div className="sf-error" role="alert">Não foi possível carregar a próxima escala.
      <button onClick={() => reload(n => n + 1)}>Tentar novamente</button>
      <button onClick={onExit}>Voltar ao atlas</button>
    </div>}
    {!travelling && <div className="ia-bottom sf-controls">
      <button onClick={end} aria-label="Voltar ao atlas"><ArrowLeft/><span>Atlas</span></button>
      <button className="sf-play" onClick={() => control.current?.play()} disabled={failed}>
        {playing ? <Pause/> : atEnd ? <RotateCcw/> : <Play/>}
        {playing ? "Pausar" : atEnd ? "Repetir" : "Percorrer"}
      </button>
      <div className="sf-track">
        <input ref={range} type="range" min="0" max={lastScale} step=".01" defaultValue="0"
          aria-label="Zoom contínuo" onChange={e => control.current?.seek(e.currentTarget.valueAsNumber, false)}/>
        <div>{zoomLevels.map(({ label }, index) =>
          <button key={label} aria-current={level === index ? "step" : undefined}
            onClick={() => control.current?.seek(index, false)}>{label}</button>)}</div>
      </div>
      <button disabled={!level} onClick={() => navigate(zoomHref(step.id, organ))}>Estudar peça<ArrowUpRight/></button>
    </div>}
  </>;
}
