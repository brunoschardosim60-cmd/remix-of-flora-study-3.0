import { useState, useRef, useEffect } from "react";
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
    ["wall", "Parede uterina", 5],
    ["baby", g.week <= 4 ? "Células ampliadas" : s.phase, 2],
    ["placenta", "Placenta", 11],
    ["cord", s.flow ? "Cordão umbilical" : "Pedículo e saco vitelino", 5],
    ["flow", "Fluxo sanguíneo", 11],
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
          <b>Camadas anatômicas</b>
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
              ? "Acompanhe os pontos luminosos nos vasos. As cores indicam a oxigenação relativa."
              : g.week < 5
                ? "A idade gestacional parte da última menstruação. A cena amplia as células para facilitar a observação."
                : "O pedículo liga o embrião aos tecidos de suporte. O modelo simplifica a formação do cordão e só mostra seus três vasos a partir da semana 11."}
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
          <button aria-pressed={g.motion} onClick={() => patch({ motion: !g.motion })}>
            {g.motion ? "Pausar movimento" : "Animar movimento"}
          </button>
        </section>
        <section className="sx-main">
          <div className="sx-caption">
            <b>
              {s.trimester}º trimestre · {s.phase}
            </b>
            <h2>Semana {g.week}</h2>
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
              <button aria-label="Recentrar" onClick={() => scene.current?.focus()}>
                <RotateCcw />
              </button>
              <button onClick={() => patch({ side: !g.side })}>{g.side ? "Frente" : "Lado"}</button>
            </div>
            <span className="sx-name">{status || "Arraste para girar · aproxime com a roda ou pinça"}</span>
          </div>
          <div className="sx-controls">
            <div className="sx-transport">
              <button aria-label="Semana anterior" disabled={g.week === 1} onClick={() => week(g.week - 1)}>
                <ChevronLeft />
              </button>
              <button
                className="sx-play"
                aria-label={play ? "Pausar semanas" : "Reproduzir semanas"}
                onClick={() => {
                  if (g.week === 40) week(1);
                  auto(!play);
                }}
              >
                {play ? <Pause /> : <Play />}
              </button>
              <button aria-label="Semana seguinte" disabled={g.week === 40} onClick={() => week(g.week + 1)}>
                <ChevronRight />
              </button>
              <input
                aria-label="Semana gestacional"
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
          <h3>{s.flow ? "Na interface placentária" : "Observe em 3D"}</h3>
          <p>
            {s.flow
              ? "O sangue fetal percorre as vilosidades. O sangue materno circula ao redor delas. Oxigênio e nutrientes atravessam a barreira placentária. Os dois sangues normalmente ficam separados."
              : s.week < 3
                ? "Localize o útero entre os ovários. Neste exemplo, a ovulação ocorre perto do fim da segunda semana."
                : s.week < 5
                  ? "Use Bebê para ver a divisão celular ampliada. Volte a Útero para localizar o conjunto."
                  : "Alterne entre a vista frontal e a lateral para observar a curvatura do embrião."}
          </p>
          {s.flow && (
            <details>
              <summary>Teste seu raciocínio</summary>
              <p>Qual vaso devolve sangue mais oxigenado ao feto?</p>
              {["Artéria", "Veia"].map((a) => (
                <button key={a} aria-pressed={a === answer} onClick={() => respond(a)}>
                  {a} umbilical
                </button>
              ))}
              {answer && (
                <p role="status">
                  {answer === "Veia" ? "Correto!" : "Observe a direção."} A veia retorna ao feto. As artérias saem
                  dele.
                </p>
              )}
            </details>
          )}
          <small>
            Reconstrução didática. Tamanho, posição, movimentos e ritmo são ilustrativos. A placenta a termo foi
            adaptada para representar outras semanas. A posição cefálica a partir da semana 32 é um exemplo. Os
            marcos variam.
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
