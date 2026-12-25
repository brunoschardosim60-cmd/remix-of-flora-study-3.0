import type { Stroke } from "@/components/notebook/drawingTypes";

/** Cor do papel: a borracha "pinta" com ela na miniatura, como apaga na folha. */
export const PAPER = "#fffefa";

export type ThumbPath = { d: string; color: string; width: number; opacity: number };

/**
 * Traços da primeira página em caminhos SVG para a miniatura da nota (como a lista do Samsung Notes mostra o
 * que foi escrito à mão). As coordenadas são as da folha: 794 × 1123 em pé ou 1123 × 794 deitada.
 */
export function strokePaths(drawing: unknown, max = 400): ThumbPath[] {
  const strokes = (drawing && typeof drawing === "object" && Array.isArray((drawing as { strokes?: unknown }).strokes)
    ? (drawing as { strokes: Stroke[] }).strokes
    : []) as Stroke[];
  const out: ThumbPath[] = [];
  for (const stroke of strokes.slice(-max)) {
    const pts = Array.isArray(stroke?.points) ? stroke.points.filter((p) => Number.isFinite(p?.x) && Number.isFinite(p?.y)) : [];
    if (!pts.length) continue;
    // Miniatura leve: no máximo ~60 pontos por traço.
    const step = Math.max(1, Math.ceil(pts.length / 60));
    const kept = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
    const d = kept.length === 1
      ? `M${kept[0].x.toFixed(1)} ${kept[0].y.toFixed(1)}h0.1`
      : kept.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");
    const eraser = stroke.tool === "eraser";
    const marker = stroke.tool === "marker" || stroke.brush === "highlighter";
    out.push({
      d,
      color: eraser ? PAPER : stroke.color || "#18221f",
      width: Math.max(1, (stroke.width || 2) * (eraser ? 3 : marker ? 4 : 1.2)),
      opacity: marker ? 0.35 : 1,
    });
  }
  return out;
}

/** Retângulo que contém a tinta (com folga), para a miniatura mostrar só a parte escrita. */
export function inkBox(paths: ThumbPath[], pad = 24) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const path of paths) {
    if (path.color === PAPER) continue;
    for (const m of path.d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) {
      const x = Number(m[1]), y = Number(m[2]);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
  }
  if (!Number.isFinite(minX)) return null;
  const width = Math.max(120, maxX - minX + pad * 2), height = Math.max(60, maxY - minY + pad * 2);
  return { x: (minX + maxX) / 2 - width / 2, y: (minY + maxY) / 2 - height / 2, width, height };
}

/** Título da nota: o escrito pela pessoa ou, se ficou "Sem título", a primeira frase do texto. */
export function noteTitle(title: string | null | undefined, text: string) {
  const own = (title ?? "").trim();
  if (own.length > 1 && own.toLocaleLowerCase("pt-BR") !== "sem título") return own;
  const first = (text.trim().match(/^[^\n]*?[.!?](?=\s)|^[^\n]*/)?.[0] ?? "").trim();
  if (!first) return "Sem título";
  return first.length > 48 ? `${first.slice(0, 47).trimEnd()}…` : first;
}
