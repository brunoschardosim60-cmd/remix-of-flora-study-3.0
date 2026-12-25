import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useNavigate, type SetURLSearchParams } from "react-router-dom";
import { Activity, ArrowUpRight, Box, ChevronLeft, ChevronRight, CircleHelp, Dna, ExternalLink, Focus, ListOrdered, ListTree, Orbit, Pause, Play, SlidersHorizontal, X, Plus, Minus } from "lucide-react";
import type { createAtlas } from "./atlasRenderer";
import type { Part } from "./atlasLayers";
import type { Pin } from "./labLabels";
import { everyday, extensions, programs } from "./bodySystems";
import { placenta } from "./placentalStudy";
import { bodyGroups, eyePose, livingEntries, type BodyView } from "./livingAnatomy";
import { useMotionClock } from "./motionClock";
import { schemeScenes } from "./schemeScenes";
import { InsideButton, NamesSwitch, PinLayer, Schematic, StepCaption, StepText, Timeline, type NamesMode } from "./MotionScenes";
import { holdAt, insideOf, realPace, stepFocus } from "./motionSteps";
import { covered } from "./sceneRoom";
import { EcgStrip } from "./EcgStrip";
import "./bodyMotion.css";

type Engine = ReturnType<typeof createAtlas>;
type Pins = (Pin & { key: string })[];
/** Vistas do modo em movimento: as quatro do corpo e o esquema didático, que tem cena própria. */
export type MotionView = BodyView | "Esquema";
const allPrograms = [...programs, ...extensions, placenta];
const narrow = () => window.innerWidth <= 820;
const shortPhone = () => window.innerWidth <= 600 && (window.innerWidth <= 380 || window.innerHeight <= 700);
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Uma volta completa, em segundos: cinco por etapa, para dar tempo de ler enquanto acontece. */
const lap = { function: 20, growth: 26 };

/** `?sistema=` que abre o modo em movimento do atlas. Viagem do sangue e gestação têm tela própria. */
export function motionKey(params: URLSearchParams) {
  const key = params.get("sistema");
  return key && key !== "viagem" && key !== "gestacao" ? key : null;
}
export function motionTitle(key: string) {
  return allPrograms.find((p) => p.key === key)?.title ?? key;
}

type Options = {
  engine: MutableRefObject<Engine | undefined>;
  /** Muda a cada motor criado: a cena é montada de novo nele. */
  engineId: number;
  catalog: Part[];
  loading: boolean;
  /** O zoom até o átomo está na frente: os painéis saem da tela e quem cuida do espaço é ele. */
  away: boolean;
  params: URLSearchParams;
  setParams: SetURLSearchParams;
  spinning?: boolean;
  onToggleSpin?: () => void;
};

/**
 * Modo "Em movimento" do atlas: o mesmo corpo 3D, com os sistemas funcionando.
 * Devolve as peças da tela (cabeçalho, painéis sobre a cena e linha do tempo) para o atlas encaixar.
 */
export function useBodyMotion({ engine, engineId, catalog, loading, away, params, setParams, spinning, onToggleSpin }: Options) {
  const navigate = useNavigate();
  const sistema = motionKey(params);
  const active = !!sistema;
  const program = allPrograms.find((p) => p.key === sistema) ?? programs[0];
  const family = program.key === "liver" ? "gut" : program.key === "ovary" ? "repro" : program.key;
  const specimen = program === placenta;
  const growth = !specimen && params.get("fase") === "desenvolvimento";
  const profile = program.key === "ovary" || (program.key !== "repro" && params.get("perfil") !== "homem");
  const female = specimen || growth || profile;
  function route(key: string, dev: boolean, woman = profile) {
    setParams({ sistema: key, fase: dev ? "desenvolvimento" : "funcao", perfil: woman ? "mulher" : "homem" }, { replace: true });
  }

  // Linha do tempo do processo (0 a 1, quatro etapas).
  const [speed, pace] = useState(1);
  const { clock, phase, running, run, seek, slide } = useMotionClock({ active, seconds: growth ? lap.growth : lap.function, speed });
  const [level, adjust] = useState(75);
  const [answer, respond] = useState<boolean>();
  const [first] = useState(() => Math.random() < 0.5);
  const steps = growth ? program.growth : program.cycle;
  // O destaque acompanha a etapa até a pessoa escolher uma estrutura; tocar de novo volta a acompanhar.
  const [follow, setFollow] = useState(true);
  const play = () => { setFollow(true); run(true); };
  const jump = (step: number) => { run(false); setFollow(true); slide(holdAt(step)); };

  // Corpo: vista, cortes, nomes e prática.
  const [view, setView] = useState<MotionView>(() => (growth ? "Isolar" : "Região"));
  const [slice, setSlice] = useState(0);
  const [skin, setSkin] = useState(18);
  const [context, setContext] = useState(true);
  const [choice, choose] = useState(0);
  const [pins, setPins] = useState<Pins>([]);
  const [names, setNames] = useState<NamesMode>("all");
  const [blood, setBlood] = useState(true);
  const [bloodInfo, setBloodInfo] = useState(false);
  const [touched, label] = useState("");
  const [quiz, setQuiz] = useState<{ options: number[]; answer?: number; hits: number; total: number }>();
  const [left, setLeft] = useState<"structures" | "settings" | null>(null);
  const [right, setRight] = useState(() => !narrow());
  const [open, setOpen] = useState(() => !shortPhone());

  const entries = useMemo(() => livingEntries(program, female), [program, female]);
  const groups = useMemo(() => bodyGroups(program, entries, catalog), [program, entries, catalog]);
  const testing = quiz && quiz.options.every((i) => entries[i]) && !growth ? quiz : undefined;
  const cardio = program.key === "heart" && !growth && !testing;
  const flow = cardio && blood;
  // As bolinhas da respiração: também ganham legenda.
  const air = program.key === "lung" && !growth && !testing && view !== "Isolar";
  // Os sinais que descem do córtex motor, uma cor para cada lado do cérebro.
  const signal = program.key === "nerve" && !growth && !testing && view !== "Isolar";
  const dotted = flow || air || signal;
  const schematic = view === "Esquema";
  const labels = names !== "off" && !testing && !growth && !schematic;

  // Os painéis laterais cobrem parte da cena: a câmera enquadra só o espaço entre eles.
  const leftBox = useRef<HTMLElement>(null);
  const rightBox = useRef<HTMLElement>(null);
  const captionBox = useRef<HTMLElement>(null);
  const tallest = useRef({ of: "", px: 0 });
  const back = useRef(false);
  useLayoutEffect(() => {
    const api = engine.current;
    if (!api || !active || away) { back.current = away; return; }
    const measure = () => {
      const ms = back.current ? 420 : 0;
      const place = document.querySelector<HTMLElement>(".ia-lab .ia-scene");
      if (!place) return;
      const scene = place.getBoundingClientRect(), bars = covered(place, ".ia-views,.ia-coach,.ia-tools,.mv-blood-key-mobile");
      // No celular os painéis cobrem a cena por cima; só os laterais contam.
      const side = (el: HTMLElement | null) => {
        const r = el?.getBoundingClientRect();
        return r && r.width < scene.width * 0.6 ? r : undefined;
      };
      const l = side(leftBox.current), r = side(rightBox.current);
      // A legenda muda de altura com o texto; vale a maior do sistema, para o corpo não subir e descer a cada etapa.
      const middle = scene.left + scene.width / 2, box = captionBox.current?.getBoundingClientRect();
      const c = box && box.right > middle ? box : undefined;
      const of = [program.key, growth, open, Math.round(scene.width)].join("/");
      const same = tallest.current.of === of, before = tallest.current.px;
      if (!same) tallest.current = { of, px: open ? 180 : 0 };
      if (c) tallest.current.px = Math.max(tallest.current.px, scene.bottom - c.top);
      api.inset(l ? l.right - scene.left : 0, r ? scene.right - r.left : 0, Math.max(bars.bottom, c ? tallest.current.px : 0), bars.top ? bars.top + 8 : 0, same && tallest.current.px > before ? 420 : ms);
    };
    measure();
    back.current = false;
    const watch = new ResizeObserver(measure);
    for (const el of [leftBox.current, rightBox.current, captionBox.current]) if (el) watch.observe(el);
    window.addEventListener("resize", measure);
    // Ao sair, o espaço volta a ser todo da cena. Fora deste modo, quem mede é o zoom ou o passeio por fora.
    return () => { watch.disconnect(); window.removeEventListener("resize", measure); api.inset(0, 0, 0, 0, 420); };
    // `catalog` muda quando o motor já existe e os arquivos chegam: mede de novo antes de enquadrar.
  }, [active, away, left, right, engine, engineId, catalog, program, growth, open, view, flow, schematic, loading, bloodInfo, air, signal]);
  // Estruturas da etapa atual que já têm peça na cena.
  const watch = useMemo(
    () => (growth ? [] : (stepFocus[program.key]?.[phase] ?? []).map((name) => entries.findIndex((e) => e.name === name)).filter((i) => groups[i]?.length)),
    [growth, program, phase, entries, groups],
  );
  const following = follow && !growth && !testing && (view === "Corpo" || view === "Região");
  // -1: a etapa acontece em algo que o corpo não mostra, e nada fica em destaque.
  const selected = following ? watch[0] ?? -1 : Math.min(choice, entries.length - 1);
  const item = entries[selected];
  /** Escolha da pessoa: a cena para nela e deixa de acompanhar as etapas. */
  function look(index: number) {
    setFollow(false);
    choose(index);
    run(false);
  }
  function show(mode: MotionView) {
    whole.current = false;
    if (view === mode && mode !== "Esquema") engine.current?.positionView();
    // Ao aproximar, a estrutura em destaque passa a ser a escolhida.
    if (following && selected >= 0 && (mode === "Ampliar" || mode === "Isolar")) choose(selected);
    setView(mode);
  }

  // Vista pedida por quem abre o modo, e troca de vista feita pelo zoom (a câmera já está no lugar).
  const wanted = useRef<MotionView>(), byHand = useRef(false), whole = useRef(false);
  /** A vista acompanha o zoom feito com a mão: longe é o corpo; perto, a região em estudo. */
  function zoomed(height: number) {
    if (!height || (view !== "Corpo" && view !== "Região")) return;
    const next = height > 1.25 ? "Corpo" : height < 0.9 ? "Região" : view;
    if (next !== view) { byHand.current = true; whole.current = next === "Região"; setView(next); }
  }
  /** Saiu do zoom: a câmera volta para a vista de onde a pessoa partiu. */
  function settle() {
    if (whole.current && view === "Região") setView("Corpo"); else engine.current?.positionView();
    whole.current = false;
  }

  // Outro sistema, fase ou perfil: recomeça a animação. Quem está vendo o corpo inteiro continua nele.
  useEffect(() => {
    if (!active) return;
    seek(0.04); respond(undefined); adjust(75); run(!still()); setFollow(true);
    setPins([]); setQuiz(undefined); setBloodInfo(false);
    setSlice(program.key === "kidney" && !growth ? 48 : 0); choose(0); label("");
    const next = wanted.current;
    wanted.current = undefined;
    setView((v) => (specimen ? "Região" : growth ? "Isolar" : next ?? (v === "Esquema" || v === "Corpo" ? v : "Região")));
  }, [active, program, growth, female, specimen, seek, run]);

  const last = useRef("");
  useEffect(() => {
    if (!active) { last.current = ""; return; }
    if (schematic) return;
    const ids = groups.flat().map((p) => p.id);
    const aimed = following ? watch.flatMap((i) => groups[i]) : groups[selected] ?? [], targets = aimed.map((p) => p.id);
    const signature = [engineId, program.key, view, growth, female, ids.length, view === "Corpo" || view === "Região" ? "" : selected, program.key === "nerve" ? following && phase < 2 : program.key === "vision" && eyePose(aimed.map((p) => p.raw))].join("/");
    const reset = signature !== last.current && !byHand.current;
    byHand.current = false;
    last.current = signature;
    engine.current?.arrange({ female, growth, key: program.key, skin, slice, context, ids, targets, groups: groups.map((g) => g.map((p) => p.id)), view: view as BodyView, flow, labels }, program.layer, reset);
  }, [active, schematic, engine, engineId, female, program, growth, groups, view, selected, following, watch, context, skin, slice, flow, labels]);
  useEffect(() => {
    // Com o esquema na frente, o corpo não aparece e não precisa ser desenhado.
    if (!active || schematic) return;
    const tick = (t: number) => engine.current?.tick(t, level / 100);
    tick(clock.now());
    return clock.listen(tick);
  }, [active, clock, engine, engineId, program, level, growth, catalog, view, schematic, female, flow, selected, watch, slice]);

  // Uma etiqueta por estrutura da lista, mesmo que ela tenha várias peças na tela.
  const shown = useMemo(() => {
    const used = new Set<number>();
    return pins.flatMap((pin) => {
      const matches = groups.map((g, i) => ({ g, i })).filter((o) => o.g.some((p) => p.id === pin.key));
      const pick = matches.find((o) => o.i === selected) ?? matches.sort((a, b) => a.g.length - b.g.length)[0];
      if (!pick || used.has(pick.i)) return [];
      used.add(pick.i);
      return [{ ...pin, index: pick.i }];
    });
  }, [pins, groups, selected]);

  function openLeft(next: "structures" | "settings") {
    setLeft(next);
    if (narrow()) setRight(false);
  }
  function toggleLeft(next: "structures" | "settings") {
    if (left === next) setLeft(null);
    else openLeft(next);
  }
  function toggleRight() {
    setRight(!right);
    if (!right && narrow()) setLeft(null);
  }
  const beforeQuiz = useRef({ selected, view, slice });
  function challenge() {
    if (!testing) beforeQuiz.current = { selected, view, slice };
    const pool = groups.map((_, i) => i).filter((i) => groups[i].length);
    if (pool.length < 2) return;
    const possible = pool.filter((i) => i !== selected);
    const target = possible[Math.floor(Math.random() * possible.length)];
    const others = pool.filter((i) => i !== target);
    const options = [target];
    while (options.length < 4 && others.length) options.push(...others.splice(Math.floor(Math.random() * others.length), 1));
    for (let i = options.length - 1; i > 0; i--) {
      const k = Math.floor(Math.random() * (i + 1));
      [options[i], options[k]] = [options[k], options[i]];
    }
    setQuiz({ options, hits: testing?.hits ?? 0, total: testing?.total ?? 0 });
    openLeft("structures");
    run(false);
    choose(target);
    setView("Isolar");
    setSlice(0);
  }
  function endPractice() {
    setQuiz(undefined);
    choose(Math.max(0, beforeQuiz.current.selected));
    setSlice(beforeQuiz.current.slice);
    setView(beforeQuiz.current.view);
  }
  /** Toque numa peça do corpo: escolhe a estrutura da lista que a contém. */
  function pick(p: Part | null) {
    if (!p || testing) return;
    const match = groups.map((g, i) => ({ i, g })).filter(({ g }) => g.some((x) => x.id === p.id)).sort((a, b) => a.g.length - b.g.length)[0];
    if (!match) return;
    look(match.i);
    openLeft("structures");
  }
  function point(name: string) {
    label(name);
    if (name) run(false);
  }
  const openLab = (lab: string) => setParams({ lab, estudo: "1" });
  const views: MotionView[] = specimen ? ["Região", "Ampliar", "Isolar"] : ["Corpo", "Região", "Ampliar", "Isolar", "Esquema"];
  const related = ["gut", "liver"].includes(program.key)
    ? [["gut", "Intestino"], ["liver", "Fígado e bile"]]
    : ["repro", "ovary"].includes(program.key)
      ? [["repro", "Masculino"], ["ovary", "Feminino"]]
      : null;

  const header = active && (
    <div className="mv-pickers">
      <select aria-label="Sistema do corpo" value={family}
        onChange={(e) => route(profile && e.target.value === "repro" ? "ovary" : e.target.value, growth)}>
        <option value="gestacao">Gestação · 1 a 40</option>
        {[...programs, placenta].map((p) => <option key={p.key} value={p.key}>{p.title}{everyday[p.key] && " · " + everyday[p.key]}</option>)}
      </select>
    </div>
  );

  const nav = active && (
    <>
      <button aria-pressed={left === "structures"} aria-label="Estruturas" title="Estruturas" onClick={() => toggleLeft("structures")}><ListTree /><span>Estruturas</span></button>
      <button aria-pressed={right} aria-label="Etapas" title="Etapas" onClick={toggleRight}><ListOrdered /><span>Etapas</span></button>
      <button aria-pressed={left === "settings"} aria-label="Ajustes" title="Ajustes" onClick={() => toggleLeft("settings")}><SlidersHorizontal /><span>Ajustes</span></button>
    </>
  );

  const structures = growth ? (
    <>
      <p>A cena aparece dentro de um útero transparente. Está bem ampliada: no começo, tudo isso mede milímetros.</p>
      <p>Use Corpo para se orientar na pelve e Ampliar para investigar cada etapa. Toque numa parte do esquema para identificar e pausar.</p>
    </>
  ) : testing ? (
    <div className="mv-practice">
      <strong>Que peça é esta?</strong>
      <small>Acertos · {testing.hits} de {testing.total}</small>
      {testing.options.map((i) => (
        <button key={i} className="ia-organ" aria-pressed={testing.answer !== undefined && i === selected} disabled={testing.answer !== undefined}
          onClick={() => setQuiz({ ...testing, answer: i, total: testing.total + 1, hits: testing.hits + Number(i === selected) })}>
          {entries[i].name}
        </button>
      ))}
      {testing.answer !== undefined && (
        <>
          <p role="status">{testing.answer === selected ? "Certo!" : "É " + item.name + "."} {item.info}</p>
          <button className="ia-enter" onClick={challenge}>Próxima estrutura <ChevronRight /></button>
        </>
      )}
      <button className="mv-quiet" onClick={endPractice}>Encerrar prática</button>
    </div>
  ) : (
    <>
      <div className="mv-current">
        <h3>{item?.name ?? steps[phase].name}</h3>
        <p>{item?.info ?? "O que acontece nesta etapa não aparece como peça no corpo 3D. Veja o Esquema ou escolha uma estrutura."}</p>
        {item?.lab && <button className="ia-enter" onClick={() => openLab(item.lab!)}><Box /> Estudar de perto <ArrowUpRight /></button>}
        {!loading && entries.length > 1 && <button className="ia-enter" onClick={challenge}>Praticar: qual é a estrutura? <ChevronRight /></button>}
      </div>
      {entries.map((e, i) => (
        <button key={e.name} className="ia-organ" disabled={!groups[i]?.length} aria-pressed={selected === i}
          onClick={() => { setFollow(false); choose(i); setSlice(0); setView("Ampliar"); }}>
          {e.name}<Focus />
        </button>
      ))}
    </>
  );

  const settings = (
    <>
      {!growth && (
        <label className="mv-range mv-range-first">{program.dial} · {level}%
          <input aria-label={program.dial} type="range" min={10} max={100} value={level} onChange={(e) => adjust(+e.target.value)} />
          <small className="mv-help">Muda a intensidade do movimento mostrado no desenho (não é uma medida real).</small>
        </label>
      )}
      <div className="mv-profile-group">
        <span className="mv-field-label">Perfil corporal</span>
        <div className="mv-seg" role="group" aria-label="Perfil corporal">
          <button disabled={growth || specimen} aria-pressed={female}
            onClick={() => route(family === "repro" ? "ovary" : program.key, false, true)}>Mulher</button>
          <button disabled={growth || specimen} aria-pressed={!female}
            onClick={() => route(family === "repro" ? "repro" : program.key, false, false)}>Homem</button>
        </div>
      </div>
      {!schematic && (
        <div className="mv-profile-group mv-camera-group">
          <span className="mv-field-label">Câmera</span>
          <div className="mv-seg mv-camera" role="group" aria-label="Câmera">
            <button onClick={() => engine.current?.zoom(.78)}><Plus />Aproximar</button>
            <button onClick={() => engine.current?.zoom(1.28)}><Minus />Afastar</button>
            {onToggleSpin && (
              <button aria-pressed={!!spinning} onClick={onToggleSpin}>
                {spinning ? <Pause /> : <Orbit />}{spinning ? "Pausar giro" : "Girar"}
              </button>
            )}
            <button onClick={() => engine.current?.positionView()}>
              <Focus />Centrar
            </button>
          </div>
        </div>
      )}
      {cardio && (
        <>
          <label className="mv-check"><input type="checkbox" checked={blood} onChange={(e) => setBlood(e.target.checked)} /> Mostrar o sangue</label>
          {blood && (
            <p className="mv-legend">
              <span className="mv-red">● Rico em oxigênio</span> · <span className="mv-blue">● Pobre em oxigênio</span><br />
              As cores são só do desenho: todo sangue é vermelho.
            </p>
          )}
          <button className="ia-enter" onClick={() => openLab("blood")}>Ampliar células do sangue <ArrowUpRight /></button>
        </>
      )}
      {!testing && !specimen && (
        <label className="mv-range">Corpo em volta · {skin}%
          <input aria-label="Opacidade corporal" type="range" min={0} max={85} value={skin} onChange={(e) => setSkin(+e.target.value)} />
        </label>
      )}
      {!growth && (
        <label className="mv-range">Cortar pela frente · {slice}%
          <input aria-label="Corte frontal" type="range" min={0} max={95} value={slice} onChange={(e) => setSlice(+e.target.value)} />
        </label>
      )}
      {!testing && !growth && !specimen && (
        <label className="mv-check"><input type="checkbox" checked={context} onChange={(e) => setContext(e.target.checked)} /> Mostrar órgãos vizinhos</label>
      )}
      <p>
        {specimen
          ? "Só a placenta, no fim da gravidez. O brilho marca uma etapa por vez. As trocas são pequenas demais para aparecer."
          : growth
            ? "Mostra só o órgão se formando, não o embrião inteiro."
            : program.key === "kidney"
              ? "O brilho mostra o córtex, depois as pirâmides e os canais da urina. Toque em Corpo para ver a bexiga."
              : "O brilho mostra onde olhar em cada etapa. Os movimentos são aproximados."}
      </p>
      <a className="mv-source" href="/medicine/models/FLORA-HRA.md" target="_blank" rel="noreferrer">Créditos do Human Reference Atlas <ExternalLink /></a>
    </>
  );

  // O texto da etapa aparece num lugar só: no painel de etapas ou, com ele fechado, na legenda.
  const told = {
    info: steps[phase].info,
    watch: schematic ? [] : watch.map((index) => ({ index, name: entries[index].name })),
    selected: following ? -1 : selected,
    onLook: (i: number) => { look(i); if (!narrow()) openLeft("structures"); },
  };
  const ecg = cardio ? <EcgStrip clock={clock} step={phase} /> : null;
  const inside = growth ? null : insideOf(program.key, female);

  const stepsPanel = (
    <aside className="ia-info mv-steps" aria-label="Etapas do processo" ref={rightBox}>
      <div className="ia-line">
        <small>{specimen ? "Peça isolada · sangue do bebê" : growth ? "Como se forma · posição ilustrativa" : "Como funciona · tempo ilustrativo"}</small>
        <button aria-label="Fechar etapas" onClick={() => setRight(false)}><X /></button>
      </div>
      <h2>{growth ? program.emb : program.phys}</h2>
      {inside && !narrow() && <InsideButton inside={inside} onInside={navigate} />}
      <div className="mv-step-list">
        {steps.map((step, i) => (
          <div key={step.name} data-now={phase === i}>
            <button className="mv-step" aria-pressed={phase === i} onClick={() => jump(i)}>
              <span>0{i + 1}</span>{step.name}
            </button>
            {phase === i && !narrow() && !testing && <StepText {...told} />}
          </div>
        ))}
      </div>
      {!narrow() && ecg}
      {specimen ? (
        <button className="ia-enter" onClick={() => route("ovary", false, true)}>Voltar ao ciclo do ovário <ChevronRight /></button>
      ) : (
        <div className="mv-seg" role="group" aria-label="O que estudar">
          <button aria-pressed={!growth} onClick={() => route(program.key, false)}><Activity />Como funciona</button>
          <button aria-pressed={growth} onClick={() => route(program.key, true)}><Dna />Como se forma</button>
        </div>
      )}
      {related && (
        <div className="mv-seg" role="group" aria-label="Parte do sistema">
          {related.map(([id, name]) => <button key={id} aria-pressed={program.key === id} onClick={() => route(id, growth)}>{name}</button>)}
        </div>
      )}
      {!growth && realPace[program.key] && <p className="mv-real">{realPace[program.key]}</p>}
      {!growth && (
        <details className="ia-more" key={program.key} onToggle={(e) => { if (e.currentTarget.open) run(false); }}>
          <summary>Teste rápido</summary>
          <p>{program.question}</p>
          {[first, !first].map((valid) => (
            <button key={String(valid)} className="ia-organ mv-answer" aria-pressed={valid === answer} onClick={() => respond(valid)}>
              {valid ? program.right : program.wrong}
            </button>
          ))}
          {answer !== undefined && <p role="status">{answer ? "Certo! " : "Ainda não. "}{program.why}</p>}
        </details>
      )}
      <div className="ia-actions">
        {program.key === "heart" && !growth && <button onClick={() => setParams({ sistema: "viagem" })}>Viajar pelo sangue</button>}
        {(specimen || program.key === "ovary") && <button onClick={() => setParams({ sistema: "gestacao" })}>Gestação 3D</button>}
        <button onClick={() => setParams({ lab: "cell" })}>Microscopia</button>
      </div>
      <p className="mv-note">
        {growth
          ? "Etapas simplificadas. No embrião, algumas acontecem ao mesmo tempo."
          : specimen
            ? "As etapas são partes do mesmo caminho. No corpo, tudo acontece ao mesmo tempo."
            : "O controle em % muda só o desenho. Não é uma medida real."}
      </p>
      <a className="mv-source" target="_blank" rel="noreferrer"
        href={specimen || growth ? program.origin : "https://openstax.org/books/anatomy-and-physiology-2e/pages/" + program.chapter}>
        Ver a fonte <ExternalLink />
      </a>
    </aside>
  );

  const hasCaption = !testing && (!right || narrow());

  // O que são as bolinhas: o sangue no coração, o ar na respiração.
  const legend = signal ? "Legenda dos sinais do comando" : air ? "Legenda das bolinhas de ar" : "Legenda das cores do sangue";
  const legendNote = signal ? "A maior parte dos sinais cruza de lado no bulbo: um lado do cérebro move o lado oposto do corpo." : air ? "As bolinhas mostram o caminho do ar, que de verdade não se vê." : "As cores são só do desenho: todo sangue é vermelho.";
  const legendDots = signal ? (
    <>
      <span style={{ color: "#ffd36a" }}><i aria-hidden="true" style={{ background: "#ffd36a" }} />Lado esquerdo do cérebro</span>
      <span style={{ color: "#8fe0f2" }}><i aria-hidden="true" style={{ background: "#8fe0f2" }} />Lado direito do cérebro</span>
    </>
  ) : air ? (
    <>
      <span style={{ color: "#8fe0ff" }}><i aria-hidden="true" style={{ background: "#8fe0ff" }} />Ar entrando</span>
      <span style={{ color: "#c9b8ff" }}><i aria-hidden="true" style={{ background: "#c9b8ff" }} />Ar saindo</span>
    </>
  ) : (
    <>
      <span className="mv-red"><i aria-hidden="true" />Rico em oxigênio</span>
      <span className="mv-blue"><i aria-hidden="true" />Pobre em oxigênio</span>
    </>
  );
  const bloodLegend = (variant: "bar" | "corner") =>
    dotted && !schematic ? (
      <div className={`mv-blood-key mv-blood-key-${variant}`} role="note" aria-label={legend}>
        <div className="mv-blood-dots">{legendDots}</div>
        <small>{legendNote}</small>
      </div>
    ) : null;

  const subbar = active && (
    <>
      <div className={"ia-regions mv-views" + (growth ? " mv-views-growth" : "")} role="group" aria-label="Vista">
        {testing ? <span className="mv-tag">Identificação 3D</span> : growth ? (
          <div className="mv-growth-views">
            <button aria-pressed={view === "Isolar"} onClick={() => show("Isolar")}>De perto</button>
            <button aria-pressed={view === "Ampliar"} onClick={() => show("Ampliar")}>No útero</button>
          </div>
        ) : (
          <>
            <div className="mv-views-full">
              {views.map((mode) => (
                <button key={mode} aria-pressed={view === mode} onClick={() => show(mode)}>
                  {mode}
                </button>
              ))}
            </div>
            <div className="mv-views-compact">
              <select aria-label="Enquadramento" value={view} onChange={(e) => show(e.target.value as MotionView)}>
                {views.map((mode) => <option key={mode} value={mode}>{mode}</option>)}
              </select>
            </div>
          </>
        )}
        {!growth && !testing && (view !== "Esquema" || program.key in schemeScenes) && <NamesSwitch mode={names} onMode={(mode) => { setNames(mode); if (mode === "quiz") run(false); }} />}
      </div>
      {bloodLegend("bar")}
    </>
  );

  const overlays = active && (
    <>
      {bloodLegend("corner")}
      {dotted && !schematic && (
        <button
          type="button"
          className="mv-blood-key mv-blood-key-mobile"
          aria-expanded={bloodInfo}
          aria-label={legend}
          onClick={() => setBloodInfo((v) => !v)}
        >
          <span className="mv-blood-dots">
            {legendDots}
            <CircleHelp className="mv-blood-help" aria-hidden="true" />
          </span>
          {bloodInfo && <small>{legendNote}</small>}
        </button>
      )}
      {schematic && <Schematic program={program} growth={growth} clock={clock} level={level} pause={() => run(false)} names={names} layout={(left ?? "") + right} />}
      {labels && (
        <PinLayer key={program.key + names} hide={names === "quiz"} near={view === "Corpo"} layout={(left ?? "") + right} pins={shown} names={entries.map((e) => e.name)} selected={selected} onPick={look} />
      )}
      {hasCaption && (
        <StepCaption box={captionBox} aside={view === "Corpo"} order={phase + 1} name={steps[phase].name} {...told} inside={inside} onInside={navigate} open={open} onOpen={setOpen} extra={ecg} />
      )}
      {left && (
        <aside className="ia-panel mv-panel" aria-label={left === "structures" ? "Estruturas" : "Ajustes"} ref={leftBox}>
          <div className="ia-line">
            <strong>{left === "structures" ? (testing ? "Prática" : "Estruturas") : "Ajustes"}</strong>
            <button aria-label="Fechar painel" onClick={() => setLeft(null)}><X /></button>
          </div>
          {left === "structures" ? structures : settings}
        </aside>
      )}
      {right && stepsPanel}
    </>
  );

  const bottom = active && (
    <div className="ia-bottom mv-bottom">
      <div className="mv-transport">
        <button aria-label="Etapa anterior" disabled={phase === 0} onClick={() => jump(phase - 1)}><ChevronLeft /></button>
        <button className="mv-play" aria-label={running ? "Pausar" : "Reproduzir"} onClick={() => (running ? run(false) : play())}>{running ? <Pause /> : <Play />}</button>
        <button aria-label="Etapa seguinte" disabled={phase === 3} onClick={() => jump(phase + 1)}><ChevronRight /></button>
      </div>
      <Timeline clock={clock} order={phase + 1} name={steps[phase].name} onSeek={(time) => { run(false); setFollow(true); seek(time); }} />
      <select className="mv-speed" value={speed} aria-label="Velocidade" onChange={(e) => pace(+e.target.value)}>
        {[0.5, 1, 2].map((x) => <option key={x} value={x}>{String(x).replace(".", ",")}×</option>)}
      </select>
    </div>
  );

  // No esquema, no embrião e na prática não há corpo onde entrar.
  const zoomable = active && !schematic && !growth && !testing;
  const hint = loading
    ? "Preparando as estruturas…"
    : labels && names === "quiz" ? "Toque em cada ? para ver o nome e toque de novo para esconder"
    : (testing && testing.answer === undefined ? "Qual é a estrutura?" : growth ? touched || "Toque no esquema para identificar" : item?.name ?? steps[phase].name) + " · arraste para girar, role para aproximar";
  const credit = specimen ? "Placenta · HRA" : female ? "Corpo feminino · HRA e Z-Anatomy" : "Corpo masculino · Z-Anatomy";

  return {
    active, program, schematic, zoomable, header, nav, subbar, overlays, bottom, hint, credit,
    panelLeft: !!left, panelRight: right, hasCaption, captionOpen: open,
    zoomed, settle, open: (next: MotionView) => { wanted.current = next; },
    pick, point, pins: setPins,
    recenter: () => engine.current?.positionView(),
  };
}
