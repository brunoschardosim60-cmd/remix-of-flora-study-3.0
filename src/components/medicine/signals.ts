export function signalSample(mode: number, round: number) {
  const count = (mode === 2 ? [3, 4, 2, 5] : [12, 15, 10, 18])[round % 4];
  const irregular = mode === 1 && round % 2 === 0;
  const steps = Array.from({ length: count }, (_, i) =>
    irregular ? [0.68, 1.38, 0.9, 1.21, 0.83][i % 5] : 1,
  );
  const scale = 10 / steps.reduce((a, b) => a + b, 0);
  let t = 0;
  const starts = steps.map((step) => {
    const start = t + 0.08;
    t += step * scale;
    return start;
  });
  const gap = Math.min(0.32, scale * 0.45);
  function wave(time: number) {
    let i = count - 1;
    while (i >= 0 && starts[i] > time) i--;
    if (i < 0) return 0;
    const d = time - starts[i],
      phase = d / (steps[i] * scale);
    if (mode === 2) return Math.sin(Math.PI * phase) ** 2;
    if (mode === 1)
      return Math.sin(Math.PI * phase ** 0.55) ** 4 + 0.22 * Math.exp(-(((phase - 0.64) * 16) ** 2));
    const beat = (x: number, hz: number) =>
      x < 0 || x > 0.15
        ? 0
        : Math.sin(2 * Math.PI * hz * x) * Math.sin((Math.PI * x) / 0.15) * Math.exp(-14 * x) * 2.3;
    return beat(d, 82) + 0.72 * beat(d - gap, 115);
  }
  const targets = starts.map(
    (t, i) => t + (mode === 2 ? 0.5 * steps[i] * scale : mode === 1 ? 0.16 * steps[i] * scale : 0.04),
  );
  const tolerance = mode === 2 ? 0.42 : mode === 1 ? 0.17 : 0.135;
  return { count, irregular, starts, gap, wave, targets, tolerance };
}
export function matchCycles(targets: number[], marks: number[], tolerance: number) {
  const remaining = [...marks].sort((a, b) => a - b);
  let hits = 0;
  for (const t of targets) {
    const index = remaining.findIndex((m) => Math.abs(m - t) <= tolerance);
    if (index >= 0) {
      hits++;
      remaining.splice(index, 1);
    }
  }
  return hits;
}
