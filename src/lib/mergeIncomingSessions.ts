export function sameContent(a: unknown, b: unknown): boolean {
  const stable = (value: unknown): string | undefined => JSON.stringify(value, (_key, item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return item;
    return Object.keys(item).sort().reduce<Record<string, unknown>>((sorted, key) => {
      sorted[key] = item[key];
      return sorted;
    }, {});
  });
  return stable(a) === stable(b);
}

export function mergeIncomingSessions<T extends { id: string }>(local: T[], incoming: T[], baseline: T[]): { sessions: T[]; hasLocalChanges: boolean } {
  const old = new Map(baseline.map((item) => [item.id, item]));
  const current = new Map(local.map((item) => [item.id, item]));
  const incomingIds = new Set(incoming.map((item) => item.id));
  const changed = (a: T | undefined, b: T | undefined) => !sameContent(a, b);
  const hasLocalChanges = local.some((item) => changed(item, old.get(item.id))) || baseline.some((item) => !current.has(item.id));
  const sessions = incoming.filter((item) => !old.has(item.id) || current.has(item.id)).map((item) => {
    const localItem = current.get(item.id);
    return localItem && changed(localItem, old.get(item.id)) ? localItem : item;
  });
  for (const item of local) if (!incomingIds.has(item.id) && changed(item, old.get(item.id))) sessions.push(item);
  return { sessions, hasLocalChanges };
}

export function isUnchangedRemoteUpdate<T, U, V>(applied: { sessions: T; topics: U; weekly: V } | null, sessions: T, topics: U, weekly: V): boolean {
  return !!applied && applied.sessions === sessions && applied.topics === topics && applied.weekly === weekly;
}
