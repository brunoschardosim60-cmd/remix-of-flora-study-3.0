import { AttemptReview, recentAnswers, type AnswerRow } from "./AttemptReview";
import { useEffect, useState, useRef } from "react";
import { z } from "zod";
import { Timer, ChevronRight, Check, ArrowLeft, BookOpen } from "lucide-react";
import { medicalQuestions, medicalClinicalCases, medicalSources } from "@/lib/medicineData";
import { medicineStorage } from "@/lib/medicineStorage";
import { toast } from "sonner";

type Item = {
  id: string;
  label: string;
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
  sourceId: string;
  details?: string[];
  reflection?: string;
};
type Result = {
  rows?: AnswerRow[];
  patientId?: string;
  title: string;
  when: number;
  right: number;
  total: number;
  elapsed: number;
  missed: string[];
  missedIds?: string[];
};
type Run = {
  patientId?: string;
  items: Item[];
  title: string;
  start: number;
  deadline: number;
  answers: number[];
  notes: string[];
  flags?: string[];
  index: number;
};

const draftSchema = z.object({
  patientId: z.string().optional(),
  title: z.string(),
  start: z.number(),
  deadline: z.number(),
  items: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        prompt: z.string(),
        options: z.array(z.string()).min(2),
        answer: z.number().int().nonnegative(),
        explanation: z.string(),
        sourceId: z.string(),
        details: z.array(z.string()).optional(),
        reflection: z.string().optional(),
      }),
    )
    .min(1),
  answers: z.array(z.number().int().min(-1)),
  flags: z.array(z.string()).optional(),
  notes: z.array(z.string().max(1600)),
  index: z.number().int().nonnegative(),
});
function resume(key: string, station: boolean): Run | undefined {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return;
    const r = draftSchema.parse(JSON.parse(raw)) as Run;
    if (
      r.items.length !== r.notes.length ||
      r.items.length !== r.answers.length ||
      r.index >= r.items.length ||
      r.deadline <= r.start
    )
      return;
    if (station && !cases.some((c) => c.id === r.patientId)) return;
    if (r.items.every((q, i) => q.answer < q.options.length && r.answers[i] < q.options.length)) return r;
  } catch {
    return;
  }
}
const clock = (s: number) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
const cases = medicalClinicalCases.filter((c) => !c.sensitive);
const systems = [...new Set(medicalQuestions.map((q) => q.system))];
export function PracticeLab({
  userId,
  station,
  level,
  record,
  review,
  tutor,
  cards,
  mode,
}: {
  userId: string;
  station: boolean;
  level?: string;
  /** Troca entre a prova de questões e a prova prática (OSCE), as duas com relógio. */
  mode?: (station: boolean) => void;
  record: (id: string, label: string, correct: boolean) => void;
  review: () => void;
  tutor: (text: string) => void;
  cards: () => void;
}) {
  const store = medicineStorage(userId),
    key = station ? "stations-v1" : "exams-v1";
  const [log, setLog] = useState(() => store.loadMedicineState<Result[]>(key, []));

  const draftKey = "flora.practice." + userId + "." + key;
  const [run, setRun] = useState<Run | undefined>(() => (userId ? resume(draftKey, station) : undefined));
  const [patient, setPatient] = useState(() => cases.find((c) => c.id === run?.patientId) ?? cases[0]);
  const warned = useRef(false);

  const [system, setSystem] = useState("");
  const [count, setCount] = useState(5);
  const [seconds, setSeconds] = useState(60);

  const [result, setResult] = useState<Result>();
  const [now, setNow] = useState(Date.now);
  const submitted = useRef(false);
  const pool = medicalQuestions.filter((q) => !system || system === q.system);
  const size = station ? patient.steps.length : Math.min(count, pool.length);
  const duration = station ? patient.durationMinutes * 60 : seconds * size;
  const progress = recentAnswers(log);
  function begin(retry?: Pick<Result, "missed" | "missedIds">, caseId?: string) {
    const chosen = cases.find((c) => c.id === caseId) ?? patient;
    if (station) setPatient(chosen);
    const retryPool = retry
      ? medicalQuestions.filter((q) =>
          retry.missedIds ? retry.missedIds.includes(q.id) : retry.missed.includes(q.prompt),
        )
      : pool;
    if (retry && !retryPool.length) {
      toast.info("Essas questões já saíram do banco.");
      return;
    }
    const items: Item[] = station
      ? chosen.steps.map((q) => ({
          id: "clinical:" + chosen.id + ":" + q.id,
          label: q.label,
          prompt: q.question,
          options: q.options,
          answer: q.answer,
          explanation: q.explanation,
          sourceId: q.sourceId,
          details: [...q.release, ...(q.data ?? []).map((d) => d.label + " · " + d.value)],
          reflection: q.reflectionPrompt,
        }))
      : retryPool.map((q) => ({ ...q, id: "question:" + q.id, label: q.system }));
    if (!station)
      for (let i = items.length - 1; i > 0; i--) {
        const k = Math.floor(Math.random() * (i + 1));
        [items[i], items[k]] = [items[k], items[i]];
      }
    const start = Date.now();
    const length = station ? chosen.steps.length : retry ? retryPool.length : size;
    submitted.current = false;
    setResult(undefined);
    setNow(start);
    setRun({
      patientId: station ? chosen.id : undefined,
      items: items.slice(0, length),
      title: retry ? "Revisão de erros" : station ? chosen.title : system || "Todos os sistemas",
      start,
      deadline: start + (station ? chosen.durationMinutes * 60 : retry ? length * seconds : duration) * 1000,
      answers: Array(length).fill(-1),
      notes: Array(length).fill(""),
      index: 0,
    });
  }
  const left = run ? Math.max(0, Math.ceil((run.deadline - now) / 1000)) : 0;
  function finish() {
    if (!run || submitted.current) return;
    submitted.current = true;
    const missed: string[] = [];
    run.items.forEach((q, i) => {
      const correct = run.answers[i] === q.answer;
      if (!correct) missed.push(q.prompt);
      record(q.id, station ? run.title + " · " + q.label : q.prompt, correct);
    });
    const when = Date.now();
    const summary = {
      patientId: run.patientId,
      rows: run.items.map((q, i) => ({
        id: q.id,
        label: q.label,
        prompt: q.prompt,
        choice: q.options[run.answers[i]] ?? null,
        correct: run.answers[i] === q.answer,
        expected: q.options[q.answer],
        explanation: q.explanation,
        sourceId: q.sourceId,
        flag: run.flags?.includes(q.id) ?? false,
      })),
      when,
      title: run.title,
      right: run.items.length - missed.length,
      total: run.items.length,
      missedIds: station
        ? undefined
        : run.items.filter((q, i) => run.answers[i] !== q.answer).map((q) => q.id.slice("question:".length)),
      elapsed: Math.min((run.deadline - run.start) / 1000, Math.round((when - run.start) / 1000)),
      missed,
    };
    const next = [summary, ...store.loadMedicineState<Result[]>(key, [])].slice(0, 40);
    if (!store.saveMedicineState(key, next)) toast.error("O resultado ficou disponível apenas nesta sessão.");
    setLog(next);
    setResult(summary);
  }
  const active = !!run && !result;
  useEffect(() => {
    if (!userId) return;
    try {
      if (run && !result) sessionStorage.setItem(draftKey, JSON.stringify(run));
      else sessionStorage.removeItem(draftKey);
    } catch {
      if (!warned.current) {
        warned.current = true;
        toast.error("Não foi possível guardar a tentativa nesta aba.");
      }
    }
  }, [draftKey, userId, run, result]);

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active]);
  useEffect(() => {
    if (active && left === 0) finish();
  });
  const item = run?.items[run.index];
  const heading = station ? "Prova prática (OSCE)" : "Simulado cronometrado";
  return (
    <div className="academic med-study">
      <header className="ac-heading">
        <div>
          <span className="ac-caption">
            {station ? "Caso clínico fictício · etapas com tempo" : "Banco de questões · prova com tempo"}
          </span>
          <h1>{heading}</h1>
          {station && !run && (
            <p className="ac-lead">
              OSCE é uma simulação de prova prática: você recebe um caso fictício em etapas curtas com tempo marcado.
            </p>
          )}
        </div>
        {active && (
          <strong className="ms-clock">
            <Timer />
            {clock(left)}
          </strong>
        )}
      </header>
      {!run && mode && (
        <nav className="ms-modes" aria-label="Tipo de simulado">
          <button aria-pressed={!station} onClick={() => station && mode(false)}>
            <b>Prova de questões</b>
            <small>Escolha o sistema, o número de questões e o tempo</small>
          </button>
          <button aria-pressed={station} onClick={() => !station && mode(true)}>
            <b>Prova prática (OSCE)</b>
            <small>Um caso fictício em etapas, como numa prova prática</small>
          </button>
        </nav>
      )}
      {!run ? (
        <div className="ms-grid">
          <section className="ac-sheet ms-form">
            <h2>{station ? "Escolha a estação" : "Monte sua prova"}</h2>
            {station ? (
              <>
                <label>
                  Caso fictício
                  <select
                    value={patient.id}
                    onChange={(e) => setPatient(cases.find((c) => c.id === e.target.value)!)}
                  >
                    {cases.map((c, i) => (
                      <option value={c.id} key={c.id}>
                        {i + 1} · {c.area} · {c.title}
                      </option>
                    ))}
                  </select>
                </label>
                <p>
                  {patient.setting} · {patient.difficulty}
                </p>
                {level && level !== patient.difficulty && (
                  <p className="ms-level-note">
                    Este caso é voltado para {patient.difficulty} (seu nível atual é {level}). Você pode praticar mesmo assim para conhecer o formato.
                  </p>
                )}
                <p>{patient.focus}</p>
              </>
            ) : (
              <>
                <label>
                  Sistema
                  <select value={system} onChange={(e) => setSystem(e.target.value)}>
                    <option value="">Todos os sistemas</option>
                    {systems.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <div className="ms-row">
                  <fieldset className="ms-chips">
                    <legend>Questões</legend>
                    {[3, 5, 10, 20].map((n) => (
                      <button key={n} aria-pressed={count === n} onClick={() => setCount(n)}>
                        {n}
                      </button>
                    ))}
                  </fieldset>
                  <fieldset className="ms-chips">
                    <legend>Tempo por questão</legend>
                    {[30, 60, 90, 120].map((n) => (
                      <button key={n} aria-pressed={seconds === n} onClick={() => setSeconds(n)}>
                        {n} s
                      </button>
                    ))}
                  </fieldset>
                </div>
              </>
            )}
            <strong className="ms-total">
              <Timer />
              {size} {station ? "etapas" : "questões"} · {clock(duration)} de prova
            </strong>
            <p>
              {station
                ? "Os dados são liberados por etapa. Registre sua justificativa para compará-la com o comentário final. A nota considera apenas as escolhas."
                : "Revise suas respostas antes de finalizar. O gabarito comentado aparece ao fim do tempo ou na entrega."}{" "}
              Itens em branco contam como erro. Você pode voltar nesta aba. O relógio continua correndo.
              Fechar a aba pode apagar a tentativa.
            </p>
            <button className="ac-primary" onClick={() => begin()}>
              {station ? "Iniciar estação" : "Iniciar simulado"}
              <ChevronRight />
            </button>
          </section>
          <aside className="ac-sheet ms-form">
            {progress.rows.length > 0 && (
              <>
                <h2>Progresso por {station ? "etapa" : "questão"}</h2>
                <p>Última resposta de cada item nas tentativas com correção salva.</p>
                <progress
                  aria-label="Itens resolvidos"
                  value={progress.rows.length - progress.open.length}
                  max={progress.rows.length}
                />
                <strong>
                  {progress.rows.length - progress.open.length} de {progress.rows.length} sem pendências
                </strong>
                <p>
                  Erros e omissões · {progress.open.filter((q) => !q.correct).length}
                  <br />
                  Acertos com dúvida · {progress.open.filter((q) => q.correct).length}
                  <br />
                  Erros corrigidos na última resposta · {progress.recovered.length}
                </p>
                {!station && !!progress.open.length && (
                  <button
                    className="ac-primary"
                    onClick={() =>
                      begin({
                        missed: [],
                        missedIds: progress.open.map((q) => q.id.slice("question:".length)),
                      })
                    }
                  >
                    Treinar pendências · {progress.open.length}
                  </button>
                )}
              </>
            )}
            <h2>Histórico local</h2>
            {!log.length && <p>As tentativas concluídas aparecerão aqui.</p>}
            {log.map((r, index) => (
              <details key={r.when}>
                <summary>
                  {r.right}/{r.total} · {r.title}
                  <small>
                    {new Date(r.when).toLocaleString("pt-BR")} · {clock(r.elapsed)}
                  </small>
                </summary>
                {r.rows ? (
                  <AttemptReview rows={r.rows} prior={log.slice(index + 1)} />
                ) : r.missed.length ? (
                  r.missed.map((m, i) => <p key={i}>{m}</p>)
                ) : (
                  <p>Todos os itens corretos</p>
                )}
                {station && r.patientId && cases.some((c) => c.id === r.patientId) && (
                  <button onClick={() => begin(undefined, r.patientId)}>Refazer esta estação</button>
                )}
                {!station && r.missed.length > 0 && (
                  <button onClick={() => begin(r)}>Refazer erros desta prova</button>
                )}
              </details>
            ))}
            <button onClick={review}>
              <BookOpen />
              Caderno de erros
            </button>
          </aside>
        </div>
      ) : result ? (
        <section className="ac-sheet ms-form">
          <span className="ac-caption">
            {left === 0 ? "Tempo encerrado" : "Resultado"} · {clock(result.elapsed)}
          </span>
          <h2>
            {result.right} de {result.total} acertos · {Math.round((result.right / result.total) * 100)}%
          </h2>

          <div className="ms-row">
            {[...new Set(run.items.map((q) => q.label))].map((label) => {
              const group = run.items.filter((q) => q.label === label);
              return (
                <small key={label}>
                  {label} ·{" "}
                  {run.items.filter((q, i) => q.label === label && run.answers[i] === q.answer).length}/
                  {group.length}
                </small>
              );
            })}
          </div>
          {!!result.missed.length && (
            <div className="ms-row">
              {!station && <button onClick={cards}>Estudar erros em cartões</button>}
              <button
                onClick={() =>
                  tutor(
                    "Faça uma prova oral, uma pergunta por vez. Aguarde minha resposta antes de comentar. Use estes itens que errei e indique o que precisa de conferência na fonte.\n" +
                      run.items
                        .filter((q, i) => run.answers[i] !== q.answer)
                        .slice(0, 4)
                        .map((q) => [q.prompt, q.explanation, medicalSources[q.sourceId]?.url].join(" "))
                        .join("\n"),
                  )
                }
              >
                Treinar com a Flora
              </button>
            </div>
          )}
          {result.rows && <AttemptReview rows={result.rows} notes={run.notes} prior={log.slice(1)} />}
          {station && (
            <small>
              O histórico guarda as escolhas e os comentários do caso. As justificativas livres aparecem
              somente nesta entrega.
            </small>
          )}
          <div className="ms-row">
            <button onClick={() => setRun(undefined)}>
              <ArrowLeft />
              Nova tentativa
            </button>
            <button onClick={review}>Revisar erros</button>
          </div>
        </section>
      ) : (
        item && (
          <div className="ms-grid">
            <section className="ac-sheet ms-form">
              <span className="ac-caption">
                {run.index + 1} de {run.items.length} · {item.label}
              </span>
              {item.details?.map((text, i) => (
                <p key={i}>{text}</p>
              ))}
              <h2>{item.prompt}</h2>
              {item.options.map((o, i) => (
                <button
                  className="ms-choice"
                  key={i}
                  aria-pressed={run.answers[run.index] === i}
                  onClick={() => {
                    if (Date.now() >= run.deadline) return finish();
                    setRun({ ...run, answers: run.answers.map((a, j) => (j === run.index ? i : a)) });
                  }}
                >
                  <b>{String.fromCharCode(65 + i)}</b>
                  {o}
                </button>
              ))}
              <button
                aria-pressed={run.flags?.includes(item.id) ?? false}
                onClick={() => {
                  if (Date.now() >= run.deadline) return finish();
                  const flags = run.flags ?? [];
                  setRun({
                    ...run,
                    flags: flags.includes(item.id)
                      ? flags.filter((id) => id !== item.id)
                      : [...flags, item.id],
                  });
                }}
              >
                {run.flags?.includes(item.id) ? "Retirar dúvida" : "Marcar dúvida"}
              </button>
              {station && (
                <label>
                  {item.reflection}
                  <textarea
                    maxLength={1600}
                    value={run.notes[run.index]}
                    placeholder="Registre o raciocínio para a revisão final"
                    onChange={(e) =>
                      setRun({
                        ...run,
                        notes: run.notes.map((a, j) => (j === run.index ? e.target.value : a)),
                      })
                    }
                  />
                </label>
              )}
              <div className="ms-row">
                {!station && run.index > 0 && (
                  <button onClick={() => setRun({ ...run, index: run.index - 1 })}>
                    <ArrowLeft />
                    Anterior
                  </button>
                )}
                {run.index === run.items.length - 1 ? (
                  <button className="ac-primary" onClick={finish}>
                    Finalizar
                    <Check />
                  </button>
                ) : (
                  <button
                    className="ac-primary"
                    disabled={station && run.answers[run.index] < 0}
                    onClick={() => setRun({ ...run, index: run.index + 1 })}
                  >
                    Avançar
                    <ChevronRight />
                  </button>
                )}
              </div>
            </section>
            <aside className="ac-sheet ms-form">
              {station ? (
                <>
                  <h2>{patient.setting}</h2>
                  <p>{patient.patient}</p>
                  {run.items.slice(0, run.index).map((q, i) => (
                    <details key={q.id}>
                      <summary>
                        {q.label} · Etapa {i + 1}
                      </summary>
                      {q.details?.map((line, j) => (
                        <p key={j}>{line}</p>
                      ))}
                      <p>Minha escolha · {q.options[run.answers[i]]}</p>
                      {run.notes[i] && <p>{run.notes[i]}</p>}
                    </details>
                  ))}
                  {patient.triage.map((t) => (
                    <p key={t.label}>
                      {t.label} · {t.value}
                    </p>
                  ))}
                </>
              ) : (
                <>
                  <h2>Folha de respostas</h2>
                  <div className="ms-row">
                    {run.answers.map((ans, i) => (
                      <button
                        key={i}
                        className="ms-number"
                        aria-current={run.index === i}
                        aria-pressed={ans >= 0}
                        onClick={() => setRun({ ...run, index: i })}
                      >
                        {i + 1}
                        {run.flags?.includes(run.items[i].id) ? " ?" : ""}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {!!run.flags?.length && (
                <small>{run.flags.length} com dúvida · A marcação não afeta a nota.</small>
              )}
              <p>
                {run.answers.filter((a) => a >= 0).length} de {run.items.length} respondidas
              </p>
            </aside>
          </div>
        )
      )}
    </div>
  );
}
