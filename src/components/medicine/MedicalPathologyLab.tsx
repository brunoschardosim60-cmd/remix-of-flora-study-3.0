import {PathRound} from "./PathRound"
import { lazy, Suspense } from "react";
import type { Specimen } from "./labData";
import type { PathologyOrganId } from "@/lib/medicalPathology";
import { useEffect, useState, type CSSProperties } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  Clipboard,
  ExternalLink,
  Focus,
  Images,
  Microscope,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { medicalPathologies, type MedicalPathology, type PathologyHotspot } from "@/lib/medicalPathology";
import { preloadMedicalImages } from "@/lib/medicineMedia";

const PathologyCompare = lazy(() => import("./PathologyCompare"));
const ReferenceModel = lazy(async () => {
  const [{ LabViewer }, { translateAnatomyName }] = await Promise.all([
    import("./LabViewer"),
    import("./Anatomy3DStudio"),
  ]);
  return {
    default: ({ organ, close }: { organ: Specimen; close: () => void }) => (
      <LabViewer specimen={organ} translate={translateAnatomyName} change={close} backLabel="Patologia" />
    ),
  };
});
const reference: Record<PathologyOrganId, Specimen> = {
  lungs: "lung",
  heart: "heart",
  brain: "brain",
  kidney: "left",
  liver: "liver",
};
const relatedExam:Partial<Record<PathologyOrganId,string>>={heart:"bnp",lungs:"fluxo",liver:"bile",kidney:"rim"}
interface MedicalPathologyLabProps {
  openExam?:(id:string)=>void;
  initialPathologyId?: string;
  onOpenNotebook: (context: { label: string; summary: string; image: string; imageAlt: string }) => void;
  onLearningEvent?: (event: { id: string; label: string; correct: boolean }) => void;
}

type DetailTab = "changes" | "progression" | "practice";

export function MedicalPathologyLab({
  openExam,
  initialPathologyId,
  onOpenNotebook,
  onLearningEvent,
}: MedicalPathologyLabProps) {
  const [activeId, setActiveId] = useState(
    () => medicalPathologies.find((item) => item.id === initialPathologyId)?.id ?? medicalPathologies[0].id,
  );
  const [blind, setBlind] = useState(false);
  const [compare, setCompare] = useState(false);
  const [model, showModel] = useState<Specimen>();
  const [split, setSplit] = useState(50);
  const [stage, setStage] = useState(0);
  const [tab, setTab] = useState<DetailTab>("changes");
  const [visualId, setVisualId] = useState(medicalPathologies[0].visuals[0].id);
  const [hotspotId, setHotspotId] = useState(medicalPathologies[0].hotspots[0].id);
  const [answer, setAnswer] = useState<number | null>(null);
  const pathology = medicalPathologies.find((item) => item.id === activeId) ?? medicalPathologies[0];
  const hotspot = pathology.hotspots.find((item) => item.id === hotspotId) ?? pathology.hotspots[0];
  const activeVisual = pathology.visuals.find((item) => item.id === visualId) ?? pathology.visuals[0];

  useEffect(() => {
    if (initialPathologyId && medicalPathologies.some((item) => item.id === initialPathologyId))
      setActiveId(initialPathologyId as PathologyOrganId);
  }, [initialPathologyId]);

  useEffect(() => {
    setSplit(50);
    setStage(0);
    setTab("changes");
    setVisualId(pathology.visuals[0].id);
    setHotspotId(pathology.hotspots[0].id);
    setAnswer(null);
  }, [pathology]);

  useEffect(() => {
    void preloadMedicalImages([activeVisual.image], "high");
  }, [activeVisual.image]);

  useEffect(() => {
    const pathologyIndex = medicalPathologies.findIndex((item) => item.id === pathology.id);
    const nextPathology = medicalPathologies[(pathologyIndex + 1) % medicalPathologies.length];
    void preloadMedicalImages([pathology.image, nextPathology.image], "high");
  }, [pathology]);

  const copyTransparentImage = async () => {
    try {
      const response = await fetch(activeVisual.image);
      if (!response.ok) throw new Error("Falha ao carregar a imagem");
      const blob = await response.blob();
      if (navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([new ClipboardItem({ [blob.type || "image/png"]: blob })]);
        toast.success(
          activeVisual.kind === "comparison" ? "Imagem sem fundo copiada" : "Imagem clínica copiada",
          {
            description: "Cole no Caderno Flora, Samsung Notes ou outro aplicativo compatível.",
          },
        );
        return;
      }
      downloadImage(blob, pathology, activeVisual.image);
    } catch {
      const response = await fetch(activeVisual.image);
      const blob = await response.blob();
      downloadImage(blob, pathology, activeVisual.image);
    }
  };

  if (blind) return <PathRound record={onLearningEvent} close={()=>setBlind(false)} />;
  return (
    <div className="pathology-page" style={{ "--path-accent": pathology.accent } as CSSProperties}>
      <header className="pathology-heading">
        <div>
          <span>
            <Microscope /> Anatomia comparada · Patologia
          </span>
          <h1>Do tecido saudável à alteração.</h1>
          <p>
            Compare padrões morfológicos, acompanhe a evolução e conecte a imagem ao raciocínio — sem
            transformar uma ilustração em diagnóstico.
          </p>
        </div>
        <aside>
          <ShieldCheck />
          <div>
            <strong>Ambiente educacional protegido</strong>
            <span>Pranchas didáticas e imagens clínicas reais, com licença, fonte e limites explícitos.</span>
          </div>
        </aside>
      </header>

      <div className="study-actions"><button onClick={()=>setBlind(true)}><Microscope /> Investigar cinco casos</button><span>Imagem ampliável · Pistas progressivas · Evolução da lesão</span></div>
      <nav className="pathology-organ-nav" aria-label="Órgãos disponíveis">
        {medicalPathologies.map((item) => (
          <button
            key={item.id}
            className={item.id === pathology.id ? "active" : ""}
            onClick={() => setActiveId(item.id)}
            style={{ "--organ-accent": item.accent } as CSSProperties}
          >
            <span>{item.organ.slice(0, 2).toLocaleUpperCase("pt-BR")}</span>
            <div>
              <small>{item.system}</small>
              <strong>{item.organ}</strong>
              <em>{item.condition}</em>
            </div>
            <ArrowRight />
          </button>
        ))}
      </nav>

      <section className="guided-lab">
        <div className="study-actions">
          {openExam&&relatedExam[pathology.id]&&<button onClick={()=>openExam(relatedExam[pathology.id]!)}>Interpretar laudo do sistema</button>}
          <button onClick={() => showModel(reference[pathology.id])}>Explorar anatomia em 3D</button>
          {pathology.id === "kidney" && <button onClick={() => showModel("right")}>Rim direito em 3D</button>}
          <button aria-expanded={compare} onClick={() => setCompare(!compare)}>
            {compare ? "Fechar comparação" : "Comparar em 3D"}
          </button>
        </div>
        {model && (
          <Suspense fallback={<p>Abrindo o modelo…</p>}>
            <ReferenceModel organ={model} close={() => showModel(undefined)} />
          </Suspense>
        )}
        {compare && (
          <Suspense fallback={<p>Preparando comparação…</p>}>
            <PathologyCompare key={pathology.id} pathology={pathology} />
          </Suspense>
        )}
        <PathExercise key={pathology.id} pathology={pathology} record={onLearningEvent} />
      </section>
      <section className="pathology-studio">
        <div className="pathology-visual-column">
          <header>
            <div>
              <small>{visualKindLabel(activeVisual.kind)}</small>
              <strong>
                {pathology.organ} · {activeVisual.title}
              </strong>
            </div>
            {activeVisual.kind === "comparison" ? (
              <button onClick={() => setSplit(50)}>
                <RotateCcw /> Centralizar
              </button>
            ) : (
              <a
                className="pathology-visual-source"
                href={activeVisual.source.url}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink /> Conferir fonte
              </a>
            )}
          </header>

          {activeVisual.kind === "comparison" ? (
            <div className="pathology-compare" role="img" aria-label={pathology.imageAlt}>
              <div
                className="pathology-image healthy"
                style={{ backgroundImage: `url(${pathology.image})` }}
              />
              <div
                className="pathology-image affected"
                style={{
                  backgroundImage: `url(${pathology.image})`,
                  clipPath: `inset(0 0 0 ${split}%)`,
                }}
              />
              <div className="pathology-image-shade" />
              <div className="pathology-side-label healthy">
                <i />
                <span>
                  <small>REFERÊNCIA</small>
                  <strong>Saudável</strong>
                </span>
              </div>
              <div className="pathology-side-label affected">
                <span>
                  <small>ALTERAÇÃO</small>
                  <strong>{pathology.condition}</strong>
                </span>
                <i />
              </div>
              {pathology.hotspots.map((item, index) => (
                <HotspotButton
                  key={item.id}
                  hotspot={item}
                  index={index}
                  active={item.id === hotspot.id}
                  visible={item.x >= split - 4}
                  onClick={() => {
                    setHotspotId(item.id);
                    setTab("changes");
                  }}
                />
              ))}
              <div className="pathology-divider" style={{ left: `${split}%` }}>
                <span>
                  <Focus />
                </span>
              </div>
              <input
                aria-label="Controlar comparação entre saudável e patológico"
                type="range"
                min="8"
                max="92"
                value={split}
                onInput={(event) => setSplit(Number((event.target as HTMLInputElement).value))}
                onChange={(event) => setSplit(Number(event.target.value))}
              />
            </div>
          ) : (
            <figure className="pathology-clinical-visual">
              <img src={activeVisual.image} alt={activeVisual.imageAlt} loading="eager" decoding="async" />
              <figcaption>
                <span>{visualKindLabel(activeVisual.kind)}</span>
                <p>{activeVisual.caption}</p>
                <small>
                  {activeVisual.source.author} · {activeVisual.source.license}
                </small>
              </figcaption>
            </figure>
          )}

          <nav className="pathology-visual-library" aria-label={`Biblioteca visual de ${pathology.organ}`}>
            <header>
              <Images />
              <span>
                <strong>Biblioteca visual</strong>
                <small>{pathology.visuals.length} visões verificadas</small>
              </span>
            </header>
            <div>
              {pathology.visuals.map((visual) => (
                <button
                  key={visual.id}
                  className={visual.id === activeVisual.id ? "active" : ""}
                  onClick={() => setVisualId(visual.id)}
                >
                  <img src={visual.image} alt="" loading="lazy" decoding="async" />
                  <span>
                    <small>{visualKindLabel(visual.kind)}</small>
                    <strong>{visual.title}</strong>
                  </span>
                </button>
              ))}
            </div>
          </nav>

          <div className="pathology-comparison-copy">
            <article>
              <span>SAUDÁVEL</span>
              <p>{pathology.healthy}</p>
            </article>
            <article>
              <span>ALTERAÇÃO PATOLÓGICA</span>
              <p>{pathology.pathological}</p>
            </article>
          </div>

          <section className="pathology-stage-track">
            <header>
              <div>
                <small>EVOLUÇÃO CONCEITUAL</small>
                <strong>{pathology.stages[stage].title}</strong>
              </div>
              <span>
                Etapa {stage + 1} de {pathology.stages.length}
              </span>
            </header>
            <div>
              {pathology.stages.map((item, index) => (
                <button
                  key={item.title}
                  className={index === stage ? "active" : index < stage ? "done" : ""}
                  onClick={() => {
                    setStage(index);
                    setTab("progression");
                  }}
                >
                  <span>{index < stage ? <Check /> : item.label}</span>
                  <strong>{item.title}</strong>
                </button>
              ))}
            </div>
            <p>{pathology.stages[stage].description}</p>
          </section>
        </div>

        <aside className="pathology-inspector">
          <header>
            <span>ESTRUTURA EM ESTUDO</span>
            <h2>{pathology.organ}</h2>
            <p>{pathology.condition}</p>
          </header>
          <div className="pathology-tabs">
            <button className={tab === "changes" ? "active" : ""} onClick={() => setTab("changes")}>
              Alterações
            </button>
            <button className={tab === "progression" ? "active" : ""} onClick={() => setTab("progression")}>
              Evolução
            </button>
            <button className={tab === "practice" ? "active" : ""} onClick={() => setTab("practice")}>
              Pergunta
            </button>
          </div>

          {tab === "changes" && (
            <div className="pathology-tab-panel">
              <div className="pathology-hotspot-card">
                <span>{String(pathology.hotspots.indexOf(hotspot) + 1).padStart(2, "0")}</span>
                <div>
                  <small>PONTO INTERATIVO</small>
                  <strong>{hotspot.label}</strong>
                  <p>{hotspot.description}</p>
                </div>
              </div>
              <div className="pathology-hotspot-list">
                {pathology.hotspots.map((item, index) => (
                  <button
                    key={item.id}
                    className={item.id === hotspot.id ? "active" : ""}
                    onClick={() => setHotspotId(item.id)}
                  >
                    <b>{index + 1}</b>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
              <InfoGroup title="Fatores e mecanismos" items={pathology.causes} />
              <InfoGroup title="Achados que podem se relacionar" items={pathology.findings} />
              <InfoGroup title="Como se investiga" items={pathology.tests} />
            </div>
          )}

          {tab === "progression" && (
            <div className="pathology-tab-panel progression">
              {pathology.stages.map((item, index) => (
                <button
                  key={item.title}
                  className={index === stage ? "active" : ""}
                  onClick={() => setStage(index)}
                >
                  <span>{item.label}</span>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.description}</p>
                  </div>
                </button>
              ))}
              <aside>
                <AlertTriangle />
                <p>
                  <strong>Não é uma linha inevitável.</strong> Pessoas podem ter causas, ritmos, gravidades e
                  respostas diferentes. Os estágios organizam o estudo, não preveem um indivíduo.
                </p>
              </aside>
            </div>
          )}

          {tab === "practice" && (
            <div className="pathology-tab-panel practice">
              <span>
                <Sparkles /> IDENTIFICAÇÃO ATIVA
              </span>
              <h3>{pathology.question.prompt}</h3>
              <div>
                {pathology.question.options.map((option, index) => {
                  const state =
                    answer === null
                      ? ""
                      : index === pathology.question.answer
                        ? "correct"
                        : index === answer
                          ? "wrong"
                          : "muted";
                  return (
                    <button
                      key={option}
                      className={state}
                      onClick={() => {
                        if (answer !== null) return;
                        setAnswer(index);
                        onLearningEvent?.({
                          id: `pathology:${pathology.id}`,
                          label: `${pathology.organ} · ${pathology.condition}`,
                          correct: index === pathology.question.answer,
                        });
                      }}
                    >
                      <b>{String.fromCharCode(65 + index)}</b>
                      <span>{option}</span>
                      {state === "correct" && <Check />}
                      {state === "wrong" && <X />}
                    </button>
                  );
                })}
              </div>
              {answer !== null && (
                <aside className={answer === pathology.question.answer ? "correct" : "review"}>
                  <Sparkles />
                  <p>
                    <strong>{answer === pathology.question.answer ? "Correto" : "Revise o mecanismo"}</strong>
                    {pathology.question.explanation}
                  </p>
                </aside>
              )}
            </div>
          )}

          <section className="pathology-limit">
            <ShieldCheck />
            <p>
              <strong>Limite visual</strong>
              {pathology.visualLimit}
            </p>
          </section>
          <a className="pathology-source" href={pathology.source.url} target="_blank" rel="noreferrer">
            <BookOpen />
            <span>
              <small>FONTE PRINCIPAL</small>
              <strong>{pathology.source.organization}</strong>
            </span>
            <ExternalLink />
          </a>
          <div className="pathology-actions">
            <button onClick={copyTransparentImage}>
              <Clipboard /> {activeVisual.kind === "comparison" ? "Copiar sem fundo" : "Copiar imagem"}
            </button>
            <button
              onClick={() =>
                onOpenNotebook({
                  label: `${pathology.organ} — ${pathology.condition}`,
                  summary: `${pathology.healthy} Comparação: ${pathology.pathological}`,
                  image: activeVisual.image,
                  imageAlt: activeVisual.imageAlt,
                })
              }
            >
              <BookOpen /> Abrir Caderno
            </button>
          </div>
        </aside>
      </section>
    </div>
  );
}

function HotspotButton({
  hotspot,
  index,
  active,
  visible,
  onClick,
}: {
  hotspot: PathologyHotspot;
  index: number;
  active: boolean;
  visible: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={`pathology-hotspot ${active ? "active" : ""}`}
      style={{
        left: `${hotspot.x}%`,
        top: `${hotspot.y}%`,
        opacity: visible ? 1 : 0.18,
      }}
      onClick={onClick}
      aria-label={`Examinar ${hotspot.label}`}
    >
      <span>{index + 1}</span>
    </button>
  );
}

function InfoGroup({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="pathology-info-group">
      <h4>{title}</h4>
      {items.map((item) => (
        <div key={item}>
          <Check />
          <span>{item}</span>
        </div>
      ))}
    </section>
  );
}

function downloadImage(blob: Blob, pathology: MedicalPathology, imagePath: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  const extension = imagePath.toLocaleLowerCase("pt-BR").endsWith(".jpg") ? "jpg" : "png";
  anchor.download = `flora-${pathology.id}-${pathology.condition.toLocaleLowerCase("pt-BR").replace(/[^a-z0-9]+/g, "-")}.${extension}`;
  anchor.click();
  URL.revokeObjectURL(url);
  toast.success("Imagem baixada", {
    description: "O navegador não permitiu copiar; o arquivo foi salvo para você inserir onde quiser.",
  });
}

function visualKindLabel(kind: MedicalPathology["visuals"][number]["kind"]) {
  if (kind === "histology") return "HISTOLOGIA REAL";
  if (kind === "ultrasound") return "ULTRASSONOGRAFIA REAL";
  if (kind === "gross") return "ANATOMOPATOLOGIA REAL";
  return "PRANCHA COMPARATIVA";
}

function PathExercise({
  pathology,
  record,
}: {
  pathology: MedicalPathology;
  record: MedicalPathologyLabProps["onLearningEvent"];
}) {
  const [choice, mark] = useState<number>();
  const [justification, write] = useState("");
  const [revealed, reveal] = useState(false);
  const [order] = useState(() => {
    const indices = pathology.stages.map((_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const n = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[n]] = [indices[n], indices[i]];
    }
    return indices;
  });
  const [step, next] = useState(0);
  const item = pathology.stages[order[step]];
  return (
    <details>
      <summary>Investigar a evolução de {pathology.condition}</summary>
      <p>
        Etapa {step + 1} de {order.length} · Leia a descrição e identifique o estágio correspondente.
      </p>
      <strong>{item.description}</strong>
      <div className="study-actions">
        {pathology.stages.map((s, i) => (
          <button key={i} disabled={revealed} aria-pressed={choice === i} onClick={() => mark(i)}>
            {s.label} · {s.title}
          </button>
        ))}
      </div>
      <textarea
        disabled={revealed}
        aria-label="Justificativa da etapa"
        placeholder="Qual alteração sustenta sua escolha?"
        maxLength={1600}
        value={justification}
        onChange={(e) => write(e.target.value)}
      />
      {!revealed ? (
        <button
          disabled={choice === undefined || !justification.trim()}
          onClick={() => {
            reveal(true);
            record?.({
              id: "pathology:" + pathology.id + ":stage:" + order[step],
              label: pathology.condition + " · " + item.title,
              correct: choice === order[step],
            });
          }}
        >
          Conferir estágio
        </button>
      ) : (
        <div role="status">
          <b>
            {choice === order[step] ? "Correto" : "Revise a evolução"} · {item.title}
          </b>
          {choice !== order[step] && <p>Sua escolha · {pathology.stages[choice!].description}</p>}
          <p>
            Compare sua justificativa com a descrição do tecido alterado. Apenas a escolha do estágio entra no
            resultado.
          </p>
          <p>{pathology.pathological}</p>
          <p>Achados associados · {pathology.findings.join(" · ")}</p>
          <a href={pathology.source.url} target="_blank" rel="noreferrer">
            {pathology.source.title} ↗
          </a>
          <div>
            <button
              onClick={() => {
                next((step + 1) % order.length);
                mark(undefined);
                write("");
                reveal(false);
              }}
            >
              {step === order.length - 1 ? "Recomeçar" : "Próxima descrição"}
            </button>
          </div>
        </div>
      )}
    </details>
  );
}
