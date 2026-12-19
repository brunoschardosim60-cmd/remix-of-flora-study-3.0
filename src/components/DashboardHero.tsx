import { ArrowUpRight, Play, Leaf } from "lucide-react";
import {Link} from "react-router-dom";
interface DailyGoalCard {
  id: "minutes" | "revisions" | "quiz";
  label: string;
  current: number;
  target: number;
  unit: string;
}

interface DashboardHeroProps {
  firstName?: string;
  isLoggedIn: boolean;
  streakDays: number;
  weeklyProgressPercent: number;
  weeklyCompleted: number;
  weeklyTotal: number;
  dailyGoals: DailyGoalCard[];
  todayMinutes: number;
  revisionsCompletedToday: number;
  comebackMode: boolean;
  onPrimaryAction: () => void;
  onFocusAction?: () => void;
  primaryLabel: string;
  timeOfDay?: "morning" | "afternoon" | "evening" | "night";
  minutesAway?: number;
  planner?:React.ReactNode;
  blockMinutes?:number;
  nextTopic?:string;
  due?:number;
}

function greetingLabel(firstName: string | undefined, isLoggedIn: boolean, timeOfDay?: string, minutesAway?: number) {
  if (!isLoggedIn) return "Pronto para estudar?";
  
  let greeting = "Bom te ver";
  if (timeOfDay === "morning") greeting = "Bom dia";
  if (timeOfDay === "afternoon") greeting = "Boa tarde";
  if (timeOfDay === "evening" || timeOfDay === "night") greeting = "Boa noite";

  return firstName ? `${greeting}, ${firstName}` : greeting;
}

export function DashboardHero({
  firstName,
  isLoggedIn,
  streakDays,

  weeklyCompleted,
  weeklyTotal,
  dailyGoals,
  todayMinutes,
  revisionsCompletedToday,

  onPrimaryAction,
  planner,blockMinutes,nextTopic,due=0,
  primaryLabel,
  timeOfDay,
  minutesAway,
}: DashboardHeroProps) {

 const date=new Date().toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long"});
 return <section className="flora-today">
 <header><div><p>{date}</p><h1>{greetingLabel(firstName,isLoggedIn,timeOfDay,minutesAway)}</h1></div>
 <Link to="/analise">Meu desempenho <ArrowUpRight size={16}/></Link></header>
 <div className="flora-day-grid">
 <article className="flora-focus">
 <svg aria-hidden="true" viewBox="0 0 180 240"><path d="M12 252Q145 142 121 -4"/>{[0,1,2,3,4,5,6].map((n)=><g key={n} transform={"translate("+(44+19*n-1.1*n*n)+" "+(222-30*n)+") rotate("+(n%2?34:-57)+") scale("+(1-n*.061)+")"}><path d="M0 0Q-50 -38 0 -101Q41 -47 0 0Z"/><path d="M0 0 Q-8 -45 0 -101 M-3 -34L15 -61 M-4 -51L-20 -70"/></g>)}</svg>
 <p><Leaf size={16}/>Próxima sessão</p>
 <h2>{nextTopic||"O que vamos estudar?"}</h2>
 <span>{blockMinutes?blockMinutes+" min · Plano de hoje":due?due+(due===1?" revisão pendente":" revisões pendentes"):nextTopic?"Continue de onde parou.":"Escolha uma matéria ou crie seu primeiro tema."}</span>
 <div className="flex flex-wrap gap-2 mt-auto"><button onClick={onPrimaryAction}><Play size={15} fill="currentColor"/>{primaryLabel}</button>{planner}</div>
 </article>
 <article className="flora-targets"><div><h2>Metas de hoje</h2><Link to="/metas" aria-label="Ver metas"><ArrowUpRight size={18}/></Link></div>
 {dailyGoals.map(g=><div key={g.id}><span>{{minutes:"Tempo de estudo",revisions:"Revisões",quiz:"Quizzes"}[g.id]}</span><b>{g.id==="minutes"?todayMinutes:g.id==="revisions"?revisionsCompletedToday:g.current} / {g.target}{g.id==="minutes"?" min":""}</b><progress value={g.id==="minutes"?todayMinutes:g.id==="revisions"?revisionsCompletedToday:g.current} max={Math.max(1,g.target)}/></div>)}
 </article></div>
 <footer><span><b>{streakDays}</b> {streakDays===1?"dia seguido":"dias seguidos"}</span><span><b>{weeklyCompleted} de {weeklyTotal}</b> revisões na semana</span></footer>
 </section>
}
