import type { Pin } from "./labLabels";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, Focus, RotateCcw, Box, Plus, Minus } from "lucide-react";
import { bodyGroups, livingEntries, type BodyView } from "./livingAnatomy";
import type { BodyProgram } from "./bodySystems";
import type { Part } from "./atlasLayers";
import { createAtlas } from "./atlasRenderer";
import "./livingViewport.css";

/** Abas do painel único do Corpo em ação. */
export type Pane = "etapas" | "estruturas" | "ajustes";
type Params = {
  translate: Parameters<typeof createAtlas>[1]["translate"];
  program: BodyProgram;
  female: boolean;
  growth: boolean;
  t: number;
  level: number;
  children: ReactNode;
  pause: () => void;
  open: (id: string) => void;
  show: (pane: Pane) => void;
};
export function LivingViewport({ translate, program, female, growth, t, level, children, pause, open, show }: Params) {
  const studio = useRef<ReturnType<typeof createAtlas>>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [catalog, setCatalog] = useState<Part[]>([]);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState("");
  const [slice, setSlice] = useState(0);
  const [skin, setSkin] = useState(18);
  const [context, setContext] = useState(true);
  const [view, frame] = useState<BodyView>("Região");
  const [choice, choose] = useState(0);
  const [pins, setPins] = useState<(Pin & { key: string })[]>([]);
  const [names, setNames] = useState(program.key === "heart");
  const [blood, setBlood] = useState(true);
  const [point, label] = useState("");
  const entries = useMemo(() => livingEntries(program, female), [program, female]);
  const groups = useMemo(() => bodyGroups(program, entries, catalog), [program, entries, catalog]);
  const selected = Math.min(choice, entries.length - 1);
  const item = entries[selected];
  const [quiz, setQuiz] = useState<{ options: number[]; answer?: number; hits: number; total: number }>();
  const testing = quiz && quiz.options.every((i) => entries[i]) && !growth ? quiz : undefined;
  const cardio = program.key === "heart" && !growth && !testing;
  const flow = !!cardio && blood;
  const labels = names && !testing && !growth;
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
  const beforeQuiz = useRef({ selected, view, slice });
  function challenge() {
    if (!testing) beforeQuiz.current = { selected, view, slice };
    const pool = groups.map((_, i) => i).filter((i) => groups[i].length);
    if (pool.length < 2) return;
    const possible = pool.filter((i) => i !== selected);
    const target = possible[Math.floor(Math.random() * possible.length)];
    const others = pool.filter((i) => i !== target);
    const options = [target];
    while (options.length < 4 && others.length)
      options.push(...others.splice(Math.floor(Math.random() * others.length), 1));
    for (let i = options.length - 1; i > 0; i--) {
      const k = Math.floor(Math.random() * (i + 1));
      [options[i], options[k]] = [options[k], options[i]];
    }
    setQuiz({ options, hits: testing?.hits ?? 0, total: testing?.total ?? 0 });
    show("estruturas");
    pause();
    choose(target);
    frame("Isolar");
    setSlice(0);
  }
  const tap = useRef<(p: Part | null) => void>(() => {});
  tap.current = (p) => {
    if (!p || testing) return;
    const match = groups
      .map((g, i) => ({ i, g }))
      .filter(({ g }) => g.some((x) => x.id === p.id))
      .sort((a, b) => a.g.length - b.g.length)[0];
    if (match) {
      choose(match.i);
      show("estruturas");
      pause();
    }
  };
  useEffect(() => {
    try {
      studio.current = createAtlas(canvas.current!, {
        translate,
        living: true,
        pins: setPins,
        catalog: setCatalog,
        pick: (p) => tap.current(p),
        onPoint: (n) => {
          label(n);
          if (n) pause();
        },
        status: (n, errors) => {
          setLoading(n > 0);
          setProblem(errors.length ? "Falha ao carregar. Tente novamente" : "");
        },
        lost: () => setProblem("WebGL indisponível. Recarregue a página."),
      });
    } catch {
      setProblem("Não foi possível iniciar a cena 3D.");
    }
    return () => {
      studio.current?.dispose();
      studio.current = undefined;
    };
  }, [translate]);
  const last = useRef("");
  useEffect(() => {
    setPins([]);
    setNames(program.key === "heart");
    setQuiz(undefined);
    setSlice(program.key === "kidney" && !growth ? 48 : 0);
    choose(0);
    label("");
    frame("Região");
  }, [female, program, growth]);
  useEffect(() => {
    const ids = groups.flat().map((p) => p.id);
    const targets = (groups[selected] ?? []).map((p) => p.id);
    const signature = [
      program.key,
      view,
      growth,
      female,
      ids.length,
      view === "Corpo" || view === "Região" ? "" : selected,
    ].join("/");
    const reset = signature !== last.current;
    last.current = signature;
    studio.current?.arrange(
      { female, growth, key: program.key, skin, slice, context, ids, targets, view, flow, labels },
      program.layer,
      reset,
    );
  }, [female, program, growth, groups, view, selected, context, skin, slice, flow, labels]);
  useEffect(
    () => studio.current?.tick(t, level / 100),
    [program, t, level, growth, catalog, view, female, flow, selected, slice],
  );
  const specimen = program.key === "placenta";
  const options: BodyView[] = specimen
    ? ["Região", "Ampliar", "Isolar"]
    : ["Corpo", "Região", "Ampliar", "Isolar"];
  return (
    <>
      <section className="lv-panel" data-pane="estruturas">
        {growth ? (
          <>
            <p>
              O processo selecionado aparece dentro de uma referência uterina adulta translúcida. É uma ampliação
              didática, sem escala gestacional.
            </p>
            <p>
              Use Corpo para se orientar na pelve e Ampliar para investigar cada etapa. Toque em uma parte do
              esquema para identificar e pausar.
            </p>
          </>
        ) : testing ? (
          <div className="lv-practice">
            <strong>Qual é a estrutura isolada?</strong>
            <small>
              Acertos · {testing.hits} de {testing.total}
            </small>
            {testing.options.map((i) => (
              <button
                key={i}
                aria-pressed={testing.answer !== undefined && i === selected}
                disabled={testing.answer !== undefined}
                onClick={() =>
                  setQuiz({
                    ...testing,
                    answer: i,
                    total: testing.total + 1,
                    hits: testing.hits + Number(i === selected),
                  })
                }
              >
                {entries[i].name}
              </button>
            ))}
            {testing.answer !== undefined && (
              <>
                <p role="status">
                  {testing.answer === selected ? "Correto!" : "É " + item.name + "."} {item.info}
                </p>
                <button className="lv-study" onClick={challenge}>
                  Próxima estrutura
                </button>
              </>
            )}
            <button
              onClick={() => {
                setQuiz(undefined);
                choose(beforeQuiz.current.selected);
                setSlice(beforeQuiz.current.slice);
                frame(beforeQuiz.current.view);
              }}
            >
              Encerrar prática
            </button>
          </div>
        ) : (
          <>
            <select
              value={selected}
              aria-label="Estrutura anatômica"
              onChange={(e) => {
                choose(+e.target.value);
                setSlice(0);
                frame("Ampliar");
              }}
            >
              {entries.map((e, i) => (
                <option key={e.name} value={i} disabled={!groups[i]?.length}>
                  {e.name}
                </option>
              ))}
            </select>
            <p>{item?.info}</p>
            <div className="lv-actions">
              {item?.lab && (
                <button className="lv-study" onClick={() => open(item.lab!)}>
                  <Box /> Estudo detalhado <ArrowUpRight />
                </button>
              )}
              {!loading && entries.length > 1 && (
                <button className="lv-study" onClick={challenge}>
                  Praticar: qual é a estrutura?
                </button>
              )}
            </div>
            <div className="lv-list">
              {entries.map((e, i) => (
                <button
                  key={e.name}
                  disabled={!groups[i]?.length}
                  aria-pressed={selected === i}
                  onClick={() => {
                    choose(i);
                    setSlice(0);
                    frame("Ampliar");
                  }}
                >
                  {e.name}
                  <Focus />
                </button>
              ))}
            </div>
          </>
        )}
      </section>
      <section className="lv-panel" data-pane="ajustes">
        {cardio && (
          <>
            <label className="lv-toggle">
              <input type="checkbox" checked={blood} onChange={(e) => setBlood(e.target.checked)} />
              Fluxo sanguíneo
            </label>
            {blood && (
              <small>
                <span style={{ color: "#ffac89" }}>● Mais oxigenado</span> ·{" "}
                <span style={{ color: "#84e6ff" }}>● Menos oxigenado</span>
                <br />
                Trajetos aproximados sobre os vasos. O coração bombeia. As veias conduzem o retorno.
              </small>
            )}
            <button className="lv-study" onClick={() => open("blood")}>
              Ampliar células do sangue
            </button>
          </>
        )}
        {!testing && !specimen && (
          <label className="lv-opacity">
            Opacidade corporal · {skin}%
            <input
              aria-label="Opacidade corporal"
              type="range"
              min={0}
              max={85}
              value={skin}
              onChange={(e) => setSkin(+e.target.value)}
            />
          </label>
        )}
        {!growth && (
          <label className="lv-opacity">
            Corte frontal · {slice}%
            <input
              aria-label="Corte frontal"
              type="range"
              min={0}
              max={95}
              value={slice}
              onChange={(e) => setSlice(+e.target.value)}
            />
          </label>
        )}
        {!testing && !growth && !specimen && (
          <label className="lv-toggle">
            <input type="checkbox" checked={context} onChange={(e) => setContext(e.target.checked)} /> Mostrar
            órgãos vizinhos
          </label>
        )}
        <small>
          {specimen
            ? "Peça a termo isolada. O destaque marca uma etapa por vez. As trocas microscópicas não são visíveis."
            : growth
              ? "A cena mostra marcos do órgão em formação, sem simular o embrião inteiro."
              : program.key === "kidney"
                ? "Em Região, o brilho indica o córtex, depois as pirâmides e as vias coletoras. São referências macroscópicas. Use Corpo para ver a bexiga."
                : "O destaque percorre o sistema como pista visual. O movimento e o encaixe entre atlas são aproximados."}
        </small>
        <a href="/medicine/models/FLORA-HRA.md" target="_blank" rel="noreferrer">
          Créditos do Human Reference Atlas ↗
        </a>
      </section>
      <section className="sx-main lv-viewport">
        <div className="sx-caption">
          <b>
            {specimen
              ? "Peça isolada • circulação fetal"
              : growth
                ? "Modelo ampliado • posição ilustrativa"
                : "No corpo • tempo didático"}
          </b>
          <h2>{growth ? program.emb : program.phys}</h2>
          <div className="lv-tabs">
            {!growth && !testing && (
              <button aria-pressed={names} onClick={() => setNames(!names)}>
                {names ? "Ocultar nomes" : "Mostrar nomes"}
              </button>
            )}
            {testing ? (
              <b>Identificação 3D</b>
            ) : (
              options.map((mode) => (
                <button
                  key={mode}
                  aria-pressed={view === mode}
                  onClick={() => {
                    if (view === mode) studio.current?.positionView();
                    frame(mode);
                  }}
                >
                  {mode}
                </button>
              ))
            )}
          </div>
        </div>
        <div className="sx-space">
          <canvas ref={canvas} aria-label="Anatomia em movimento" />
          {labels && (
            <div className="lv-pins">
              <svg aria-hidden="true">
                {shown.map((p) => (
                  <g key={p.key}>
                    <line
                      x1={p.left ? "8%" : "85%"}
                      y1={p.row * 100 + "%"}
                      x2={p.x * 100 + "%"}
                      y2={p.y * 100 + "%"}
                      stroke="#ffdf9d"
                      strokeWidth="1.3"
                    />
                    <circle cx={p.x * 100 + "%"} cy={p.y * 100 + "%"} r="3" fill="#ffdf9d" />
                  </g>
                ))}
              </svg>
              {shown.map((p) => (
                <button
                  key={p.key}
                  style={{ top: p.row * 100 + "%", ...(p.left ? { left: "1%" } : { right: "10%" }) }}
                  aria-pressed={selected === p.index}
                  onClick={() => {
                    choose(p.index);
                    pause();
                  }}
                >
                  {entries[p.index].name}
                </button>
              ))}
            </div>
          )}
          <div className="lv-zoom">
            <button aria-label="Ampliar imagem" onClick={() => studio.current?.zoom(0.78)}>
              <Plus />
            </button>
            <button aria-label="Reduzir imagem" onClick={() => studio.current?.zoom(1.27)}>
              <Minus />
            </button>
            <button aria-label="Recentrar anatomia" onClick={() => studio.current?.positionView()}>
              <RotateCcw />
            </button>
          </div>
          {problem ? (
            <button className="sx-notice" onClick={() => studio.current?.retry()}>
              {problem}
            </button>
          ) : loading ? (
            <span className="sx-name">Preparando as estruturas…</span>
          ) : (
            <span className="sx-name">
              {testing && testing.answer === undefined
                ? "Qual é a estrutura?"
                : growth
                  ? point || "Toque no esquema para identificar"
                  : item?.name}{" "}
              · Arraste para girar
            </span>
          )}
        </div>
        {children}
      </section>
    </>
  );
}
