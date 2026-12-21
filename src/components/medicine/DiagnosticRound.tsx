import { useState, useRef } from "react";
import { casesByExam, examSources } from "@/lib/diagnosticCases";
import { ArrowRight, CheckCircle2, RotateCcw, ExternalLink } from "lucide-react";
import "./diagnostic.css";

const stages = ["História", "Laudo", "Reavaliação"];
export function DiagnosticRound({
  initial,
  record,
}: {
  initial: string;
  record?: (event: { id: string; label: string; correct: boolean }) => void;
}) {
  const [index, setIndex] = useState(
    Math.max(
      0,
      casesByExam.findIndex((c) => c.id === initial),
    ),
  );
  const [runs, setRuns] = useState<Record<string, number[]>>({});
  const [stage, setStage] = useState(0);
  const vignette = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const c = casesByExam[index];
  const responses = runs[c.id] ?? [];
  const { prompt, answer: key, options } = c.decisions[stage];
  const selected = responses[stage];
  const answered = selected !== undefined;
  const score = responses.filter((v, i) => v === c.decisions[i].answer).length;
  const done = responses.length === 3;
  const source = examSources["laudo-" + c.id];
  function move(i: number, s: number) {
    setIndex(i);
    setStage(s);
    requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true });
      vignette.current?.scrollIntoView?.({ block: "start" });
    });
  }
  function choose(i: number) {
    if (answered) return;
    setRuns({ ...runs, [c.id]: [...responses, i] });
    record?.({
      id: "semiology:laudo-" + c.id + "-" + stage,
      label: c.test + " · " + stages[stage],
      correct: i === key,
    });
  }
  return (
    <section className="dx-round">
      <header>
        <div>
          <small>SEMIOLOGIA · CASOS FICTÍCIOS</small>
          <h2>Interpretação de exames</h2>
        </div>
        <label>
          Trocar caso
          <select
            value={index}
            onChange={(e) => {
              const n = Number(e.target.value);
              move(n, Math.min(2, runs[casesByExam[n].id]?.length ?? 0));
            }}
          >
            {casesByExam.map((x, i) => (
              <option key={x.id} value={i}>
                {x.system} · {runs[x.id]?.length ?? 0}/3
              </option>
            ))}
          </select>
        </label>
      </header>
      <div className="dx-grid">
        <aside ref={vignette}>
          <small>
            CASO {String(index + 1).padStart(2, "0")} / {String(casesByExam.length).padStart(2, "0")}
          </small>
          <h3>{c.system}</h3>
          <p>{c.story}</p>
          {stage > 0 ? (
            <>
              <strong>Exame físico</strong>
              <p>{c.exam}</p>
              <div className="dx-report">
                <strong>{c.test}</strong>
                {c.result.split(" · ").map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
              <small>Valores e referências simulados para este caso.</small>
            </>
          ) : (
            <p>Responda à primeira pergunta para liberar os achados e o laudo.</p>
          )}
          {stage > 0 && (
            <details>
              <summary>Como ler este exame</summary>
              <p>{c.concept}</p>
            </details>
          )}
        </aside>
        <article>
          <div className="dx-steps">
            {stages.map((s, i) => (
              <button
                key={s}
                disabled={i > responses.length}
                aria-current={i === stage ? "step" : undefined}
                onClick={() => move(index, i)}
              >
                {i + 1} · {s}
              </button>
            ))}
          </div>
          <h3 ref={title} tabIndex={-1}>
            {prompt}
          </h3>
          {options.map(([text, why], i) => (
            <button
              className="dx-choice"
              key={stage + "-" + i}
              disabled={answered}
              data-status={answered ? (key === i ? "correct" : selected === i ? "miss" : "") : undefined}
              onClick={() => choose(i)}
            >
              <b>{String.fromCharCode(65 + i)}</b>
              <span>
                {text}
                {answered && (selected === i || key === i) && (
                  <small>
                    {i === key ? "Correta" : "Sua escolha"} · {why}
                  </small>
                )}
              </span>
              {answered && i === key && <CheckCircle2 size={18} />}
            </button>
          ))}
          <div aria-live="polite">
            {answered && (
              <>
                <details>
                  <summary>Comparar todas as alternativas</summary>
                  {options.map(([, why], i) => (
                    <p key={i}>
                      <b>{String.fromCharCode(65 + i)}</b> · {why}
                    </p>
                  ))}
                </details>
                {stage === 2 && (
                  <div className="dx-summary">
                    <strong>{score} de 3 acertos</strong>
                    <p>
                      {score === 3
                        ? "Você integrou as três etapas."
                        : "Reveja " +
                          stages.filter((_, i) => responses[i] !== c.decisions[i].answer).join(" e ") +
                          ". Use os botões acima para revisar."}
                    </p>
                    <p>{c.limit}</p>
                    <a href={source.url} target="_blank" rel="noreferrer">
                      {source.organization} <ExternalLink size={13} />
                    </a>{" "}
                    {c.support && (
                      <a href={c.support} target="_blank" rel="noreferrer">
                        Leitura complementar ↗
                      </a>
                    )}
                  </div>
                )}
                <div className="dx-actions">
                  {stage === 2 && done && (
                    <button
                      onClick={() => {
                        setRuns({ ...runs, [c.id]: [] });
                        move(index, 0);
                      }}
                    >
                      <RotateCcw size={15} /> Refazer caso
                    </button>
                  )}
                  <button
                    onClick={() => {
                      const next = (index + 1) % casesByExam.length;
                      if (stage < 2) move(index, stage + 1);
                      else move(next, Math.min(2, runs[casesByExam[next].id]?.length ?? 0));
                    }}
                  >
                    {["Abrir laudo", "Reavaliar", "Próximo caso"][stage]} <ArrowRight size={16} />
                  </button>
                </div>
              </>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
