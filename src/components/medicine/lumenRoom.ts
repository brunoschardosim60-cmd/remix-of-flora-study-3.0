import * as T from "three";
import { vectorOf, type Room } from "./lumenRoutes";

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
