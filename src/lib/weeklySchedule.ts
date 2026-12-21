import type { WeeklySlot } from "@/lib/studyData";

/** Domingo é 0 no Date; aqui a semana começa na segunda (0). */
export const dayIndex = (date: Date) => (date.getDay() + 6) % 7;
export const minutes = (horario: string) => {
  const [h, m] = horario.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

/**
 * Bloco de agora e o próximo, no dia de hoje: um bloco vai do seu horário até o horário seguinte da grade
 * (ou uma hora, se for o último).
 */
export function nowAndNext(slots: WeeklySlot[], date: Date) {
  const horarios = [...new Set(slots.map((s) => s.horario))].sort();
  const today = dayIndex(date);
  const now = date.getHours() * 60 + date.getMinutes();
  let current: WeeklySlot | undefined;
  let next: WeeklySlot | undefined;
  horarios.forEach((h, i) => {
    const start = minutes(h);
    const end = i + 1 < horarios.length ? minutes(horarios[i + 1]) : start + 60;
    const slot = slots.find((s) => s.dia === today && s.horario === h && s.materia);
    if (!slot) return;
    if (start <= now && now < end) current = slot;
    else if (start > now && !next) next = slot;
  });
  return { current, next };
}

