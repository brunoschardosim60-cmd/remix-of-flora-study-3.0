import { useState, useEffect } from "react";
import { ArrowUp, Check, Plus, Trash2, ListOrdered } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { StudyTopic } from "@/lib/studyData";
import { toLocalDateStr } from "@/lib/dateUtils";
import { toast } from "sonner";
type Slot = { id: string; minutes: number; done: boolean };
type Plan = { date: string; slots: Slot[] };
export function rankTopics(topics: StudyTopic[], today: string) {
  return topics
    .map((topic) => {
      const due = topic.revisions
        .filter((r) => !r.completed && r.scheduledDate && r.scheduledDate <= today)
        .map((r) => r.scheduledDate!)
        .sort();
      const score = topic.quizLastScore;
      const weak = score != null && score < 70;
      const difficulty = topic.rating > 0 && topic.rating <= 2;
      const reason = [
        due.length
          ? due[0] < today
            ? "Revisão atrasada desde " + due[0].split("-").reverse().join("/")
            : "Revisão de hoje"
          : "",
        weak ? score + "% no último quiz" : "",
        difficulty ? "Dificuldade indicada" : "",
      ]
        .filter(Boolean)
        .join(" · ");
      return {
        topic,
        reason: reason || "Prática livre",
        priority: (due.length ? (due[0] < today ? 4 : 3) : 0) + (weak ? 1 : 0) + (difficulty ? 0.5 : 0),
        due: due[0] || "",
      };
    })
    .sort(
      (a, b) =>
        b.priority - a.priority ||
        a.due.localeCompare(b.due) ||
        a.topic.tema.localeCompare(b.topic.tema, "pt-BR"),
    );
}
export function suggestPlan(topics: StudyTopic[], today: string, minutes: number): Slot[] {
  const ranked = rankTopics(topics, today);
  const n = Math.min(ranked.length, Math.ceil(minutes / 25));
  return ranked.slice(0, n).map(({ topic }, i) => ({
    id: topic.id,
    done: false,
    minutes: Math.floor(minutes / n) + (i < minutes % n ? 1 : 0),
  }));
}
function read(key: string, date: string): Slot[] {
  try {
    const plan: Plan = JSON.parse(localStorage.getItem(key) ?? "null");
    if (
      plan?.date === date &&
      Array.isArray(plan.slots) &&
      plan.slots.every(
        (x) =>
          typeof x.id === "string" &&
          Number.isInteger(x.minutes) &&
          x.minutes >= 1 &&
          x.minutes <= 180 &&
          typeof x.done === "boolean",
      )
    )
      return plan.slots;
  } catch {}
  return [];
}
export function useDayPlan(user: string, topics: StudyTopic[]) {
  const [date, setDate] = useState(() => toLocalDateStr(new Date()));
  const key = "flora.dayplan.v1." + user;
  const [state, set] = useState(() => ({ key, date, slots: read(key, date) }));
  useEffect(() => {
    const sync = () => {
      const today = toLocalDateStr(new Date());
      setDate(today);
      set({ key, date: today, slots: read(key, today) });
    };
    const change = (e: StorageEvent) => {
      if (e.key === key) sync();
    };
    const interval = setInterval(() => {
      if (toLocalDateStr(new Date()) !== date) sync();
    }, 30000);
    window.addEventListener("storage", change);
    return () => {
      clearInterval(interval);
      window.removeEventListener("storage", change);
    };
  }, [date, key]);
  const byId = new Map(topics.map((t) => [t.id, t]));
  const slots = (state.key === key && state.date === date ? state.slots : read(key, date)).filter((s) =>
    byId.has(s.id),
  );
  function save(next: Slot[]) {
    set({ key, date, slots: next });
    try {
      localStorage.setItem(key, JSON.stringify({ date, slots: next }));
    } catch {
      toast.error("Plano disponível só nesta página.");
    }
  }
  const next = slots.find((s) => !s.done);
  return { slots, save, next, topic: next ? byId.get(next.id) : undefined, topics, date };
}
export function DayPlan({
  plan,
  choose,
  create,
}: {
  plan: ReturnType<typeof useDayPlan>;
  choose: () => void;
  create: () => void;
}) {
  const { slots, save, topics, date, next } = plan;
  const [open, show] = useState(false),
    [query, search] = useState(""),
    [minutes, setMinutes] = useState(45);
  const ranked = open ? rankTopics(topics, date) : [];
  const available = ranked.filter(
    ({ topic: t }) =>
      !slots.some((s) => s.id === t.id) &&
      (t.tema + " " + t.materia).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const total = slots.reduce((a, s) => a + (s.done ? 0 : s.minutes), 0);
  return (
    <Dialog open={open} onOpenChange={show}>
      <DialogTrigger asChild>
        <button className="day-plan-trigger">
          <ListOrdered size={16} />{" "}
          {slots.length
            ? "Plano · " + slots.filter((s) => s.done).length + "/" + slots.length
            : "Planejar o dia"}
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Plano de hoje</DialogTitle>
          <DialogDescription>
            Priorize revisões atrasadas e dificuldades. Os blocos ficam neste navegador até o fim do dia.
          </DialogDescription>
        </DialogHeader>
        {slots.length > 0 ? (
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <strong>{total ? total + " min planejados em aberto" : "Plano concluído"}</strong>
              <span>
                {slots.filter((s) => s.done).length} de {slots.length} blocos
              </span>
            </div>
            {slots.map((slot, i) => {
              const row = ranked.find((r) => r.topic.id === slot.id);
              if (!row) return null;
              const change = (patch: Partial<Slot>) =>
                save(slots.map((s) => (s === slot ? { ...s, ...patch } : s)));
              return (
                <div key={slot.id} className="rounded-xl border p-3 space-y-2">
                  <div className="flex items-center gap-3">
                    <Button
                      size="icon"
                      variant={slot.done ? "default" : "outline"}
                      className="shrink-0"
                      aria-pressed={slot.done}
                      aria-label={(slot.done ? "Reabrir " : "Concluir ") + row.topic.tema}
                      onClick={() => change({ done: !slot.done })}
                    >
                      {slot.done ? <Check /> : i + 1}
                    </Button>
                    <div className="min-w-0">
                      <strong className="block break-words">{row.topic.tema}</strong>
                      <small>
                        {row.topic.materia} · {row.reason}
                      </small>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      className="rounded-md border bg-background p-1 text-sm"
                      aria-label={"Duração de " + row.topic.tema}
                      value={slot.minutes}
                      onChange={(e) => change({ minutes: +e.target.value })}
                    >
                      {[...new Set([slot.minutes, 5, 10, 15, 20, 25, 30, 45, 60, 90])]
                        .sort((a, b) => a - b)
                        .map((m) => (
                          <option key={m} value={m}>
                            {m} min
                          </option>
                        ))}
                    </select>
                    {!slot.done && slot !== next && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => save([slot, ...slots.filter((s) => s !== slot)])}
                      >
                        <ArrowUp />
                        Priorizar
                      </Button>
                    )}
                    <Button
                      className="ml-auto"
                      size="icon"
                      variant="ghost"
                      aria-label={"Remover " + row.topic.tema}
                      onClick={() => save(slots.filter((s) => s !== slot))}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              );
            })}
            <small>
              Concluir um bloco só atualiza esta lista. O cronômetro registra o tempo real e as revisões
              mantêm suas datas.
            </small>
            {next && (
              <Button
                className="w-full"
                onClick={() => {
                  show(false);
                  choose();
                }}
              >
                Estudar próximo tema
              </Button>
            )}
          </div>
        ) : topics.length > 0 ? (
          <div className="flex items-center gap-3 flex-wrap">
            <select
              className="rounded-md border bg-background p-2"
              aria-label="Tempo disponível"
              value={minutes}
              onChange={(e) => setMinutes(+e.target.value)}
            >
              {[15, 30, 45, 60, 90, 120].map((m) => (
                <option key={m} value={m}>
                  {m} min
                </option>
              ))}
            </select>
            <Button onClick={() => save(suggestPlan(topics, date, minutes))}>Sugerir sequência</Button>
          </div>
        ) : (
          <p>Adicione um tema para montar sua sequência de estudo.</p>
        )}
        {topics.length > slots.length && (
          <>
            <input
              type="search"
              aria-label="Procurar tema ou matéria"
              placeholder="Procurar tema ou matéria"
              value={query}
              onChange={(e) => search(e.target.value)}
              className="w-full rounded-lg border bg-background p-2"
            />
            <div className="max-h-48 overflow-y-auto">
              {available.map(({ topic: t, reason }) => (
                <button
                  key={t.id}
                  className="flex w-full items-center gap-3 border-b p-2 text-left hover:bg-muted"
                  onClick={() => {
                    save([...slots, { id: t.id, minutes: 25, done: false }]);
                    search("");
                  }}
                >
                  <Plus size={16} />
                  <span>
                    {t.tema}
                    <small className="block text-muted-foreground">
                      {t.materia} · {reason}
                    </small>
                  </span>
                </button>
              ))}
              {!available.length && <p>Nenhum tema encontrado.</p>}
            </div>
          </>
        )}
        <Button
          variant="outline"
          onClick={() => {
            show(false);
            create();
          }}
        >
          Criar tema
        </Button>
      </DialogContent>
    </Dialog>
  );
}
