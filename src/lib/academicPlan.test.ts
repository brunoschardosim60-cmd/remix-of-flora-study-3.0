import { completedStudyMinutes, examDraft, redistribute, studyDurationSuggestion, weekBalance } from "./academicPlan";
import { describe, it, expect } from "vitest";
import { agendaSchema, dailyPlan, emptyAgenda, tutorModes, tutorPrompt, weekDates, weeklyMinutes, type Agenda } from "./academicPlan";
const today = "2026-12-15";
const a = crypto.randomUUID(), b = crypto.randomUUID();
const entry = { id: crypto.randomUUID(), course: a, title: "Revisão", type: "Estudo", time: "15:30", date: "2026-12-12", minutes: 30, done: false, module: "" } as const;
const agenda: Agenda = { ...emptyAgenda, courses: [{ id:a, name:"A", semester:1, difficulty:"Alta" },{id:b,name:"B",semester:1,difficulty:"Leve"}],
  entries: [entry,{...entry,course:b,id:crypto.randomUUID()},{...entry,course:b,id:crypto.randomUUID(),date:today,type:"Prova"}] };
describe("Central médica", () => {
  it("aceita 12 períodos e rejeita datas inexistentes, duplicatas e órfãos", () => {
    expect(agendaSchema.safeParse({...agenda,semester:12}).success).toBe(true);
    for (const item of [{semester:13},{entries:[entry,entry]},{courses:[]},{entries:[{...entry,date:"2026-02-30"}]}])
      expect(agendaSchema.safeParse({...agenda,...item}).success).toBe(false);
  });
  it("aceita itens antigos sem tempo real e limita o tempo estudado", () => {
    expect(agendaSchema.safeParse(agenda).success).toBe(true);
    expect(agendaSchema.safeParse({...agenda,entries:[{...entry,actualMinutes:5}]}).success).toBe(true);
    for (const actualMinutes of [4, 601])
      expect(agendaSchema.safeParse({...agenda,entries:[{...entry,actualMinutes}]}).success).toBe(false);
  });
  it("prioriza a prova próxima sem alterar o calendário", () => {
    const plan = dailyPlan(agenda,today,8,0,2);
    expect(plan.catchUp?.course).toBe(b);
    expect(plan.budget).toBe(40);
    expect(plan.upcoming[0].date).toBe(today);
    expect(agenda.entries[1].date).toBe("2026-12-12");
  });
  it("preserva a disponibilidade e o semestre", () => {
    expect(dailyPlan(agenda,today,8,470,0).catchUp).toBeUndefined();
    expect(dailyPlan({...agenda,semester:2},today,8,0,0).entries).toHaveLength(0);
  });
  it("agrega por data local e lida com a virada do ano", () => {
    const days = weekDates("2027-01-03");
    expect(days[0]).toBe("2026-12-28");
    expect(weeklyMinutes(days,[{start_at:"2026-12-28T23:59:00",duration_ms:90000}])[0]).toBe(1.5);
  });
  it("gera instruções educacionais distintas para cada modo", () => {
    for (const m of Object.keys(tutorModes) as (keyof typeof tutorModes)[]) {
      const prompt = tutorPrompt(m,"Tema","Internato",12);
      expect(prompt).toContain(tutorModes[m]);
      expect(prompt).toContain("12º semestre");
      expect(prompt).toContain("Não invente fontes");
    }
  });
});

it("conta somente estudos concluídos na agenda médica do semestre ativo", () => {
  const done = { ...entry, done: true };
  const plan: Agenda = { ...agenda, entries: [done, entry, { ...done, type: "Prova" }, { ...done, date: today }] };
  expect(completedStudyMinutes(plan, [entry.date, today])).toEqual([30, 30]);
  expect(completedStudyMinutes({ ...plan, semester: 2 }, [today])).toEqual([0]);
});

it("soma o tempo real quando informado e mantém o previsto nos itens antigos", () => {
  const plan: Agenda = {...agenda, entries:[
    {...entry, done:true, actualMinutes:20},
    {...entry, id:crypto.randomUUID(), date:today, done:true},
  ]};
  expect(completedStudyMinutes(plan, [entry.date, today])).toEqual([20, 30]);
});

it("sugere blocos menores só após três durações reais mais de 20% menores", () => {
  const blocks = [0, 1, 2].map(() => ({...entry, id:crypto.randomUUID(), done:true, minutes:50, actualMinutes:30}));
  expect(studyDurationSuggestion({...agenda, entries:blocks}, [entry.date]))
    .toBe("Seus blocos de 50 min têm durado cerca de 30. Que tal marcar blocos menores?");
  expect(studyDurationSuggestion({...agenda, entries:blocks.slice(0, 2)}, [entry.date])).toBeUndefined();
  expect(studyDurationSuggestion({...agenda, entries:blocks.map(item => ({...item, actualMinutes:40}))}, [entry.date])).toBeUndefined();
});

describe("saldo da semana e rascunho de prova", () => {
  it("mostra meta batida, coberta e faltando", () => {
    const plan: Agenda = { ...agenda, entries: [
      { ...entry, date: "2026-12-16", minutes: 150, done: false },
      { ...entry, date: "2026-12-17", minutes: 150, done: false },
    ] };
    expect(weekBalance(plan, today, 8, 480).state).toBe("beaten");
    expect(weekBalance(plan, today, 8, 330).state).toBe("covered");
    expect(weekBalance({ ...plan, entries: [] }, today, 8, 240).text)
      .toBe("Faltam 4h para a sua meta. Nada marcado até domingo ainda.");
  });

  it("conta somente os estudos restantes até domingo", () => {
    const sundayPlan: Agenda = { ...agenda, entries: [
      { ...entry, date: "2026-12-20", minutes: 30, done: false },
      { ...entry, date: "2026-12-21", minutes: 90, done: false },
    ] };
    expect(weekBalance(sundayPlan, "2026-12-20", 8, 0).markedMinutes).toBe(30);
  });

  it("não repete blocos e respeita ocupação, véspera e limite", () => {
    const exam = { ...entry, id: crypto.randomUUID(), date: "2026-12-20", type: "Prova", title: "Avaliação final" } as const;
    const busy = { ...entry, id: crypto.randomUUID(), date: "2026-12-16", time: "08:00", minutes: 60, type: "Estudo" } as const;
    const plan: Agenda = { ...agenda, entries: [exam, busy] };
    const draft = examDraft(plan, exam, today, 8, 20);
    expect(draft).toHaveLength(4);
    expect(draft.every(item => item.date >= "2026-12-16" && item.date <= "2026-12-19")).toBe(true);
    expect(draft.every(item => item.minutes === 50 && item.type === "Estudo")).toBe(true);
    expect(draft.every(item => item.date !== busy.date
      || Number(item.time.slice(0, 2)) * 60 + Number(item.time.slice(3)) >= 9 * 60)).toBe(true);
    expect(draft.map(item => [item.title, item.module])).toEqual(
      Array.from({ length: 4 }, () => ["Estudar para Avaliação final", ""]),
    );
    const subjects = examDraft(plan, exam, today, 8, 20, ["Anatomia", "Histologia", "Fisiologia", "Patologia"]);
    expect(subjects.map(item => item.title)).toEqual([
      "Estudar Anatomia", "Estudar Histologia", "Estudar Fisiologia, Patologia", "Revisar tudo",
    ]);
    expect(subjects.map(item => item.module)).toEqual(["Anatomia", "Histologia", "", ""]);
    expect(examDraft(plan, exam, today, 8, 20, ["Anatomia", "Histologia"])
      .map(item => item.title)).toEqual(["Estudar Anatomia", "Estudar Anatomia", "Estudar Histologia", "Revisar tudo"]);
    expect(examDraft({ ...plan, entries: [...plan.entries, ...subjects] }, exam, today, 8, 20)).toEqual([]);
    expect(examDraft({ ...plan, entries: [...plan.entries, ...subjects] }, exam, today, 8, 20, ["Anatomia", "Histologia", "Fisiologia"])).toEqual([]);
    expect(examDraft({ ...plan, entries: [...plan.entries, ...subjects] }, exam, today, 8, 20, ["Bioquímica"])).toHaveLength(3);
    const other = subjects.map(item => ({ ...item, title: "Estudar para Outra prova", module: "" }));
    expect(examDraft({ ...plan, entries: [...plan.entries, ...other] }, exam, today, 8, 20)).toHaveLength(4);
    const distantExam = { ...exam, date: "2027-01-15" };
    const spread = examDraft({ ...plan, entries: [distantExam, busy] }, distantExam, today, 8, 20).map(item => item.date);
    expect(spread).toHaveLength(6);
    expect(new Set(spread).size).toBe(6);
    expect(spread[0]).toBe("2026-12-25");
    expect(spread[5]).toBe("2027-01-14");
  });

  it("devolve vazio para prova amanhã e evita repetir blocos já criados", () => {
    const exam = { ...entry, id: crypto.randomUUID(), date: "2026-12-16", type: "Prova", title: "Avaliação" } as const;
    expect(examDraft({ ...agenda, entries: [exam] }, exam, today, 8, 20)).toEqual([]);

    const tomorrowExam = { ...exam, date: "2026-12-20" };
    const existing = { ...entry, id: crypto.randomUUID(), course: a, date: "2026-12-16", type: "Estudo", title: "Estudar para Avaliação" } as const;
    const draft = examDraft({ ...agenda, entries: [tomorrowExam, existing] }, tomorrowExam, today, 8, 20);
    expect(draft.some(item => item.date === existing.date)).toBe(false);
  });

  it("não sugere estudo sobre um compromisso de descanso", () => {
    const exam = { ...entry, id: crypto.randomUUID(), date: "2026-12-20", type: "Prova", title: "Avaliação" } as const;
    const rest = { ...entry, id: crypto.randomUUID(), date: "2026-12-16", time: "08:00", minutes: 60,
      type: "Compromisso", title: "Descanso" } as const;
    const draft = examDraft({ ...agenda, entries: [exam, rest] }, exam, today, 8, 20);
    expect(draft.find(item => item.date === rest.date)?.time).toBe("09:00");
  });

  it("reorganiza atrasos sem ocupar uma pausa protegida", () => {
    const rest = { ...entry, id: crypto.randomUUID(), date: "2026-12-16", time: "08:00", minutes: 60,
      type: "Compromisso", title: "Descanso" } as const;
    const backlog = [0, 1].map(() => ({ ...entry, id: crypto.randomUUID(), minutes: 60 }));
    const plan: Agenda = { ...agenda, entries: [...backlog, rest] };
    const moves = redistribute(plan, new Date(2026, 11, 15, 7), 8 * 60, 20 * 60, 7, 0, 0);
    const movedRestDay = moves.find(item => item.date === rest.date);
    expect(movedRestDay && Number(movedRestDay.time.slice(0, 2)) * 60 + Number(movedRestDay.time.slice(3))
      >= 9 * 60).toBe(true);
    expect(plan.entries.find(item => item.id === rest.id)).toEqual(rest);
  });
});
