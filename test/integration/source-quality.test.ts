import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createPgliteDb, type DbHandle } from "@/db/client";
import { getSourceQuality } from "@/db/repositories/metrics";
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
