import { DeckTransfer } from "./DeckTransfer";
import { useEffect, useState } from "react";
import type { CardInput } from "ts-fsrs";
import { reviewCard } from "./medicalFsrs";
import { toast } from "sonner";
import { Eye, Layers } from "lucide-react";
import { medicalPathologies } from "@/lib/medicalPathology";
import {
  medicalSources,
  medicalQuestions,
  anatomyStructures,
  atlasImageForStructure,
  preferredAnatomyView,
  anatomyPositionFor,
  type BodyLayer,
} from "@/lib/medicineData";
import { medicalInstruments } from "@/lib/medicalInstruments";
import { medicineStorage } from "@/lib/medicineStorage";

const grades = ["Errei", "Difícil", "Bom", "Fácil"];
type Deck = Record<string, CardInput>;
type Flash = {
  id: string;
  image?: string;
  question: string;
  answer: string;
  explain?: string;
  link?: string;
  spot?: { x: number; y: number };
};
const anatomyLayers: { layer: BodyLayer; name: string }[] = [
  { layer: "skeletal", name: "Ossos" },
  { layer: "muscular", name: "Músculos" },
  { layer: "vascular", name: "Vasos" },
  { layer: "nervous", name: "Nervos" },
  { layer: "surface", name: "Regiões do corpo" },
];

function anatomyCardsForLayer(layer: BodyLayer): Flash[] {
  return anatomyStructures.flatMap((structure) => {
    if (structure.layer !== layer) return [];
    const view = preferredAnatomyView(structure);
    const spot = anatomyPositionFor(structure, view);
    if (!spot || spot.hidden) return [];
    return [{
      id: "atlas-" + structure.id,
      image: atlasImageForStructure(structure, view),
      question: "Qual estrutura está coberta?",
      answer: structure.name,
      explain: structure.function,
      link: medicalSources[structure.sourceId]?.url,
      spot,
    }];
  });
}

export function anatomyDecksForReview(): Record<string, Flash[]> {
  const decks: Record<string, Flash[]> = { Anatomia: anatomyCardsForLayer("organs") };
  for (const { layer, name } of anatomyLayers) {
    const cards = anatomyCardsForLayer(layer);
    if (cards.length >= 4) decks[name] = cards;
  }
  return decks;
}

const baseDecks: Record<string, Flash[]> = {
  ...anatomyDecksForReview(),
  Patologia: medicalPathologies.flatMap((p) =>
    p.hotspots.map((h) => ({
      id: p.id + "-" + h.id,
      image: p.image,
      question: "Qual alteração está nesta região?",
      answer: h.label,
      explain: h.description,
      spot: h,
      link: p.source.url,
    })),
  ),
  Instrumentos: medicalInstruments
    .filter((i) => i.image)
    .map((i) => ({
      id: "instrument-" + i.id,
      image: i.image!,
      question: "Qual é o instrumento e sua finalidade?",
      answer: i.name,
      explain: i.function + " " + i.recognition.join(". "),
      link: medicalSources[i.sourceId]?.url,
    })),
};

const time = (v: CardInput) => new Date(v.due).getTime();
const key = "fsrs-medical-v1";
const deckLabel = (name: string) => (name === "Anatomia" ? "Órgãos" : name);
function medicalDecksForUser(userId: string): Record<string, Flash[]> {
  const store = medicineStorage(userId);
  const mine = store.loadMedicineState<Flash[]>("desk-cards-v1", []);
  const missed = new Set(
    store.loadMedicineState<{ missedIds?: string[] }[]>("exams-v1", []).flatMap((r) => r.missedIds ?? []),
  );
  return {
    ...baseDecks,
    "Meus cartões": mine,
    "Erros de simulados": medicalQuestions
      .filter((q) => missed.has(q.id))
      .map((q) => ({
        id: "exam-" + q.id,
        question: q.prompt,
        answer: q.options[q.answer],
        explain: q.explanation,
        link: medicalSources[q.sourceId]?.url,
      })),
  };
}
/** Cartões vencidos que ainda existem em algum baralho, e o baralho com mais deles. */
export function overdueCardsForUser(userId: string, now = Date.now()): { total: number; deck?: string } {
  const store = medicineStorage(userId);
  const cards = store.loadMedicineState<Deck>(key, {});
  let best: string | undefined;
  let highest = 0;
  let total = 0;
  for (const [name, deck] of Object.entries(medicalDecksForUser(userId))) {
    const overdue = deck.filter((card) => cards[card.id] && time(cards[card.id]) <= now).length;
    total += overdue;
    if (overdue > highest) {
      best = name;
      highest = overdue;
    }
  }
  return { total, deck: best };
}
export function MedicalCards({ userId, personal = false }: { userId: string; personal?: boolean }) {
  const store = medicineStorage(userId);

  const [decks, setDecks] = useState<Record<string, Flash[]>>(() => {
    if (personal) return { "Meus cartões": store.loadMedicineState<Flash[]>("desk-cards-v1", []) };
    return medicalDecksForUser(userId);
  });
  const [deck, setDeck] = useState(() => {
    if (personal) return "Meus cartões";
    const wanted = new URLSearchParams(location.search).get("deck") ?? "";
    return wanted === "erros" ? "Erros de simulados" : Object.keys(decks).includes(wanted) ? wanted : "Anatomia";
  });

  const [cards, setCards] = useState(() => store.loadMedicineState<Deck>(key, {}));
  const [revealed, setRevealed] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [saved, setSaved] = useState("");
  const due = (c: Flash) => (cards[c.id] ? time(cards[c.id]) : Infinity);
  const queue = decks[deck].filter((c) => !cards[c.id] || due(c) <= now).sort((a, b) => due(a) - due(b));
  const current = queue[0];
  const seen = decks[deck].filter((c) => cards[c.id]);
  const next = Math.min(...seen.map(due));
  useEffect(() => {
    if (!current && Number.isFinite(next)) {
      const t = setTimeout(
        () => setNow(Date.now()),
        Math.min(86400000, Math.max(100, next - Date.now() + 50)),
      );
      return () => clearTimeout(t);
    }
  }, [current, next]);
  function grade(n: 1 | 2 | 3 | 4) {
    const latest = store.loadMedicineState<Deck>(key, {});
    if (JSON.stringify(latest[current.id]) !== JSON.stringify(cards[current.id])) {
      setCards(latest);
      setRevealed(false);
      toast.info("Revisão atualizada em outra aba.");
      return;
    }
    const reviewed = reviewCard(cards[current.id], n, new Date());
    const update = { ...latest, [current.id]: reviewed };
    if (!store.saveMedicineState(key, update)) {
      toast.error("Sem espaço para salvar a revisão.");
      return;
    }
    setCards(update);
    setRevealed(false);
    setNow(Date.now());
    setSaved(
      current.answer +
        " · " +
        reviewed.due.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }),
    );
  }
  return (
    <div className="academic med-study">
      <header className="ac-heading">
        <div>
          <span className="ac-caption">Revisão espaçada · cada cartão volta no dia certo</span>
          <h1>Cartões</h1>
        </div>
        <div className="ac-heading-actions">
          <select
            aria-label="Baralho"
            value={deck}
            style={{ width: "100%" }}
            onChange={(e) => {
              setDeck(e.target.value);
              setRevealed(false);
              setSaved("");
              setNow(Date.now());
            }}
          >
            {Object.keys(decks).map((d) => (
              <option key={d} value={d}>{deckLabel(d)}</option>
            ))}
          </select>
        </div>
      </header>
      <div className="ms-grid">
        <section className="ac-sheet ms-form">
          {current ? (
            <>
              <div className="ms-row">
                <span className="ac-caption">
                  {current.spot ? "Cartão com imagem" : current.image ? "Reconheça a imagem" : "Responda de memória"}
                </span>
                <small>{cards[current.id] ? "Revisão" : "Novo cartão"}</small>
              </div>
              <h2>{current.question}</h2>
              {current.image && (
                <div className="ms-image">
                  <div>
                    <img
                      key={current.image}
                      src={current.image}
                      alt={revealed ? current.answer : "Prancha de estudo"}
                    />
                    {current.spot && (
                      <span
                        data-revealed={revealed}
                        style={{ left: current.spot.x + "%", top: current.spot.y + "%" }}
                      >
                        {revealed ? "" : "?"}
                      </span>
                    )}
                  </div>
                </div>
              )}
              {!revealed ? (
                <button className="ac-primary" onClick={() => setRevealed(true)}>
                  <Eye />
                  Revelar resposta
                </button>
              ) : (
                <>
                  <h2>{current.answer}</h2>
                  {current.explain && <p>{current.explain}</p>}
                  {current.link && (
                    <a target="_blank" rel="noreferrer" href={current.link}>
                      Consultar referência
                    </a>
                  )}
                  <div className="ms-row">
                    {([1, 2, 3, 4] as const).map((n) => (
                      <button className="ms-grade" key={n} onClick={() => grade(n)}>
                        {grades[n - 1]}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              <h2>
                {decks[deck].length
                  ? "Revisões em dia"
                  : deck === "Meus cartões"
                    ? "Crie seu primeiro cartão na mesa de estudo."
                    : "Os erros dos últimos 40 simulados aparecerão aqui."}
              </h2>
              {Number.isFinite(next) && <p>Próxima revisão em {new Date(next).toLocaleString("pt-BR")}</p>}
            </>
          )}
        </section>
        <aside className="ac-sheet ms-form">
          <span className="ac-caption">
            <Layers /> {deckLabel(deck)}
          </span>
          <h2>{queue.length} {queue.length === 1 ? "disponível" : "disponíveis"}</h2>
          <p>
            {decks[deck].length - seen.length} novo{decks[deck].length - seen.length === 1 ? "" : "s"} · {queue.filter((c) => cards[c.id]).length} para revisar
          </p>
          <progress max={decks[deck].length || 1} value={seen.length} />
          <p>
            {seen.length} de {decks[deck].length} {decks[deck].length === 1 ? "cartão visto" : "cartões vistos"}
          </p>
          <p>
            Relembre antes de revelar a resposta. Sua avaliação determina o próximo intervalo. O histórico
            fica neste navegador.
          </p>
          {deck === "Meus cartões" && (
            <DeckTransfer
              userId={userId}
              onMerge={({ cards, reviews }) => {
                setCards(reviews);
                setDecks((prev) => ({ ...prev, "Meus cartões": cards }));
                setSaved("");
                setRevealed(false);
                setNow(Date.now());
              }}
            />
          )}
          {saved && (
            <div role="status">
              <b>Reagendado</b>
              <p>{saved}</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
