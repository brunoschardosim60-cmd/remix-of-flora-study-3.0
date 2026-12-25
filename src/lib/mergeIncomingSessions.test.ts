import { describe, expect, it } from "vitest";
import { isUnchangedRemoteUpdate, mergeIncomingSessions, sameContent } from "./mergeIncomingSessions";

describe("mergeIncomingSessions", () => {
  it("aceita dados novos sem gerar gravação de volta", () => {
    const baseline = [{ id: "a", durationMs: 1 }];
    const incoming = [{ id: "a", durationMs: 2 }];
    expect(mergeIncomingSessions(baseline, incoming, baseline)).toEqual({ sessions: incoming, hasLocalChanges: false });
    const topics: unknown[] = [];
    const weekly: unknown[] = [];
    expect(isUnchangedRemoteUpdate({ sessions: incoming, topics, weekly }, incoming, topics, weekly)).toBe(true);
    expect(isUnchangedRemoteUpdate({ sessions: incoming, topics, weekly }, [...incoming], topics, weekly)).toBe(false);
  });

  it("preserva edição e exclusão locais enquanto chegam outras sessões", () => {
    const baseline = [{ id: "a", durationMs: 1 }, { id: "b", durationMs: 1 }];
    const local = [{ id: "a", durationMs: 3 }];
    const incoming = [{ id: "a", durationMs: 2 }, { id: "b", durationMs: 2 }, { id: "c", durationMs: 1 }];
    expect(mergeIncomingSessions(local, incoming, baseline)).toEqual({
      sessions: [{ id: "a", durationMs: 3 }, { id: "c", durationMs: 1 }],
      hasLocalChanges: true,
    });
  });

  it("ignora a ordem das chaves, inclusive em objetos internos", () => {
    const local = [{ id: "a", data: { notes: "A", score: 1 } }];
    const baseline = [{ data: { score: 1, notes: "A" }, id: "a" }];
    const incoming = [{ id: "a", data: { score: 2, notes: "B" } }];
    expect(sameContent(local, baseline)).toBe(true);
    expect(mergeIncomingSessions(local, incoming, baseline)).toEqual({ sessions: incoming, hasLocalChanges: false });
  });
});
