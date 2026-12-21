import { useSearchParams } from "react-router-dom";
import { SystemsExplorer } from "./SystemsExplorer";
import { LabViewer } from "./LabViewer";
import { validSpecimen } from "./labData";
import { ImmersiveAtlas } from "./ImmersiveAtlas";
import { LumenExplorer } from "./LumenExplorer";
import { isRouteId } from "./lumenRoutes";
import { translateAnatomyName } from "./anatomyNames";

/**
 * Explorar 3D. O atlas do corpo inteiro é a tela principal; pela URL ele abre o corpo em ação
 * (`?sistema=`), o percurso por dentro dos órgãos (`?lumen=`) e o laboratório (`?lab=`).
 * `focus` é o nome em português de uma estrutura vinda do atlas 2D, que o atlas 3D seleciona.
 */
export function Anatomy3DStudio({ focus }: { focus?: string }) {
  const [params, setParams] = useSearchParams();
  if (params.has("sistema")) return <SystemsExplorer translate={translateAnatomyName} />;
  const lumen = params.get("lumen");
  if (isRouteId(lumen))
    return <LumenExplorer key={lumen} route={lumen} start={params.get("trecho")} onRoute={(next) => setParams({ lumen: next }, { replace: true })} />;
  const sample = params.get("lab");
  // `orgao` acompanha a régua de zoom: trocar de modelo ou voltar ao atlas mantém o órgão em estudo.
  const zoomOrgan = params.get("orgao");
  const keep = zoomOrgan ? { orgao: zoomOrgan } : {};
  if (validSpecimen(sample))
    return (
      <LabViewer
        key={sample}
        specimen={sample}
        zoomOrgan={zoomOrgan}
        study={params.get("estudo") === "1"}
        onStudy={(next, active) => setParams(active ? { lab: next, estudo: "1", ...keep } : { lab: next, ...keep }, { replace: true })}
        translate={translateAnatomyName}
        change={(next) => setParams(next ? { lab: next, ...keep } : keep, { replace: true })}
      />
    );
  return <ImmersiveAtlas translate={translateAnatomyName} focus={focus} />;
}
