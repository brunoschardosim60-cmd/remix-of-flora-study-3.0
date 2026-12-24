import { useRef, useState } from "react";
import { medicalPathologies as cases, type MedicalPathology } from "@/lib/medicalPathology";
import "./immersive.css";
function shuffle<T>(items: T[]) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
type Result = { id: string; label: string; correct: boolean };
type Props = { record?: (r: Result) => void };
export function PathRound({ record, close }: Props & { close: () => void }) {
  const [deck, change] = useState(() => shuffle(cases)),
    [results, save] = useState<boolean[]>([]);
  const item = deck[results.length],
    missed = deck.filter((_, i) => results[i] === false);
  function restart(items: MedicalPathology[]) {
    save([]);
    change(shuffle(items));
  }
  return (
    <section className="flora-scope">
      <div className="scope-row" style={{ justifyContent: "space-between" }}>
        <div className="scope-tag">Doenças · Casos para resolver</div>
        <button onClick={close}>Voltar ao atlas</button>
      </div>
      {item ? (
        <Case
          key={item.id}
          item={item}
          record={record}
          progress={results.length + 1 + " / " + deck.length}
          next={(correct) => save([...results, correct])}
        />
      ) : (
        <>
          <h2>
            {results.filter(Boolean).length} de {deck.length} casos sem erro
          </h2>
          {deck.map((x, i) => (
            <p key={x.id}>
              {results[i] ? "✓" : "Rever"} · {x.condition}
            </p>
          ))}
          <div className="scope-row">
            {missed.length > 0 && (
              <button className="scope-main" onClick={() => restart(missed)}>
                Repetir os erros
              </button>
            )}
            <button onClick={() => restart(cases)}>Nova rodada</button>
          </div>
        </>
      )}
    </section>
  );
}
function Case({
  item,
  progress,
  record,
  next,
}: Props & { item: MedicalPathology; progress: string; next: (correct: boolean) => void }) {
  const v = item.visuals[1];
  const [zoom, Z] = useState(1),
    [pos, P] = useState([0, 0]),
    drag = useRef<number[]>();
  const [choice, C] = useState<MedicalPathology>(),
    [order, O] = useState<number[]>([]),
    [clue, H] = useState(0),
    [done, D] = useState(false);
  const [options] = useState(() => {
    const a = shuffle(item.stages.map((_, i) => i));
    return a.every((x, i) => i === x) ? a.reverse() : a;
  });
  const ordered = order.every((x, i) => i === x),
    correct = choice === item && ordered;
  function move(x: number, y: number, z = zoom) {
    const clamp = (n: number) => Math.sign(n) * Math.min(Math.abs(n), (z - 1) * 50);
    P([clamp(x), clamp(y)]);
  }
  const hints = [...item.findings, "Exames que ajudam · " + item.tests.join(" · ")];
  return (
    <>
      <h2>
        Caso {progress} · {choice ? item.condition : "Que doença é esta?"}
      </h2>
      <div className="scope-grid">
        <div className="scope-col">
          <div
            className="scope-screen"
            tabIndex={0}
            aria-label="Imagem do caso. Use as setas para deslocar após ampliar."
            style={{
              height: "clamp(265px,42vh,520px)",
              touchAction: zoom > 1 ? "none" : "pan-y",
              cursor: zoom > 1 ? "grab" : "default",
            }}
            onKeyDown={(e) => {
              if (e.key.startsWith("Arrow")) {
                e.preventDefault();
                e.stopPropagation();
                move(
                  pos[0] + (e.key === "ArrowLeft" ? 10 : e.key === "ArrowRight" ? -10 : 0),
                  pos[1] + (e.key === "ArrowUp" ? 10 : e.key === "ArrowDown" ? -10 : 0),
                );
              }
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = [e.clientX, e.clientY, ...pos];
            }}
            onLostPointerCapture={() => (drag.current = undefined)}
            onPointerMove={(e) => {
              const d = drag.current;
              if (d && e.currentTarget.hasPointerCapture(e.pointerId))
                move(
                  d[2] + (100 * (e.clientX - d[0])) / e.currentTarget.clientWidth,
                  d[3] + (100 * (e.clientY - d[1])) / e.currentTarget.clientHeight,
                );
            }}
          >
            <img
              draggable={false}
              src={v.image}
              alt={
                choice
                  ? v.imageAlt
                  : "Imagem de " +
                    {
                      histology: "tecido no microscópio",
                      ultrasound: "ultrassom",
                      gross: "órgão inteiro",
                      comparison: "comparação",
                    }[v.kind]
              }
              style={{
                width: "100%",
                height: "100%",
                objectFit: "contain",
                transform: "translate(" + pos[0] + "%," + pos[1] + "%) scale(" + zoom + ")",
              }}
            />
          </div>
          <label>
            Ampliação {zoom}× · Arraste para explorar
            <input
              type="range"
              min="1"
              max="5"
              step=".25"
              value={zoom}
              onChange={(e) => {
                const z = +e.target.value;
                Z(z);
                move(pos[0], pos[1], z);
              }}
            />
          </label>
          <small>
            {v.source.author} ·{" "}
            <a href={v.source.url} target="_blank" rel="noreferrer">
              {v.source.license} ↗
            </a>
          </small>
          {choice && (
            <>
              <p>{v.caption}</p>
              <p>No órgão sadio · {item.healthy}</p>
              <p>{item.visualLimit}</p>
            </>
          )}
        </div>
        <div className="scope-col">
          {!choice ? (
            <>
              <strong>1 · Escolha a doença</strong>
              <p>
                Olhe bem a imagem antes de pedir pistas. Na vida real, uma imagem sozinha não fecha o diagnóstico nem
                mostra a causa.
              </p>
              {hints.slice(0, clue).map((h) => (
                <p className="scope-note" key={h}>
                  {h}
                </p>
              ))}
              {clue < hints.length && (
                <button onClick={() => H(clue + 1)}>
                  Ver a pista {clue + 1} de {hints.length}
                </button>
              )}
              {cases.map((x) => (
                <button key={x.id} onClick={() => C(x)}>
                  {x.condition}
                </button>
              ))}
            </>
          ) : (
            <>
              <div className="scope-note" role="status">
                <strong>{choice === item ? "Isso mesmo!" : "Não é essa. Você marcou " + choice.condition}</strong>
                <p>{item.pathological}</p>
                {choice !== item && <p>Na doença que você marcou · {choice.pathological}</p>}
              </div>
              {!done ? (
                <>
                  <strong>2 · Ponha em ordem o que acontece</strong>
                  <p>Toque nas etapas, da primeira à última.</p>
                  {order.map((i, j) => (
                    <strong key={i}>
                      {j + 1} · {item.stages[i].title}
                    </strong>
                  ))}
                  {options
                    .filter((i) => !order.includes(i))
                    .map((i) => (
                      <button key={i} onClick={() => O([...order, i])}>
                        {item.stages[i].title}
                      </button>
                    ))}
                  <div className="scope-row">
                    <button disabled={!order.length} onClick={() => O(order.slice(0, -1))}>
                      Desfazer
                    </button>
                    <button
                      className="scope-main"
                      disabled={order.length !== options.length}
                      onClick={() => {
                        D(true);
                        record?.({ id: "pathology:round-" + item.id, label: item.condition, correct });
                      }}
                    >
                      Conferir a ordem
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <strong>{ordered ? "Ordem certa" : "A ordem certa é esta"}</strong>
                  {item.stages.map((s, i) => (
                    <div key={s.title}>
                      <strong>
                        {i + 1} · {s.title}
                      </strong>
                      {order[i] !== i && <p>Você marcou {item.stages[order[i]].title}</p>}
                      <p>{s.description}</p>
                    </div>
                  ))}
                  <a href={item.source.url} target="_blank" rel="noreferrer">
                    {item.source.title} ↗
                  </a>
                  <button className="scope-main" onClick={() => next(correct)}>
                    Próximo caso
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
