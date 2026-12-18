import { lazy, Suspense, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { FloraMenu } from "@/components/FloraMenu";
import { StudyDesk } from "@/components/medicine/StudyDesk";
import { medicineStorage } from "@/lib/medicineStorage";
import { parseMedicineLearningState, medicineCompetencyProgress } from "@/lib/medicineLearning";
import "@/components/medicine/academic.css";
import "@/components/medicine/study.css";
const Chat = lazy(() => import("@/components/FloraChatPanel").then((m) => ({ default: m.FloraChatPanel })));
export default function SharedDesk() {
  const { user } = useAuth();
  const [params] = useSearchParams();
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
    <main className="min-h-screen bg-background text-foreground">
      <nav className="flex items-center gap-4 border-b bg-card px-4 py-3 text-sm font-medium">
        <FloraMenu compact />
        <Link to="/notebooks">Meus cadernos</Link>
        <Link className="ml-auto" to={medical ? "/medicina" : "/?inicio=geral"}>
          {medical ? "Medicina" : "Painel geral"}
        </Link>
      </nav>
      <div className="mx-auto max-w-7xl px-4 py-6">
        <StudyDesk
          key={user.id}
          userId={user.id}
          level={medical ? store.loadMedicineState("level", "Ciclo básico") : ""}
          weak={weak}
          tutor={setDraft}
        />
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
