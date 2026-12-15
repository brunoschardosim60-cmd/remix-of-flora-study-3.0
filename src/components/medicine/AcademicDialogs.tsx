import { useState, type FormEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { agendaSchema, courseSchema, entrySchema, tutorModes, tutorPrompt, type Agenda, type Course, type Entry } from "@/lib/academicPlan";

export type Editor = { kind: "course"; item?: Course } | { kind: "entry"; item?: Entry; course?: string }
  | { kind: "tutor"; topic?: string } | { kind: "backup" };
const names = ["Anatomia", "Histologia", "Embriologia", "Fisiologia", "Bioquímica", "Genética", "Imunologia",
  "Microbiologia", "Parasitologia", "Patologia", "Farmacologia", "Semiologia", "Clínica médica", "Pediatria",
  "Ginecologia e obstetrícia", "Cirurgia", "Psiquiatria", "Neurologia", "Saúde coletiva", "Medicina de emergência", "Internato"];

export function AcademicDialogs({ editor, agenda, close, commit, date, tutor, level, weak }: {
  editor: Editor; agenda: Agenda; date: string; level: string; weak?: string; close: () => void;
  commit: (next: Agenda) => boolean; tutor: (prompt: string) => void;
}) {
  const [error, setError] = useState("");
  const [restore, setRestore] = useState<Agenda>();
  const courses = agenda.courses.filter(c => c.semester === agenda.semester);
  const entry = editor.kind === "entry" ? editor.item : undefined;
  const course = editor.kind === "course" ? editor.item : undefined;
  const heading = { course: course ? "Editar disciplina" : "Nova disciplina", entry: entry ? "Editar atividade" : "Nova atividade",
    tutor: "Estudar com a Flora", backup: "Cópia da agenda" }[editor.kind];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    let next: Agenda;
    if (editor.kind === "tutor") {
      if (!String(data.topic).trim()) return setError("Informe um tema.");
      tutor(tutorPrompt(data.mode as keyof typeof tutorModes, String(data.topic).trim(), level, agenda.semester, weak));
      close();
      return;
    }
    if (editor.kind === "course") {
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
      <DialogDescription>{editor.kind === "tutor" ? "Revise o pedido antes de enviar. A IA pode errar. Confira as fontes com seu professor." :
        "A grade e a agenda ficam neste navegador, separadas por conta. Não inclua dados de pacientes."}</DialogDescription>
      <form className="academic-form" onSubmit={submit}>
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
        <button type="submit" disabled={editor.kind === "backup" && !restore}>{editor.kind === "backup" ? "Confirmar substituição" : editor.kind === "tutor" ? "Preparar pedido" : "Salvar"}</button>
      </form>
    </DialogContent>
  </Dialog>;
}
