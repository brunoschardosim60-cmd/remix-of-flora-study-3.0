import { useSearchParams } from "react-router-dom";
import { BloodJourney } from "./BloodJourney";
import { Pregnancy } from "./Pregnancy";
import { LabViewer } from "./LabViewer";
import { validSpecimen } from "./labData";
import { ImmersiveAtlas } from "./ImmersiveAtlas";
import { LumenExplorer } from "./LumenExplorer";
import { isRouteId } from "./lumenRoutes";
import { isJourneyId, journeys, legRoute } from "./lumenJourneys";
import { translateAnatomyName } from "./anatomyNames";

/**
 * Explorar 3D. O atlas do corpo inteiro é a tela principal e tem dois modos no mesmo corpo:
 * Explorar e Em movimento (`?sistema=`). Pela URL ele abre ainda a viagem do sangue e a gestação
 * (`?sistema=viagem|gestacao`), o percurso por dentro dos órgãos (`?lumen=`) e o laboratório (`?lab=`).
 * `focus` é o nome em português de uma estrutura vinda do atlas 2D, que o atlas 3D seleciona.
 */
export function Anatomy3DStudio({ focus }: { focus?: string }) {
  const [params, setParams] = useSearchParams();
  const system = params.get("sistema");
  if (system === "viagem") return <BloodJourney />;
  if (system === "gestacao") return <Pregnancy />;
  const lumen = params.get("lumen");
  const goRoute = (next: string, from?: string) => setParams(from ? { lumen: next, trecho: from } : { lumen: next }, { replace: true });
  // Viagem completa: um caminho só, feito de trajetos em ordem. A tela é a mesma do começo ao fim.
  const trip = params.get("viagem");
  if (isJourneyId(trip)) {
    const legs = journeys[trip].legs;
    const index = Math.min(legs.length - 1, Math.max(0, (Number(params.get("etapa")) || 1) - 1));
    const leg = legs[index];
    // `alt=1` é o endereço antigo da uretra feminina.
    const via = params.get("via") ?? (params.get("alt") === "1" ? leg.variants?.[0] : undefined);
    return (
      <LumenExplorer key={trip} route={legRoute(leg, via)} start={leg.from} reverse={leg.reverse} journey={{ id: trip, leg: index, via }} onRoute={goRoute} />
    );
  }
  if (isRouteId(lumen)) return <LumenExplorer key="trajeto" route={lumen} start={params.get("trecho")} onRoute={goRoute} />;
  const sample = params.get("lab");
  const vascularHeart = sample === "heart" && params.get("vista") !== "interna" && params.get("estudo") !== "1";
  // `orgao` acompanha a régua de zoom: trocar de modelo ou voltar ao atlas mantém o órgão em estudo.
  const zoomOrgan = params.get("orgao");
  const keep = zoomOrgan ? { orgao: zoomOrgan } : {};
  if (validSpecimen(sample))
    return (
      <LabViewer
        key={vascularHeart ? "heart-vessels" : sample}
        vascularHeart={vascularHeart}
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
