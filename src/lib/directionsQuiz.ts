import type {
  DirectionId,
  DirectionItem,
  GuideAxis,
  PlaneId,
  PlaneItem,
} from "@/components/medicine/BodyDirections";

export interface DirectionsQuizOption {
  id: DirectionId | PlaneId;
  label: string;
}

interface QuizQuestionBase {
  answer: string;
  prompt: string;
  axis: GuideAxis;
  options: DirectionsQuizOption[];
}

export type DirectionsQuizQuestion = QuizQuestionBase & (
  | { id: DirectionId; kind: "direction"; answerId: DirectionId }
  | { id: PlaneId; kind: "plane"; answerId: PlaneId }
);

type QuizEntry = {
  answer: string;
  prompt: string;
  axis: GuideAxis;
} & (
  | { id: DirectionId; kind: "direction"; answerId: DirectionId }
  | { id: PlaneId; kind: "plane"; answerId: PlaneId }
);

const answerForms: Record<DirectionId | PlaneId, readonly string[]> = {
  superior: ["superior", "superiores"],
  inferior: ["inferior", "inferiores"],
  anterior: ["anterior", "anteriores"],
  posterior: ["posterior", "posteriores"],
  medial: ["medial", "mediais"],
  lateral: ["lateral", "laterais"],
  proximal: ["proximal", "proximais"],
  distal: ["distal", "distais"],
  superficial: ["superficial", "superficiais"],
  profundo: ["profundo", "profunda", "profundos", "profundas"],
  sagital: ["sagital", "sagitais"],
  coronal: ["coronal", "coronais", "frontal", "frontais"],
  transversal: ["transversal", "transversais", "axial", "axiais"],
};

export interface DirectionsQuiz {
  questions: DirectionsQuizQuestion[];
  index: number;
  firstPassCorrect: number;
  answered: boolean | null;
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function promptContainsTerm(id: DirectionId | PlaneId, prompt: string): boolean {
  const normalizedPrompt = prompt.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
  return answerForms[id].some((term) => new RegExp(`(^|[^a-z])${term}(?=$|[^a-z])`, "i").test(normalizedPrompt));
}

export function createDirectionsQuiz(
  directions: readonly DirectionItem[],
  planes: readonly PlaneItem[],
  random: () => number = Math.random,
): DirectionsQuiz {
  const entries: QuizEntry[] = [
    ...directions.map((item): QuizEntry => ({
      id: item.id,
      kind: "direction" as const,
      answerId: item.id,
      answer: item.label,
      prompt: item.sentence,
      axis: item.axis,
    })),
    ...planes.map((item): QuizEntry => ({
      id: item.id,
      kind: "plane" as const,
      answerId: item.id,
      answer: item.label,
      prompt: item.sentence,
      axis: item.axis,
    })),
  ];
  const questionPool: DirectionsQuizQuestion[] = entries.map((entry) => {
    const distractors = shuffle(
      entries.filter((option) => option.id !== entry.id && !promptContainsTerm(option.id, entry.prompt)),
      random,
    ).slice(0, 3);
    return {
      ...entry,
      options: shuffle(
        [{ id: entry.answerId, label: entry.answer }, ...distractors.map(({ id, answer }) => ({ id, label: answer }))],
        random,
      ),
    };
  });

  return {
    questions: shuffle(questionPool, random).slice(0, 8),
    index: 0,
    firstPassCorrect: 0,
    answered: null,
  };
}

export function answerDirectionsQuiz(quiz: DirectionsQuiz, optionId: string): DirectionsQuiz {
  const question = quiz.questions[quiz.index];
  if (quiz.answered !== null || !question) return quiz;

  const correct = optionId === question.answerId;
  const questions = correct ? quiz.questions : [...quiz.questions, question];

  return {
    ...quiz,
    questions,
    firstPassCorrect: quiz.index < 8 && correct ? quiz.firstPassCorrect + 1 : quiz.firstPassCorrect,
    answered: correct,
  };
}

export function nextDirectionsQuizQuestion(quiz: DirectionsQuiz): DirectionsQuiz {
  if (quiz.answered === null) return quiz;
  return { ...quiz, index: quiz.index + 1, answered: null };
}
