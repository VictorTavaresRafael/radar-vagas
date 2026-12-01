import { timingSafeEqual } from "node:crypto";
import { collectWorkflow } from "@config/automation";
import { z } from "zod";
import type { FetchLike } from "@/collectors/types";

export const cronPeriodSchema = z.enum(["manha", "tarde"]);
export type CronPeriod = z.infer<typeof cronPeriodSchema>;

/** Dispara a coleta no GitHub Actions. A manhã também envia o resumo diário no Telegram. */
export async function dispatchCollect(
  fetch: FetchLike,
  token: string,
  period: CronPeriod,
): Promise<void> {
  const { owner, repo, workflow, ref } = collectWorkflow;
  const response = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/actions/workflows/${workflow}/dispatches`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ref, inputs: { digest: period === "manha" } }),
    },
  );
  if (response.status !== 204) {
    throw new Error(`GitHub recusou o disparo: HTTP ${response.status} ${await response.text()}`);
  }
}

// Comparação em tempo constante: o tempo de resposta não revela quantos caracteres acertaram.
export function isAuthorizedCron(header: string | null, secret: string | undefined): boolean {
  if (!secret || !header) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(header);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export interface CronDeps {
  readonly fetch: FetchLike;
  readonly cronSecret: string | undefined;
  readonly dispatchToken: string | undefined;
}

export async function handleCronRequest(request: Request, deps: CronDeps): Promise<Response> {
  if (!isAuthorizedCron(request.headers.get("authorization"), deps.cronSecret)) {
    return new Response("Não autorizado.", { status: 401 });
  }
  const period = cronPeriodSchema.safeParse(new URL(request.url).searchParams.get("periodo"));
  if (!period.success) return new Response("periodo deve ser manha ou tarde.", { status: 400 });
  if (!deps.dispatchToken) {
    return new Response("GITHUB_DISPATCH_TOKEN não configurado.", { status: 503 });
  }
  try {
    await dispatchCollect(deps.fetch, deps.dispatchToken, period.data);
    return Response.json({ disparado: true, periodo: period.data });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return new Response(message, { status: 502 });
  }
}
