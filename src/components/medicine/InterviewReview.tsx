import { useState } from "react";
import type { AnamnesisCase, AnamnesisQuestion } from "@/lib/anamnesisSimulation";

export function InterviewReview({
  scenario,
  missed,
  asked,
  summary,
}: {
  scenario: AnamnesisCase;
  missed: AnamnesisQuestion[];
  asked: AnamnesisQuestion[];
  summary: string;
}) {
  const [queue, change] = useState(() => [...missed, ...asked.filter((q) => q.value === "poor")]);
  const [input, write] = useState("");
  const [feedback, show] = useState(false);
  const [completed, add] = useState<{ item: AnamnesisQuestion; question: string }[]>([]);
  const [hypothesis, select] = useState("");
  const [reason, explain] = useState<Record<string, { support: string; limit: string }>>({});
  const [revised, revise] = useState(summary);
  const selected = reason[hypothesis] ?? { support: "", limit: "" };
  const q = queue[0];
  const evidence = [
    ...asked.filter((t) => t.value !== "poor"),
    ...completed.map((t) => t.item).filter((t) => t.value === "critical"),
  ];
  function next(again: boolean) {
    if (again) change([...queue.slice(1), q]);
    else {
      add([...completed, { item: q, question: input }]);
      change(queue.slice(1));
    }
    show(false);
    write("");
  }
  return (
    <section className="interview-drill">
      <span className="med-eyebrow">Segunda leitura · Caso fictício</span>
      {q ? (
        <>
          <h3>{q.value === "poor" ? "Reformule a pergunta" : "Recupere uma lacuna da entrevista"}</h3>
          <small>
            {completed.length} de {queue.length + completed.length} revisadas · {q.category}
          </small>
          <p>{q.value === "poor" ? q.text : scenario.openingStatement}</p>
          <label>
            Como você perguntaria sobre esse ponto?
            <textarea
              maxLength={600}
              disabled={feedback}
              value={input}
              onChange={(e) => write(e.target.value)}
              placeholder="Formule a pergunta com suas palavras"
            />
          </label>
          {!feedback ? (
            <button disabled={input.trim().length < 5} onClick={() => show(true)}>
              Comparar com o roteiro
            </button>
          ) : (
            <div aria-live="polite">
              {q.value === "critical" && (
                <>
                  <strong>Pergunta do roteiro</strong>
                  <p>{q.text}</p>
                  <strong>Resposta do paciente fictício</strong>
                  <p>{q.answer}</p>
                </>
              )}
              <p>{q.feedback}</p>
              {q.redFlag && <p>Alerta do caso · {q.redFlag}</p>}
              <button onClick={() => next(true)}>Praticar de novo</button>{" "}
              <button onClick={() => next(false)}>Concluir esta revisão</button>
            </div>
          )}
          <small>Autoavaliação. A nota da entrevista permanece igual.</small>
        </>
      ) : (
        <>
          <h3>Compare as hipóteses do caso</h3>
          {completed.length > 0 && (
            <details>
              <summary>Rever minhas perguntas · {completed.length}</summary>
              {completed.map(({ item, question }) => (
                <div key={item.id}>
                  <strong>{question}</strong>
                  <p>{item.feedback}</p>
                </div>
              ))}
            </details>
          )}
          <p>
            Escolha uma hipótese, relacione uma evidência e registre o que ainda precisa investigar. Compare
            com outra hipótese antes de reescrever a síntese.
          </p>
          <div>
            {scenario.differentials.map((h) => (
              <button key={h} aria-pressed={h === hypothesis} onClick={() => select(h)}>
                {h}
              </button>
            ))}
          </div>
          {hypothesis && (
            <>
              <label>
                Evidência a favor ou contra
                <select
                  value={selected.support}
                  onChange={(e) =>
                    explain({ ...reason, [hypothesis]: { ...selected, support: e.target.value } })
                  }
                >
                  <option value="">Escolha um relato</option>
                  <option>{scenario.openingStatement}</option>
                  {evidence.map((t) => (
                    <option key={t.id}>{t.answer}</option>
                  ))}
                </select>
              </label>
              {selected.support && <blockquote>{selected.support}</blockquote>}
              <label>
                Por que esse relato importa e qual dúvida permanece?
                <textarea
                  value={selected.limit}
                  maxLength={900}
                  onChange={(e) =>
                    explain({ ...reason, [hypothesis]: { ...selected, limit: e.target.value } })
                  }
                />
              </label>
            </>
          )}
          {Object.entries(reason)
            .filter(([, r]) => r.support && r.limit.trim())
            .map(([h, r]) => (
              <details key={h}>
                <summary>{h} · meu raciocínio</summary>
                <p>{r.support}</p>
                <strong>{r.limit}</strong>
              </details>
            ))}
          <label>
            Síntese revisada
            <textarea maxLength={6000} value={revised} onChange={(e) => revise(e.target.value)} />
          </label>
          {revised.trim() && revised !== summary && (
            <details>
              <summary>Conferir com a síntese de referência</summary>
              <p>{scenario.referenceSummary}</p>
            </details>
          )}
          <small>
            As hipóteses vêm do roteiro. O exercício não corrige texto livre e fica disponível até sair do
            caso.
          </small>
        </>
      )}
    </section>
  );
}
