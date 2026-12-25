/** Arranjo dos nomes sobre a cena do Por dentro: nenhum encosta em outro nome, no cartão, no mapa ou nos botões. */
export type Box = { left: number; top: number; right: number; bottom: number };
type Label = { name: string; x: number; y: number; sign?: unknown };
export type PlacedLabel<L extends Label> = L & { anchorX: number; anchorY: number; boxLeft: number; boxTop: number; boxW: number; boxH: number; flip: boolean; moved: boolean };
/** Onde cada nome ficou no quadro anterior, contado a partir do ponto dele. */
export type LabelMemory = Map<string, { dx: number; dy: number; flip: boolean }>;
export const MAX_LABEL_DISTANCE = 90;

export function cardNamesMatch(regionName: string, title: string) {
  const normal = (text: string) =>
    text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  return normal(regionName) === normal(title);
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const hits = (a: Box, b: Box, pad: number) => a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
const inBox = (x: number, y: number, box: Box) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;

export function placeLabels<L extends Label>(
  labels: L[],
  { w: W, h: H, obstacles }: { w: number; h: number; obstacles: Box[] },
  width: (text: string) => number,
  memory: LabelMemory,
): PlacedLabel<L>[] {
  // Dois lados podem ter o mesmo nome (as tonsilas): o da esquerda da tela é o primeiro.
  const count = new Map<string, number>(),
    keys = new Map<L, string>();
  for (const l of [...labels].sort((a, b) => a.x - b.x)) {
    const n = count.get(l.name) ?? 0;
    count.set(l.name, n + 1);
    keys.set(l, l.name + "#" + n);
  }
  const placed: PlacedLabel<L>[] = [],
    kept: LabelMemory = new Map();
  const isClear = (left: number, top: number, bw: number, bh: number, extra = 0) => {
    if (left < 8 || left + bw > W - 8 || top < 8 || top + bh > H - 8) return false;
    const box: Box = { left, top, right: left + bw, bottom: top + bh };
    return (
      !obstacles.some((o) => hits(box, o, 10 + extra)) &&
      !placed.some((p) => hits(box, { left: p.boxLeft, top: p.boxTop, right: p.boxLeft + p.boxW, bottom: p.boxTop + p.boxH }, 8 + extra))
    );
  };

  for (const l of [...labels].sort((a, b) => a.y - b.y)) {
    const key = keys.get(l)!,
      last = memory.get(key);
    // Não rótulo um ponto que já está escondido pelo cartão, mapa ou controles.
    if (
      obstacles.some((o) => inBox(l.x, l.y, o)) ||
      placed.some((p) => inBox(l.x, l.y, { left: p.boxLeft, top: p.boxTop, right: p.boxLeft + p.boxW, bottom: p.boxTop + p.boxH }))
    ) {
      if (last) kept.set(key, last);
      continue;
    }
    // Perto da divisa o nome continua do lado em que já estava.
    const flip = !l.sign && l.x > W * (last ? (last.flip ? 0.56 : 0.64) : 0.6),
      boxW = l.sign ? Math.min(220, Math.max(150, W * 0.44)) : Math.min(width(l.name) + 28, W - 20),
      boxH = l.sign ? 54 : 28,
      maxLeft = Math.max(10, W - boxW - 10),
      baseLeft = clamp(l.sign ? l.x - boxW / 2 : flip ? l.x + 6 - boxW : l.x - 6, 10, maxLeft),
      baseTop = clamp(l.y - boxH / 2, 10, Math.max(10, H - boxH - 10));
    let at: [number, number] | undefined;
    const attempt = (left: number, top: number, extra = 0) => {
      if (left < 10 || top < 10 || left + boxW > W - 10 || top + boxH > H - 10) return false;
      const dotX = flip ? left + boxW - 6 : left + 6;
      const dotY = top + boxH / 2;
      if (Math.hypot(dotX - l.x, dotY - l.y) > MAX_LABEL_DISTANCE) return false;
      const box: Box = { left, top, right: left + boxW, bottom: top + boxH };
      if (placed.some((p) => inBox(p.anchorX, p.anchorY, box))) return false;
      return isClear(left, top, boxW, boxH, extra) && !!(at = [left, top]);
    };
    const shifted = !!last && last.flip === flip && Math.hypot(last.dx, last.dy) > 1;

    // Quem já se afastou fica onde está e só volta quando sobra espaço: na divisa, ele pularia a cada quadro.
    if (shifted ? !attempt(baseLeft, baseTop, 8) && !attempt(clamp(baseLeft + last.dx, 10, maxLeft), baseTop + last.dy) : !attempt(baseLeft, baseTop)) {
      for (let step = 8; step <= 220 && !at; step += 8) if (!attempt(baseLeft, baseTop + step)) attempt(baseLeft, baseTop - step);
    }
    if (!at) {
      let nearest = Infinity;
      for (const o of obstacles)
        for (const left of [clamp(o.right + 12, 10, maxLeft), clamp(o.left - boxW - 12, 10, maxLeft)])
          for (let step = 0; step <= 140; step += 12)
            for (const top of step ? [baseTop + step, baseTop - step] : [baseTop]) {
              const away = Math.hypot(left + boxW / 2 - l.x, top + boxH / 2 - l.y);
              const previous = at;
              if (away < nearest && attempt(left, top)) nearest = away;
              else at = previous;
            }
    }
    if (!at) continue;
    const [boxLeft, boxTop] = at;
    kept.set(key, { dx: boxLeft - baseLeft, dy: boxTop - baseTop, flip });
    const dotX = flip ? boxLeft + boxW - 6 : boxLeft + 6,
      moved = !l.sign && Math.hypot(dotX - l.x, boxTop + boxH / 2 - l.y) > 5;
    placed.push({ ...l, anchorX: l.x, anchorY: l.y, boxLeft, boxTop, boxW, boxH, flip, moved });
  }
  memory.clear();
  for (const [key, spot] of kept) memory.set(key, spot);
  return placed;
}
