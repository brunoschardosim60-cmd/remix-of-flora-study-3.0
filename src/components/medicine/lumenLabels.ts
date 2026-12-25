/** Arranjo dos nomes sobre a cena do Por dentro: nenhum encosta em outro nome, no cartão, no mapa ou nos botões. */
export type Box = { left: number; top: number; right: number; bottom: number };
type Label = { name: string; x: number; y: number; sign?: string };
export type PlacedLabel<L extends Label> = L & { anchorX: number; anchorY: number; boxLeft: number; boxTop: number; boxW: number; boxH: number; flip: boolean; moved: boolean };
/** Onde cada nome ficou no quadro anterior, contado a partir do lugar natural do lado (`flip`) em que ele está. */
export type LabelMemory = Map<string, { dx: number; dy: number; flip: boolean }>;
export const MAX_LABEL_DISTANCE = 90;

export function cardNamesMatch(regionName: string, title: string) {
  const normal = (text: string) =>
    text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[\s·:]+/g, " ")
      .trim();
  return normal(regionName) === normal(title);
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const hits = (a: Box, b: Box, pad: number) => a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
const inBox = (x: number, y: number, box: Box) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;

/** Diz se a linha que liga a placa ao seu ponto passa por trás de outra placa. */
function lineHitsBox(x1: number, y1: number, x2: number, y2: number, b: Box) {
  let t0 = 0,
    t1 = 1;
  const dx = x2 - x1,
    dy = y2 - y1;
  const clip = (p: number, q: number) => {
    if (Math.abs(p) < 1e-6) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };
  return clip(-dx, x1 - b.left) && clip(dx, b.right - x1) && clip(-dy, y1 - b.top) && clip(dy, b.bottom - y1) && t0 <= t1;
}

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
    // Duas placas lado a lado (as entradas dos brônquios) abrem cada uma para o seu lado, com uma linha até a entrada.
    const pair = l.sign ? labels.find((o) => o !== l && o.sign && Math.abs(o.x - l.x) > Math.abs(o.y - l.y)) : undefined,
      nameW = width(l.name) * 1.18,
      signW = width(l.sign ?? "") * 0.94;
    const defaultFlip = l.sign ? !!pair && l.x < pair.x : l.x > W * (last ? (last.flip ? 0.56 : 0.64) : 0.6),
      boxW = l.sign ? Math.min(220, Math.max(nameW, signW) + 32) : Math.min(width(l.name) + 28, W - 20),
      boxH = l.sign ? 17 + 19 * Math.ceil(nameW / 188) + 15 * Math.ceil(signW / 188) : 28,
      maxLeft = Math.max(10, W - boxW - 10),
      baseLeftFor = (f: boolean) => clamp(pair ? (f ? l.x - 16 - boxW : l.x + 16) : l.sign ? l.x - boxW / 2 : f ? l.x + 6 - boxW : l.x - 6, 10, maxLeft),
      baseLeft = baseLeftFor(defaultFlip),
      baseTop = clamp(l.y - boxH / 2, 10, Math.max(10, H - boxH - 10));
    let at: [number, number, boolean] | undefined;
    const attempt = (left: number, top: number, f: boolean, extra = 0, avoidCross = false) => {
      if (left < 10 || top < 10 || left + boxW > W - 10 || top + boxH > H - 10) return false;
      const dotX = l.sign ? clamp(l.x, left, left + boxW) : f ? left + boxW - 6 : left + 6;
      const dotY = top + boxH / 2;
      if (Math.hypot(dotX - l.x, dotY - l.y) > MAX_LABEL_DISTANCE) return false;
      const box: Box = { left, top, right: left + boxW, bottom: top + boxH };
      if (placed.some((p) => inBox(p.anchorX, p.anchorY, box))) return false;
      if (labels.some((other) => other !== l && inBox(other.x, other.y, box))) return false;
      if (avoidCross && !l.sign) {
        const tx = clamp(l.x, left + 8, left + boxW - 8);
        const ty = top + boxH / 2;
        if (
          placed.some(
            (p) =>
              lineHitsBox(l.x, l.y, tx, ty, { left: p.boxLeft, top: p.boxTop, right: p.boxLeft + p.boxW, bottom: p.boxTop + p.boxH }) ||
              (p.moved && lineHitsBox(p.anchorX, p.anchorY, clamp(p.anchorX, p.boxLeft + 8, p.boxLeft + p.boxW - 8), p.boxTop + p.boxH / 2, box)),
          )
        )
          return false;
      }
      return isClear(left, top, boxW, boxH, extra) && !!(at = [left, top, f]);
    };
    const shifted = !!last && (last.flip !== defaultFlip || Math.hypot(last.dx, last.dy) > 1);

    // Quem já se afastou fica onde está e só volta quando sobra espaço: na divisa, ele pularia a cada quadro.
    const homeOk = shifted
      ? attempt(baseLeft, baseTop, defaultFlip, 8, true) || attempt(clamp(baseLeftFor(last.flip) + last.dx, 10, maxLeft), baseTop + last.dy, last.flip, 0, true)
      : attempt(baseLeft, baseTop, defaultFlip, 0, true);

    if (!homeOk) {
      const baseBox: Box = { left: baseLeft, top: baseTop, right: baseLeft + boxW, bottom: baseTop + boxH };
      const hitObstacle = obstacles.find((o) => hits(baseBox, o, 10));
      const hitRightEdge = obstacles.find((o) => o.right >= W - 40 && o.left > W * 0.5 && hits(baseBox, o, 10));
      const hitLeftEdge = obstacles.find((o) => o.left <= 40 && o.right < W * 0.5 && hits(baseBox, o, 10));

      // Placa que encosta no mapa da direita tenta primeiro ir para a esquerda, sem descer cruzando outra placa.
      if (!l.sign && hitRightEdge) {
        const leftMost = clamp(Math.min(l.x + 6, hitRightEdge.left - 12) - boxW, 10, maxLeft);
        for (let step = 0; step <= 80 && !at; step += 12)
          for (let sx = 0; sx <= 36 && !at; sx += 12) {
            const left = clamp(leftMost - sx, 10, maxLeft);
            if (!attempt(left, baseTop + step, true, 0, true)) attempt(left, baseTop - step, true, 0, true);
          }
      } else if (!l.sign && hitLeftEdge) {
        const rightMost = clamp(Math.max(l.x - 6, hitLeftEdge.right + 12), 10, maxLeft);
        for (let step = 0; step <= 80 && !at; step += 12)
          for (let sx = 0; sx <= 36 && !at; sx += 12) {
            const left = clamp(rightMost + sx, 10, maxLeft);
            if (!attempt(left, baseTop + step, false, 0, true)) attempt(left, baseTop - step, false, 0, true);
          }
      }

      // Quando várias placas disputam o centro, abre primeiro para os lados livres em vez de empilhar no meio.
      if (!at && !l.sign && !hitObstacle) {
        const sides: boolean[] = l.x <= W * 0.5 ? [true, false] : [false, true];
        for (const useFlip of sides) {
          if (at) break;
          const startLeft = baseLeftFor(useFlip);
          const dir = useFlip ? -1 : 1;
          for (let sx = 0; sx <= MAX_LABEL_DISTANCE && !at; sx += 12) {
            const left = clamp(startLeft + dir * sx, 10, maxLeft);
            if (attempt(left, baseTop, useFlip, 0, true)) break;
            for (let sy = 12; sy <= 48 && !at; sy += 12)
              if (!attempt(left, baseTop + sy, useFlip, 0, true)) attempt(left, baseTop - sy, useFlip, 0, true);
          }
        }
      }

      for (const avoidCross of [true, false]) {
        for (let step = 8; step <= 220 && !at; step += 8)
          if (!attempt(baseLeft, baseTop + step, defaultFlip, 0, avoidCross)) attempt(baseLeft, baseTop - step, defaultFlip, 0, avoidCross);
      }
    }
    if (!at) {
      let nearest = Infinity;
      for (const o of obstacles) {
        const rightSide = o.right >= W - 40 && o.left > W * 0.5;
        const leftSide = o.left <= 40 && o.right < W * 0.5;
        const candidates: [number, boolean][] = [
          [clamp(o.right + 12, 10, maxLeft), leftSide ? false : defaultFlip],
          [clamp(o.left - boxW - 12, 10, maxLeft), rightSide ? true : defaultFlip],
        ];
        for (const [left, useFlip] of candidates)
          for (let step = 0; step <= 140; step += 12)
            for (const top of step ? [baseTop + step, baseTop - step] : [baseTop]) {
              const away = Math.hypot(left + boxW / 2 - l.x, top + boxH / 2 - l.y);
              const previous = at;
              if (away < nearest && attempt(left, top, useFlip)) nearest = away;
              else at = previous;
            }
      }
    }
    if (!at) continue;
    const [boxLeft, boxTop, flip] = at;
    kept.set(key, { dx: boxLeft - baseLeftFor(flip), dy: boxTop - baseTop, flip });
    const dotX = flip ? boxLeft + boxW - 6 : boxLeft + 6,
      moved = l.sign ? !inBox(l.x, l.y, { left: boxLeft, top: boxTop, right: boxLeft + boxW, bottom: boxTop + boxH }) : Math.hypot(dotX - l.x, boxTop + boxH / 2 - l.y) > 5;
    placed.push({ ...l, anchorX: l.x, anchorY: l.y, boxLeft, boxTop, boxW, boxH, flip, moved });
  }
  memory.clear();
  for (const [key, spot] of kept) memory.set(key, spot);
  return placed;
}
