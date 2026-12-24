/** Um nome na cena: onde está na tela (em pixels), quanto dele está à vista (0 a 1) e, se importa, de que lado do ponto ele fica melhor. */
export type Spot = { name: string; x: number; y: number; open: number; side?: 1 | -1 };
export type Area = { left: number; top: number; right: number; bottom: number };
type Box = { x: number; y: number; w: number; h: number };
type Tag = { button: HTMLButtonElement; line: SVGLineElement; dot: SVGCircleElement; w: number; h: number; seat: number; dx: number; dy: number; x: number; y: number; show: number; on: boolean };

const svgNs = "http://www.w3.org/2000/svg";
/** Lugares possíveis da etiqueta em volta do ponto: lado (0 = em cima ou embaixo dele) e altura. A ordem é a preferência. */
const seats: [side: number, dy: number][] = [[1, -24], [-1, -24], [1, 20], [-1, 20], [1, -58], [-1, -58], [1, 54], [-1, 54], [1, -92], [-1, -92], [0, 42], [0, -42], [0, 74], [0, -74]];
const gap = 26;
const clash = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** `nick`: apelido curto de um nome difícil, mostrado menor ao lado dele. */
export function deepLabels(host: HTMLElement, pick: (name: string) => void, nick: (name: string) => string | undefined = () => undefined) {
  const lines = document.createElementNS(svgNs, "svg");
  lines.setAttribute("class", "dz-lines");
  lines.setAttribute("aria-hidden", "true");
  host.append(lines);
  const tags = new Map<string, Tag>();
  let chosen: string | undefined, target: string | undefined;
  function make(name: string): Tag {
    const button = document.createElement("button"), line = document.createElementNS(svgNs, "line"), dot = document.createElementNS(svgNs, "circle");
    button.type = "button";
    button.className = "dz-name";
    button.textContent = button.dataset.name = name;
    const short = nick(name);
    if (short) { const small = document.createElement("small"); small.textContent = short; button.append(" ", small); }
    button.setAttribute("aria-pressed", String(name === chosen));
    button.toggleAttribute("data-aim", name === target);
    // Com mouse ou dedo quem decide é o gesto (deepFlight); aqui fica só o teclado.
    button.addEventListener("click", (e) => { if (e.detail === 0) pick(name); });
    dot.setAttribute("r", "3.2");
    host.append(button);
    lines.append(line, dot);
    return { button, line, dot, w: button.offsetWidth, h: button.offsetHeight, seat: -1, dx: 0, dy: 0, x: 0, y: 0, show: 0, on: false };
  }
  function drop(name: string, tag: Tag) {
    tag.button.remove(); tag.line.remove(); tag.dot.remove();
    tags.delete(name);
  }
  return {
    /** `spots` em ordem de importância: quando não cabe tudo, os últimos ficam de fora. */
    update(spots: Spot[], area: Area, limit: number, alpha: number, dt: number, avoid: Box[] = []) {
      const taken: Box[] = [...avoid], live = new Set<string>();
      let count = 0;
      for (const s of spots) {
        if (live.has(s.name)) continue;
        live.add(s.name);
        let tag = tags.get(s.name);
        // Ponto fora da área ou embaixo de um cartão: o nome não teria o que mostrar.
        const inside = s.x > area.left && s.x < area.right && s.y > area.top && s.y < area.bottom && !avoid.some((b) => s.x > b.x && s.x < b.x + b.w && s.y > b.y && s.y < b.y + b.h);
        const fits = inside && alpha > 0.02 && count < limit && s.open > (tag?.on ? 0.12 : 0.4);
        if (!tag) {
          if (!fits) continue;
          tags.set(s.name, tag = make(s.name));
        }
        tag.on = false;
        // O nome passou para outra peça: some e reaparece lá, em vez de atravessar a tela.
        if (Math.hypot(s.x - tag.x, s.y - tag.y) > 70) { tag.show = 0; tag.seat = -1; }
        tag.x = s.x; tag.y = s.y;
        const { w, h } = tag;
        /** Onde a etiqueta começa, contando do ponto. As de cima e de baixo escorregam para caber na tela: servem ao nome comprido na tela estreita. */
        const start = (side: number) => side > 0 ? gap : side < 0 ? -gap - w : Math.max(area.left + 5, Math.min(area.right - w - 5, s.x - w / 2)) - s.x;
        if (fits) {
          const all = seats.map((_, i) => i), liked = s.side ? [s.side, 0, -s.side].flatMap((side) => all.filter((i) => seats[i][0] === side)) : all;
          const order = tag.seat < 0 ? liked : [tag.seat, ...liked.filter((i) => i !== tag!.seat)];
          for (const i of order) {
            const [side, dy] = seats[i], box = { x: s.x + start(side) - 4, y: s.y + dy - h / 2 - 3, w: w + 8, h: h + 6 };
            if (box.x < area.left || box.x + box.w > area.right || box.y < area.top || box.y + box.h > area.bottom) continue;
            if (taken.some((t) => clash(t, box))) continue;
            taken.push(box, { x: s.x - 6, y: s.y - 6, w: 12, h: 12 });
            if (tag.seat < 0) { tag.dx = start(side); tag.dy = dy; }
            tag.seat = i;
            tag.on = true;
            count++;
            break;
          }
        }
        const ease = Math.min(1, dt * 9), [side, dy] = seats[Math.max(0, tag.seat)];
        tag.dx += (start(side) - tag.dx) * ease;
        tag.dy += (dy - tag.dy) * ease;
        tag.show += ((tag.on ? alpha : 0) - tag.show) * Math.min(1, dt * 8);
        const x = s.x + tag.dx, y = s.y + tag.dy, near = Math.max(x, Math.min(x + w, s.x));
        tag.button.style.transform = `translate(${x.toFixed(1)}px,${(y - h / 2).toFixed(1)}px)`;
        tag.line.setAttribute("x1", s.x.toFixed(1)); tag.line.setAttribute("y1", s.y.toFixed(1));
        tag.line.setAttribute("x2", near.toFixed(1)); tag.line.setAttribute("y2", y.toFixed(1));
        tag.dot.setAttribute("cx", s.x.toFixed(1)); tag.dot.setAttribute("cy", s.y.toFixed(1));
        const o = tag.show.toFixed(2);
        tag.button.style.opacity = tag.line.style.opacity = tag.dot.style.opacity = o;
        // Etiqueta apagada não recebe toque nem foco.
        const off = tag.show < 0.3;
        if (tag.button.disabled !== off) { tag.button.disabled = off; tag.button.style.pointerEvents = off ? "none" : ""; }
      }
      for (const [name, tag] of [...tags]) if (!live.has(name)) drop(name, tag);
    },
    choose(name?: string) {
      chosen = name;
      for (const [n, tag] of tags) tag.button.setAttribute("aria-pressed", String(n === name));
    },
    /** O nome para onde o zoom vai fica em destaque. */
    aim(name?: string) {
      if (name === target) return;
      target = name;
      for (const [n, tag] of tags) tag.button.toggleAttribute("data-aim", n === name);
    },
    shows: (name: string) => (tags.get(name)?.show ?? 0) > 0.3,
    clear() { for (const [name, tag] of [...tags]) drop(name, tag); },
    dispose() { this.clear(); lines.remove(); },
  };
}
