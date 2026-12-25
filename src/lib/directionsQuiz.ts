import type { DirectionId, DirectionItem, PlaneId, PlaneItem } from "@/components/medicine/BodyDirections";

type AnyId = DirectionId | PlaneId;
export type DirectionsQuizQuestion = {
  ask: string;
  prompt: string;
  answer: string;
  /** Frase inteira, mostrada depois da resposta. */
  example: string;
  options: { id: AnyId; label: string }[];
} & ({ kind: "direction"; id: DirectionId } | { kind: "plane"; id: PlaneId });
export interface DirectionsQuiz {
  questions: DirectionsQuizQuestion[];
  index: number;
  firstPassCorrect: number;
  answered: boolean | null;
}

export const directionsQuizSize = 8;
/**
 * Direções que também seriam verdade na mesma frase, na posição anatômica: a orelha é lateral ao nariz,
 * mas também posterior; o cotovelo é proximal à mão, mas também superior. Elas não entram como opção errada.
 */
export const alsoTrue: Partial<Record<AnyId, AnyId[]>> = {
  superior: ["proximal"], inferior: ["distal"], proximal: ["superior", "medial"], distal: ["inferior", "lateral"],
  medial: ["anterior", "profundo"], lateral: ["posterior", "superficial"],
  superficial: ["lateral", "anterior"], profundo: ["medial", "posterior"],
  anterior: ["superficial"], posterior: ["profundo"],
};
/** A palavra em qualquer forma: "medial" e "mediais", "superior" e "superiores", "profundo" e "profundos". */
const wordOf = (id: AnyId) => new RegExp(`${id.replace(/(o|l)$/, "")}(is|l|es|os?|as?)?(?![a-zà-ú])`, "i");
export const mentions = (id: AnyId, text: string) => wordOf(id).test(text);

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Uma pergunta por direção ou corte, tirada das frases do guia: a definição ou o exemplo com a palavra em branco. */
export function createDirectionsQuiz(
  directions: readonly DirectionItem[],
  planes: readonly PlaneItem[],
  random: () => number = Math.random,
): DirectionsQuiz {
  const optionsFor = (id: AnyId, prompt: string, items: readonly (DirectionItem | PlaneItem)[]) => {
    const wrong = items.filter((item) => item.id !== id && !alsoTrue[id]?.includes(item.id) && !mentions(item.id, prompt));
    const right = items.filter((item) => item.id === id);
    return shuffle([...right, ...shuffle(wrong, random).slice(0, 3)], random).map((item) => ({ id: item.id, label: item.label }));
  };
  const pool: DirectionsQuizQuestion[] = [
    ...directions.map((item) => {
      const gap = random() < 0.6, prompt = gap ? item.example.replace(wordOf(item.id), "_____") : item.sentence;
      return { kind: "direction" as const, id: item.id, ask: gap ? "Complete a frase:" : "Que direção é esta?", prompt, answer: item.label, example: item.example, options: optionsFor(item.id, prompt, directions) };
    }),
    ...planes.map((item) => ({ kind: "plane" as const, id: item.id, ask: "Que corte é este?", prompt: item.sentence, answer: item.label, example: item.example, options: optionsFor(item.id, "", planes) })),
  ];
  return { questions: shuffle(pool, random).slice(0, directionsQuizSize), index: 0, firstPassCorrect: 0, answered: null };
}

export function answerDirectionsQuiz(quiz: DirectionsQuiz, optionId: string): DirectionsQuiz {
  const question = quiz.questions[quiz.index];
  if (quiz.answered !== null || !question) return quiz;
  const correct = optionId === question.id;
  return {
    ...quiz,
    // O que errou volta no fim da rodada.
    questions: correct ? quiz.questions : [...quiz.questions, question],
    firstPassCorrect: quiz.firstPassCorrect + (correct && quiz.index < directionsQuizSize ? 1 : 0),
    answered: correct,
  };
}

export function nextDirectionsQuizQuestion(quiz: DirectionsQuiz): DirectionsQuiz {
  return quiz.answered === null ? quiz : { ...quiz, index: quiz.index + 1, answered: null };
}
