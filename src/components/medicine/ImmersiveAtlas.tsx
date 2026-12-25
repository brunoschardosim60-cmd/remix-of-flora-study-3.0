import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Microscope, BookOpen, Check, ChevronRight, CircleHelp, Compass, Eye, EyeOff, Focus, Layers, Maximize, Minimize, Minus, MousePointer2, Orbit, Pause, Plus, RotateCcw, Search, Undo2, X, Heart, HeartPulse, MoveHorizontal, Play, Route, NotebookPen, Layers2 } from "lucide-react";
import { createAtlas } from "./atlasRenderer";
import { emptyStack, layers, peel, quizChallenges, quizTopics, regionPhrase, views, type LayerId, type Part, type QuizTopic, type Region, type Stack } from "./atlasLayers";
import { answerAtlasQuiz, createAtlasQuiz, currentAtlasQuizItem, isAtlasQuizDone, type AtlasQuizRound } from "./atlasQuiz";
import { ScaleExplorer, type Destination } from "./ScaleExplorer";
import { ZoomLadder } from "./ZoomLadder";
import { inOrgan, isOrganKey, organForPart, organKeys, organLayer, zoomHref, zoomLevels, zoomOrgans, type OrganKey, type ZoomLevel } from "./zoomPath";
import type { PathologyOrganId } from "@/lib/medicalPathology";
import { listedIds, lumenForPart, lumenHref, lumenRoutes } from "./lumenRoutes";
import { anatomyStructures, atlasCoverageByLayer, medicalSources } from "@/lib/medicineData";
import { motionTitle, useBodyMotion } from "./bodyMotion";
import type { Entry } from "./atlasFocus";
import type { DeepTarget } from "./DeepZoom";
import type { DeepFlight } from "./deepFlight";
import type { OuterOrgan } from "./outerSteps";
import { covered } from "./sceneRoom";
import "./immersive-atlas.css";
import "./deep-zoom.css";

type Engine = ReturnType<typeof createAtlas>;
type Translate = Parameters<typeof createAtlas>[1]["translate"];
const presets = ["Pele", "Músculos", "Esqueleto", "Órgãos"];
const regions = Object.keys(views) as Region[];
const startDepth = 1.5;
const label = (layer:LayerId) => layers.find(l=>l.id===layer)?.label;
const side = ["Frente","Perfil esquerdo","Costas","Perfil direito"];
const AtlasPathology = lazy(() => import("./AtlasPathology"));
const DeepZoom = lazy(() => import("./DeepZoom").then(m => ({ default: m.DeepZoom })));
const OuterTour = lazy(() => import("./OuterTour").then(m => ({ default: m.OuterTour })));
/** Órgãos com passeio por fora: ao serem escolhidos, abrem direto nele. */
const outerOrgans: Partial<Record<OrganKey,OuterOrgan>> = { heart:"heart", lungs:"lungs", kidneys:"kidneys" };
/** Depois de um passeio por fora, o convite para o próximo. */
const nextOuter: Record<OuterOrgan,{label:string;organ:OuterOrgan}> = { heart:{label:"Pulmões",organ:"lungs"}, lungs:{label:"Rins",organ:"kidneys"}, kidneys:{label:"Coração",organ:"heart"} };
const outerHint: Record<OuterOrgan,string> = { heart:"Por fora, com artérias e veias", lungs:"Por fora: lobos, brônquios e vasos", kidneys:"Por fora: vizinhos, vasos e urina" };
/** Por onde o zoom entra em cada órgão que não tem passeio próprio. */
const doorway: Partial<Record<OrganKey,DeepTarget>> = { kidneys:{layer:"organs",raw:"Kidney.r"}, liver:{layer:"organs",raw:"Liver"}, brain:{layer:"nervous",raw:"Precentral gyrus.r"} };
/** Barras que passam na frente do corpo; no celular, o cartão da peça também. */
const bars = ".ia-launch,.ia-views,.ia-info";
/** Quem já aproximou uma vez não precisa mais do aviso. */
const learned = "flora.atlas.zoom";
const knows = () => { try { return localStorage.getItem(learned)==="1"; } catch { return false; } };
/** Tela em que o painel cobriria o boneco: celular em pé ou deitado. */
const cramped = () => window.innerWidth <= 820 || window.innerHeight <= 480;
/** No celular em pé, o corpo inteiro abre sem cortar a cabeça no alto; no tablet segue no tronco. */
export function openingRegion(params: URLSearchParams, width: number): Region {
  return params.has("escala") || width <= 600 ? "Corpo" : "Tronco";
}
/** `?zoom=1` abre o zoom; `?zoom=vascular:Left ventricle&nivel=3` já vai até a peça e entra. */
function deepFrom(params: URLSearchParams): DeepTarget | null {
  const zoom = params.get("zoom");
  if (!zoom) return null;
  const layer = layers.find(l=>zoom.startsWith(l.id+":"))?.id;
  return layer ? { layer, raw: zoom.slice(layer.length+1), level: Math.min(6,Math.max(0,Number(params.get("nivel")) || 0)) } : {};
}

const pathologyFor: Record<OrganKey, PathologyOrganId> = { heart:"heart", lungs:"lungs", brain:"brain", liver:"liver", kidneys:"kidney" };
const organOfPathology: Record<PathologyOrganId, OrganKey> = { heart:"heart", lungs:"lungs", brain:"brain", liver:"liver", kidney:"kidneys" };
// Órgão em estudo → sistema que abre no modo em movimento.
const systemFor: Record<OrganKey, string> = { heart:"heart", lungs:"lung", kidneys:"kidney", liver:"liver", brain:"nerve" };
/** Nome inglês da peça no modelo, sem as marcas de lado e de arquivo. */
const english = (raw: string) => raw.replace(/[.](l|r|j)$/i,"").replace(/[*]/g,"").replace(/^[(](.*)[)]$/,"$1").replace(/\s+/g," ").trim();
const examples = ["batata da perna","3ª costela","nervo ciático","céu da boca"];
/** Na lista da busca cabem as primeiras; escrevendo mais, ela afina. */
const shown = 120;

export function ImmersiveAtlas({ translate, onLearningEvent, onSendToNotebook, onCreateCard }: {
  translate: Translate;
  onLearningEvent?: (event: { id: string; label: string; correct: boolean }) => void;
  onSendToNotebook?: (piece: { label: string; english: string; explanation?: string }) => void;
  onCreateCard?: (card: { title: string; layer: string; image?: string }) => void;
}) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const organParam = params.get("orgao");
  const canvas = useRef<HTMLCanvasElement>(null);
  const lab = useRef<HTMLDivElement>(null);
  const api = useRef<Engine>();
  const [catalog,setCatalog] = useState<Part[]>([]);
  const [pending,setPending] = useState(1);
  const [failed,setFailed] = useState<string[]>([]);
  const [lost,setLost] = useState(false);
  // Conta cada motor 3D criado: quem depende dele (o modo em movimento) refaz a cena quando ele troca.
  const [engineId,setEngineId] = useState(0);
  const [depth,setDepth] = useState<number | null>(startDepth);
  const [stack,setStack] = useState<Stack>(()=>peel(startDepth));
  const [coverings,setCoverings] = useState(false);
  const [hidden,setHidden] = useState<string[]>([]);
  const [part,setPart] = useState<Part|null>(null);
  const [solo,setSolo] = useState(false);
  const [spin,setSpin] = useState(false);
  const initialRegion = useRef<Region>(openingRegion(params, window.innerWidth));
  const [region,setRegion] = useState<Region>(initialRegion.current);
  // Só a região escolhida, com as peças afastadas do centro (0 = juntas).
  const [only,setOnly] = useState(false);
  const [spread,setSpread] = useState(0);
  const [panel,setPanel] = useState<"layers"|"search"|"organs"|"inside"|null>(()=>cramped() ? null : "layers");
  const [query,setQuery] = useState("");
  // Lista de todas as peças do boneco, para a busca achar também o que ainda não foi baixado.
  const [index,setIndex] = useState<{entries:Entry[]; search:(entries:Entry[],query:string)=>Entry[]}|null>(null);
  // Peça pedida pela busca ou pelo atlas 2D: a camada liga sozinha e a peça abre quando o modelo chega.
  const [wanted,setWanted] = useState<{layer:LayerId; raw:string; level?:number; solo?:boolean}|null>(null);
  const [full,setFull] = useState(false);
  const [quiz,setQuiz] = useState<AtlasQuizRound<(typeof quizChallenges)[number]>|null>(null);
  const [quizPicking,setQuizPicking] = useState(false);
  const [quizTopic,setQuizTopic] = useState<QuizTopic|null>(null);
  const [guess,setGuess] = useState<Part|null>(null);
  const [organView,setOrganView] = useState<OrganKey|null>(null);
  // `?patologia=` abre o painel de patologia direto (endereço antigo da tela de Patologia e revisão de erros).
  const [pathology,setPathology] = useState<PathologyOrganId|null>(()=>{
    const wanted = params.get("patologia");
    return (["lungs","heart","liver","kidney","brain"] as const).find(id=>id===wanted) ?? null;
  });
  const beforeOrgan = useRef<{stack:Stack; depth:number|null; panel:typeof panel}>();
  // Zoom contínuo: da peça do corpo até o átomo, sem sair do boneco. `deep` é o zoom aberto pelo botão; `close` diz
  // quão perto a pessoa chegou com a roda ou os dedos (2: já na porta de uma peça, e o zoom toma a frente).
  const [deep, setDeep] = useState<DeepTarget | null>(()=>deepFrom(params));
  const [close, setClose] = useState<0|1|2>(0);
  const [deepLevel, setDeepLevel] = useState(0);
  const flight = useRef<DeepFlight>();
  const [strayed, setStrayed] = useState(false);
  const [taught, setTaught] = useState(knows);
  // Lista recolhida dos passeios no tablet em pé e no celular.
  const [toursOpen, setToursOpen] = useState(false);
  const launchRef = useRef<HTMLDivElement>(null);
  /** Leva a câmera de volta ao passo do passeio por fora. */
  const tour = useRef<()=>void>();
  // Modo "Em movimento": o mesmo corpo, com os sistemas funcionando (`?sistema=`).
  const motion = useBodyMotion({
    engine: api,
    engineId,
    catalog,
    loading: pending>0,
    away: close===2,
    params,
    setParams,
    spinning: spin,
    onToggleSpin: () => setSpin(s => !s),
  });
  const system = motion.active;
  const sinks = useRef(motion);
  sinks.current = motion;
  // Peças do Human Reference Atlas só existem no modo em movimento; o atlas lista as do Z-Anatomy.
  const atlasParts = useMemo(()=>catalog.filter(p=>!p.id.startsWith("hra-")),[catalog]);
  const task = quiz && !isAtlasQuizDone(quiz) ? currentAtlasQuizItem(quiz) ?? null : null;
  const quizMode = quizPicking || !!quiz;
  const partOrgan = part ? organForPart(part.raw) : undefined;
  const [trip, setTrip] = useState<Destination | null>(() => {
    const entry = zoomLevels.find(z => z.id === params.get("escala"));
    return isOrganKey(organParam) && entry && entry.id !== "corpo" ? { organ: organParam, level: entry.id,
      tour: params.get("percurso") === "1", coronary: organParam==="heart" && entry.id==="orgao" && params.get("fluxo")==="coronario" } : null;
  });
  const [step, setStep] = useState<ZoomLevel>("corpo");
  const travelling = !system && !quizMode && !lost && !!trip && engineId > 0 && (atlasParts.length > 0 || !pending);
  const organIds = useMemo(()=>organView ? atlasParts.filter(p=>inOrgan(organView,p.raw)).map(p=>p.id) : null,[atlasParts,organView]);
  // Coração, pulmões e rins isolados abrem no passeio por fora, no próprio boneco.
  const outer = organView ? outerOrgans[organView] : undefined;
  const touring = !system && !quizMode && !lost && !trip && !deep && !pathology && !solo && !part && !!outer && engineId > 0 && (organIds?.length ?? 0) > (outer==="kidneys" ? 6 : 20);
  // De prontidão em toda tela que mostra o corpo, e no passeio por fora: basta aproximar.
  const zoomable = !quizMode && !lost && !trip && !pathology && engineId > 0 && (system ? motion.zoomable : atlasParts.length > 0 || !!deep);
  const diving = zoomable && (close===2 || (!system && !!deep));
  function goToScale(level: ZoomLevel, key?: OrganKey) {
    if (!key || (!trip && level === "corpo")) return;
    setTrip({ organ: key, level });
  }
  function exitScale() {
    setTrip(null); setStep("corpo");
    if (cramped()) setPanel(null);
    if (params.has("escala")) setParams({}, {replace:true});
  }
  function enterDeep(target: DeepTarget = {}) {
    setPart(null); setSolo(false); setSpin(false); setOnly(false); setSpread(0); setPathology(null); setOrganView(null); setTrip(null);
    if (cramped()) setPanel(null);
    setDeepLevel(0); setDeep(target);
  }
  function exitDeep() {
    setDeep(null); setDeepLevel(0);
    if (params.has("zoom")) setParams({}, {replace:true});
    // A câmera volta para o que estava na tela antes de aproximar.
    flight.current?.home(()=>{
      if (system) motion.settle();
      else if (touring) tour.current?.();
      else if (organIds?.length) api.current?.organ(organIds,true);
      else if (solo && part) api.current?.fit(part.id);
      else { setStrayed(false); api.current?.frame(region); }
    });
  }
  function onClose(next: 0|1|2) {
    setClose(next);
    if (next<2) return;
    setSpin(false);
    try { localStorage.setItem(learned,"1"); } catch { /* sem espaço no navegador, o aviso só volta a aparecer */ }
    if (cramped()) setPanel(null);
  }
  /** As regiões do topo acompanham o zoom feito com a mão: de longe é o corpo inteiro; de perto, nenhuma delas. */
  function zoomed(height: number) {
    if (organView || solo || only) return;
    setStrayed(height < 1.7);
    if (height >= 1.7) setRegion("Corpo");
  }
  const organ = trip?.organ ?? partOrgan ?? organView ?? (isOrganKey(organParam) ? organParam : undefined);
  const organInfo = partOrgan ? zoomOrgans[partOrgan] : undefined;
  const organSource = organInfo ? medicalSources[organInfo.sourceId] : undefined;
  const inside = part ? lumenForPart(part.title + " " + part.id) : undefined;
  // Globo ocular e o que fica dentro dele abrem o olho em corte; músculos e ossos da órbita, não.
  const eyePart = !!part && /eyeball|bulbo do olho|globo ocular|\bcornea\b|córnea|\blens\b|cristalino|\biris\b|íris|retina|sclera|esclera|choroid|coroide|ciliary body|corpo ciliar|vitreous|vítreo|optic nerve|nervo óptico/i.test(part.title + " " + part.id + " " + part.raw);
  const correct = !!(task && guess && guess.layer === task.layer && task.pattern.test(guess.raw));
  const picker = useRef<(p:Part|null)=>void>(()=>{});
  picker.current = p => {
    if (system) { motion.pick(p); return; }
    // No zoom, quem cuida do toque é o próprio zoom.
    if (diving || touring) return;
    if (task) {
      if (!p || guess) return;
      setGuess(p);
    } else {
      if (!p && solo) return;
      setPart(p);
      if (p && cramped()) setPanel(null);
    }
  };
  useEffect(()=>{
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const fullscreen = () => setFull(document.fullscreenElement===lab.current);
    document.addEventListener("fullscreenchange",fullscreen);
    try {
      api.current = createAtlas(canvas.current!,{
        translate, initialRegion:initialRegion.current, catalog:setCatalog, pick:p=>picker.current(p),
        pins:p=>sinks.current.pins(p), onPoint:n=>sinks.current.point(n),
        lost:()=>setLost(true), status:(count,errors)=>{setPending(count); setFailed(errors);},
      });
      if (import.meta.env.DEV) (window as unknown as {atlas:unknown}).atlas = api.current;
      setEngineId(n=>n+1);
    } catch (error) { console.error(error); setLost(true); }
    return ()=>{
      document.body.style.overflow = before;
      document.removeEventListener("fullscreenchange",fullscreen);
      api.current?.dispose();
    };
  },[translate]);
  // Saindo do modo em movimento, o corpo volta às camadas do atlas, no mesmo enquadramento de antes.
  const wasMoving = useRef(false);
  const panelBefore = useRef<typeof panel>();
  useEffect(()=>{
    if (system) { wasMoving.current = true; return; }
    if (!wasMoving.current) return;
    wasMoving.current = false;
    api.current?.leave();
    api.current?.frame(region);
    if (panelBefore.current !== undefined) setPanel(panelBefore.current);
    panelBefore.current = undefined;
  },[system]); // eslint-disable-line react-hooks/exhaustive-deps
  // Ao entrar na peça, ela perde o realce da seleção: vale a cor de verdade.
  const marked = diving && !solo ? "" : (guess ?? part)?.id ?? "";
  useEffect(()=>{ if (!system) api.current?.show(stack,marked,solo,hidden,coverings); },[system,stack,marked,solo,hidden,coverings]);
  useEffect(()=>{ if (!system) api.current?.region(only && !solo && !organView ? region : null, spread); },[system,only,region,spread,solo,organView]);
  useEffect(()=>{ api.current?.rotate(spin); },[spin]);
  // Fecha o menu de passeios ao tocar fora, apertar Escape ou abrir outro modo/painel.
  useEffect(()=>{
    if (!toursOpen) return;
    const onDown = (e: PointerEvent) => {
      if (launchRef.current && !launchRef.current.contains(e.target as Node)) setToursOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setToursOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  },[toursOpen]);
  useEffect(()=>{
    if (system || task || part || organView || panel) setToursOpen(false);
  },[system,task,part,organView,panel]);
  function pickTour(go: () => void) {
    setToursOpen(false);
    go();
  }
  // O corpo fica no espaço livre entre as barras de cima e de baixo (e o painel lateral, quando aberto).
  const ready = !lost && !pending && !failed.length;
  const framed = !system && !travelling && !diving && !touring && engineId > 0;
  const settled = useRef(false);
  const showRegionTools = !system && !part && !organView && region !== "Corpo";
  const showCoach = !system && !taught && ready && zoomable && !touring && !close && !diving && !part && !organView;
  useLayoutEffect(()=>{
    const scene = canvas.current?.parentElement, atlas = api.current;
    if (!framed || !scene || !atlas) return;
    const measure = () => {
      const box = scene.getBoundingClientRect();
      const {top,bottom} = covered(scene,bars);
      const panelEl = scene.querySelector<HTMLElement>(".ia-panel");
      const pr = panelEl?.getBoundingClientRect();
      const leftInset = pr && pr.width < box.width * 0.45 ? pr.right - box.left : 0;
      // Cartão embaixo do modelo, na tela em pé: no celular, e com a doença também no tablet, os botões da câmera viram uma linha em cima dele.
      const card = scene.querySelector<HTMLElement>(".ia-pathology,.ia-info")?.getBoundingClientRect(), below = card && card.width > box.width * 0.6;
      scene.style.setProperty("--card", (below ? box.bottom - card.top : 0) + "px");
      const toolsEl = scene.querySelector<HTMLElement>(".ia-tools");
      const tr = toolsEl?.getBoundingClientRect();
      const rightInset = tr && tr.width < box.width * 0.25 ? box.right - tr.left : 0;
      const row = below && tr && tr.width > tr.height;
      atlas.inset(leftInset, row ? 0 : pathology && card && !below ? box.right - card.left : rightInset, Math.max(bottom, row ? box.bottom - tr.top : below ? box.bottom - card.top : 0), top, settled.current ? 420 : 0);
      settled.current = true;
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(scene);
    for (const bar of scene.querySelectorAll(bars + ",.ia-panel,.ia-tools")) watch.observe(bar);
    window.addEventListener("resize", measure);
    return ()=>{ watch.disconnect(); window.removeEventListener("resize", measure); };
  },[framed,engineId,part,organView,task,region,panel,showRegionTools,showCoach,pathology]);
  useLayoutEffect(()=>{ const atlas = api.current; return framed ? ()=>atlas?.inset(0,0,0,0,420) : undefined; },[framed,engineId]);
  useEffect(()=>{
    if (system) return;
    if (!organIds) { api.current?.organ(null,false); return; }
    // Só enquadra de novo enquanto os arquivos do órgão ainda chegam; no passeio por fora, a câmera é do passeio.
    if (organIds.length) api.current?.organ(organIds,!touring);
  },[system,organIds]); // eslint-disable-line react-hooks/exhaustive-deps
  // Coração isolado com aspecto de peça real; o resto do atlas mantém as cores de estudo.
  const heartReady = !system && organView==="heart" && (organIds?.length ?? 0) > 20;
  useEffect(()=>{ api.current?.look(heartReady); },[heartReady,organIds]);
  // Patologia: o órgão sadio fica isolado no atlas e a cópia doente aparece ao lado dele.
  useEffect(()=>{ if (pathology && organView!==organOfPathology[pathology]) showOrgan(organOfPathology[pathology]); },[pathology]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{ if (!system) api.current?.pathology(pathology && organView===organOfPathology[pathology] && organIds?.length ? pathology : null); },[system,pathology,organView,organIds]);
  // Vindo do laboratório (`?orgao=`) ou do atlas 2D (`?estrutura=`), o atlas abre já no órgão ou na estrutura.
  const arrived = useRef(false);
  useEffect(()=>{
    if (arrived.current || system) return;
    if (trip) { arrived.current = true; return; }
    if (isOrganKey(organParam)) { arrived.current = true; showOrgan(organParam); return; }
    const structure = params.has("estrutura") ? anatomyStructures.find(s=>s.id===params.get("estrutura")) : undefined;
    if (!structure) return;
    arrived.current = true;
    void import("./atlasFocus").then(async m=>{
      const place = m.placeFor(structure, await m.atlasEntries());
      if (!place) { setQuery(structure.name); setPanel("search"); }
      else if ("href" in place) navigate(place.href,{replace:true});
      else if ("organ" in place) showOrgan(place.organ);
      // Só a camada da peça, para ela não ficar escondida por baixo das outras.
      else { setDepth(null); setStack({...emptyStack,[place.layer]:1}); setWanted(place); }
    }).catch(()=>setPanel("search"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[organParam,params,system,trip]);
  useEffect(()=>{
    const match = wanted && atlasParts.find(p=>p.layer===wanted.layer && p.raw===wanted.raw);
    if (!match) return;
    setWanted(null);
    if (wanted.level) enterDeep({id:match.id,level:wanted.level});
    // Peça escondida por outra (a retina dentro do olho) aparece sozinha.
    else if (wanted.solo || !api.current?.shows(match.id)) isolate(match);
    else { setPart(match); api.current?.fit(match.id); if (cramped()) setPanel(null); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[wanted,atlasParts]);
  useEffect(()=>{
    if (panel!=="search" || index) return;
    let alive = true;
    void import("./atlasFocus").then(async m=>{
      const entries = [...await m.atlasEntries()].sort((a,b)=>a.title.localeCompare(b.title,"pt-BR"));
      if (alive) setIndex({entries,search:m.search});
    }).catch(()=>{});
    return ()=>{ alive = false; };
  },[panel,index]);
  function showOrgan(key:OrganKey) {
    if (!organView) beforeOrgan.current = {stack,depth,panel};
    setOrganView(key); setPart(null); setSolo(false); setSpin(false); setHidden([]);
    setStack(s=>({...s,[organLayer[key]]:1}));
    if (cramped() || outerOrgans[key]) setPanel(null);
  }
  function closeOrgan() {
    if (!organView) return;
    setOrganView(null); setPathology(null);
    if (params.has("orgao")) setParams({}, {replace:true});
    const before = beforeOrgan.current;
    if (before) { setStack(before.stack); setDepth(before.depth); if (!panel && !cramped()) setPanel(before.panel); }
    setStrayed(false);
    api.current?.frame(region);
  }
  /** O que mais dá para ver do órgão que está no passeio por fora. */
  function outerLinks(key:OuterOrgan) {
    const inside = { heart:{ label:"Seguir o sangue pelas coronárias", go: ()=>setTrip({organ:"heart",level:"orgao",coronary:true}) }, lungs:{ label:"Viajar por dentro, com o ar", go: ()=>navigate(lumenHref("via-aerea")) }, kidneys:{ label:"Viajar por dentro, com a urina", go: ()=>navigate(lumenHref("urina")) } };
    return [
      { label: { heart:"Ver o coração batendo", lungs:"Ver os pulmões respirando", kidneys:"Ver os rins trabalhando" }[key], go: ()=>enterMotion(systemFor[key]) },
      inside[key],
      { label:"Viagem guiada, do órgão à molécula", go: ()=>setTrip({organ:key,level:"orgao",tour:true}) },
      { label:"Entrar "+zoomOrgans[key].inside, go: ()=>navigate(zoomHref("orgao",key)) },
      { label:"Ver com doença", go: ()=>setPathology(pathologyFor[key]) },
    ];
  }
  function clearSelection() {
    if (solo && organIds?.length) api.current?.organ(organIds,true);
    else if (solo) { setStrayed(false); api.current?.frame(region); }
    setSolo(false); setPart(null);
  }
  function compose(next:Stack, value:number|null=null) {
    if (organView) setOrganView(null);
    setStack(next); setDepth(value); clearSelection();
  }
  function focus(next:Region) {
    if (organView) setOrganView(null);
    setRegion(next); setPart(null); setSolo(false); setSpin(false); setStrayed(false);
    api.current?.frame(next);
  }
  function reset() {
    setCoverings(false); setHidden([]); setQuiz(null); setQuizPicking(false); setQuizTopic(null); setGuess(null); focus("Tronco");
    compose(peel(startDepth),startDepth);
  }
  function startQuiz(topic:QuizTopic) {
    const round = createAtlasQuiz(quizChallenges.filter(challenge=>challenge.topic===topic));
    setQuizTopic(topic); setQuizPicking(false); setQuiz(round); setGuess(null); setPanel(null); setHidden([]);
    const first = currentAtlasQuizItem(round)!;
    compose({...emptyStack,[first.layer]:1});
    focus(first.region);
  }
  function nextQuiz() {
    if (!quiz || !task) return;
    onLearningEvent?.({
      id:`atlas3d:${quizTopic}:${task.name}`,
      label:task.name,
      correct,
    });
    const next = answerAtlasQuiz(quiz,correct);
    setQuiz(next); setGuess(null);
    const following = currentAtlasQuizItem(next);
    if (following) {
      compose({...emptyStack,[following.layer]:1});
      focus(following.region);
    }
  }
  function isolate(p:Part) {
    if (diving) { setDeep({id:p.id}); if (cramped()) setPanel(null); return; }
    setPart(p); setSolo(true); setSpin(false); api.current?.fit(p.id);
    setPanel(null);
  }
  /** Abre uma peça achada na busca, mesmo que a camada dela esteja desligada ou ainda não tenha sido baixada. */
  function openEntry({layer,raw}:Entry) {
    if (diving) { setDeep({layer,raw}); if (cramped()) setPanel(null); return; }
    if (organView) setOrganView(null);
    if (!stack[layer]) { setDepth(null); setStack({...stack,[layer]:1}); }
    setHidden([]); setPanel(null); setWanted({layer,raw,solo:true});
  }
  // Último sistema visto no modo em movimento, para voltar a ele pelo botão do topo.
  const lastMotion = useRef("");
  useEffect(()=>{ if (system) lastMotion.current = params.toString(); },[system,params]);
  /** Entra no modo em movimento: o órgão em estudo escolhe o sistema; sem órgão, volta ao último visto. */
  function enterMotion(key?: string) {
    const organKey = organView ?? partOrgan;
    const target = key ?? (organKey ? systemFor[organKey] : undefined);
    setPart(null); setSolo(false); setOrganView(null); setPathology(null);
    setOnly(false); setSpread(0); setQuiz(null); setQuizPicking(false); setQuizTopic(null); setGuess(null);
    // O painel do atlas fica guardado para quando voltar ao modo Explorar.
    panelBefore.current = panel; setPanel(null);
    // Vindo do atlas, o corpo continua o mesmo (Z-Anatomy); o perfil feminino fica a um toque.
    // Sem um órgão escolhido, começa pelo corpo inteiro: quem quiser chega perto com o zoom.
    if (!target) motion.open("Corpo");
    setParams(target || !lastMotion.current ? { sistema: target ?? "heart", perfil: "homem" } : new URLSearchParams(lastMotion.current));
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
  const found = useMemo(()=>index ? index.search(index.entries,query) : [],[index,query]);
  // Peças do modelo por camada: o lado direito e o esquerdo são peças diferentes, mas o mesmo nome.
  const tally = useMemo(()=>index ? layers.map(l=>{const parts=index.entries.filter(p=>p.layer===l.id);return {layer:l,pieces:parts.length,names:new Set(parts.map(p=>p.raw.replace(/[.](l|r)$/i,"").trim())).size}}) : [],[index]);
  const count = layers.filter(l=>stack[l.id]>0).length;
  const active = depth===null ? (count===1 ? label(layers.find(l=>stack[l.id])!.id) : "Combinação manual") : Number.isInteger(depth) ? presets[depth] :
    presets[Math.floor(depth)] + " → " + presets[Math.ceil(depth)];
  const toolsButtons = (
    <>
      <button onClick={()=>flight.current ? flight.current.nudge(1) : api.current?.zoom(.78)} aria-label="Aproximar"><Plus/><span>Aproximar</span></button>
      <button onClick={()=>flight.current ? flight.current.nudge(-1) : api.current?.zoom(1.28)} aria-label="Afastar"><Minus/><span>Afastar</span></button>
      <button onClick={()=>setSpin(!spin)} aria-label={spin?"Pausar giro":"Girar automaticamente"} aria-pressed={spin}>{spin?<Pause/>:<Orbit/>}<span>{spin?"Pausar":"Girar"}</span></button>
      <button onClick={()=>system ? motion.recenter() : focus(region)} aria-label="Recentrar"><Focus/><span>Centrar</span></button>
    </>
  );
  return <div className="ia-lab" data-motion={system && !diving ? "true" : undefined} data-flight={travelling || undefined} data-deep={diving ? (deepLevel ? "dentro" : "corpo") : undefined} data-near={close===1 && zoomable || undefined} data-outer={touring && !diving || undefined} ref={lab} aria-label="Atlas 3D imersivo">
    <header className="ia-top">
      {travelling ?
        <button aria-label="Sair do zoom" onClick={()=>setTrip({level:"corpo",organ:trip.organ,exit:true})}><ArrowLeft/><span>Atlas</span></button> :
        diving ? <button aria-label="Voltar ao atlas" onClick={exitDeep}><ArrowLeft/><span>Atlas</span></button> :
        <button aria-label="Voltar à Medicina" title="Voltar à Medicina" onClick={()=>navigate("/medicina")}><ArrowLeft/></button>}
      <div className="ia-brand"><HeartPulse/><span>Flora <em>Atlas</em></span></div>
      <div className="ia-mode" role="group" aria-label="Modo do atlas">
        <button aria-pressed={!system && panel!=="inside"} onClick={()=>{if(system)setParams({});else if(panel==="inside")setPanel(null);}}><Compass/>Explorar</button>
        <button aria-pressed={system} onClick={()=>{if(!system)enterMotion();}}><Play/>Em movimento</button>
        <button aria-pressed={!system && panel==="inside"} title="Entrar no corpo e viajar por dentro" onClick={()=>{if(quizMode)reset();if(system){panelBefore.current="inside";setParams({});}else choosePanel("inside");}}><Route/>Por dentro</button>
      </div>
      {system ? !diving && motion.header : travelling && organ && <ZoomLadder current={step} organ={organ} onZoom={goToScale} compact />}
      <nav aria-label="Ferramentas do atlas">
        {system ? !diving && motion.nav : <>
          {!quizMode && <>
            <button aria-pressed={panel==="layers"} aria-label="Camadas" title="Camadas" onClick={()=>choosePanel("layers")}><Layers/><span>Camadas</span></button>
            <button aria-pressed={panel==="search"} aria-label="Buscar estrutura" title="Buscar estrutura" onClick={()=>choosePanel("search")}><Search/><span>Buscar</span></button>
            <button aria-pressed={panel==="organs"} aria-label="Estudar órgãos" title="Estudar órgãos" onClick={()=>choosePanel("organs")}><BookOpen/><span>Órgãos</span></button>
          </>}
          <button aria-pressed={quizMode} aria-label={quizMode ? "Sair do teste":"Teste prático"} title={quizMode ? "Sair do teste":"Teste prático"} onClick={()=>{if(quizMode)reset();else setQuizPicking(true);}}><CircleHelp/><span>{quizMode?"Sair":"Teste"}</span></button>
        </>}
      </nav>
      {document.fullscreenEnabled && <button className="ia-full" aria-label={full?"Sair da tela cheia":"Tela cheia"} onClick={()=>{if(full)void document.exitFullscreen();else void lab.current?.requestFullscreen().catch(()=>{});}}>{full?<Minimize/>:<Maximize/>}</button>}
      {!travelling && !diving && !touring && !pathology && !quizMode && (
        <div className="ia-subbar">
          {system ? motion.subbar : (
            <>
              <div className="ia-regions">
                <div className="ia-regions-full">
                  {regions.map(r=><button key={r} aria-pressed={region===r && !strayed && !part && !organView} onClick={()=>{setSpread(0);focus(r);}}>{r}</button>)}
                </div>
                <label className="ia-regions-compact">
                  <span className="sr-only">Região do corpo</span>
                  <select aria-label="Região do corpo" value={region} onChange={e=>{setSpread(0);focus(e.target.value as Region);}}>
                    {regions.map(r=><option key={r} value={r}>{r}</option>)}
                  </select>
                </label>
              </div>
              {showRegionTools && <div className="ia-region-tools">
                <button aria-pressed={only} onClick={()=>{setOnly(!only);if(only)setSpread(0);}}>{only?"Mostrar o corpo todo":"Ver só "+regionPhrase[region]}</button>
                <label>Separar peças<input type="range" min={0} max={1} step={0.01} value={spread} aria-label={"Separar as peças: "+region} onChange={e=>{setOnly(true);setSpread(Number(e.target.value));}}/></label>
              </div>}
            </>
          )}
        </div>
      )}
    </header>
    <div className="ia-scene" data-region-tools={showRegionTools || undefined} data-mv-left={system && motion.panelLeft ? "true" : undefined} data-mv-right={system && motion.panelRight ? "true" : undefined} data-mv-caption={system && motion.hasCaption ? (motion.captionOpen ? "open" : "closed") : undefined} data-mv-schematic={system && motion.schematic ? "true" : undefined}>
      <canvas ref={canvas} aria-label="Modelo tridimensional. Arraste para girar, use a roda ou pinça para ampliar." />
      {system && !diving && motion.overlays}
      {!system && panel && !quizMode && <aside className="ia-panel">
        <div className="ia-line"><strong>{panel==="layers"?"Camadas":panel==="search"?"Estruturas":panel==="inside"?"Por dentro do corpo":"Estudo de órgãos"}</strong>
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
        </>}
        {panel==="search" && <>
          <input autoFocus type="search" placeholder="Nome em português ou inglês" aria-label="Nome da estrutura" value={query} onChange={e=>setQuery(e.target.value)}/>
          {!query.trim() && <div className="ia-examples"><small>Experimente</small>{examples.map(e=><button key={e} onClick={()=>setQuery(e)}>{e}</button>)}</div>}
          <p role="status">{!index ? "Abrindo a lista de peças…" : query.trim() ? (found.length ? `${found.length} ${found.length===1?"peça encontrada":"peças encontradas"}, no corpo todo.` : "Nenhuma peça com esse nome. Tente outra palavra ou o nome em inglês.") : `${found.length.toLocaleString("pt-BR")} peças no corpo todo.`}</p>
          {!query.trim() && <details className="ia-tally"><summary>O que esse número significa</summary>
            <p>É a quantidade de peças do modelo, não de estruturas do corpo. Os lados direito e esquerdo contam separados, e uma estrutura pode vir em mais de uma peça.</p>
            {tally.map(t=>{const ref=atlasCoverageByLayer[t.layer.id];return <div key={t.layer.id}>
              <strong>{t.layer.label}: {t.pieces} peças · {t.names} nomes</strong>
              <span>{ref.humanReference}{" "}{ref.sourceIds.slice(0,1).map(id=>medicalSources[id]&&<a key={id} href={medicalSources[id].url} target="_blank" rel="noreferrer">Fonte ↗</a>)}</span>
              {t.layer.id==="skeletal"&&<span>No modelo, o esqueleto inclui 28 dentes e 31 cartilagens (como as costais e as da laringe), que não são ossos.</span>}
            </div>})}
          </details>}
          <div className="ia-results">{found.slice(0,shown).map(p=><button key={p.layer+p.raw} onClick={()=>openEntry(p)}>{p.title}<small>{label(p.layer)}</small></button>)}</div>
          {found.length>shown && <p>E mais {(found.length-shown).toLocaleString("pt-BR")}. Escreva o nome para achar.</p>}
        </>}
        {panel==="inside" && <>
          <p>Escolha um caminho e viaje por dentro dele, como uma câmera bem pequena. Dá para parar, olhar em volta e tocar nas coisas.</p>
          {listedIds.map(r=>{const [name,way]=lumenRoutes[r].title.split(" · ");return <button className="ia-organ ia-way" key={r} onClick={()=>navigate(lumenHref(r))}><span>{name}<small>{way}</small></span><ChevronRight/></button>;})}
        </>}
        {panel==="organs" && <>
          <p>Toque num órgão para vê-lo sozinho, aqui mesmo. Gire, selecione as partes e depois veja o sistema dele em movimento.</p>
          {organKeys.map(key=>{const outside=outerOrgans[key];return <button className={"ia-organ"+(outside?" ia-way":"")} key={key} aria-pressed={organView===key} onClick={()=>showOrgan(key)}><span>{zoomOrgans[key].name}{outside && <small>{outerHint[outside]}</small>}</span><ChevronRight/></button>;})}
          <button className="ia-organ" onClick={()=>setPathology(organView ? pathologyFor[organView] : "lungs")}>Patologia · sadio ao lado do doente<ChevronRight/></button>
          <button className="ia-organ" onClick={()=>navigate("?lab=heart")}><Microscope/>Laboratório · tecido, célula e molécula<ChevronRight/></button>
        </>}
      </aside>}
      {!motion.schematic && <div className="ia-tools ia-tools-float">{toolsButtons}</div>}
      {!ready && <div role="status" className="ia-status">{lost ? <>O dispositivo não iniciou o WebGL 2.<button onClick={()=>navigate("/medicina/anatomia/atlas")}>Abrir atlas 2D</button></> :
        failed.length ? <>Falha ao carregar {failed.join(", ")}<button onClick={()=>api.current?.retry()}>Tentar novamente</button></> :
        <><i/>Preparando modelos 3D · {pending} {pending===1?"arquivo":"arquivos"}</>}</div>}
      {!system && !quizMode && !part && !pathology && organView && <aside className="ia-info">
        <div className="ia-line"><small>Órgão isolado</small><button aria-label="Voltar ao corpo" onClick={closeOrgan}><X/></button></div>
        <h2>{zoomOrgans[organView].name}</h2>
        <div className="ia-organ-info">
          <p>{zoomOrgans[organView].function}</p>
          {medicalSources[zoomOrgans[organView].sourceId] && <a href={medicalSources[zoomOrgans[organView].sourceId].url} target="_blank" rel="noreferrer">{medicalSources[zoomOrgans[organView].sourceId].organization} · {medicalSources[zoomOrgans[organView].sourceId].title}</a>}
          {doorway[organView] && <button className="ia-enter" onClick={()=>enterDeep(doorway[organView])}><Microscope/>Ver de perto, até o átomo <ChevronRight/></button>}
          <button className="ia-enter ia-inside" onClick={()=>enterMotion(systemFor[organView])}><Play/>Ver em movimento · {motionTitle(systemFor[organView])} <ChevronRight/></button>
        </div>
        <div className="ia-actions">
          <button onClick={()=>setPathology(pathologyFor[organView])}>Ver com doença</button>
          {organView==="heart" && <button className="ia-enter" onClick={()=>setTrip({organ:"heart",level:"orgao",coronary:true})}><HeartPulse/>Seguir o sangue pelas coronárias</button>}
          <button onClick={()=>setTrip({organ:organView,level:"orgao",tour:true})}>Viagem guiada, do órgão à molécula</button>
          <button onClick={()=>navigate(zoomHref("orgao",organView))}>Entrar {zoomOrgans[organView].inside}</button>
          <button className="ia-back" onClick={closeOrgan}>Voltar ao corpo</button>
        </div>
      </aside>}
      {!system && !quizMode && part && <aside className="ia-info">
        <div className="ia-line"><small>{label(part.layer)} · {solo?"Isolado":"Seleção"}</small><button aria-label="Limpar seleção" onClick={clearSelection}><X/></button></div>
        <h2>{part.title}</h2><p>Em inglês: <span lang="en">{english(part.raw)}</span></p>
        <button className="ia-enter ia-inside" onClick={()=>enterDeep({id:part.id})}><Microscope/>Ver de perto, até o átomo <ChevronRight/></button>
        {organInfo && <div className="ia-organ-info">
          <small>Parte de: {organInfo.name}</small>
          <p>{organInfo.function}</p>
          {organSource && <a href={organSource.url} target="_blank" rel="noreferrer">{organSource.organization} · {organSource.title}</a>}
          {partOrgan==="heart" && <button className="ia-enter" onClick={()=>setTrip({organ:"heart",level:"orgao",coronary:true})}><HeartPulse/>Seguir o sangue pelas coronárias</button>}
          {organView!==partOrgan && <button className="ia-enter" onClick={()=>showOrgan(partOrgan!)}>{outerOrgans[partOrgan!] ? "Passear por fora" : "Isolar o órgão"} · {organInfo.name} <ChevronRight/></button>}
          <button className="ia-enter" onClick={()=>setTrip({organ:partOrgan!,level:"orgao",tour:true})}>Viagem guiada, do órgão à molécula <ChevronRight/></button>
        </div>}
        {eyePart && <button className="ia-enter ia-inside" onClick={()=>navigate("?lab=eye")}>Abrir o olho em corte <ChevronRight/></button>}
        {inside && <button className="ia-enter ia-inside" onClick={()=>navigate(lumenHref(inside.route,inside.trecho))}>Ver por dentro · {lumenRoutes[inside.route].short} <ChevronRight/></button>}
        <div className="ia-actions">
          <button onClick={()=>{if(solo)clearSelection();else isolate(part);}}><Focus/>{solo?(organView?"Voltar ao órgão":"Voltar ao corpo"):"Isolar"}</button>
          {!solo && <button onClick={()=>api.current?.fit(part.id)}>Ampliar</button>}
          {!solo && <button onClick={()=>{setHidden([...hidden,part.id]);setPart(null);}}><EyeOff/>Ocultar</button>}
          <button type="button" onClick={()=>onSendToNotebook?.({label:part.title,english:english(part.raw),explanation:organInfo&&`Parte de: ${organInfo.name}. ${organInfo.function}`})}><NotebookPen/>Pôr no caderno</button>
          <button type="button" onClick={()=>onCreateCard?.({title:part.title,layer:label(part.layer),image:api.current?.photo(part.id)})}><Layers2/>Virar cartão</button>
        </div>
      </aside>}
      <div className="ia-views">{side.map((name,i)=><button key={name} onClick={()=>{setSpin(false);api.current?.turn(i);}}>{name}</button>)}</div>
      {!system && pathology && <Suspense fallback={<section className="ia-pathology" aria-busy="true"/>}><AtlasPathology organ={pathology} choose={setPathology} close={()=>setPathology(null)}/></Suspense>}
      {system ? !motion.schematic && <div className="ia-hint"><MousePointer2/> {motion.hint}</div>
        : !quizMode && !part && !organView && <>
          <div className="ia-launch" data-open={toursOpen || undefined} ref={launchRef}>
            <div id="ia-tours-menu" className="ia-launch-list">
              <button type="button" className="ia-tour ia-lead" title="Aproximar qualquer parte do corpo até o átomo" onClick={()=>pickTour(()=>enterDeep())}><Microscope/><span>Do corpo ao átomo</span><Play/></button>
              <button type="button" className="ia-tour" title="Coração, pulmões e rins por fora, passo a passo" onClick={()=>pickTour(()=>showOrgan("heart"))}><Heart/><span>Coração, pulmões e rins</span><Play/></button>
              <button type="button" className="ia-tour ia-coronary" title="Viajar com o sangue pelas artérias do coração" onClick={()=>pickTour(()=>setTrip({organ:"heart",level:"orgao",coronary:true}))}><HeartPulse/><span>Seguir o sangue</span><Play/></button>
            </div>
            <button
              type="button"
              className="ia-tours-toggle"
              aria-expanded={toursOpen}
              aria-controls="ia-tours-menu"
              onClick={()=>setToursOpen(open=>!open)}
            >
              <Compass/>
              <span>Passeios</span>
              {toursOpen ? <X/> : <ChevronRight className="ia-tours-chevron"/>}
            </button>
          </div>
        </>}
      {showCoach && <div className="ia-coach" role="note"><Microscope/>{window.matchMedia?.("(pointer: coarse)").matches ? "Abra dois dedos e entre, até o átomo" : "Role a roda sobre qualquer parte e entre nela, até o átomo"}</div>}
      <a className="ia-credit" href="/medicine/models/ATTRIBUTION.md" target="_blank" rel="noreferrer">{system ? motion.credit : "Z-Anatomy · CC BY-SA 4.0"}</a>
    </div>
    {zoomable && <Suspense fallback={diving ? <div className="ia-bottom"/> : null}><DeepZoom key={engineId} atlas={api.current!} canvas={canvas.current!} parts={atlasParts} target={deep}
      quiet={!diving} guided={!!deep} handle={flight} stack={stack} show={(id)=>{ if (!stack[id] || Object.values(stack).filter(Boolean).length>1) setLayer(id,true); }} uncover={()=>setCoverings(true)} toggle={id=>setLayer(id,true)}
      onClose={onClose} onZoom={height=>{ setTaught(true); if (system) motion.zoomed(height); else zoomed(height); }} onLevel={setDeepLevel} onExit={exitDeep}/></Suspense>}
    {touring && <Suspense fallback={<div className="ia-bottom"/>}><OuterTour key={outer+":"+engineId} away={diving} handle={tour} atlas={api.current!} canvas={canvas.current!} organ={outer!} loaded={atlasParts.length} start={params.get("passo")}
      onStep={id=>setParams({orgao:outer!,passo:id},{replace:true})} onAtom={enterDeep} onExit={closeOrgan} links={outerLinks(outer!)} other={{label:nextOuter[outer!].label,go:()=>showOrgan(nextOuter[outer!].organ)}}/></Suspense>}
    {travelling ? <ScaleExplorer atlas={api.current!} destination={trip} onStep={setStep} onExit={exitScale}/> : diving || touring ? null : system ? motion.bottom : quizPicking ? <div className="ia-bottom ia-test ia-topics" role="group" aria-label="Escolha o assunto do teste">
      <div><small>Teste prático</small><strong>O que você quer treinar?</strong></div>
      {quizTopics.map(topic=><button key={topic.id} onClick={()=>startQuiz(topic.id)}>{topic.label}</button>)}
    </div> : quiz && isAtlasQuizDone(quiz) ? <div className="ia-bottom ia-test ia-summary" aria-live="polite">
      <div><small>Rodada concluída</small><strong>Você achou {quiz.found} de 8</strong>
        <p>{quiz.missed.length ? "Errou ou pulou: "+quiz.missed.map(item=>item.name).join(", ") : "Você não errou nenhuma peça."}</p>
      </div>
      <button onClick={()=>quizTopic && startQuiz(quizTopic)}>Treinar de novo</button>
    </div> : task && quiz ? <div className="ia-bottom ia-test" aria-live="polite">
      <div><small>{quiz.index < quiz.first.length ? `Identificação · ${quiz.index+1}/8` : `Revisão · ${quiz.index-quiz.first.length+1}/${quiz.repeat.length}`}</small><strong>Encontre no modelo: {task.name}</strong></div>
      <div>{guess && (correct ? <span><Check/> Acertou!</span> : <span>{guess.title} · Volta no fim</span>)}<small>Acertos · {quiz.found}</small></div>
      <button onClick={nextQuiz}>{guess ? "Próxima" : "Pular"}<ChevronRight/></button>
    </div> : <div className="ia-bottom">
      <div className="ia-depth"><small><MoveHorizontal/> Ver mais fundo</small><strong>{solo?"Estrutura isolada":organView?"Órgão isolado · "+zoomOrgans[organView].name:active}</strong></div>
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
