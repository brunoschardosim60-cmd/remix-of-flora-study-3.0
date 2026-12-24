import type { Mesh } from "three";
import { heartFacts, type HeartFacts, type Shape } from "./outerHeart";
import { lungFacts, type LungFacts } from "./outerLungs";

export type Piece = { id: string; raw: string; mesh: Mesh };

/** Copia a malha só em números (posição, faces e lugar no corpo). */
function shapeOf({ raw, mesh }: Piece): Shape {
  const { position } = mesh.geometry.attributes, { index } = mesh.geometry, out = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) { out[i * 3] = position.getX(i); out[i * 3 + 1] = position.getY(i); out[i * 3 + 2] = position.getZ(i); }
  mesh.updateWorldMatrix(true, false);
  return { raw, position: out, index: index ? Uint32Array.from(index.array) : null, matrix: mesh.matrixWorld.toArray() };
}
const solve = { heart: heartFacts, lungs: lungFacts };
type Answer = { heart: HeartFacts; lungs: LungFacts };

function ask<K extends keyof Answer>(kind: K, pieces: Piece[]): Promise<Answer[K]> {
  const here = () => solve[kind](pieces.map(shapeOf)) as Promise<Answer[K]>;
  if (typeof Worker === "undefined") return here();
  return new Promise((done, fail) => {
    let worker: Worker;
    try { worker = new Worker(new URL("./outerWorker.ts", import.meta.url), { type: "module" }); } catch { here().then(done, fail); return; }
    // Navegador que não abre o trabalhador: a conta é feita na própria página, só um pouco mais devagar.
    worker.onerror = () => { worker.terminate(); here().then(done, fail); };
    worker.onmessage = ({ data }) => { worker.terminate(); done(data as Answer[K]); };
    const shapes = pieces.map(shapeOf);
    worker.postMessage({ kind, shapes }, shapes.flatMap((s) => [s.position.buffer, ...(s.index ? [s.index.buffer] : [])]) as ArrayBuffer[]);
  });
}

const kept = new WeakMap<Mesh, { size: number; answer: Promise<HeartFacts | LungFacts> }>();
/** As contas do órgão, feitas uma vez só enquanto o modelo estiver aberto. */
export function factsOf<K extends keyof Answer>(kind: K, pieces: Piece[]): Promise<Answer[K]> {
  const key = pieces[0].mesh, old = kept.get(key);
  if (old?.size === pieces.length) return old.answer as Promise<Answer[K]>;
  const answer = ask(kind, pieces);
  kept.set(key, { size: pieces.length, answer });
  answer.catch(() => kept.delete(key));
  return answer;
}
