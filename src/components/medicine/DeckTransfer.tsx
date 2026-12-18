import { useState } from "react";
import { deckFile, mergeDeck, personalDeck, type PersonalDeck } from "@/lib/personalDeck";
import { supabase } from "@/integrations/supabase/client";
import { ZodError } from "zod";

type MergeResult = ReturnType<ReturnType<typeof personalDeck>["restore"]>;
export function DeckTransfer({ userId, onMerge }: { userId: string; onMerge: (v: MergeResult) => void }) {
  const deck = personalDeck(userId);
  const [preview, setPreview] = useState<PersonalDeck>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await fn();
    } catch (error) {
      setMessage(
        error instanceof ZodError || error instanceof SyntaxError
          ? "Arquivo ou agendamento inválido. Confira a cópia original."
          : error instanceof Error
            ? error.message
            : "Não foi possível concluir. Tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }
  function apply(data: PersonalDeck) {
    const result = deck.restore(data);
    onMerge(result);
    setPreview(undefined);
    setMessage(
      "Baralho atualizado · " +
        result.cards.length +
        (result.cards.length === 1 ? " cartão neste dispositivo." : " cartões neste dispositivo."),
    );
  }
  async function sync() {
    const session = await supabase.auth.getSession();
    if (session.data.session?.user.id !== userId) throw Error("Entre novamente para sincronizar.");
    for (let i = 0; i < 3; i++) {
      const { data, error } = await supabase
        .from("personal_decks")
        .select("revision,payload")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw Error("Sincronização indisponível. A cópia local foi mantida.");
      const local = deck.read();
      const payload = data ? mergeDeck(local, deckFile.parse(data.payload)) : local;
      const revision = crypto.randomUUID();
      const table = supabase.from("personal_decks");
      const response = data
        ? await table
            .update({ payload, revision })
            .eq("user_id", userId)
            .eq("revision", data.revision)
            .select("revision")
            .maybeSingle()
        : await table.insert({ payload, revision, user_id: userId }).select("revision").single();
      if (response.error?.code === "23505") continue;
      if (response.error) throw Error("Falha ao guardar o baralho na conta. Tente novamente.");
      if (!response.data) continue;
      if (JSON.stringify(deck.read()) !== JSON.stringify(local)) continue;
      apply(payload);
      return;
    }
    throw Error("O baralho mudou durante a operação. Tente sincronizar de novo.");
  }
  return (
    <details>
      <summary>Transferir meus cartões</summary>
      <div className="ms-form mt-3">
        <p>
          A cópia inclui perguntas, respostas e agendamentos. Mantenha o arquivo privado. Para o mesmo cartão,
          vale a revisão mais recente.
        </p>
        <button
          disabled={busy}
          onClick={() =>
            run(async () => {
              const blob = new Blob([JSON.stringify(deck.read())], { type: "application/json" });
              const a = document.createElement("a");
              a.href = URL.createObjectURL(blob);
              a.download = "flora-cartoes.json";
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 30000);
            })
          }
        >
          Baixar cópia
        </button>
        <label>
          Importar cópia
          <input
            type="file"
            accept=".json,application/json"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              setPreview(undefined);
              if (file)
                void run(async () => {
                  if (file.size > 8388608) throw Error("Escolha um arquivo de até 8 MB.");
                  const parsed = deckFile.parse(JSON.parse(await file.text()));
                  const local = deck.read();
                  const combined = mergeDeck(local, parsed);
                  setPreview(parsed);
                  setMessage(
                    parsed.cards.length +
                      " no arquivo · " +
                      (combined.cards.length - local.cards.length) +
                      " novos.",
                  );
                });
            }}
          />
        </label>
        {preview && (
          <div className="ms-row">
            <button disabled={busy} onClick={() => run(async () => apply(preview))}>
              Mesclar cartões
            </button>
            <button
              disabled={busy}
              onClick={() => {
                setPreview(undefined);
                setMessage("");
              }}
            >
              Cancelar
            </button>
          </div>
        )}
        {import.meta.env.VITE_PERSONAL_DECK_SYNC === "true" && (
          <button disabled={busy || !!preview} onClick={() => run(sync)}>
            Sincronizar com minha conta
          </button>
        )}
        <p role="status">{busy ? "Processando…" : message}</p>
      </div>
    </details>
  );
}
