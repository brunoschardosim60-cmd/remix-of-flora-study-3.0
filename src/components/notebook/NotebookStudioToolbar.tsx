import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight, Bot, BoxSelect, Circle, Copy, Eraser, Feather, Highlighter,
  Hand, MoreHorizontal, Paintbrush, Pen, Pencil, PenTool, Redo2, Sparkles, Square,
  Trash2, Type, Undo2,
} from "lucide-react";
import "./notebook-premium.css";

const PEN_COLORS = ["#18221f", "#df5c61", "#3278d4", "#2d9a67", "#e69b32", "#8460c7", "#d9589a"];
const PEN_WIDTHS = [1.5, 3, 6, 10];
const STICKY_COLORS = ["#fff1a8", "#ffd9e6", "#cfe4ff", "#d4f1dc", "#e6d9ff"];

export type DrawingTool = "pen" | "marker" | "eraser" | "select" | "line" | "rect" | "circle";
export type DrawingBrush = "ballpoint" | "gel" | "pencil" | "fineliner" | "marker";

const BRUSHES: { id: DrawingBrush; label: string; Icon: typeof Pen }[] = [
  { id: "ballpoint", label: "Esferográfica", Icon: Pen },
  { id: "gel", label: "Caneta gel", Icon: PenTool },
  { id: "fineliner", label: "Traço fino", Icon: Feather },
  { id: "pencil", label: "Lápis", Icon: Pencil },
  { id: "marker", label: "Hidrográfica", Icon: Paintbrush },
];

interface NotebookStudioToolbarProps {
  mode: "text" | "draw";
  onModeChange: (mode: "text" | "draw") => void;
  drawTool: DrawingTool;
  onDrawToolChange: (tool: DrawingTool) => void;
  drawBrush: DrawingBrush;
  onDrawBrushChange: (brush: DrawingBrush) => void;
  penColor: string;
  onColorChange: (color: string) => void;
  penWidth: number;
  onWidthChange: (width: number) => void;
  onClear: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onAddSticky: (color: string) => void;
  onToggleFlora: () => void;
  floraOpen: boolean;
  mathStatus: "idle" | "processing" | "resolved";
  autoSolveEnabled: boolean;
  onToggleAutoSolve: (enabled: boolean) => void;
  solvingMath: boolean;
  onSolveSelection?: () => void;
  hasSelection?: boolean;
  onDuplicateSelection?: () => void;
  onDeleteSelection?: () => void;
  /** Só a caneta risca e o dedo rola a página (aparece quando há caneta/stylus). */
  penOnly?: boolean;
  penSeen?: boolean;
  onPenOnlyChange?: (value: boolean) => void;
}

function StudioButton({ active, label, onClick, children, disabled }: {
  active?: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return <button type="button" className={`nb-studio-tool ${active ? "active" : ""}`} onClick={onClick} title={label} aria-label={label} disabled={disabled}>{children}</button>;
}

export function NotebookStudioToolbar({
  mode, onModeChange, drawTool, onDrawToolChange, drawBrush, onDrawBrushChange,
  penColor, onColorChange, penWidth, onWidthChange, onClear, onUndo, onRedo,
  canUndo, canRedo, onAddSticky, onToggleFlora, floraOpen, mathStatus,
  autoSolveEnabled, onToggleAutoSolve, solvingMath, onSolveSelection,
  hasSelection, onDuplicateSelection, onDeleteSelection, penOnly, penSeen, onPenOnlyChange,
}: NotebookStudioToolbarProps) {
  // Sempre à vista: caneta, marca-texto, borracha, desfazer, refazer, cor e espessura. O resto fica em "Mais".
  const pick = (tool: DrawingTool) => { onModeChange("draw"); onDrawToolChange(tool); };
  const isTool = (tool: DrawingTool) => mode === "draw" && drawTool === tool;
  const [panel, setPanel] = useState<"" | "cor" | "espessura" | "mais">("");
  const toggle = (name: "cor" | "espessura" | "mais") => setPanel((open) => (open === name ? "" : name));
  const root = useRef<HTMLDivElement>(null);

  // Um toque fora fecha o painel aberto.
  useEffect(() => {
    if (!panel) return;
    const close = (event: Event) => {
      if (event.type === "keydown" ? (event as KeyboardEvent).key === "Escape" : !root.current?.contains(event.target as Node)) setPanel("");
    };
    document.addEventListener("pointerdown", close, true);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close, true);
      document.removeEventListener("keydown", close);
    };
  }, [panel]);

  const tool = (id: DrawingTool, label: string, Icon: typeof Pen, on = isTool(id)) =>
    <button type="button" className={`nb-dock-btn ${on ? "active" : ""}`} aria-pressed={on} onClick={() => pick(id)} title={label}><Icon /><span>{label}</span></button>;

  return <div ref={root} className="nb-studio-dock" role="toolbar" aria-label="Ferramentas do caderno">
    <button type="button" className={`nb-dock-btn ${mode === "text" ? "active" : ""}`} aria-pressed={mode === "text"} onClick={() => onModeChange("text")} title="Digitar texto"><Type /><span>Texto</span></button>
    {tool("pen", "Caneta", Pen, mode === "draw" && ["pen", "line", "rect", "circle"].includes(drawTool))}
    {tool("marker", "Marca-texto", Highlighter)}
    {tool("eraser", "Borracha", Eraser)}

    <span className="nb-studio-divider" />

    <button type="button" className="nb-dock-btn" onClick={onUndo} disabled={!canUndo} title="Desfazer" aria-label="Desfazer"><Undo2 /></button>
    <button type="button" className="nb-dock-btn" onClick={onRedo} disabled={!canRedo} title="Refazer" aria-label="Refazer"><Redo2 /></button>

    <div className="nb-studio-popover-wrap">
      <button type="button" className="nb-dock-btn" aria-label="Cor" title="Cor" aria-expanded={panel === "cor"} onClick={() => toggle("cor")}><i className="nb-dock-color" style={{ background: penColor }} /></button>
      {panel === "cor" && <div className="nb-studio-popover nb-dock-grid" aria-label="Cores da caneta">
        {PEN_COLORS.map((color) => <button key={color} type="button" className={`nb-dock-btn ${penColor === color ? "active" : ""}`} onClick={() => { onColorChange(color); setPanel(""); }} aria-label={`Cor ${color}`}><i className="nb-dock-color" style={{ background: color }} /></button>)}
        <label className="nb-dock-btn" title="Outra cor"><input type="color" value={penColor} onChange={(event) => onColorChange(event.target.value)} aria-label="Outra cor" /><i className="nb-dock-color" style={{ background: "conic-gradient(#ed5d66, #e9a133, #3aaf74, #3982dc, #9a61cf, #ed5d66)" }} /></label>
      </div>}
    </div>

    <div className="nb-studio-popover-wrap">
      <button type="button" className="nb-dock-btn" aria-label="Espessura" title="Espessura" aria-expanded={panel === "espessura"} onClick={() => toggle("espessura")}><i className="nb-dock-width" style={{ width: penWidth + 4, height: penWidth + 4, background: penColor }} /></button>
      {panel === "espessura" && <div className="nb-studio-popover nb-dock-grid" aria-label="Espessura do traço">
        {PEN_WIDTHS.map((width) => <button type="button" key={width} className={`nb-dock-btn ${penWidth === width ? "active" : ""}`} onClick={() => { onWidthChange(width); setPanel(""); }} aria-label={`Espessura ${width}`}><i className="nb-dock-width" style={{ width: width + 4, height: width + 4, background: penColor }} /></button>)}
      </div>}
    </div>

    <div className="nb-studio-popover-wrap">
      <button type="button" className={`nb-dock-btn ${isTool("select") || floraOpen ? "active" : ""}`} aria-expanded={panel === "mais"} onClick={() => toggle("mais")} title="Mais ferramentas"><MoreHorizontal /><span>Mais</span></button>
      {panel === "mais" && <div className="nb-studio-popover nb-dock-more" onClick={(event) => { if ((event.target as HTMLElement).closest("button")) setPanel(""); }}>
        {tool("select", "Selecionar", BoxSelect)}
        {tool("line", "Seta", ArrowUpRight)}
        {tool("rect", "Retângulo", Square)}
        {tool("circle", "Círculo", Circle)}
        <strong>Tipo de caneta</strong>
        {BRUSHES.map(({ id, label, Icon }) => <button key={id} type="button" className={`nb-dock-btn ${drawBrush === id ? "active" : ""}`} aria-pressed={drawBrush === id} onClick={() => { onDrawBrushChange(id); pick("pen"); }}><Icon /><span>{label}</span></button>)}
        <strong>Nota adesiva</strong>
        <div className="nb-dock-notes">{STICKY_COLORS.map((color) => <button key={color} type="button" className="nb-dock-btn" onClick={() => onAddSticky(color)} aria-label={`Adicionar nota ${color}`}><i className="nb-dock-color" style={{ background: color }} /></button>)}</div>
        <strong>Outros</strong>
        <button type="button" className={`nb-dock-btn ${floraOpen ? "active" : ""}`} onClick={onToggleFlora}><Bot /><span>Flora</span></button>
        <button type="button" className={`nb-dock-btn ${autoSolveEnabled ? "active" : ""}`} onClick={() => onToggleAutoSolve(!autoSolveEnabled)} title="Reconhecer contas desenhadas"><Sparkles /><span>Reconhecer contas</span>{mathStatus !== "idle" && <i className={mathStatus} />}</button>
        <button type="button" className="nb-dock-btn" onClick={() => { if (window.confirm("Apagar todos os desenhos e notas desta página?")) onClear(); }}><Trash2 /><span>Limpar a página</span></button>
      </div>}
    </div>

    {penSeen && onPenOnlyChange && <button type="button" className={`nb-dock-btn nb-dock-finger ${penOnly ? "" : "active"}`} aria-pressed={!penOnly} onClick={() => onPenOnlyChange(!penOnly)} title={penOnly ? "Agora o dedo move a página" : "Agora o dedo desenha"}><Hand /><span>Desenhar com o dedo</span></button>}

    {mode === "draw" && drawTool === "select" && hasSelection && <div className="nb-dock-selection">
      {onSolveSelection && <button type="button" className="nb-dock-btn active" onClick={onSolveSelection} disabled={solvingMath}>{solvingMath ? <span className="nb-studio-spinner" /> : <Sparkles />}<span>Explicar</span></button>}
      <button type="button" className="nb-dock-btn" onClick={() => onDuplicateSelection?.()}><Copy /><span>Duplicar</span></button>
      <button type="button" className="nb-dock-btn" onClick={() => onDeleteSelection?.()}><Trash2 /><span>Apagar seleção</span></button>
    </div>}
  </div>;
}
