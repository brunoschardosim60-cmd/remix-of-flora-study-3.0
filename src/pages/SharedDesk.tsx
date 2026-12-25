import { lazy, Suspense, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { FloraMenu } from "@/components/FloraMenu";
import { StudyDesk } from "@/components/medicine/StudyDesk";
import { medicineStorage } from "@/lib/medicineStorage";
import { parseMedicineLearningState, medicineCompetencyProgress } from "@/lib/medicineLearning";
import "@/components/medicine/academic.css";
import "@/components/medicine/study.css";
const Cards = lazy(() =>
  import("@/components/medicine/MedicalCards").then((m) => ({ default: m.MedicalCards })),
);
const Chat = lazy(() => import("@/components/FloraChatPanel").then((m) => ({ default: m.FloraChatPanel })));
export default function SharedDesk() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const reviewing = params.has("cartoes");
  const medical = params.get("origem") === "medicina";
  const [draft, setDraft] = useState("");
  if (!user) return null;
  const store = medicineStorage(user.id);
  const weak = medical
    ? medicineCompetencyProgress(parseMedicineLearningState(store.loadMedicineState("learning", null)))
        .filter((c) => c.activities && c.score < 100)
        .sort((a, b) => a.score - b.score)[0]?.label
    : undefined;
  return (
    <main className="touch-page min-h-screen bg-background text-foreground">
      <nav className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b bg-card px-3 py-1.5 text-sm font-medium sm:gap-x-4 sm:px-4">
        <FloraMenu compact />
        <Link className="inline-flex min-h-[44px] items-center" to="/notebooks">
          Meus cadernos
        </Link>
        <Link
          className="inline-flex min-h-[44px] items-center"
          to={
            reviewing
              ? "?" + (medical ? "origem=medicina" : "")
              : "?cartoes=1" + (medical ? "&origem=medicina" : "")
          }
        >
          {reviewing ? "Mesa de estudo" : "Meus cartões"}
        </Link>
        <Link className="ml-auto inline-flex min-h-[44px] items-center" to={medical ? "/medicina" : "/?inicio=geral"}>
          {medical ? "Medicina" : "Painel geral"}
        </Link>
      </nav>
      <div className="mx-auto max-w-7xl px-3 py-3 sm:px-4 sm:py-4">
        {reviewing ? (
          <Suspense fallback={<p>Carregando cartões…</p>}>
            <Cards key={user.id} personal userId={user.id} />
          </Suspense>
        ) : (
          <StudyDesk
            key={user.id}
            userId={user.id}
            level={medical ? store.loadMedicineState("level", "Ciclo básico") : ""}
            weak={weak}
            tutor={setDraft}
          />
        )}
      </div>
      {draft && (
        <Suspense fallback={<p>Preparando conversa…</p>}>
          <Chat
            isOpen
            initialMessage={draft}
            onClose={() => setDraft("")}
            variant={medical ? "medicine" : "default"}
            contextLabel="Mesa de estudo"
          />
        </Suspense>
      )}
    </main>
  );
}
