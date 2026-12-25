import { useSearchParams } from "react-router-dom";
import { lazy, Suspense } from "react";
import { Rotate3D } from "lucide-react";
import { validSpecimen } from "./labData";
import { ImmersiveAtlas } from "./ImmersiveAtlas";
import { resolveRoute } from "./lumenRoutes";
import { translateAnatomyName } from "./anatomyNames";
import type { atlas3DNotebookContext } from "@/lib/atlas3DActions";

const BloodJourney = lazy(() => import("./BloodJourney").then(m => ({ default: m.BloodJourney })));
const Pregnancy = lazy(() => import("./Pregnancy").then(m => ({ default: m.Pregnancy })));
const LabViewer = lazy(() => import("./LabViewer").then(m => ({ default: m.LabViewer })));
const LumenExplorer = lazy(() => import("./LumenExplorer").then(m => ({ default: m.LumenExplorer })));
const loading = <div className="med-3d-route-loading dark"><Rotate3D /><strong>Carregando o ambiente tridimensional…</strong><span>Preparando iluminação, câmera e estruturas.</span></div>;

/**
 * Explorar 3D. O atlas do corpo inteiro é a tela principal e tem dois modos no mesmo corpo:
 * Explorar e Em movimento (`?sistema=`). Pela URL ele abre ainda a viagem do sangue e a gestação
 * (`?sistema=viagem|gestacao`), o percurso por dentro dos órgãos (`?lumen=`) e o laboratório (`?lab=`).
 * `?estrutura=` é uma estrutura vinda do atlas 2D, que o atlas 3D acha e seleciona.
 */
export function Anatomy3DStudio({ onLearningEvent, onSendToNotebook, onCreateCard }: {
  onLearningEvent?: (event: { id: string; label: string; correct: boolean }) => void;
  onSendToNotebook?: (context: ReturnType<typeof atlas3DNotebookContext>) => void;
  onCreateCard?: (question: string, answer: string) => void;
}) {
  const [params, setParams] = useSearchParams();
  const system = params.get("sistema");
  if (system === "viagem") return <Suspense fallback={loading}><BloodJourney /></Suspense>;
  if (system === "gestacao") return <Suspense fallback={loading}><Pregnancy /></Suspense>;
  const goRoute = (next: string, from?: string) => setParams(from ? { lumen: next, trecho: from } : { lumen: next }, { replace: true });
  // Por dentro. `?viagem=` e os nomes antigos de cada pedaço levam ao trecho certo do caminho inteiro.
  const inside = resolveRoute(params.get("lumen") ?? params.get("viagem"), params.get("trecho"));
  if (inside) return <Suspense fallback={loading}><LumenExplorer key="por-dentro" route={inside.route} start={inside.trecho} onRoute={goRoute} /></Suspense>;
  const sample = params.get("lab");
  const vascularHeart = sample === "heart" && params.get("vista") !== "interna" && params.get("estudo") !== "1";
  // `orgao` acompanha a régua de zoom: trocar de modelo ou voltar ao atlas mantém o órgão em estudo.
  const zoomOrgan = params.get("orgao");
  const keep = zoomOrgan ? { orgao: zoomOrgan } : {};
  if (validSpecimen(sample))
    return (
      <Suspense fallback={loading}><LabViewer
        key={vascularHeart ? "heart-vessels" : sample}
        vascularHeart={vascularHeart}
        specimen={sample}
        zoomOrgan={zoomOrgan}
        study={params.get("estudo") === "1"}
        onStudy={(next, active) => setParams(active ? { lab: next, estudo: "1", ...keep } : { lab: next, ...keep }, { replace: true })}
        translate={translateAnatomyName}
        change={(next) => setParams(next ? { lab: next, ...keep } : keep, { replace: true })}
      /></Suspense>
    );
  return <ImmersiveAtlas translate={translateAnatomyName} onLearningEvent={onLearningEvent} onSendToNotebook={onSendToNotebook} onCreateCard={onCreateCard} />;
}
