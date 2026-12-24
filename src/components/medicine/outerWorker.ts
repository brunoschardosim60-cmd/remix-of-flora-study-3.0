import { heartFacts, type Shape } from "./outerHeart";
import { lungFacts } from "./outerLungs";

// As contas do passeio por fora rodam aqui, em outra linha de trabalho, para a tela não travar no celular.
self.onmessage = async ({ data }: MessageEvent<{ kind: "heart" | "lungs"; shapes: Shape[] }>) => {
  self.postMessage(data.kind === "heart" ? await heartFacts(data.shapes) : await lungFacts(data.shapes));
};
