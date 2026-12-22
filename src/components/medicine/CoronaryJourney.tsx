import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Crosshair, Eye, Pause, Play, RotateCcw } from "lucide-react";
import { chapters, coronaryDuration, describeCoronary, flowStage, territories } from "./coronaryPath";
import { capillaryCount } from "./coronaryBed";
import type { createFlight } from "./scaleFlight";
import "./coronary-journey.css";

type Flight = ReturnType<typeof createFlight>;

export function CoronaryJourney({ flight, start, leave }: { flight: Flight; start: number; leave: () => void }) {
  const [route, setRoute] = useState(start);
  const [lane, setLane] = useState(0);
  const [inside, setInside] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const slider = useRef<HTMLInputElement>(null);
  const reduced = useRef(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    setInside(false); setSpeed(1); setLane(0);
    let tick = -1;
    flight.startCircuit(route,!reduced.current,(position,active) => {
      const frame=Math.floor(position*1000);
      if (frame!==tick) {
        tick=frame;
        setT(position);
        if (slider.current) {
          slider.current.value=String(position);
          slider.current.style.setProperty("--travel",position*100+"%");
        }
      }
      setPlaying(active);
    });
    return () => flight.finishCircuit();
  }, [flight,route]);
  useEffect(() => {
    const key=(e:KeyboardEvent)=>{
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLButtonElement) return;
      if (e.code==="Space") { e.preventDefault(); flight.resume(); }
    };
    window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  },[flight]);
  const [name,note]=describeCoronary(route,t);
  const micro=t>=.22 && t<.78;
  const section=flowStage(t);
  const stamp=(x:number)=>"0:"+String(Math.floor(x*coronaryDuration)).padStart(2,"0");
  return <>
    <div className="sf-overlay cj-overlay">
      <div className="cj-caption">
        <small>{micro ? "Microcirculação · modelo didático" : "Circulação coronária"}</small>
        <strong>{name}</strong>
        <p>{note}</p>
      </div>
      <div className="cj-view">
        <select aria-label="Trajeto coronário" value={route} onChange={e=>setRoute(Number(e.target.value))}>
          {territories.map(({name},i)=><option key={name} value={i}>{name}</option>)}
        </select>
        <select aria-label="Escolher capilar" title="Troque o trajeto a partir da bifurcação arterial" value={lane} onChange={e=>{
          const next=Number(e.target.value); setLane(next); flight.chooseCapillary(next);
        }}>
          {Array.from({length:capillaryCount},(_,n)=><option key={n} value={n}>Capilar {n+1} de {capillaryCount}</option>)}
        </select>
        <div>
          <button onClick={()=>{flight.lumen(!inside);setInside(!inside);}} aria-pressed={inside}>
            <Eye/>{inside ? "Ver por fora" : "Por dentro"}
          </button>
          <button onClick={()=>flight.centerVessel()} aria-label="Centralizar hemácia"><Crosshair/></button>
        </div>
      </div>
      <div className="cj-legend">
        <span><i/>Hemácia em foco</span>
        {section===2 && <span><i/>Oxigênio</span>}
        <span>{section<2 ? "Ida arterial" : section===2 ? "Troca gasosa" : "Retorno venoso"}</span>
      </div>
      <div className="cj-footer">
        <span>Escala e tempo ilustrativos · hemácias ampliadas</span>
        <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC11096616/" target="_blank" rel="noreferrer">Referência ↗</a>
      </div>
    </div>
    <div className="ia-bottom sf-controls cj-controls">
      <button onClick={leave} aria-label="Voltar ao coração"><ArrowLeft/><span>Coração</span></button>
      <button className="sf-play" onClick={()=>flight.resume()} aria-label={playing?"Pausar percurso":t===1?"Repetir percurso":"Iniciar percurso"}>
        {playing ? <Pause/> : t===1 ? <RotateCcw/> : <Play/>}
        {playing ? "Pausar" : t===1 ? "Repetir" : "Seguir"}
      </button>
      <div className="sf-track">
        <input ref={slider} type="range" min="0" max="1" step=".0001" defaultValue="0" aria-label="Percurso da hemácia"
          aria-valuetext={name} onChange={e=>flight.travel(e.currentTarget.valueAsNumber,true)}/>
        <div>{chapters.map(([title,mark],i)=><button key={title} onClick={()=>flight.travel(mark)}
          aria-current={section===i ? "step":undefined}>{title}</button>)}</div>
      </div>
      <output>{stamp(t)} / {stamp(1)}</output>
      <select value={speed} aria-label="Velocidade do percurso" onChange={e=>{
        const k=Number(e.target.value); flight.speed(k);setSpeed(k);
      }}>{[.25,.5,1,1.5,2].map(k=><option key={k} value={k}>{k.toLocaleString("pt-BR")}×</option>)}</select>
    </div>
  </>;
}
