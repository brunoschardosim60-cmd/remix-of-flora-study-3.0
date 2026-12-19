import { FloraMenu } from "@/components/FloraMenu";
import { useNavigate } from "react-router-dom";
import { BookOpen, NotebookPen, Sun, Moon, CircleDot, Settings, Library, Stethoscope } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { CustomThemeDialog } from "@/components/CustomThemeDialog";
import { prefetchRoute } from "@/lib/prefetch";
import type { User } from "@supabase/supabase-js";

interface Props {
  user: User | null;
  bancoRoute: string;
  bancoLabel: string;
  onSignOut?: () => void;
}

export function DashboardHeader({ user, bancoRoute, bancoLabel }: Props) {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();

  const cycleTheme = () => {
    if (theme === "light") setTheme("dark");
    else if (theme === "dark") setTheme("black");
    else setTheme("light");
  };
  const ThemeIcon = theme === "light" ? Sun : theme === "dark" ? Moon : CircleDot;

  return (
    <header className="flora-bar border-b border-border bg-card sticky top-0 z-10">
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-16 py-3 flex items-center gap-2 sm:gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary hidden sm:flex xl:hidden items-center justify-center">
          <BookOpen className="w-5 h-5 text-primary-foreground" />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="font-heading font-bold text-lg sm:text-xl">
            <span className="xl:hidden">Flora Study</span>
            <span className="hidden xl:inline">Hoje</span>
          </h1>
          <p className="text-xs text-muted-foreground hidden lg:block">Painel de estudos</p>
        </div>
        <div className="hidden lg:flex xl:hidden items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => navigate("/notebooks")}
            onMouseEnter={() => prefetchRoute("/notebooks")}
          >
            <NotebookPen className="w-4 h-4" /> Cadernos
          </Button>
          {user && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 border-emerald-200/70 bg-emerald-50/50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-100"
              asChild
              onMouseEnter={() => prefetchRoute("/medicina")}
            >
              <a
                href="/medicina"
                target="_blank"
                rel="noopener noreferrer"
                title="Abrir Medicina em nova aba"
              >
                <Stethoscope className="w-4 h-4" /> Medicina ↗
              </a>
            </Button>
          )}
          {user && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => navigate(bancoRoute)}
              onMouseEnter={() => prefetchRoute(bancoRoute)}
            >
              <Library className="w-4 h-4" /> {bancoLabel}
            </Button>
          )}
        </div>
        <div className="flex items-center gap-1">
          {user && <FloraMenu />}
          <CustomThemeDialog />
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            onClick={cycleTheme}
            aria-label="Trocar tema"
          >
            <ThemeIcon className="w-4 h-4" />
          </Button>
          {user && (
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              onClick={() => navigate("/settings")}
              aria-label="Configurações"
            >
              <Settings className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>
      {user && (
        <nav
          className="flex lg:hidden border-t border-border justify-evenly py-2 text-sm"
          aria-label="Atalhos"
        >
          <Button size="sm" variant="ghost" onClick={() => navigate("/notebooks")}>
            <NotebookPen size={16} />
            Cadernos
          </Button>
          <Button size="sm" variant="ghost" asChild>
            <a href="/medicina" target="_blank" rel="noopener noreferrer" title="Abrir Medicina em nova aba">
              <Stethoscope size={16} /> Medicina ↗
            </a>
          </Button>
          <Button size="sm" variant="ghost" onClick={() => navigate(bancoRoute)}>
            <Library size={16} />
            Banco
          </Button>
        </nav>
      )}
    </header>
  );
}
