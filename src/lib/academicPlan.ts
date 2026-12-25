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
  done: z.boolean(), actualMinutes: z.number().int().min(5).max(600).optional(),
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

export function completedStudyMinutes(agenda: Agenda, days: string[]) {
  const courses = new Set(agenda.courses.filter(c => c.semester === agenda.semester).map(c => c.id));
  const totals = new Map<string, number>();
  for (const e of agenda.entries) {
    if (e.done && e.type === "Estudo" && courses.has(e.course))
      totals.set(e.date, (totals.get(e.date) ?? 0) + (e.actualMinutes ?? e.minutes));
  }
  return days.map(day => totals.get(day) ?? 0);
}

export function studyDurationSuggestion(agenda: Agenda, days: string[]) {
  const courses = new Set(agenda.courses.filter(c => c.semester === agenda.semester).map(c => c.id));
  const daysSet = new Set(days);
  const shorter = agenda.entries.filter(e =>
    e.done && e.type === "Estudo" && courses.has(e.course) && daysSet.has(e.date)
      && e.actualMinutes !== undefined && e.actualMinutes < e.minutes * 0.8);
  if (shorter.length < 3) return undefined;
  const planned = Math.round(shorter.reduce((sum, e) => sum + e.minutes, 0) / shorter.length);
  const actual = Math.round(shorter.reduce((sum, e) => sum + (e.actualMinutes ?? 0), 0) / shorter.length);
  return `Seus blocos de ${planned} min têm durado cerca de ${actual}. Que tal marcar blocos menores?`;
}

const ptDuration = (minutes: number) => {
  const rounded = Math.round(minutes);
  if (rounded < 60) return `${rounded} min`;
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return rest ? `${hours}h${String(rest).padStart(2, "0")}` : `${hours}h`;
};

export function weekBalance(agenda: Agenda, today: string, hours: number, studied: number) {
  const week = weekDates(today);
  const sunday = week[6];
  const courses = new Set(agenda.courses.filter(c => c.semester === agenda.semester).map(c => c.id));
  const target = Math.max(0, hours * 60);
  const studiedMinutes = Math.max(0, studied);
  const marked = agenda.entries.reduce((sum, e) =>
    courses.has(e.course) && e.type === "Estudo" && !e.done && e.date >= today && e.date <= sunday
      ? sum + e.minutes : sum, 0);
  const remaining = Math.max(0, target - studiedMinutes);
  const state = studiedMinutes >= target ? "beaten" : marked >= remaining ? "covered" : "missing";
  const text = state === "beaten"
    ? "Meta da semana batida."
    : state === "covered"
      ? "O que está marcado já cobre a sua meta."
      : `Faltam ${ptDuration(remaining)} para a sua meta. ${marked ? `Já marcado até domingo: ${ptDuration(marked)}.` : "Nada marcado até domingo ainda."}`;
  return { state, remainingMinutes: remaining, markedMinutes: marked, text };
}

export function examDraft(agenda: Agenda, exam: Entry, today: string, windowStart = 8, windowEnd = 20, topics: string[] = []) {
  if (exam.type !== "Prova" || exam.date <= today) return [];
  const tomorrow = toLocalDateStr(addDays(parseLocalDate(today), 1));
  const eve = toLocalDateStr(addDays(parseLocalDate(exam.date), -1));
  if (tomorrow > eve) return [];
  const from = windowStart < 24 ? windowStart * 60 : windowStart;
  const to = windowEnd < 24 ? windowEnd * 60 : windowEnd;
  if (from + 50 > to) return [];
  const course = agenda.courses.find(c => c.id === exam.course);
  if (!course) return [];
  // A agenda aceita títulos de até 90 letras.
  const title = `Estudar para ${exam.title}`.slice(0, 90).trim();
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const asTime = (value: number) => `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
  // Só as três semanas antes da prova; com mais de 6 dias livres, os blocos ficam espalhados até a véspera.
  const start = toLocalDateStr(addDays(parseLocalDate(exam.date), -21));
  const draft: Entry[] = [];
  // O dia já tem estudo desta prova: o bloco geral, a revisão ou um bloco com assunto. Com assuntos escolhidos,
  // só conta o bloco de um deles; "Estudar para …" de outra prova nunca conta.
  const chosen = topics.map(topic => topic.trim()).filter(Boolean);
  const planned = (name: string) => name === title || name === "Revisar tudo"
    || (name.startsWith("Estudar ") && !name.startsWith("Estudar para ") && (!chosen.length || chosen.some(topic => name.includes(topic))));
  for (let day = start > tomorrow ? start : tomorrow; day <= eve; day = toLocalDateStr(addDays(parseLocalDate(day), 1))) {
    if (agenda.entries.some(e => e.course === exam.course && e.type === "Estudo"
      && planned(e.title) && e.date === day)) continue;
    const busy = agenda.entries.filter(e => e.date === day)
      .map(e => ({ begin: minutes(e.time), end: minutes(e.time) + e.minutes }))
      .sort((a, b) => a.begin - b.begin);
    let cursor = from;
    while (cursor + 50 <= to) {
      const collision = busy.some(interval => cursor < interval.end && cursor + 50 > interval.begin);
      if (!collision) {
        draft.push({
          id: crypto.randomUUID(), course: exam.course,
          title, module: "", type: "Estudo",
          date: day, time: asTime(cursor), minutes: 50, done: false,
        });
        break;
      }
      const next = busy.find(interval => cursor < interval.end && cursor + 50 > interval.begin);
      cursor = next ? next.end : cursor + 5;
    }
  }
  const selected = draft.length > 6 ? Array.from({ length: 6 }, (_, i) => draft[Math.round((i * (draft.length - 1)) / 5)]) : draft;
  const subjects = [...new Set(topics.map(topic => topic.trim()).filter(Boolean))];
  if (!subjects.length) return selected;
  const studySlots = Math.max(1, selected.length - (selected.length >= 2 ? 1 : 0));
  return selected.map((item, index) => {
    if (selected.length >= 2 && index === selected.length - 1)
      return { ...item, title: "Revisar tudo", module: "" };
    // Com blocos sobrando, cada assunto ganha mais de um; faltando blocos, um bloco junta assuntos.
    const group = subjects.length <= studySlots
      ? [subjects[Math.floor(index * subjects.length / studySlots)]]
      : subjects.slice(
        Math.floor(index * subjects.length / studySlots),
        Math.floor((index + 1) * subjects.length / studySlots),
      );
    return {
      ...item,
      title: `Estudar ${group.join(", ")}`.slice(0, 90).trim(),
      module: group.length === 1 ? group[0].slice(0, 80).trim() : "",
    };
  });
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
  "Questões comentadas": "Prepare perguntas e separe o gabarito comentado para depois da minha tentativa.",
  "Resumo": "Resuma as ideias centrais em tópicos e diferencie o texto fornecido de contexto adicional.",
  "Mapa mental": "Organize um mapa hierárquico com um tema central, ramos e conexões nomeadas.",
  "Flashcards": "Crie cartões de pergunta e resposta, um conceito por cartão, com a fonte de cada afirmação.",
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

// Preview only. Busy intervals include entries from other semesters and
// overnight commitments. The same entry can be moved at most once.
export function redistribute(agenda:Agenda,start:Date,from:number,to:number,hours:number,studied:number,reviews:number){
  const today=toLocalDateStr(start);
  const {courses,backlog,upcoming}=dailyPlan(agenda,today,hours,studied,reviews);
  const minutes=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3));
  const asTime=(m:number)=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
  const moves:Entry[]=[];
  const exam=(e:Entry)=>upcoming.find(x=>x.course===e.course);
  const priority=(e:Entry)=>["Leve","Média","Alta"].indexOf(courses.find(c=>c.id===e.course)!.difficulty);
  const queue=backlog.slice().sort((a,b)=>(exam(a)?.date??"z").localeCompare(exam(b)?.date??"z")||priority(b)-priority(a)||a.date.localeCompare(b.date));
  let remaining=Math.max(0,hours*60-studied);
  for(let d=0;d<7&&queue.length;d++){
    const day=addDays(start,d),date=toLocalDateStr(day),yesterday=toLocalDateStr(addDays(day,-1));
    const dayIndex=weekDates(date).indexOf(date);
    if(dayIndex===0&&d>0)remaining=hours*60;
    const busy=agenda.entries.filter(e=>e.date===date||e.date===yesterday).map(e=>{
      const begin=minutes(e.time)-(e.date===yesterday?1440:0);
      return {begin,end:begin+e.minutes,e};
    }).filter(x=>x.end>0).sort((a,b)=>a.begin-b.begin);
    const allocated=busy.filter(x=>!x.e.done&&x.e.type==="Estudo").reduce((a,x)=>a+x.end-Math.max(0,x.begin),0);
    const reserve=d===0?Math.min(25,reviews*5):0;
    let budget=Math.floor(remaining/(7-dayIndex))-allocated-reserve;
    remaining=Math.max(0,remaining-allocated-reserve);
    let cursor=Math.max(from,d===0?Math.ceil((start.getHours()*60+start.getMinutes()+1)/5)*5:0)+reserve;
    for(const interval of [...busy,{begin:to,end:to}]){
      const end=Math.min(interval.begin,to);
      while(cursor<end&&budget>0){
        const k=queue.findIndex(e=>{
          const deadline=exam(e);
          return e.minutes<=budget&&cursor+e.minutes<=end&&(!deadline||date<deadline.date||(date===deadline.date&&cursor+e.minutes<=minutes(deadline.time)));
        });
        if(k<0)break;
        const [e]=queue.splice(k,1);
        moves.push({...e,date,time:asTime(cursor)});
        cursor+=e.minutes;budget-=e.minutes;remaining-=e.minutes;
      }
      cursor=Math.max(interval.end,cursor);
    }
  }
  return moves;
}
