import type { Metadata } from "next";
import { headers } from "next/headers";
import { z } from "zod";
import { CopyButton } from "@/components/copy-button";
import { ManualJobForm } from "@/components/manual-job-form";
import { suggestFromPageTitle } from "@/domain/manual-job";
import { bookmarkletCode } from "@/lib/bookmarklet";

export const metadata: Metadata = { title: "Adicionar vaga" };

const paramsSchema = z.object({
  url: z.string().max(2000).catch(""),
  titulo: z.string().max(500).catch(""),
  descricao: z.string().max(20_000).catch(""),
});

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function panelOrigin(): Promise<string> {
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost:3000";
  const protocol =
    list.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}`;
}

export default async function NewJobPage({ searchParams }: PageProps) {
  const raw = await searchParams;
  const params = paramsSchema.parse({
    url: typeof raw.url === "string" ? raw.url : "",
    titulo: typeof raw.titulo === "string" ? raw.titulo : "",
    descricao: typeof raw.descricao === "string" ? raw.descricao : "",
  });
  const suggestion = suggestFromPageTitle(params.titulo);
  const bookmarklet = bookmarkletCode(await panelOrigin());

  return (
    <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
      <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Adicionar vaga</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Para vagas que a coleta não alcança, como as do LinkedIn. A vaga recebe o mesmo score,
            palavras-chave e rascunhos. Nada é buscado no site de origem: só o que você colar aqui.
          </p>
        </div>
        <ManualJobForm
          defaults={{
            url: params.url,
            title: suggestion.title,
            company: suggestion.company,
            description: params.descricao,
          }}
        />
      </section>
      <aside className="space-y-3 rounded-xl border border-zinc-200 bg-white p-5 text-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-lg font-semibold">Atalho no navegador</h2>
        <ol className="list-decimal space-y-1 pl-5 text-zinc-700 dark:text-zinc-300">
          <li>Crie um favorito novo, com o nome "Radar: adicionar vaga".</li>
          <li>No campo de endereço (URL) do favorito, cole o código abaixo.</li>
          <li>
            Na página da vaga, selecione o texto da descrição e clique no favorito: abre este
            formulário com link, título e descrição preenchidos.
          </li>
        </ol>
        <div className="flex items-start gap-2">
          <code className="block max-h-40 flex-1 overflow-auto break-all rounded bg-zinc-100 p-2 text-xs dark:bg-zinc-800">
            {bookmarklet}
          </code>
          <CopyButton text={bookmarklet} />
        </div>
        <p className="text-xs text-zinc-500">
          O atalho só lê o endereço, o título da aba e o texto que você selecionou. Não navega, não
          clica e não se candidata.
        </p>
      </aside>
    </div>
  );
}
