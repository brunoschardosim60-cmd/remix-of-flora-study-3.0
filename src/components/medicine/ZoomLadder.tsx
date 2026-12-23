import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { organKeys, zoomHref, zoomLevels, zoomOrgans, zoomStep, type OrganKey, type ZoomLevel } from "./zoomPath";
import "./zoom-ladder.css";

/**
 * Régua de zoom compartilhada pelo atlas, pelo Flora Lab e pelo microscópio.
 * As teclas 1 a 5 levam ao nível correspondente quando o foco não está num campo de texto.
 */
export function ZoomLadder({
  current,
  organ,
  tone = "dark",
  compact = false,
  onZoom,
}: {
  current: ZoomLevel;
  organ?: OrganKey;
  tone?: "dark" | "light";
  compact?: boolean;
  onZoom?: (level: ZoomLevel, organ?: OrganKey) => void;
}) {
  const navigate = useNavigate();
  const go = (level: ZoomLevel, next: OrganKey | undefined = organ) => onZoom ? onZoom(level, next) : navigate(zoomHref(level, next));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input:not([type='range']), textarea, select, [contenteditable='true']")) return;
      const index = Number(event.key) - 1;
      const level = zoomLevels[index];
      if (!level || (!onZoom && level.id === current)) return;
      if (level.id !== "corpo" && !organ) return;
      event.preventDefault();
      if (onZoom) onZoom(level.id, organ);
      else navigate(zoomHref(level.id, organ));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, organ, navigate, onZoom]);

  const step = organ ? zoomStep(organ, current) : undefined;
  const scale = zoomLevels.find((l) => l.id === current)?.scale;
  return (
    <nav className="zl" data-tone={tone} data-compact={compact || undefined} aria-label="Régua de zoom">
      <ol>
        {zoomLevels.map((level, i) => {
          const locked = level.id !== "corpo" && !organ;
          return (
            <li key={level.id}>
              <button
                aria-label={level.label}
                aria-current={level.id === current ? "step" : undefined}
                disabled={locked}
                title={locked ? "Escolha um órgão para descer na escala" : `${level.label} · tecla ${i + 1}`}
                onClick={() => go(level.id)}
              >
                <kbd>{i + 1}</kbd>
                <span>{level.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <label className="zl-organ">
        <span>Órgão</span>
        <select
          aria-label="Escolher órgão"
          value={organ ?? ""}
          onChange={(event) => {
            const next = event.target.value as OrganKey;
            go(current === "corpo" ? "orgao" : current, next);
          }}
        >
          {!organ && <option value="">Escolher</option>}
          {organKeys.map((key) => (
            <option key={key} value={key}>
              {zoomOrgans[key].name}
            </option>
          ))}
        </select>
      </label>
      {!compact && (
        <p className="zl-now" aria-live="polite">
          <strong>{step?.label ?? "Corpo inteiro"}</strong>
          {scale && <span>escala de {scale}</span>}
          {step?.general && <em>modelo geral</em>}
        </p>
      )}
    </nav>
  );
}
