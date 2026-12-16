import { createEmptyCard, fsrs, type CardInput } from "ts-fsrs";
const scheduler = fsrs({ enable_fuzz: false });
export function reviewCard(old: CardInput | undefined, grade: 1 | 2 | 3 | 4, now: Date) {
  return scheduler.next(old ?? createEmptyCard(now), now, grade).card;
}
