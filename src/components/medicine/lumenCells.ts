import { cardiac } from "./lumenRoutes";
import { mix, smooth } from "./lumenShapes";

/**
 * Hemácias em vaso largo: cada uma tem o seu lugar. Elas não se atravessam, não entram na parede
 * e não cruzam uma valva fechada: quem já entrou nela passa antes de os folhetos se encostarem.
 */
export type Cell = {
  s: number;
  /** Lugar no corte do vaso, em fração da distância até a parede. */
  x: number;
  y: number;
  /** Andar próprio, perto de 1. */
  speed: number;
  /** Onde ela espera diante de uma valva fechada, de 0 (perto) a 1 (longe). */
  hold: number;
  /** O quanto aparece, de 0 a 1. */
  show: number;
};
/** Valva no caminho: `before` e `after` são até onde os folhetos chegam; `left`, os segundos até ela fechar. */
export type Barrier = { s: number; before: number; after: number; closed: number; left: number };
export type CellFlow = {
  lo: number;
  hi: number;
  radius: number;
  speed: (s: number) => number;
  /** Distância do centro à parede, na direção do ângulo. */
  wall: (s: number, theta: number) => number;
  barriers: Barrier[];
  rand: () => number;
};
/** Entre centros: uma folga pequena além do diâmetro. */
export const CELL_GAP = 2.12;

/** Segundos até a valva começar a fechar, no ritmo mostrado. */
export function closesIn(beat: number, type: "av" | "semilunar", rate: number) {
  const at = type === "av" ? cardiac.ventricular[0] : cardiac.ventricular[1] - 0.025;
  return (((((at - beat) % 1) + 1) % 1) * cardiac.period) / rate;
}

const place = (cell: Cell, flow: CellFlow) => {
  const a = flow.rand() * Math.PI * 2,
    q = 0.86 * Math.sqrt(flow.rand());
  cell.x = q * Math.cos(a);
  cell.y = q * Math.sin(a);
  cell.show = 0;
};

/** Mantém a hemácia dentro da parede e, perto de uma valva, longe dos folhetos abertos. */
function hold(cell: Cell, flow: CellFlow) {
  const q = Math.hypot(cell.x, cell.y);
  if (q < 1e-6) return;
  const wall = flow.wall(cell.s, Math.atan2(cell.y, cell.x));
  let top = Math.max(0, 1 - (1.25 * flow.radius) / Math.max(1e-3, wall));
  for (const b of flow.barriers) top = Math.min(top, mix(0.58, 1, smooth((Math.abs(cell.s - b.s) - 0.5 * (b.before + b.after)) / 0.8)));
  if (q > top) {
    cell.x *= top / q;
    cell.y *= top / q;
  }
}
const inZone = (s: number, b: Barrier) => s > b.s - b.before && s < b.s + b.after;

/** Afasta as que se encostam. Devolve quais ainda se tocam depois do ajuste. */
function part(cells: Cell[], order: number[], flow: CellFlow, touching?: Set<number>) {
  const gap = CELL_GAP * flow.radius,
    /** Vaso mais fino onde andam soltas. */
    least = 0.3;
  for (let a = 0; a < order.length; a++) {
    const p = cells[order[a]];
    for (let b = a + 1; b < order.length; b++) {
      const q = cells[order[b]],
        ds = q.s - p.s;
      if (ds >= gap) break;
      // Conta rápida primeiro: quase todos os pares estão longe um do outro.
      const ux = q.x - p.x,
        uy = q.y - p.y;
      if ((ux * ux + uy * uy) * least * least >= gap * gap) continue;
      const wide = flow.wall((p.s + q.s) / 2, Math.atan2(p.y + q.y, p.x + q.x)),
        dx = ux * wide,
        dy = uy * wide,
        far = Math.sqrt(ds * ds + dx * dx + dy * dy);
      if (far >= gap) continue;
      if (touching) {
        if (far < gap * 0.94) touching.add(order[p.show < q.show ? a : b]);
        continue;
      }
      const push = (gap - far) / 2 / Math.max(far, 1e-3),
        px = far < 1e-3 ? gap / 2 / wide : (dx * push) / wide,
        py = (dy * push) / wide;
      p.x -= px;
      p.y -= py;
      q.x += px;
      q.y += py;
      // Só para trás ou para a frente do próprio lado da valva.
      const back = p.s - ds * push,
        on = q.s + ds * push;
      if (!flow.barriers.some((v) => v.closed > 0.2 && (inZone(back, v) || inZone(on, v)))) {
        p.s = back;
        q.s = on;
      }
    }
  }
}

/** Um passo da corrente. `spread`: a câmera saltou e todas se espalham de novo. */
export function stepCells(cells: Cell[], flow: CellFlow, dt: number, spread = false) {
  const { lo, hi, rand, barriers } = flow;
  for (const cell of cells) {
    const from = cell.s;
    let next = from + flow.speed(from) * cell.speed * dt,
      shown = 1;
    for (const b of barriers) {
      const start = b.s - b.before,
        end = b.s + b.after,
        wait = start - 0.05 - cell.hold * 2.2;
      if (b.closed > 0.2) {
        // Fechada: quem está antes espera, e quem ficou no meio some e sai para o lado mais perto.
        if (from <= start && next > wait) next = Math.max(from, Math.min(next, wait));
        else if (inZone(from, b)) {
          next = from + (from < b.s ? -3 : 3) * dt;
          shown = 0;
        }
        if (inZone(next, b)) shown = 0;
      } else if (inZone(from, b) && Number.isFinite(b.left)) next = Math.max(next, from + ((end - from) / Math.max(0.05, b.left - 0.08)) * dt);
      // Aberta, mas quase fechando: só entra quem dá tempo de passar.
      else if (from <= start && next > start && (end - start) / Math.max(0.02, b.left - 0.08) > 5) next = from;
    }
    if (spread || from < lo - 1 || from > hi + 1) {
      next = lo + rand() * (hi - lo);
      place(cell, flow);
      const stuck = barriers.find((b) => b.closed > 0.2 && inZone(next, b));
      if (stuck) next = stuck.s - stuck.before - 0.05 - rand() * 2;
    } else if (next > hi) {
      next = lo + rand() * 0.5;
      place(cell, flow);
    } else if (next < lo) {
      next = hi - rand() * 0.5;
      place(cell, flow);
    }
    cell.s = next;
    cell.show += Math.max(-dt * 14, Math.min(dt * 3.5, shown - cell.show));
    hold(cell, flow);
  }
  const order = cells.map((_, n) => n),
    line = () => order.sort((a, b) => cells[a].s - cells[b].s);
  line();
  for (let k = spread ? 14 : 2; k > 0; k--) {
    part(cells, order, flow);
    line();
    for (const cell of cells) hold(cell, flow);
  }
  // O que ainda se encosta some por um instante, em vez de aparecer uma dentro da outra.
  const touching = new Set<number>();
  part(cells, order, flow, touching);
  for (const n of touching) cells[n].show = Math.max(0, cells[n].show - dt * 20);
  if (spread) cells.forEach((cell, n) => (cell.show = touching.has(n) || barriers.some((b) => b.closed > 0.2 && inZone(cell.s, b)) ? 0 : 1));
}
