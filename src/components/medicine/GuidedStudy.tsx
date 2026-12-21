import { OrganLayers } from "./OrganLayers";
import { organFor } from "./organStudies";
import { useEffect, useRef, useState, type MutableRefObject } from "react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  Crosshair,
  ExternalLink,
  Focus,
  Layers,
  Lightbulb,
  X,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { guidedRoutes, type GuidedRoute } from "./guidedRoutes";
import { specimens, type Specimen } from "./labData";
import "./guided.css";

type Result = "review" | "independent";
type History = Record<string, Result>;
type Phase = "study" | "find" | "apply" | "summary";
export type PickHandler = ((name: string) => void) | null;

function readHistory(key: string): History {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "{}");
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

export function GuidedStudy({
  specimen,
  route,
  pick,
  show,
  close,
  change,
}: {
  specimen: Specimen;
  route: GuidedRoute;
  pick: MutableRefObject<PickHandler>;
  show: (name?: string, solo?: boolean) => void;
  close: () => void;
  change: (s: Specimen) => void;
}) {

  const { user } = useAuth();
  const key = "flora.guided.v1." + (user?.id ?? "local") + "." + specimen;
  const [history, setHistory] = useState(() => readHistory(key));
  const [index, setIndex] = useState(() => {
    const next = route.steps.findIndex((step) => history[step.name] !== "independent");
    return Math.max(0, next);
  });
  const [phase, setPhase] = useState<Phase>("study");
  const [solo, setSolo] = useState(false);
  const [miss, setMiss] = useState("");
  const [help, setHelp] = useState(false);
  const [answer, setAnswer] = useState<number>();
  const [order, setOrder] = useState<number[]>([]);
  const [storageError, setStorageError] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const organ = organFor[specimen];
  const { steps } = route;
  const step = steps[index];
  const done = steps.filter((s) => history[s.name] === "independent").length;
  const next = steps.findIndex((s) => history[s.name] !== "independent");
  const studying = phase === "study";
  const finding = phase === "find";
  const summary = phase === "summary";
  const revealed = !finding || help;
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
    show(summary || (finding && !help) ? undefined : step.name, solo);
  }, [show, step, solo, finding, help, summary, phase]);

  useEffect(() => {
    if (!finding) return;
    pick.current = (name) => {
      if (name === step.name || (step.name.startsWith("Pirâmide renal") && name.startsWith("Pirâmide renal"))) {
        setPhase("apply");
        setSolo(false);
      } else {
        setMiss(name);
      }
    };
    return () => {
      pick.current = null;
    };
  }, [pick, finding, step]);

  useEffect(() => {
    if (answer !== undefined && panel.current) panel.current.scrollTop = panel.current.scrollHeight;
  }, [answer]);

  function start(i: number, test = false) {
    setIndex(i);
    setMiss("");
    setAnswer(undefined);
    setSolo(false);
    setHelp(false);
    const indices = [0, 1, 2];
    for (let k = 2; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [indices[k], indices[j]] = [indices[j], indices[k]];
    }
    setOrder(indices);
    setPhase(test ? "find" : "study");
  }

  function respond(i: number) {
    setAnswer(i);
    const updated: History = { ...history, [step.name]: i === 0 && !help && !miss ? "independent" : "review" };
    setHistory(updated);
    try {
      localStorage.setItem(key, JSON.stringify(updated));
    } catch {
      setStorageError(true);
    }
  }

  return (
    <div className="fg-panel" ref={panel}>
      <div className="fg-line">
        <b>ESTUDO GUIADO</b>
        <button onClick={close} aria-label="Voltar à exploração livre">
          <X />
        </button>
      </div>
      <select
        aria-label="Percurso de estudo"
        value={specimen}
        onChange={(e) => change(e.target.value as Specimen)}
      >
        {Object.keys(guidedRoutes).map((id) => (
          <option key={id} value={id}>
            {specimens[id as Specimen][0]}
          </option>
        ))}
      </select>
      {organ && (
        <OrganLayers
          organ={organ}
          storageKey={key + ".layers"}
          location={summary ? route.title : step.name}
          landmarks={route.steps.map((s) => s.name)}
          jump={(i) => start(i)}
        />
      )}
      <a className="fg-start sx-link" href={"?sistema="+(organ==="lungs"?"lung":organ==="brain"?"nerve":organ==="liver"?"liver":organ??"gut")}>Corpo em ação · 12 sistemas</a>
      <h2>{route.title}</h2>
      <div className="fg-line">
        <small>{summary ? "Balanço" : "Etapa " + (index + 1) + " de " + steps.length}</small>
        <small>
          {done}/{steps.length} sem ajuda
        </small>
      </div>
      <div className="fg-track">
        {steps.map((s, i) => (
          <button
            key={s.name}
            aria-label={"Etapa " + (i + 1) + " — " + s.name}
            title={s.name}
            aria-current={!summary && i === index ? "step" : undefined}
            data-result={history[s.name]}
            onClick={() => start(i)}
          />
        ))}
      </div>
      {!summary && (
        <>
          <div className="fg-phases">
            {["Observar", "Localizar", "Explicar"].map((label, i) => (
              <span key={label} data-current={phase === ["study", "find", "apply"][i]}>
                {label}
              </span>
            ))}
          </div>
          <h3>{finding ? "Encontre no modelo" : phase === "apply" ? "Estrutura localizada" : step.title}</h3>
          <strong className="fg-name">
            {finding && step.name.startsWith("Pirâmide renal") ? "Qualquer pirâmide renal" : step.name}
          </strong>
        </>
      )}
      {studying && (
        <>
          <p>{step.body}</p>
          <div className="fg-note">
            <Focus />
            {step.observe}
          </div>
        </>
      )}
      {finding && (
        <div aria-live="polite">
          <p>Toque na estrutura em 3D. Gire o modelo ou use a separação para revelar partes internas.</p>
          {miss && <p className="fg-warn">Você tocou em {miss}. Tente outra vez.</p>}
          {help ? (
            <div className="fg-note">
              <Lightbulb />A peça está em destaque. Toque nela para continuar. {step.observe}
            </div>
          ) : (
            <button
              className="fg-wide"
              onClick={() => {
                setSolo(true);
                setHelp(true);
              }}
            >
              <Lightbulb />
              Mostrar com ajuda
            </button>
          )}
        </div>
      )}
      {revealed && !summary && (
        <div className="fg-line fg-controls">
          <button onClick={() => setSolo(!solo)}>
            <Layers />
            {solo ? "Ver conjunto" : "Isolar peça"}
          </button>
          <button onClick={() => show(step.name, solo)}>
            <Crosshair />
            Recentrar
          </button>
        </div>
      )}
      {phase === "apply" && (
        <>
          <p>{step.question}</p>
          {order.map((i) => (
            <button
              key={i}
              className="fg-choice"
              disabled={answer !== undefined}
              data-grade={answer === undefined ? "" : i === 0 ? "right" : i === answer ? "wrong" : ""}
              onClick={() => respond(i)}
            >
              {answer !== undefined && i === 0 && <Check />}
              {answer === i && i !== 0 && <X />}
              {step.options[i]}
            </button>
          ))}
          {answer !== undefined && (
            <div role="status" className="fg-feedback">
              <strong>{answer === 0 ? "Resposta correta" : "Vamos revisar"}</strong>
              <p>{step.why}</p>
              {(miss || help) && (
                <small>
                  Localização com ajuda ou nova tentativa. Refaça sem pistas para registrar o acerto independente.
                </small>
              )}
            </div>
          )}
        </>
      )}
      {studying && (
        <button className="fg-primary" onClick={() => start(index, true)}>
          Praticar sem pistas <ArrowRight />
        </button>
      )}
      {answer !== undefined && !summary && (
        <button
          className="fg-primary"
          onClick={() => (index + 1 === steps.length ? setPhase("summary") : start(index + 1))}
        >
          {index + 1 === steps.length ? "Ver resultado" : "Próxima estrutura"} <ArrowRight />
        </button>
      )}
      {!summary && (
        <div className="fg-line fg-nav">
          <button disabled={studying && index === 0} onClick={() => start(studying ? index - 1 : index)}>
            <ChevronLeft />
            {studying ? "Anterior" : "Reestudar"}
          </button>
          <button onClick={() => setPhase("summary")}>Ver percurso</button>
        </div>
      )}
      {summary && (
        <>
          <p>
            O acerto sem ajuda exige localizar de primeira e responder corretamente. Vale a última tentativa
            completa de cada etapa.
          </p>
          {steps.map((s, i) => (
            <button className="fg-choice" key={s.name} onClick={() => start(i)}>
              {s.name}
              <small>
                {history[s.name] === "independent" ? "Acerto" : history[s.name] ? "Rever" : "Pendente"}
              </small>
            </button>
          ))}
          <button className="fg-primary" onClick={() => start(next < 0 ? 0 : next, true)}>
            {next < 0 ? "Praticar novamente" : "Treinar pendências"} <ArrowRight />
          </button>
        </>
      )}
      {storageError && <p role="alert">O navegador não permitiu salvar seu progresso.</p>}
      <a
        href={
          "https://openstax.org/books/anatomy-and-physiology" +
          (["heart", "foot", "hb", "lung", "left", "right"].includes(specimen) ? "-2e" : "") +
          "/pages/" +
          route.chapter
        }
        target="_blank"
        rel="noreferrer"
      >
        OpenStax · Anatomia e fisiologia <ExternalLink />
      </a>
      <button className="fg-exit" onClick={close}>
        Exploração livre
      </button>
    </div>
  );
}
