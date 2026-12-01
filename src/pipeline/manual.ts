import type { Db } from "@/db/client";
import { findExistingJob, insertJob } from "@/db/repositories/jobs";
import { type ManualJobInput, manualToNormalized } from "@/domain/manual-job";
import type { LlmClient } from "@/llm/client";
import { scoreJob } from "@/scoring/score";
import type { ScoreContext } from "@/scoring/types";
import { dedupeJobs } from "./dedupe";

export interface ManualJobResult {
  readonly id: string;
  /** false quando a vaga já existia (mesma URL, ou mesma empresa + título de outra fonte). */
  readonly created: boolean;
}

/** Grava a vaga colada à mão pelo mesmo caminho da coleta: dedupe, score e palavras-chave. */
export async function addManualJob(
  db: Db,
  input: ManualJobInput,
  context: ScoreContext,
  llm: LlmClient | null,
): Promise<ManualJobResult> {
  const [job] = dedupeJobs([manualToNormalized(input, context.now)]);
  if (!job) throw new Error("Vaga inválida.");
  const existing = await findExistingJob(db, job);
  if (existing) return { id: existing.id, created: false };
  const row = await insertJob(db, job, await scoreJob(job, context, llm), context.now);
  return { id: row.id, created: true };
}
