import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Check, Sparkles, Crown, Rocket, ArrowLeft } from "lucide-react";

// Só entra aqui o que já existe no site. Pro e Premium mudam apenas os limites diários da Flora
// e continuam "em breve" até haver pagamento de verdade.
const PLANS = [
  {
    id: "free",
    name: "Grátis",
    price: "R$ 0",
    period: "para sempre",
    icon: Sparkles,
    desc: "Tudo o que o site tem hoje.",
    features: [
      "Cadernos digitais",
      "Revisão espaçada automática",
      "Bancos de questões do ENEM e de concursos",
      "Medicina com atlas 3D, cartões e simulados",
      "Conversa com a Flora, com limite diário",
    ],
    cta: "Começar grátis",
    available: true,
  },
  {
    id: "pro",
    name: "Pro",
    price: "R$ 19",
    period: "/mês",
    icon: Rocket,
    desc: "Para quem usa a Flora todos os dias.",
    features: ["Tudo do plano Grátis", "Limites diários maiores na Flora"],
    cta: "Em breve",
    available: false,
  },
  {
    id: "premium",
    name: "Premium",
    price: "R$ 39",
    period: "/mês",
    icon: Crown,
    desc: "Para quem quer o máximo da Flora.",
    features: ["Tudo do plano Pro", "Os maiores limites diários da Flora"],
    cta: "Em breve",
    available: false,
  },
];

export default function Pricing() {
  useEffect(() => {
    document.title = "Planos — StudyFlow";
  }, []);

  return (
    <div className="touch-page min-h-dvh bg-background text-foreground">
      <header className="border-b border-border/60 sticky top-0 bg-background/80 backdrop-blur z-10">
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-16 py-3 flex items-center justify-between">
          <Link to="/" className="flex min-h-11 items-center gap-2 pr-3 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-4 h-4" /> Voltar
          </Link>
          <span className="font-heading font-bold">StudyFlow · Planos</span>
          <div className="w-16" />
        </div>
      </header>

      <section className="w-full px-4 sm:px-6 lg:px-10 xl:px-16 py-12 text-center">
        <h1 className="font-heading text-4xl md:text-5xl font-bold tracking-tight">Escolha seu plano</h1>
        <p className="mt-4 text-muted-foreground max-w-xl mx-auto">
          Comece grátis. Os planos pagos ainda não estão à venda.
        </p>
      </section>

      <section className="w-full px-4 sm:px-6 lg:px-10 xl:px-16 pb-16 grid grid-cols-1 md:grid-cols-3 gap-5">
        {PLANS.map((plan) => (
          <div
            key={plan.id}
            className={`relative rounded-3xl border p-6 flex flex-col ${
              plan.available
                ? "border-primary bg-primary/5 shadow-lg ring-1 ring-primary/20"
                : "border-border bg-card"
            }`}
          >
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center">
                <plan.icon className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="font-heading font-bold text-xl">{plan.name}</h2>
                <p className="text-xs text-muted-foreground">{plan.desc}</p>
              </div>
            </div>
            <div className="mt-5 flex items-baseline gap-1">
              <span className="text-4xl font-bold font-heading">{plan.price}</span>
              <span className="text-sm text-muted-foreground">{plan.period}</span>
            </div>
            <ul className="mt-5 space-y-2 flex-1">
              {plan.features.map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm">
                  <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" /> <span>{f}</span>
                </li>
              ))}
            </ul>
            {plan.available ? (
              <Button asChild size="lg" className="mt-6 w-full font-semibold">
                <Link to="/auth">{plan.cta}</Link>
              </Button>
            ) : (
              <Button size="lg" variant="outline" disabled className="mt-6 w-full font-semibold">
                {plan.cta}
              </Button>
            )}
          </div>
        ))}
      </section>

      <footer className="border-t border-border/60">
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-16 py-6 text-center text-xs text-muted-foreground">
          Hoje o site é gratuito. Os preços do Pro e do Premium são uma previsão e podem mudar.
        </div>
      </footer>
    </div>
  );
}
