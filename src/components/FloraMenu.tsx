import { Link } from "react-router-dom";
import { Flower2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  LayoutGrid,
  CalendarDays,
  NotebookPen,
  Target,
  Stethoscope,
  ExternalLink,
  BookOpen,
  Sparkles,
  FileText,
  BarChart3,
  Swords,
  Camera,
  Clock,
  Library,
  Settings,
  PanelLeft,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useStudentObjetivo } from "@/hooks/useStudentObjetivo";
import {
  Command,
  CommandInput,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export function FloraMenu({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const { bancoRoute, bancoLabel } = useStudentObjetivo(user);
  const navigate = useNavigate(),
    location = useLocation();
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        !(e.target instanceof HTMLElement && e.target.isContentEditable) &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const groups = navigation(bancoRoute, bancoLabel);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flora-app-menu inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-border p-2 text-sm font-medium hover:bg-muted"
        title="Ferramentas do Flora · Ctrl K"
        aria-label="Ferramentas do Flora"
        aria-expanded={open}
      >
        <LayoutGrid size={17} />
        {!compact && <span className="hidden sm:inline">Ferramentas</span>}
      </button>
      <DialogContent className="max-w-[min(94vw,480px)] gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Ferramentas do Flora</DialogTitle>
        <DialogDescription className="sr-only">Busque uma ferramenta ou escolha uma opção.</DialogDescription>
        <Command>
          <div className="pr-10">
            <CommandInput placeholder="Buscar no Flora…" />
          </div>
          <CommandList className="max-h-[min(68dvh,570px)] px-2 pb-2">
            <CommandEmpty>Nenhuma ferramenta encontrada.</CommandEmpty>
            {groups.map(([name, entries]) => (
              <CommandGroup heading={name} key={name}>
                {entries.map(([label, path, Icon]) => (
                  <CommandItem
                    key={path}
                    value={label}
                    onSelect={() => {
                      setOpen(false);
                      if (path === "/medicina") window.open(path, "_blank", "noopener,noreferrer");
                      else navigate(path);
                    }}
                    className="cursor-pointer gap-3 py-2.5"
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                    {path === "/medicina" && (
                      <ExternalLink className="ml-auto h-4 w-4" aria-label="Abre em nova aba" />
                    )}
                    {path.split("?")[0] === location.pathname && (
                      <span className="ml-auto text-xs">Atual</span>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

function navigation(bancoRoute: string, bancoLabel: string) {
  const groups: [string, [string, string, typeof Target][]][] = [
    [
      "Meu espaço",
      [
        ["Início e cronograma", "/", CalendarDays],
        ["Meus cadernos", "/notebooks", NotebookPen],
        ["Mesa de estudo · PDF", "/notebooks/mesa", PanelLeft],
      ],
    ],
    ["Cursos", [["Medicina", "/medicina", Stethoscope]]],
    [
      "Estudar",
      [
        ["Flora IA", "/flora", Sparkles],
        ["Explicar foto", "/explica-foto", Camera],
        [bancoLabel + " de questões", bancoRoute, Library],
        ["Redação", "/redacao", FileText],
        ["Simulado semanal", "/simulado-semanal", Clock],
        ["Simulado ENEM", "/simulado-enem", BookOpen],
        ["Batalha de quiz", "/quiz-battle", Swords],
      ],
    ],
    [
      "Acompanhamento",
      [
        ["Minhas metas", "/metas", Target],
        ["Análise de desempenho", "/analise", BarChart3],
        ["Configurações", "/settings", Settings],
      ],
    ],
  ];

  return groups;
}
export function FloraLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { bancoRoute, bancoLabel } = useStudentObjetivo(user);
  const { pathname } = useLocation();
  const groups = navigation(bancoRoute, bancoLabel);
  const visible =
    user &&
    groups.some(([, entries]) => entries.some(([, path]) => path.split("?")[0] === pathname)) &&
    pathname !== "/medicina";
  if (!visible) return <>{children}</>;
  return (
    <div className="flora-layout">
      <aside className="flora-rail">
        <Link className="flora-logo" to="/">
          <Flower2 /> Flora <i>Study</i>
        </Link>
        <nav aria-label="Áreas do Flora">
          {groups.map(([group, links]) => (
            <section key={group}>
              <h2>{group}</h2>
              {links.map(([name, url, Icon]) => (
                <Link
                  key={url}
                  to={url}
                  target={url === "/medicina" ? "_blank" : undefined}
                  rel={url === "/medicina" ? "noopener noreferrer" : undefined}
                  aria-current={pathname === url.split("?")[0] ? "page" : undefined}
                >
                  <Icon />
                  {name}
                  {url === "/medicina" && <ExternalLink className="ml-auto" aria-label="Abre em nova aba" />}
                </Link>
              ))}
            </section>
          ))}
        </nav>
      </aside>
      <div className="flora-body">{children}</div>
    </div>
  );
}
