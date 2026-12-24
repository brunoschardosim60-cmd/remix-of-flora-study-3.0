/**
 * Com o servidor de desenvolvimento ligado, abra /scripts/pranchas/index.html.
 * A página desenha as 14 pranchas, calcula os pontos e escreve tudo em #saida (uns minutos).
 * Guarde esse texto num arquivo e rode: node scripts/pranchas/salvar.mjs <arquivo>
 */
import draw from "./gerar";
import mark from "./marcar";

const all = ["surface", "muscular", "skeletal", "organs", "organs-female", "vascular", "nervous"], fine = ["vascular", "nervous"];
await draw({ plates: all.filter((p) => !fine.includes(p)), n: 32, quality: 0.88 });
await draw({ plates: fine, n: 32, quality: 0.8 });
await mark({ plates: all });
const files = Object.fromEntries([...document.querySelectorAll<HTMLTextAreaElement>("textarea.entrega")].map((t) => [t.dataset.name, t.value]));
document.body.append(Object.assign(document.createElement("textarea"), { id: "saida", value: JSON.stringify(files) }));
