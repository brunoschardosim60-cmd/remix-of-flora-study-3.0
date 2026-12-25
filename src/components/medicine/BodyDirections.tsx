import { useId, useState } from "react";
import type { AtlasView } from "@/lib/medicineData";
import {
  answerDirectionsQuiz,
  createDirectionsQuiz,
  nextDirectionsQuizQuestion,
} from "@/lib/directionsQuiz";
import "./body-directions.css";

export type GuideTab = "direcoes" | "cortes" | "praticar";

export type DirectionId =
  | "superior"
  | "inferior"
  | "anterior"
  | "posterior"
  | "medial"
  | "lateral"
  | "proximal"
  | "distal"
  | "superficial"
  | "profundo";

export type PlaneId = "sagital" | "coronal" | "transversal";

export type GuideAxis = "vertical" | "depth" | "midline" | "limb" | "surface";

export interface DirectionItem {
  id: DirectionId;
  label: string;
  shortHint: string;
  sentence: string;
  example: string;
  axis: GuideAxis;
}

export interface PlaneItem {
  id: PlaneId;
  label: string;
  shortHint: string;
  sentence: string;
  example: string;
  axis: GuideAxis;
}

export interface DirectionsState {
  tab: GuideTab;
  direction: DirectionId;
  plane: PlaneId;
  practiceKind: "direction" | "plane";
  practiceAnswered: boolean;
}

export const ANATOMICAL_POSITION_TEXT =
  "Posição anatômica: em pé, olhando para a frente, braços ao lado do corpo e palmas das mãos viradas para a frente.";

export const BODY_SIDES_NOTE =
  "Direita e esquerda são as da pessoa do desenho, não de quem olha.";

export const ANATOMICAL_DIRECTIONS: readonly DirectionItem[] = [
  {
    id: "superior",
    label: "Superior",
    shortHint: "para a cabeça",
    sentence: "Em direção à cabeça, na parte de cima do corpo.",
    example: "A cabeça é superior ao peito.",
    axis: "vertical",
  },
  {
    id: "inferior",
    label: "Inferior",
    shortHint: "para os pés",
    sentence: "Em direção aos pés, na parte de baixo do corpo.",
    example: "Os pés são inferiores aos joelhos.",
    axis: "vertical",
  },
  {
    id: "anterior",
    label: "Anterior",
    shortHint: "para a frente",
    sentence: "Para a frente do corpo, do lado do rosto e do peito.",
    example: "O peito é anterior às costas.",
    axis: "depth",
  },
  {
    id: "posterior",
    label: "Posterior",
    shortHint: "para trás",
    sentence: "Para trás do corpo, do lado das costas.",
    example: "As costas são posteriores ao peito.",
    axis: "depth",
  },
  {
    id: "medial",
    label: "Medial",
    shortHint: "perto do meio",
    sentence: "Mais perto da linha do meio do corpo.",
    example: "O nariz é medial às orelhas.",
    axis: "midline",
  },
  {
    id: "lateral",
    label: "Lateral",
    shortHint: "longe do meio",
    sentence: "Mais longe da linha do meio do corpo, para os lados.",
    example: "As orelhas são laterais ao nariz.",
    axis: "midline",
  },
  {
    id: "proximal",
    label: "Proximal",
    shortHint: "perto do tronco",
    sentence: "Nos braços e nas pernas, mais perto de onde o membro se liga ao tronco.",
    example: "O cotovelo é proximal à mão.",
    axis: "limb",
  },
  {
    id: "distal",
    label: "Distal",
    shortHint: "longe do tronco",
    sentence: "Nos braços e nas pernas, mais longe de onde o membro se liga ao tronco.",
    example: "A mão é distal ao cotovelo.",
    axis: "limb",
  },
  {
    id: "superficial",
    label: "Superficial",
    shortHint: "perto da pele",
    sentence: "Mais perto da pele, na parte de fora do corpo.",
    example: "A pele é superficial aos músculos.",
    axis: "surface",
  },
  {
    id: "profundo",
    label: "Profundo",
    shortHint: "longe da pele",
    sentence: "Mais longe da pele, para dentro do corpo.",
    example: "Os ossos são profundos em relação à pele.",
    axis: "surface",
  },
];

export const ANATOMICAL_PLANES: readonly PlaneItem[] = [
  {
    id: "sagital",
    label: "Sagital",
    shortHint: "direita e esquerda",
    sentence: "Separa o corpo em lado direito e lado esquerdo. O mediano passa bem no meio.",
    example: "Um corte sagital mediano separa o lado direito do lado esquerdo pelo meio.",
    axis: "midline",
  },
  {
    id: "coronal",
    label: "Coronal (frontal)",
    shortHint: "frente e trás",
    sentence: "Separa o corpo em parte da frente (anterior) e parte de trás (posterior).",
    example: "Um corte coronal separa o peito das costas.",
    axis: "depth",
  },
  {
    id: "transversal",
    label: "Transversal (axial)",
    shortHint: "cima e baixo",
    sentence: "Separa o corpo em parte de cima (superior) e parte de baixo (inferior).",
    example: "A tomografia costuma mostrar cortes transversais.",
    axis: "vertical",
  },
];

const AXIS_COLOR: Record<GuideAxis, string> = {
  vertical: "var(--bd-axis-vertical)",
  depth: "var(--bd-axis-depth)",
  midline: "var(--bd-axis-midline)",
  limb: "var(--bd-axis-limb)",
  surface: "var(--bd-axis-surface)",
};

export function useBodyDirections() {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<DirectionsState>({
    tab: "direcoes",
    direction: "superior",
    plane: "sagital",
    practiceKind: "direction",
    practiceAnswered: false,
  });

  return {
    open,
    state,
    toggle: () => setOpen((value) => !value),
    setTab: (tab: GuideTab) =>
      setState((current) => ({
        ...current,
        tab,
        practiceAnswered: current.tab === "praticar" && tab === "praticar" ? false : current.practiceAnswered,
      })),
    setDirection: (direction: DirectionId) =>
      setState((current) => ({
        ...current,
        tab: current.tab === "praticar" ? "praticar" : "direcoes",
        direction,
        practiceKind: "direction",
        practiceAnswered: current.tab === "praticar",
      })),
    setPlane: (plane: PlaneId) =>
      setState((current) => ({
        ...current,
        tab: current.tab === "praticar" ? "praticar" : "cortes",
        plane,
        practiceKind: "plane",
        practiceAnswered: current.tab === "praticar",
      })),
  };
}

export function BodyDirectionsBanner() {
  return (
    <div className="bd-banner" role="note" aria-label="Posição anatômica">
      <span className="bd-banner-tag">Referência</span>
      <p>{ANATOMICAL_POSITION_TEXT}</p>
    </div>
  );
}

interface BodyDirectionsPanelProps {
  state: DirectionsState;
  view: AtlasView;
  onSelectTab: (tab: GuideTab) => void;
  onSelectDirection: (direction: DirectionId) => void;
  onSelectPlane: (plane: PlaneId) => void;
}

export function BodyDirectionsPanel({
  state,
  view,
  onSelectTab,
  onSelectDirection,
  onSelectPlane,
}: BodyDirectionsPanelProps) {
  const [quiz, setQuiz] = useState(() => createDirectionsQuiz(ANATOMICAL_DIRECTIONS, ANATOMICAL_PLANES, () => 0));
  const [quizStarted, setQuizStarted] = useState(false);
  const question = quiz.questions[quiz.index];
  const activeDirection =
    ANATOMICAL_DIRECTIONS.find((item) => item.id === state.direction) ?? ANATOMICAL_DIRECTIONS[0];
  const activePlane =
    ANATOMICAL_PLANES.find((item) => item.id === state.plane) ?? ANATOMICAL_PLANES[0];
  const activeItem = state.tab === "direcoes" ? activeDirection : activePlane;

  const restartQuiz = () => {
    setQuiz(createDirectionsQuiz(ANATOMICAL_DIRECTIONS, ANATOMICAL_PLANES));
    setQuizStarted(true);
    onSelectTab("praticar");
  };

  const openPractice = () => {
    if (!quizStarted) {
      setQuiz(createDirectionsQuiz(ANATOMICAL_DIRECTIONS, ANATOMICAL_PLANES));
      setQuizStarted(true);
    }
    onSelectTab("praticar");
  };

  return (
    <aside className="bd-panel" aria-label="Guia de posições e cortes anatômicos">
      <div className="bd-tabs" role="tablist" aria-label="Modo do guia anatômico">
        <button
          type="button"
          role="tab"
          aria-selected={state.tab === "direcoes"}
          className={state.tab === "direcoes" ? "active" : ""}
          onClick={() => onSelectTab("direcoes")}
        >
          Direções
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={state.tab === "cortes"}
          className={state.tab === "cortes" ? "active" : ""}
          onClick={() => onSelectTab("cortes")}
        >
          Cortes
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={state.tab === "praticar"}
          className={state.tab === "praticar" ? "active" : ""}
          onClick={openPractice}
        >
          Praticar
        </button>
      </div>

      {state.tab === "praticar" ? (
        quiz.index >= quiz.questions.length || !question ? (
          <div className="bd-quiz-summary" aria-live="polite">
            <p>Você acertou {quiz.firstPassCorrect} de 8</p>
            <button type="button" className="bd-quiz-next" onClick={restartQuiz}>
              Praticar de novo
            </button>
          </div>
        ) : (
          <section className="bd-quiz" aria-label="Pergunta de prática">
            <p className="bd-quiz-count">
              Pergunta {quiz.index + 1}{quiz.index < 8 ? " de 8" : " (revisão)"}
            </p>
            <p className="bd-quiz-prompt">{question.prompt}</p>
            <div className="bd-quiz-options" role="group" aria-label="Opções de resposta">
              {question.options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="bd-quiz-option"
                  data-axis={question.axis}
                  disabled={quiz.answered !== null}
                  onClick={() => {
                    setQuiz((current) => answerDirectionsQuiz(current, option.id));
                    if (question.kind === "direction") onSelectDirection(question.answerId);
                    else onSelectPlane(question.answerId);
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {quiz.answered !== null && (
              <p className={`bd-quiz-feedback ${quiz.answered ? "is-correct" : "is-incorrect"}`} role="status">
                {quiz.answered ? "Certo" : "Errado"}: {question.answer}
              </p>
            )}
            {quiz.answered !== null && (
              <button
                type="button"
                className="bd-quiz-next"
                onClick={() => {
                  setQuiz((current) => nextDirectionsQuizQuestion(current));
                  onSelectTab("praticar");
                }}
              >
                Próxima
              </button>
            )}
          </section>
        )
      ) : state.tab === "direcoes" ? (
        <div className="bd-choices bd-choices-directions" role="group" aria-label="Direções anatômicas">
          {ANATOMICAL_DIRECTIONS.map((item) => {
            const isActive = item.id === state.direction;
            return (
              <button
                key={item.id}
                type="button"
                className={`bd-choice${isActive ? " active" : ""}`}
                data-axis={item.axis}
                aria-pressed={isActive}
                onClick={() => onSelectDirection(item.id)}
              >
                <span className="bd-choice-dot" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="bd-choices bd-choices-planes" role="group" aria-label="Planos de corte anatômico">
          {ANATOMICAL_PLANES.map((item) => {
            const isActive = item.id === state.plane;
            return (
              <button
                key={item.id}
                type="button"
                className={`bd-choice bd-choice-plane${isActive ? " active" : ""}`}
                data-axis={item.axis}
                aria-pressed={isActive}
                onClick={() => onSelectPlane(item.id)}
              >
                <span className="bd-choice-dot" aria-hidden="true" />
                <span className="bd-choice-copy">
                  <strong>{item.label}</strong>
                  <small>{item.shortHint}</small>
                </span>
              </button>
            );
          })}
        </div>
      )}

      {state.tab !== "praticar" && (
        <div className="bd-card" data-axis={activeItem.axis} aria-live="polite">
          <div className="bd-card-head">
            <span className="bd-card-dot" aria-hidden="true" />
            <h3>{activeItem.label}</h3>
            <span className="bd-card-hint">{activeItem.shortHint}</span>
          </div>
          <p className="bd-card-sentence">{activeItem.sentence}</p>
          <p className="bd-card-example">
            <strong>Exemplo:</strong> <span>{activeItem.example}</span>
          </p>
        </div>
      )}

      <p className="bd-sides-note">
        <strong>{view === "anterior" ? "Frente (D · E)" : "Costas (E · D)"}:</strong>{" "}
        <span>{BODY_SIDES_NOTE}</span>
      </p>
    </aside>
  );
}

interface BodyDirectionsOverlayProps {
  state: DirectionsState;
  view: AtlasView;
}

export function BodyDirectionsOverlay({ state, view }: BodyDirectionsOverlayProps) {
  const uid = useId().replace(/:/g, "");
  if (state.tab === "praticar" && !state.practiceAnswered) return null;

  const activeDirection =
    ANATOMICAL_DIRECTIONS.find((item) => item.id === state.direction) ?? ANATOMICAL_DIRECTIONS[0];
  const activePlane =
    ANATOMICAL_PLANES.find((item) => item.id === state.plane) ?? ANATOMICAL_PLANES[0];

  const showDirection = state.tab === "direcoes" || (state.tab === "praticar" && state.practiceKind === "direction");
  const label =
    showDirection
      ? `Setas indicando a direção ${activeDirection.label} no corpo (${view === "anterior" ? "vista de frente" : "vista de costas"})`
      : `Plano de corte ${activePlane.label} sobre o corpo (${view === "anterior" ? "vista de frente" : "vista de costas"})`;

  return (
    <svg
      className="bd-svg"
      viewBox="0 0 400 700"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id={`${uid}-sagital`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={AXIS_COLOR.midline} stopOpacity="0.34" />
          <stop offset="50%" stopColor={AXIS_COLOR.midline} stopOpacity="0.18" />
          <stop offset="100%" stopColor={AXIS_COLOR.midline} stopOpacity="0.32" />
        </linearGradient>
        <linearGradient id={`${uid}-coronal`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={AXIS_COLOR.depth} stopOpacity="0.28" />
          <stop offset="50%" stopColor={AXIS_COLOR.depth} stopOpacity="0.14" />
          <stop offset="100%" stopColor={AXIS_COLOR.depth} stopOpacity="0.26" />
        </linearGradient>
        <linearGradient id={`${uid}-transversal`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={AXIS_COLOR.vertical} stopOpacity="0.38" />
          <stop offset="55%" stopColor={AXIS_COLOR.vertical} stopOpacity="0.22" />
          <stop offset="100%" stopColor={AXIS_COLOR.vertical} stopOpacity="0.34" />
        </linearGradient>
      </defs>

      {showDirection ? (
        <DirectionGraphic direction={state.direction} view={view} />
      ) : (
        <PlaneGraphic plane={state.plane} view={view} uid={uid} />
      )}
    </svg>
  );
}

function SvgArrow({
  x1,
  y1,
  x2,
  y2,
  color,
  width = 4.5,
  head = 15,
  dashed = false,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width?: number;
  head?: number;
  dashed?: boolean;
}) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const px = -uy;
  const py = ux;
  const half = head * 0.56;
  const shaftEndX = x2 - ux * (head * 0.72);
  const shaftEndY = y2 - uy * (head * 0.72);
  const leftX = x2 - ux * head + px * half;
  const leftY = y2 - uy * head + py * half;
  const rightX = x2 - ux * head - px * half;
  const rightY = y2 - uy * head - py * half;
  const headPoints = `${x2},${y2} ${leftX},${leftY} ${rightX},${rightY}`;
  const dash = dashed ? "7 6" : undefined;

  return (
    <g className="bd-svg-arrow">
      <line
        x1={x1}
        y1={y1}
        x2={shaftEndX}
        y2={shaftEndY}
        stroke="var(--bd-halo)"
        strokeWidth={width + 4.5}
        strokeLinecap="round"
        strokeDasharray={dash}
      />
      <polygon
        points={headPoints}
        fill="var(--bd-halo)"
        stroke="var(--bd-halo)"
        strokeWidth={4}
        strokeLinejoin="round"
      />
      <line
        x1={x1}
        y1={y1}
        x2={shaftEndX}
        y2={shaftEndY}
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
        strokeDasharray={dash}
      />
      <polygon points={headPoints} fill={color} stroke={color} strokeWidth={1.2} strokeLinejoin="round" />
    </g>
  );
}

function SvgPill({
  x,
  y,
  text,
  accent,
}: {
  x: number;
  y: number;
  text: string;
  accent: string;
}) {
  const width = Math.max(74, Math.round(text.length * 7.6 + 24));
  const height = 26;
  return (
    <g className="bd-svg-pill" transform={`translate(${x}, ${y})`}>
      <rect
        x={-width / 2}
        y={-height / 2}
        width={width}
        height={height}
        rx={13}
        fill="var(--bd-pill-bg)"
        stroke={accent}
        strokeWidth={1.6}
      />
      <text
        x={0}
        y={0.5}
        textAnchor="middle"
        dominantBaseline="central"
        fill="var(--bd-pill-ink)"
        fontSize="12"
        fontWeight="700"
      >
        {text}
      </text>
    </g>
  );
}

/** Direção que sai da tela (ponto, a ponta da seta) ou entra nela (cruz, as penas da seta). */
function DepthMark({ toward, color }: { toward: boolean; color: string }) {
  const arm = 34 * Math.SQRT1_2;
  return (
    <g data-depth={toward ? "sai" : "entra"}>
      <circle cx={200} cy={218} r={34} fill={color} fillOpacity={0.14} stroke="var(--bd-halo)" strokeWidth={6} />
      <circle cx={200} cy={218} r={34} fill="none" stroke={color} strokeWidth={3} />
      {toward
        ? <circle cx={200} cy={218} r={11} fill={color} stroke="var(--bd-halo)" strokeWidth={3} />
        : ([1, -1] as const).map((side) => (
          <line key={side} x1={200 - arm} y1={218 - arm * side} x2={200 + arm} y2={218 + arm * side} stroke={color} strokeWidth={4} strokeLinecap="round" />
        ))}
    </g>
  );
}

function SideProfileInset({
  mode,
  color,
}: {
  mode: "anterior" | "posterior" | "coronal";
  color: string;
}) {
  return (
    <g className="bd-inset">
      <rect
        x={14}
        y={456}
        width={106}
        height={152}
        rx={14}
        fill="var(--bd-inset-bg)"
        stroke={color}
        strokeOpacity="0.45"
        strokeWidth={1.5}
      />
      <text
        x={67}
        y={474}
        textAnchor="middle"
        fill="var(--bd-pill-muted)"
        fontSize="10"
        fontWeight="700"
      >
        VISTA DE LADO
      </text>
      {/* Silhueta de perfil olhando para a direita (frente à direita, costas à esquerda) */}
      <g fill="var(--bd-silhouette)" stroke="var(--bd-silhouette-edge)" strokeWidth={1.2}>
        <circle cx={66} cy={499} r={11.5} />
        <path d="M 76 497 L 80 500 L 76 503 Z" />
        <path d="M 61 510 L 70 510 L 72 520 C 78 525 80 540 77 556 L 75 574 L 57 574 L 55 552 C 53 538 54 524 60 519 Z" />
      </g>

      {mode === "anterior" && (
        <>
          <SvgArrow x1={79} y1={540} x2={112} y2={540} color={color} width={3.6} head={11} />
          <text x={67} y={596} textAnchor="middle" fill={color} fontSize="11.5" fontWeight="800">
            Para a frente
          </text>
        </>
      )}

      {mode === "posterior" && (
        <>
          <SvgArrow x1={53} y1={540} x2={20} y2={540} color={color} width={3.6} head={11} />
          <text x={67} y={596} textAnchor="middle" fill={color} fontSize="11.5" fontWeight="800">
            Para trás
          </text>
        </>
      )}

      {mode === "coronal" && (
        <>
          <rect x={63} y={482} width={6} height={96} rx={3} fill={color} fillOpacity="0.32" />
          <line x1={66} y1={482} x2={66} y2={578} stroke={color} strokeWidth={2.4} strokeDasharray="5 3" />
          <text x={41} y={596} textAnchor="middle" fill="var(--bd-pill-ink)" fontSize="10.5" fontWeight="700">
            Trás
          </text>
          <text x={93} y={596} textAnchor="middle" fill="var(--bd-pill-ink)" fontSize="10.5" fontWeight="700">
            Frente
          </text>
        </>
      )}
    </g>
  );
}

function DepthSectionInset({
  mode,
  color,
}: {
  mode: "superficial" | "profundo";
  color: string;
}) {
  return (
    <g className="bd-inset">
      <rect
        x={14}
        y={468}
        width={106}
        height={142}
        rx={14}
        fill="var(--bd-inset-bg)"
        stroke={color}
        strokeOpacity="0.45"
        strokeWidth={1.5}
      />
      <text
        x={67}
        y={486}
        textAnchor="middle"
        fill="var(--bd-pill-muted)"
        fontSize="10"
        fontWeight="700"
      >
        CAMADAS
      </text>
      <circle
        cx={67}
        cy={536}
        r={35}
        fill={mode === "superficial" ? color : "var(--bd-silhouette)"}
        fillOpacity={mode === "superficial" ? "0.22" : "0.7"}
        stroke={mode === "superficial" ? color : "var(--bd-silhouette-edge)"}
        strokeWidth={mode === "superficial" ? 3 : 1.4}
      />
      <circle
        cx={67}
        cy={536}
        r={23}
        fill="var(--bd-inset-bg)"
        stroke="var(--bd-silhouette-edge)"
        strokeWidth={1.2}
      />
      <circle
        cx={67}
        cy={536}
        r={11}
        fill={mode === "profundo" ? color : "var(--bd-silhouette)"}
        fillOpacity={mode === "profundo" ? "0.42" : "0.9"}
        stroke={mode === "profundo" ? color : "var(--bd-silhouette-edge)"}
        strokeWidth={mode === "profundo" ? 2.4 : 1.2}
      />
      {mode === "superficial" ? (
        <>
          <SvgArrow x1={67} y1={536} x2={104} y2={536} color={color} width={3.4} head={10} />
          <text x={67} y={596} textAnchor="middle" fill={color} fontSize="11" fontWeight="800">
            Perto da pele
          </text>
        </>
      ) : (
        <>
          <SvgArrow x1={105} y1={536} x2={71} y2={536} color={color} width={3.4} head={10} />
          <text x={67} y={596} textAnchor="middle" fill={color} fontSize="11" fontWeight="800">
            Para dentro
          </text>
        </>
      )}
    </g>
  );
}

function DirectionGraphic({ direction, view }: { direction: DirectionId; view: AtlasView }) {
  switch (direction) {
    case "superior": {
      const color = AXIS_COLOR.vertical;
      return (
        <g data-direction="superior">
          <line
            x1={164}
            y1={392}
            x2={236}
            y2={392}
            stroke="var(--bd-halo)"
            strokeWidth={6}
            strokeLinecap="round"
          />
          <line
            x1={164}
            y1={392}
            x2={236}
            y2={392}
            stroke={color}
            strokeWidth={2.4}
            strokeDasharray="6 5"
            strokeLinecap="round"
          />
          <SvgArrow x1={158} y1={318} x2={158} y2={180} color={color} width={3} head={11} dashed />
          <SvgArrow x1={242} y1={318} x2={242} y2={180} color={color} width={3} head={11} dashed />
          <SvgArrow x1={200} y1={388} x2={200} y2={22} color={color} width={5.2} head={17} />
          <SvgPill x={200} y={418} text="Para a cabeça" accent={color} />
        </g>
      );
    }

    case "inferior": {
      const color = AXIS_COLOR.vertical;
      return (
        <g data-direction="inferior">
          <line
            x1={164}
            y1={194}
            x2={236}
            y2={194}
            stroke="var(--bd-halo)"
            strokeWidth={6}
            strokeLinecap="round"
          />
          <line
            x1={164}
            y1={194}
            x2={236}
            y2={194}
            stroke={color}
            strokeWidth={2.4}
            strokeDasharray="6 5"
            strokeLinecap="round"
          />
          <SvgArrow x1={162} y1={404} x2={162} y2={556} color={color} width={3} head={11} dashed />
          <SvgArrow x1={238} y1={404} x2={238} y2={556} color={color} width={3} head={11} dashed />
          <SvgArrow x1={200} y1={198} x2={200} y2={668} color={color} width={5.2} head={17} />
          <SvgPill x={200} y={168} text="Para os pés" accent={color} />
        </g>
      );
    }

    case "anterior":
    case "posterior": {
      const color = AXIS_COLOR.depth;
      const front = direction === "anterior",
        toward = front === (view === "anterior");
      return (
        <g data-direction={direction}>
          <DepthMark toward={toward} color={color} />
          <SvgPill
            x={200}
            y={280}
            text={`${front ? "Frente" : "Costas"} · ${toward ? "vem na sua direção" : "do outro lado"}`}
            accent={color}
          />
          <SideProfileInset mode={front ? "anterior" : "posterior"} color={color} />
        </g>
      );
    }

    case "medial": {
      const color = AXIS_COLOR.midline;
      return (
        <g data-direction="medial">
          <line x1={200} y1={16} x2={200} y2={682} stroke="var(--bd-halo)" strokeWidth={5.5} strokeDasharray="8 6" />
          <line x1={200} y1={16} x2={200} y2={682} stroke={color} strokeWidth={2.4} strokeDasharray="8 6" />
          {/* Orelhas -> nariz (meio) */}
          <SvgArrow x1={146} y1={64} x2={192} y2={64} color={color} width={4} head={12} />
          <SvgArrow x1={254} y1={64} x2={208} y2={64} color={color} width={4} head={12} />
          {/* Ombros -> tronco central */}
          <SvgArrow x1={116} y1={186} x2={190} y2={186} color={color} width={4.6} head={14} />
          <SvgArrow x1={284} y1={186} x2={210} y2={186} color={color} width={4.6} head={14} />
          {/* Coxas -> linha média */}
          <SvgArrow x1={126} y1={462} x2={190} y2={462} color={color} width={4.6} head={14} />
          <SvgArrow x1={274} y1={462} x2={210} y2={462} color={color} width={4.6} head={14} />
          <circle cx={200} cy={64} r={5.5} fill={color} stroke="var(--bd-halo)" strokeWidth={2.5} />
          <SvgPill x={200} y={322} text="Linha média" accent={color} />
        </g>
      );
    }

    case "lateral": {
      const color = AXIS_COLOR.midline;
      return (
        <g data-direction="lateral">
          <line x1={200} y1={16} x2={200} y2={682} stroke="var(--bd-halo)" strokeWidth={5.5} strokeDasharray="8 6" />
          <line x1={200} y1={16} x2={200} y2={682} stroke={color} strokeWidth={2.4} strokeDasharray="8 6" />
          {/* Meio -> orelhas */}
          <SvgArrow x1={190} y1={64} x2={144} y2={64} color={color} width={4} head={12} />
          <SvgArrow x1={210} y1={64} x2={256} y2={64} color={color} width={4} head={12} />
          {/* Meio -> ombros/lados */}
          <SvgArrow x1={190} y1={186} x2={112} y2={186} color={color} width={4.6} head={14} />
          <SvgArrow x1={210} y1={186} x2={288} y2={186} color={color} width={4.6} head={14} />
          {/* Meio -> fora das coxas */}
          <SvgArrow x1={190} y1={462} x2={118} y2={462} color={color} width={4.6} head={14} />
          <SvgArrow x1={210} y1={462} x2={282} y2={462} color={color} width={4.6} head={14} />
          <SvgPill x={200} y={322} text="Longe do meio" accent={color} />
        </g>
      );
    }

    case "proximal": {
      const color = AXIS_COLOR.limb;
      return (
        <g data-direction="proximal">
          {/* Anéis de ligação ao tronco (ombros e quadris) */}
          <circle cx={134} cy={132} r={10} fill="none" stroke="var(--bd-halo)" strokeWidth={5} />
          <circle cx={134} cy={132} r={10} fill="none" stroke={color} strokeWidth={2.4} strokeDasharray="4 3" />
          <circle cx={266} cy={132} r={10} fill="none" stroke="var(--bd-halo)" strokeWidth={5} />
          <circle cx={266} cy={132} r={10} fill="none" stroke={color} strokeWidth={2.4} strokeDasharray="4 3" />
          <circle cx={158} cy={358} r={10} fill="none" stroke="var(--bd-halo)" strokeWidth={5} />
          <circle cx={158} cy={358} r={10} fill="none" stroke={color} strokeWidth={2.4} strokeDasharray="4 3" />
          <circle cx={242} cy={358} r={10} fill="none" stroke="var(--bd-halo)" strokeWidth={5} />
          <circle cx={242} cy={358} r={10} fill="none" stroke={color} strokeWidth={2.4} strokeDasharray="4 3" />
          {/* Braços: mão -> cotovelo -> ombro */}
          <SvgArrow x1={92} y1={362} x2={132} y2={146} color={color} width={4.6} head={14} />
          <SvgArrow x1={308} y1={362} x2={268} y2={146} color={color} width={4.6} head={14} />
          {/* Pernas: tornozelo -> joelho -> quadril */}
          <SvgArrow x1={172} y1={638} x2={159} y2={374} color={color} width={4.6} head={14} />
          <SvgArrow x1={228} y1={638} x2={241} y2={374} color={color} width={4.6} head={14} />
          {/* Marcação suave no cotovelo */}
          <circle cx={112} cy={248} r={5} fill={color} stroke="var(--bd-halo)" strokeWidth={2.5} />
          <circle cx={288} cy={248} r={5} fill={color} stroke="var(--bd-halo)" strokeWidth={2.5} />
          <SvgPill x={200} y={266} text="Perto do tronco" accent={color} />
        </g>
      );
    }

    case "distal": {
      const color = AXIS_COLOR.limb;
      return (
        <g data-direction="distal">
          <circle cx={134} cy={132} r={10} fill="none" stroke="var(--bd-halo)" strokeWidth={5} />
          <circle cx={134} cy={132} r={10} fill="none" stroke={color} strokeWidth={2.4} strokeDasharray="4 3" />
          <circle cx={266} cy={132} r={10} fill="none" stroke="var(--bd-halo)" strokeWidth={5} />
          <circle cx={266} cy={132} r={10} fill="none" stroke={color} strokeWidth={2.4} strokeDasharray="4 3" />
          <circle cx={158} cy={358} r={10} fill="none" stroke="var(--bd-halo)" strokeWidth={5} />
          <circle cx={158} cy={358} r={10} fill="none" stroke={color} strokeWidth={2.4} strokeDasharray="4 3" />
          <circle cx={242} cy={358} r={10} fill="none" stroke="var(--bd-halo)" strokeWidth={5} />
          <circle cx={242} cy={358} r={10} fill="none" stroke={color} strokeWidth={2.4} strokeDasharray="4 3" />
          {/* Braços: ombro -> cotovelo -> mão */}
          <SvgArrow x1={132} y1={146} x2={90} y2={374} color={color} width={4.6} head={14} />
          <SvgArrow x1={268} y1={146} x2={310} y2={374} color={color} width={4.6} head={14} />
          {/* Pernas: quadril -> joelho -> pés */}
          <SvgArrow x1={159} y1={374} x2={172} y2={652} color={color} width={4.6} head={14} />
          <SvgArrow x1={241} y1={374} x2={228} y2={652} color={color} width={4.6} head={14} />
          <SvgPill x={200} y={266} text="Longe do tronco" accent={color} />
        </g>
      );
    }

    case "superficial": {
      const color = AXIS_COLOR.surface;
      return (
        <g data-direction="superficial">
          {/* Contornos realçando a pele nos flancos e coxas */}
          <path d="M 142 222 Q 134 270 140 318" fill="none" stroke="var(--bd-halo)" strokeWidth={7} strokeLinecap="round" />
          <path d="M 142 222 Q 134 270 140 318" fill="none" stroke={color} strokeWidth={3.5} strokeLinecap="round" />
          <path d="M 258 222 Q 266 270 260 318" fill="none" stroke="var(--bd-halo)" strokeWidth={7} strokeLinecap="round" />
          <path d="M 258 222 Q 266 270 260 318" fill="none" stroke={color} strokeWidth={3.5} strokeLinecap="round" />
          {/* Setas de dentro para a pele */}
          <SvgArrow x1={182} y1={270} x2={140} y2={270} color={color} width={4.4} head={13} />
          <SvgArrow x1={218} y1={270} x2={260} y2={270} color={color} width={4.4} head={13} />
          <SvgArrow x1={164} y1={436} x2={126} y2={436} color={color} width={4.2} head={12} />
          <SvgArrow x1={236} y1={436} x2={274} y2={436} color={color} width={4.2} head={12} />
          <SvgPill x={200} y={220} text="Para a pele" accent={color} />
          <DepthSectionInset mode="superficial" color={color} />
        </g>
      );
    }

    case "profundo": {
      const color = AXIS_COLOR.surface;
      return (
        <g data-direction="profundo">
          {/* Alvo interno no tronco */}
          <circle cx={200} cy={270} r={12} fill={color} fillOpacity="0.28" stroke="var(--bd-halo)" strokeWidth={4} />
          <circle cx={200} cy={270} r={6} fill={color} stroke="var(--bd-halo)" strokeWidth={2} />
          {/* Setas da pele para dentro */}
          <SvgArrow x1={134} y1={270} x2={186} y2={270} color={color} width={4.4} head={13} />
          <SvgArrow x1={266} y1={270} x2={214} y2={270} color={color} width={4.4} head={13} />
          <SvgArrow x1={124} y1={436} x2={164} y2={436} color={color} width={4.2} head={12} />
          <SvgArrow x1={276} y1={436} x2={236} y2={436} color={color} width={4.2} head={12} />
          <SvgPill x={200} y={220} text="Para dentro" accent={color} />
          <DepthSectionInset mode="profundo" color={color} />
        </g>
      );
    }
  }
}

function PlaneGraphic({ plane, view, uid }: { plane: PlaneId; view: AtlasView; uid: string }) {
  const leftSideLabel = view === "anterior" ? "Direita" : "Esquerda";
  const rightSideLabel = view === "anterior" ? "Esquerda" : "Direita";

  switch (plane) {
    case "sagital": {
      const color = AXIS_COLOR.midline;
      return (
        <g data-plane="sagital">
          {/* Plano sagital mediano meio transparente em perspectiva */}
          <polygon
            points="184,22 216,10 216,678 184,690"
            fill={`url(#${uid}-sagital)`}
            stroke={color}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <line x1={200} y1={16} x2={200} y2={684} stroke="var(--bd-halo)" strokeWidth={5.5} strokeLinecap="round" />
          <line x1={200} y1={16} x2={200} y2={684} stroke={color} strokeWidth={3} strokeLinecap="round" />
          <SvgPill x={78} y={468} text={leftSideLabel} accent={color} />
          <SvgPill x={322} y={468} text={rightSideLabel} accent={color} />
          <SvgPill x={200} y={634} text="Mediano" accent={color} />
        </g>
      );
    }

    case "coronal": {
      const color = AXIS_COLOR.depth;
      return (
        <g data-plane="coronal">
          <rect
            x={70}
            y={14}
            width={260}
            height={672}
            rx={18}
            fill={`url(#${uid}-coronal)`}
            stroke="var(--bd-halo)"
            strokeWidth={4.5}
          />
          <rect
            x={70}
            y={14}
            width={260}
            height={672}
            rx={18}
            fill="none"
            stroke={color}
            strokeWidth={2.4}
            strokeDasharray="10 6"
          />
          <SvgPill
            x={200}
            y={638}
            text={view === "anterior" ? "Frente · Anterior" : "Costas · Posterior"}
            accent={color}
          />
          <SideProfileInset mode="coronal" color={color} />
        </g>
      );
    }

    case "transversal": {
      const color = AXIS_COLOR.vertical;
      return (
        <g data-plane="transversal">
          {/* Plano horizontal meio transparente atravessando a cintura */}
          <polygon
            points="72,262 328,262 364,308 36,308"
            fill={`url(#${uid}-transversal)`}
            stroke="var(--bd-halo)"
            strokeWidth={4.5}
            strokeLinejoin="round"
          />
          <polygon
            points="72,262 328,262 364,308 36,308"
            fill="none"
            stroke={color}
            strokeWidth={2.4}
            strokeLinejoin="round"
          />
          {/* Linha de corte elíptica na cintura */}
          <path
            d="M 142 285 A 58 11 0 0 1 258 285"
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeDasharray="5 4"
          />
          <path
            d="M 142 285 A 58 11 0 0 0 258 285"
            fill="none"
            stroke="var(--bd-halo)"
            strokeWidth={5}
            strokeLinecap="round"
          />
          <path
            d="M 142 285 A 58 11 0 0 0 258 285"
            fill="none"
            stroke={color}
            strokeWidth={2.8}
            strokeLinecap="round"
          />
          <SvgArrow x1={200} y1={250} x2={200} y2={212} color={color} width={3.8} head={12} />
          <SvgArrow x1={200} y1={320} x2={200} y2={358} color={color} width={3.8} head={12} />
          <SvgPill x={200} y={190} text="Parte de cima" accent={color} />
          <SvgPill x={200} y={380} text="Parte de baixo" accent={color} />
        </g>
      );
    }
  }
}
