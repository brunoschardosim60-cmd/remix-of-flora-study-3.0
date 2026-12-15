import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Atom as AtomIcon,
  ChevronDown,
  ChevronUp,
  Crosshair,
  DoorOpen,
  Eye,
  EyeOff,
  Focus,
  HeartPulse,
  Layers,
  Maximize,
  Microscope,
  Minus,
  Plus,
  RotateCcw,
  Scan,
  Scissors,
  Undo2,
  Search,
  Sun,
  X,
} from "lucide-react";
import {
  collections,
  elements,
  specimens,
  sourceFor,
  sectionAxes,
  isMolecule,
  isBacterium,
  type Atom,
  type PartInfo,
  type Specimen,
} from "./labData";
import { maxWindows } from "./labTissue";
import { loadLab } from "./labModels";
import { labEngine, disposeModel, type Settings } from "./labEngine";
import "./lab.css";

const icons = [HeartPulse, Microscope, AtomIcon];
function defaults(s: Specimen): Settings {
  return {
    selected: null,
    hidden: [],
    solo: false,
    cut: isBacterium(s) ? 45 : 0,
    axis: 0,
    spread: 0,
    light: 100,
    filled: true,
    radius: 0,
  };
}
const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export function LabViewer({
  specimen: s,
  translate,
  change,
}: {
  specimen: Specimen;
  translate: Parameters<typeof loadLab>[1];
  change: (key?: Specimen) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    lab = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof labEngine> | null>(null);
  const [parts, setParts] = useState<PartInfo[]>([]);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [opt, setOpt] = useState(() => defaults(s));
  const [inside, setInside] = useState(false);
  const [atom, setAtom] = useState<Atom>();
  const [open, setOpen] = useState(false);
  const [cuts, setCuts] = useState(0);
  const [query, setQuery] = useState("");
  const [label, , description] = specimens[s];
  const [credit, url] = sourceFor(s);
  const group = collections.find((c) => c.items.includes(s))!;
  const current = opt.selected === null ? null : parts[opt.selected];
  const ready = !!parts.length && !failed;
  const selectedName = current?.name ?? label;
  const hidden = (id: number) => (opt.solo ? id !== opt.selected : opt.hidden.includes(id));
  function patch(changes: Partial<Settings>) {
    setOpt((old) => ({ ...old, ...changes }));
  }
  function select(id: number | null, atom?: Atom) {
    setAtom(atom);
    setOpt((old) => ({
      ...old,
      selected: id,
      solo: old.solo && id !== null,
      hidden: old.hidden.filter((n) => n !== id),
    }));
    setOpen(false);
  }
  useEffect(() => {
    const controller = new AbortController();
    const error = () => {
      if (!controller.signal.aborted) setFailed(true);
    };
    loadLab(s, translate, controller.signal)
      .then((model) => {
        if (controller.signal.aborted) {
          disposeModel(model);
          return;
        }
        try {
          engine.current = labEngine(canvas.current!, model, s, select, error, setCuts);
          setParts(model.items.map(({ name, id, raw, color }) => ({ name, id, raw, color })));
        } catch {
          disposeModel(model);
          error();
        }
      })
      .catch(error);
    return () => {
      controller.abort();
      engine.current?.dispose();
      engine.current = null;
    };
  }, [s, translate, retry]);
  useEffect(() => {
    engine.current?.update(opt);
  }, [opt, parts]);
  function leave() {
    engine.current?.exit();
    setInside(false);
  }
  function enter() {
    patch({ cut: 0, spread: 0, radius: 0 });
    setInside(true);
    engine.current?.enter(opt.selected);
    setOpen(false);
  }
  function reset() {
    leave();
    engine.current?.undo(true);
    setOpt(defaults(s));
    setQuery("");
    setAtom(undefined);
    engine.current?.focus();
  }
  function toggle(id: number) {
    const hide = hidden(id) ? [] : [id];
    const previous = opt.solo ? parts.filter((p) => hidden(p.id)).map((p) => p.id) : opt.hidden;
    const next = previous.filter((n) => n !== id).concat(hide);
    if (next.length >= parts.length) return;
    if (hide.length && opt.selected === id) {
      patch({ selected: null });
      setAtom(undefined);
    }
    patch({ solo: false, hidden: next });
  }
  function isolate() {
    leave();
    patch({ solo: !opt.solo, cut: 0, spread: 0, hidden: [] });
    engine.current?.update({ ...opt, spread: 0, cut: 0 });
    engine.current?.focus(opt.solo ? null : opt.selected);
  }
  const matches = parts.filter((p) => normalize(p.name + " " + p.raw).includes(normalize(query)));
  return (
    <div className="fl-lab" ref={lab}>
      <header className="fl-header">
        <button aria-label="Voltar ao atlas" onClick={() => change()}>
          <ArrowLeft />
          <span>Atlas</span>
        </button>
        <div className="fl-brand">
          Flora <em>Lab</em>
        </div>
        <nav aria-label="Escala de estudo">
          {collections.map((c, i) => {
            const Icon = icons[i];
            return (
              <button
                key={c.title}
                aria-pressed={group === c}
                onClick={() => {
                  if (c !== group) change(c.items[0]);
                }}
              >
                <Icon />
                {c.title}
              </button>
            );
          })}
        </nav>
        {document.fullscreenEnabled && (
          <button
            aria-label="Alternar tela cheia"
            onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen();
              else void lab.current?.requestFullscreen().catch(() => {});
            }}
          >
            <Maximize />
          </button>
        )}
      </header>
      <aside className="fl-rail" data-open={open}>
        <div className="fl-pick">
          <select value={s} aria-label="Modelo" onChange={(e) => change(e.target.value as Specimen)}>
            {group.items.map((k) => (
              <option key={k} value={k}>
                {specimens[k][0]}
              </option>
            ))}
          </select>
          <button className="fl-mobile" onClick={() => setOpen(!open)}>
            <Layers /> {open ? "Fechar" : "Estruturas"}
          </button>
        </div>
        <div className="fl-catalog">
          <p>{description}</p>
          <div className="fl-label">
            <strong>Estruturas</strong>
            <span>{parts.length}</span>
          </div>
          <label className="fl-search">
            <Search />
            <input
              placeholder="Buscar no modelo"
              type="search"
              aria-label="Buscar no modelo"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="fl-list">
            {matches.map((p) => (
              <div key={p.id} data-active={opt.selected === p.id} data-hidden={hidden(p.id)}>
                <button onClick={() => select(p.id)} title={p.raw}>
                  <i style={{ background: p.color }} />
                  {p.name}
                </button>
                <button
                  aria-label={(hidden(p.id) ? "Mostrar " : "Ocultar ") + p.name}
                  disabled={!hidden(p.id) && (opt.solo || opt.hidden.length === parts.length - 1)}
                  onClick={() => toggle(p.id)}
                >
                  {hidden(p.id) ? <EyeOff /> : <Eye />}
                </button>
              </div>
            ))}
            {ready && !matches.length && <p>Nenhuma estrutura encontrada.</p>}
          </div>
          <div className="fl-source">
            <a href={url} target="_blank" rel="noreferrer">
              {credit}
            </a>
            <small>
              {isMolecule(s)
                ? "Sem águas e hidrogênios. Raios ilustrativos."
                : isBacterium(s)
                  ? "Modelo esquemático sem escala."
                  : "Texturas ilustrativas sobre superfícies segmentadas."}
            </small>
          </div>
        </div>
      </aside>
      <main className="fl-stage">
        <canvas
          key={retry}
          ref={canvas}
          style={{ cursor: opt.radius ? "crosshair" : undefined }}
          aria-label={"Modelo 3D de " + label}
        />
        {!ready ? (
          <div className="fl-status" role="status">
            {failed ? (
              <>
                Não foi possível abrir o modelo. Verifique o WebGL 2.
                <button
                  onClick={() => {
                    reset();
                    setParts([]);
                    setRetry((n) => n + 1);
                    setFailed(false);
                  }}
                >
                  Tentar novamente
                </button>
              </>
            ) : (
              "Preparando " + label + "…"
            )}
          </div>
        ) : (
          <>
            <div className="fl-view">
              <button className="fl-enter" onClick={inside ? leave : enter}>
                {inside ? <ArrowLeft /> : <DoorOpen />}
                {inside ? "Sair do interior" : "Entrar no modelo"}
              </button>
              {!inside && group === collections[0] && (
                <button
                  aria-pressed={!!opt.radius}
                  onClick={() => {
                    patch({ radius: opt.radius ? 0 : 18 });
                  }}
                >
                  <Scissors />
                  {opt.radius ? "Concluir" : "Dissecar"}
                </button>
              )}
              {isMolecule(s) && (
                <button aria-pressed={!opt.filled} onClick={() => patch({ filled: !opt.filled })}>
                  <AtomIcon />
                  {opt.filled ? "Reduzir átomos" : "Raio completo"}
                </button>
              )}
            </div>
            {!inside && (opt.radius > 0 || cuts > 0) && (
              <div className="fl-scalpel">
                {opt.radius > 0 && (
                  <label>
                    Raio
                    <input
                      type="range"
                      aria-label="Raio da abertura"
                      value={opt.radius}
                      min="3"
                      max="42"
                      onChange={(e) => patch({ radius: Number(e.target.value) })}
                    />
                  </label>
                )}
                <button disabled={!cuts} aria-label="Desfazer abertura" onClick={() => engine.current?.undo()}>
                  <Undo2 /> {cuts}/{maxWindows}
                </button>
              </div>
            )}
            <div className="fl-tools">
              <button aria-label="Restaurar modelo" title="Restaurar modelo" onClick={reset}>
                <RotateCcw />
              </button>
              <button
                aria-label={inside ? "Avançar" : "Ampliar"}
                title={inside ? "Avançar" : "Ampliar"}
                onClick={() => engine.current?.move(1)}
              >
                {inside ? <ChevronUp /> : <Plus />}
              </button>
              <button
                aria-label={inside ? "Recuar" : "Reduzir"}
                title={inside ? "Recuar" : "Reduzir"}
                onClick={() => engine.current?.move(-1)}
              >
                {inside ? <ChevronDown /> : <Minus />}
              </button>
              <button
                aria-label="Centralizar"
                title="Centralizar"
                onClick={() => (inside ? enter() : engine.current?.focus(opt.selected))}
              >
                <Crosshair />
              </button>
            </div>
            {inside && <div className="fl-reticle" aria-hidden="true" />}
            {current && (
              <div className="fl-card">
                <div>
                  <strong>{selectedName}</strong>
                  <button
                    aria-label="Limpar seleção"
                    onClick={() => {
                      if (opt.solo) isolate();
                      select(null);
                    }}
                  >
                    <X />
                  </button>
                </div>
                {atom && (
                  <small>
                    {elements[atom.element] ?? atom.element} · {atom.name} · {atom.residue} {atom.number} ·{" "}
                    {atom.chain} · ({atom.x}, {atom.y}, {atom.z}) Å
                  </small>
                )}
                <div>
                  <button onClick={isolate}>
                    <Scan />
                    {opt.solo ? "Mostrar tudo" : "Isolar"}
                  </button>
                  <button onClick={() => (inside ? enter() : engine.current?.focus(opt.selected))}>
                    <Focus />
                    {inside ? "Ir até aqui" : "Focar"}
                  </button>
                  {!opt.solo && opt.hidden.length < parts.length - 1 && (
                    <button onClick={() => toggle(current.id)}>
                      <EyeOff />
                      Ocultar
                    </button>
                  )}
                </div>
              </div>
            )}
            <div className="fl-hint">
              {opt.radius
                ? cuts === maxWindows
                  ? "Limite de aberturas atingido. Desfaça uma para continuar."
                  : "Toque para abrir só a camada atingida · Arraste para girar · Concluir para identificar"
                : inside
                  ? "Arraste para olhar · WASD ou roda para mover · A câmera atravessa superfícies"
                  : "Arraste para girar · Roda ou pinça para ampliar · Toque para identificar"}
            </div>
          </>
        )}
      </main>
      <footer className="fl-footer">
        {inside ? (
          <div className="fl-walk">
            <strong>Câmera livre</strong>
            <button onClick={() => engine.current?.move(-2)}>Recuar</button>
            <button onClick={() => engine.current?.move(2)}>Avançar</button>
          </div>
        ) : (
          <>
            <select
              value={opt.axis}
              aria-label="Plano de corte"
              onChange={(e) => patch({ axis: Number(e.target.value) })}
            >
              {sectionAxes.map((a, i) => (
                <option value={i} key={a}>
                  {a}
                </option>
              ))}
            </select>
            <label>
              <span>
                Corte <b>{opt.cut}%</b>
              </span>
              <input
                type="range"
                aria-label="Corte"
                max="99"
                value={opt.cut}
                onChange={(e) => patch({ cut: Number(e.target.value) })}
              />
            </label>
            <label>
              <span>
                Separação <b>{opt.spread}%</b>
              </span>
              <input
                type="range"
                aria-label="Separação"
                value={opt.spread}
                onChange={(e) => patch({ spread: Number(e.target.value) })}
              />
            </label>
          </>
        )}
        <label className="fl-light">
          <span>
            <Sun /> Luz <b>{opt.light}%</b>
          </span>
          <input
            type="range"
            aria-label="Luz"
            min="20"
            max="200"
            value={opt.light}
            onChange={(e) => patch({ light: Number(e.target.value) })}
          />
        </label>
      </footer>
    </div>
  );
}
