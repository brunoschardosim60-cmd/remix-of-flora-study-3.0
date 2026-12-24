/** Mede a linha do meio das alças do intestino delgado, para `gutPath.ts`: anéis à mesma distância do começo do tubo. */
import { Vector3 } from "three";
import { give, load, pieces } from "./desenhar";
export default async function run() {
  await load("organs", true);
  const raw = "Jejunum", from = new Vector3(0.021, 1.083, 0.033), p0 = pieces.find((q) => q.raw === raw)!, pos = p0.mesh.geometry.attributes.position;
  const P: Vector3[] = []; for (let i = 0; i < pos.count; i++) P.push(new Vector3().fromBufferAttribute(pos, i).applyMatrix4(p0.mesh.matrixWorld));
  const ix = p0.mesh.geometry.index!, near: Map<number, number>[] = P.map(() => new Map());
  const link = (a: number, b: number) => { const d = P[a].distanceTo(P[b]); near[a].set(b, d); near[b].set(a, d); };
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); link(a, b); link(b, c); link(c, a); }
  const walk = (starts: number[]) => { const d = new Float32Array(P.length).fill(Infinity), done = new Uint8Array(P.length); const front = starts; starts.forEach((s) => (d[s] = 0)); const buckets: number[][] = []; const w = 0.002; const put = (i: number) => { const b = Math.floor(d[i] / w); (buckets[b] ??= []).push(i); }; front.forEach(put); for (let b = 0; b < buckets.length; b++) { const list = buckets[b]; if (!list) continue; for (let k = 0; k < list.length; k++) { const i = list[k]; if (done[i]) continue; done[i] = 1; for (const [j, e] of near[i]) if (d[i] + e < d[j]) { d[j] = d[i] + e; put(j); } } } return d; };
  // bordas abertas do tubo
  const count = new Map<string, number>(); const k2 = (a: number, b: number) => (a < b ? a + "," + b : b + "," + a);
  for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; for (let j = 0; j < 3; j++) { const k = k2(t[j], t[(j + 1) % 3]); count.set(k, (count.get(k) ?? 0) + 1); } }
  const rim = new Set<number>(); count.forEach((n, k) => { if (n === 1) k.split(",").forEach((v) => rim.add(+v)); });
  const f = (v: Vector3) => v.toArray().map((n) => Math.round(n * 1000)).join(",");
  const out: string[] = [`borda aberta: ${rim.size} vértices`];
  const start = [...rim].filter((i) => P[i].distanceTo(from) < 0.02), end = [...rim].filter((i) => P[i].distanceTo(from) >= 0.02);
  const mean = (l: number[]) => l.reduce((a, i) => a.add(P[i]), new Vector3()).divideScalar(l.length || 1);
  out.push(`começo ${start.length} ${f(mean(start))}  fim ${end.length} ${f(mean(end))}`);
  const d = walk(start.length ? start : [0]); let far = 0; d.forEach((x, i) => { if (Number.isFinite(x) && x > d[far]) far = i; }); out.push(`mais longe ${(d[far] * 100).toFixed(1)} cm em ${f(P[far])}`);
  // centro por anéis: nível de distância, só o anel ligado ao anterior
  const line: Vector3[] = [], total = d[far], step = 0.012; let last = mean(start);
  for (let s = 0; s <= total; s += step) { const ring: number[] = []; d.forEach((x, i) => { if (Math.abs(x - s) < 0.005) ring.push(i); }); if (ring.length < 6) continue; const c = mean(ring); line.push(c); last = c; }
  let len = 0; line.forEach((p, i) => { if (i) len += p.distanceTo(line[i - 1]); });
  out.push(`linha do meio ${line.length} pontos, ${(len * 100).toFixed(0)} cm, maior passo ${(Math.max(...line.map((p, i) => (i ? p.distanceTo(line[i - 1]) : 0))) * 1000).toFixed(0)} mm`);
  out.push(line.map((p, i) => `${(i * step * 100).toFixed(0)}:${f(p)}`).join("  "));
  give("meio.txt", out.join("\n"));
}
