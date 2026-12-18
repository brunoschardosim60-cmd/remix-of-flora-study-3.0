import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, ChevronRight } from "lucide-react";
import { format } from "date-fns";
import { medicineStorage } from "@/lib/medicineStorage";
import { agendaSchema, emptyAgenda } from "@/lib/academicPlan";
import { parseLocalDate, toLocalDateStr } from "@/lib/dateUtils";

export function UpcomingStudy({ userId }: { userId: string }) {
  const [now, refresh] = useState(Date.now);
  useEffect(() => {
    const update = () => refresh(Date.now());
    window.addEventListener("focus", update);
    window.addEventListener("storage", update);
    const timer = setInterval(update, 60000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
      window.removeEventListener("storage", update);
    };
  }, []);
  const parsed = agendaSchema.safeParse(medicineStorage(userId).loadMedicineState("agenda", emptyAgenda));
  if (!parsed.success) return null;
  const agenda = parsed.data;
  const courses = new Map(agenda.courses.filter((c) => c.semester === agenda.semester).map((c) => [c.id, c.name]));
  const next = agenda.entries
    .filter(
      (e) =>
        !e.done && courses.has(e.course) && new Date(e.date + "T" + e.time).getTime() + e.minutes * 60000 > now,
    )
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
  if (!next) return null;
  return (
    <Link
      className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3 hover:border-primary"
      to={"/medicina?atividade=" + next.id}
    >
      <CalendarDays className="shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">
          Medicina · {courses.get(next.course)} · {next.type}
        </p>
        <strong className="block truncate text-sm">{next.title}</strong>
      </div>
      <span className="text-sm">
        {next.date === toLocalDateStr(new Date(now)) ? "Hoje" : format(parseLocalDate(next.date), "dd/MM")} ·{" "}
        {next.time}
      </span>
      <ChevronRight size={16} />
    </Link>
  );
}
