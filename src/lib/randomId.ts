/** iPad com Safari antigo (antes do 15.4) não tem `crypto.randomUUID`: sem ele, criar disciplina, nota ou cartão falhava. */
export function installRandomUUID(target: Crypto = crypto) {
  if (typeof target.randomUUID === "function") return;
  target.randomUUID = () => {
    const bytes = target.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}` as const;
  };
}
