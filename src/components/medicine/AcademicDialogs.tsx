import { useMemo, useState, type FormEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { agendaSchema, courseSchema, entrySchema, tutorModes, tutorPrompt, examDraft, type Agenda, type Course, type Entry } from "@/lib/academicPlan";
import { toLocalDateStr } from "@/lib/dateUtils";

export type Editor = { kind: "starter" } | { kind: "course"; item?: Course } | { kind: "entry"; item?: Entry; course?: string }
  | { kind: "tutor"; topic?: string } | { kind: "exam"; item: Entry } | { kind: "backup" };
const names = ["Anatomia", "Histologia", "Embriologia", "Fisiologia", "Bioquímica", "Genética", "Imunologia",
  "Microbiologia", "Parasitologia", "Patologia", "Farmacologia", "Semiologia", "Clínica médica", "Pediatria",
  "Ginecologia e obstetrícia", "Cirurgia", "Psiquiatria", "Neurologia", "Saúde coletiva", "Medicina de emergência", "Internato"];
const starterNames = names.slice(0, 5);

export function AcademicDialogs({ editor, agenda, close, commit, date, tutor, level, weak, windowStart = 8, windowEnd = 20 }: {
  editor: Editor; agenda: Agenda; date: string; level: string; weak?: string; close: () => void;
  commit: (next: Agenda) => boolean; tutor: (prompt: string) => void;
  windowStart?: number; windowEnd?: number;
}) {
  const [error, setError] = useState("");
  const [restore, setRestore] = useState<Agenda>();
  const [selectedModules, setSelectedModules] = useState<Set<string>>(() => new Set());
  const [otherSubject, setOtherSubject] = useState("");
  const examCourse = editor.kind === "exam" ? editor.item.course : undefined;
  const modules = useMemo(() => examCourse
    ? [...new Set(agenda.entries.filter(item => item.course === examCourse)
      .map(item => item.module.trim()).filter(Boolean))]
    : [], [agenda.entries, examCourse]);
  const subjects = useMemo(() => [
    ...modules.filter(module => selectedModules.has(module)),
    otherSubject.trim(),
  ].filter(Boolean), [modules, selectedModules, otherSubject]);
  const draft = useMemo(() => editor.kind === "exam"
    ? examDraft(agenda, editor.item, toLocalDateStr(new Date()), windowStart, windowEnd, subjects)
    : [], [agenda, editor, windowStart, windowEnd, subjects]);
  const [selectedDraft, setSelectedDraft] = useState(() => new Set(draft.map(item => item.date)));
  const courses = agenda.courses.filter(c => c.semester === agenda.semester);
  const entry = editor.kind === "entry" ? editor.item : undefined;
  const course = editor.kind === "course" ? editor.item : undefined;
  const heading = { starter: "Montar meu 1º semestre", course: course ? "Editar disciplina" : "Nova disciplina", entry: agenda.entries.some(e => e.id === entry?.id) ? "Editar atividade" : "Nova atividade",
    tutor: "Estudar com a Flora", exam: "Planejar estudo para a prova", backup: "Cópia da agenda" }[editor.kind];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editor.kind === "exam") {
      const next = { ...agenda, entries: [...agenda.entries, ...draft.filter(item => selectedDraft.has(item.date))] };
      if (commit(next)) close();
      return;
    }
    const formData = new FormData(event.currentTarget);
    const data = Object.fromEntries(formData);
    let next: Agenda;
    if (editor.kind === "tutor") {
      if (!String(data.topic).trim()) return setError("Informe um tema.");
      tutor(tutorPrompt(data.mode as keyof typeof tutorModes, String(data.topic).trim(), level, agenda.semester, weak));
      close();
      return;
    }
    if (editor.kind === "starter") {
      const selected = new Set(formData.getAll("starter-selected").map(String));
      if (!selected.size) return setError("Selecione ao menos uma disciplina.");
      const seen = new Set(agenda.courses.map(c => c.name.toLowerCase()));
      const created: Course[] = [];
      for (const [index] of starterNames.entries()) {
        if (!selected.has(String(index))) continue;
        const result = courseSchema.safeParse({
          id: crypto.randomUUID(), name: formData.get(`starter-name-${index}`), semester: agenda.semester, difficulty: "Média",
        });
        if (!result.success) return setError("Confira os nomes das disciplinas.");
        const normalized = result.data.name.toLowerCase();
        if (seen.has(normalized)) return setError("Esta disciplina já existe. Renomeie ou desmarque a repetida.");
        seen.add(normalized);
        created.push(result.data);
      }
      next = { ...agenda, courses: [...agenda.courses, ...created] };
    } else if (editor.kind === "course") {
      const result = courseSchema.safeParse({ ...data, semester: Number(data.semester), id: course?.id ?? crypto.randomUUID() });
      if (!result.success) return setError("Confira o nome e o semestre.");
      const item = result.data;
      if (agenda.courses.some(c => c.semester === item.semester && c.id !== item.id && c.name.toLowerCase() === item.name.toLowerCase()))
        return setError("Esta disciplina já consta no semestre.");
      next = { ...agenda, semester: item.semester, courses: [...agenda.courses.filter(c => c.id !== item.id), item] };
    } else if (editor.kind === "entry") {
      const result = entrySchema.safeParse({ ...data, id: entry?.id ?? crypto.randomUUID(), done: entry?.done ?? false, minutes: Number(data.minutes) });
      if (!result.success) return setError("Confira os campos, a data e a duração.");
      next = { ...agenda, entries: [...agenda.entries.filter(e => e.id !== result.data.id), result.data] };
    } else {
      if (!restore) return;
      next = restore;
    }
    if (commit(next)) close();
    else setError("Não foi possível salvar. Verifique o espaço disponível e se outra aba alterou a agenda.");
  }
  return <Dialog open onOpenChange={open => { if (!open) close(); }}>
    <DialogContent className="academic-modal">
      <DialogTitle>{heading}</DialogTitle>
      <DialogDescription>{editor.kind === "starter" ? "Cada faculdade monta a grade de um jeito. Ajuste para a sua." :
        editor.kind === "tutor" ? "Revise o pedido antes de enviar. A IA pode errar. Confira as fontes com seu professor." :
        editor.kind === "exam" ? (draft.length
          ? "Escolha os blocos que você quer adicionar à agenda."
          : "Não há dia livre para sugerir: a prova está muito perto, ou os dias antes dela já têm estudo marcado para ela.") :
        "A grade e a agenda ficam neste navegador, separadas por conta. Não inclua dados de pacientes."}</DialogDescription>
      <form className="academic-form" onSubmit={submit}>
        {editor.kind === "starter" && starterNames.map((name, index) => <div key={name} style={{display:"grid",gridTemplateColumns:"minmax(120px, .7fr) minmax(0, 1fr)",gap:8,alignItems:"center"}}>
          <label htmlFor={`starter-selected-${index}`} style={{display:"flex",alignItems:"center",gap:8,minHeight:44}}>
            <input id={`starter-selected-${index}`} type="checkbox" name="starter-selected" value={index} defaultChecked
              style={{width:20,height:20,accentColor:"var(--accent)"}}/>
            {name}
          </label>
          <input aria-label={`Nome de ${name}`} name={`starter-name-${index}`} defaultValue={name} maxLength={90}/>
        </div>)}
        {editor.kind === "course" && <>
          <label>Disciplina<input name="name" autoFocus required maxLength={90} list="course-options" defaultValue={course?.name} placeholder="Escolha ou digite um nome" /></label>
          <datalist id="course-options">{names.map(name => <option key={name}>{name}</option>)}</datalist>
          <div><label>Semestre<select name="semester" defaultValue={course?.semester ?? agenda.semester}>{Array.from({length:12},(_,i) => <option value={i+1} key={i}>{i+1}º</option>)}</select></label>
          <label>Dificuldade<select name="difficulty" defaultValue={course?.difficulty ?? "Média"}>{courseSchema.shape.difficulty.options.map(d => <option key={d}>{d}</option>)}</select></label></div>
        </>}
        {editor.kind === "entry" && <>
          <div><label>Disciplina<select name="course" defaultValue={entry?.course ?? editor.course}>{courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label>Tipo<select name="type" defaultValue={entry?.type}>{entrySchema.shape.type.options.map(t => <option key={t}>{t}</option>)}</select></label></div>
          <label>Assunto ou título<input name="title" required maxLength={90} defaultValue={entry?.title} /></label>
          <label>Módulo (opcional)<input name="module" maxLength={80} defaultValue={entry?.module} /></label>
          <label>Data<input name="date" type="date" required defaultValue={entry?.date ?? date} /></label>
          <div><label>Horário<input name="time" type="time" defaultValue={entry?.time ?? "09:00"} required /></label>
          <label>Duração em minutos<input name="minutes" type="number" min="5" max="720" required defaultValue={entry?.minutes ?? 30}/></label></div>
        </>}
        {editor.kind === "exam" && <>
          <fieldset className="ac-exam-topics">
            <legend>O que cai na prova?</legend>
            <div>{modules.map(module => <button key={module} type="button" aria-pressed={selectedModules.has(module)}
              onClick={() => setSelectedModules(previous => {
                const next = new Set(previous);
                if (next.has(module)) next.delete(module); else next.add(module);
                return next;
              })}>{module}</button>)}</div>
            <label>Outro assunto<input value={otherSubject} onChange={event => setOtherSubject(event.target.value)} maxLength={80}/></label>
          </fieldset>
          {draft.map(item => <label key={item.id} className="ac-exam-draft">
            <input type="checkbox" checked={selectedDraft.has(item.date)} onChange={event => setSelectedDraft(previous => {
              const next = new Set(previous);
              if (event.target.checked) next.add(item.date); else next.delete(item.date);
              return next;
            })}/>
            <span><strong>{item.title}</strong><small>{item.date.split("-").reverse().join("/")} · {item.time} · 50 min</small></span>
          </label>)}
        </>}
        {editor.kind === "tutor" && <>
          <label>Modo<select name="mode">{Object.keys(tutorModes).map(m => <option key={m}>{m}</option>)}</select></label>
          <label>Tema<input name="topic" required maxLength={160} defaultValue={editor.topic} /></label>
        </>}
        {editor.kind === "backup" && <>
          <a download="agenda-flora.json" href={"data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(agenda))}>Baixar grade e agenda em JSON</a>
          <label>Restaurar arquivo<input type="file" accept=".json" onChange={async event => {
            const file = event.target.files?.[0];
            setRestore(undefined);
            setError("");
            if (!file) return;
            try {
              if (file.size > 4000000) throw new Error();
              setRestore(agendaSchema.parse(JSON.parse(await file.text())));
            } catch { setError("Use um arquivo válido da agenda de até 4 MB."); }
          }} /></label>
          {restore && <p>Ao confirmar, você substituirá a grade e a agenda deste navegador por {restore.courses.length} disciplina(s) e {restore.entries.length} atividade(s). Baixe uma cópia antes de prosseguir.</p>}
        </>}
        {error && <p role="alert">{error}</p>}
        <button type="submit" disabled={(editor.kind === "backup" && !restore) || (editor.kind === "exam" && !draft.some(item => selectedDraft.has(item.date)))}>
          {editor.kind === "backup" ? "Confirmar substituição" :
          editor.kind === "tutor" ? "Preparar pedido" :
          editor.kind === "exam" ? "Adicionar à agenda" :
          editor.kind === "starter" ? "Montar meu 1º semestre" : "Salvar"}
        </button>
      </form>
    </DialogContent>
  </Dialog>;
}
