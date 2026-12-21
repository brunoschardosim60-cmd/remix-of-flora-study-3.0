import { useEffect, useRef, useState, type ReactNode } from "react";
import { WeeklySlot, Subject, ALL_SUBJECTS, SUBJECT_COLORS } from "@/lib/studyData";
import { Check, Trash2, Plus, Clock, BookOpen, ArrowLeftRight, Paintbrush, Eraser, RotateCcw, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useIsMobile } from "@/hooks/use-mobile";
import { dayIndex, nowAndNext } from "@/lib/weeklySchedule";
import { toast } from "sonner";

const DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
const DIAS_SHORT = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

const DEFAULT_HORARIOS = [
  "07:00", "08:00", "09:00", "10:00", "11:00",
  "13:00", "14:00", "15:00", "16:00",
  "18:00", "19:00", "20:00", "21:00",
];

type Brush = Subject | "apagar" | null;

interface WeeklyScheduleProps {
  slots: WeeklySlot[];
  onChange: (slots: WeeklySlot[]) => void;
  subjects?: Subject[];
}

export function WeeklySchedule({ slots, onChange, subjects }: WeeklyScheduleProps) {
  const subjectOptions = subjects && subjects.length ? subjects : ALL_SUBJECTS;
  const isMobile = useIsMobile();
  const [clock, setClock] = useState(() => new Date());
  const today = dayIndex(clock);
  const [mobileDay, setMobileDay] = useState(today);
  const [editingSlot, setEditingSlot] = useState<string | null>(null);
  const [showAddRow, setShowAddRow] = useState(false);
  const [newHorario, setNewHorario] = useState("");
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [flashIds, setFlashIds] = useState<string[]>([]);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Pincel: escolhe uma matéria e preenche vários horários seguidos (clicando ou passando o mouse com o botão apertado).
  const [brush, setBrush] = useState<Brush>(null);
  const painting = useRef(false);
  const latest = useRef(slots);
  latest.current = slots;

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    const stop = () => { painting.current = false; };
    window.addEventListener("pointerup", stop);
    return () => window.removeEventListener("pointerup", stop);
  }, []);
  useEffect(() => {
    if (!brush) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setBrush(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [brush]);

  const horarios = [...new Set(slots.map((s) => s.horario))].sort();
  const getSlot = (horario: string, dia: number) => slots.find((s) => s.horario === horario && s.dia === dia);

  const updateSlot = (id: string, updates: Partial<WeeklySlot>) => {
    onChange(slots.map((s) => (s.id === id ? { ...s, ...updates } : s)));
  };
  const clearSlot = (id: string) => {
    onChange(slots.map((s) => (s.id === id ? { ...s, materia: null, descricao: "", concluido: false } : s)));
  };
  const toggleConcluido = (id: string) => {
    onChange(slots.map((s) => (s.id === id ? { ...s, concluido: !s.concluido } : s)));
  };

  const paint = (slot: WeeklySlot) => {
    if (!brush) return;
    const current = latest.current;
    const target = current.find((s) => s.id === slot.id);
    if (!target) return;
    if (brush === "apagar") {
      if (!target.materia) return;
      const next = current.map((s) => (s.id === slot.id ? { ...s, materia: null, descricao: "", concluido: false } : s));
      latest.current = next;
      onChange(next);
      return;
    }
    if (target.materia === brush) return;
    const next = current.map((s) => (s.id === slot.id ? { ...s, materia: brush, descricao: target.materia ? "" : s.descricao, concluido: false } : s));
    latest.current = next;
    onChange(next);
  };

  // Arrastar e soltar: troca o conteúdo (matéria, descrição e concluído) entre dois horários.
  const swapSlots = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    const src = slots.find((s) => s.id === sourceId);
    const tgt = slots.find((s) => s.id === targetId);
    if (!src || !tgt) return;
    const prevSlots = slots;
    onChange(
      slots.map((s) => {
        if (s.id === sourceId) return { ...s, materia: tgt.materia, descricao: tgt.descricao, concluido: tgt.concluido };
        if (s.id === targetId) return { ...s, materia: src.materia, descricao: src.descricao, concluido: src.concluido };
        return s;
      }),
    );
    setFlashIds([sourceId, targetId]);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlashIds([]), 480);
    toast(!tgt.materia ? "Atividade movida" : "Atividades trocadas", {
      action: { label: "Desfazer", onClick: () => onChange(prevSlots) },
      duration: 5000,
    });
  };

  const addHorario = () => {
    const time = newHorario.trim();
    if (!time || horarios.includes(time)) return;
    const newSlots: WeeklySlot[] = DIAS.map((_, dia) => ({
      id: `slot-${Date.now()}-${dia}`,
      dia,
      horario: time,
      materia: null,
      descricao: "",
      concluido: false,
    }));
    onChange([...slots, ...newSlots]);
    setNewHorario("");
    setShowAddRow(false);
  };
  const removeHorario = (horario: string) => {
    const prevSlots = slots;
    onChange(slots.filter((s) => s.horario !== horario));
    toast(`Horário das ${horario} removido`, { action: { label: "Desfazer", onClick: () => onChange(prevSlots) }, duration: 5000 });
  };

  // Números da semana
  const filledSlots = slots.filter((s) => s.materia);
  const completedSlots = filledSlots.filter((s) => s.concluido);
  const completionPct = filledSlots.length > 0 ? Math.round((completedSlots.length / filledSlots.length) * 100) : 0;
  const subjectHours = Object.entries(
    filledSlots.reduce<Partial<Record<Subject, number>>>((acc, s) => {
      if (s.materia) acc[s.materia] = (acc[s.materia] || 0) + 1;
      return acc;
    }, {}),
  ).sort(([, a], [, b]) => (b ?? 0) - (a ?? 0)) as [Subject, number][];
  const totalHoras = filledSlots.length;

  const newWeek = () => {
    const prevSlots = slots;
    onChange(slots.map((s) => (s.concluido ? { ...s, concluido: false } : s)));
    toast("Nova semana: as marcações de feito foram zeradas, o plano continua.", {
      action: { label: "Desfazer", onClick: () => onChange(prevSlots) },
      duration: 6000,
    });
  };

  const todaySlots = horarios.map((h) => getSlot(h, today)).filter((s): s is WeeklySlot => !!s?.materia);
  const todayDone = todaySlots.filter((s) => s.concluido).length;
  const { current, next } = nowAndNext(slots, clock);
  const availableHorarios = DEFAULT_HORARIOS.filter((h) => !horarios.includes(h));

  /** Uma célula da grade (usada na tabela e na visão de um dia no celular). */
  const renderCell = (slot: WeeklySlot, dia: number, horario: string): ReactNode => {
    const isEditing = editingSlot === slot.id && !brush;
    const isDragSource = draggingId === slot.id;
    const isDragTarget = dragOverId === slot.id && draggingId && draggingId !== slot.id;
    const isFlashing = flashIds.includes(slot.id);
    const isNow = current?.id === slot.id;

    if (isEditing) {
      return (
        <div className="space-y-1.5 p-1">
          <select
            value={slot.materia || ""}
            onChange={(e) => updateSlot(slot.id, { materia: (e.target.value || null) as Subject | null })}
            aria-label={`Matéria de ${DIAS[dia]} às ${horario}`}
            className="w-full text-xs px-2 py-1.5 rounded-lg bg-muted border border-border focus:ring-2 focus:ring-primary/30 outline-none"
          >
            <option value="">— Matéria —</option>
            {subjectOptions.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <input
            type="text"
            value={slot.descricao}
            onChange={(e) => updateSlot(slot.id, { descricao: e.target.value })}
            placeholder="O que estudar (ex.: funções)"
            aria-label={`Descrição de ${DIAS[dia]} às ${horario}`}
            className="w-full text-xs px-2 py-1.5 rounded-lg bg-muted border border-border focus:ring-2 focus:ring-primary/30 outline-none"
          />
          <div className="flex gap-1">
            <button
              onClick={() => setEditingSlot(null)}
              className="text-xs text-primary font-semibold px-2 py-1 rounded-md hover:bg-primary/10 transition-colors"
            >
              OK
            </button>
            <button
              onClick={() => { clearSlot(slot.id); setEditingSlot(null); }}
              className="text-xs text-muted-foreground px-2 py-1 rounded-md hover:bg-muted transition-colors"
            >
              Limpar
            </button>
          </div>
        </div>
      );
    }

    const label = brush
      ? brush === "apagar"
        ? `Apagar ${DIAS[dia]} às ${horario}`
        : `Colocar ${brush} em ${DIAS[dia]} às ${horario}`
      : slot.materia
        ? `${slot.materia}${slot.descricao ? " — " + slot.descricao : ""}, ${DIAS[dia]} às ${horario}${slot.concluido ? ", concluído" : ""}. Clique para editar, arraste para trocar.`
        : `Horário vazio, ${DIAS[dia]} às ${horario}. Clique para adicionar matéria.`;

    return (
      <div
        draggable={!!slot.materia && !brush}
        role="button"
        tabIndex={0}
        aria-label={label}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (brush) paint(slot);
            else setEditingSlot(slot.id);
          }
        }}
        onPointerDown={(e) => {
          if (!brush || (e.button ?? 0) !== 0) return;
          e.preventDefault();
          painting.current = true;
          paint(slot);
        }}
        onPointerEnter={() => { if (brush && painting.current) paint(slot); }}
        onDragStart={(e) => {
          if (!slot.materia || brush) return;
          setDraggingId(slot.id);
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", slot.id);
        }}
        onDragEnd={() => { setDraggingId(null); setDragOverId(null); }}
        onDragEnter={(e) => {
          if (!draggingId || draggingId === slot.id) return;
          e.preventDefault();
          if (dragOverId !== slot.id) setDragOverId(slot.id);
        }}
        onDragOver={(e) => {
          if (!draggingId || draggingId === slot.id) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
        }}
        onDrop={(e) => {
          e.preventDefault();
          const sourceId = e.dataTransfer.getData("text/plain") || draggingId;
          if (sourceId) swapSlots(sourceId, slot.id);
          setDraggingId(null);
          setDragOverId(null);
        }}
        onClick={() => { if (!brush) setEditingSlot(slot.id); }}
        className={`p-2 rounded-lg min-h-[52px] flex flex-col gap-1 relative group outline-none select-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 focus-visible:ring-offset-background
          ${brush ? (brush === "apagar" ? "cursor-cell hover:ring-2 hover:ring-destructive/60" : "cursor-cell hover:ring-2 hover:ring-primary/60") : "cursor-pointer"}
          ${slot.materia
            ? `${SUBJECT_COLORS[slot.materia]} bg-opacity-15 ${brush ? "" : "cursor-grab active:cursor-grabbing"} ${slot.concluido ? "ring-1 ring-secondary/25 opacity-75" : ""}`
            : "bg-muted/20 border border-dashed border-border/50"}
          ${isNow ? "ring-2 ring-amber-400 ring-offset-1 ring-offset-background" : ""}
          ${isDragSource ? "opacity-60" : ""}
          ${isDragTarget ? "ring-2 ring-primary" : ""}
          ${isFlashing ? "animate-swap-pop" : ""}`}
      >
        {isNow && (
          <span className="absolute -top-2 left-1.5 z-20 rounded-full bg-amber-400 px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-amber-950 shadow">
            agora
          </span>
        )}
        {isDragTarget && (
          <div className="absolute -top-2 -left-2 z-20 flex items-center gap-0.5 rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold text-primary-foreground shadow-md">
            <ArrowLeftRight className="w-2.5 h-2.5" />
            trocar
          </div>
        )}

        {slot.materia && !brush && (
          <div className="absolute top-0.5 right-0.5 flex gap-0.5 transition-all z-10">
            <button
              onClick={(e) => { e.stopPropagation(); toggleConcluido(slot.id); }}
              className={`h-4 w-4 rounded-full inline-flex items-center justify-center transition-colors ${slot.concluido ? "bg-secondary/40 text-secondary-foreground/80" : "bg-background/70 text-muted-foreground border border-border hover:bg-secondary/30 hover:text-secondary-foreground"}`}
              title={slot.concluido ? "Desmarcar" : "Concluir"}
              aria-label={slot.concluido ? "Desmarcar como concluído" : "Marcar como concluído"}
            >
              <Check className="w-2.5 h-2.5" strokeWidth={2.5} />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); clearSlot(slot.id); }}
              className="p-1 rounded-md hover:bg-muted text-muted-foreground transition-all opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
              title="Limpar"
              aria-label="Limpar esta atividade"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}

        {slot.materia ? (
          <>
            <div className="flex items-center gap-1 pr-5">
              <span className={`text-[10px] font-bold uppercase tracking-wider text-primary-foreground ${slot.concluido ? "line-through decoration-2" : ""}`}>
                {slot.materia}
              </span>
            </div>
            {slot.descricao && (
              <span className="text-[10px] text-primary-foreground/80 truncate leading-tight">{slot.descricao}</span>
            )}
          </>
        ) : (
          <span className="text-[10px] text-muted-foreground/50 text-center m-auto">+</span>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Hoje: o que está planejado, o bloco de agora e o próximo */}
      <section className="glass-card rounded-xl p-4 space-y-3" aria-label="Hoje">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sun className="w-4 h-4 text-amber-500" />
            <span className="font-heading font-semibold text-sm">Hoje, {DIAS[today].toLowerCase()}</span>
          </div>
          {todaySlots.length > 0 && (
            <span className="text-xs font-medium text-muted-foreground">
              {todayDone} de {todaySlots.length} feitos
            </span>
          )}
        </div>
        {todaySlots.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Nada planejado para hoje. Use o pincel abaixo para colocar matérias nos horários.
          </p>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">
              {current
                ? <>Agora: <b className="text-foreground">{current.materia}</b>{current.descricao ? ` — ${current.descricao}` : ""}.</>
                : next
                  ? <>Próximo: <b className="text-foreground">{next.materia}</b> às {next.horario}.</>
                  : todayDone === todaySlots.length
                    ? "Tudo feito por hoje."
                    : "Os horários de hoje já passaram; marque o que você fez."}
            </p>
            <ol className="flex flex-wrap gap-1.5">
              {todaySlots.map((s) => (
                <li key={s.id}>
                  <button
                    onClick={() => toggleConcluido(s.id)}
                    aria-pressed={s.concluido}
                    aria-label={`${s.horario} ${s.materia}${s.concluido ? ", feito" : ""}. Marcar como ${s.concluido ? "não feito" : "feito"}`}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors
                      ${s.concluido ? "border-secondary/40 bg-secondary/15 text-muted-foreground line-through" : "border-border bg-background/60 hover:border-primary/50"}
                      ${current?.id === s.id ? "ring-2 ring-amber-400" : ""}`}
                  >
                    <span className={`h-2 w-2 rounded-full ${SUBJECT_COLORS[s.materia!]}`} />
                    <span className="tabular-nums text-muted-foreground">{s.horario}</span>
                    {s.materia}
                    {s.concluido && <Check className="w-3 h-3" />}
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>

      {/* Semana: progresso e horas por matéria */}
      <section className="glass-card rounded-xl p-4 space-y-3" aria-label="Progresso da semana">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-primary" />
            <span className="font-heading font-semibold text-sm">Progresso da semana</span>
          </div>
          <span className="text-xs font-medium text-muted-foreground">
            {completedSlots.length}/{filledSlots.length} atividades · ~{totalHoras}h
          </span>
        </div>
        <Progress value={completionPct} className="h-2" />
        {subjectHours.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <span className="text-[11px] font-semibold text-foreground">Horas por matéria</span>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted" role="img" aria-label={`Horas por matéria: ${subjectHours.map(([s, h]) => `${s} ${h}h`).join(", ")}`}>
              {subjectHours.map(([subject, hours]) => (
                <span key={subject} className={`${SUBJECT_COLORS[subject]} h-full`} style={{ width: `${(hours / totalHoras) * 100}%` }} />
              ))}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {subjectHours.map(([subject, hours]) => (
                <span key={subject} className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <span className={`h-2 w-2 rounded-full ${SUBJECT_COLORS[subject]}`} />
                  {subject} <b className="font-semibold text-foreground">{hours}h</b>
                </span>
              ))}
            </div>
          </div>
        )}
        {completedSlots.length > 0 && (
          <button
            onClick={newWeek}
            className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-primary transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Começar nova semana (zera os feitos, mantém o plano)
          </button>
        )}
      </section>

      {/* Pincel */}
      <section className="glass-card rounded-xl p-3 space-y-2" aria-label="Preencher rápido">
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-foreground">
            <Paintbrush className="w-3.5 h-3.5 text-primary" />
            Pincel
          </span>
          {subjectOptions.map((s) => (
            <button
              key={s}
              onClick={() => setBrush(brush === s ? null : s)}
              aria-pressed={brush === s}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors
                ${brush === s ? "border-primary bg-primary/15 text-foreground" : "border-border text-muted-foreground hover:text-foreground"}`}
            >
              <span className={`h-2 w-2 rounded-full ${SUBJECT_COLORS[s]}`} />
              {s}
            </button>
          ))}
          <button
            onClick={() => setBrush(brush === "apagar" ? null : "apagar")}
            aria-pressed={brush === "apagar"}
            className={`flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors
              ${brush === "apagar" ? "border-destructive bg-destructive/10 text-destructive" : "border-border text-muted-foreground hover:text-foreground"}`}
          >
            <Eraser className="w-3 h-3" />
            Apagar
          </button>
        </div>
        <p className="text-[11px] text-muted-foreground" aria-live="polite">
          {brush
            ? <>{brush === "apagar" ? "Clique nos horários para apagar." : <>Clique nos horários (ou passe com o botão apertado) para colocar <b className="text-foreground">{brush}</b>.</>}{" "}
                <button onClick={() => setBrush(null)} className="font-semibold text-primary hover:underline">Parar</button> (ou Esc).</>
            : "Escolha uma matéria para preencher vários horários de uma vez. Sem pincel, clique num horário para editar ou arraste para trocar."}
        </p>
      </section>

      {isMobile ? (
        // Celular: um dia por vez, em lista, em vez da tabela larga.
        <section className="glass-card rounded-xl p-3 space-y-3" aria-label="Grade do dia">
          <div className="grid grid-cols-7 gap-1" role="tablist" aria-label="Dia da semana">
            {DIAS_SHORT.map((d, i) => {
              const count = slots.filter((s) => s.dia === i && s.materia).length;
              return (
                <button
                  key={d}
                  role="tab"
                  aria-selected={mobileDay === i}
                  aria-label={DIAS[i]}
                  onClick={() => setMobileDay(i)}
                  className={`flex flex-col items-center rounded-lg py-1.5 text-[11px] font-semibold transition-colors
                    ${mobileDay === i ? "bg-primary text-primary-foreground" : i === today ? "bg-amber-400/20 text-foreground" : "bg-muted/40 text-muted-foreground"}`}
                >
                  {d}
                  <span className="text-[9px] font-normal opacity-80">{count ? `${count}h` : "·"}</span>
                </button>
              );
            })}
          </div>
          <ul className="space-y-1.5">
            {horarios.map((horario) => {
              const slot = getSlot(horario, mobileDay);
              return (
                <li key={horario} className="grid grid-cols-[52px_1fr] items-center gap-2">
                  <span className="text-xs font-medium tabular-nums text-foreground">{horario}</span>
                  {slot ? renderCell(slot, mobileDay, horario) : <span />}
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <div className="glass-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="p-3 font-heading font-semibold text-left w-[100px]">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                      Horário
                    </div>
                  </th>
                  {DIAS.map((dia, i) => {
                    const count = slots.filter((s) => s.dia === i && s.materia).length;
                    return (
                      <th key={dia} className={`p-3 font-heading font-semibold text-center ${i === today ? "bg-amber-400/10" : ""}`}>
                        <div className="flex flex-col items-center">
                          <span>{dia}{i === today && <span className="ml-1 text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">hoje</span>}</span>
                          <span className="text-[10px] font-normal text-muted-foreground">{count ? `${count}h` : "—"}</span>
                        </div>
                      </th>
                    );
                  })}
                  <th className="p-2 w-[40px]" />
                </tr>
              </thead>
              <tbody>
                {horarios.map((horario) => {
                  const rowSlots = DIAS.map((_, dia) => getSlot(horario, dia)).filter(Boolean);
                  const rowFilled = rowSlots.filter((s) => s?.materia);
                  const rowDone = rowFilled.filter((s) => s?.concluido);
                  return (
                    <tr key={horario} className="border-b border-border/50 group/row">
                      <td className="p-3">
                        <div className="flex flex-col">
                          <span className="font-medium text-foreground">{horario}</span>
                          {rowFilled.length > 0 && (
                            <span className="text-[10px] text-muted-foreground">{rowDone.length}/{rowFilled.length} ✓</span>
                          )}
                        </div>
                      </td>
                      {DIAS.map((_, dia) => {
                        const slot = getSlot(horario, dia);
                        return (
                          <td key={dia} className={`p-1.5 ${dia === today ? "bg-amber-400/5" : ""}`}>
                            {slot ? renderCell(slot, dia, horario) : null}
                          </td>
                        );
                      })}
                      <td className="p-1">
                        <button
                          onClick={() => removeHorario(horario)}
                          className="p-1 rounded-md text-muted-foreground/30 hover:text-destructive hover:bg-destructive/10 transition-all opacity-0 group-hover/row:opacity-100 focus:opacity-100"
                          title="Remover horário"
                          aria-label={`Remover linha do horário ${horario}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Adicionar horário */}
      <div className="glass-card rounded-xl p-3">
        {showAddRow ? (
          <div className="flex items-center gap-2 flex-wrap">
            {availableHorarios.length > 0 ? (
              <select
                value={newHorario}
                onChange={(e) => setNewHorario(e.target.value)}
                aria-label="Novo horário"
                className="text-xs px-3 py-1.5 rounded-lg bg-muted border border-border focus:ring-2 focus:ring-primary/30 outline-none"
              >
                <option value="">Escolher horário</option>
                {availableHorarios.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            ) : (
              <input
                type="time"
                value={newHorario}
                onChange={(e) => setNewHorario(e.target.value)}
                aria-label="Novo horário"
                className="text-xs px-3 py-1.5 rounded-lg bg-muted border border-border"
              />
            )}
            <Button size="sm" variant="default" onClick={addHorario} disabled={!newHorario} className="text-xs h-7 gap-1">
              <Plus className="w-3 h-3" /> Adicionar
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setShowAddRow(false); setNewHorario(""); }} className="text-xs h-7">
              Cancelar
            </Button>
          </div>
        ) : (
          <button
            onClick={() => setShowAddRow(true)}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar horário
          </button>
        )}
      </div>
    </div>
  );
}
