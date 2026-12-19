import { useState } from "react";
import { medicalSources } from "@/lib/medicineData";
export type AnswerRow = {
  id: string;
  label: string;
  prompt: string;
  choice: string | null;
  expected: string;
  correct: boolean;
  flag: boolean;
  explanation: string;
  sourceId: string;
};
export type Archive = { rows?: AnswerRow[]; when: number; patientId?: string };
export function recentAnswers(log: Archive[]) {
  const latest = new Map<string, AnswerRow>(),
    previous = new Map<string, AnswerRow>();
  for (const entry of log) {
    for (const row of entry.rows ?? []) {
      if (!latest.has(row.id)) latest.set(row.id, row);
      else if (!previous.has(row.id)) previous.set(row.id, row);
    }
  }
  const rows = [...latest.values()];
  return {
    rows,
    open: rows.filter((q) => !q.correct || q.flag),
    recovered: rows.filter((q) => q.correct && !q.flag && previous.get(q.id)?.correct === false),
  };
}
export function AttemptReview({
  rows,
  notes,
  prior = [],
}: {
  rows: AnswerRow[];
  notes?: string[];
  prior?: Archive[];
}) {
  const [filter, set] = useState("all");
  const last = new Map(recentAnswers(prior).rows.map((q) => [q.id, q]));
  const filters = [
    ["all", "Tudo", () => true],
    ["wrong", "Erros", (q: AnswerRow) => !q.correct && q.choice !== null],
    ["blank", "Em branco", (q: AnswerRow) => q.choice === null],
    ["flag", "Dúvidas", (q: AnswerRow) => q.flag],
    ["right", "Acertos", (q: AnswerRow) => q.correct],
  ] as const;
  const current = filters.find((f) => f[0] === filter) ?? filters[0];
  return (
    <div className="attempt-review">
      <div className="ms-row" role="group" aria-label="Filtrar correção">
        {filters.map(([id, name, test]) => (
          <button key={id} aria-pressed={filter === id} onClick={() => set(id)}>
            {name} · {rows.filter(test).length}
          </button>
        ))}
      </div>
      {!rows.some(current[2]) && <p>Nenhum item neste filtro.</p>}
      {rows.map((q, i) => {
        if (!current[2](q)) return null;
        const previous = last.get(q.id);
        const source = medicalSources[q.sourceId];
        return (
          <details key={q.id + filter} open={filter !== "all" || !q.correct || q.flag}>
            <summary>
              {i + 1}. {q.choice === null ? "Em branco" : q.correct ? "Acerto" : "Revisar"}
              {q.flag ? " · Dúvida" : ""} · {q.prompt}
            </summary>
            <small>
              {q.label}
              {previous &&
                (previous.correct
                  ? q.correct
                    ? " · Acerto mantido"
                    : " · Acertou na tentativa anterior"
                  : q.correct
                    ? " · Erro corrigido"
                    : " · Ainda em revisão")}
            </small>
            <p>Sua escolha · {q.choice ?? "Em branco"}</p>
            {notes?.[i] && <p>Sua justificativa · {notes[i]}</p>}
            <strong>Resposta de referência · {q.expected}</strong>
            <p>{q.explanation}</p>
            {source && (
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.title} ↗
              </a>
            )}
          </details>
        );
      })}
    </div>
  );
}
