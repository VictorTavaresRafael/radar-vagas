import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createPgliteDb, type DbHandle } from "@/db/client";
import { getSourceQuality, listDiscoveryJobs } from "@/db/repositories/metrics";
import { jobs } from "@/db/schema";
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

let sequence = 0;

async function seed(overrides: Partial<NormalizedJob>, score: number, extra = {}) {
  sequence += 1;
  const job = await insertTestJob(handle.db, {
    externalId: `q${sequence}`,
    title: `Vaga ${sequence}`,
    ...overrides,
  });
  await handle.db
    .update(jobs)
    .set({ score, ...extra })
    .where(eq(jobs.id, job.id));
}

describe("qualidade por fonte (banco)", () => {
  it("agrupa boards por empresa, agregadores pela fonte, e ignora vagas encerradas", async () => {
    await seed({ source: "lever", company: "Boa" }, 80);
    await seed({ source: "lever", company: "Boa" }, 40);
    await seed({ source: "lever", company: "Fraca" }, 0);
    await seed({ source: "lever", company: "Fraca" }, 30, { area: "fora" });
    await seed({ source: "jobicy", company: "X" }, 72);
    await seed({ source: "jobicy", company: "Y" }, 0);
    await seed({ source: "lever", company: "Boa" }, 90, { closedAt: FIXTURE_NOW });

    const rows = await getSourceQuality(handle.db);
    const byKey = Object.fromEntries(rows.map((row) => [`${row.source}:${row.board ?? "-"}`, row]));

    expect(Object.keys(byKey).sort()).toEqual(["jobicy:-", "lever:Boa", "lever:Fraca"]);
    expect(byKey["lever:Boa"]).toMatchObject({
      total: 2,
      eliminated: 0,
      strong: 1,
      averageScore: 60,
    });
    expect(byKey["lever:Fraca"]).toMatchObject({
      total: 2,
      eliminated: 2,
      strong: 0,
      averageScore: 30,
    });
    expect(byKey["jobicy:-"]).toMatchObject({
      total: 2,
      eliminated: 1,
      strong: 1,
      averageScore: 72,
    });
  });
});

describe("descoberta de empresas (banco)", () => {
  it("lê só vagas abertas de fontes que não são boards e que citam um ATS", async () => {
    await seed({ source: "github", description: "Aplique em https://jobs.lever.co/acme/1" }, 50);
    await seed({ source: "jobicy", description: "Sem link de ATS" }, 50);
    await seed({ source: "lever", description: "https://jobs.lever.co/outra/1" }, 50);
    await seed({ source: "github", description: "https://jobs.ashbyhq.com/fechada/1" }, 50, {
      closedAt: FIXTURE_NOW,
    });
    const rows = await listDiscoveryJobs(handle.db);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.text).toContain("jobs.lever.co/acme");
  });
});
