import { useMemo, useState } from "react";
import { Expand, X } from "lucide-react";
import { mapPlates } from "./lumenMapData";
import { mapLegs, mapSpot, plateInfo, type PlateId } from "./lumenMapPath";
import type { LumenRoute, PreparedRoute, RouteId } from "./lumenRoutes";

const src = (plate: PlateId) => `/medicine/mapa/${plate}.webp`;
const path = (pts: readonly (readonly [number, number])[]) => pts.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ");

/** Mapa do corpo: mostra em que parte da pessoa a câmera está. Um toque abre o mapa grande, que leva a qualquer trecho. */
export function LumenMap({ id, route, prepared: P, s, name: here, go }: { id: RouteId; route: LumenRoute; prepared: PreparedRoute; s: number; name?: string; go: (s: number) => void }) {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<PlateId>();
  const legs = useMemo(() => mapLegs(id, route, P), [id, route, P]);
  const spot = mapSpot(legs, s);
  if (!spot) return null;
  const { plate } = spot.leg,
    info = plateInfo[plate],
    [w, h] = mapPlates[plate].size;
  // Janela 3:4 que segue o ponto sem sair da imagem.
  const high = Math.min(h, (w * 4) / 3, spot.zoom),
    wide = high * 0.75;
  const clamp = (n: number, max: number) => Math.min(Math.max(0, max), Math.max(0, n));
  const x = clamp(spot.at[0] - wide / 2, w - wide),
    y = clamp(spot.at[1] - high * 0.5, h - high);
  const name = here ?? route.regions.find((r) => r.id === spot.leg.region)?.name ?? "";
  const plates = [...new Set(legs.map((l) => l.plate))];
  const shown = chosen && plates.includes(chosen) ? chosen : plate;

  const drawing = (which: PlateId, unit: number) => {
    const mine = legs.filter((l) => l.plate === which),
      now = mine.indexOf(spot.leg);
    const past = mine.filter((l) => l.to <= spot.leg.from);
    return (
      <svg viewBox={`0 0 ${mapPlates[which].size.join(" ")}`} style={{ strokeWidth: unit * 2.6 }} aria-hidden="true">
        {mine.map((l) => (
          <polyline key={l.region} points={path(l.pts)} />
        ))}
        {past.map((l) => (
          <polyline key={l.region} className="past" points={path(l.pts)} />
        ))}
        {now >= 0 && (
          <>
            <polyline className="past" points={path(spot.done)} />
            <circle className="halo" cx={spot.at[0]} cy={spot.at[1]} r={unit * 9} />
            <circle cx={spot.at[0]} cy={spot.at[1]} r={unit * 4.6} style={{ strokeWidth: unit * 1.6 }} />
          </>
        )}
      </svg>
    );
  };
  const sides = (which: PlateId) =>
    plateInfo[which].view === "de frente" ? (
      <>
        <b className="side" style={{ left: 5 }} title="Lado direito da pessoa">
          D
        </b>
        <b className="side" style={{ right: 5 }} title="Lado esquerdo da pessoa">
          E
        </b>
      </>
    ) : null;
  const [bx, by, bw, bh] = info.body;

  return (
    <>
      <button className="lx-map" aria-label={`Você está em: ${name}. ${info.place}, visto ${info.view}. Abrir o mapa grande`} onClick={() => setOpen(true)}>
        <div className="lx-map-view">
          <div key={plate} className="lx-map-plate" style={{ width: `${(w / wide) * 100}%`, aspectRatio: `${w} / ${h}`, transform: `translate(${(-x / w) * 100}%, ${(-y / h) * 100}%)` }}>
            <img src={src(plate)} alt="" draggable={false} />
            {drawing(plate, wide / 200)}
          </div>
          {sides(plate)}
          <Expand className="lx-map-more" />
        </div>
        <div className="lx-map-body" aria-hidden="true">
          <img src={src("corpo")} alt="" draggable={false} />
          <svg viewBox="0 0 640 1740">
            <rect x={bx} y={by} width={bw} height={bh} rx="26" />
          </svg>
        </div>
        <span className="lx-map-name">
          <small>Você está aqui</small>
          {name}
        </span>
      </button>

      {open && (
        <div className="lx-atlas" role="dialog" aria-modal="true" aria-label="Mapa do caminho no corpo" onClick={(e) => e.target === e.currentTarget && setOpen(false)} onKeyDown={(e) => (e.key === "Escape" ? (e.stopPropagation(), setOpen(false)) : undefined)}>
          <div className="lx-atlas-box">
            <header>
              <h2>
                {plateInfo[shown].place} <small>visto {plateInfo[shown].view}</small>
              </h2>
              <button autoFocus aria-label="Fechar o mapa" onClick={() => setOpen(false)}>
                <X />
              </button>
            </header>
            {plates.length > 1 && (
              <nav aria-label="Partes do corpo neste caminho">
                {plates.map((p) => (
                  <button key={p} aria-pressed={p === shown} onClick={() => setChosen(p)}>
                    {plateInfo[p].place}
                    {p === plate && <i title="Você está aqui" />}
                  </button>
                ))}
              </nav>
            )}
            <div className="lx-atlas-main">
              <div className="lx-atlas-plate" style={{ aspectRatio: mapPlates[shown].size.join(" / ") }}>
                <img src={src(shown)} alt={`${plateInfo[shown].place}, visto ${plateInfo[shown].view}`} />
                {drawing(shown, mapPlates[shown].size[0] / 420)}
                {sides(shown)}
              </div>
              <ol>
                {legs
                  .filter((l) => l.plate === shown && !l.region.endsWith("-divisao"))
                  .map((l) => (
                    <li key={l.region}>
                      <button
                        aria-current={l === spot.leg ? "step" : undefined}
                        onClick={() => {
                          go(l.from + Math.min(0.15, (l.to - l.from) / 4));
                          setChosen(undefined);
                          setOpen(false);
                        }}
                      >
                        {l.name}
                      </button>
                    </li>
                  ))}
              </ol>
            </div>
            <p>
              Toque em um nome para ir até lá. Imagem feita com os modelos Z-Anatomy (CC BY-SA 4.0) e Human Reference Atlas (CC BY 4.0). Os trechos microscópicos aparecem bem maiores do que são.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
