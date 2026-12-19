import { useState } from "react";
const sections = [
  ["subjective", "S · Subjetivo", "Relato, cronologia e contexto"],
  ["objective", "O · Objetivo", "Observações e medidas do exame"],
  ["assessment", "A · Avaliação", "Síntese, problemas e hipóteses com grau de incerteza"],
  ["plan", "P · Plano", "Segurança, comunicação e reavaliação"],
] as const;
export function CaseRecord({
  quotes = [],
  measurements = [],
  onSynthesis,
}: {
  quotes?: string[];
  measurements?: string[];
  onSynthesis?: (text: string) => void;
}) {
  const [record, set] = useState({ subjective: "", objective: "", assessment: "", plan: "" });
  const [review, show] = useState(false);
  const missing = sections.filter(([k]) => record[k].trim().length < 20);
  function update(key: keyof typeof record, text: string) {
    set((old) => ({ ...old, [key]: text }));
    show(false);
  }
  return (
    <div className="sem-soap-form case-soap">
      {sections.map(([key, name, help]) => (
        <div key={key}>
          <label>
            <span>{name}</span>
            <textarea value={record[key]} onChange={(e) => update(key, e.target.value)} placeholder={help} />
          </label>
          {(key === "subjective" ? quotes : key === "objective" ? measurements : []).map((item, i) => (
            <button
              type="button"
              key={i}
              disabled={record[key].includes(item)}
              onClick={() => update(key, [record[key], item].filter(Boolean).join("\n"))}
            >
              + {item}
            </button>
          ))}
        </div>
      ))}
      <button disabled={!!missing.length} onClick={() => show(true)}>
        Revisar meu registro
      </button>
      {!!missing.length && (
        <small>
          Escreva ao menos 20 caracteres em cada bloco. Faltam {missing.map(([, name]) => name[0]).join(", ")}
          .
        </small>
      )}
      {review && (
        <div role="status">
          <strong>Quatro blocos preenchidos</strong>
          <p>
            Confira se as medidas ficaram em O, se a avaliação reconhece incertezas e se o plano inclui
            reavaliação. A conferência automática cobre apenas o preenchimento.
          </p>
          {onSynthesis && (
            <button
              onClick={() => onSynthesis(sections.map(([k, name]) => name + "\n" + record[k]).join("\n\n"))}
            >
              Acrescentar à síntese
            </button>
          )}
        </div>
      )}
    </div>
  );
}
