import { useEffect, useState, useRef } from "react";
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
  title: string;
  when: number;
  right: number;
  total: number;
  elapsed: number;
  missed: string[];
  missedIds?: string[];
};
type Run = {
  items: Item[];
  title: string;
  start: number;
  deadline: number;
  answers: number[];
  notes: string[];
  index: number;
};
const clock = (s: number) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
const cases = medicalClinicalCases.filter((c) => !c.sensitive);
const systems = [...new Set(medicalQuestions.map((q) => q.system))];
export function PracticeLab({
  userId,
  station,
  record,
  review,
}: {
  userId: string;
  station: boolean;
  record: (id: string, label: string, correct: boolean) => void;
  review: () => void;
}) {
  const store = medicineStorage(userId),
    key = station ? "stations-v1" : "exams-v1";
  const [log, setLog] = useState(() => store.loadMedicineState<Result[]>(key, []));
  const [patient, setPatient] = useState(cases[0]);
  const [system, setSystem] = useState("");
  const [count, setCount] = useState(5);
  const [seconds, setSeconds] = useState(60);
  const [run, setRun] = useState<Run>();
  const [result, setResult] = useState<Result>();
  const [now, setNow] = useState(Date.now);
  const submitted = useRef(false);
  const pool = medicalQuestions.filter((q) => !system || system === q.system);
  const size = station ? patient.steps.length : Math.min(count, pool.length);
  const duration = station ? patient.durationMinutes * 60 : seconds * size;
  function begin(retry?: Result) {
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
      ? patient.steps.map((q) => ({
          id: "clinical:" + patient.id + ":" + q.id,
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
    const length = retry ? retryPool.length : size;
    submitted.current = false;
    setResult(undefined);
    setNow(start);
    setRun({
      items: items.slice(0, length),
      title: retry ? "Revisão de erros" : station ? patient.title : system || "Todos os sistemas",
      start,
      deadline: start + (retry ? length * seconds : duration) * 1000,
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
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active]);
  useEffect(() => {
    if (active && left === 0) finish();
  });
  const item = run?.items[run.index];
  const heading = station ? "Estação OSCE" : "Simulado cronometrado";
  return (
    <div className="academic med-study">
      <header className="ac-heading">
        <div>
          <span className="ac-caption">
            {station ? "Hospital virtual · Caso fictício" : "Residência · Banco de questões"}
          </span>
          <h1>{heading}</h1>
        </div>
        {active && (
          <strong className="ms-clock">
            <Timer />
            {clock(left)}
          </strong>
        )}
      </header>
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
                  <label>
                    Questões
                    <select value={count} onChange={(e) => setCount(+e.target.value)}>
                      {[3, 5, 10, 20].map((n) => (
                        <option value={n} key={n}>
                          Até {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Tempo por questão
                    <select value={seconds} onChange={(e) => setSeconds(+e.target.value)}>
                      {[30, 60, 90, 120].map((n) => (
                        <option value={n} key={n}>
                          {n} s
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </>
            )}
            <strong>
              {size} {station ? "etapas" : "questões"} · {clock(duration)} de duração
            </strong>
            <p>
              {station
                ? "Os dados são liberados por etapa. Registre sua justificativa para compará-la com o comentário final. A nota considera apenas as escolhas."
                : "Revise suas respostas antes de finalizar. O gabarito comentado aparece ao fim do tempo ou na entrega."}{" "}
              Itens em branco contam como erro. Sair da página descarta a tentativa em andamento.
            </p>
            <button className="ac-primary" onClick={() => begin()}>
              {station ? "Iniciar estação" : "Iniciar simulado"}
              <ChevronRight />
            </button>
          </section>
          <aside className="ac-sheet ms-form">
            <h2>Histórico local</h2>
            {!log.length && <p>As tentativas concluídas aparecerão aqui.</p>}
            {log.map((r) => (
              <details key={r.when}>
                <summary>
                  {r.right}/{r.total} · {r.title}
                  <small>
                    {new Date(r.when).toLocaleString("pt-BR")} · {clock(r.elapsed)}
                  </small>
                </summary>
                {r.missed.length ? r.missed.map((m, i) => <p key={i}>{m}</p>) : <p>Todos os itens corretos</p>}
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
          {run.items.map((q, i) => (
            <details key={q.id} open={run.answers[i] !== q.answer}>
              <summary>
                {run.answers[i] === q.answer ? "Acerto" : "Revisar"} · {q.prompt}
              </summary>
              <p>Sua escolha — {q.options[run.answers[i]] ?? "Em branco"}</p>
              {run.notes[i] && <p>Sua justificativa — {run.notes[i]}</p>}
              <strong>{q.options[q.answer]}</strong>
              <p>{q.explanation}</p>
              {medicalSources[q.sourceId] && (
                <a href={medicalSources[q.sourceId].url} target="_blank" rel="noreferrer">
                  {medicalSources[q.sourceId].title}
                </a>
              )}
            </details>
          ))}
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
              {station && (
                <label>
                  {item.reflection}
                  <textarea
                    maxLength={1600}
                    value={run.notes[run.index]}
                    placeholder="Registre o raciocínio para a revisão final"
                    onChange={(e) =>
                      setRun({ ...run, notes: run.notes.map((a, j) => (j === run.index ? e.target.value : a)) })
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
                      </button>
                    ))}
                  </div>
                </>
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
