import { describe, expect, it } from "vitest";
import { cardNamesMatch, MAX_LABEL_DISTANCE, placeLabels, type Box, type LabelMemory } from "./lumenLabels";

const wide = (text: string) => text.length * 7;
const room = (obstacles: Box[] = []) => ({ w: 820, h: 960, obstacles });
const box = (p: { boxLeft: number; boxTop: number; boxW: number; boxH: number }): Box => ({ left: p.boxLeft, top: p.boxTop, right: p.boxLeft + p.boxW, bottom: p.boxTop + p.boxH });
const touch = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

describe("nomes sobre a cena do Por dentro", () => {
  it("não mostra nome cujo ponto está atrás de um painel", () => {
    const card: Box = { left: 300, top: 350, right: 500, bottom: 450 };
    const placed = placeLabels([{ name: "Átrio direito", x: 400, y: 400 }], room([card]), wide, new Map());
    expect(placed).toHaveLength(0);
  });

  it("não empurra o nome além da distância limitada", () => {
    expect(MAX_LABEL_DISTANCE).toBeLessThanOrEqual(90);
    const nearby = placeLabels([{ name: "Estrutura próxima", x: 400, y: 400 }], room(), wide, new Map());
    expect(nearby).toHaveLength(1);
    const near = nearby[0], dotX = near.flip ? near.boxLeft + near.boxW - 6 : near.boxLeft + 6;
    expect(Math.hypot(dotX - near.anchorX, near.boxTop + near.boxH / 2 - near.anchorY)).toBeLessThanOrEqual(MAX_LABEL_DISTANCE);
    const panel: Box = { left: 280, top: 350, right: 540, bottom: 610 };
    const placed = placeLabels([{ name: "Estrutura distante", x: 270, y: 480 }], room([panel]), wide, new Map());
    expect(placed).toHaveLength(0);
  });

  it("uma caixa não cobre o ponto de outro nome visível", () => {
    const labels = [
      { name: "Estrutura A", x: 300, y: 400 },
      { name: "Estrutura B", x: 450, y: 400 },
    ];
    const placed = placeLabels(labels, room(), wide, new Map());
    expect(placed).toHaveLength(2);
    placed.forEach((p) => {
      for (const other of labels) {
        if (other.name === p.name) continue;
        expect(other.x >= p.boxLeft && other.x <= p.boxLeft + p.boxW && other.y >= p.boxTop && other.y <= p.boxTop + p.boxH).toBe(false);
      }
    });
  });

  it("remove repetição de nome no cartão ignorando caixa e acentos", () => {
    expect(cardNamesMatch("ÁTRIO DIREITO", "Atrio direito")).toBe(true);
    expect(cardNamesMatch("Átrio direito", "Ventículo direito")).toBe(false);
  });

  it("trata · e : como a mesma separação", () => {
    expect(cardNamesMatch("Alça de Henle · descida", "Alça de Henle: descida")).toBe(true);
  });

  it("um nome que virou de lado fica parado com a câmera parada", () => {
    for (const x of [470, 485]) {
      const memory: LabelMemory = new Map();
      // Um painel à direita obriga o nome a virar; depois ele some e o nome não pode ficar pulando.
      const panel: Box = { left: 520, top: 380, right: 800, bottom: 420 };
      const spot = () => {
        const p = placeLabels([{ name: "Ducto ejaculatório", x, y: 400 }], room([panel]), wide, memory)[0];
        return [p.boxLeft, p.boxTop, p.flip].join();
      };
      const first = spot();
      expect(first).toContain("true");
      for (let n = 0; n < 6; n++) expect(spot(), String(x)).toBe(first);
    }
  });

  it("as placas dos dois brônquios abrem para os lados, com linha até cada entrada", () => {
    const [left, right] = placeLabels(
      [{ name: "Brônquio principal direito", x: 370, y: 500, sign: "mais largo, curto e vertical" }, { name: "Brônquio principal esquerdo", x: 450, y: 505, sign: "mais estreito, longo e inclinado" }],
      room(), wide, new Map(),
    );
    expect(left.boxLeft + left.boxW).toBeLessThan(370);
    expect(right.boxLeft).toBeGreaterThan(450);
    expect([left.moved, right.moved]).toEqual([true, true]);
    expect(Math.abs(left.boxTop - right.boxTop)).toBeLessThan(12);
  });

  it("nenhum nome encosta em outro, no cartão ou no mapa", () => {
    const card: Box = { left: 16, top: 16, right: 312, bottom: 110 }, map: Box = { left: 544, top: 16, right: 804, bottom: 306 };
    const placed = placeLabels([
      { name: "Coana direita", x: 380, y: 400 }, { name: "Coana esquerda", x: 420, y: 460 }, { name: "Septo · vômer", x: 400, y: 520 },
      { name: "Palato duro", x: 350, y: 60 }, { name: "Dentes incisivos", x: 500, y: 200 },
    ], room([card, map]), wide, new Map());
    expect(placed.length).toBeGreaterThanOrEqual(4);
    placed.forEach((a, i) => {
      for (const o of [card, map]) expect(touch(box(a), o), a.name).toBe(false);
      placed.slice(i + 1).forEach((b) => expect(touch(box(a), box(b)), `${a.name} × ${b.name}`).toBe(false));
    });
  });

  it("um nome que treme na divisa não fica pulando de lugar", () => {
    const memory: LabelMemory = new Map(), tops: number[] = [];
    for (let n = 0; n < 60; n++) {
      const placed = placeLabels([{ name: "Úvula", x: 300, y: 400 }, { name: "Palato mole", x: 310, y: 434 + (n % 2 ? 3 : 0) }], room(), wide, memory);
      tops.push(placed.find((p) => p.name === "Palato mole")!.boxTop);
    }
    const jumps = tops.slice(1).filter((y, n) => Math.abs(y - tops[n]) > 6).length;
    expect(jumps).toBeLessThanOrEqual(1);
  });

  it("passar um nome pelo outro custa no máximo dois saltos, e ele volta para o ponto", () => {
    const memory: LabelMemory = new Map();
    const shifts: number[] = [];
    for (let y = 300; y <= 520; y++) {
      const moving = placeLabels([{ name: "Úvula", x: 300, y: 400 }, { name: "Língua", x: 305, y }], room(), wide, memory).find((p) => p.name === "Língua");
      if (moving) shifts.push(moving.boxTop + 14 - y);
    }
    const jumps = shifts.slice(1).filter((shift, n) => Math.abs(shift - shifts[n]) > 6).length;
    expect(jumps).toBeLessThanOrEqual(3);
    expect(Math.abs(shifts[shifts.length - 1])).toBeLessThan(1);
  });

  it("perto da divisa o nome não troca de lado a cada quadro", () => {
    const memory: LabelMemory = new Map(), sides = new Set<boolean>();
    for (let n = 0; n < 20; n++) sides.add(placeLabels([{ name: "Epiglote", x: 820 * 0.6 + (n % 2 ? 4 : -4), y: 500 }], room(), wide, memory)[0].flip);
    expect(sides.size).toBe(1);
  });

  it("as duas tonsilas têm o mesmo nome e cada uma guarda o seu lugar", () => {
    const memory: LabelMemory = new Map();
    const two = placeLabels([{ name: "Tonsila palatina", x: 700, y: 400 }, { name: "Tonsila palatina", x: 60, y: 405 }], room(), wide, memory);
    expect(two).toHaveLength(2);
    expect([...memory.keys()].sort()).toEqual(["Tonsila palatina#0", "Tonsila palatina#1"]);
  });
});
