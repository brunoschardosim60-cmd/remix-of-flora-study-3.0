import {useNavigate, useSearchParams} from "react-router-dom";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight, Circle, ClipboardCheck, Download, Layers, ListChecks, NotebookPen, Pencil, Plus, Search, Sparkles, Stethoscope } from "lucide-react";
import { addDays, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { medicineStorage } from "@/lib/medicineStorage";
import { agendaSchema, dailyPlan, redistribute, emptyAgenda, weekDates, completedStudyMinutes, studyDurationSuggestion, weekBalance, type Agenda, type Entry } from "@/lib/academicPlan";
import { parseLocalDate, toLocalDateStr } from "@/lib/dateUtils";
import type { medicineCompetencyProgress } from "@/lib/medicineLearning";
import { AcademicDialogs, type Editor } from "./AcademicDialogs";
import { bodyTours, tourImage } from "./bodyTours";
import "./academic.css";

const pretty = (date: string, pattern: string) => format(parseLocalDate(date), pattern, { locale: ptBR });
const duration = (minutes: number) => Math.round(minutes) < 60 ? Math.round(minutes) + " min" :
  Math.floor(Math.round(minutes) / 60) + "h" + (Math.round(minutes) % 60 ? " " + Math.round(minutes) % 60 + " min" : "");
const shortcuts = [
  ["notebook", "Caderno", "Escrever à mão e anotar", NotebookPen],
  ["cards", "Cartões", "Memorização com revisão", BookOpen],
  ["questions", "Questões", "Múltipla escolha com fonte", ListChecks],
  ["library", "Biblioteca", "Exames, fichas e referências", Search],
  ["exam", "Simulado", "Prova com tempo marcado", ClipboardCheck],
  ["osce", "Prova prática", "Caso clínico em etapas, como na prova OSCE", Stethoscope],
] as const;
type Destination = typeof shortcuts[number][0] | "atlas3d" | "review" | "plan";

export function AcademicHome({ userId, level, hours, competencies, pending, go, open3D, resume, tutor, syncFailed = false }: {
  userId: string; level: string; hours: number; pending: number;
  competencies: ReturnType<typeof medicineCompetencyProgress>; go: (page: Destination) => void;
  /** Abre o atlas 3D já numa cena. */
  open3D: (href: string) => void;
  resume?: { label: string; open: () => void }; tutor: (prompt: string) => void; syncFailed?: boolean;
}) {
  const store = medicineStorage(userId);
  const [initial] = useState(() => agendaSchema.safeParse(store.loadMedicineState<unknown>("agenda", emptyAgenda)));
  const [agenda, setAgenda] = useState<Agenda>(initial.success ? initial.data : emptyAgenda);
  const [editor, setEditor] = useState<Editor>();
  const [measuringEntry, setMeasuringEntry] = useState<string>();
  const [otherMinutes, setOtherMinutes] = useState("");
  const [today, setToday] = useState(() => toLocalDateStr(new Date()));
  const [selected, setSelected] = useState(today);
  const navigate = useNavigate();
  const [params,setParams]=useSearchParams();
  useEffect(()=>{
    const id=params.get("atividade");
    if(!id)return;
    const item=agenda.entries.find(e=>e.id===id&&agenda.courses.some(c=>c.id===e.course&&c.semester===agenda.semester));
    if(item){setSelected(item.date);setEditor({kind:"entry",item})}
    else toast.info("Atividade indisponível neste semestre.");
    const next=new URLSearchParams(params);
    next.delete("atividade");setParams(next,{replace:true});
  },[agenda,params,setParams]);
  const [windowStart,setWindowStart]=useState(8),[windowEnd,setWindowEnd]=useState(20);
  useEffect(() => {
    const timer = setInterval(() => {
      const next = toLocalDateStr(new Date());
      if (next !== today) { setToday(next); setSelected(next); }
    }, 30000);
    return () => clearInterval(timer);
  }, [today]);
  const days = weekDates(selected);
  const current = weekDates(today);
  const completed = completedStudyMinutes(agenda, current);
  const total = completed.reduce((sum, minutes) => sum + minutes, 0);
  const durationSuggestion = studyDurationSuggestion(agenda, current);
  const plan = dailyPlan(agenda,today,hours,total,pending);
  const { courses, entries, upcoming } = plan;
  const week = weekBalance(agenda, today, hours, total);
  // Um cartão apagado deixa o agendamento para trás: ele não conta como revisão a fazer.
  const [orphans,setOrphans]=useState(0);
  const dueRecords=Object.values(store.loadMedicineState<Record<string,{due:string}>>("fsrs-medical-v1",{})).filter(c=>new Date(c.due).getTime()<=Date.now()).length;
  const dueCount=Math.max(0,dueRecords-orphans);
  useEffect(()=>{
    if(!dueRecords)return;
    let alive=true;
    void import("./MedicalCards").then(({overdueCardsForUser})=>{if(alive)setOrphans(dueRecords-overdueCardsForUser(userId).total);}).catch(()=>undefined);
    return()=>{alive=false;};
  },[dueRecords,userId]);
  const moves=plan.backlog.length?redistribute(agenda,new Date(),windowStart*60,windowEnd*60,hours,total,pending+dueCount):[];
  const items = entries.filter(e => e.date === selected);
  const course = (e: Entry) => courses.find(c => c.id === e.course)!.name;
  const active = competencies.filter(c => c.activities > 0).sort((a,b) => a.score - b.score);
  const weak = active.find(c => c.score < 100);
  const exam = upcoming[0];
  const study = entries.find(e => e.date === today && !e.done && e.type === "Estudo");
  const action = pending ? { title: "Retome seus erros", description: pending + (pending === 1 ? " item para revisar" : " itens para revisar") + (weak ? " · Comece por " + weak.label : ""), label: "Abrir revisão", open: () => go("review") }
    : dueCount > 0 ? { title: dueCount === 1 ? "Revise 1 cartão de hoje" : `Revise ${dueCount} cartões de hoje`, description: dueCount === 1 ? "Um cartão vencido para revisar" : `${dueCount} cartões vencidos para revisar`, label: "Abrir cartões", open: () => {
      void import("./MedicalCards").then(({ overdueCardsForUser }) => {
        const deck = overdueCardsForUser(userId).deck ?? "Anatomia";
        navigate(`/medicina/praticar/cartoes?deck=${encodeURIComponent(deck)}`);
      }).catch(() => toast.error("Não foi possível abrir os cartões vencidos."));
    } }
    : study ? { title: study.title, description: course(study) + " · " + study.time + " · " + duration(study.minutes), label:"Estudar com a Flora", open:() => setEditor({kind:"tutor",topic:course(study) + " · " + study.title}) }
    : exam ? { title: "Prepare-se para " + course(exam), description: exam.title + " · " + pretty(exam.date,"dd/MM"), label:"Revisar com a Flora", open:() => setEditor({kind:"tutor",topic:course(exam) + " · " + exam.title}) }
    : resume ? {title:resume.label,description:"Continue de onde parou em " + level.toLowerCase() + ".",label:"Retomar estudo", open:resume.open}
    : undefined;

  function commit(next: Agenda) {
    const current = agendaSchema.safeParse(store.loadMedicineState<unknown>("agenda", emptyAgenda));
    const proposed = agendaSchema.safeParse(next);
    if (!current.success || !proposed.success || JSON.stringify(current.data) !== JSON.stringify(agenda)
      || !store.saveMedicineState("agenda",proposed.data)) {
      toast.error("Agenda não salva. Confira o armazenamento e recarregue se outra aba estiver aberta.");
      return false;
    }
    setAgenda(proposed.data);
    const changed = next.entries.find(e => !agenda.entries.includes(e));
    if (changed && next.entries.length >= agenda.entries.length) setSelected(changed.date);
    return true;
  }
  const update = (item: Entry) => commit({...agenda, entries: agenda.entries.map(e => e.id === item.id ? item : e)});
  const withoutActualMinutes = (item: Entry): Entry => {
    const copy = {...item};
    delete copy.actualMinutes;
    return copy;
  };
  function toggleDone(item: Entry) {
    if (item.done) {
      if (update({...withoutActualMinutes(item), done:false})) setMeasuringEntry(undefined);
    } else if (update({...item, done:true})) {
      setMeasuringEntry(item.type === "Estudo" ? item.id : undefined);
      setOtherMinutes("");
    }
  }
  function saveActualMinutes(item: Entry, minutes: number) {
    if (update({...item, actualMinutes:minutes})) setMeasuringEntry(undefined);
  }
  const add = () => setEditor(courses.length ? { kind:"entry" } : { kind:"course" });
  /** Abre a pausa já no primeiro horário livre do dia; quem salva, e na hora que quiser, é a pessoa. */
  function schedulePause() {
    const course = courses[0];
    if (!course) return;
    const yesterday = toLocalDateStr(addDays(parseLocalDate(selected), -1));
    const busy = agenda.entries.filter(item => item.date === selected || item.date === yesterday).map(item => {
      const begin = Number(item.time.slice(0, 2)) * 60 + Number(item.time.slice(3)) - (item.date === yesterday ? 1440 : 0);
      return { begin, end: begin + item.minutes };
    });
    const clock = new Date(), from = windowStart * 60, to = windowEnd * 60;
    let start = selected === today ? Math.max(from, Math.ceil((clock.getHours() * 60 + clock.getMinutes()) / 5) * 5) : from;
    while (start + 60 <= to && busy.some(item => start < item.end && start + 60 > item.begin)) start += 5;
    if (start + 60 > to) {
      toast.info("Não há um horário livre de 60 minutos neste dia.");
      return;
    }
    const pause: Entry = {
      id: crypto.randomUUID(), course: course.id, title: "Descanso", module: "",
      type: "Compromisso", date: selected,
      time: `${String(Math.floor(start / 60)).padStart(2, "0")}:${String(start % 60).padStart(2, "0")}`,
      minutes: 60, done: false,
    };
    setEditor({ kind: "entry", item: pause });
  }
  const firstSteps = !courses.length && !entries.length;
  // Só para quem ainda não tem disciplina nenhuma e está no primeiro semestre.
  const starter = !agenda.courses.length && agenda.semester === 1;
  const visibleShortcuts = firstSteps
    ? shortcuts.filter(([id]) => id !== "cards" && id !== "questions")
    : shortcuts;
  return <div className="academic">
    <header className="ac-heading">
      <div><span className="ac-caption">{pretty(today,"EEEE, d 'de' MMMM")}</span><h1>Central acadêmica</h1></div>
      <div className="ac-heading-actions"><select aria-label="Semestre atual" value={agenda.semester} onChange={e => commit({...agenda,semester:Number(e.target.value)})}>
        {Array.from({length:12},(_,i) => <option key={i} value={i+1}>{i+1}º semestre</option>)}
      </select>{starter && <button className="ac-primary" onClick={() => setEditor({kind:"starter"})}><Plus/>Montar meu 1º semestre</button>}
        <button className={firstSteps || starter ? "ac-secondary" : "ac-primary"} onClick={add}><Plus/>{courses.length ? "Nova atividade" : "Nova disciplina"}</button></div>
    </header>
    {!initial.success && <p role="alert">Esta agenda não pôde ser lida. A cópia original foi preservada.</p>}
    {syncFailed && <p className="ac-sync-alert" role="status">Não foi possível sincronizar seu progresso com a nuvem agora. Suas alterações continuam salvas neste aparelho.</p>}
    {firstSteps && (
      <section className="ac-start" aria-labelledby="ac-start-title">
        <div>
          <span className="ac-caption">Comece por aqui</span>
          <h2 id="ac-start-title">Escolha seu primeiro passo</h2>
          <p>Toque em um dos caminhos abaixo para conhecer o Flora no seu ritmo.</p>
        </div>
        <div className="ac-start-grid">
          <button className="ac-start-primary" onClick={() => go("atlas3d")}>
            <Layers />
            <span><strong>Ver o corpo em 3D</strong><small>Gire o modelo, troque camadas e toque nas estruturas.</small></span>
            <ArrowRight />
          </button>
          <button onClick={() => go("questions")}>
            <ListChecks />
            <span><strong>Responder questões</strong><small>Múltipla escolha de {level}, com explicação e fonte.</small></span>
            <ArrowRight />
          </button>
          <button onClick={() => go("cards")}>
            <BookOpen />
            <span><strong>Revisar cartões</strong><small>Revele a resposta e avalie o que lembrou.</small></span>
            <ArrowRight />
          </button>
        </div>
      </section>
    )}
    <nav className="ms-quick" data-compact={firstSteps || undefined} aria-label="Acesso rápido">
      {visibleShortcuts.map(([id, name, desc, Icon]) => (
        <button key={id} onClick={() => go(id)}>
          <Icon />
          <span><strong>{name}{id === "cards" && dueCount > 0 && <b> ({dueCount})</b>}</strong><small>{desc}</small></span>
          <ArrowRight />
        </button>
      ))}
    </nav>
    <section className="ac-tours" aria-labelledby="ac-tours-title">
      <div className="ac-row"><div><h2 id="ac-tours-title">O corpo em 3D</h2><p>Toque numa imagem para entrar.</p></div>
        {!firstSteps && <button className="ac-primary" onClick={() => go("atlas3d")}>Abrir o corpo inteiro<ArrowRight/></button>}</div>
      <div className="ac-tour-grid">
        {bodyTours.map(t => <button key={t.id} className="ac-tour" onClick={() => open3D(t.href)}>
          <img src={tourImage(t.id)} alt="" width={640} height={400} decoding="async"/><strong>{t.title}</strong><small>{t.info}</small></button>)}
      </div>
    </section>
    <div className="ac-columns">
      <div className="ac-stack">
        {action && <section className="ac-next">
          <div><span className="ac-caption">Próximo passo</span><h2>{action.title}</h2><p>{action.description}</p>
          <button className="ac-primary" onClick={action.open}>{action.label}<ArrowRight/></button></div>
        </section>}
        {resume && action?.open !== resume.open && <button className="ac-resume" onClick={resume.open}>Continuar em {resume.label}<ArrowRight/></button>}
        <section className="ac-sheet">
          <div className="ac-row"><h2>Agenda</h2><div className="ac-controls">
            <button aria-label="Semana anterior" onClick={() => setSelected(toLocalDateStr(addDays(parseLocalDate(selected),-7)))}><ChevronLeft/></button>
            <button aria-label="Voltar para hoje" onClick={() => setSelected(today)}>Hoje</button>
            <button aria-label="Próxima semana" onClick={() => setSelected(toLocalDateStr(addDays(parseLocalDate(selected),7)))}><ChevronRight/></button>
          </div></div>
          <div className="ac-week">{days.map(d => <button key={d} aria-pressed={selected === d} aria-label={pretty(d,"EEEE dd/MM/yyyy")} onClick={() => setSelected(d)}>
            {pretty(d,"EEE").slice(0,3)}<b>{pretty(d,"dd")}</b><i className={entries.some(e => e.date === d && !e.done) ? "marked" : ""}/></button>)}</div>
          <div className="ac-row ac-schedule-actions"><span className="ac-caption">{pretty(selected,"d 'de' MMMM 'de' yyyy")}</span><div className="ac-controls">
            <button onClick={add}><Plus/>{courses.length ? "Agendar" : "Criar disciplina"}</button>
            {!!courses.length && <button className="ac-secondary" onClick={schedulePause}>Pausa ou descanso</button>}
          </div></div>
          {!items.length && <p className="ac-empty">{courses.length ? "Dia livre. Agende uma aula, prova ou bloco de estudo." : "Adicione a primeira disciplina para organizar aulas, provas e estudos."}</p>}
          {items.map(e => <div className="ac-item-wrap" key={e.id}>
            <div className="ac-item">
              <button aria-label={(e.done ? "Reabrir " : "Concluir ") + e.title} aria-pressed={e.done} onClick={() => toggleDone(e)}>{e.done ? <Check/> : <Circle/>}</button>
              <time>{e.time}</time><button className="ac-detail" onClick={() => setEditor({kind:"entry",item:e})}><strong>{e.title}</strong>
                <small>{[e.type,course(e),e.module,duration(e.minutes)].filter(Boolean).join(" · ")}</small></button>
              <button aria-label={"Editar " + e.title} onClick={() => setEditor({kind:"entry",item:e})}><Pencil/></button>
            </div>
            {measuringEntry === e.id && <div className="ac-item-measure">
              <strong>Quanto tempo você estudou?</strong>
              <div>
                <button onClick={() => { if (update(withoutActualMinutes(e))) setMeasuringEntry(undefined); }}>
                  O previsto ({duration(e.minutes)})
                </button>
                <button onClick={() => saveActualMinutes(e, Math.max(5, Math.round(e.minutes / 2)))}>Metade</button>
                <form onSubmit={event => {
                  event.preventDefault();
                  const minutes = Number(otherMinutes);
                  if (Number.isInteger(minutes) && minutes >= 5 && minutes <= 600) saveActualMinutes(e, minutes);
                }}>
                  <label>Outro, em minutos <input aria-label="Minutos estudados" type="number" min={5} max={600} step={1} required value={otherMinutes} onChange={event => setOtherMinutes(event.target.value)} /></label>
                  <button type="submit">Salvar tempo</button>
                </form>
              </div>
            </div>}
          </div>)}
          {plan.backlog.length>0&&<details className="ac-replan">
            <summary>Reorganizar estudos · {plan.backlog.length} em atraso</summary>
            <p>Próximos sete dias, com prioridade para provas próximas e disciplinas difíceis. Considere sua disponibilidade diária.</p>
            <div className="ms-row">{[windowStart,windowEnd].map((value,i)=><label key={i}>{i?"Até":"Das"} <select value={value} onChange={e=>(i?setWindowEnd:setWindowStart)(+e.target.value)}>{Array.from({length:24},(_,j)=>j+i).map(n=><option key={n} value={n}>{n}h</option>)}</select></label>)}</div>
            {moves.map(m=><p key={m.id}><b>{pretty(m.date,"dd/MM")} · {m.time}</b> {m.title} · {duration(m.minutes)}</p>)}
            {plan.backlog.length>moves.length&&<p>{plan.backlog.length-moves.length} sem horário disponível. Nenhuma prova ou aula será movida.</p>}
            {moves.length>0&&<button onClick={()=>commit({...agenda,entries:agenda.entries.map(e=>moves.find(m=>m.id===e.id)??e)})}>Aplicar {moves.length} mudança(s)<ArrowRight/></button>}
            <button onClick={()=>setSelected(plan.backlog[0].date)}>Ver estudo anterior <ArrowRight/></button>
          </details>}
        </section>
        <section className="ac-sheet">
          <div className="ac-row"><h2>Disciplinas</h2><button onClick={() => setEditor({kind:"course"})}><Plus/>Adicionar</button></div>
          <details><summary>Grade dos 12 semestres</summary><div className="ms-terms">
          {Array.from({length:12},(_,i)=>i+1).map(n=><button key={n} aria-pressed={agenda.semester===n} onClick={()=>commit({...agenda,semester:n})}>{n}º<small>{agenda.courses.filter(c=>c.semester===n).length} disc.</small></button>)}</div></details>
          {!courses.length && <p className="ac-empty">Sua grade pode mudar a cada semestre. Use os nomes da sua instituição.</p>}
          {courses.map(c => {
            const list = entries.filter(e => e.course === c.id);
            return <details key={c.id}><summary>{c.name}<small>{list.filter(e => e.done).length} de {list.length} concluídas</small></summary>
              <div className="ac-controls"><button onClick={() => setEditor({kind:"course",item:c})}><Pencil/>Editar</button>
                <button onClick={() => setEditor({kind:"entry",course:c.id})}><Plus/>Atividade</button>
                <button onClick={() => setEditor({kind:"tutor",topic:c.name})}><Sparkles/>Tutoria</button></div>
              {list.map(e => <button className="ac-link" key={e.id} onClick={() => setEditor({kind:"entry",item:e})}>{pretty(e.date,"dd/MM")} · {e.module && e.module + " · "}{e.title}{e.done && <Check/>}</button>)}
            </details>;
          })}
          <div className="ac-local"><span>Neste navegador · por conta</span><button onClick={() => setEditor({kind:"backup"})}><Download/>Cópia da agenda</button></div>
        </section>
      </div>
      <div className="ac-stack">
        <section className="ac-sheet">
          <div className="ac-row"><h2>Esta semana</h2><button onClick={() => go("plan")}>Meta<Pencil/></button></div>
            <div className="ac-total"><strong>{duration(total)}</strong> de {hours}h</div>
            <p className="ac-week-balance">{week.text}</p>
            {durationSuggestion && <p className="ac-duration-suggestion">{durationSuggestion}</p>}
            <div className="ac-bars">{current.map((d,i) => <div key={d} title={pretty(d,"dd/MM") + " · " + duration(completed[i])}>
              <span className="sr-only">{duration(completed[i])}</span>
              <div><i style={{height: completed[i] ? Math.max(4,completed[i]/Math.max(...completed,1)*100)+"%" : 0}}/></div>
              {pretty(d,"EEEEE")}</div>)}</div>
            <p>Tempo estudado nos blocos concluídos da agenda deste semestre.</p>
        </section>
        <section className="ac-sheet">
          <div className="ac-row"><h2>Próximas provas</h2><CalendarDays/></div>
          {!exam && <p className="ac-empty">Nenhuma prova agendada neste semestre.</p>}
          {upcoming.slice(0,3).map(e => <div key={e.id} className="ac-exam">
            <button className="ac-exam-open" onClick={() => setEditor({kind:"entry",item:e})}>
              <time>{pretty(e.date,"dd/MM")}</time><span>{course(e)}<small>{e.title} · {e.time}</small></span><ChevronRight/>
            </button>
            <button className="ac-plan-exam" onClick={() => setEditor({kind:"exam",item:e})}>Planejar estudo</button>
          </div>)}
        </section>
        <section className="ac-sheet">
          <div className="ac-row"><h2>Desempenho</h2><button onClick={() => go("review")}>Revisar<ArrowRight/></button></div>
          {!active.length && <p className="ac-empty">Responda uma questão ou identifique uma estrutura para iniciar seu histórico.</p>}
          {active.map(c => <div className="ac-score" key={c.competency}><span>{c.label}<small>{c.activities} atividade(s)</small></span><b>{c.score}%</b></div>)}
          {!!active.length && <p>Média de acertos por atividade praticada. Resultados de todos os níveis.</p>}
          <button className="ac-tutor" onClick={() => setEditor({kind:"tutor",topic:weak?.label})}><Sparkles/>Tutoria com a Flora<ChevronRight/></button>
        </section>
      </div>
    </div>
    {editor && <AcademicDialogs key={editor.kind + ("item" in editor && editor.item ? editor.item.id : "")} editor={editor} agenda={agenda} close={() => setEditor(undefined)} commit={commit} date={selected} tutor={tutor} level={level} weak={weak?.label} windowStart={windowStart} windowEnd={windowEnd}/>}
  </div>;
}
