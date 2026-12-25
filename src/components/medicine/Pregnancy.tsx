import { useState, useRef, useEffect, type CSSProperties } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, ChevronRight, ChevronLeft, Pause, Play, RotateCcw } from "lucide-react";
import { pregnancyScene, views, type GState } from "./gestationScene";
import { stage } from "./gestation";
// Base visual das telas de processo (cabeçalho, cena, linha do tempo e guia).
import "./systemsExplorer.css";
import "./livingViewport.css";
import "./pregnancy.css";

export function Pregnancy() {
  const [params, change] = useSearchParams();
  const [g, set] = useState<GState>(() => ({
    week: stage(Number(params.get("semana") || 26)).week,
    view: "Útero",
    body: true,
    wall: true,
    baby: true,
    placenta: true,
    cord: true,
    flow: true,
    motion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
    speed: 1,
    side: false,
  }));
  const [play, auto] = useState(false),
    [status, report] = useState("Preparando o corpo 3D…");
  const [answer, respond] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null),
    scene = useRef<ReturnType<typeof pregnancyScene>>();
  const s = stage(g.week);
  function patch(p: Partial<GState>) {
    set((prev) => ({ ...prev, ...p }));
  }
  function week(n: number) {
    const w = stage(n).week;
    patch({ week: w, view: (w < 11 && g.view === "Cordão") || (w < 2 && g.view === "Bebê") ? "Útero" : g.view });
    change({ sistema: "gestacao", semana: String(w) }, { replace: true });
  }
  useEffect(() => {
    try {
      scene.current = pregnancyScene(canvas.current!, report);
    } catch {
      report("Não foi possível iniciar o WebGL. Recarregue a página.");
    }
    return () => {
      scene.current?.dispose();
      scene.current = undefined;
    };
  }, []);
  useEffect(() => {
    scene.current?.update(g);
  }, [g]);
  useEffect(() => {
    if (!play) return;
    if (g.week >= 40) {
      auto(false);
      return;
    }
    const id = setTimeout(() => week(g.week + 1), 2200 / g.speed);
    return () => clearTimeout(id);
  }, [play, g.week, g.speed, g.view]);
  const layers = [
    ["body", "Corpo feminino", 1],
    ["wall", "Parede do útero", 5],
    ["baby", g.week <= 4 ? "Células ampliadas" : s.phase, 2],
    ["placenta", "Placenta", 11],
    ["cord", s.flow ? "Cordão umbilical" : "Pedículo (futuro cordão) e saco vitelino", 5],
    ["flow", "Sangue em movimento", 11],
  ] as const;
  return (
    <div className="sx-explorer pg">
      <header>
        <button onClick={() => change({ sistema: "ovary" })}>
          <ArrowLeft />
          Atlas feminino
        </button>
        <h1>
          Gestação <em>em 3D</em>
        </h1>
        <nav>
          <button onClick={() => change({ sistema: "placenta" })}>Estudar placenta</button>
          <button onClick={() => change({ sistema: "heart", fase: "desenvolvimento" })}>
            Formação dos órgãos
          </button>
        </nav>
      </header>
      <main>
        <section className="lv-panel">
          <b>O que mostrar</b>
          <h2>Dentro do corpo</h2>
          {layers.map(([key, label, min]) => (
            <label key={key} className="pg-layer">
              <input
                type="checkbox"
                disabled={g.week < min || (key === "flow" && !g.cord)}
                checked={g[key] && g.week >= min && (key !== "flow" || g.cord)}
                onChange={(e) => patch({ [key]: e.target.checked })}
              />
              {label}
            </label>
          ))}
          <small>
            {s.flow
              ? "Siga os pontos de luz nos vasos. Vermelho: mais oxigênio. Azul: menos."
              : g.week < 5
                ? "A contagem das semanas começa na última menstruação. As células aparecem aumentadas para dar para ver."
                : "O pedículo liga o embrião ao útero e vai virar o cordão. O modelo só mostra os três vasos do cordão a partir da semana 11."}
          </small>
          {s.flow && (
            <div className="pg-key">
              <p>
                ● Duas artérias
                <br />
                Feto → placenta
              </p>
              <p>
                ● Uma veia
                <br />
                Placenta → feto
              </p>
            </div>
          )}
          <button
            type="button"
            className="pg-motion"
            aria-pressed={g.motion}
            onClick={() => patch({ motion: !g.motion })}
          >
            {g.motion ? <Pause /> : <Play />}
            <span>{g.motion ? "Pausar movimento 3D" : "Animar movimento 3D"}</span>
          </button>
        </section>
        <section className="sx-main">
          <div className="sx-caption">
            <div className="pg-heading">
              <b>
                {s.trimester}º trimestre · {s.phase}
              </b>
              <h2>Semana {g.week}</h2>
            </div>
            <div className="lv-tabs">
              {views.map((view) => (
                <button
                  key={view}
                  disabled={(view === "Bebê" && g.week < 2) || (view === "Cordão" && !s.flow)}
                  aria-pressed={view === g.view}
                  onClick={() =>
                    patch({
                      view,
                      side: false,
                      ...(view === "Corpo"
                        ? { body: true }
                        : view === "Cordão"
                          ? { cord: true, flow: true, placenta: true }
                          : view === "Bebê"
                            ? { baby: true }
                            : { wall: true }),
                    })
                  }
                >
                  {view}
                </button>
              ))}
            </div>
          </div>
          <div className="sx-space">
            <canvas aria-label="Gestação em três dimensões" ref={canvas} />
            <div className="lv-zoom">
              {/* Nome curto nos controles da câmera para ficar claro o que cada um faz. */}
              <button type="button" onClick={() => scene.current?.focus()}>
                <RotateCcw />
                <span>Recentrar</span>
              </button>
              <button type="button" onClick={() => patch({ side: !g.side })}>
                {g.side ? "Frente" : "Lado"}
              </button>
            </div>
          </div>
          {/* Aviso fora da janela 3D para não cobrir a base do útero. */}
          <p className="sx-name">{status || "Arraste para girar · aproxime com a roda ou pinça"}</p>
          <div className="sx-controls">
            <div className="sx-transport">
              <button type="button" aria-label="Semana anterior" disabled={g.week === 1} onClick={() => week(g.week - 1)}>
                <ChevronLeft />
              </button>
              <button
                type="button"
                className="sx-play"
                aria-label={play ? "Pausar semanas" : g.week === 40 ? "Recomeçar semanas" : "Passar semanas"}
                onClick={() => {
                  if (g.week === 40) week(1);
                  auto(!play);
                }}
              >
                {play ? <Pause /> : <Play />}
                <span>{play ? "Pausar semanas" : g.week === 40 ? "Recomeçar" : "Passar semanas"}</span>
              </button>
              <button type="button" aria-label="Semana seguinte" disabled={g.week === 40} onClick={() => week(g.week + 1)}>
                <ChevronRight />
              </button>
              <input
                aria-label="Semana da gestação"
                type="range"
                min={1}
                max={40}
                value={g.week}
                onChange={(e) => {
                  auto(false);
                  week(+e.target.value);
                }}
              />
              <select aria-label="Velocidade" value={g.speed} onChange={(e) => patch({ speed: +e.target.value })}>
                {[0.5, 1, 2].map((n) => (
                  <option value={n} key={n}>
                    {n}×
                  </option>
                ))}
              </select>
            </div>
            <div className="pg-stops">
              {[1, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40].map((n) => (
                <button
                  key={n}
                  style={{ "--at": `${((n - 1) / 39) * 100}%` } as CSSProperties}
                  aria-pressed={g.week === n}
                  onClick={() => {
                    auto(false);
                    week(n);
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </section>
        <section className="sx-guide">
          <b>Semana {s.week} de 40</b>
          <article aria-live="polite">
            <h3>{s.title}</h3>
            <p>{s.info}</p>
          </article>
          <h3>{s.flow ? "Dentro da placenta" : "Observe em 3D"}</h3>
          <p>
            {s.flow
              ? "O sangue do bebê corre por dentro das vilosidades, que parecem raízes. O da mãe passa por fora delas. O oxigênio e os nutrientes atravessam a parede, mas os dois sangues normalmente não se misturam."
              : s.week < 3
                ? "Ache o útero, entre os dois ovários. Neste exemplo, o óvulo sai perto do fim da segunda semana."
                : s.week < 5
                  ? "Toque em Bebê para ver as células se dividindo, aumentadas. Toque em Útero para ver onde elas estão."
                  : "Troque entre Frente e Lado para ver como o embrião é curvado."}
          </p>
          {s.flow && (
            <details>
              <summary>Teste o que aprendeu</summary>
              <p>Qual vaso leva ao bebê o sangue com mais oxigênio?</p>
              {["Artéria", "Veia"].map((a) => (
                <button key={a} aria-pressed={a === answer} onClick={() => respond(a)}>
                  {a} umbilical
                </button>
              ))}
              {answer && (
                <p role="status">
                  {answer === "Veia" ? "Isso mesmo!" : "Não é essa."} A veia vai da placenta para o bebê, com mais oxigênio. As duas artérias
                  vêm do bebê para a placenta, com menos.
                </p>
              )}
            </details>
          )}
          <small>
            Desenho para estudo. O tamanho, a posição e os movimentos são ilustrativos. A placenta é a de uma gestação
            completa, adaptada para as outras semanas. A cabeça para baixo a partir da semana 32 é só um exemplo. As
            datas variam de uma gestação para outra.
          </small>
          <a href="https://medlineplus.gov/ency/article/002398.htm" target="_blank" rel="noreferrer">
            MedlinePlus · Desenvolvimento
          </a>
          <a href="https://www.ncbi.nlm.nih.gov/books/NBK557389/" target="_blank" rel="noreferrer">
            NCBI · Cordão umbilical
          </a>
        </section>
      </main>
      <footer>
        <span>Flora · Anatomia e desenvolvimento</span>
        <a href="/medicine/models/FLORA-HRA.md" target="_blank" rel="noreferrer">
          Human Reference Atlas ↗
        </a>
      </footer>
    </div>
  );
}
