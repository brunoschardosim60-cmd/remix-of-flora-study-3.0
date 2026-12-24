/** Quanto da cena as barras cobrem em cima e embaixo, em pixels. O que fica dos lados não tapa o corpo e não conta. */
export function covered(scene: HTMLElement, bars: string) {
  const box = scene.getBoundingClientRect(), middle = box.left + box.width / 2, near = box.width * 0.06;
  let top = 0, bottom = 0;
  for (const bar of scene.querySelectorAll<HTMLElement>(bars)) {
    const r = bar.getBoundingClientRect();
    if (!r.width || r.left > middle + near || r.right < middle - near) continue;
    if (r.top + r.height / 2 < box.top + box.height / 2) top = Math.max(top, r.bottom - box.top);
    else bottom = Math.max(bottom, box.bottom - r.top);
  }
  return { top, bottom };
}
