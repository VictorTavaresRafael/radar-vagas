import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createPgliteDb, type DbHandle } from "@/db/client";
import { closeMissingJobs, getJob } from "@/db/repositories/jobs";
import { manualJobSchema } from "@/domain/manual-job";
import { addManualJob } from "@/pipeline/manual";
import { FIXTURE_NOW } from "../support/fixtures";
import { insertTestJob, makeContext } from "../support/jobs";

let handle: DbHandle;

beforeEach(async () => {
  handle = createPgliteDb();
  await handle.migrate();
});

afterEach(async () => {
  await handle.close();
});

const input = manualJobSchema.parse({
  url: "https://www.linkedin.com/jobs/view/4012345678/",
  company: "Empresa Manual",
  title: "Desenvolvedor Front-end Pleno",
  location: "",
  modality: "remoto",
  description: "Requisitos\n- React, Next.js e TypeScript\n- Testes com Vitest",
});

describe("adicionar vaga à mão (banco)", () => {
  it("grava com score, palavras-chave e fonte manual", async () => {
    const result = await addManualJob(handle.db, input, makeContext(), null);
    expect(result.created).toBe(true);
    const job = await getJob(handle.db, result.id);
    expect(job?.source).toBe("manual");
    expect(job?.score).toBeGreaterThan(0);
    expect(job?.scoreBreakdown.components).toHaveLength(5);
  });

  it("não duplica: mesmo link ou mesma vaga já coletada de outra fonte", async () => {
    const first = await addManualJob(handle.db, input, makeContext(), null);
    const again = await addManualJob(handle.db, input, makeContext(), null);
    expect(again).toEqual({ id: first.id, created: false });

    const collected = await insertTestJob(handle.db, {
      externalId: "gh-1",
      company: "Acme",
      title: "Engenheiro de Software Pleno",
    });
    const pasted = await addManualJob(
      handle.db,
      {
        ...input,
        url: "https://www.linkedin.com/jobs/view/999/",
        company: "Acme",
        title: "Engenheiro de Software Pleno",
      },
      makeContext(),
      null,
    );
    expect(pasted).toEqual({ id: collected.id, created: false });
  });

  it("nunca é marcada como encerrada pela coleta", async () => {
    const { id } = await addManualJob(handle.db, input, makeContext(), null);
    await closeMissingJobs(handle.db, new Date(FIXTURE_NOW.getTime() + 86_400_000));
    expect((await getJob(handle.db, id))?.closedAt).toBeNull();
  });
});
