// Regras da caneta e do dedo no caderno, sem tela: dá para testar sozinhas.

export interface InkPointer {
  pointerId: number;
  pointerType: string;
  clientX: number;
  clientY: number;
  timeStamp: number;
  pressure: number;
  button?: number;
  buttons?: number;
  width?: number;
  isPrimary?: boolean;
}

/** O que fazer quando algo encosta na folha. */
export type DownAction = "draw" | "pan" | "gesture" | "ignore";

interface Finger {
  x: number;
  y: number;
  startX: number;
  startY: number;
  /** Mão apoiada junto com a caneta: nunca faz nada. */
  palm: boolean;
}

const PALM_SIZE = 40;
const AFTER_PEN_MS = 250;
const TAP_MS = 300;
const TAP_MOVE = 12;

export class InkGestures {
  private fingers = new Map<number, Finger>();
  private penId: number | null = null;
  private penUpAt = -Infinity;
  private startedAt = 0;
  private most = 0;
  private moved = false;

  get penIsDown() {
    return this.penId !== null;
  }

  /** Dedos valendo (sem contar a palma). */
  activeFingers() {
    return [...this.fingers.values()].filter((f) => !f.palm);
  }

  down(e: InkPointer, penOnly: boolean): DownAction {
    if (e.pointerType === "pen") {
      this.penId = e.pointerId;
      for (const finger of this.fingers.values()) finger.palm = true;
      this.most = 0;
      return "draw";
    }
    if (e.pointerType !== "touch") return (e.button ?? 0) === 0 ? "draw" : "ignore";

    // O primeiro dedo de um toque novo apaga restos de toques que o navegador não encerrou.
    if (e.isPrimary) this.fingers.clear();
    const palm = this.penIsDown || e.timeStamp - this.penUpAt < AFTER_PEN_MS || (e.width ?? 0) > PALM_SIZE;
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, palm });
    if (palm) return "ignore";
    const count = this.activeFingers().length;
    if (count === 1) {
      this.startedAt = e.timeStamp;
      this.most = 1;
      this.moved = false;
      return penOnly ? "pan" : "draw";
    }
    this.most = Math.max(this.most, count);
    return "gesture";
  }

  move(e: InkPointer) {
    const finger = this.fingers.get(e.pointerId);
    if (!finger) return;
    finger.x = e.clientX;
    finger.y = e.clientY;
    if (!finger.palm && Math.hypot(finger.x - finger.startX, finger.y - finger.startY) > TAP_MOVE) this.moved = true;
  }

  /** Devolve 2 ou 3 quando foi um toque curto e parado com esse número de dedos. */
  up(e: InkPointer, cancelled = false): 2 | 3 | null {
    if (e.pointerType === "pen") {
      if (this.penId === e.pointerId) {
        this.penId = null;
        this.penUpAt = e.timeStamp;
      }
      return null;
    }
    if (!this.fingers.delete(e.pointerId)) return null;
    if (cancelled) this.most = 0;
    if (this.activeFingers().length) return null;
    const most = this.most;
    this.most = 0;
    if (this.moved || e.timeStamp - this.startedAt > TAP_MS) return null;
    return most === 2 || most === 3 ? most : null;
  }

  /** Meio e abertura dos dois primeiros dedos. */
  pinch() {
    const [a, b] = this.activeFingers();
    if (!a || !b) return null;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
  }
}

/** Ponta de borracha ou botão lateral da caneta. */
export function wantsEraser(e: InkPointer) {
  return e.pointerType === "pen" && (e.button === 5 || ((e.buttons ?? 0) & (32 | 2)) !== 0);
}

/** Todos os pontos que a caneta mandou desde o último quadro. */
export function samplesOf<T extends InkPointer>(e: T): T[] {
  const list = (e as T & { getCoalescedEvents?: () => T[] }).getCoalescedEvents?.() ?? [];
  return list.length ? list : [e];
}

/** Pressão que nunca deixa o traço invisível. Só a caneta manda pressão de verdade. */
export function pressureOf(e: InkPointer, previous = 0.5) {
  if (e.pointerType !== "pen") return 0.5;
  return e.pressure > 0 ? Math.min(1, Math.max(0.08, e.pressure)) : previous;
}

/** Ponta prevista: no máximo 2 pontos e 16 px além do último. Nunca é salva. */
export function predictedTip(e: InkPointer, limit = 16) {
  const list = (e as InkPointer & { getPredictedEvents?: () => InkPointer[] }).getPredictedEvents?.() ?? [];
  return list.slice(0, 2).filter((p) => Math.hypot(p.clientX - e.clientX, p.clientY - e.clientY) <= limit);
}

/** A lista nova é a antiga com traços a mais no fim? Então basta pintar os novos. */
export function onlyAppended<T>(before: readonly T[], after: readonly T[]) {
  return after.length >= before.length && before.every((item, i) => after[i] === item);
}
