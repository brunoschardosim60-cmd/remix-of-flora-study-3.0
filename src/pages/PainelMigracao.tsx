import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { z } from "zod";

const inventory = z.object({
  database_tables: z.array(z.object({ tablename: z.string(), row_count: z.number(), column_count: z.number() })),
  expected_functions: z.array(z.string()),
}).strict();

export default function PainelMigracao() {
  const { user, isAdmin } = useAuth();
  const [exported, setExported] = useState(false);
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ["migration-inventory", user?.id], enabled: Boolean(user && isAdmin),
    retry: false, gcTime: 0,
    queryFn: async () => {
      const response = await supabase.functions.invoke("painel-migracao");
      if (response.error) throw new Error("Inventário indisponível");
      return inventory.parse(response.data);
    },
  });
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "inventario-flora.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExported(true);
  }
  return <main className="mx-auto max-w-3xl p-6 space-y-6">
    <Link to="/admin" className="underline">Voltar à administração</Link>
    <h1 className="text-3xl font-semibold">Inventário de migração</h1>
    <p>Confira a estrutura antes da migração. Transfira as credenciais pelo cofre de segredos e o código pelo repositório privado.</p>
    <Button onClick={() => { setExported(false); void refetch(); }} disabled={isFetching}>{isFetching ? "Consultando…" : "Atualizar inventário"}</Button>
    {isError && <p role="alert">Consulta indisponível. Verifique a autorização e a versão do servidor.</p>}
    {data && !isError && <>
      <div className="overflow-auto"><table className="w-full text-left"><caption>Esquema público · contagens estimadas</caption>
        <thead><tr><th>Tabela</th><th>Colunas</th><th>Linhas</th></tr></thead>
        <tbody>{data.database_tables.map(t => <tr key={t.tablename} className="border-b"><td>{t.tablename}</td><td>{t.column_count}</td><td>{t.row_count}</td></tr>)}</tbody>
      </table></div>
      <h2 className="font-semibold">Funções previstas no código</h2><p>{data.expected_functions.join(", ")}</p>
      <Button onClick={download}>Baixar inventário JSON</Button>
      {exported && <p role="status">Download solicitado.</p>}
    </>}
  </main>;
}
