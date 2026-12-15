// Never infer ownership of legacy, unscoped flora.medicine.* entries.
export function medicineStorage(userId: string) {
  const prefix = "flora.medicine.user." + userId + ".";
  return {
    loadMedicineState<T>(key: string, fallback: T): T {
      try {
        const raw = userId && localStorage.getItem(prefix + key);
        return raw ? JSON.parse(raw) as T : fallback;
      } catch { return fallback; }
    },
    saveMedicineState(key: string, value: unknown) {
      if (!userId) return false;
      try {
        localStorage.setItem(prefix + key, JSON.stringify(value));
        return true;
      } catch { return false; }
    },
  };
}
