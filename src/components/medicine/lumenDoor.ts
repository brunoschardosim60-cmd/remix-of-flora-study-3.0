import * as T from "three";
import { pointOn, ringWall, type FlowState, type PreparedRoute, type Region, type Room } from "./lumenRoutes";
import { insideRoom, roomSwell } from "./lumenRoom";
import { closeSeam, sheet, smooth } from "./lumenShapes";

/**
 * Porta de uma sala: onde um tubo entra na bexiga, no ceco ou na cápsula. A malha da sala é larga demais para
 * desenhar um furo pequeno; aqui a borda ganha um remendo fino, que segue a linha exata do encontro, e um lábio redondo.
 */
export type Door = { ring: number; r: number; center: T.Vector3; rim: T.Vector3[]; /** O começo do tubo depois da borda, fileira por fileira, por fora da parede dele. */ throat: T.Vector3[][]; color: string };
const TURN = 96,
  probe = new T.Vector3();

/** Quanto o furo da malha larga passa da borda: o remendo cobre essa faixa. */
export const doorMargin = (r: number) => Math.min(0.3, 0.4 * r + 0.02);

export function doorsOf(P: PreparedRoute, room: Room, belongs: (region: number) => boolean, state: FlowState): Door[] {
  const doors: Door[] = [],
    p = new T.Vector3();
  const usable = (k: number) => k >= 0 && k < P.rings.length && belongs(P.rings[k].region);
  for (let i = 0; i + 1 < P.rings.length; i++) {
    if (!usable(i) || !usable(i + 1)) continue;
    const here = insideRoom(room, P.rings[i].c) > 0;
    if (here === insideRoom(room, P.rings[i + 1].c) > 0) continue;
    const { r } = P.rings[i],
      reach = Math.ceil((r * 2.4 + 0.3) / P.step),
      walls = new Map<number, (theta: number) => number>();
    const at = (k: number, theta: number) => {
      // Dentro da sala o tubo não tem parede própria: vale a do último anel de fora.
      const outer = P.route.regions[P.rings[k].region].room ? (here ? i + 1 : i) : k;
      let wall = walls.get(outer);
      if (!wall) walls.set(outer, (wall = ringWall(P, outer, state, true)));
      return pointOn(P.rings[k], theta, wall(theta), p);
    };
    const rim: T.Vector3[] = [],
      cross: number[] = [];
    for (let j = 0; j < TURN; j++) {
      const theta = (j / TURN) * Math.PI * 2;
      let best: T.Vector3 | undefined,
        near = Infinity,
        from = i;
      for (let k = i - reach; k <= i + reach; k++) {
        if (!usable(k) || !usable(k + 1) || Math.abs(k - i) >= near) continue;
        const a = insideRoom(room, at(k, theta)),
          start = p.clone(),
          b = insideRoom(room, at(k + 1, theta));
        if (a > 0 === b > 0) continue;
        near = Math.abs(k - i);
        best = start.lerp(p, a / (a - b));
        from = k + a / (a - b);
      }
      if (best) {
        rim.push(best);
        cross.push(from);
      }
    }
    if (rim.length < TURN * 0.9) continue;
    // A linha é alisada: de anel em anel ela sairia em pequenos dentes.
    for (let pass = 0; pass < 3; pass++) {
      const old = rim.map((q) => q.clone());
      rim.forEach((q, j) => q.multiplyScalar(2).add(old[(j + rim.length - 1) % rim.length]).add(old[(j + 1) % rim.length]).multiplyScalar(0.25));
    }
    const center = rim.reduce((sum, q) => sum.add(q), new T.Vector3()).divideScalar(rim.length);
    const r0 = rim.reduce((sum, q) => sum + q.distanceTo(center), 0) / rim.length;
    // Só uma porta pequena e regular ganha remendo. No ceco o cólon é quase tão largo quanto a sala e a linha do encontro é toda ondulada.
    if (r0 > 0.45 * Math.min(...room.radii) || rim.some((q) => Math.abs(q.distanceTo(center) - r0) > 0.35 * r0)) continue;
    // Onde o tubo sai rente à parede, a borda e o começo dele não se encontram: esta manga fecha o vão por trás.
    const out = here ? 1 : -1,
      last = P.rings.length - 1;
    const throat =
      rim.length === TURN
        ? Array.from({ length: 9 }, (_, row) =>
            rim.map((edge, j) => {
              if (!row) return edge.clone();
              const x = Math.min(last - 0.01, Math.max(0, cross[j] + out * (row / 8) * 12)),
                k = Math.floor(x),
                theta = (j / TURN) * Math.PI * 2;
              const a = at(k, theta).clone().lerp(at(Math.min(last, k + 1), theta), x - k);
              return a.addScaledVector(probe.copy(a).sub(P.rings[k].c).normalize(), 0.012);
            }),
          )
        : [];
    doors.push({ ring: i, r: r0, center, rim, throat, color: P.route.regions[P.rings[Math.max(0, Math.min(last, i + out * 14))].region].color });
  }
  return doors;
}

/** Um anel mais vermelho em volta de cada porta. */
const flush = new T.Color("#c9706a"),
  probeTint = new T.Color();
export const blushAt = (away: number) => 0.5 * (1 - smooth(away / 0.45));

/** Faixa fina da parede da sala em volta da porta, com o lábio redondo na borda. */
export function doorPatch(room: Room, region: Region, door: Door) {
  const { rim, center, r } = door,
    n = rim.length,
    wide = doorMargin(r) + 0.2,
    lip = 0.02 + 0.05 * r;
  const local = (p: T.Vector3, out: T.Vector3) => out.set((p.x - room.center[0]) / room.radii[0], (p.y - room.center[1]) / room.radii[1], (p.z - room.center[2]) / room.radii[2]);
  const q = new T.Vector3(),
    away = new T.Vector3();
  const flat = sheet(
    14,
    n,
    (v, w, out) => {
      const edge = rim[Math.round(w * n) % n];
      away.copy(edge).sub(center).normalize();
      local(q.copy(edge).addScaledVector(away, wide * v), out).normalize();
      // Um fio à frente da parede da sala, para as duas não disputarem o mesmo ponto da tela.
      const swell = roomSwell(room, out) * 0.997;
      out.set(room.center[0] + out.x * room.radii[0] * swell, room.center[1] + out.y * room.radii[1] * swell, room.center[2] + out.z * room.radii[2] * swell);
    },
    (v, _w, tint, p) => {
      tint.set(region.color);
      roomSwell(room, local(p, q).normalize(), tint);
      tint.lerp(flush, blushAt(wide * v));
    },
  );
  closeSeam(flat, 14, n);
  const along = new T.Vector3(),
    side = new T.Vector3(),
    up = new T.Vector3();
  const ring = sheet(
    12,
    n,
    (v, w, out) => {
      const j = Math.round(w * n) % n,
        edge = rim[j],
        a = v * Math.PI * 2;
      along.copy(rim[(j + 1) % n]).sub(rim[(j + n - 1) % n]).normalize();
      side.copy(edge).sub(center).addScaledVector(along, -along.dot(away.copy(edge).sub(center))).normalize();
      up.crossVectors(along, side);
      out.copy(edge).addScaledVector(side, lip * (0.35 + Math.cos(a))).addScaledVector(up, lip * Math.sin(a));
    },
    (_v, _w, tint) => tint.set(region.color).lerp(flush, 0.5),
  );
  closeSeam(ring, 12, n);
  if (!door.throat.length) return [flat, ring];
  const sleeve = sheet(
    8,
    n,
    (v, w, out) => out.copy(door.throat[Math.round(v * 8)][Math.round(w * n) % n]),
    (v, _w, tint) => tint.set(region.color).lerp(flush, 0.4 * (1 - v)).lerp(probeTint.set(door.color), smooth(v * 2)).multiplyScalar(1 - 0.35 * smooth(v * 1.5)),
  );
  closeSeam(sleeve, 8, n);
  return [flat, ring, sleeve];
}
