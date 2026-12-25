export type AtlasQuizRound<T> = {
  first: T[];
  repeat: T[];
  index: number;
  found: number;
  missed: T[];
};

export function createAtlasQuiz<T>(items: readonly T[], random = Math.random): AtlasQuizRound<T> {
  if (items.length < 8) throw new RangeError("O teste precisa de pelo menos 8 peças.");
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return { first: shuffled.slice(0, 8), repeat: [], index: 0, found: 0, missed: [] };
}

export function currentAtlasQuizItem<T>(round: AtlasQuizRound<T>): T | undefined {
  return round.index < round.first.length
    ? round.first[round.index]
    : round.repeat[round.index - round.first.length];
}

export function answerAtlasQuiz<T>(round: AtlasQuizRound<T>, correct: boolean): AtlasQuizRound<T> {
  const retrying = round.index >= round.first.length;
  const item = currentAtlasQuizItem(round);
  if (item === undefined) return round;
  return {
    ...round,
    repeat: !retrying && !correct ? [...round.repeat, item] : round.repeat,
    index: round.index + 1,
    found: !retrying && correct ? round.found + 1 : round.found,
    missed: !retrying && !correct ? [...round.missed, item] : round.missed,
  };
}

export const isAtlasQuizDone = <T>(round: AtlasQuizRound<T>) =>
  round.index >= round.first.length + round.repeat.length;
