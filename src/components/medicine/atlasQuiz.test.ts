import { describe, expect, it } from "vitest";
import { quizChallenges, quizTopics } from "./atlasLayers";
import { answerAtlasQuiz, createAtlasQuiz, currentAtlasQuizItem, isAtlasQuizDone } from "./atlasQuiz";
import { atlasEntries } from "./atlasFocus";

describe("teste do atlas", () => {
  it("sorteia 8 peças sem repetir", () => {
    const round = createAtlasQuiz(Array.from({ length: 14 }, (_, index) => index), () => 0);
    expect(round.first).toHaveLength(8);
    expect(new Set(round.first).size).toBe(8);
  });

  it("cada assunto oferece de 12 a 16 alvos", () => {
    for (const topic of quizTopics) {
      const count = quizChallenges.filter(challenge => challenge.topic === topic.id).length;
      expect(count, topic.label).toBeGreaterThanOrEqual(12);
      expect(count, topic.label).toBeLessThanOrEqual(16);
    }
  });

  it("repete uma vez o erro da rodada inicial", () => {
    let round = createAtlasQuiz(Array.from({ length: 12 }, (_, index) => index), () => 0);
    const missed = round.first[0];
    round = answerAtlasQuiz(round, false);
    for (let index = 1; index < 8; index++) round = answerAtlasQuiz(round, true);
    expect(currentAtlasQuizItem(round)).toBe(missed);
    round = answerAtlasQuiz(round, false);
    expect(isAtlasQuizDone(round)).toBe(true);
    expect(round.repeat).toEqual([missed]);
  });

  it("confere cada alvo com o nome real usado pelo atlas", async () => {
    const entries = await atlasEntries();
    for (const challenge of quizChallenges)
      expect(entries.some(entry => entry.layer === challenge.layer && challenge.pattern.test(entry.raw)), challenge.name).toBe(true);
  });
});
