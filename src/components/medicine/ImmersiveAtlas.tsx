import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Microscope, BookOpen, Check, ChevronRight, CircleHelp, Eye, EyeOff, Focus, Layers, Maximize, Minimize, Minus, MousePointer2, Orbit, Pause, Plus, RotateCcw, Search, Undo2, X, HeartPulse, MoveHorizontal, Play } from "lucide-react";
import { createAtlas } from "./atlasRenderer";
import { challenges, emptyStack, layers, matches, peel, regionPhrase, views, type LayerId, type Part, type Region, type Stack } from "./atlasLayers";
import { ZoomLadder } from "./ZoomLadder";
import { inOrgan, isOrganKey, organForPart, organKeys, organLayer, zoomHref, zoomOrgans, type OrganKey } from "./zoomPath";
import type { PathologyOrganId } from "@/lib/medicalPathology";
import { lumenForPart, lumenHref, lumenRoutes } from "./lumenRoutes";
import { journeyHref, journeyIds, journeys } from "./lumenJourneys";
import { atlasCoverageByLayer, medicalSources } from "@/lib/medicineData";
import "./immersive-atlas.css";

type Engine = ReturnType<typeof createAtlas>;
type Translate = Parameters<typeof createAtlas>[1]["translate"];
const presets = ["Pele", "Músculos", "Esqueleto", "Vísceras"];
const regions = Object.keys(views) as Region[];
const startDepth = 1.5;
const label = (layer:LayerId) => layers.find(l=>l.id===layer)?.label;
const side = ["Frente","Perfil esquerdo","Costas","Perfil direito"];
const AtlasPathology = lazy(() => import("./AtlasPathology"));

const pathologyFor: Record<OrganKey, PathologyOrganId> = { heart:"heart", lungs:"lungs", brain:"brain", liver:"liver", kidneys:"kidney" };
const organOfPathology: Record<PathologyOrganId, OrganKey> = { heart:"heart", lungs:"lungs", brain:"brain", liver:"liver", kidney:"kidneys" };
const organByName: Record<string, OrganKey> = { "Coração":"heart", "Pulmões":"lungs", "Encéfalo":"brain", "Cérebro":"brain", "Fígado":"liver", "Rins":"kidneys" };
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function ImmersiveAtlas({ translate, focus: focusName }: { translate: Translate; focus?: string }) {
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
  // Só a região escolhida, com as peças afastadas do centro (0 = juntas).
  const [only,setOnly] = useState(false);
  const [spread,setSpread] = useState(0);
  const [panel,setPanel] = useState<"layers"|"search"|"organs"|null>(()=>window.innerWidth>820 ? "layers" : null);
  const [query,setQuery] = useState("");
  const [full,setFull] = useState(false);
  const [quiz,setQuiz] = useState<number|null>(null);
  const [guess,setGuess] = useState<Part|null>(null);
  const [score,setScore] = useState(0);
  const [attempts,setAttempts] = useState(0);
  const [organView,setOrganView] = useState<OrganKey|null>(null);
  const [moving,setMoving] = useState(false);
  // `?patologia=` abre o painel de patologia direto (endereço antigo da tela de Patologia e revisão de erros).
  const [pathology,setPathology] = useState<PathologyOrganId|null>(()=>{
    const wanted = params.get("patologia");
    return (["lungs","heart","liver","kidney","brain"] as const).find(id=>id===wanted) ?? null;
  });
  const beforeOrgan = useRef<{stack:Stack; depth:number|null}>();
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
  useEffect(()=>{ api.current?.region(only && !solo && !organView ? region : null, spread); },[only,region,spread,solo,organView]);
  useEffect(()=>{ api.current?.rotate(spin); },[spin]);
  const organIds = useMemo(()=>organView ? catalog.filter(p=>inOrgan(organView,p.raw)).map(p=>p.id) : null,[catalog,organView]);
  useEffect(()=>{
    if (!organIds) { api.current?.organ(null,false); return; }
    // Só enquadra de novo enquanto os arquivos do órgão ainda chegam.
    if (organIds.length) api.current?.organ(organIds,true);
  },[organIds]);
  useEffect(()=>{ api.current?.move(moving && organView && !pathology ? (organView==="heart" ? "heart" : "lung") : null); },[moving,organView,organIds,pathology]);
  // Coração isolado com aspecto de peça real; o resto do atlas mantém as cores de estudo.
  const heartReady = organView==="heart" && (organIds?.length ?? 0) > 20;
  useEffect(()=>{ api.current?.look(heartReady); },[heartReady,organIds]);
  // Patologia: o órgão sadio fica isolado no atlas e a cópia doente aparece ao lado dele.
  useEffect(()=>{ if (pathology && organView!==organOfPathology[pathology]) showOrgan(organOfPathology[pathology]); },[pathology]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{ api.current?.pathology(pathology && organView===organOfPathology[pathology] && organIds?.length ? pathology : null); },[pathology,organView,organIds]);
  // Vindo do laboratório (`?orgao=`) ou do atlas 2D (`focus`), o atlas abre já no órgão ou na estrutura.
  const arrived = useRef(false);
  useEffect(()=>{
    if (arrived.current) return;
    const key = isOrganKey(organParam) ? organParam : focusName ? organByName[focusName] : undefined;
    if (key) { arrived.current = true; showOrgan(key); return; }
    if (!focusName || !catalog.length) return;
    const wanted = plain(focusName);
    const match = catalog.find(p=>plain(p.title)===wanted) ?? catalog.find(p=>plain(p.title).startsWith(wanted));
    arrived.current = true;
    if (match) { setStack(s=>({...s,[match.layer]:1})); setPart(match); api.current?.fit(match.id); }
    else { setQuery(focusName); setPanel("search"); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[catalog,organParam,focusName]);
  function showOrgan(key:OrganKey) {
    if (!organView) beforeOrgan.current = {stack,depth};
    setOrganView(key); setMoving(false); setPart(null); setSolo(false); setSpin(false); setHidden([]);
    setStack(s=>({...s,[organLayer[key]]:1}));
    if (key==="kidneys") api.current?.need("supplement");
    if (window.innerWidth<=820) setPanel(null);
  }
  function closeOrgan() {
    if (!organView) return;
    setOrganView(null); setMoving(false); setPathology(null);
    const before = beforeOrgan.current;
    if (before) { setStack(before.stack); setDepth(before.depth); }
    api.current?.frame(region);
  }
  function clearSelection() {
    if (solo && organIds?.length) api.current?.organ(organIds,true);
    else if (solo) api.current?.frame(region);
    setSolo(false); setPart(null);
  }
  function compose(next:Stack, value:number|null=null) {
    if (organView) { setOrganView(null); setMoving(false); }
    setStack(next); setDepth(value); clearSelection();
  }
  function focus(next:Region) {
    if (organView) { setOrganView(null); setMoving(false); }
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
    setMoving(false);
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
  // Peças do modelo por camada: o lado direito e o esquerdo são peças diferentes, mas o mesmo nome.
  const tally = useMemo(()=>layers.map(l=>{const parts=catalog.filter(p=>p.layer===l.id);return {layer:l,pieces:parts.length,names:new Set(parts.map(p=>p.raw.replace(/[.](l|r)$/i,"").trim())).size}}).filter(t=>t.pieces>0),[catalog]);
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
          <button aria-label="Ver o corpo em movimento" title="Corpo em ação: os sistemas funcionando" onClick={()=>navigate("?sistema=heart")}><Play/><span>Em movimento</span></button>
        </>}
        <button aria-pressed={!!task} aria-label={task ? "Sair do teste":"Teste prático"} onClick={()=>{if(task)reset();else{setScore(0);setAttempts(0);startQuiz(0);}}}><CircleHelp/><span>{task?"Sair do teste":"Teste prático"}</span></button>
      </nav>
      {document.fullscreenEnabled && <button className="ia-full" aria-label={full?"Sair da tela cheia":"Tela cheia"} onClick={()=>{if(full)void document.exitFullscreen();else void lab.current?.requestFullscreen().catch(()=>{});}}>{full?<Minimize/>:<Maximize/>}</button>}
    </header>
    <div className="ia-scene">
      <canvas ref={canvas} aria-label="Modelo tridimensional. Arraste para girar, use a roda ou pinça para ampliar." />
      <div className="ia-regions">{regions.map(r=><button key={r} aria-pressed={region===r && !solo && !organView} onClick={()=>{setSpread(0);focus(r);}}>{r}</button>)}</div>
      {!solo && !organView && region!=="Corpo" && <div className="ia-region-tools">
        <button aria-pressed={only} onClick={()=>{setOnly(!only);if(only)setSpread(0);}}>{only?"Mostrar o corpo todo":"Ver só "+regionPhrase[region]}</button>
        <label>Separar peças<input type="range" min={0} max={1} step={0.01} value={spread} aria-label={"Separar as peças: "+region} onChange={e=>{setOnly(true);setSpread(Number(e.target.value));}}/></label>
      </div>}
      {panel && !task && <aside className="ia-panel">
        <div className="ia-line"><strong>{panel==="layers"?"Camadas":panel==="search"?"Estruturas":"Estudo de órgãos"}</strong>
          <button aria-label="Fechar painel" onClick={()=>setPanel(null)}><X/></button></div>
        {panel==="layers" && <>
          <p>Use o olho para combinar. Toque no nome para ver apenas um sistema.</p>
          {layers.map(l=><div key={l.id} className="ia-layer" data-on={!!stack[l.id]}>
            <button title={"Somente "+l.label} onClick={()=>setLayer(l.id,true)}><i style={{background:l.tint}}/>{l.label}</button>
            <button aria-label={(stack[l.id]?"Ocultar ":"Mostrar ")+l.label} disabled={!!stack[l.id] && count===1} onClick={()=>setLayer(l.id,false)}>{stack[l.id]?<Eye/>:<EyeOff/>}</button>
          </div>)}
          <label className="ia-cover"><input type="checkbox" checked={coverings} disabled={!stack.muscular && !stack.organs} onChange={e=>{clearSelection();setCoverings(e.target.checked);}}/> Fáscias, pleura e omentos</label>
          <div className="ia-line ia-undo"><button disabled={!hidden.length} onClick={()=>{clearSelection();setHidden(hidden.slice(0,-1));}}><Undo2/>Desfazer {hidden.length || ""}</button>
            <button onClick={reset}><RotateCcw/>Início</button></div>
          <button className="ia-move" onClick={()=>navigate("?sistema=heart")}><Play/>Ver o corpo em movimento</button>
        </>}
        {panel==="search" && <>
          <input autoFocus type="search" placeholder="Nome em português ou inglês" aria-label="Nome da estrutura" value={query} onChange={e=>setQuery(e.target.value)}/>
          <p>{found.length} {query.trim()?"resultados":"peças do modelo 3D"} nas camadas carregadas. Ative outras para ampliar a busca.</p>
          {!query.trim() && <details className="ia-tally"><summary>O que esse número significa</summary>
            <p>É a quantidade de peças do modelo, não de estruturas do corpo. Os lados direito e esquerdo contam separados, e uma estrutura pode vir em mais de uma peça.</p>
            {tally.map(t=>{const ref=atlasCoverageByLayer[t.layer.id];return <div key={t.layer.id}>
              <strong>{t.layer.label}: {t.pieces} peças · {t.names} nomes</strong>
              <span>{ref.humanReference}{" "}{ref.sourceIds.slice(0,1).map(id=>medicalSources[id]&&<a key={id} href={medicalSources[id].url} target="_blank" rel="noreferrer">Fonte ↗</a>)}</span>
              {t.layer.id==="skeletal"&&<span>No modelo, o esqueleto inclui 28 dentes e 31 cartilagens (como as costais e as da laringe), que não são ossos.</span>}
            </div>})}
          </details>}
          <div className="ia-results">{found.map(p=><button key={p.id} onClick={()=>isolate(p)}>{p.title}<small>{label(p.layer)}</small></button>)}</div>
        </>}
        {panel==="organs" && <>
          <p>Toque num órgão para vê-lo sozinho, aqui mesmo. Gire, selecione as partes e veja em movimento.</p>
          {organKeys.map(key=><button className="ia-organ" key={key} aria-pressed={organView===key} onClick={()=>showOrgan(key)}>{zoomOrgans[key].name}<ChevronRight/></button>)}
          <button className="ia-organ" onClick={()=>setPathology(organView ? pathologyFor[organView] : "lungs")}>Patologia · sadio ao lado do doente<ChevronRight/></button>
          <details className="ia-more">
            <summary>Por dentro · percorra a luz dos órgãos</summary>
            {journeyIds.map(j=><button className="ia-organ ia-trip" key={j} onClick={()=>navigate(journeyHref(j))}>{journeys[j].title}<ChevronRight/></button>)}
            {(["via-aerea","alveolos","coracao-direito","coracao-esquerdo","ventriculos","boca-faringe","esofago-estomago","vias-biliares","intestino-delgado","intestino-grosso","rim","ureter","uretra-masculina","uretra-feminina"] as const).map(r=><button className="ia-organ" key={r} onClick={()=>navigate(lumenHref(r))}>{lumenRoutes[r].title}<ChevronRight/></button>)}
          </details>
          <button className="ia-organ" onClick={()=>navigate("?lab=heart")}><Microscope/>Laboratório · tecido, célula e molécula<ChevronRight/></button>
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
      {!task && !part && organView && <aside className="ia-info">
        <div className="ia-line"><small>Órgão isolado</small><button aria-label="Voltar ao corpo" onClick={closeOrgan}><X/></button></div>
        <h2>{zoomOrgans[organView].name}</h2>
        <div className="ia-organ-info">
          <p>{zoomOrgans[organView].function}</p>
          {medicalSources[zoomOrgans[organView].sourceId] && <a href={medicalSources[zoomOrgans[organView].sourceId].url} target="_blank" rel="noreferrer">{medicalSources[zoomOrgans[organView].sourceId].organization} · {medicalSources[zoomOrgans[organView].sourceId].title}</a>}
          {(organView==="heart" || organView==="lungs") && <button className="ia-enter" aria-pressed={moving} onClick={()=>setMoving(!moving)}>
            {moving ? "Parar o movimento" : organView==="heart" ? "Ver o coração em movimento" : "Ver o pulmão em movimento"}{moving ? <Pause/> : <Play/>}
          </button>}
          {moving && <p className="ia-move-note">{organView==="heart"
            ? "Ritmo de repouso, 75 batimentos por minuto. Primeiro os átrios se contraem e completam o enchimento; logo depois os ventrículos se contraem e ejetam o sangue."
            : "Ritmo de repouso, 12 respirações por minuto. Na inspiração os lobos se expandem; na expiração, mais longa e passiva, voltam ao volume inicial."}</p>}
        </div>
        <div className="ia-actions">
          <button onClick={()=>setPathology(pathologyFor[organView])}>Ver com doença</button>
          <button onClick={()=>navigate(zoomHref("orgao",organView))}>Entrar {zoomOrgans[organView].inside}</button>
          <button onClick={closeOrgan}>Voltar ao corpo</button>
        </div>
      </aside>}
      {!task && part && <aside className="ia-info">
        <div className="ia-line"><small>{label(part.layer)} · {solo?"Isolado":"Seleção"}</small><button aria-label="Limpar seleção" onClick={clearSelection}><X/></button></div>
        <h2>{part.title}</h2><p>{part.raw}</p>
        {organInfo && <div className="ia-organ-info">
          <small>Parte de: {organInfo.name}</small>
          <p>{organInfo.function}</p>
          {organSource && <a href={organSource.url} target="_blank" rel="noreferrer">{organSource.organization} · {organSource.title}</a>}
          {organView!==partOrgan && <button className="ia-enter" onClick={()=>showOrgan(partOrgan!)}>Isolar o órgão · {organInfo.name} <ChevronRight/></button>}
        </div>}
        {eyePart && <button className="ia-enter ia-inside" onClick={()=>navigate("?lab=eye")}>Abrir o olho em corte <ChevronRight/></button>}
        {inside && <button className="ia-enter ia-inside" onClick={()=>navigate(lumenHref(inside.route,inside.trecho))}>Ver por dentro · {lumenRoutes[inside.route].short} <ChevronRight/></button>}
        <div className="ia-actions">
          <button onClick={()=>{if(solo)clearSelection();else isolate(part);}}><Focus/>{solo?(organView?"Voltar ao órgão":"Voltar ao corpo"):"Isolar"}</button>
          {!solo && <button onClick={()=>api.current?.fit(part.id)}>Ampliar</button>}
          {!solo && <button onClick={()=>{setHidden([...hidden,part.id]);setPart(null);}}><EyeOff/>Ocultar</button>}
        </div>
      </aside>}
      <div className="ia-views">{side.map((name,i)=><button key={name} onClick={()=>{setSpin(false);api.current?.turn(i);}}>{name}</button>)}</div>
      {pathology && <Suspense fallback={null}><AtlasPathology organ={pathology} choose={setPathology} close={()=>setPathology(null)}/></Suspense>}
      {!task && !part && !organView && <div className="ia-hint"><MousePointer2/> Arraste para girar · toque para selecionar</div>}
      <a className="ia-credit" href="/medicine/models/ATTRIBUTION.md" target="_blank" rel="noreferrer">Z-Anatomy · CC BY-SA 4.0</a>
    </div>
    {task ? <div className="ia-bottom ia-test" aria-live="polite">
      <div><small>Identificação · {quiz!+1}/{challenges.length}</small><strong>Encontre no modelo: {task.name}</strong></div>
      <div>{guess && (correct ? <span><Check/> Acertou!</span> : <span>{guess.title} · Tente novamente</span>)}<small>Primeira tentativa · {score}/{attempts}</small></div>
      <button onClick={()=>quiz!+1===challenges.length ? reset() : startQuiz(quiz!+1)}>{quiz!+1===challenges.length?"Concluir":correct?"Próxima":"Pular"}<ChevronRight/></button>
    </div> : <div className="ia-bottom">
      <div className="ia-depth"><small><MoveHorizontal/> Revelar camadas</small><strong>{solo?"Estrutura isolada":organView?"Órgão isolado · "+zoomOrgans[organView].name:active}</strong></div>
      <div className="ia-range">
        <input aria-label="Profundidade da dissecção" type="range" min={0} max={3} step={.01} value={depth ?? 0}
          onChange={e=>{const value=Number(e.target.value); compose(peel(value),value);}}
          style={{"--depth":(depth??0)/3*100+"%"} as React.CSSProperties}/>
        <div>{presets.map((p,i)=><button key={p} aria-pressed={depth===i && !solo && !organView} onClick={()=>compose(peel(i),i)}>{p}</button>)}</div>
      </div>
      <button className="ia-reset" aria-label="Restaurar modelo" onClick={reset}><RotateCcw/> Restaurar</button>
    </div>}
  </div>;
}
