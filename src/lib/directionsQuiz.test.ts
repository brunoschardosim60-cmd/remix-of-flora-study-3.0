import { expect, it } from "vitest";
import { ANATOMICAL_DIRECTIONS, ANATOMICAL_PLANES } from "@/components/medicine/BodyDirections";
import { alsoTrue, answerDirectionsQuiz, createDirectionsQuiz, directionsQuizSize, mentions, nextDirectionsQuizQuestion } from "./directionsQuiz";

/** Sorteio que se repete igual, para o teste não depender da sorte. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const round = (seed = 7) => createDirectionsQuiz(ANATOMICAL_DIRECTIONS, ANATOMICAL_PLANES, dice(seed * 99991));

it("tira cada pergunta das frases do guia, sem a resposta escrita nela", () => {
  const prompts = new Set<string>();
  for (let seed = 1; seed <= 300; seed += 1) for (const question of round(seed).questions) {
    prompts.add(question.prompt);
    const item = [...ANATOMICAL_DIRECTIONS, ...ANATOMICAL_PLANES].find(({ id }) => id === question.id)!;
    expect(mentions(question.id, question.prompt), question.prompt).toBe(false);
    const [before, after] = question.prompt.split("_____");
    if (after === undefined) expect(question.prompt).toBe(item.sentence);
    else expect(item.example.startsWith(before) && item.example.endsWith(after), question.prompt).toBe(true);
  }
  // Dez definições, dez lacunas e três cortes.
  expect(prompts.size).toBe(23);
});

it("dá opções diferentes com uma só certa, e nenhuma errada que também seria verdade", () => {
  for (let seed = 1; seed <= 60; seed += 1) {
    const { questions } = round(seed);
    expect(new Set(questions.map(({ id }) => id)).size).toBe(directionsQuizSize);
    for (const { id, kind, options } of questions) {
      const ids = options.map((option) => option.id);
      expect(ids).toHaveLength(kind === "plane" ? 3 : 4);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids).toContain(id);
      expect(ids.filter((other) => alsoTrue[id]?.includes(other))).toEqual([]);
    }
  }
});

it("o que errou volta no fim e não conta como acerto", () => {
  let quiz = round();
  const missed = quiz.questions[0], wrong = missed.options.find(({ id }) => id !== missed.id)!;
  quiz = nextDirectionsQuizQuestion(answerDirectionsQuiz(quiz, wrong.id));
  while (quiz.questions[quiz.index]) quiz = nextDirectionsQuizQuestion(answerDirectionsQuiz(quiz, quiz.questions[quiz.index].id));
  expect(quiz.questions.at(-1)).toBe(missed);
  expect(quiz.questions).toHaveLength(directionsQuizSize + 1);
  expect(quiz.firstPassCorrect).toBe(directionsQuizSize - 1);
});
