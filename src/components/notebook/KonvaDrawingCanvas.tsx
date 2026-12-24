/**
 * Folha de desenho do caderno.
 *
 * Duas telas empilhadas: embaixo os traços prontos (só pinta o que mudou), em cima só o traço atual,
 * pintado uma vez por quadro. As regras de caneta, dedo e palma estão em inkInput.ts.
 * Os pontos são guardados em pixels da folha, sem o zoom.
 */

import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { getStroke } from "perfect-freehand";
import {
  type Stroke,
  type StrokeBounds,
  type DrawingCanvasRef,
  type BrushKind,
  getStrokesBounds,
} from "./drawingTypes";
import { InkGestures, onlyAppended, predictedTip, pressureOf, samplesOf, wantsEraser } from "./inkInput";

const IMAGE_EXPORT_PADDING = 28;

interface KonvaDrawingCanvasProps {
  strokes: Stroke[];
  onStrokesChange: (strokes: Stroke[]) => void;
  active: boolean;
  penColor: string;
  penWidth: number;
  tool: "pen" | "marker" | "eraser" | "select" | "line" | "rect" | "circle";
  brush?: BrushKind;
  zoom?: number;
  onSelectionChange?: (bounds: StrokeBounds | null) => void;
  /** Só a caneta (stylus) risca; o dedo rola a página, como no Samsung Notes com a S Pen. */
  penOnly?: boolean;
  /** Avisado no primeiro toque de caneta (stylus). */
  onPenDetected?: () => void;
  /** Toque de dois dedos desfaz; de três refaz. */
  onUndo?: () => void;
  onRedo?: () => void;
  /** Dois dedos aproximam: recebe quanto o zoom deve ser multiplicado. */
  onPinchZoom?: (factor: number) => void;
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

function pointsForFreehand(pts: Stroke["points"]): [number, number, number][] {
  return pts.map((p) => [p.x, p.y, p.pressure ?? 0.5]);
}

function pathFromStrokeOutline(outline: number[][], smooth = false): Path2D | null {
  if (outline.length < 2) return null;
  const path = new Path2D();
  path.moveTo(outline[0][0], outline[0][1]);
  // Traço novo de caneta: curvas passando pelo meio de cada par, sem "quinas". Os antigos ficam como eram.
  for (let i = 1; i < outline.length; i++) {
    const [x, y] = outline[i];
    const [nx, ny] = outline[(i + 1) % outline.length];
    if (smooth) path.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    else path.lineTo(x, y);
  }
  path.closePath();
  return path;
}

// Desenha um stroke com largura variável (simula tinta real)
function drawRichStroke(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  const pts = stroke.points;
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
  const base = brushOptions(inferredBrush, stroke.width);
  // Traço feito com caneta de verdade: a espessura segue a força da mão. Os antigos continuam iguais.
  const opts = stroke.pressureReal
    ? { ...base, simulatePressure: false, easing: (t: number) => t, start: { cap: true }, end: { cap: true } }
    : base;
  const outline = getStroke(pointsForFreehand(pts), opts);
  const path = pathFromStrokeOutline(outline as number[][], stroke.pressureReal);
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

export const KonvaDrawingCanvas = forwardRef<DrawingCanvasRef, KonvaDrawingCanvasProps>(
  (props, ref) => {
    const { strokes, onStrokesChange, active, penColor, penWidth, tool, brush = "ballpoint", zoom = 1, onSelectionChange, penOnly = false } = props;
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const liveRef = useRef<HTMLCanvasElement>(null);
    const [size, setSize] = useState({ width: 800, height: 600 });
    const [selection, setSelection] = useState<StrokeBounds | null>(null);
    const selectionStartRef = useRef<{ x: number; y: number } | null>(null);
    const selectionDragRef = useRef<{ x: number; y: number; original: Stroke[]; indexes: Set<number> } | null>(null);
    // Para formas (seta, retângulo, círculo)
    const shapeStartRef = useRef<{ x: number; y: number } | null>(null);
    const shapeEndRef = useRef<{ x: number; y: number } | null>(null);

    const gesturesRef = useRef(new InkGestures());
    const activeIdRef = useRef<number | null>(null);
    const currentStrokeRef = useRef<Stroke | null>(null);
    const tipRef = useRef<Stroke["points"]>([]);
    const erasedRef = useRef(0);
    const frameRef = useRef(0);
    const strokesRef = useRef(strokes);
    const paintedRef = useRef<Stroke[]>([]);
    const resolutionRef = useRef(1);
    const panRef = useRef<{ id: number; x: number; y: number; at: number; dx: number; dy: number } | null>(null);
    const pinchRef = useRef<{ x: number; y: number; distance: number; factor: number; lastX: number; lastY: number; target: HTMLElement | null } | null>(null);
    const propsRef = useRef(props);
    propsRef.current = props;

    const contextOf = (canvas: HTMLCanvasElement | null) => {
      const ctx = canvas?.getContext("2d") ?? null;
      const k = resolutionRef.current * (propsRef.current.zoom ?? 1);
      ctx?.setTransform(k, 0, 0, k, 0, 0);
      return ctx;
    };
    const wipe = (canvas: HTMLCanvasElement | null) => {
      const ctx = canvas?.getContext("2d");
      if (!ctx || !canvas) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };

    /** Pinta a tela de baixo. Sem `all`, só o que foi acrescentado no fim. */
    const paintBase = (list: Stroke[], all = false) => {
      const append = !all && onlyAppended(paintedRef.current, list);
      if (append && list.length === paintedRef.current.length) return;
      if (!append) wipe(canvasRef.current);
      const ctx = contextOf(canvasRef.current);
      if (!ctx) return;
      for (const s of list.slice(append ? paintedRef.current.length : 0)) drawRichStroke(ctx, s);
      paintedRef.current = list.slice();
    };

    const drawShape = () => {
      const start = shapeStartRef.current;
      const pos = shapeEndRef.current;
      const ctx = contextOf(liveRef.current);
      if (!ctx || !start || !pos) return;
      ctx.save();
      ctx.strokeStyle = penColor;
      ctx.lineWidth = penWidth;
      ctx.lineCap = "round";
          ctx.beginPath();
        const s = start;
        if (tool === "line") {
          const angle = Math.atan2(pos.y - s.y, pos.x - s.x);
          const head = Math.max(11, Math.min(24, Math.hypot(pos.x - s.x, pos.y - s.y) * 0.18));
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(pos.x, pos.y);
          ctx.moveTo(pos.x, pos.y);
          ctx.lineTo(pos.x - head * Math.cos(angle - Math.PI / 6), pos.y - head * Math.sin(angle - Math.PI / 6));
          ctx.moveTo(pos.x, pos.y);
          ctx.lineTo(pos.x - head * Math.cos(angle + Math.PI / 6), pos.y - head * Math.sin(angle + Math.PI / 6));
        }
        else if (tool === "rect") { ctx.rect(s.x, s.y, pos.x - s.x, pos.y - s.y); }
        else { const rx = Math.abs(pos.x - s.x) / 2; const ry = Math.abs(pos.y - s.y) / 2; ctx.ellipse(s.x + (pos.x - s.x) / 2, s.y + (pos.y - s.y) / 2, rx, ry, 0, 0, Math.PI * 2); }
      ctx.stroke();
      ctx.restore();
    };

    /** Uma vez por quadro: só o traço que está sendo feito. */
    const paintLive = () => {
      frameRef.current = 0;
      const stroke = currentStrokeRef.current;
      if (stroke?.tool === "eraser") {
        // A borracha precisa agir na tela de baixo, só no pedaço novo.
        const ctx = contextOf(canvasRef.current);
        const from = Math.max(0, erasedRef.current - 1);
        if (ctx) drawRichStroke(ctx, { ...stroke, points: stroke.points.slice(from) });
        erasedRef.current = stroke.points.length;
        return;
      }
      wipe(liveRef.current);
      if (shapeStartRef.current) { drawShape(); return; }
      const ctx = contextOf(liveRef.current);
      if (ctx && stroke) drawRichStroke(ctx, tipRef.current.length ? { ...stroke, points: [...stroke.points, ...tipRef.current] } : stroke);
    };
    const schedule = () => {
      if (frameRef.current) return;
      frameRef.current = -1;
      const id = window.requestAnimationFrame(paintLive);
      if (frameRef.current) frameRef.current = id;
    };
    const stopFrame = () => {
      if (frameRef.current > 0) window.cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      tipRef.current = [];
    };

    /** Joga fora o traço que começou (era a palma, ou chegou o segundo dedo). */
    const dropStroke = () => {
      const erasing = currentStrokeRef.current?.tool === "eraser";
      stopFrame();
      currentStrokeRef.current = null;
      shapeStartRef.current = null;
      selectionStartRef.current = null;
      selectionDragRef.current = null;
      activeIdRef.current = null;
      wipe(liveRef.current);
      if (erasing) paintBase(strokesRef.current, true);
    };

    const commit = (stroke: Stroke) => {
      const next = [...strokesRef.current, stroke];
      strokesRef.current = next;
      paintBase(next, stroke.tool === "eraser" && erasedRef.current > 0);
      wipe(liveRef.current);
      onStrokesChange(next);
    };

    const selectedIndexes = () => {
      if (!selection) return [];
      return strokes.flatMap((stroke, index) => {
        const bounds = getStrokesBounds([stroke]);
        if (!bounds) return [];
        const intersects = bounds.x <= selection.x + selection.width
          && bounds.x + bounds.width >= selection.x
          && bounds.y <= selection.y + selection.height
          && bounds.y + bounds.height >= selection.y;
        return intersects ? [index] : [];
      });
    };

    const translateStroke = (stroke: Stroke, dx: number, dy: number): Stroke => ({
      ...stroke,
      points: stroke.points.map((point) => ({ ...point, x: point.x + dx, y: point.y + dy })),
    });

    useImperativeHandle(ref, () => ({
      getImageData: (bounds?: StrokeBounds | null) => {
        const canvas = canvasRef.current;
        if (!canvas) return null;
        const useBounds = bounds ?? selection ?? getStrokesBounds(strokes);
        const dpr = window.devicePixelRatio || 1;
        const w = useBounds ? useBounds.width + IMAGE_EXPORT_PADDING * 2 : size.width;
        const h = useBounds ? useBounds.height + IMAGE_EXPORT_PADDING * 2 : size.height;
        const ox = useBounds ? Math.max(0, useBounds.x - IMAGE_EXPORT_PADDING) : 0;
        const oy = useBounds ? Math.max(0, useBounds.y - IMAGE_EXPORT_PADDING) : 0;
        const tmp = document.createElement("canvas");
        tmp.width = Math.ceil(w * dpr);
        tmp.height = Math.ceil(h * dpr);
        const ctx = tmp.getContext("2d");
        if (!ctx) return null;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, tmp.width, tmp.height);
        ctx.setTransform(dpr, 0, 0, dpr, -ox * dpr, -oy * dpr);
        for (const s of strokes) drawRichStroke(ctx, s);
        return tmp.toDataURL("image/png");
      },
      clearCanvas: () => { onStrokesChange([]); setSelection(null); onSelectionChange?.(null); },
      getStrokeBounds: () => getStrokesBounds(strokes),
      getCanvasSize: () => size,
      getSelectionBounds: () => selection,
      clearSelection: () => { setSelection(null); onSelectionChange?.(null); },
      moveSelection: (dx, dy) => {
        const indexes = new Set(selectedIndexes());
        if (!indexes.size || !selection) return;
        onStrokesChange(strokes.map((stroke, index) => indexes.has(index) ? translateStroke(stroke, dx, dy) : stroke));
        const next = { ...selection, x: selection.x + dx, y: selection.y + dy };
        setSelection(next);
        onSelectionChange?.(next);
      },
      duplicateSelection: () => {
        const indexes = new Set(selectedIndexes());
        if (!indexes.size || !selection) return;
        const copies = strokes.filter((_, index) => indexes.has(index)).map((stroke) => translateStroke(stroke, 24, 24));
        onStrokesChange([...strokes, ...copies]);
        const next = { ...selection, x: selection.x + 24, y: selection.y + 24 };
        setSelection(next);
        onSelectionChange?.(next);
      },
      deleteSelection: () => {
        const indexes = new Set(selectedIndexes());
        if (!indexes.size) return;
        onStrokesChange(strokes.filter((_, index) => !indexes.has(index)));
        setSelection(null);
        onSelectionChange?.(null);
      },
      getSelectedStrokeCount: () => selectedIndexes().length,
      beginStroke: (event: PointerEvent) => handleDown(event),
    }));

    const scrollerOf = (node: HTMLElement | null, axis: "x" | "y") => {
      for (let el = node?.parentElement ?? null; el; el = el.parentElement) {
        const style = getComputedStyle(el);
        const scrolls = /(auto|scroll)/.test(axis === "y" ? style.overflowY : style.overflowX);
        if (scrolls && (axis === "y" ? el.scrollHeight > el.clientHeight : el.scrollWidth > el.clientWidth)) return el;
      }
      return (document.scrollingElement as HTMLElement | null) ?? null;
    };
    const scrollPage = (dx: number, dy: number) => {
      if (dx) scrollerOf(containerRef.current, "x")?.scrollBy?.(dx, 0);
      if (dy) scrollerOf(containerRef.current, "y")?.scrollBy?.(0, dy);
    };

    /** Quantos pixels da tela vale um pixel da folha (zoom da folha). */
    const screenScale = () => {
      const el = containerRef.current;
      if (!el?.offsetWidth) return 1;
      return el.getBoundingClientRect().width / el.offsetWidth || 1;
    };
    const toPaper = (rect: DOMRect, scale: number, e: { clientX: number; clientY: number }) => ({
      x: (e.clientX - rect.left) / scale / zoom,
      y: (e.clientY - rect.top) / scale / zoom,
    });

    /** Mantém os pixels nítidos quando a folha muda de tamanho ou de zoom. */
    const fitCanvases = () => {
      const { width, height } = size;
      const dpr = window.devicePixelRatio || 1;
      // O iPad recusa telas grandes demais (perto de 16 milhões de pontos).
      const k = Math.min(dpr * screenScale(), Math.sqrt(12e6 / Math.max(1, width * height)));
      const w = Math.max(1, Math.floor(width * k));
      const h = Math.max(1, Math.floor(height * k));
      const canvas = canvasRef.current;
      if (!canvas || (canvas.width === w && canvas.height === h)) return false;
      resolutionRef.current = k;
      for (const c of [canvas, liveRef.current]) {
        if (!c) continue;
        c.width = w;
        c.height = h;
        c.style.width = `${width}px`;
        c.style.height = `${height}px`;
      }
      return true;
    };

    useEffect(() => {
      const el = containerRef.current?.parentElement;
      if (!el) return;
      // offsetWidth não muda com o zoom da folha; getBoundingClientRect muda.
      const measure = () => setSize({ width: el.offsetWidth || el.getBoundingClientRect().width, height: el.offsetHeight || el.getBoundingClientRect().height });
      const obs = new ResizeObserver(measure);
      obs.observe(el);
      measure();
      return () => obs.disconnect();
    }, []);

    useLayoutEffect(() => {
      strokesRef.current = strokes;
      if (fitCanvases()) paintBase(strokes, true);
    });
    useEffect(() => { paintBase(strokes); }, [strokes]);
    useEffect(() => { paintBase(strokes, true); }, [zoom]);
    useEffect(() => stopFrame, []);

    // Sem isto o iPad pode engolir traços rápidos (escrita à mão do sistema) ou abrir menu ao segurar.
    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;
      const block = (event: TouchEvent) => {
        if ((event.touches[0] as Touch & { touchType?: string })?.touchType === "stylus") event.preventDefault();
      };
      const menu = (event: Event) => event.preventDefault();
      el.addEventListener("touchstart", block, { passive: false });
      el.addEventListener("touchmove", block, { passive: false });
      el.addEventListener("contextmenu", menu);
      return () => {
        el.removeEventListener("touchstart", block);
        el.removeEventListener("touchmove", block);
        el.removeEventListener("contextmenu", menu);
      };
    }, []);

    useEffect(() => {
      if (tool !== "select" && selection) { setSelection(null); onSelectionChange?.(null); }
    }, [tool]);

    const startPinch = () => {
      const p = gesturesRef.current.pinch();
      if (!p) return;
      const stage = containerRef.current?.closest<HTMLElement>(".nb-paper-zoom-stage");
      const target = stage?.parentElement ?? null;
      if (target) {
        const rect = target.getBoundingClientRect();
        target.style.transformOrigin = `${p.x - rect.left}px ${p.y - rect.top}px`;
      }
      pinchRef.current = { ...p, factor: 1, lastX: p.x, lastY: p.y, target };
    };
    const movePinch = () => {
      const start = pinchRef.current;
      const p = gesturesRef.current.pinch();
      if (!start || !p) return;
      start.lastX = p.x;
      start.lastY = p.y;
      start.factor = propsRef.current.onPinchZoom && start.distance > 0 ? Math.min(4, Math.max(0.25, p.distance / start.distance)) : 1;
      // Durante o gesto só estica a imagem pronta; redesenha nítido ao soltar.
      if (start.target) start.target.style.transform = `translate(${p.x - start.x}px, ${p.y - start.y}px) scale(${start.factor})`;
    };
    const endPinch = () => {
      const pinch = pinchRef.current;
      if (!pinch) return;
      pinchRef.current = null;
      if (pinch.target) pinch.target.style.transform = "";
      const el = containerRef.current;
      if (!el) return;
      // Ponto da folha que estava entre os dedos: ele deve parar onde os dedos pararam.
      const scale = screenScale();
      const rect = el.getBoundingClientRect();
      const px = (pinch.x - rect.left) / scale;
      const py = (pinch.y - rect.top) / scale;
      const keep = () => {
        const now = el.getBoundingClientRect();
        const s = screenScale();
        scrollPage(now.left + px * s - pinch.lastX, now.top + py * s - pinch.lastY);
      };
      if (Math.abs(pinch.factor - 1) > 0.03) {
        propsRef.current.onPinchZoom?.(pinch.factor);
        window.setTimeout(keep, 60);
      } else keep();
    };

    const capture = (e: PointerEvent) => {
      try { liveRef.current?.setPointerCapture(e.pointerId); } catch { /* ponteiro sintético ou já solto */ }
    };

    const handleDown = (e: PointerEvent) => {
      if (!active) return;
      const { onPenDetected } = propsRef.current;
      if (e.pointerType === "pen") onPenDetected?.();
      const action = gesturesRef.current.down(e, penOnly);
      if (e.pointerType === "pen") {
        // A mão pode ter encostado antes da caneta: desfaz o que ela começou.
        const pan = panRef.current;
        if (pan && e.timeStamp - pan.at < 1000) scrollPage(-pan.dx, -pan.dy);
        panRef.current = null;
        endPinch();
        if (activeIdRef.current !== null) dropStroke();
      }
      if (action === "ignore") return;
      e.preventDefault();
      capture(e);
      if (action === "pan") {
        panRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, dx: 0, dy: 0 };
        return;
      }
      if (action === "gesture") {
        panRef.current = null;
        if (activeIdRef.current !== null) dropStroke();
        if (!pinchRef.current) startPinch();
        return;
      }

      activeIdRef.current = e.pointerId;
      const el = containerRef.current!;
      const pos = toPaper(el.getBoundingClientRect(), screenScale(), e);
      const useTool = wantsEraser(e) ? "eraser" : tool;

      if (useTool === "select") {
        if (selection && pos.x >= selection.x && pos.x <= selection.x + selection.width && pos.y >= selection.y && pos.y <= selection.y + selection.height) {
          selectionDragRef.current = { x: pos.x, y: pos.y, original: strokes, indexes: new Set(selectedIndexes()) };
          return;
        }
        selectionStartRef.current = pos;
        setSelection({ x: pos.x, y: pos.y, width: 0, height: 0 });
        return;
      }

      if (useTool === "line" || useTool === "rect" || useTool === "circle") {
        shapeStartRef.current = pos;
        shapeEndRef.current = pos;
        return;
      }

      const pressure = pressureOf(e);
      erasedRef.current = 0;
      currentStrokeRef.current = {
        points: [{ x: pos.x, y: pos.y, pressure, width: penWidth * pressure * 1.5 }],
        color: penColor,
        width: penWidth,
        tool: useTool,
        brush: useTool === "marker" ? "highlighter" : useTool === "eraser" ? undefined : brush,
        ...(e.pointerType === "pen" && useTool === "pen" ? { pressureReal: true } : {}),
      };
      if (liveRef.current) liveRef.current.style.mixBlendMode = useTool === "marker" ? "multiply" : "normal";
      schedule();
    };

    const handleMove = (e: PointerEvent) => {
      gesturesRef.current.move(e);
      const pan = panRef.current;
      if (pan && pan.id === e.pointerId) {
        const dx = pan.x - e.clientX;
        const dy = pan.y - e.clientY;
        scrollPage(dx, dy);
        panRef.current = { ...pan, x: e.clientX, y: e.clientY, dx: pan.dx + dx, dy: pan.dy + dy };
        return;
      }
      if (pinchRef.current && e.pointerType === "touch") { movePinch(); return; }
      if (!active || activeIdRef.current !== e.pointerId) return;
      e.preventDefault();
      const el = containerRef.current!;
      const rect = el.getBoundingClientRect();
      const scale = screenScale();
      const pos = toPaper(rect, scale, e);

      if (selectionStartRef.current) {
        const start = selectionStartRef.current;
        const next = { x: Math.min(start.x, pos.x), y: Math.min(start.y, pos.y), width: Math.abs(pos.x - start.x), height: Math.abs(pos.y - start.y) };
        setSelection(next);
        onSelectionChange?.(next);
        return;
      }
      if (selectionDragRef.current && selection) {
        const drag = selectionDragRef.current;
        const dx = pos.x - drag.x;
        const dy = pos.y - drag.y;
        const moved = drag.original.map((stroke, index) => drag.indexes.has(index) ? translateStroke(stroke, dx, dy) : stroke);
        drag.x = pos.x;
        drag.y = pos.y;
        drag.original = moved;
        strokesRef.current = moved;
        onStrokesChange(moved);
        const next = { ...selection, x: selection.x + dx, y: selection.y + dy };
        setSelection(next);
        onSelectionChange?.(next);
        return;
      }
      if (shapeStartRef.current) {
        shapeEndRef.current = pos;
        schedule();
        return;
      }

      const stroke = currentStrokeRef.current;
      if (!stroke) return;
      for (const sample of samplesOf(e)) {
        const last = stroke.points[stroke.points.length - 1];
        const at = toPaper(rect, scale, sample);
        const pressure = pressureOf(sample, last.pressure);
        if (at.x === last.x && at.y === last.y) continue;
        stroke.points.push({ x: at.x, y: at.y, pressure, width: penWidth * pressure * 1.5 });
      }
      const pressure = stroke.points[stroke.points.length - 1].pressure;
      tipRef.current = stroke.tool === "pen" && e.pointerType === "pen"
        ? predictedTip(e).map((p) => ({ ...toPaper(rect, scale, p), pressure }))
        : [];
      schedule();
    };

    const finishStroke = (e: PointerEvent) => {
      activeIdRef.current = null;
      stopFrame();

      if (selectionStartRef.current || selectionDragRef.current) {
        selectionDragRef.current = null;
        selectionStartRef.current = null;
        if (selection && (selection.width < 8 || selection.height < 8)) { setSelection(null); onSelectionChange?.(null); }
        return;
      }

      if (shapeStartRef.current) {
        const s = shapeStartRef.current;
        const pos = e.type === "pointerup" ? toPaper(containerRef.current!.getBoundingClientRect(), screenScale(), e) : shapeEndRef.current ?? s;
        shapeStartRef.current = null;
        // Converte shape para pontos
        let shapePts: Stroke["points"] = [];
        if (tool === "line") {
          const angle = Math.atan2(pos.y - s.y, pos.x - s.x);
          const head = Math.max(11, Math.min(24, Math.hypot(pos.x - s.x, pos.y - s.y) * 0.18));
          const wingOne = { x: pos.x - head * Math.cos(angle - Math.PI / 6), y: pos.y - head * Math.sin(angle - Math.PI / 6) };
          const wingTwo = { x: pos.x - head * Math.cos(angle + Math.PI / 6), y: pos.y - head * Math.sin(angle + Math.PI / 6) };
          shapePts = [
            { x: s.x, y: s.y, pressure: 0.5, width: penWidth },
            { x: pos.x, y: pos.y, pressure: 0.5, width: penWidth },
            { ...wingOne, pressure: 0.5, width: penWidth },
            { x: pos.x, y: pos.y, pressure: 0.5, width: penWidth },
            { ...wingTwo, pressure: 0.5, width: penWidth },
          ];
        } else if (tool === "rect") {
          const pts = [[s.x, s.y],[pos.x, s.y],[pos.x, pos.y],[s.x, pos.y],[s.x, s.y]];
          shapePts = pts.map(([x, y]) => ({ x, y, pressure: 0.5, width: penWidth }));
        } else {
          const cx = (s.x + pos.x) / 2; const cy = (s.y + pos.y) / 2;
          const rx = Math.abs(pos.x - s.x) / 2; const ry = Math.abs(pos.y - s.y) / 2;
          shapePts = Array.from({ length: 64 }, (_, i) => {
            const a = (i / 63) * Math.PI * 2;
            return { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry, pressure: 0.5, width: penWidth };
          });
        }
        commit({ points: shapePts, color: penColor, width: penWidth, tool: "pen" });
        return;
      }

      const stroke = currentStrokeRef.current;
      currentStrokeRef.current = null;
      if (stroke && stroke.points.length >= 1) commit(stroke);
    };

    const handleUp = (e: PointerEvent, cancelled = false) => {
      const tap = gesturesRef.current.up(e, cancelled);
      if (panRef.current?.id === e.pointerId) panRef.current = null;
      if (pinchRef.current && e.pointerType === "touch" && !gesturesRef.current.pinch()) endPinch();
      if (tap === 2) propsRef.current.onUndo?.();
      if (tap === 3) propsRef.current.onRedo?.();
      if (activeIdRef.current !== e.pointerId) return;
      // Toque de dedo que o sistema cancelou logo no começo era sem querer.
      if (cancelled && e.pointerType === "touch" && (currentStrokeRef.current?.points.length ?? 0) < 3) dropStroke();
      else finishStroke(e);
    };

    const cursor = !active ? "pointer-events-none z-10" :
      tool === "eraser" ? "z-20 cursor-cell" : "z-20 cursor-crosshair";

    return (
      <div
        ref={containerRef}
        className={`absolute inset-0 ${cursor}`}
        style={{ touchAction: active ? "none" : "auto", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", overscrollBehavior: "none" } as React.CSSProperties}
      >
        <canvas ref={canvasRef} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }} />
        <canvas
          ref={liveRef}
          onPointerDown={(e) => handleDown(e.nativeEvent)}
          onPointerMove={(e) => handleMove(e.nativeEvent)}
          onPointerUp={(e) => handleUp(e.nativeEvent)}
          onPointerCancel={(e) => handleUp(e.nativeEvent, true)}
          onLostPointerCapture={(e) => { if (activeIdRef.current === e.pointerId) handleUp(e.nativeEvent); }}
          style={{ position: "absolute", left: 0, top: 0 }}
        />
        {selection && tool === "select" && (
          <div
            className="absolute border-2 border-primary bg-primary/10 pointer-events-none rounded-sm shadow-[0_0_0_1px_white]"
            style={{ left: selection.x * zoom, top: selection.y * zoom, width: selection.width * zoom, height: selection.height * zoom }}
          >
            {[[0,0],[100,0],[0,100],[100,100]].map(([x,y]) => (
              <span key={`${x}-${y}`} className="absolute h-3 w-3 rounded-full border-2 border-white bg-primary shadow" style={{ left: `${x}%`, top: `${y}%`, transform: "translate(-50%, -50%)" }} />
            ))}
          </div>
        )}
      </div>
    );
  }
);

KonvaDrawingCanvas.displayName = "KonvaDrawingCanvas";
