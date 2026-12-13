import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createPgliteDb, type DbHandle } from "@/db/client";
import { countJobs, countRecentGoodJobs, listContactJobs, listJobs } from "@/db/repositories/jobs";
import { jobs } from "@/db/schema";
import { parseJobFilters } from "@/domain/filters";
import type { NormalizedJob } from "@/domain/job";
import { FIXTURE_NOW } from "../support/fixtures";
import { insertTestJob } from "../support/jobs";

let handle: DbHandle;

beforeEach(async () => {
  handle = createPgliteDb();
  await handle.migrate();
});

afterEach(async () => {
  await handle.close();
});

const daysAgo = (days: number) => new Date(FIXTURE_NOW.getTime() - days * 86_400_000);
let sequence = 0;

async function seed(overrides: Partial<NormalizedJob>) {
  sequence += 1;
  return insertTestJob(handle.db, {
    externalId: `f${sequence}`,
    title: `Vaga ${sequence}`,
    ...overrides,
  });
}

const filters = (params: Record<string, string>) =>
  parseJobFilters({ minScore: "0", status: "todas", ...params });

const titles = async (params: Record<string, string>) =>
  (await listJobs(handle.db, filters(params), FIXTURE_NOW)).map((job) => job.title).sort();

describe("filtro por data de publicação", () => {
  it("usa a data da vaga e, na falta dela, a da primeira coleta", async () => {
    await seed({ title: "Hoje", postedAt: daysAgo(0) });
    await seed({ title: "Dois dias", postedAt: daysAgo(2) });
    await seed({ title: "Cinco dias", postedAt: daysAgo(5) });
    await seed({ title: "Mês passado", postedAt: daysAgo(25) });
    await seed({ title: "Sem data", postedAt: null });

    expect(await titles({})).toHaveLength(5);
    expect(await titles({ days: "3" })).toEqual(["Dois dias", "Hoje", "Sem data"]);
    expect(await titles({ days: "7" })).toEqual(["Cinco dias", "Dois dias", "Hoje", "Sem data"]);
    expect(await titles({ days: "1" })).toEqual(["Hoje", "Sem data"]);
    expect(await countJobs(handle.db, filters({ days: "3" }), FIXTURE_NOW)).toBe(3);
  });

  it("ignora valor fora das janelas oferecidas", async () => {
    await seed({ title: "Antiga", postedAt: daysAgo(25) });
    expect(await titles({ days: "999" })).toEqual(["Antiga"]);
  });
});

describe("filtro de vagas com e-mail de contato", () => {
  it("só conta e-mail de pessoa ou de RH, não endereço de sistema", async () => {
    await seed({
      title: "Dev e-mail da empresa",
      description: "Envie o currículo para rh@empresa.com.br hoje.",
    });
    await seed({ title: "Com pessoa", description: "Contato: ana.silva+vagas@empresa.io" });
    await seed({ title: "Só noreply", description: "Não responda: noreply@empresa.com" });
    await seed({ title: "Só privacidade", description: "Dados: privacy@empresa.com" });
    await seed({ title: "Sem e-mail", description: "Requisitos\n- React e TypeScript" });

    expect(await titles({ contact: "1" })).toEqual(["Com pessoa", "Dev e-mail da empresa"]);
    const all = await listJobs(handle.db, filters({}), FIXTURE_NOW);
    const flags = Object.fromEntries(all.map((job) => [job.title, job.hasContact]));
    expect(flags).toEqual({
      "Dev e-mail da empresa": true,
      "Com pessoa": true,
      "Só noreply": false,
      "Só privacidade": false,
      "Sem e-mail": false,
    });
  });
});

describe("contatos de recrutadores e vagas boas recentes (banco)", () => {
  it("lista só vagas abertas, relevantes e com contato, e conta as boas dos últimos dias", async () => {
    const setScore = async (title: string, score: number, extra = {}) => {
      const job = await seed({ title, description: "Escreva para vagas@empresa.com" });
      await handle.db
        .update(jobs)
        .set({ score, ...extra })
        .where(eq(jobs.id, job.id));
    };
    await setScore("Boa com contato", 70);
    await setScore("Fraca com contato", 30);
    await setScore("Encerrada com contato", 80, { closedAt: FIXTURE_NOW });
    await seed({ title: "Boa sem contato", description: "Requisitos\n- React" });

    const contacts = await listContactJobs(handle.db, 10);
    expect(contacts.map((job) => job.title)).toEqual(["Boa com contato"]);

    expect(await countRecentGoodJobs(handle.db, FIXTURE_NOW, 3)).toBeGreaterThanOrEqual(1);
    expect(
      await countRecentGoodJobs(handle.db, new Date(FIXTURE_NOW.getTime() + 10 * 86_400_000), 3),
    ).toBe(0);
  });
});
