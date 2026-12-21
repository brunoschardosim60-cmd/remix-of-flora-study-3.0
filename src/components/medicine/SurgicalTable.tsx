import { useMemo, useState } from "react";
import { Check, ExternalLink, RotateCcw } from "lucide-react";
import { medicalInstruments, surgicalTableSource, surgicalTimes, timeOf, type SurgicalTimeId } from "@/lib/medicalInstruments";
import { medicalSources } from "@/lib/medicineData";

function shuffled<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[k]] = [copy[k], copy[i]];
  }
  return copy;
}

/**
 * Monte a mesa: escolha um instrumento da bandeja e toque no quadrante do tempo cirúrgico em que ele é usado.
 * Clique e toque, sem arrastar, para funcionar igual no celular.
 */
export function SurgicalTable({ onOpen }: { onOpen?: (id: string) => void }) {
  const tray = useMemo(() => shuffled(surgicalTimes.flatMap((time) => time.ids)), []);
  const [order, setOrder] = useState(tray);
  const [placed, setPlaced] = useState<Record<string, SurgicalTimeId>>({});
  const [picked, setPicked] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [misses, setMisses] = useState(0);
  const left = order.filter((id) => !placed[id]);
  const done = !left.length;
  const source = medicalSources[surgicalTableSource];
  const byId = (id: string) => medicalInstruments.find((item) => item.id === id)!;

  function drop(time: SurgicalTimeId) {
    if (!picked) {
      setMessage({ ok: false, text: "Escolha primeiro um instrumento da bandeja." });
      return;
    }
    const item = byId(picked);
    const right = timeOf(picked)!;
    if (right === time) {
      setPlaced((p) => ({ ...p, [picked]: time }));
      setMessage({ ok: true, text: `${item.name} vai na ${surgicalTimes.find((t) => t.id === time)!.name.toLowerCase()}. ${item.function}` });
      setPicked(null);
    } else {
      setMisses((n) => n + 1);
      setMessage({
        ok: false,
        text: `Ainda não. Pense no que ${item.name.toLowerCase()} faz: ${item.summary.charAt(0).toLowerCase()}${item.summary.slice(1)}`,
      });
    }
  }
  function restart() {
    setOrder(shuffled(tray));
    setPlaced({});
    setPicked(null);
    setMessage(null);
    setMisses(0);
  }

  return (
    <section className="med-surgical-table">
      <header>
        <div>
          <span className="med-eyebrow">MESA CIRÚRGICA · TEMPOS DA CIRURGIA</span>
          <h2>Monte a mesa</h2>
          <p>
            A cirurgia se faz em três operações fundamentais: <b>diérese</b>, <b>hemostasia</b> e <b>síntese</b>. A
            mesa do instrumentador é dividida em quatro quadrantes, um para cada grupo e um para os auxiliares. Assim
            ele acompanha a sequência da cirurgia e sabe onde buscar cada peça.
          </p>
        </div>
        <div className="med-surgical-score">
          <span>
            <strong>{Object.keys(placed).length}</strong> de {tray.length} na mesa
          </span>
          <span>
            <strong>{misses}</strong> tentativas erradas
          </span>
          <button onClick={restart}>
            <RotateCcw /> Recomeçar
          </button>
        </div>
      </header>

      <div className="med-surgical-tray" aria-label="Bandeja de instrumentos">
        {done ? (
          <p className="med-surgical-done">
            <Check /> Mesa montada. Toque num instrumento da mesa para revê-lo no catálogo.
          </p>
        ) : (
          left.map((id) => {
            const item = byId(id);
            return (
              <button key={id} aria-pressed={picked === id} onClick={() => setPicked(picked === id ? null : id)}>
                {item.image && <img src={item.image} alt="" loading="lazy" />}
                <span>{item.name}</span>
              </button>
            );
          })
        )}
      </div>
      {message && <p className={`med-surgical-message ${message.ok ? "ok" : "retry"}`} role="status">{message.text}</p>}

      <div className="med-surgical-grid">
        {surgicalTimes.map((time) => {
          const here = order.filter((id) => placed[id] === time.id);
          return (
            <div key={time.id} className={`med-surgical-quadrant ${picked ? "ready" : ""}`}>
              <button className="med-surgical-drop" aria-label={`Colocar no quadrante de ${time.name}`} onClick={() => drop(time.id)}>
                <strong>{time.name}</strong>
                <small>{time.goal}</small>
              </button>
              <div>
                {here.map((id) => (
                  <button key={id} onClick={() => onOpen?.(id)} title="Ver no catálogo">
                    {byId(id).image && <img src={byId(id).image} alt="" loading="lazy" />}
                    {byId(id).name}
                  </button>
                ))}
              </div>
              {(done || !time.ids.length) && <em>{time.others}</em>}
            </div>
          );
        })}
      </div>
      <footer>
        <span>A disposição exata da mesa varia com a cirurgia, o cirurgião e o serviço.</span>
        {source && (
          <a href={source.url} target="_blank" rel="noreferrer">
            {source.organization} · {source.title} <ExternalLink />
          </a>
        )}
      </footer>
    </section>
  );
}
