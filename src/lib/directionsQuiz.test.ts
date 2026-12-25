import { describe, expect, it } from "vitest";
import {
  ANATOMICAL_DIRECTIONS,
  ANATOMICAL_PLANES,
} from "@/components/medicine/BodyDirections";
import type { DirectionId, PlaneId } from "@/components/medicine/BodyDirections";
import {
  answerDirectionsQuiz,
  createDirectionsQuiz,
  nextDirectionsQuizQuestion,
} from "./directionsQuiz";

const answerForms: Record<DirectionId | PlaneId, string[]> = {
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

function promptContainsForm(prompt: string, form: string) {
  return new RegExp(`(^|[^a-z])${form}(?=$|[^a-z])`, "i").test(prompt);
}

describe("directions quiz", () => {
  it("uses only definitions, keeps the answer out of the prompt, and gives four unique choices", () => {
    const quiz = createDirectionsQuiz(ANATOMICAL_DIRECTIONS, ANATOMICAL_PLANES, () => 0.31);

    expect(quiz.questions).toHaveLength(8);
    expect(new Set(quiz.questions.map((question) => question.id)).size).toBe(8);
    for (const question of quiz.questions) {
      expect(question.prompt).toContain(
        [...ANATOMICAL_DIRECTIONS, ...ANATOMICAL_PLANES].find((item) => item.id === question.id)!.sentence,
      );
      expect(answerForms[question.answerId].some((form) => promptContainsForm(question.prompt, form))).toBe(false);
      expect(question.options).toHaveLength(4);
      expect(new Set(question.options.map((option) => option.id)).size).toBe(4);
      expect(question.options.filter((option) => option.id === question.answerId)).toHaveLength(1);
      expect(
        question.options.every((option) =>
          answerForms[option.id].every((form) => !promptContainsForm(question.prompt, form)),
        ),
      ).toBe(true);
    }
  });

  it("puts a missed question at the end of the round", () => {
    const quiz = createDirectionsQuiz(ANATOMICAL_DIRECTIONS, ANATOMICAL_PLANES, () => 0.31);
    const missed = quiz.questions[0]!;
    const wrongOption = missed.options.find((option) => option.id !== missed.answerId)!;

    const answered = answerDirectionsQuiz(quiz, wrongOption.id);
    expect(answered.answered).toBe(false);
    expect(answered.questions[answered.questions.length - 1].id).toBe(missed.id);
    expect(nextDirectionsQuizQuestion(answered).index).toBe(1);
  });
});
