import * as T from "three";
import { vectorOf, type Room } from "./lumenRoutes";
import { smooth } from "./lumenShapes";

/** Salas do "Por dentro" (bexiga, ceco, cápsula): elipsoides com pregas, relevos e portas. */
const probe = new T.Vector3(),
  tone = new T.Color(),
  hollow = new T.Color("#4a151b");

/** Módulo com a ponta arredondada: a crista da prega fica lisa. */
const soft = (x: number) => Math.sqrt(x * x + 0.02) - 0.01;

/** Contorno de uma sala na direção `q` (no espaço em que ela é uma esfera de raio 1). */
export function roomSwell(room: Room, q: T.Vector3, tint?: T.Color) {
  let calm = 1,
    dig = 0;
  const mean = (room.radii[0] + room.radii[1] + room.radii[2]) / 3;
  for (const mark of room.marks ?? []) {
    const v = vectorOf(mark.toward);
    const near = q.distanceTo(probe.set(v.x / room.radii[0], v.y / room.radii[1], v.z / room.radii[2]).normalize()) * mean;
    const w = Math.exp(-((near / mark.size) ** 4));
    if (mark.depth) {
      dig += (mark.depth / mean) * w;
      // Borda saliente em volta do orifício.
      dig -= 0.025 * Math.exp(-(((near - mark.size * 1.35) / (mark.size * 0.4)) ** 2));
      tint?.lerp(hollow, 0.85 * Math.exp(-((near / (mark.size * 0.8)) ** 2)));
    } else {
      calm = Math.min(calm, 1 - 0.85 * w);
      if (mark.color) tint?.lerp(tone.set(mark.color), 0.75 * w);
    }
  }
  const weave = soft(Math.sin(4.3 * q.x + 2.1 * Math.sin(3.1 * q.y + 1.2) + 1.4 * q.z)) * soft(Math.sin(4.9 * q.z + 1.8 * Math.sin(2.7 * q.x) - 2.2 * q.y));
  const fold = (1 - weave) ** 5;
  tint?.lerp(tone.set("#f0cdbf"), 0.35 * fold * calm);
  return 1 - room.folds * fold * calm + dig;
}
/** Distância até a parede da sala, em cm: positiva do lado de dentro. */
export function insideRoom(room: Room, p: T.Vector3) {
  const q = new T.Vector3((p.x - room.center[0]) / room.radii[0], (p.y - room.center[1]) / room.radii[1], (p.z - room.center[2]) / room.radii[2]);
  const l = q.length();
  if (l < 1e-6) return 1;
  return (roomSwell(room, q.divideScalar(l)) - l) * Math.min(...room.radii);
}

/**
 * Bexiga enchendo: a base, com o trígono e as portas, fica no lugar; o resto alarga e cresce para cima.
 * `fill` vai de 0 (pouca urina) a 1 (cheia).
 */
const GROW = 0.5;
export function stretched(room: Room, p: T.Vector3, fill: number) {
  const tall = room.radii[1] * 2,
    h = (p.y - (room.center[1] - room.radii[1])) / tall;
  const rise = smooth((h - 0.25) / 0.75),
    wide = 1 + 0.3 * fill * Math.sin(Math.PI * Math.min(1, Math.max(0, (h - 0.25) / 0.9)));
  return p.set(room.center[0] + (p.x - room.center[0]) * wide, p.y + tall * GROW * rise * fill, room.center[2] + (p.z - room.center[2]) * wide);
}
/** Altura da urina e o tamanho da superfície dela nessa altura. */
export function urineLevel(room: Room, fill: number) {
  const floor = room.center[1] - room.radii[1],
    y = floor + 0.55 + (room.radii[1] * 2 * (1 + GROW) * 0.93 - 0.55) * fill;
  let lo = 0,
    hi = room.radii[1] * 2;
  const p = new T.Vector3();
  for (let k = 0; k < 18; k++) {
    const mid = (lo + hi) / 2;
    if (stretched(room, p.set(...room.center).setY(floor + mid), fill).y < y) lo = mid;
    else hi = mid;
  }
  const cut = Math.sqrt(Math.max(0, 1 - ((lo - room.radii[1]) / room.radii[1]) ** 2));
  stretched(room, p.set(room.center[0] + 1, floor + lo, room.center[2]), fill);
  const wide = (p.x - room.center[0]) * cut;
  return { y, x: room.radii[0] * wide, z: room.radii[2] * wide };
}
