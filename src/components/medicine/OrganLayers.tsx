import { OrganDevelopment } from "./OrganDevelopment";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  Dna,
  ExternalLink,
  Microscope,
  RotateCcw,
  Stethoscope,
  X,
} from "lucide-react";
import { medicalPathologies, type PathologyOrganId } from "@/lib/medicalPathology";
import { organStudies } from "./organStudies";
import { TissueDrawing } from "./TissueDrawing";
import "./organLayers.css";

const tabs = ["Fisiologia", "Histologia", "Embriologia", "Patologia"];
const icons = [Activity, Microscope, Dna, Stethoscope];
const decimal = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
type Task = { organ: PathologyOrganId; finish: (correct: boolean) => void };
const sequence = <T,>(items: T[]) => {
  const copy = [...items];
  for (let n = copy.length - 1; n > 0; n--) {
    const j = Math.floor(Math.random() * (n + 1));
    [copy[j], copy[n]] = [copy[n], copy[j]];
  }
  return copy;
};

function Physiology({ organ, finish }: Task) {
  const { dials, metric, units, calculate, limit, expression, experiment } = organStudies[organ];
  const initial = dials.map((d) => d[5]);
  const [values, setValues] = useState(initial);
  const [answer, setAnswer] = useState<number>();
  const [axis, setAxis] = useState(0);
  const base = calculate(initial);
  const value = calculate(values);
  const [prompt, preset, reason] = experiment;
  const correct = Math.sign(calculate(preset) - base);
  const [, unit, min, max] = dials[axis];
  const low = calculate(values.map((v, i) => (i === axis ? min : v)));
  const high = calculate(values.map((v, i) => (i === axis ? max : v)));
  const floor = Math.min(low, high, 0);
  const top = Math.max(base, low, high);
  const ypos = (v: number) => 176 - (144 * (v - floor)) / (top - floor);
  const x = 52 + (392 * (values[axis] - min)) / (max - min);
  return (
    <>
      <section className="ol-scene">
        <div className="ol-row">
          <b>Modelo didático</b>
          <button
            onClick={() => {
              setValues(initial);
              setAxis(0);
            }}
          >
            <RotateCcw />
            Valores iniciais
          </button>
        </div>
        <h2>{metric}</h2>
        <div className="ol-value">
          {decimal(value)} <small>{units}</small>
        </div>
        <div className="ol-delta">
          Inicial {decimal(base)} {units} · Variação {value > base ? "+" : ""}
          {decimal(value - base)} {units}
        </div>
        <svg
          className="ol-graph"
          viewBox="0 0 490 213"
          role="img"
          aria-label={
            metric + " varia de " + decimal(low) + " a " + decimal(high) + " " + units + " ao percorrer o eixo."
          }
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <path key={i} d={`M52 ${32 + 36 * i}H444`} stroke="#ffffff18" />
          ))}
          <path d={`M52 ${ypos(0)}H444`} stroke="#b2cecc77" />
          <path d={`M52 ${ypos(base)}H444`} stroke="#ffbda4" strokeDasharray="4 5" />
          <path d={`M52 ${ypos(low)} L444 ${ypos(high)}`} stroke="#92e9ca" strokeWidth="3" />
          <path d={`M${x} 176V${ypos(value)}`} stroke="#9ee9cd" strokeDasharray="3 3" />
          <circle cx={x} cy={ypos(value)} r="13" fill="#9ee9cd33" />
          <circle cx={x} cy={ypos(value)} r="6" fill="#fff" />
          <g fill="#d4e7df" fontSize="13">
            <text x="46" y="30" textAnchor="end">
              {decimal(top)}
            </text>
            <text x="46" y="179" textAnchor="end">
              {decimal(floor)}
            </text>
            <text x="52" y="201">
              {min}
            </text>
            <text x="444" y="201" textAnchor="end">
              {max} {unit}
            </text>
          </g>
        </svg>
        <label className="ol-row">
          O que muda no gráfico
          <select value={axis} onChange={(e) => setAxis(+e.target.value)}>
            {dials.map(([name], i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <p>{expression}</p>
        <small>A linha tracejada rosa é o valor inicial. No gráfico só muda o item escolhido acima.</small>
      </section>
      <section>
        <div className="ol-live">
          <b>Experimente</b>
          <output>
            {decimal(value)} {units}
          </output>
        </div>
        {dials.map(([name, u, a, z, step], i) => (
          <label key={name} className="ol-dial">
            <span>{name}</span>
            <strong>
              {values[i]} {u}
            </strong>
            <input
              aria-label={name}
              type="range"
              min={a}
              max={z}
              step={step}
              value={values[i]}
              onChange={(e) => {
                const n = +e.target.value;
                setAxis(i);
                setValues(values.map((v, j) => (j === i ? n : v)));
              }}
            />
          </label>
        ))}
        <p>{limit}</p>
        <div className="ol-challenge">
          <b>Preveja a mudança</b>
          <p>Comece dos valores iniciais. {prompt}</p>
          <div className="ol-row">
            {["Diminui", "Igual", "Aumenta"].map((name, i) => (
              <button
                key={name}
                aria-pressed={answer === i - 1}
                disabled={answer !== undefined}
                onClick={() => {
                  setAnswer(i - 1);
                  setValues(preset);
                  setAxis(preset.findIndex((n, i) => n !== initial[i]));
                  finish(correct === i - 1);
                }}
              >
                {name}
              </button>
            ))}
          </div>
          {answer !== undefined && (
            <p role="status">
              <strong>{correct === answer ? "Isso mesmo. " : "Confira o cálculo. "}</strong>
              {reason}
            </p>
          )}
        </div>
      </section>
    </>
  );
}

type ImageStudy = {
  image: string;
  imageAlt: string;
  title: string;
  caption: string;
  source: { url: string; author: string; license: string };
};
const extraSlides: Partial<Record<PathologyOrganId, ImageStudy>> = {
  kidney: {
    image: "/medicine/histology/commons/renal-corpuscle.jpg",
    imageAlt: "Corpúsculo renal corado por PAS",
    title: "Glomérulo · PAS",
    caption:
      "Procure o novelo de capilares, os vasos de sangue mais finos, e o espaço claro em volta dele. A cor rosa destaca as camadas de apoio do filtro. Foto original, sem alterações.",
    source: {
      url: "https://commons.wikimedia.org/wiki/File:Renal_corpuscle.jpg",
      author: "Ed Uthman",
      license: "CC BY-SA 2.0",
    },
  },
  brain: {
    image: "/medicine/histology/commons/nervous-tissue.jpg",
    imageAlt: "Tecido nervoso em micrografia",
    title: "Tecido nervoso",
    caption:
      "Procure o corpo da célula e os braços que saem dele. É um exemplo de tecido nervoso, e não a região exata do modelo.",
    source: {
      url: "https://commons.wikimedia.org/wiki/File:416_Nervous_Tissue-new.jpg",
      author: "OpenStax College",
      license: "CC BY 3.0",
    },
  },
};
function StudyImage({ visual }: { visual: ImageStudy }) {
  const [zoom, setZoom] = useState(1);
  const [point, setPoint] = useState([50, 50]);
  return (
    <>
      <div
        className="ol-real"
        onPointerDown={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          setPoint([(100 * (e.clientX - box.left)) / box.width, (100 * (e.clientY - box.top)) / box.height]);
          if (zoom === 1) setZoom(2);
        }}
      >
        <img
          src={visual.image}
          alt={visual.imageAlt}
          style={{ transform: "scale(" + zoom + ")", transformOrigin: point[0] + "% " + point[1] + "%" }}
        />
      </div>
      <label>
        Ampliação digital · {zoom}×
        <input
          aria-label="Ampliação digital"
          type="range"
          min="1"
          max="4"
          step=".5"
          value={zoom}
          onChange={(e) => setZoom(+e.target.value)}
        />
      </label>
      <small>Toque para escolher a região ampliada.</small>
      <p>
        {visual.title} · {visual.caption}
      </p>
      <a href={visual.source.url} target="_blank" rel="noreferrer">
        {visual.source.author} · {visual.source.license} <ExternalLink />
      </a>
      {visual.source.author === "Ed Uthman" && (
        <a href="https://creativecommons.org/licenses/by-sa/2.0/" target="_blank" rel="noreferrer">
          Termos de uso da imagem
        </a>
      )}
    </>
  );
}

function Histology({ organ, finish }: Task) {
  const [real, showReal] = useState(false);
  const slide =
    extraSlides[organ] ??
    medicalPathologies.find((p) => p.id === organ)?.visuals.find((v) => v.kind === "histology");
  const { features, tissue, landmark, answer } = organStudies[organ];
  const [selected, pick] = useState(0);
  const [testing, test] = useState(false);
  const [order, shuffle] = useState(() => sequence([0, 1, 2]));
  const [response, respond] = useState<number>();
  const [labels, label] = useState(true);
  function choose(id: number) {
    if (testing) {
      respond(id);
      test(false);
      finish(id === answer);
      label(true);
    }
    pick(id);
  }
  return (
    <>
      <section className="ol-scene">
        {slide && (
          <div className="ol-row ol-switch">
            <button aria-pressed={!real} onClick={() => showReal(false)}>
              Esquema
            </button>
            <button disabled={testing} aria-pressed={real} onClick={() => showReal(true)}>
              Lâmina real
            </button>
          </div>
        )}
        {real && slide ? (
          <>
            <b>{extraSlides[organ] ? "Foto de tecido normal" : "Foto do tecido doente"}</b>
            <StudyImage visual={slide} />
          </>
        ) : (
          <>
            <div className="ol-row">
              <b>Esquema sem escala</b>
              <button disabled={testing} onClick={() => label(!labels)}>
                {labels ? "Ocultar nomes" : "Ver nomes"}
              </button>
            </div>
            <h2>{tissue}</h2>
            <div className="ol-diagram">
              <TissueDrawing organ={organ} />
              {order.map((id, i) => (
                <button
                  key={id}
                  style={{ left: features[id][0] / 5.3 + "%", top: features[id][1] / 3.4 + "%" }}
                  aria-pressed={!testing && id === selected}
                  aria-label={"Ponto " + (i + 1)}
                  onClick={() => choose(id)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <small>
              Desenho de um tecido normal. Toque nos números para ver o que é cada parte.
            </small>
          </>
        )}
      </section>
      <section>
        <b>{testing ? "Encontre no desenho" : "O que é e para que serve"}</b>
        {testing ? (
          <>
            <h2>{landmark}</h2>
            <p>Toque em um dos pontos numerados.</p>
          </>
        ) : (
          <>
            {labels &&
              order.map((id, i) => (
                <button
                  className="ol-item"
                  key={id}
                  aria-pressed={selected === id}
                  onClick={() => {
                    showReal(false);
                    pick(id);
                  }}
                >
                  {i + 1} · {features[id][2]}
                </button>
              ))}
            <h2>{labels ? features[selected][2] : "Ponto " + (order.indexOf(selected) + 1)}</h2>
            <p>{features[selected][3]}</p>
            {response !== undefined && (
              <div className="ol-challenge" role="status">
                {response === answer ? "Acertou. " : "O certo é o ponto " + (order.indexOf(answer) + 1) + ". "}
                {features[answer][2]} · {features[answer][3]}
                <button
                  onClick={() => {
                    showReal(false);
                    pick(answer);
                  }}
                >
                  Ver a resposta no desenho
                </button>
              </div>
            )}
            <button
              className="ol-action"
              onClick={() => {
                showReal(false);
                shuffle(sequence([0, 1, 2]));
                test(true);
                label(false);
                respond(undefined);
              }}
            >
              Identificar sem nomes <ArrowRight />
            </button>
          </>
        )}
      </section>
    </>
  );
}

function Development({ organ, finish }: Task) {
  const { development } = organStudies[organ];
  const [stage, seek] = useState(0);
  const [order, reorder] = useState<number[]>([]);
  const [chosen, setChosen] = useState<number[]>([]);
  const [mistake, setMistake] = useState<number>();
  const [assisted, assist] = useState(false);
  const test = order.length > 0;
  const complete = chosen.length === development.length;
  const [title, body, effect] = development[stage];
  function start() {
    const ids = development.map((_, i) => i);
    const shuffled = sequence(ids);
    reorder(shuffled.every((n, i) => n === i) ? shuffled.reverse() : shuffled);
    setChosen([]);
    setMistake(undefined);
    assist(false);
    seek(0);
  }
  return (
    <>
      <section className="ol-scene">
        <b>
          {test ? "Monte a sequência" : "Linha do tempo"} · {test ? chosen.length : stage + 1}/
          {development.length}
        </b>
        <h2>{test ? "O que vem em seguida?" : title}</h2>
        {test ? (
          order.map((id) => (
            <button
              key={id}
              className="ol-item"
              disabled={chosen.includes(id)}
              aria-pressed={chosen.includes(id)}
              onClick={() => {
                if (id !== chosen.length) {
                  setMistake(id);
                  assist(true);
                  return;
                }
                setMistake(undefined);
                seek(id);
                setChosen([...chosen, id]);
                if (id === development.length - 1) finish(!assisted);
              }}
            >
              {chosen.includes(id) && <Check />}
              {development[id][0]}
            </button>
          ))
        ) : (
          <>
            {development.map(([name], i) => (
              <button className="ol-event" aria-pressed={stage === i} key={name} onClick={() => seek(i)}>
                <em>0{i + 1}</em>
                {name}
              </button>
            ))}
            <input
              type="range"
              aria-label="Marco do desenvolvimento"
              min={0}
              max={development.length - 1}
              value={stage}
              onChange={(e) => seek(+e.target.value)}
            />
          </>
        )}
        <small>Esta ordem é para ajudar a estudar: no embrião, algumas etapas acontecem ao mesmo tempo.</small>
      </section>
      <section>
        <b>{test ? "Sua sequência" : "Como se forma"}</b>
        {test ? (
          <>
            <ol>
              {chosen.map((i) => (
                <li key={i}>{development[i][0]}</li>
              ))}
            </ol>
            {mistake !== undefined && (
              <p role="status">
                Ainda falta uma etapa antes de “{development[mistake][0]}”. {development[chosen.length][1]}
              </p>
            )}
            {complete && <h2>{assisted ? "Sequência concluída com pista" : "Sequência correta"}</h2>}
          </>
        ) : (
          <h2>{title}</h2>
        )}
        {(!test || chosen.length > 0) && (
          <>
            <OrganDevelopment organ={organ} stage={stage} />
            <p>{body}</p>
            <div className="ol-challenge">
              <b>O resultado</b>
              <p>{effect}</p>
            </div>
          </>
        )}
        {test ? (
          <button className="ol-action" onClick={() => reorder([])}>
            Voltar à linha do tempo
          </button>
        ) : (
          <button className="ol-action" onClick={start}>
            Pôr as etapas em ordem <ArrowRight />
          </button>
        )}
      </section>
    </>
  );
}
function Pathology({ organ, finish }: Task) {
  const p = medicalPathologies.find((item) => item.id === organ)!;
  const [position, slide] = useState(50);
  const [mode, setMode] = useState(0);
  const [stage, view] = useState(0);
  const [answer, respond] = useState<number>();
  const [order] = useState(() => sequence(p.question.options.map((_, i) => i)));
  const { clinical, bridge } = organStudies[organ];
  const visual = p.visuals[mode];
  return (
    <>
      <section className="ol-scene">
        <b>Sadio e doente, lado a lado</b>
        <h2>{p.condition}</h2>
        <div className="ol-row">
          {p.visuals.map((v, i) => (
            <button key={v.id} aria-pressed={mode === i} onClick={() => setMode(i)}>
              {["Prancha", "Imagem real"][i]}
            </button>
          ))}
        </div>
        {!mode ? (
          <>
            <div
              className="ol-compare"
              role="img"
              aria-label={p.imageAlt}
              style={{ backgroundImage: "url(" + p.image + ")" }}
            >
              <div
                style={{ backgroundImage: "url(" + p.image + ")", clipPath: "inset(0 0 0 " + position + "%)" }}
              />
              <span style={{ left: position + "%" }} />
            </div>
            <input
              aria-label="Área de referência"
              type="range"
              min="0"
              max="100"
              value={position}
              onChange={(e) => slide(+e.target.value)}
            />
            <div className="ol-row">
              <button onClick={() => slide(100)}>Sadio</button>
              <button onClick={() => slide(50)}>Comparar</button>
              <button onClick={() => slide(0)}>Doente</button>
            </div>
            <p>
              {p.healthy} {p.pathological}
            </p>
            <small>{p.visualLimit}</small>
          </>
        ) : (
          <StudyImage visual={visual} />
        )}
      </section>
      <section>
        <b>Como a doença acontece</b>
        {p.stages.map((s, i) => (
          <button className="ol-item" key={s.label} aria-pressed={i === stage} onClick={() => view(i)}>
            {i + 1} · {s.title}
          </button>
        ))}
        <p>{p.stages[stage].description}</p>
        <details>
          <summary>O que se encontra e os exames</summary>
          <p>{p.findings.join(" · ")}</p>
          <p>{p.tests.join(" · ")}</p>
        </details>
        <div className="ol-challenge">
          <b>Caso simulado</b>
          <p>{clinical}</p>
          <details>
            <summary>Ver a resposta</summary>
            <p>{bridge}</p>
          </details>
        </div>
        <p>{p.question.prompt}</p>
        {order.map((i) => (
          <button
            key={i}
            disabled={answer !== undefined}
            className="ol-item"
            aria-pressed={answer !== undefined && i === p.question.answer}
            onClick={() => {
              respond(i);
              finish(i === p.question.answer);
            }}
          >
            {p.question.options[i]}
          </button>
        ))}
        {answer !== undefined && (
          <p role="status">
            {answer === p.question.answer ? "Isso mesmo. " : "Ainda não. "}
            {p.question.explanation}
          </p>
        )}
      </section>
    </>
  );
}

type Marks = Record<number, boolean>;
function readMarks(key: string): Marks {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "{}");
    return saved && typeof saved === "object" ? saved : {};
  } catch {
    return {};
  }
}

export function OrganLayers({
  organ,
  storageKey,
  location,
  landmarks,
  jump,
}: {
  organ: PathologyOrganId;
  storageKey: string;
  location: string;
  landmarks: string[];
  jump: (i: number) => void;
}) {
  const pathology = medicalPathologies.find((p) => p.id === organ)!;
  const [active, select] = useState<number>();
  const [visited, visit] = useState<number[]>([]);
  const [marks, mark] = useState<Marks>(() => readMarks(storageKey));
  const [savingError, warn] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const study = organStudies[organ];
  const index = active ?? 0;
  useEffect(() => {
    if (active === undefined) return;
    if (!dialog.current?.open) dialog.current?.showModal();
    if (scroll.current) scroll.current.scrollTop = 0;
  }, [active]);
  function open(i: number) {
    visit((prev) => (prev.includes(i) ? prev : [...prev, i]));
    select(i);
  }
  function finish(correct: boolean) {
    const updated = { ...marks, [index]: correct };
    mark(updated);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch {
      warn(true);
    }
  }
  const controls = tabs.map((name, i) => {
    const Icon = icons[i];
    return (
      <button key={name} onClick={() => open(i)} aria-pressed={active === i}>
        <Icon />
        {name}
        {marks[i] === true ? (
          <Check aria-label="Acerto" />
        ) : marks[i] === false ? (
          <span aria-label="Revisar">↺</span>
        ) : null}
      </button>
    );
  });
  return (
    <>
      <div className="ol-launch" aria-label="Camadas integradas">
        {controls}
      </div>
      <dialog
        ref={dialog}
        className="ol-dialog"
        aria-label={"Camadas de estudo · " + pathology.organ}
        onClose={() => {
          select(undefined);
          visit([]);
        }}
      >
        {active !== undefined && (
          <>
            <header>
              <button onClick={() => dialog.current?.close()}>
                <ArrowLeft /> Modelo 3D
              </button>
              <strong>{pathology.organ}</strong>
              <span>{location}</span>
              <button aria-label="Fechar camadas" onClick={() => dialog.current?.close()}>
                <X />
              </button>
            </header>
            <nav aria-label="Disciplinas">{controls}</nav>
            <div className="ol-scroll" ref={scroll}>
              {visited.map((i) => {
                const Content = [Physiology, Histology, Development, Pathology][i];
                return (
                  <div key={i} hidden={i !== index} className="ol-grid">
                    <Content organ={organ} finish={finish} />
                  </div>
                );
              })}
              <div className="ol-return">
                <b>Ver no modelo 3D</b>
                <div>
                  {landmarks.map((name, i) => (
                    <button
                      key={name}
                      aria-pressed={location === name}
                      onClick={() => {
                        dialog.current?.close();
                        jump(i);
                      }}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>
              <footer>
                <a href={study.sources[index] ?? pathology.source.url} target="_blank" rel="noreferrer">
                  Fonte ·{" "}
                  {index === 3
                    ? pathology.source.organization
                    : study.sources[index]?.includes("openstax")
                      ? "OpenStax"
                      : index === 2 && organ === "heart"
                        ? "Embryology.ch"
                        : "NCBI Bookshelf"}{" "}
                  <ExternalLink />
                </a>
                <small>
                  {savingError
                    ? "Não foi possível salvar neste navegador."
                    : Object.values(marks).filter(Boolean).length +
                      "/4 desafios com acerto · Última resposta local"}
                </small>
                {index < 3 ? (
                  <button className="ol-action" onClick={() => open(index + 1)}>
                    {tabs[index + 1]} <ArrowRight />
                  </button>
                ) : (
                  <button className="ol-action" onClick={() => dialog.current?.close()}>
                    Rever em 3D <ArrowRight />
                  </button>
                )}
              </footer>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
