import { completedStudyMinutes } from "./academicPlan";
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
