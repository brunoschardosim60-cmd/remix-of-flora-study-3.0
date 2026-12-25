import { describe, expect, it } from "vitest";
import { closesIn, stepCells, type Barrier, type Cell, type CellFlow } from "./lumenCells";
import { bloodPush, valveOpen } from "./lumenRoutes";

const RADIUS = 0.05;
function run(type: "av" | "semilunar") {
  let seed = 5;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const cells: Cell[] = Array.from({ length: 230 }, () => ({ s: rand() * 8.5, x: 0, y: 0, speed: 0.85 + rand() * 0.3, hold: rand(), show: 0 }));
  const valve: Barrier = { s: 4, before: 0.6, after: 0.6, closed: 0, left: 0 },
    wall = (s: number) => 1.1 + 0.3 * Math.sin(s);
  let beat = 0.6,
    crossed = 0,
    worst = 9,
    out = 0,
    shut = 0,
    seen = 0,
    frames = 0;
  const flow: CellFlow = { lo: 0, hi: 8.5, radius: RADIUS, speed: () => bloodPush(beat) * 1.2, wall, barriers: [valve], rand };
  for (let k = 0; k < 900; k++) {
    const dt = 1 / 40;
    beat = (beat + (dt * 0.3) / 0.8) % 1;
    valve.closed = 1 - valveOpen(beat, type);
    valve.left = closesIn(beat, type, 0.3);
    const before = cells.map((c) => c.s);
    stepCells(cells, flow, dt, k === 0);
    const at = cells.map((c) => ({ ...c, X: c.x * wall(c.s), Y: c.y * wall(c.s) }));
    at.forEach((a, n) => {
      // Uma hemácia só é vista atravessando se continua do tamanho normal dentro da valva fechada.
      if (valve.closed > 0.9 && a.show > 0.3 && Math.abs(a.s - valve.s) < 0.45) shut++;
      if (before[n] < valve.s && a.s >= valve.s && a.s - before[n] < 1) crossed++;
      if (Math.hypot(a.X, a.Y) > wall(a.s) - RADIUS) out++;
      if (a.show < 0.5) return;
      seen++;
      for (let m = n + 1; m < at.length; m++) if (at[m].show >= 0.5) worst = Math.min(worst, Math.hypot(a.s - at[m].s, a.X - at[m].X, a.Y - at[m].Y));
    });
    frames++;
  }
  return { crossed, worst, out, shut, seen: seen / frames };
}

describe.each(["av", "semilunar"] as const)("hemácias diante da valva %s", (type) => {
  const r = run(type);
  it("não atravessam a valva fechada, mas passam com ela aberta", () => {
    expect(r.shut).toBe(0);
    expect(r.crossed).toBeGreaterThan(40);
  });
  it("não atravessam umas às outras nem a parede", () => {
    expect(r.worst).toBeGreaterThan(RADIUS * 1.7);
    expect(r.out).toBe(0);
  });
  it("quase todas continuam à vista", () => expect(r.seen).toBeGreaterThan(190));
});
