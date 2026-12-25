import { useNavigate } from "react-router-dom";
import type { VesselStatus } from "./labVessel";
import type { Pin } from "./labLabels";
import { defaultCut, fourChambers, interiorName, interiorParts, interiorSpots, spotBase } from "./heartInterior";
import type { NeedleStage } from "./labNeedle";
import { GuidedStudy, type PickHandler } from "./GuidedStudy";
import { guidedRoutes } from "./guidedRoutes";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Atom as AtomIcon,
  ChevronDown,
  ChevronUp,
  Crosshair,
  DoorOpen,
  Eye,
  EyeOff,
  Focus,
  Layers,
  Maximize,
  Minus,
  Plus,
  RotateCcw,
  Scan,
  Scissors,
  Play,
  Pause,
  Droplets,
  CircleDashed,
  Undo2,
  Expand,
  Shrink,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from "lucide-react";
import {
  isBody,
  bodyRegions,
  bodyMask,
  bodyViews,
  isRegion,
  collections,
  elements,
  specimens,
  sourceFor,
  sectionAxes,
  isMolecule,
  isBacterium,isMicro,isUnit,
  type Atom,
  type PartInfo,
  type Specimen,
} from "./labData";
import { beats } from "./labMotion";
import { maxWindows } from "./labTissue";
import { loadLab } from "./labModels";
import { coronaryHref } from "./coronaryPath";
import { cardiacFilters, cardiacLegend, cardiacPart, showCardiacPart } from "./cardiacVessels";
import { labEngine, disposeModel, type Settings } from "./labEngine";
import { ZoomLadder } from "./ZoomLadder";
import { zoomContextForLab, zoomOrgans } from "./zoomPath";
import { lumenHref } from "./lumenRoutes";
import { eyeControl } from "./eyeModel";
import { mitosisControl, mitosisPhases, phaseAt, phaseMoments } from "./mitosisModel";
import "./lab.css";

function defaults(s: Specimen, inner = false): Settings {
  return {
    selected: null,
    hidden: [],
    solo: false,
    // O olho abre já cortado ao meio, como nas figuras de livro.
    // O coração por dentro abre no corte das quatro câmaras.
    cut: inner ? defaultCut : s==="eye"?50:s==="cell"||s==="virus"||isBacterium(s)?45:0,
    axis: inner ? fourChambers : 0,
    spread: 0,
    light: 100,
    filled: true,
    radius: 0,
    blade: false,
    grip: false,
    aid: "none",
    source: 80,
    keep: false,
    bleed: true,
    pull: 60,
    flow: false,
    speed: 1,
    playing: beats(s) && !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  };
}
const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

function useCoarsePointer() {
  const [coarse, setCoarse] = useState(
    () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches,
  );
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(pointer: coarse)");
    const update = () => setCoarse(mq.matches);
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);
  return coarse;
}

export function LabViewer({
  study, onStudy,
  vascularHeart = false,
  specimen: s,
  translate,
  change,
  bedside,
  backLabel,
  zoomOrgan,
}: {
  /** Órgão em estudo na régua de zoom (parâmetro `orgao` da URL). */
  zoomOrgan?: string | null;
  vascularHeart?: boolean;
  study?: boolean;
  onStudy?: (s: Specimen, active: boolean) => void;
  specimen: Specimen;
  backLabel?: string;
  bedside?: {
    inline: boolean;
    rate: number;
    onRegion: (region: string) => void;
    expand: () => void;
    focus?: { y: number };
  };

  translate: Parameters<typeof loadLab>[1];
  change: (key?: Specimen) => void;
}) {
  const navigate=useNavigate();
  const inner = s === "heart" && !vascularHeart;
  const [spot, setSpot] = useState<number | null>(null);
  const room = useRef(bedside);
  room.current = bedside;
  const canvas = useRef<HTMLCanvasElement>(null),
    lab = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof labEngine> | null>(null);
  const [pins, setPins] = useState<Pin[]>([]);
  const [names, setNames] = useState<"off" | "all" | "quiz">(isRegion(s)||isMicro(s)||inner ? "all" : "off");
  const [exceptions, setExceptions] = useState<number[]>([]);
  const [parts, setParts] = useState<PartInfo[]>([]);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [opt, setOpt] = useState(() => defaults(s, inner));
  const [inside, setInside] = useState(false);
  const [atom, setAtom] = useState<Atom>();
  const [open, setOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const coarse = useCoarsePointer();
  const [cuts, setCuts] = useState(0);
  const [eyeState, setEyeState] = useState({ ...eyeControl });
  // A animação da mitose corre no motor; a tela só acompanha a fase atual.
  const [mitosis, setMitosis] = useState({ phase: phaseAt(mitosisControl.t), playing: mitosisControl.playing });
  useEffect(() => {
    if (s !== "mitosis") return;
    const read = () => setMitosis({ phase: phaseAt(mitosisControl.t), playing: mitosisControl.playing });
    const timer = window.setInterval(read, 250);
    return () => window.clearInterval(timer);
  }, [s]);
  const steerMitosis = (next: Partial<typeof mitosisControl>) => {
    Object.assign(mitosisControl, next);
    setMitosis({ phase: phaseAt(mitosisControl.t), playing: mitosisControl.playing });
  };
  const steerEye = (next: Partial<typeof eyeControl>) => {
    Object.assign(eyeControl, next);
    setEyeState({ ...eyeControl });
    engine.current?.wake();
  };
  const [lesions, setLesions] = useState<VesselStatus[]>([]);
  const [vesselKey, selectVessel] = useState(0);
  const injury = lesions.find((l) => l.key === vesselKey) ?? lesions.at(-1);
  const [lines, setLines] = useState(0);
  const bleedingCuts = lines > 0 || !!injury;
  const [targets, setTargets] = useState<number[]>([]);
  const [points, setPoints] = useState({ done: 0, total: 0 });
  const overlay = useRef<HTMLDivElement>(null);
  const [gesture, setGesture] = useState<{ stage: NeedleStage; pct: number; pending: boolean }>({
    stage: "pass",
    pct: 0,
    pending: false,
  });
  const instruction =
    gesture.stage === "pass"
      ? "Arraste a agulha do verde ao dourado"
      : gesture.stage === "pull"
        ? "Puxe o círculo para longe do corte"
        : "Contorne o anel com o dedo ou o mouse";
  const extra = opt.blade && opt.aid !== "none";
  const previousRate = useRef(80);
  const [notice, setNotice] = useState("");
  const timeline = useRef<HTMLInputElement>(null),
    phaseLabel = useRef<HTMLSpanElement>(null);
  const moving = beats(s);
  const tools = opt.blade || !!opt.radius;
  const [query, setQuery] = useState("");
  const [label, , baseDescription] = specimens[s];
  const description = vascularHeart ? cardiacLegend : baseDescription;
  const [credit, url] = vascularHeart
    ? ["Z-Anatomy · BodyParts3D · CC BY-SA 4.0", "/medicine/models/ATTRIBUTION.md"]
    : sourceFor(s);
  const group = collections.find((c) => c.items.includes(s))!;
  const current = opt.selected === null ? null : parts[opt.selected];
  const ready = !!parts.length && !failed;
  const selectedName = current?.name ?? label;
  const route = onStudy && guidedRoutes[s];
  const guided = !!(study && route && ready);
  const pick = useRef<PickHandler>(null);
  const guidedRef = useRef(false);
  guidedRef.current = guided;
  const showStep = useCallback((name?: string, solo = false) => {
    const selected = parts.find(p => p.name === name)?.id ?? null;
    const alone = solo && selected !== null;
    // O coração por dentro fica aberto no corte que mostra a peça da etapa. Isolada, ela aparece inteira.
    const open = inner ? { cut: alone ? 0 : engine.current?.through(selected) ?? defaultCut, axis: fourChambers } : { cut: 0 };
    setOpt(old => ({ ...old, selected, solo: alone, hidden: [], spread: 0, flow: false, ...open }));
    engine.current?.focus(solo ? selected : null);
  }, [parts, inner]);
  const hidden = (id: number) => (opt.solo ? id !== opt.selected : opt.hidden.includes(id));
  const vascularPreset = vascularHeart && !opt.solo && cardiacFilters.find(([filter]) =>
    parts.every(part => showCardiacPart(part.raw, filter) === !hidden(part.id)))?.[0];
  function patch(changes: Partial<Settings>) {
    setOpt((old) => ({ ...old, ...changes }));
  }

  const [practice, setPractice] = useState<{ targets: string[]; attempts: string[] }>();
  function challenge() {
    const pool = [...new Set(parts.filter((p) => !hidden(p.id)).map((p) => p.name))];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    setPractice({ targets: pool.slice(0, 3), attempts: [] });
    setOpen(false);
    patch({ selected: null, flow: false });
  }
  const showLabels =
    !guided && names !== "off" && !inside && !tools && !practice && !opt.flow && !cuts && !bedside?.inline;
  const hideKey = showLabels && names === "quiz";
  const target = practice?.targets[practice.attempts.length];
  function select(id: number | null, atom?: Atom) {
    setAtom(atom);
    setOpt((old) => ({
      ...old,
      selected: id,
      solo: old.solo && id !== null,
      hidden: old.hidden.filter((n) => n !== id),
    }));
    setOpen(false);
  }
  useEffect(() => {
    setLesions([]);
    selectVessel(0);
    const controller = new AbortController();
    const error = () => {
      if (!controller.signal.aborted) setFailed(true);
    };
    loadLab(s, translate, controller.signal, vascularHeart)
      .then((model) => {
        if (controller.signal.aborted) {
          disposeModel(model);
          return;
        }
        try {
          engine.current = labEngine(
            canvas.current!,
            model,
            s,
            (id, atom, point) => {
              if (room.current?.inline) {
                if (point)
                  room.current.onRegion(
                    point.y > 2.39
                      ? "Cabeça"
                      : point.y < 0
                        ? "Pernas"
                        : Math.abs(point.x) > 0.7
                          ? "Braço"
                          : point.y > 1.35
                            ? "Tórax"
                            : "Abdome",
                  );
                return;
              }
              if (guidedRef.current) {
                const name = id === null ? null : model.items[id]?.name;
                if (name) pick.current?.(name);
                return;
              }
              select(id, atom);
              if (id !== null) {
                const name = model.items.find((p) => p.id === id)?.name;
                if (name)
                  setPractice((prev) =>
                    prev && prev.attempts.length < prev.targets.length
                      ? { ...prev, attempts: [...prev.attempts, name] }
                      : prev,
                  );
              }
            },
            error,
            (n, lines, partsWithCuts) => {
              setTargets(partsWithCuts);
              setOpt((old) =>
                old.threadPart !== undefined && !partsWithCuts.includes(old.threadPart)
                  ? { ...old, threadPart: partsWithCuts.length > 1 ? partsWithCuts[0] : undefined }
                  : old,
              );
              setCuts(n);
              setLines(lines);
              if (!n) patch({ keep: false, grip: false, aid: "none", source: 80 });
              else if (!lines) setOpt((old) => (old.aid === "thread" ? { ...old, aid: "none" } : old));
            },
            (t, name) => {
              if (timeline.current) timeline.current.value = String(Math.round(t * 1000));
              if (phaseLabel.current && phaseLabel.current.textContent !== name)
                phaseLabel.current.textContent = name;
            },
            setNotice,
            (done, total) => setPoints({ done, total }),
            overlay.current!,
            (stage, pct, pending) => {
              setGesture({ stage, pct, pending });
              if (stage === "knot" || (stage === "pull" && pct > 0))
                setOpt((old) => (old.keep ? { ...old, keep: false } : old));
            },
            setPins,
            (next, key) => {
              setLesions(next);
              selectVessel((old) => key ?? (next.some((l) => l.key === old) ? old : (next.at(-1)?.key ?? 0)));
            },
          );
          setParts(model.items.map(({ name, id, raw, color, system }) => ({ name, id, raw, color, system })));
        } catch {
          disposeModel(model);
          error();
        }
      })
      .catch(error);
    return () => {
      controller.abort();
      engine.current?.dispose();
      engine.current = null;
    };
  }, [s, translate, retry, vascularHeart]);
  useEffect(() => {
    engine.current?.breathing(bedside?.rate ?? 15);
  }, [bedside?.rate, ready]);
  useEffect(() => {
    if (bedside?.focus && bedside.inline && ready) engine.current?.region(bedside.focus.y);
  }, [bedside?.focus, ready]);
  useEffect(() => {
    if (!bedside?.inline) return;
    leave();
    setPractice(undefined);
    setOpen(false);
    setAtom(undefined);
    setOpt((old) => ({ ...defaults(s), playing: old.playing, source: old.source, bleed: old.bleed }));
    const frame = requestAnimationFrame(() => engine.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [bedside?.inline, ready, s]);
  useEffect(() => {
    engine.current?.update({ ...opt, guided, labels: showLabels });
  }, [opt, parts, showLabels, guided]);
  function leave() {
    engine.current?.exit();
    setInside(false);
  }
  // Separar com nomes: afasta as peças a partir do centro e mostra o nome de cada uma.
  const spreading = useRef(0);
  const separated = opt.spread >= 40;
  useEffect(() => () => cancelAnimationFrame(spreading.current), []);
  function separate() {
    const from = opt.spread,
      to = separated ? 0 : 60,
      start = performance.now();
    cancelAnimationFrame(spreading.current);
    if (to) {
      setExceptions([]);
      setNames("all");
      setPractice(undefined);
      // No coração por dentro o corte fica: cada peça se afasta já aberta.
      patch({ solo: false, cut: inner ? opt.cut : 0 });
    }
    // A câmera recua na mesma proporção em que as peças se afastam do centro.
    const frame = (spread: number) => 1 + (0.7 * spread) / 60;
    let last = frame(from);
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / 520);
      const eased = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      const spread = from + (to - from) * eased;
      patch({ spread: Math.round(spread) });
      engine.current?.move(Math.log(frame(spread) / last) / Math.log(0.83));
      last = frame(spread);
      if (k < 1) spreading.current = requestAnimationFrame(step);
    };
    spreading.current = requestAnimationFrame(step);
  }
  const place = zoomContextForLab(s, zoomOrgan);
  function enter() {
    patch({ cut: 0, spread: 0, radius: 0, blade: false, grip: false });
    setInside(true);
    engine.current?.enter(opt.selected);
    setOpen(false);
  }
  function reset() {
    leave();
    engine.current?.undo(true);
    engine.current?.seek(0);
    setPractice(undefined);
    setSpot(null);
    setOpt(defaults(s, inner));
    setQuery("");
    setAtom(undefined);
    engine.current?.focus();
  }
  function toggle(id: number) {
    setPractice(undefined);
    const hide = hidden(id) ? [] : [id];
    const previous = opt.solo ? parts.filter((p) => hidden(p.id)).map((p) => p.id) : opt.hidden;
    const next = previous.filter((n) => n !== id).concat(hide);
    if (next.length >= parts.length) return;
    if (hide.length && opt.selected === id) {
      patch({ selected: null });
      setAtom(undefined);
    }
    patch({ solo: false, hidden: next, flow: false });
  }
  function isolate() {
    leave();
    setPractice(undefined);
    patch({ solo: !opt.solo, cut: 0, spread: 0, flow: false });
    engine.current?.update({ ...opt, spread: 0, cut: 0, flow: false });
    engine.current?.focus(opt.solo ? null : opt.selected);
  }
  const matches = parts.filter((p) => normalize(p.name + " " + p.raw).includes(normalize(query)));
  if (vascularHeart) {
    const rank = (part: PartInfo) => (hidden(part.id) ? 4 : 0) +
      (showCardiacPart(part.raw, "coronary") ? 0 : cardiacPart(part.raw)?.vessel ? 1 : 2);
    matches.sort((a, b) => rank(a) - rank(b));
  }
  const hideZoomOrgan = !bedside && !backLabel && place.level === "orgao";
  return (
    <div className={"fl-lab" + (bedside?.inline ? " fl-inline" : "")} ref={lab} data-guided={guided} data-inner={inner && !inside && !tools ? "" : undefined}>
      <header className="fl-header" data-hide-organ={hideZoomOrgan || undefined}>
        <button
          aria-label={
            backLabel ? "Voltar para " + backLabel : bedside ? "Voltar à consulta" : "Voltar ao atlas"
          }
          onClick={() => change()}
        >
          <ArrowLeft />
          <span>{backLabel ?? (bedside ? "Consulta" : "Atlas")}</span>
        </button>
        <div className="fl-brand">
          Flora <em>Lab</em>
        </div>
        {!bedside && !backLabel && (
          <ZoomLadder
            current={place.level}
            organ={place.organ}
            compact
            onZoom={(level, organ) =>
              navigate(level === "corpo" || !organ ? "/medicina/anatomia/3d" : "?orgao=" + organ + "&escala=" + level)
            }
          />
        )}
        {document.fullscreenEnabled && (
          <button
            aria-label="Alternar tela cheia"
            onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen();
              else void lab.current?.requestFullscreen().catch(() => {});
            }}
          >
            <Maximize />
          </button>
        )}
      </header>
      <aside className="fl-rail" data-open={open}>
        {guided && route && onStudy ? (
          <GuidedStudy specimen={s} route={route} pick={pick} show={showStep}
            close={() => { showStep(); onStudy(s, false); }} change={id => onStudy(id, true)} />
        ) : <>
        <div className="fl-pick">
          {route && ready && !tools && !cuts && !inside && <button className="fg-start" onClick={() => {
            setPractice(undefined);
            setOpen(false);
            onStudy?.(s, true);
          }}>Estudo guiado</button>}
          <select
            disabled={!!bedside || !!backLabel}
            value={s}
            aria-label="Modelo"
            onChange={(e) => change(e.target.value as Specimen)}
          >
            {bedside || backLabel
              ? group.items.map((k) => (
                  <option key={k} value={k}>
                    {specimens[k][0]}
                  </option>
                ))
              : collections.map((c) => (
                  <optgroup key={c.title} label={c.title}>
                    {c.items.map((k) => (
                      <option key={k} value={k}>
                        {specimens[k][0]}
                      </option>
                    ))}
                  </optgroup>
                ))}
          </select>
          <button className="fl-mobile" onClick={() => setOpen(!open)}>
            <Layers /> {open ? "Fechar" : "Estruturas"}
          </button>
        </div>
        <div className="fl-catalog">
          {!bedside && !backLabel && !tools && !cuts && !isMicro(s) && <button className="fg-start" onClick={()=>navigate("?sistema=gut")}>Ver em movimento no corpo</button>}
          <p>{description}</p>
          {vascularHeart && ready && !tools && !cuts && !inside && !practice && (
            <div className="fl-steps fl-vessels" role="group" aria-label="Vasos do coração">
              {cardiacFilters.map(([filter, title]) => {
                const mask = parts.filter(p => !showCardiacPart(p.raw, filter)).map(p => p.id);
                return <button key={filter} aria-pressed={vascularPreset === filter}
                  onClick={() => {
                    patch({ hidden: mask, solo: false, selected: null, spread: 0, cut: 0 });
                    engine.current?.focus(null);
                  }}>{title}</button>;
              })}
            </div>
          )}
          {((isMicro(s) && !["myocyte", "neuron", "alveolus", "proximalCell", "hepatocyte"].includes(s)) || s === "heart") && <button className="fg-start" onClick={()=>navigate("?sistema=viagem")}>Viajar pelo sangue</button>}
          {s === "eye" && (
            <div className="fl-eye">
              <button className="fg-start" aria-pressed={eyeState.near} onClick={() => steerEye({ near: !eyeState.near })}>
                {eyeState.near ? "Olhar ao longe" : "Olhar de perto"}
              </button>
              <button className="fg-start" aria-pressed={eyeState.bright} onClick={() => steerEye({ bright: !eyeState.bright })}>
                {eyeState.bright ? "Luz fraca" : "Luz forte"}
              </button>
              <small>
                De perto, o cristalino engrossa até o foco cair na retina; na luz forte, a íris fecha a pupila. Óptica:{" "}
                <a href="https://openstax.org/books/college-physics-2e/pages/26-1-physics-of-the-eye" target="_blank" rel="noreferrer">
                  OpenStax · Física do olho ↗
                </a>
              </small>
            </div>
          )}
          {s === "mitosis" && (
            <div className="fl-mitosis">
              <div className="fl-phases" role="group" aria-label="Fases da mitose">
                {mitosisPhases.map((phase, i) => (
                  <button
                    key={phase.name}
                    aria-pressed={mitosis.phase === i}
                    onClick={() => steerMitosis({ t: phaseMoments[i], playing: false })}
                  >
                    {phase.name.split(" · ")[0]}
                  </button>
                ))}
              </div>
              <button className="fg-start" onClick={() => steerMitosis({ playing: !mitosis.playing })}>
                {mitosis.playing ? "Pausar" : "Continuar a divisão"}
              </button>
              <p>
                <b>{mitosisPhases[mitosis.phase].name}</b> {mitosisPhases[mitosis.phase].text}
              </p>
              <small>
                Na célula, a mitose toda leva de 1 a 2 horas, e a anáfase, poucos minutos.{" "}
                <a href="https://openstax.org/books/anatomy-and-physiology-2e/pages/3-5-cell-growth-and-division" target="_blank" rel="noreferrer">
                  OpenStax · Divisão celular ↗
                </a>
              </small>
            </div>
          )}
          {(s === "lung" || s === "alveolus") && !backLabel && (
            <button className="fg-start" onClick={() => navigate(lumenHref("via-aerea"))}>Entrar com o ar, do nariz ao alvéolo</button>
          )}
          {(s === "heart" || s === "myocyte") && !backLabel && (
            <button className="fg-start" onClick={() => navigate(lumenHref("sangue"))}>Entrar no coração e seguir o sangue</button>
          )}
          {(s === "brain" || s === "neuron") && !backLabel && (
            <button className="fg-start" onClick={() => navigate(lumenHref("ventriculos"))}>Entrar nos ventrículos, os espaços do cérebro</button>
          )}
          {(s === "liver" || s === "lobule") && !backLabel && (
            <button className="fg-start" onClick={() => navigate(lumenHref("vias-biliares"))}>Seguir a bile até o duodeno</button>
          )}
          {(s === "left" || s === "right" || s === "nephron") && !backLabel && (
            <button className="fg-start" onClick={() => navigate(lumenHref("urina"))}>Seguir o xixi, do rim até sair</button>
          )}
          {(s === "liver" || s === "lobule") && !backLabel && (
            <button className="fg-start" onClick={() => navigate(lumenHref("digestao", "duodeno"))}>Entrar no intestino delgado</button>
          )}
          {s==="blood"&&<button className="fg-start" onClick={()=>change("hb")}>Dentro da hemácia · Hemoglobina</button>}
          {!backLabel && (s==="hepatocyte" || s==="proximalCell") && <button className="fg-start" onClick={() => navigate("?orgao=" + (s==="hepatocyte" ? "liver" : "kidneys") + "&escala=tecido")}>
            {s==="hepatocyte" ? "Ver o tecido do fígado" : "Ver o tecido do rim"}
          </button>}
          {(s==="cell"||s==="hepatocyte"||s==="proximalCell"||isBacterium(s))&&<button className="fg-start" onClick={()=>change("ribosome")}>{isBacterium(s)?"Comparar com o ribossomo humano":"Ver um ribossomo de perto"}</button>}
          {isBody(s) && ready && (
            <div className="fl-steps">
              {bodyViews.map(({ title, systems }) => {
                const mask = bodyMask(parts, systems);
                return (
                  <button
                    key={title}
                    disabled={gesture.pending}
                    aria-pressed={!opt.solo && mask.length === opt.hidden.length && mask.every(hidden)}
                    onClick={() => {
                      leave();
                      setPractice(undefined);
                      patch({
                        solo: false,
                        aid: "none",
                        threadPart: undefined,
                        keep: false,
                        selected: null,
                        cut: 0,
                        spread: 0,
                        hidden: mask,
                      });
                      setOpen(false);
                    }}
                  >
                    {title}
                  </button>
                );
              })}
              <select
                aria-label="Enquadrar região do corpo"
                className="fl-region"
                value=""
                disabled={gesture.pending}
                onChange={(event) => {
                  leave();
                  const region = bodyRegions[Number(event.target.value)];
                  if (region) {
                    const [, y, x, height, view] = region;
                    if (opt.solo || parts.every((p) => hidden(p.id) || p.system === "organ")) {
                      setPractice(undefined);
                      patch({
                        solo: false,
                        selected: null,
                        hidden: [],
                        cut: 0,
                        spread: 0,
                        aid: "none",
                        threadPart: undefined,
                      });
                    }
                    engine.current?.region(y, x, height, view === "posterior");
                  } else engine.current?.focus();
                  setOpen(false);
                }}
              >
                <option value="" disabled>
                  Explorar por região
                </option>
                <option value="-1">Corpo inteiro</option>
                {bodyRegions.map(([name], i) => (
                  <option key={name} value={i}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="fl-label">
            <strong>Estruturas</strong>
            <span>
              {opt.solo ? 1 : parts.length - opt.hidden.length} de {parts.length}
            </span>
          </div>

          {ready && (
            <div className="fl-steps">
              {opt.solo ? (
                <button onClick={isolate}>Sair do isolamento</button>
              ) : (
                opt.hidden.length > 0 && !vascularPreset && (
                  <>
                    <button onClick={() => toggle(opt.hidden[opt.hidden.length - 1])}>
                      Repor {parts.find((p) => p.id === opt.hidden[opt.hidden.length - 1])?.name}
                    </button>
                    <button onClick={() => patch({ hidden: [] })}>Mostrar todas</button>
                  </>
                )
              )}
              {!tools && !inside && !opt.solo && !practice && parts.length - opt.hidden.length > 1 && (
                <button onClick={challenge}>Praticar no modelo</button>
              )}
              {practice && <button onClick={() => setPractice(undefined)}>Encerrar prática</button>}
            </div>
          )}
          <label className="fl-search">
            <Search />
            <input
              placeholder="Buscar no modelo"
              type="search"
              aria-label="Buscar no modelo"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="fl-list">
            {matches.map((p) => (
              <div key={p.id} data-active={opt.selected === p.id} data-hidden={hidden(p.id)}>
                <button onClick={() => select(p.id)} title={hideKey ? undefined : p.raw}>
                  <i style={{ background: p.color }} />
                  {hideKey && !exceptions.includes(p.id) ? "Estrutura " + (p.id + 1) : p.name}
                </button>
                <button
                  aria-label={
                    (hidden(p.id) ? "Mostrar " : "Ocultar ") + (hideKey ? "estrutura " + (p.id + 1) : p.name)
                  }
                  disabled={!hidden(p.id) && (opt.solo || opt.hidden.length === parts.length - 1)}
                  onClick={() => toggle(p.id)}
                >
                  {hidden(p.id) ? <EyeOff /> : <Eye />}
                </button>
              </div>
            ))}
            {ready && !matches.length && <p>Nenhuma estrutura encontrada.</p>}
          </div>
          <div className="fl-source">
            <a href={url} target="_blank" rel="noreferrer">
              {credit}
            </a>
            <small>
              {isMolecule(s)
                ? "A água e os átomos de hidrogênio não aparecem. O tamanho das bolinhas é ilustrativo."
                : s === "blood"
                  ? "Todas as células no mesmo tamanho relativo."
                  : s === "mitosis"
                    ? "Aparecem 4 dos 46 cromossomos. Aqui todas as fases duram o mesmo; na célula, não."
                    : isMicro(s)
                      ? "Desenho para estudo, sem escala."
                  : "A forma vem de um modelo de anatomia. A cor e a textura são ilustrativas."}
            </small>
          </div>
        </div>
        </>}
      </aside>
      <main
        className="fl-stage"
        data-motion={moving}
        data-care={extra ? opt.aid : "none"}
        data-edit={opt.blade && bleedingCuts}
        data-blade={opt.blade && !opt.grip && !extra}
        data-grip={opt.grip}
      >
        <canvas
          key={retry}
          ref={canvas}
          style={{ cursor: opt.radius ? "crosshair" : undefined }}
          aria-label={"Modelo 3D de " + label}
        />

        {showLabels && (
          <div className="fl-labels">
            <svg width="100%" height="100%" aria-hidden="true">
              <defs>
                <marker id="fl-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">
                  <path d="M0 0 L6 3 L0 6 Z" fill="#f8dfab" />
                </marker>
              </defs>
              {pins.map((p) => (
                <line
                  key={p.id}
                  x1={p.left ? "3.5%" : p.narrow ? "83%" : "90%"}
                  x2={p.x * 100 + "%"}
                  y1={p.row * 100 + "%"}
                  y2={p.y * 100 + "%"}
                  stroke="#f8dfab"
                  strokeWidth="1.5"
                  markerEnd="url(#fl-arrow)"
                />
              ))}
            </svg>
            {pins.map((p) => {
              if (inner) {
                const place = interiorSpots[p.id - spotBase], quiz = names === "quiz" && !exceptions.includes(p.id);
                const text = quiz ? "?" : place?.name ?? interiorName(parts[p.id]?.raw ?? "");
                return (
                  <button
                    key={p.id}
                    className="fl-plain"
                    aria-label={quiz ? "Revelar estrutura" : "Saber mais: " + text}
                    aria-pressed={place ? spot === p.id - spotBase : opt.selected === p.id}
                    style={{ top: p.row * 100 + "%", ...(p.left ? { left: "1.5%" } : { right: "9%" }) }}
                    onClick={() => {
                      if (quiz) { setExceptions((old) => [...old, p.id]); return; }
                      setSpot(place ? p.id - spotBase : null);
                      select(place ? null : p.id);
                    }}
                  >
                    {text}
                  </button>
                );
              }
              const shown = (names === "all") !== exceptions.includes(p.id);
              return (
                <button
                  key={p.id}
                  style={{ top: p.row * 100 + "%", ...(p.left ? { left: "1.5%" } : { right: "8%" }) }}
                  aria-expanded={shown}
                  aria-label={
                    shown ? (isMicro(s)&&names==="all"&&opt.selected!==p.id?"Estudar ":"Ocultar nome de ") + parts[p.id]?.name : "Revelar estrutura " + (p.id + 1)
                  }
                  onClick={() => {
                    if(isMicro(s)&&shown&&names==="all"&&opt.selected!==p.id){select(p.id);return}
                    setExceptions((old) => old.includes(p.id) ? old.filter((i) => i !== p.id) : [...old, p.id])
                  }}
                >
                  <b>{String(p.id + 1).padStart(2, "0")}</b>
                  {shown ? parts[p.id]?.name : "?"}
                </button>
              );
            })}
          </div>
        )}
        {practice && (
          <div className="fl-challenge" role="status">
            {target ? (
              <b>
                Toque no modelo · {practice.attempts.length + 1}/{practice.targets.length} · {target}
              </b>
            ) : (
              <b>
                {practice.attempts.filter((a, i) => a === practice.targets[i]).length} de{" "}
                {practice.targets.length} acertos
              </b>
            )}
            {target && <span>Use o corte ou a separação para ver estruturas internas.</span>}
            {practice.attempts.map((a, i) => (
              <span key={i}>
                {a === practice.targets[i] ? "✓ " + a : "Você marcou " + a + " · Alvo " + practice.targets[i]}
              </span>
            ))}
            <button onClick={() => setPractice(undefined)}>Encerrar prática</button>
          </div>
        )}
        <div ref={overlay} className="fl-needle" aria-hidden="true" hidden>
          <i className="fl-entry" />
          <i className="fl-exit" />
          <i className="fl-handle" />
          <i className="fl-loop" />
        </div>
        {!ready ? (
          <div className="fl-status" role="status">
            {failed ? (
              <>
                Não foi possível abrir o modelo. Verifique o WebGL 2.
                <button
                  onClick={() => {
                    reset();
                    setParts([]);
                    setRetry((n) => n + 1);
                    setFailed(false);
                  }}
                >
                  Tentar novamente
                </button>
              </>
            ) : (
              "Preparando " + label + "…"
            )}
          </div>
        ) : (
          <>
            {bedside?.inline && (
              <div className="bed-overlay">
                <button onClick={() => engine.current?.focus()} aria-label="Enquadrar corpo">
                  <Focus />
                </button>
                <button onClick={() => patch({ playing: !opt.playing })}>
                  {opt.playing ? "Pausar" : "Animar"}
                </button>
                <button onClick={bedside.expand}>
                  <Scissors />
                  Cirurgia 3D
                </button>
              </div>
            )}
            {!guided && <div className="fl-view">
              {vascularHeart && !tools && !cuts && !inside && !practice && <button onClick={()=>navigate(coronaryHref)}><Droplets/>Seguir o sangue</button>}
              {s === "heart" && !tools && !cuts && !inside && !practice && onStudy && (
                <button className="fl-enter" onClick={() => navigate(vascularHeart
                  ? "?lab=heart&orgao=heart&vista=interna" : "?lab=heart&orgao=heart")}>
                  <Layers />{vascularHeart ? "Câmaras e valvas" : "Coração com vasos"}
                </button>
              )}
              {(!vascularHeart || inside) &&
              <button
                className="fl-enter"
                onClick={() => {
                  setPractice(undefined);
                  if (inside) leave();
                  else enter();
                }}
              >
                {inside ? <ArrowLeft /> : <DoorOpen />}
                {inside ? "Sair do interior" : "Entrar no modelo"}
              </button>}
              {!inside && !tools && !practice && !opt.flow && !cuts && !isMolecule(s) && (
                <>
                  <button
                    aria-pressed={names !== "off"}
                    onClick={() => {
                      setExceptions([]);
                      setNames(names === "off" ? "all" : "off");
                    }}
                  >
                    Setas
                  </button>
                  {parts.length > 2 && (
                    <button aria-pressed={separated} onClick={separate}>
                      {separated ? <Shrink /> : <Expand />}
                      {separated ? "Juntar peças" : "Separar com nomes"}
                    </button>
                  )}
                  {names !== "off" && (
                    <button
                      onClick={() => {
                        if (names === "all") {
                          setQuery("");
                          if (!opt.solo) select(null);
                        }
                        setNames(names === "all" ? "quiz" : "all");
                        setExceptions([]);
                      }}
                    >
                      {names === "all" ? "Ocultar nomes" : "Mostrar nomes"}
                    </button>
                  )}
                </>
              )}
              {!inside && (group === collections[0] || isBody(s)) && (
                <button
                  aria-pressed={tools}
                  onClick={() => {
                    setNotice("");
                    setPractice(undefined);
                    patch({ radius: 0, blade: !tools, keep: false, grip: false, flow: false, aid: "none" });
                  }}
                >
                  <Scissors />
                  {tools ? "Concluir" : "Bisturi"}
                </button>
              )}
              {opt.blade && bleedingCuts && (
                <button
                  aria-pressed={opt.grip}
                  onClick={() => {
                    setNotice("");
                    patch({ grip: !opt.grip, keep: opt.keep, aid: "none" });
                  }}
                >
                  {opt.grip ? "Bisturi" : "Pinça"}
                </button>
              )}
              {opt.blade &&
                bleedingCuts &&
                (["suction", "thread"] as const)
                  .filter((mode) => mode === "suction" || lines > 0)
                  .map((mode) => (
                    <button
                      key={mode}
                      aria-pressed={opt.aid === mode}
                      onClick={() => {
                        setNotice("");
                        patch({
                          aid: opt.aid === mode ? "none" : mode,
                          threadPart:
                            mode === "thread" && opt.aid !== mode && targets.length > 1
                              ? targets[0]
                              : undefined,
                          grip: false,
                          keep: opt.aid !== mode && opt.keep,
                          bleed: mode === "suction" ? true : opt.bleed,
                        });
                      }}
                    >
                      {mode === "suction" ? "Aspirar" : "Pontos"}
                    </button>
                  ))}
              {s === "heart" && !vascularHeart && !tools && (
                <button
                  aria-pressed={opt.flow}
                  onClick={() => {
                    setPractice(undefined);
                    patch({ flow: !opt.flow, cut: opt.cut || defaultCut, axis: opt.cut ? opt.axis : fourChambers, spread: 0, solo: false, hidden: [] });
                  }}
                >
                  <Droplets />
                  Fluxo
                </button>
              )}
              {isMolecule(s) && (
                <button aria-pressed={!opt.filled} onClick={() => patch({ filled: !opt.filled })}>
                  <AtomIcon />
                  {opt.filled ? "Reduzir átomos" : "Raio completo"}
                </button>
              )}
            </div>}
            {moving && (
              <div className="fl-motion">
                <button
                  aria-label={opt.playing ? "Pausar ciclo" : "Reproduzir ciclo"}
                  onClick={() => patch({ playing: !opt.playing })}
                >
                  {opt.playing ? <Pause /> : <Play />}
                </button>
                <div className="fl-clock">
                  <div>
                    <span ref={phaseLabel} />
                    <small>
                      {s === "heart" ? "72 bpm" : (bedside?.rate ?? 15) + " resp/min"} · simulação
                    </small>
                  </div>
                  <input
                    ref={timeline}
                    aria-label="Fase do ciclo"
                    type="range"
                    min="0"
                    max="1000"
                    defaultValue="0"
                    onChange={(e) => {
                      patch({ playing: false });
                      engine.current?.seek(Number(e.target.value) / 1000);
                    }}
                  />
                </div>
                <select
                  aria-label="Velocidade do ciclo"
                  value={opt.speed}
                  onChange={(e) => patch({ speed: Number(e.target.value) })}
                >
                  <option value="0.25">0,25×</option>
                  <option value="0.5">0,5×</option>
                  <option value="1">1×</option>
                  <option value="1.5">1,5×</option>
                </select>
              </div>
            )}
            {opt.flow && (
              <div className="fl-flow">
                Trajetos ilustrativos · Hemácias ampliadas
                <br />
                <i /> Mais oxigênio <i /> Menos oxigênio
              </div>
            )}
            {!inside && !opt.flow && (tools || cuts > 0) && (
              <div className="fl-scalpel">
                {opt.blade && bleedingCuts && (
                  <div className="fl-bleed-controls">
                    <button
                      aria-pressed={opt.source === 0}
                      onClick={() => {
                        if (opt.source > 0) previousRate.current = opt.source;
                        patch({ source: opt.source ? 0 : previousRate.current, bleed: true });
                      }}
                    >
                      {opt.source ? (injury ? "Pausar tudo" : "Estancar") : "Retomar"}
                    </button>
                    <label>
                      Sangramento{" "}
                      <input
                        type="range"
                        aria-label="Intensidade do sangramento"
                        value={opt.source}
                        onChange={(e) => patch({ source: Number(e.target.value), bleed: true })}
                      />
                      <b>{opt.source}%</b>
                    </label>
                  </div>
                )}
                {opt.blade && injury && !extra && (
                  <div className="fl-bleed-controls fl-vessel">
                    <select
                      aria-label="Lesão vascular"
                      value={injury.key}
                      onChange={(e) => selectVessel(+e.target.value)}
                    >
                      {lesions.map((l) => (
                        <option key={l.key} value={l.key}>
                          #{l.key} · {l.name}
                          {l.clamped ? " · pinçada" : ""}
                        </option>
                      ))}
                    </select>
                    <button
                      aria-pressed={injury.clamped}
                      onClick={() => engine.current?.toggleVessel(injury.key)}
                    >
                      {injury.clamped ? "Soltar vaso" : "Pinçar vaso"}
                    </button>
                    <small role="status">
                      {injury.kind === "artery" ? "Artéria · pulsátil" : "Veia · contínuo"} ·{" "}
                      {injury.clamped
                        ? "Pinça aplicada"
                        : !opt.bleed
                          ? "Sangue oculto"
                          : !opt.source
                            ? "Fluxo geral pausado"
                            : hidden(injury.partId)
                              ? "Vaso oculto"
                              : "Aberta"}{" "}
                      ·{" "}
                      <a
                        target="_blank"
                        rel="noreferrer"
                        href="https://www.ncbi.nlm.nih.gov/sites/books/NBK535393/?report=reader"
                      >
                        Simulação didática ↗
                      </a>
                    </small>
                  </div>
                )}
                {extra && opt.aid === "thread" && (
                  <div className="fl-bleed-controls fl-sewing-controls">
                    {targets.length > 1 && (
                      <label className="fl-target">
                        Suturar
                        <select
                          aria-label="Camada da sutura"
                          value={opt.threadPart ?? ""}
                          disabled={gesture.pending}
                          onChange={(e) => {
                            setNotice("");
                            patch({
                              threadPart: e.target.value === "" ? undefined : Number(e.target.value),
                              keep: false,
                            });
                          }}
                        >
                          {targets.map((id) => (
                            <option key={id} value={id}>
                              {parts[id]?.name}
                            </option>
                          ))}
                          <option value="">Todas as incisões</option>
                        </select>
                      </label>
                    )}
                    <span>
                      {points.done}/{points.total} pontos
                    </span>
                    <strong className="fl-step">
                      {points.done === points.total
                        ? "Concluído"
                        : { pass: "1 · Agulha", pull: "2 · Tensão", knot: "3 · Nó" }[gesture.stage] +
                          " " +
                          gesture.pct +
                          "%"}
                    </strong>
                    <button
                      aria-label="Desfazer ponto"
                      disabled={!points.done && !gesture.pending}
                      onClick={() => engine.current?.undoStitch()}
                    >
                      <Undo2 /> {gesture.pending ? "Cancelar" : "Ponto"}
                    </button>
                    <div className="fl-guide" role="status">
                      {points.done === points.total
                        ? opt.threadPart === undefined
                          ? "Todos os pontos foram fechados"
                          : "Pontos desta camada fechados"
                        : instruction + (opt.keep ? " · A pinça solta ao tensionar" : "")}
                    </div>
                  </div>
                )}
                {tools && !opt.grip && !extra && (
                  <button
                    aria-label={opt.blade ? "Usar janela circular" : "Voltar ao bisturi"}
                    onClick={() => {
                      setNotice("");
                      patch({ blade: !opt.blade, grip: false, keep: false, radius: opt.blade ? 18 : 0 });
                    }}
                  >
                    {opt.blade ? <CircleDashed /> : <Scissors />}
                    {opt.blade ? "Janela" : "Bisturi"}
                  </button>
                )}
                {(opt.grip || opt.keep) && (
                  <button aria-pressed={opt.keep} onClick={() => patch({ keep: !opt.keep })}>
                    {opt.keep ? "Soltar" : "Manter tração"}
                  </button>
                )}
                {!extra && (opt.blade || lines > 0) && (
                  <button
                    aria-pressed={opt.bleed}
                    aria-label="Sangramento"
                    title="Sangramento ilustrativo"
                    onClick={() => patch({ bleed: !opt.bleed })}
                  >
                    <Droplets />
                    Sangue
                  </button>
                )}
                {!extra && lines > 0 && opt.radius === 0 && (
                  <label>
                    Afastar
                    <input
                      aria-label="Afastar bordas"
                      type="range"
                      value={opt.pull}
                      onChange={(e) => patch({ pull: Number(e.target.value) })}
                    />
                  </label>
                )}
                {opt.radius > 0 && (
                  <label>
                    Raio
                    <input
                      type="range"
                      aria-label="Raio da abertura"
                      value={opt.radius}
                      min="3"
                      max="42"
                      onChange={(e) => patch({ radius: Number(e.target.value) })}
                    />
                  </label>
                )}
                {!extra && (
                  <button
                    disabled={!cuts}
                    aria-label="Desfazer abertura"
                    onClick={() => engine.current?.undo()}
                  >
                    <Undo2 /> {cuts}/{maxWindows}
                  </button>
                )}
              </div>
            )}
            <div className="fl-tools">
              {opt.blade && points.total > points.done && !gesture.pending && (
                <button
                  aria-label="Ampliar próximo ponto"
                  title="Ampliar próximo ponto"
                  onClick={() => {
                    patch({ cut: 0 });
                    engine.current?.focusWound();
                  }}
                >
                  <Focus />
                </button>
              )}
              <button
                aria-label="Restaurar modelo"
                title="Restaurar modelo"
                onClick={() => {
                  if (guided) {
                    showStep(current?.name, opt.solo);
                    return;
                  }
                  if (
                    !cuts ||
                    window.confirm("Restaurar o modelo e remover todos os cortes e pontos desta sessão?")
                  )
                    reset();
                }}
              >
                <RotateCcw />
              </button>
              <button
                aria-label={inside ? "Avançar" : "Ampliar"}
                title={inside ? "Avançar" : "Ampliar"}
                onClick={() => engine.current?.move(1)}
              >
                {inside ? <ChevronUp /> : <Plus />}
              </button>
              <button
                aria-label={inside ? "Recuar" : "Reduzir"}
                title={inside ? "Recuar" : "Reduzir"}
                onClick={() => engine.current?.move(-1)}
              >
                {inside ? <ChevronDown /> : <Minus />}
              </button>
              <button
                aria-label="Centralizar"
                title="Centralizar"
                onClick={() => (inside ? enter() : engine.current?.focus(opt.selected))}
              >
                <Crosshair />
              </button>
            </div>
            {inside && <div className="fl-reticle" aria-hidden="true" />}
            {inner && spot !== null && !current && !tools && !inside && (
              <div className="fl-card">
                <div>
                  <strong>{interiorSpots[spot].name}</strong>
                  <button aria-label="Fechar" onClick={() => setSpot(null)}><X /></button>
                </div>
                <small>{interiorSpots[spot].note} <a href={interiorSpots[spot].source[1]} target="_blank" rel="noreferrer">{interiorSpots[spot].source[0]}</a></small>
              </div>
            )}
            {current && !guided && !tools && (
              <div className="fl-card">
                <div>
                  <strong>{selectedName}</strong>
                  <button
                    aria-label="Limpar seleção"
                    onClick={() => {
                      if (opt.solo) isolate();
                      select(null);
                    }}
                  >
                    <X />
                  </button>
                </div>
                {isMicro(s)&&!hideKey&&<small>{current.raw}</small>}
                {vascularHeart && !practice && !hideKey && <small>{cardiacPart(current.raw)?.note}</small>}
                {inner && !practice && !hideKey && interiorParts[current.raw] && (
                  <small>{interiorParts[current.raw].note} <a href={interiorParts[current.raw].source[1]} target="_blank" rel="noreferrer">{interiorParts[current.raw].source[0]}</a></small>
                )}
                {atom && (
                  <small>
                    {elements[atom.element] ?? atom.element} · {atom.name} · {atom.residue} {atom.number} ·{" "}
                    {atom.chain} · ({atom.x}, {atom.y}, {atom.z}) Å
                  </small>
                )}
                <div>
                  <button onClick={isolate}>
                    <Scan />
                    {opt.solo ? "Mostrar tudo" : "Isolar"}
                  </button>
                  <button onClick={() => (inside ? enter() : engine.current?.focus(opt.selected))}>
                    <Focus />
                    {inside ? "Ir até aqui" : "Focar"}
                  </button>
                  {!opt.solo && opt.hidden.length < parts.length - 1 && (
                    <button onClick={() => toggle(current.id)}>
                      <EyeOff />
                      Ocultar
                    </button>
                  )}
                </div>
              </div>
            )}
            <div className="fl-hint">
              {guided
                ? opt.selected === null
                  ? "Gire e toque na estrutura"
                  : coarse
                    ? "Arraste para girar · Dois dedos para ampliar"
                    : "Arraste para girar · Roda do mouse para ampliar"
                : tools
                ? extra
                  ? notice ||
                    (opt.aid === "suction"
                      ? "Segure e passe o aspirador sobre o sangue · Estancar faz o sangue parar de sair"
                      : points.done === points.total
                        ? opt.threadPart === undefined
                          ? "Sutura concluída"
                          : "Camada concluída"
                        : gesture.stage === "pass"
                          ? "Escolha uma das marcas verdes ou use o par destacado"
                          : gesture.stage === "pull"
                            ? "A tensão aproxima as bordas · Solte e retome pelo círculo"
                            : "Complete uma volta para fixar o ponto")
                  : opt.grip
                    ? notice ||
                      (opt.keep
                        ? coarse
                          ? "Puxe a borda e solte o dedo para manter a tração. Use Soltar para relaxar."
                          : "Puxe a borda e solte o mouse para manter a tração. Use Soltar para relaxar."
                        : injury
                          ? "Toque no vaso cortado para pinçar ou soltar · Arraste uma borda para afastar o tecido"
                          : "Puxe uma borda com a pinça · Solte para ver o tecido voltar")
                    : cuts === maxWindows
                      ? "Limite de aberturas atingido. Desfaça uma para continuar."
                      : notice ||
                        (opt.blade
                          ? opt.keep
                            ? "Corte a camada exposta ou toque em Soltar para retirar a pinça"
                            : isBody(s)
                              ? "Arraste no tecido ou toque num vaso exposto para abrir uma lesão"
                              : "Arraste para cortar · Use a pinça para puxar uma borda · Sangramento ilustrativo"
                          : "Toque na camada para abrir uma janela · Arraste para girar")
                : inside
                  ? coarse
                    ? "Arraste para olhar em volta · Use Avançar e Recuar para andar · Dá para atravessar as paredes"
                    : "Arraste para olhar em volta · Teclas WASD ou roda do mouse para andar · Dá para atravessar as paredes"
                  : hideKey
                    ? "Toque nos números para revelar ou esconder cada nome"
                    : coarse
                      ? "Arraste para girar · Dois dedos para ampliar · Toque para identificar"
                      : "Arraste para girar · Roda do mouse para ampliar · Clique para identificar"}
            </div>
          </>
        )}
      </main>
      <footer className="fl-footer" data-open={adjustOpen}>
        {inside && (
          <div className="fl-walk">
            <strong>Câmera livre</strong>
            <button onClick={() => engine.current?.move(-2)}>Recuar</button>
            <button onClick={() => engine.current?.move(2)}>Avançar</button>
          </div>
        )}
        <button
          type="button"
          className="fl-adjust-toggle"
          aria-expanded={adjustOpen}
          onClick={() => setAdjustOpen((v) => !v)}
        >
          <SlidersHorizontal />
          {adjustOpen ? "Fechar ajustes" : "Ajustes"}
          {!adjustOpen && (opt.cut > 0 || opt.spread > 0 || opt.light !== 100) && (
            <span className="fl-adjust-dot" aria-hidden="true" />
          )}
        </button>
        <div className="fl-footer-controls">
          {!inside && (
            <>
              <select
                value={opt.axis}
                aria-label="Plano de corte"
                onChange={(e) => patch({ axis: Number(e.target.value) })}
              >
                {(inner ? [...sectionAxes, "Quatro câmaras"] : sectionAxes).map((a, i) => (
                  <option value={i} key={a}>
                    {a}
                  </option>
                ))}
              </select>
              <label>
                <span>
                  Corte <b>{opt.cut}%</b>
                </span>
                <input
                  type="range"
                  aria-label="Corte"
                  max="99"
                  value={opt.cut}
                  onChange={(e) => patch({ cut: Number(e.target.value), flow: inner && opt.flow })}
                />
              </label>
              <label>
                <span>
                  Separação <b>{opt.spread}%</b>
                </span>
                <input
                  type="range"
                  aria-label="Separação"
                  value={opt.spread}
                  onChange={(e) => patch({ spread: Number(e.target.value), flow: false })}
                />
              </label>
            </>
          )}
          <label className="fl-light">
            <span>
              <Sun /> Luz <b>{opt.light}%</b>
            </span>
            <input
              type="range"
              aria-label="Luz"
              min="20"
              max="200"
              value={opt.light}
              onChange={(e) => patch({ light: Number(e.target.value) })}
            />
          </label>
        </div>
      </footer>
    </div>
  );
}
