/** Monta as pranchas pedidas, camada por camada. */
import { asGlass, borders, closeStomach, develop, dress, expose, female, give, H, hand, load, look, paintTendon, pieces, W, type Piece } from "./desenhar";
import { bones, meat, muscles, nerves, organs, sheathMask, sinew, surface, vessels, type Side, type Stratum } from "./receitas";
import { Box3, Vector3 } from "three";
import { targets } from "./alvos";
import { tendonMasks } from "./tendoes";

type Recipe = { files: string[]; strata: (side: Side, main: (p: Piece) => boolean) => Stratum[]; woman?: boolean };
export const recipes: Record<string, Recipe> = {
  surface: { files: ["surface", "nervous"], strata: surface },
  muscular: { files: ["musculoskeletal", "nervous"], strata: (side) => muscles(side, tendons) },
  skeletal: { files: ["musculoskeletal"], strata: bones },
  vascular: { files: ["surface", "musculoskeletal", "cardiovascular", "organs-extra"], strata: vessels },
  nervous: { files: ["surface", "musculoskeletal", "nervous"], strata: nerves },
  organs: { files: ["surface", "musculoskeletal", "cardiovascular", "nervous", "organs", "organs-extra", "lymph"], strata: (side) => organs(side, false) },
  "organs-female": { files: ["musculoskeletal", "cardiovascular", "nervous", "organs", "organs-extra", "lymph", "hra-female", "hra-pelvic"], strata: (side) => organs(side, true), woman: true },
};
let tendons = new Map<Piece, Float32Array>();

export default async function run({ plates, n = 24, quality = 0.9, sides = [1, -1] }: { plates: string[]; n?: number; quality?: number; sides?: Side[] }) {
  const log: string[] = [];
  for (const name of plates) for (const f of recipes[name].files) await load(f);
  closeStomach();
  if (plates.includes("muscular")) {
    tendons = (await tendonMasks(pieces)).masks;
    for (const s of ["r", "l"]) {
      const own = (raw: string) => pieces.find((p) => p.raw === raw + "." + s)!, v = new Vector3();
      // Na frente do reto do abdome só passa aponeurose, a dos três músculos do lado.
      for (const raw of ["External abdominal oblique muscle", "Internal abdominal oblique muscle", "Transversus abdominis muscle"]) {
        const mask = sheathMask(own(raw), own("Rectus abdominis muscle")), known = tendons.get(own(raw));
        tendons.set(own(raw), known ? mask.map((m, i) => Math.max(m, known[i])) : mask);
      }
      // Da patela para baixo, o quadríceps é todo tendão.
      const knee = new Box3().setFromObject(own("Patella").mesh).getCenter(new Vector3()).y;
      for (const [p, mask] of tendons) if (p.raw.endsWith("." + s) && /^(rectus femoris|vastus)/i.test(p.raw)) { const pos = p.mesh.geometry.attributes.position; for (let i = 0; i < pos.count; i++) if (v.fromBufferAttribute(pos, i).applyMatrix4(p.mesh.matrixWorld).y < knee) mask[i] = 1; }
    }
    for (const [p, m] of tendons) paintTendon(p.mesh, m, meat, sinew);
  }
  for (const name of plates) {
    const { strata, woman } = recipes[name];
    female(!!woman);
    const named = (await targets(woman)).filter((t) => t.layer === name), main = new Set(pieces.filter((p) => named.some((t) => t.is(p))));
    for (const side of sides) {
      const t0 = performance.now(), sheet = Object.assign(document.createElement("canvas"), { width: W, height: H }), g = sheet.getContext("2d")!;
      look(side);
      for (const s of strata(side, (p) => main.has(p))) {
        if (s.glass) asGlass((p) => !!s.pick(p)); else dress(s.pick);
        const shot = develop(expose(s.glass ? 10 : n, side), s.gain);
        if (s.fade) {
          const c = shot.getContext("2d")!, mask = c.createLinearGradient(0, (s.fade.from / 100) * H, 0, (s.fade.to / 100) * H);
          mask.addColorStop(0, "#000"); mask.addColorStop(1, `rgba(0,0,0,${s.fade.left})`);
          c.globalCompositeOperation = "destination-in"; c.fillStyle = mask; c.fillRect(0, 0, W, H);
        }
        g.globalAlpha = s.see ?? 1;
        g.drawImage(shot, 0, 0);
        if (s.lines) g.drawImage(borders(), 0, 0);
      }
      const file = `${name}-${side > 0 ? "frente" : "costas"}.webp`;
      await hand(file, sheet, "image/webp", quality);
      log.push(`${file} ${Math.round(performance.now() - t0)} ms`);
    }
  }
  give("feito.txt", log.join("\n"));
}
