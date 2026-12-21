import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Microscope, BookOpen, Check, ChevronRight, CircleHelp, Eye, EyeOff, Focus, Layers, Maximize, Minimize, Minus, MousePointer2, Orbit, Pause, Plus, RotateCcw, Search, Undo2, X, HeartPulse, MoveHorizontal } from "lucide-react";
import { createAtlas } from "./atlasRenderer";
import { challenges, emptyStack, layers, matches, peel, views, type LayerId, type Part, type Region, type Stack } from "./atlasLayers";
import { ZoomLadder } from "./ZoomLadder";
import { isOrganKey, organForPart, organKeys, zoomHref, zoomOrgans } from "./zoomPath";
import { lumenForPart, lumenHref, lumenRoutes } from "./lumenRoutes";
import { medicalSources } from "@/lib/medicineData";
import "./immersive-atlas.css";

type Engine = ReturnType<typeof createAtlas>;
type Translate = Parameters<typeof createAtlas>[1]["translate"];
const presets = ["Pele", "Músculos", "Esqueleto", "Vísceras"];
const regions = Object.keys(views) as Region[];
const startDepth = 1.5;
const label = (layer:LayerId) => layers.find(l=>l.id===layer)?.label;
const side = ["Frente","Perfil esquerdo","Costas","Perfil direito"];

export function ImmersiveAtlas({ translate, studio }: { translate: Translate; studio:(id?:string)=>void }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const organParam = params.get("orgao");
  const canvas = useRef<HTMLCanvasElement>(null);
  const lab = useRef<HTMLDivElement>(null);
  const api = useRef<Engine>();
  const [catalog,setCatalog] = useState<Part[]>([]);
  const [pending,setPending] = useState(1);
  const [failed,setFailed] = useState<string[]>([]);
  const [lost,setLost] = useState(false);
  const [depth,setDepth] = useState<number | null>(startDepth);
  const [stack,setStack] = useState<Stack>(()=>peel(startDepth));
  const [coverings,setCoverings] = useState(false);
  const [hidden,setHidden] = useState<string[]>([]);
  const [part,setPart] = useState<Part|null>(null);
  const [solo,setSolo] = useState(false);
  const [spin,setSpin] = useState(false);
  const [region,setRegion] = useState<Region>("Tronco");
  const [panel,setPanel] = useState<"layers"|"search"|"organs"|null>(()=>window.innerWidth>820 ? "layers" : null);
  const [query,setQuery] = useState("");
  const [full,setFull] = useState(false);
  const [quiz,setQuiz] = useState<number|null>(null);
  const [guess,setGuess] = useState<Part|null>(null);
  const [score,setScore] = useState(0);
  const [attempts,setAttempts] = useState(0);
  const task = quiz===null ? null : challenges[quiz];
  const partOrgan = part ? organForPart(part.raw) : undefined;
  const organ = partOrgan ?? (isOrganKey(organParam) ? organParam : undefined);
  const organInfo = partOrgan ? zoomOrgans[partOrgan] : undefined;
  const organSource = organInfo ? medicalSources[organInfo.sourceId] : undefined;
  const inside = part ? lumenForPart(part.title + " " + part.id) : undefined;
  // Globo ocular e o que fica dentro dele abrem o olho em corte; músculos e ossos da órbita, não.
  const eyePart = !!part && /eyeball|bulbo do olho|globo ocular|\bcornea\b|córnea|\blens\b|cristalino|\biris\b|íris|retina|sclera|esclera|choroid|coroide|ciliary body|corpo ciliar|vitreous|vítreo|optic nerve|nervo óptico/i.test(part.title + " " + part.id + " " + part.raw);
  const correct = !!(task && guess && task.pattern.test(guess.raw));
  const picker = useRef<(p:Part|null)=>void>(()=>{});
  picker.current = p => {
    if (task) {
      if (!p || correct) return;
      setGuess(p);
      if (!guess) {
        setAttempts(n=>n+1);
        if (task.pattern.test(p.raw)) setScore(n=>n+1);
      }
    } else {
      if (!p && solo) return;
      setPart(p);
      if (p && window.innerWidth<=820) setPanel(null);
    }
  };
  useEffect(()=>{
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const fullscreen = () => setFull(document.fullscreenElement===lab.current);
    document.addEventListener("fullscreenchange",fullscreen);
    try {
      api.current = createAtlas(canvas.current!,{
        translate, catalog:setCatalog, pick:p=>picker.current(p),
        lost:()=>setLost(true), status:(count,errors)=>{setPending(count); setFailed(errors);},
      });
    } catch (error) { console.error(error); setLost(true); }
    return ()=>{
      document.body.style.overflow = before;
      document.removeEventListener("fullscreenchange",fullscreen);
      api.current?.dispose();
    };
  },[translate]);
  useEffect(()=>{ api.current?.show(stack,(guess ?? part)?.id ?? "",solo,hidden,coverings); },[stack,part,solo,hidden,guess,coverings]);
  useEffect(()=>{ api.current?.rotate(spin); },[spin]);
  const returned = useRef(false);
  useEffect(()=>{
    if (returned.current || !isOrganKey(organParam) || !catalog.length) return;
    const viscera = peel(3);
    const target = zoomOrgans[organParam];
    const visible = catalog.filter(p=>viscera[p.layer]>0 && target.match.test(p.raw));
    const match = visible.find(p=>target.landmark.test(p.raw)) ?? visible[0];
    if (!match) return;
    returned.current = true;
    setStack(viscera); setDepth(3); setSolo(false);
    setPart(match);
  },[catalog,organParam]);
  function clearSelection() {
    if (solo) api.current?.frame(region);
    setSolo(false); setPart(null);
  }
  function compose(next:Stack, value:number|null=null) {
    setStack(next); setDepth(value); clearSelection();
  }
  function focus(next:Region) {
    setRegion(next); setPart(null); setSolo(false); setSpin(false);
    api.current?.frame(next);
  }
  function reset() {
    setCoverings(false); setHidden([]); setQuiz(null); setGuess(null); focus("Tronco");
    compose(peel(startDepth),startDepth);
  }
  function startQuiz(index:number) {
    setQuiz(index); setGuess(null); setPanel(null); setHidden([]);
    compose({...emptyStack,skeletal:1});
    focus(challenges[index].region);
  }
  function isolate(p:Part) {
    setPart(p); setSolo(true); setSpin(false); api.current?.fit(p.id);
    setPanel(null);
  }
  function choosePanel(next:typeof panel) {
    if (window.innerWidth<=820) clearSelection();
    setPanel(next===panel ? null : next);
  }
  function setLayer(id:LayerId, individual:boolean) {
    const next = individual ? {...emptyStack,[id]:1} : {...stack,[id]:stack[id] ? 0 : 1};
    if (!Object.values(next).some(Boolean)) return;
    compose(next);
  }
  const found = useMemo(()=>catalog.filter(p=>matches(p,query)).sort((a,b)=>a.title.localeCompare(b.title,"pt-BR")),[catalog,query]);
  const count = layers.filter(l=>stack[l.id]>0).length;
  const active = depth===null ? (count===1 ? label(layers.find(l=>stack[l.id])!.id) : "Combinação manual") : Number.isInteger(depth) ? presets[depth] :
    presets[Math.floor(depth)] + " → " + presets[Math.ceil(depth)];
  const ready = !lost && !pending && !failed.length;
  return <div className="ia-lab" ref={lab} aria-label="Atlas 3D imersivo">
    <header className="ia-top">
      <button aria-label="Voltar à Medicina" title="Voltar à Medicina" onClick={()=>navigate("/medicina")}><ArrowLeft/></button>
      <div className="ia-brand"><HeartPulse/><span>Flora <em>Atlas</em></span></div>
      {!task && <ZoomLadder current="corpo" organ={organ} compact />}
      <nav aria-label="Ferramentas do atlas">
        {!task && <>
          <button aria-pressed={panel==="layers"} aria-label="Camadas" onClick={()=>choosePanel("layers")}><Layers/><span>Camadas</span></button>
          <button aria-pressed={panel==="search"} aria-label="Buscar estrutura" onClick={()=>choosePanel("search")}><Search/><span>Buscar</span></button>
          <button aria-pressed={panel==="organs"} aria-label="Estudar órgãos" onClick={()=>choosePanel("organs")}><BookOpen/><span>Órgãos</span></button>
        </>}
        <button aria-pressed={!!task} aria-label={task ? "Sair do teste":"Teste prático"} onClick={()=>{if(task)reset();else{setScore(0);setAttempts(0);startQuiz(0);}}}><CircleHelp/><span>{task?"Sair do teste":"Teste prático"}</span></button>
      </nav>
      <button className="ia-advanced" onClick={()=>studio()}>Estúdio <ChevronRight/></button>
      {document.fullscreenEnabled && <button className="ia-full" aria-label={full?"Sair da tela cheia":"Tela cheia"} onClick={()=>{if(full)void document.exitFullscreen();else void lab.current?.requestFullscreen().catch(()=>{});}}>{full?<Minimize/>:<Maximize/>}</button>}
    </header>
    <div className="ia-scene">
      <canvas ref={canvas} aria-label="Modelo tridimensional. Arraste para girar, use a roda ou pinça para ampliar." />
      <div className="ia-regions">{regions.map(r=><button key={r} aria-pressed={region===r && !solo} onClick={()=>focus(r)}>{r}</button>)}</div>
      {panel && !task && <aside className="ia-panel">
        <div className="ia-line"><strong>{panel==="layers"?"Camadas":panel==="search"?"Estruturas":"Estudo de órgãos"}</strong>
          <button aria-label="Fechar painel" onClick={()=>setPanel(null)}><X/></button></div>
        {panel==="layers" && <>
          <button className="ia-organ" onClick={()=>navigate("?sistema=viagem")}>Viajar pelo sangue<ChevronRight/></button>
          <button className="ia-organ" onClick={()=>navigate("?sistema=gut")}>Corpo em ação · 12 sistemas<ChevronRight/></button>
          <p>Use o olho para combinar. Toque no nome para ver apenas um sistema.</p>
          {layers.map(l=><div key={l.id} className="ia-layer" data-on={!!stack[l.id]}>
            <button title={"Somente "+l.label} onClick={()=>setLayer(l.id,true)}><i style={{background:l.tint}}/>{l.label}</button>
            <button aria-label={(stack[l.id]?"Ocultar ":"Mostrar ")+l.label} disabled={!!stack[l.id] && count===1} onClick={()=>setLayer(l.id,false)}>{stack[l.id]?<Eye/>:<EyeOff/>}</button>
          </div>)}
          <label className="ia-cover"><input type="checkbox" checked={coverings} disabled={!stack.muscular && !stack.organs} onChange={e=>{clearSelection();setCoverings(e.target.checked);}}/> Fáscias, pleura e omentos</label>
          <div className="ia-line ia-undo"><button disabled={!hidden.length} onClick={()=>{clearSelection();setHidden(hidden.slice(0,-1));}}><Undo2/>Desfazer {hidden.length || ""}</button>
            <button onClick={reset}><RotateCcw/>Início</button></div>
        </>}
        {panel==="search" && <>
          <input autoFocus type="search" placeholder="Nome em português ou inglês" aria-label="Nome da estrutura" value={query} onChange={e=>setQuery(e.target.value)}/>
          <p>{found.length} resultados nas camadas carregadas. Ative outras para ampliar a busca.</p>
          <div className="ia-results">{found.map(p=><button key={p.id} onClick={()=>isolate(p)}>{p.title}<small>{label(p.layer)}</small></button>)}</div>
        </>}
        {panel==="organs" && <>
          <button className="ia-organ" onClick={()=>navigate("?sistema=viagem")}>Viajar pelo sangue<ChevronRight/></button>
          <button className="ia-organ" onClick={()=>navigate("?sistema=gut")}>Corpo em ação · 12 sistemas<ChevronRight/></button>
          <button className="ia-organ" onClick={()=>navigate("?lab=heart&estudo=1")}>Estudo guiado em 3D<ChevronRight/></button>
          <button className="ia-organ" onClick={()=>navigate("?lab=skull")}>Regiões com setas e nomes<ChevronRight/></button>
          <button className="ia-organ" onClick={()=>navigate("?lab=heart")}>Explorar por dentro<ChevronRight/></button>
          <button className="ia-organ" onClick={()=>navigate("?lab=bacillus")}>Bactérias e moléculas<ChevronRight/></button>
          <button className="ia-organ" onClick={()=>navigate("?lab=eye")}>Olho em corte · foco e pupila<ChevronRight/></button>
          <p>Entre num órgão para isolar, separar as partes e ver o funcionamento. Depois desça até o tecido, a célula e a molécula.</p>
          {organKeys.map(key=><button className="ia-organ" key={key} onClick={()=>navigate(zoomHref("orgao",key))}>{zoomOrgans[key].name}<ChevronRight/></button>)}
          <p>Por dentro: percorra a luz dos órgãos como numa endoscopia, com a função ligada.</p>
          {(["via-aerea","alveolos","coracao-direito","coracao-esquerdo","ventriculos","vias-biliares","intestino-delgado","rim","ureter","uretra-masculina","uretra-feminina"] as const).map(r=><button className="ia-organ" key={r} onClick={()=>navigate(lumenHref(r))}>{lumenRoutes[r].title}<ChevronRight/></button>)}
          <button className="ia-organ" onClick={()=>navigate("?lab=male")}><Microscope/>Corpo inteiro no laboratório<ChevronRight/></button>
          <button className="ia-organ" onClick={()=>navigate("/medicina/anatomia/patologia")}>Comparar patologias<ChevronRight/></button>
        </>}
      </aside>}
      <div className="ia-tools">
        <button onClick={()=>api.current?.zoom(.78)} aria-label="Aproximar"><Plus/></button>
        <button onClick={()=>api.current?.zoom(1.28)} aria-label="Afastar"><Minus/></button>
        <button onClick={()=>setSpin(!spin)} aria-label={spin?"Pausar giro":"Girar automaticamente"} aria-pressed={spin}>{spin?<Pause/>:<Orbit/>}</button>
        <button onClick={()=>focus(region)} aria-label="Recentrar"><Focus/></button>
      </div>
      {!ready && <div role="status" className="ia-status">{lost ? <>O dispositivo não iniciou o WebGL 2.<button onClick={()=>navigate("/medicina/anatomia/atlas")}>Abrir atlas 2D</button></> :
        failed.length ? <>Falha ao carregar {failed.join(", ")}<button onClick={()=>api.current?.retry()}>Tentar novamente</button></> :
        <><i/>Preparando modelos 3D · {pending} {pending===1?"arquivo":"arquivos"}</>}</div>}
      {!task && part && <aside className="ia-info">
        <div className="ia-line"><small>{label(part.layer)} · {solo?"Isolado":"Seleção"}</small><button aria-label="Limpar seleção" onClick={clearSelection}><X/></button></div>
        <h2>{part.title}</h2><p>{part.raw}</p>
        {organInfo && <div className="ia-organ-info">
          <small>Parte de: {organInfo.name}</small>
          <p>{organInfo.function}</p>
          {organSource && <a href={organSource.url} target="_blank" rel="noreferrer">{organSource.organization} · {organSource.title}</a>}
          <button className="ia-enter" onClick={()=>navigate(zoomHref("orgao",partOrgan))}>Entrar {organInfo.inside} <ChevronRight/></button>
        </div>}
        {eyePart && <button className="ia-enter ia-inside" onClick={()=>navigate("?lab=eye")}>Abrir o olho em corte <ChevronRight/></button>}
        {inside && <button className="ia-enter ia-inside" onClick={()=>navigate(lumenHref(inside.route,inside.trecho))}>Ver por dentro · {lumenRoutes[inside.route].short} <ChevronRight/></button>}
        <div className="ia-actions">
          <button onClick={()=>{if(solo){setSolo(false);api.current?.frame(region);}else isolate(part);}}><Focus/>{solo?"Voltar ao corpo":"Isolar"}</button>
          {!solo && <button onClick={()=>api.current?.fit(part.id)}>Ampliar</button>}
          {!solo && <button onClick={()=>{setHidden([...hidden,part.id]);setPart(null);}}><EyeOff/>Ocultar</button>}
        </div>
      </aside>}
      <div className="ia-views">{side.map((name,i)=><button key={name} onClick={()=>{setSpin(false);api.current?.turn(i);}}>{name}</button>)}</div>
      {!task && !part && <div className="ia-hint"><MousePointer2/> Arraste para girar · toque para selecionar</div>}
      <a className="ia-credit" href="/medicine/models/ATTRIBUTION.md" target="_blank" rel="noreferrer">Z-Anatomy · CC BY-SA 4.0</a>
    </div>
    {task ? <div className="ia-bottom ia-test" aria-live="polite">
      <div><small>Identificação · {quiz!+1}/{challenges.length}</small><strong>Encontre no modelo: {task.name}</strong></div>
      <div>{guess && (correct ? <span><Check/> Acertou!</span> : <span>{guess.title} · Tente novamente</span>)}<small>Primeira tentativa · {score}/{attempts}</small></div>
      <button onClick={()=>quiz!+1===challenges.length ? reset() : startQuiz(quiz!+1)}>{quiz!+1===challenges.length?"Concluir":correct?"Próxima":"Pular"}<ChevronRight/></button>
    </div> : <div className="ia-bottom">
      <div className="ia-depth"><small><MoveHorizontal/> Revelar camadas</small><strong>{solo?"Estrutura isolada":active}</strong></div>
      <div className="ia-range">
        <input aria-label="Profundidade da dissecção" type="range" min={0} max={3} step={.01} value={depth ?? 0}
          onChange={e=>{const value=Number(e.target.value); compose(peel(value),value);}}
          style={{"--depth":(depth??0)/3*100+"%"} as React.CSSProperties}/>
        <div>{presets.map((p,i)=><button key={p} aria-pressed={depth===i && !solo} onClick={()=>compose(peel(i),i)}>{p}</button>)}</div>
      </div>
      <button className="ia-reset" aria-label="Restaurar modelo" onClick={reset}><RotateCcw/> Restaurar</button>
    </div>}
  </div>;
}
