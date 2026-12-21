/**
 * Aparência de peça real para o coração isolado: o músculo é vermelho escuro, não vermelho vivo, e a aorta e
 * o tronco pulmonar têm parede clara. O resto do atlas mantém as cores de estudo (artérias vermelhas e veias azuis).
 */
export const heartWall = /^(left|right) (ventricle|atrium)$/i;
export const paleTrunk = /^(ascending aorta|aortic arch|pulmonary trunk|bifurcation of pulmonary trunk)$/i;
export const lookColors = { myocardium: "#8a3a33", trunk: "#d29a8d" };
