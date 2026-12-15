import { z } from "zod";
import { addDays, differenceInCalendarDays, startOfWeek } from "date-fns";
import { parseLocalDate, toLocalDateStr } from "./dateUtils";

const text = z.string().trim().min(1).max(90);
const semester = z.number().int().min(1).max(12);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => toLocalDateStr(parseLocalDate(v)) === v);
export const courseSchema = z.object({
  id: z.string().uuid(), name: text, semester, difficulty: z.enum(["Leve", "Média", "Alta"]),
});
export const entrySchema = z.object({
  id: z.string().uuid(), course: z.string().uuid(), title: text, module: z.string().trim().max(80),
  type: z.enum(["Estudo", "Aula", "Prova", "Compromisso"]), date,
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), minutes: z.number().int().min(5).max(720),
  done: z.boolean(),
});
export const agendaSchema = z.object({
  version: z.literal(1), semester, courses: z.array(courseSchema).max(300), entries: z.array(entrySchema).max(5000),
}).refine(a => {
  const ids = new Set(a.courses.map(c => c.id));
  return ids.size === a.courses.length && new Set(a.entries.map(e => e.id)).size === a.entries.length
    && a.entries.every(e => ids.has(e.course));
});
export type Agenda = z.infer<typeof agendaSchema>;
export type Course = Agenda["courses"][number];
export type Entry = Agenda["entries"][number];
export const emptyAgenda: Agenda = { version: 1, semester: 1, courses: [], entries: [] };

export function weekDates(day: string) {
  const monday = startOfWeek(parseLocalDate(day), { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, i) => toLocalDateStr(addDays(monday, i)));
}

export function weeklyMinutes(days: string[], rows: { start_at: string; duration_ms: number }[]) {
  return days.map(day => rows.reduce((sum, row) =>
    toLocalDateStr(new Date(row.start_at)) === day && row.duration_ms > 0 ? sum + row.duration_ms / 60000 : sum, 0));
}

export function dailyPlan(agenda: Agenda, today: string, hours: number, studied: number, pending: number) {
  const courses = agenda.courses.filter(c => c.semester === agenda.semester);
  const entries = agenda.entries.filter(e => courses.some(c => c.id === e.course))
    .sort((a,b) => (a.date + a.time).localeCompare(b.date + b.time));
  const upcoming = entries.filter(e => !e.done && e.type === "Prova" && e.date >= today);
  const daysLeft = 7 - weekDates(today).indexOf(today);
  const remaining = Math.max(0, hours * 60 - studied);
  const todayEntries = entries.filter(e => e.date === today && !e.done);
  const occupied = todayEntries.reduce((sum,e) => sum + e.minutes, 0);
  const reviewMinutes = Math.min(20, pending * 5, Math.ceil(remaining / daysLeft));
  const budget = Math.max(0, Math.ceil(remaining / daysLeft) - occupied - reviewMinutes);
  // Surface one feasible catch-up block. Never move an exam or duplicate an entry.
  const priority = (e: Entry) => {
    const exam = upcoming.find(x => x.course === e.course);
    const days = exam ? differenceInCalendarDays(parseLocalDate(exam.date), parseLocalDate(today)) : 99;
    return Math.max(0, 8 - days) + ["Leve","Média","Alta"].indexOf(courses.find(c => c.id === e.course)!.difficulty);
  };
  const backlog = entries.filter(e => e.date < today && e.type === "Estudo" && !e.done);
  const catchUp = backlog.filter(e => e.minutes <= budget).sort((a,b) => priority(b) - priority(a))[0];
  return { entries, courses, upcoming, catchUp, budget, backlog, reviewMinutes, remaining };
}

export const tutorModes = {
  "Professora particular": "Ensine em etapas e confira minha compreensão a cada etapa.",
  "Revisão para prova": "Faça uma revisão de alto rendimento com questões comentadas e aponte lacunas.",
  "Método socrático": "Faça uma pergunta por vez. Espere minha tentativa antes de oferecer pistas.",
  "Raciocínio clínico": "Simule um caso fictício por etapas sem antecipar o diagnóstico. Discuta hipóteses ao final.",
  "Explicação aprofundada": "Relacione mecanismos, consequências e limites da evidência.",
  "Explicação simplificada": "Comece pelos conceitos essenciais e defina os termos técnicos.",
  "Prova oral": "Faça uma pergunta por vez e aguarde. Avalie a justificativa e indique o que revisar.",
};

export function tutorPrompt(mode: keyof typeof tutorModes, topic: string, level: string, term: number, weak?: string) {
  return [mode + " · " + term + "º semestre · " + level + ". Tema de estudo: " + topic + ".",
    tutorModes[mode], weak ? "Competência com menor desempenho registrado: " + weak + "." : "",
    "Separe evidências verificáveis, hipóteses e incertezas. Não invente fontes. Indique o que precisa de conferência.",
    "Uso educacional. Use apenas casos fictícios, sem orientar decisões clínicas individuais."].filter(Boolean).join(" ");
}
