import { describe, expect, it } from "vitest";
import type { FetchLike } from "@/collectors/types";
import { handleCronRequest, isAuthorizedCron } from "@/pipeline/dispatch";

interface Call {
  readonly url: string;
  readonly init: RequestInit | undefined;
}

function recordingFetch(status = 204): FetchLike & { calls: Call[] } {
  const calls: Call[] = [];
  const fn = async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return new Response(status === 204 ? null : "erro", { status });
  };
  return Object.assign(fn, { calls });
}

const request = (period: string | null, authorization?: string) =>
  new Request(`https://radar.example.com/api/cron/coleta${period ? `?periodo=${period}` : ""}`, {
    headers: authorization ? { authorization } : {},
  });

const deps = (
  fetch: FetchLike,
  overrides: { cronSecret?: string; dispatchToken?: string } = {},
) => ({
  fetch,
  cronSecret: "segredo",
  dispatchToken: "token-gh",
  ...overrides,
});

describe("Vercel Cron → disparo da coleta", () => {
  it("exige o CRON_SECRET exato no cabeçalho", () => {
    expect(isAuthorizedCron("Bearer segredo", "segredo")).toBe(true);
    expect(isAuthorizedCron("Bearer segred", "segredo")).toBe(false);
    expect(isAuthorizedCron("Bearer segredo", undefined)).toBe(false);
    expect(isAuthorizedCron(null, "segredo")).toBe(false);
  });

  it("recusa sem autorização e não chama o GitHub", async () => {
    const fetch = recordingFetch();
    const response = await handleCronRequest(request("manha"), deps(fetch));
    expect(response.status).toBe(401);
    expect(fetch.calls).toEqual([]);
  });

  it("dispara o workflow na main, com resumo só de manhã", async () => {
    const fetch = recordingFetch();
    const morning = await handleCronRequest(request("manha", "Bearer segredo"), deps(fetch));
    const evening = await handleCronRequest(request("tarde", "Bearer segredo"), deps(fetch));

    expect(morning.status).toBe(200);
    expect(evening.status).toBe(200);
    expect(fetch.calls[0]?.url).toBe(
      "https://api.github.com/repos/VictorTavaresRafael/radar-vagas/actions/workflows/collect.yml/dispatches",
    );
    expect(fetch.calls.map((call) => JSON.parse(String(call.init?.body)))).toEqual([
      { ref: "main", inputs: { digest: true } },
      { ref: "main", inputs: { digest: false } },
    ]);
    expect(new Headers(fetch.calls[0]?.init?.headers).get("authorization")).toBe("Bearer token-gh");
  });

  it("valida o período e a configuração do token", async () => {
    const fetch = recordingFetch();
    expect((await handleCronRequest(request("noite", "Bearer segredo"), deps(fetch))).status).toBe(
      400,
    );
    expect(
      (
        await handleCronRequest(
          request("manha", "Bearer segredo"),
          deps(fetch, { dispatchToken: "" }),
        )
      ).status,
    ).toBe(503);
    expect(fetch.calls).toEqual([]);
  });

  it("devolve 502 quando o GitHub recusa", async () => {
    const response = await handleCronRequest(
      request("tarde", "Bearer segredo"),
      deps(recordingFetch(403)),
    );
    expect(response.status).toBe(502);
    expect(await response.text()).toContain("HTTP 403");
  });
});
