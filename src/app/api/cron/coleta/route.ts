import { getEnv } from "@/lib/env";
import { handleCronRequest } from "@/pipeline/dispatch";

export const dynamic = "force-dynamic";

/** Chamado pelo Vercel Cron (vercel.json), que envia `Authorization: Bearer $CRON_SECRET`. */
export function GET(request: Request): Promise<Response> {
  const env = getEnv();
  return handleCronRequest(request, {
    fetch,
    cronSecret: env.CRON_SECRET,
    dispatchToken: env.GITHUB_DISPATCH_TOKEN,
  });
}
