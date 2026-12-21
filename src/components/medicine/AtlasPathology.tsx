import { lazy, Suspense } from "react";
import { ExternalLink, X } from "lucide-react";
import { medicalPathologies, type PathologyOrganId } from "@/lib/medicalPathology";
import { twinNotes } from "./pathologyTwin";

const PathologyCompare = lazy(() => import("./PathologyCompare"));

/**
 * Patologia dentro do atlas 3D: o órgão sadio ao lado do doente, em dois modelos sincronizados,
 * com as etapas da doença e a fonte. Substitui a antiga tela separada de Patologia.
 */
export default function AtlasPathology({ organ, choose, close }: {
  organ: PathologyOrganId;
  choose: (organ: PathologyOrganId) => void;
  close: () => void;
}) {
  const p = medicalPathologies.find((item) => item.id === organ) ?? medicalPathologies[0];
  return (
    <section className="ia-pathology" role="dialog" aria-label={"Patologia · " + p.condition}>
      <div className="ia-line">
        <small>Patologia · {p.organ}</small>
        <button aria-label="Fechar patologia" onClick={close}><X /></button>
      </div>
      <h2>{p.condition}</h2>
      {/* As abas trocam a doença e o órgão do atlas junto. */}
      <nav aria-label="Escolher doença">
        {medicalPathologies.map((item) => (
          <button key={item.id} aria-pressed={item.id === p.id} onClick={() => choose(item.id)}>{item.organ}</button>
        ))}
      </nav>
      <p className="ia-twin-legend">
        <b>No modelo:</b> à esquerda, o órgão sadio; à direita, a mesma peça com a doença. {twinNotes[p.id]} Representação ilustrativa.
      </p>
      <h3>Como acontece</h3>
      <ol>
        {p.stages.map((stage) => (
          <li key={stage.label}><b>{stage.title}.</b> {stage.description}</li>
        ))}
      </ol>
      <h3>O que se encontra</h3>
      <ul>{p.findings.map((item) => <li key={item}>{item}</li>)}</ul>
      <details className="ia-tissue" open>
        <summary>O tecido de perto: sadio e doente</summary>
        <Suspense fallback={<p>Carregando os modelos…</p>}>
          <PathologyCompare key={p.id} pathology={p} />
        </Suspense>
      </details>
      <a href={p.source.url} target="_blank" rel="noreferrer">{p.source.organization} · {p.source.title} <ExternalLink /></a>
    </section>
  );
}
