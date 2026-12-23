import { cardiac, type Mode } from "./lumenRoutes";

/**
 * Som da viagem, feito na hora pelo navegador (sem arquivos): respiração, bulhas do coração, mastigação, engolir,
 * borbulhos do intestino e gotas de urina. É uma ilustração, não a gravação de um exame.
 */
export type SoundFrame = {
  mode: Mode;
  /** O corpo está em movimento. */
  on: boolean;
  /** Ar entrando (1) ou saindo (-1). */
  air: number;
  beat: number;
  /** Força do jato de sangue, de 0 a 1. */
  push: number;
  /** A câmera está dentro do coração: as bulhas soam mais fortes. */
  heart: boolean;
  /** Mandíbula: 1 com os dentes encostados. */
  shut: number;
  /** O quanto a comida já foi mastigada. */
  chewed: number;
  /** Palato fechado: engolindo. */
  swallow: number;
  /** Quanto líquido há no tubo digestório. */
  wet: number;
};

/** As bulhas marcam o fechamento das valvas: a primeira no começo da sístole dos ventrículos, a segunda no fim. */
export const heartSound = (before: number, now: number): 1 | 2 | undefined => {
  const passed = (at: number) => (before <= now ? before < at && now >= at : before < at || now >= at);
  if (passed(cardiac.ventricular[0])) return 1;
  if (passed(cardiac.ventricular[1])) return 2;
};

export function lumenSound() {
  if (typeof AudioContext === "undefined") return;
  const ctx = new AudioContext(),
    out = ctx.createGain(),
    limit = ctx.createDynamicsCompressor();
  out.gain.value = 0;
  out.gain.linearRampToValueAtTime(0.7, ctx.currentTime + 0.4);
  out.connect(limit).connect(ctx.destination);
  void ctx.resume();
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
    data = noise.getChannelData(0);
  for (let k = 0; k < data.length; k++) data[k] = Math.random() * 2 - 1;

  /** Chiado contínuo que muda de altura e de cor: ar ou sangue passando. */
  const steady = (() => {
    const from = ctx.createBufferSource(),
      band = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    from.buffer = noise;
    from.loop = true;
    band.type = "bandpass";
    band.Q.value = 0.6;
    gain.gain.value = 0;
    from.connect(band).connect(gain).connect(out);
    from.start();
    return { band, gain, from };
  })();
  /** Estalo curto de ruído. */
  const burst = (at: number, long: number, tone: number, loud: number, kind: BiquadFilterType = "bandpass") => {
    const from = ctx.createBufferSource(),
      band = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    from.buffer = noise;
    band.type = kind;
    band.frequency.value = tone;
    band.Q.value = 1.1;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(loud, at + long * 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0008, at + long);
    from.connect(band).connect(gain).connect(out);
    from.start(at, Math.random() * 1.5, long + 0.05);
  };
  /** Nota que escorrega de um tom a outro: bolha, gota ou batida grave. */
  const slide = (at: number, long: number, tones: number[], loud: number) => {
    const wave = ctx.createOscillator(),
      gain = ctx.createGain();
    wave.frequency.setValueAtTime(tones[0], at);
    tones.slice(1).forEach((tone, k) => wave.frequency.exponentialRampToValueAtTime(tone, at + (long * (k + 1)) / (tones.length - 1)));
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(loud, at + long * 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0008, at + long);
    wave.connect(gain).connect(out);
    wave.start(at);
    wave.stop(at + long + 0.05);
  };

  let last: SoundFrame | undefined,
    wait = 0.4;
  return {
    tick(dt: number, f: SoundFrame) {
      const now = ctx.currentTime + 0.01;
      let hiss = 0,
        tone = 700;
      if (f.on && f.mode === "air") {
        // Numa inspiração comprida o sopro ondula, para não virar um chiado parado.
        hiss = Math.abs(f.air) ** 1.3 * (0.13 + 0.05 * Math.sin(now * 1.9));
        // O ar que entra soa mais agudo do que o que sai.
        tone = f.air > 0 ? 950 : 560;
      } else if (f.on && f.mode === "blood") {
        hiss = f.push * 0.1;
        tone = 260;
      } else if (f.on && f.mode === "urine") {
        hiss = 0.02;
        tone = 1700;
      }
      steady.gain.gain.setTargetAtTime(hiss, now, 0.07);
      steady.band.frequency.setTargetAtTime(tone, now, 0.12);
      if (f.on && last) {
        if (f.mode === "blood") {
          const which = heartSound(last.beat, f.beat);
          const loud = f.heart ? 1 : 0.4;
          if (which === 1) slide(now, 0.17, [92, 52, 42], 0.8 * loud);
          if (which === 2) slide(now, 0.11, [128, 74, 60], 0.55 * loud);
        }
        if (f.shut > 0.55 && last.shut <= 0.55) {
          // No começo a comida estala; depois de mastigada, só amassa.
          const crisp = 1 - 0.75 * f.chewed;
          for (let k = 0; k < 6; k++) burst(now + k * 0.021 + Math.random() * 0.015, 0.03 + Math.random() * 0.03, 700 + 2600 * crisp * Math.random(), 0.1 + 0.22 * crisp);
          slide(now, 0.09, [150, 90], 0.16);
        }
        if (f.swallow > 0.3 && last.swallow <= 0.3) {
          slide(now, 0.26, [240, 120, 330], 0.34);
          burst(now + 0.05, 0.24, 420, 0.2, "lowpass");
        }
      }
      wait -= dt;
      if (wait <= 0) {
        wait = 0.3 + Math.random() * 1.6;
        if (f.on && f.mode === "chyme" && f.wet > 0.3) {
          // Ruídos do intestino: líquido e gás empurrados pela parede.
          const many = 2 + Math.floor(Math.random() * 6),
            low = 110 + Math.random() * 190;
          for (let k = 0; k < many; k++) slide(now + k * (0.05 + Math.random() * 0.05), 0.05 + Math.random() * 0.07, [low * (0.8 + 0.5 * Math.random()), low * (1.4 + Math.random())], 0.14 * Math.min(1, f.wet));
        } else if (f.on && (f.mode === "urine" || f.mode === "bile" || f.mode === "csf")) {
          const high = 620 + Math.random() * 700;
          slide(now, 0.09, [high, high * 1.7], f.mode === "urine" ? 0.12 : 0.05);
        }
      }
      last = f;
    },
    stop() {
      out.gain.cancelScheduledValues(ctx.currentTime);
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      window.setTimeout(() => void ctx.close().catch(() => undefined), 300);
    },
  };
}
