const atlas = "/medicina/anatomia/3d";

/** Atalhos para o que o atlas 3D faz: cada um abre a cena já no ponto certo. */
export const bodyTours = [
  { id: "movimento", title: "Corpo funcionando", info: "O coração bate, o ar entra e o alimento desce.", href: atlas + "?sistema=heart&perfil=homem" },
  { id: "por-dentro", title: "Viagem por dentro", info: "Ande por dentro do sangue, do ar, da comida e da urina.", href: atlas + "?lumen=sangue" },
  { id: "atomo", title: "Do corpo ao átomo", info: "Aproxime um músculo ou um osso até ver as células e as moléculas.", href: atlas + "?zoom=1" },
  { id: "por-fora", title: "Coração, pulmões e rins", info: "Artérias, veias, lobos, o caminho da urina e o que acontece quando uma artéria entope.", href: atlas + "?orgao=heart" },
  { id: "sangue", title: "Seguir o sangue", info: "Acompanhe o sangue que alimenta o próprio coração.", href: atlas + "?orgao=heart&escala=orgao&fluxo=coronario" },
  { id: "doenca", title: "Saudável e doente", info: "Compare o mesmo órgão nos dois estados, lado a lado.", href: atlas + "?patologia=liver" },
  { id: "celula", title: "Células e tecidos", info: "Veja uma célula por dentro e o que cada parte faz.", href: atlas + "?lab=cell" },
  { id: "gravidez", title: "Gravidez", info: "Veja o bebê crescer, semana a semana.", href: atlas + "?sistema=gestacao" },
] as const;
export const tourImage = (id: string) => `/medicine/previews/3d-${id}.webp`;

/** Cada sistema da página Sistemas e as outras formas de ver a mesma coisa no boneco 3D. */
const scenes: Record<string, { inside?: string; outside?: string; zoom: string }> = {
  cardiovascular: { inside: "sangue", outside: "heart", zoom: "vascular:Left ventricle" },
  respiratory: { inside: "via-aerea", outside: "lungs", zoom: "organs:Superior lobe of right lung" },
  nervous: { inside: "ventriculos", zoom: "nervous:Precentral gyrus.r" },
  digestive: { inside: "digestao", zoom: "organs:Jejunum" },
  musculoskeletal: { zoom: "muscular:Sternocostal head of pectoralis major muscle.r" },
  endocrine: { zoom: "organs:Thyroid gland" },
  urinary: { inside: "urina", zoom: "organs:Kidney.r" },
  immune: { zoom: "organs:Spleen" },
  integumentary: { zoom: "surface:Pectoral region.r" },
  "special-senses": { zoom: "nervous:Retina.r" },
  reproductive: { zoom: "organs:Testis.r" },
};
export function systemScenes(id: string): { kind: "inside" | "outside" | "zoom"; label: string; href: string }[] {
  const s = scenes[id];
  if (!s) return [];
  return [
    ...(s.inside ? [{ kind: "inside" as const, label: "Viajar por dentro", href: `${atlas}?lumen=${s.inside}` }] : []),
    ...(s.outside ? [{ kind: "outside" as const, label: "Ver por fora", href: `${atlas}?orgao=${s.outside}` }] : []),
    { kind: "zoom", label: "Zoom até o átomo", href: `${atlas}?zoom=${encodeURIComponent(s.zoom)}` },
  ];
}
