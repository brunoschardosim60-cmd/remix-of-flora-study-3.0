import {BloodJourney} from "./BloodJourney";
import { Pregnancy } from "./Pregnancy";
import { placenta } from "./placentalStudy";
import { LivingViewport, type Pane } from "./LivingViewport";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Activity,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Dna,
  Focus,
  Pause,
  Play,
  RotateCcw,
  Box,
  ExternalLink,
} from "lucide-react";
import { createAtlas } from "./atlasRenderer";
import { programParts, programs, extensions, type BodyProgram } from "./bodySystems";
import type { Part } from "./atlasLayers";
import { processScene } from "./processScene";
import "./systemsExplorer.css";

type Translate = Parameters<typeof createAtlas>[1]["translate"];
function BodyMap({
  translate,
  program,
  open,
}: {
  translate: Translate;
  program: BodyProgram;
  open: (lab: string) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const api = useRef<ReturnType<typeof createAtlas>>();
  const [catalog, list] = useState<Part[]>([]);
  const [picked, pick] = useState("");
  const [view, setView] = useState("Corpo");
  const [status, report] = useState("Carregando anatomia…");
  const groups = useMemo(() => programParts(program, catalog), [program, catalog]);
  const index = Math.max(
    0,
    groups.findIndex((g) => g.some((x) => x.id === picked)),
  );
  const entry = program.parts[index];
  const active = groups[index].find((p) => p.id === picked) ?? groups[index][0];
  useEffect(() => {
    try {
      api.current = createAtlas(canvas.current!, {
        translate,
        catalog: list,
        pick: (p) => {
          if (p) pick(p.id);
        },
        lost: () => report("WebGL indisponível"),
        status: (n, errors) =>
          report(errors.length ? "Falha ao carregar. Tentar novamente" : n ? "Carregando anatomia…" : ""),
      });
    } catch {
      report("WebGL indisponível");
    }
    return () => api.current?.dispose();
  }, [translate]);
  useEffect(() => {
    setView("Corpo");
    pick("");
    api.current?.frame("Corpo");
  }, [program]);
  useEffect(() => {
    const atlas = api.current;
    if (!atlas) return;
    atlas.system(
      program.layer,
      groups.flat().map((p) => p.id),
      active?.id ?? "",
      view === "Isolar",
    );
    if (view !== "Corpo" && active) atlas.fit(active.id);
  }, [program, groups, view, active]);
  return (
    <section className="sx-body" data-pane="estruturas">
      <div className="sx-space">
        <canvas ref={canvas} aria-label="Anatomia do corpo inteiro" />
        <div className="sx-float">
          <b>Anatomia</b>
          <button
            onClick={() => {
              setView("Corpo");
              api.current?.frame("Corpo");
            }}
            aria-label="Recentrar corpo"
          >
            <Focus />
          </button>
        </div>
        {status && (
          <button className="sx-notice" onClick={() => api.current?.retry()}>
            {status}
          </button>
        )}
      </div>
      <div className="sx-tools">
        {["Corpo", "Ampliar", "Isolar"].map((v) => (
          <button
            key={v}
            aria-pressed={view === v}
            onClick={() => {
              setView(v);
              if (v === "Corpo") api.current?.frame("Corpo");
              else if (active) api.current?.fit(active.id);
            }}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="sx-detail">
        <select
          aria-label="Estrutura anatômica"
          value={index}
          onChange={(e) => pick(groups[+e.target.value][0].id)}
        >
          {program.parts.map((p, i) => (
            <option key={p.name} disabled={!groups[i].length} value={i}>
              {p.name}
            </option>
          ))}
        </select>
        <p>{entry.info}</p>
        {entry.lab && (
          <button onClick={() => open(entry.lab!)}>
            <Box /> Estudo detalhado <ChevronRight />
          </button>
        )}
      </div>
    </section>
  );
}

function Mechanism({
  program,
  growth,
  choose,
  translate,
  open,
  female,
  live,
  show,
}: {
  show: (pane: Pane) => void;
  program: BodyProgram;
  growth: boolean;
  choose: (key: string) => void;
  translate: Translate;
  open: (s: string) => void;
  female: boolean;
  live: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof processScene>>();
  const [name, setName] = useState("");
  const [t, seek] = useState(0.05);
  const [running, run] = useState(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [speed, pace] = useState(1);
  const [level, adjust] = useState(75);
  const [fail, error] = useState(false);
  const [answer, respond] = useState<boolean>();
  const [first] = useState(() => Math.random() < 0.5);
  const steps = growth ? program.growth : program.cycle;
  const phase = Math.min(3, Math.floor(t * 4));
  const title = growth ? program.emb : program.phys;
  function jump(time: number) {
    run(false);
    seek(time);
    setName("");
    engine.current?.clear();
  }
  useEffect(() => {
    try {
      if (live) return;
      engine.current = processScene(canvas.current!, (value) => {
        setName(value);
        if (value) run(false);
      });
    } catch {
      error(true);
    }
    return () => {
      engine.current?.dispose();
      engine.current = undefined;
    };
  }, [live]);
  useEffect(() => {
    setName("");
    engine.current?.reset();
    seek(0.04);
    respond(undefined);
    adjust(75);
    run(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, [program, growth]);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(
      () =>
        seek((p) => {
          const next = p + speed / (growth ? 480 : 280);
          return next >= 1 ? 0 : next;
        }),
      50,
    );
    return () => window.clearInterval(timer);
  }, [running, speed, growth]);
  useEffect(() => {
    engine.current?.paint(program.key, growth, t, level / 100);
  }, [t, name, program, growth, level, live]);
  const controls = (
    <div className="sx-controls">
      <div className="sx-mobilephase">
        {phase + 1}/4 · {steps[phase].name}
      </div>
      <div className="sx-transport">
        <button aria-label="Etapa anterior" disabled={phase === 0} onClick={() => jump((phase - 0.35) / 4)}>
          <ChevronLeft />
        </button>
        <button className="sx-play" aria-label={running ? "Pausar" : "Reproduzir"} onClick={() => run(!running)}>
          {running ? <Pause /> : <Play />}
        </button>
        <button aria-label="Etapa seguinte" disabled={phase === 3} onClick={() => jump((phase + 1.65) / 4)}>
          <ChevronRight />
        </button>
        <input
          aria-label="Tempo do processo"
          type="range"
          min="0"
          max="1000"
          value={Math.round(t * 1000)}
          onChange={(e) => jump(+e.target.value / 1000)}
        />
        <select value={speed} aria-label="Velocidade" onChange={(e) => pace(+e.target.value)}>
          {[0.5, 1, 2].map((x) => (
            <option key={x} value={x}>
              {x}×
            </option>
          ))}
        </select>
      </div>
      {!growth && (
        <label>
          {program.dial}
          <input type="range" min={10} max={100} value={level} onChange={(e) => adjust(+e.target.value)} />
          <output>{level}%</output>
        </label>
      )}
    </div>
  );
  return (
    <>
      {live ? (
        <LivingViewport
          program={program}
          translate={translate}
          female={female}
          growth={growth}
          t={t}
          level={level}
          pause={() => run(false)}
          open={open}
          show={show}
        >
          {controls}
        </LivingViewport>
      ) : (
        <>
          <section className="sx-main">
            <div className="sx-caption">
              <b>Esquema 3D · tempo ilustrativo</b>
              <h2>{title}</h2>
            </div>
            <div className="sx-space">
              <canvas ref={canvas} aria-label={title + " em três dimensões"} />
              <button
                className="sx-reset"
                aria-label="Recentrar simulação"
                onClick={() => {
                  engine.current?.reset();
                  setName("");
                }}
              >
                <RotateCcw />
              </button>
              <span className="sx-name">
                {fail ? "WebGL indisponível" : name || "Gire, amplie ou toque para identificar"}
              </span>
            </div>
            {controls}
          </section>
        </>
      )}
      <section className="sx-guide" data-pane="etapas">
        {["gut", "liver", "repro", "ovary"].includes(program.key) && (
          <div className="sx-related">
            {(["gut", "liver"].includes(program.key)
              ? [
                  ["gut", "Intestino"],
                  ["liver", "Fígado e bile"],
                ]
              : [
                  ["repro", "Masculino"],
                  ["ovary", "Feminino"],
                ]
            ).map(([id, name]) => (
              <button aria-pressed={program.key === id} key={id} onClick={() => choose(id)}>
                {name}
              </button>
            ))}
          </div>
        )}
        <b>Etapa {phase + 1} de 4</b>
        {steps.map((step, i) => (
          <button
            className="sx-step"
            key={step.name}
            aria-pressed={phase === i}
            onClick={() => jump((i + 0.65) / 4)}
          >
            <span>0{i + 1}</span>
            {step.name}
          </button>
        ))}
        <article>
          <h3>{steps[phase].name}</h3>
          <p>{steps[phase].info}</p>
        </article>
        {!growth && (
          <details
            key={program.key}
            onToggle={(e) => {
              if (e.currentTarget.open) run(false);
            }}
          >
            <summary>Teste seu raciocínio</summary>
            <p>{program.question}</p>
            {[first, !first].map((valid) => (
              <button key={String(valid)} aria-pressed={valid === answer} onClick={() => respond(valid)}>
                {valid ? program.right : program.wrong}
              </button>
            ))}
            {answer !== undefined && (
              <p role="status">
                {answer ? "Correto. " : "Reveja a sequência. "}
                {program.why}
              </p>
            )}
          </details>
        )}
        <small>
          {growth
            ? "Marcos simplificados, sem escala temporal. Algumas fases se sobrepõem."
            : program === placenta
              ? "As etapas destacam partes do mesmo circuito. O fluxo ocorre simultaneamente."
              : "O controle percentual altera a ilustração. Não representa uma medida clínica."}
        </small>
        <a
          target="_blank"
          rel="noreferrer"
          href={
            program === placenta || growth
              ? program.origin
              : "https://openstax.org/books/anatomy-and-physiology-2e/pages/" + program.chapter
          }
        >
          Referência de estudo <ExternalLink />
        </a>
      </section>
    </>
  );
}

export function SystemsExplorer({ translate }: { translate: Translate }) {
  const [params, change] = useSearchParams();
  const program =
    [...programs, ...extensions, placenta].find((p) => p.key === params.get("sistema")) ?? programs[0];
  const family = program.key === "liver" ? "gut" : program.key === "ovary" ? "repro" : program.key;
  const specimen = program === placenta;
  const growth = !specimen && params.get("fase") === "desenvolvimento";
  const [inBody, setLive] = useState(true);
  // Um painel só, com abas, no lugar das três colunas de antes.
  const [tab, setTab] = useState<Pane>("etapas");
  if (params.get("sistema") === "viagem")return <BloodJourney/>;
  if (params.get("sistema") === "gestacao") return <Pregnancy />;
  const live = specimen || inBody;
  const profile = program.key === "ovary" || (program.key !== "repro" && params.get("perfil") !== "homem");
  const female = specimen || growth || profile;
  function route(key: string, dev: boolean, woman = profile) {
    change(
      { sistema: key, fase: dev ? "desenvolvimento" : "funcao", perfil: woman ? "mulher" : "homem" },
      { replace: true },
    );
  }
  return (
    <div className="sx-explorer">
      <header>
        <button onClick={() => change({}, { replace: true })}>
          <ArrowLeft />
          Atlas
        </button>
        <h1>
          Corpo <em>em ação</em>
        </h1>
        <select
          aria-label="Sistema do corpo"
          value={family}
          onChange={(e) => route(profile && e.target.value === "repro" ? "ovary" : e.target.value, growth)}
        >
          <option value="gestacao">Gestação · 1 a 40</option>
          {[...programs, placenta].map((p) => (
            <option key={p.key} value={p.key}>
              {p.title}
            </option>
          ))}
        </select>
        <select
          aria-label="Perfil corporal"
          value={female ? "mulher" : "homem"}
          disabled={growth || specimen}
          onChange={(e) => {
            const woman = e.target.value === "mulher";
            route(family === "repro" ? (woman ? "ovary" : "repro") : program.key, false, woman);
          }}
        >
          <option value="mulher">Mulher</option>
          <option value="homem">Homem</option>
        </select>
        <nav>
          <details className="sx-more">
            <summary>Mais</summary>
            <div>
              <button onClick={() => change({ sistema: "viagem" })}>Viajar pelo sangue</button>
              <button onClick={() => change({ lab: "cell" })}>Microscopia</button>
              {(specimen || program.key === "ovary") && (
                <button onClick={() => change({ sistema: "gestacao" })}>Gestação 3D</button>
              )}
            </div>
          </details>
          {specimen ? (
            <button
              onClick={() => {
                setLive(true);
                route("ovary", false, true);
              }}
            >
              Voltar ao ciclo ovariano
            </button>
          ) : (
            <>
              <button aria-pressed={live} onClick={() => setLive(!live)}>
                {live ? "Ver esquema" : "Ver no corpo"}
              </button>
              <button aria-pressed={!growth} onClick={() => route(program.key, false)}>
                <Activity />
                Fisiologia
              </button>
              <button aria-pressed={growth} onClick={() => route(program.key, true)}>
                <Dna />
                Desenvolvimento
              </button>
            </>
          )}
        </nav>
      </header>
      <main data-tab={!live && tab === "ajustes" ? "etapas" : tab}>
        <div className="sx-tabs" role="tablist" aria-label="Painel">
          {(
            [
              ["etapas", "Etapas"],
              ["estruturas", "Estruturas"],
              ...(live ? [["ajustes", "Ajustes"]] : []),
            ] as [Pane, string][]
          ).map(([id, name]) => (
            <button
              key={id}
              role="tab"
              aria-selected={(!live && tab === "ajustes" ? "etapas" : tab) === id}
              onClick={() => setTab(id)}
            >
              {name}
            </button>
          ))}
        </div>
        {!live &&
          (program.key === "ovary" ? (
            <section className="sx-female" data-pane="estruturas">
              <b>Reprodutor feminino</b>
              <h2>Ovário, tuba e útero</h2>
              <p>
                Os ovários ficam lateralmente ao útero. A abertura da tuba fica próxima ao ovário, sem se conectar
                diretamente a ele.
              </p>
              <p>
                Na cena funcional, explore o ovário à esquerda da tela. Gire a estrutura e toque nas partes para
                identificá-las.
              </p>
              <small>Esquema espacial independente. Use Ver no corpo para observar a posição anatômica.</small>
            </section>
          ) : (
            <BodyMap
              translate={translate}
              program={program}
              open={(lab) => change(lab === "blood" ? { lab } : { lab, estudo: "1" })}
            />
          ))}
        <Mechanism
          translate={translate}
          female={female}
          live={live}
          open={(lab) => change({ lab, estudo: "1" })}
          show={setTab}
          program={program}
          growth={growth}
          choose={(key) => route(key, growth)}
        />
      </main>
      <footer>
        <span>
          {specimen
            ? "Placenta a termo · HRA"
            : live
              ? female
                ? "Corpo feminino · HRA e Z-Anatomy"
                : "Corpo masculino · Z-Anatomy"
              : "Esquema didático independente"}
        </span>
        <a href="/medicine/models/ATTRIBUTION.md" target="_blank" rel="noreferrer">
          Z-Anatomy e Vayu · Créditos <ExternalLink />
        </a>
      </footer>
    </div>
  );
}
