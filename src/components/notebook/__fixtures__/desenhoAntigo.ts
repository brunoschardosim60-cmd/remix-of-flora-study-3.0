// Cópia sem mudanças do desenho da versão 8fbcbb6, usada só no teste de compatibilidade.
import { getStroke } from "perfect-freehand";
import type { Stroke, BrushKind } from "../drawingTypes";
interface StrokePoint {
  x: number;
  y: number;
  pressure: number; // 0-1
  width: number;    // largura calculada neste ponto
}


// Perfil de cada pincel (perfect-freehand options)
function brushOptions(brush: BrushKind, size: number) {
  switch (brush) {
    case "gel":
      return {
        size: size * 1.6,
        thinning: 0.35,
        smoothing: 0.55,
        streamline: 0.55,
        easing: (t: number) => t,
        start: { taper: 4, cap: true },
        end: { taper: 12, cap: true },
      };
    case "fineliner":
      return {
        size: size,
        thinning: 0.05,
        smoothing: 0.5,
        streamline: 0.45,
        easing: (t: number) => t,
        start: { taper: 0, cap: true },
        end: { taper: 0, cap: true },
      };
    case "pencil":
      return {
        size: size * 1.1,
        thinning: 0.7,
        smoothing: 0.5,
        streamline: 0.35,
        easing: (t: number) => Math.sin((t * Math.PI) / 2),
        simulatePressure: true,
        start: { taper: 8, cap: true },
        end: { taper: 20, cap: true },
      };
    case "marker":
      return {
        size: size * 2.4,
        thinning: 0.15,
        smoothing: 0.5,
        streamline: 0.5,
        start: { taper: 0, cap: true },
        end: { taper: 0, cap: true },
      };
    case "highlighter":
      return {
        size: size * 3.2,
        thinning: 0,
        smoothing: 0.6,
        streamline: 0.6,
        start: { taper: 0, cap: false },
        end: { taper: 0, cap: false },
      };
    case "ballpoint":
    default:
      return {
        size: size * 1.25,
        thinning: 0.6,
        smoothing: 0.5,
        streamline: 0.5,
        easing: (t: number) => t * t,
        start: { taper: 6, cap: true },
        end: { taper: 18, cap: true },
      };
  }
}

function brushAlpha(brush: BrushKind): number {
  if (brush === "highlighter") return 0.32;
  if (brush === "pencil") return 0.85;
  return 1;
}

function brushComposite(brush: BrushKind): GlobalCompositeOperation {
  if (brush === "highlighter") return "multiply";
  return "source-over";
}

function pointsForFreehand(pts: StrokePoint[]): [number, number, number][] {
  return pts.map((p) => [p.x, p.y, p.pressure ?? 0.5]);
}

function pathFromStrokeOutline(outline: number[][]): Path2D | null {
  if (outline.length < 2) return null;
  const path = new Path2D();
  const [x0, y0] = outline[0];
  path.moveTo(x0, y0);
  for (let i = 1; i < outline.length; i++) {
    const [x, y] = outline[i];
    path.lineTo(x, y);
  }
  path.closePath();
  return path;
}

// Desenha um stroke com largura variável (simula tinta real)
function drawRichStroke(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  const pts = stroke.points as unknown as StrokePoint[];
  if (!pts || pts.length < 1) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (stroke.tool === "eraser") {
    ctx.globalCompositeOperation = "destination-out";
    ctx.strokeStyle = "rgba(0,0,0,1)";
    ctx.lineWidth = stroke.width * 2;
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, stroke.width, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Pen/marker family — renderização vetorial via perfect-freehand.
  // Mapeia tool legado → brush quando o stroke não tiver brush explícito.
  const inferredBrush: BrushKind =
    stroke.brush ?? (stroke.tool === "marker" ? "highlighter" : "ballpoint");
  const opts = brushOptions(inferredBrush, stroke.width);
  const outline = getStroke(pointsForFreehand(pts), opts);
  const path = pathFromStrokeOutline(outline as number[][]);
  if (!path) {
    ctx.restore();
    return;
  }
  ctx.globalCompositeOperation = brushComposite(inferredBrush);
  ctx.globalAlpha = brushAlpha(inferredBrush);
  ctx.fillStyle = stroke.color;
  ctx.fill(path);

  // Lápis: textura granulada por cima (linhas finas com baixa opacidade)
  if (inferredBrush === "pencil" && pts.length > 1) {
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const jitterX = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const jitterY = (Math.cos(i * 78.233) * 43758.5453) % 1;
      ctx.lineTo(pts[i].x + jitterX * 0.6, pts[i].y + jitterY * 0.6);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Renderização compartilhada para exportar páginas sem precisar trocar a página visível. */
export function renderStrokesToDataUrl(strokes: Stroke[], width = 794, height = 1123, backgroundColor: string | null = "#ffffff"): string {
  const canvas = document.createElement("canvas");
  const dpr = 2;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  if (backgroundColor) {
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  strokes.forEach((stroke) => drawRichStroke(ctx, stroke));
  return canvas.toDataURL("image/png");
}

