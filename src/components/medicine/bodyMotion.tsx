import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useNavigate, type SetURLSearchParams } from "react-router-dom";
import {
  Activity, ArrowUpRight, Box, ChevronLeft, ChevronRight, Dna, ExternalLink, Focus, ListOrdered, ListTree,
  Pause, Play, SlidersHorizontal, X,
} from "lucide-react";
import type { createAtlas } from "./atlasRenderer";
import type { Part } from "./atlasLayers";
import type { Pin } from "./labLabels";
import { extensions, programs } from "./bodySystems";
import { placenta } from "./placentalStudy";
import { bodyGroups, livingEntries, type BodyView } from "./livingAnatomy";
import { useMotionClock } from "./motionClock";
import { InsideButton, PinLayer, Schematic, StepCaption, StepText, Timeline } from "./MotionScenes";
import { holdAt, insideOf, realPace, stepFocus } from "./motionSteps";
import "./bodyMotion.css";

type Engine = ReturnType<typeof createAtlas>;
type Pins = (Pin & { key: string })[];
/** Vistas do modo em movimento: as quatro do corpo e o esquema didático, que tem cena própria. */
export type MotionView = BodyView | "Esquema";
const allPrograms = [...programs, ...extensions, placenta];
const narrow = () => window.innerWidth <= 820;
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
  params: URLSearchParams;
  setParams: SetURLSearchParams;
};

/**
 * Modo "Em movimento" do atlas: o mesmo corpo 3D, com os sistemas funcionando.
 * Devolve as peças da tela (cabeçalho, painéis sobre a cena e linha do tempo) para o atlas encaixar.
 */
export function useBodyMotion({ engine, engineId, catalog, loading, params, setParams }: Options) {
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
  const [view, setView] = useState<MotionView>("Região");
  const [slice, setSlice] = useState(0);
  const [skin, setSkin] = useState(18);
  const [context, setContext] = useState(true);
  const [choice, choose] = useState(0);
  const [pins, setPins] = useState<Pins>([]);
  const [names, setNames] = useState(program.key === "heart");
  const [blood, setBlood] = useState(true);
  const [touched, label] = useState("");
  const [quiz, setQuiz] = useState<{ options: number[]; answer?: number; hits: number; total: number }>();
  const [left, setLeft] = useState<"structures" | "settings" | null>(null);
  const [right, setRight] = useState(() => !narrow());
  const [open, setOpen] = useState(true);

  // Os painéis laterais cobrem parte da cena: a câmera enquadra só o espaço entre eles.
  const leftBox = useRef<HTMLElement>(null);
  const rightBox = useRef<HTMLElement>(null);
  const captionBox = useRef<HTMLElement>(null);
  const tallest = useRef({ of: "", px: 0 });
  useLayoutEffect(() => {
    const api = engine.current;
    if (!api || !active) return;
    const measure = () => {
      const scene = (leftBox.current ?? rightBox.current ?? captionBox.current)?.parentElement?.getBoundingClientRect();
      if (!scene) { api.inset(0, 0); return; }
      // No celular os painéis cobrem a cena por cima; só os laterais contam.
      const side = (el: HTMLElement | null) => {
        const r = el?.getBoundingClientRect();
        return r && r.width < scene.width * 0.6 ? r : undefined;
      };
      const l = side(leftBox.current), r = side(rightBox.current);
      // A legenda muda de altura com o texto; vale a maior do sistema, para o corpo não subir e descer a cada etapa.
      const c = captionBox.current?.getBoundingClientRect();
      const of = [program.key, growth, open, Math.round(scene.width)].join("/");
      if (tallest.current.of !== of) tallest.current = { of, px: open ? 200 : 0 };
      if (c) tallest.current.px = Math.max(tallest.current.px, scene.bottom - c.top);
      api.inset(l ? l.right - scene.left : 0, r ? scene.right - r.left : 0, c ? tallest.current.px : 0);
    };
    measure();
    const watch = new ResizeObserver(measure);
    for (const el of [leftBox.current, rightBox.current, captionBox.current]) if (el) watch.observe(el);
    window.addEventListener("resize", measure);
    // Ao sair, o espaço volta a ser todo da cena. Fora deste modo, quem mede é o zoom ou o passeio por fora.
    return () => { watch.disconnect(); window.removeEventListener("resize", measure); api.inset(0, 0); };
    // `catalog` muda quando o motor já existe e os arquivos chegam: mede de novo antes de enquadrar.
  }, [active, left, right, engine, engineId, catalog, program, growth, open]);

  const entries = useMemo(() => livingEntries(program, female), [program, female]);
  const groups = useMemo(() => bodyGroups(program, entries, catalog), [program, entries, catalog]);
  const testing = quiz && quiz.options.every((i) => entries[i]) && !growth ? quiz : undefined;
  const cardio = program.key === "heart" && !growth && !testing;
  const flow = cardio && blood;
  const schematic = view === "Esquema";
  const labels = names && !testing && !growth && !schematic;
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
    if (view === mode && mode !== "Esquema") engine.current?.positionView();
    // Ao aproximar, a estrutura em destaque passa a ser a escolhida.
    if (following && selected >= 0 && (mode === "Ampliar" || mode === "Isolar")) choose(selected);
    setView(mode);
  }

  // Outro sistema, fase ou perfil: recomeça a animação e volta à região.
  useEffect(() => {
    if (!active) return;
    seek(0.04); respond(undefined); adjust(75); run(!still()); setFollow(true);
    setPins([]); setNames(program.key === "heart"); setQuiz(undefined);
    setSlice(program.key === "kidney" && !growth ? 48 : 0); choose(0); label("");
    setView((v) => (v === "Esquema" && !specimen ? v : "Região"));
  }, [active, program, growth, female, specimen, seek, run]);

  const last = useRef("");
  useEffect(() => {
    if (!active) { last.current = ""; return; }
    if (schematic) return;
    const ids = groups.flat().map((p) => p.id);
    const targets = (following ? watch.flatMap((i) => groups[i]) : groups[selected] ?? []).map((p) => p.id);
    const signature = [engineId, program.key, view, growth, female, ids.length, view === "Corpo" || view === "Região" ? "" : selected].join("/");
    const reset = signature !== last.current;
    last.current = signature;
    engine.current?.arrange({ female, growth, key: program.key, skin, slice, context, ids, targets, view: view as BodyView, flow, labels }, program.layer, reset);
  }, [active, schematic, engine, engineId, female, program, growth, groups, view, selected, following, watch, context, skin, slice, flow, labels]);
  useEffect(() => {
    if (!active) return;
    const tick = (t: number) => engine.current?.tick(t, level / 100);
    tick(clock.now());
    return clock.listen(tick);
  }, [active, clock, engine, engineId, program, level, growth, catalog, view, female, flow, selected, watch, slice]);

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
        {[...programs, placenta].map((p) => <option key={p.key} value={p.key}>{p.title}</option>)}
      </select>
      <select aria-label="Perfil corporal" value={female ? "mulher" : "homem"} disabled={growth || specimen}
        onChange={(e) => {
          const woman = e.target.value === "mulher";
          route(family === "repro" ? (woman ? "ovary" : "repro") : program.key, false, woman);
        }}>
        <option value="mulher">Mulher</option>
        <option value="homem">Homem</option>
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
      <p>O processo aparece dentro de uma referência uterina adulta translúcida. É uma ampliação didática, sem escala gestacional.</p>
      <p>Use Corpo para se orientar na pelve e Ampliar para investigar cada etapa. Toque numa parte do esquema para identificar e pausar.</p>
    </>
  ) : testing ? (
    <div className="mv-practice">
      <strong>Qual é a estrutura isolada?</strong>
      <small>Acertos · {testing.hits} de {testing.total}</small>
      {testing.options.map((i) => (
        <button key={i} className="ia-organ" aria-pressed={testing.answer !== undefined && i === selected} disabled={testing.answer !== undefined}
          onClick={() => setQuiz({ ...testing, answer: i, total: testing.total + 1, hits: testing.hits + Number(i === selected) })}>
          {entries[i].name}
        </button>
      ))}
      {testing.answer !== undefined && (
        <>
          <p role="status">{testing.answer === selected ? "Correto!" : "É " + item.name + "."} {item.info}</p>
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
        {item?.lab && <button className="ia-enter" onClick={() => openLab(item.lab!)}><Box /> Estudo detalhado <ArrowUpRight /></button>}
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
      {cardio && (
        <>
          <label className="mv-check"><input type="checkbox" checked={blood} onChange={(e) => setBlood(e.target.checked)} /> Fluxo sanguíneo</label>
          {blood && (
            <p className="mv-legend">
              <span className="mv-red">● Mais oxigenado</span> · <span className="mv-blue">● Menos oxigenado</span><br />
              Trajetos aproximados sobre os vasos. O coração bombeia. As veias conduzem o retorno.
            </p>
          )}
          <button className="ia-enter" onClick={() => openLab("blood")}>Ampliar células do sangue <ArrowUpRight /></button>
        </>
      )}
      {!testing && !specimen && (
        <label className="mv-range">Opacidade do corpo · {skin}%
          <input aria-label="Opacidade corporal" type="range" min={0} max={85} value={skin} onChange={(e) => setSkin(+e.target.value)} />
        </label>
      )}
      {!growth && (
        <label className="mv-range">Corte frontal · {slice}%
          <input aria-label="Corte frontal" type="range" min={0} max={95} value={slice} onChange={(e) => setSlice(+e.target.value)} />
        </label>
      )}
      {!testing && !growth && !specimen && (
        <label className="mv-check"><input type="checkbox" checked={context} onChange={(e) => setContext(e.target.checked)} /> Mostrar órgãos vizinhos</label>
      )}
      <p>
        {specimen
          ? "Peça a termo isolada. O destaque marca uma etapa por vez. As trocas microscópicas não são visíveis."
          : growth
            ? "A cena mostra marcos do órgão em formação, sem simular o embrião inteiro."
            : program.key === "kidney"
              ? "Em Região, o brilho indica o córtex, depois as pirâmides e as vias coletoras. São referências macroscópicas. Use Corpo para ver a bexiga."
              : "O destaque percorre o sistema como pista visual. O movimento e o encaixe entre atlas são aproximados."}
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
  const inside = growth ? null : insideOf(program.key, female);

  const stepsPanel = (
    <aside className="ia-info mv-steps" aria-label="Etapas do processo" ref={rightBox}>
      <div className="ia-line">
        <small>{specimen ? "Peça isolada · circulação fetal" : growth ? "Desenvolvimento · posição ilustrativa" : "Fisiologia · tempo didático"}</small>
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
      {specimen ? (
        <button className="ia-enter" onClick={() => route("ovary", false, true)}>Voltar ao ciclo ovariano <ChevronRight /></button>
      ) : (
        <div className="mv-seg" role="group" aria-label="O que estudar">
          <button aria-pressed={!growth} onClick={() => route(program.key, false)}><Activity />Fisiologia</button>
          <button aria-pressed={growth} onClick={() => route(program.key, true)}><Dna />Desenvolvimento</button>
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
          <summary>Teste seu raciocínio</summary>
          <p>{program.question}</p>
          {[first, !first].map((valid) => (
            <button key={String(valid)} className="ia-organ mv-answer" aria-pressed={valid === answer} onClick={() => respond(valid)}>
              {valid ? program.right : program.wrong}
            </button>
          ))}
          {answer !== undefined && <p role="status">{answer ? "Correto. " : "Reveja a sequência. "}{program.why}</p>}
        </details>
      )}
      <div className="ia-actions">
        {program.key === "heart" && !growth && <button onClick={() => setParams({ sistema: "viagem" })}>Viajar pelo sangue</button>}
        {(specimen || program.key === "ovary") && <button onClick={() => setParams({ sistema: "gestacao" })}>Gestação 3D</button>}
        <button onClick={() => setParams({ lab: "cell" })}>Microscopia</button>
      </div>
      <p className="mv-note">
        {growth
          ? "Marcos simplificados, sem escala temporal. Algumas fases se sobrepõem."
          : specimen
            ? "As etapas destacam partes do mesmo circuito. O fluxo ocorre ao mesmo tempo."
            : "O controle percentual altera a ilustração. Não representa uma medida clínica."}
      </p>
      <a className="mv-source" target="_blank" rel="noreferrer"
        href={specimen || growth ? program.origin : "https://openstax.org/books/anatomy-and-physiology-2e/pages/" + program.chapter}>
        Referência de estudo <ExternalLink />
      </a>
    </aside>
  );

  const overlays = active && (
    <>
      <div className="ia-regions mv-views" role="group" aria-label="Vista">
        {testing ? <span className="mv-tag">Identificação 3D</span> : views.map((mode) => (
          <button key={mode} aria-pressed={view === mode} onClick={() => show(mode)}>
            {mode}
          </button>
        ))}
        {!growth && !testing && !schematic && <button className="mv-names" aria-pressed={names} onClick={() => setNames(!names)}>Nomes</button>}
      </div>
      {schematic && <Schematic program={program} growth={growth} clock={clock} level={level} pause={() => run(false)} />}
      {labels && (
        <PinLayer layout={(left ?? "") + right} pins={shown} names={entries.map((e) => e.name)} selected={selected} onPick={look} />
      )}
      {!testing && (!right || narrow()) && (
        <StepCaption box={captionBox} order={phase + 1} name={steps[phase].name} {...told} inside={inside} onInside={navigate} open={open} onOpen={setOpen} />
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
      {!growth && (
        <label className="mv-dial">
          <span>{program.dial}</span>
          <input type="range" min={10} max={100} value={level} onChange={(e) => adjust(+e.target.value)} />
          <output>{level}%</output>
        </label>
      )}
    </div>
  );

  const hint = loading
    ? "Preparando as estruturas…"
    : (testing && testing.answer === undefined ? "Qual é a estrutura?" : growth ? touched || "Toque no esquema para identificar" : item?.name ?? steps[phase].name) + " · arraste para girar";
  const credit = specimen ? "Placenta a termo · HRA" : female ? "Corpo feminino · HRA e Z-Anatomy" : "Corpo masculino · Z-Anatomy";

  return {
    active, program, schematic, header, nav, overlays, bottom, hint, credit,
    pick, point, pins: setPins,
    recenter: () => engine.current?.positionView(),
  };
}
