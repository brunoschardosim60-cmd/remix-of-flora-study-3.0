import { useCallback, useState } from "react";

const KEY = "flora.lumen.paradas";

/** Caixinha "Parar nas explicações": a mesma escolha vale para o Por dentro e o Em movimento. */
export function useStops() {
  const [stops, set] = useState(() => {
    try {
      return localStorage.getItem(KEY) === "1";
    } catch {
      return false;
    }
  });
  const keep = useCallback((on: boolean) => {
    set(on);
    try {
      localStorage.setItem(KEY, on ? "1" : "0");
    } catch {
      // Sem armazenamento a escolha vale só para esta visita.
    }
  }, []);
  return [stops, keep] as const;
}
