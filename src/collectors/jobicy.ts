import type { JobicyQuery } from "@config/sources";
import { z } from "zod";
import type { NormalizedJob } from "@/domain/job";
import { parseDate } from "@/lib/dates";
import { htmlToText } from "@/lib/text";
import { inferContract, inferSeniority, parseSalary } from "./infer";
import { type Collector, type CollectorDeps, getJson, parseItems } from "./types";

export const jobicyJobSchema = z.object({
  id: z.number(),
  url: z.url(),
  jobTitle: z.string().min(1),
  companyName: z.string().min(1),
  jobGeo: z.string().default(""),
  jobType: z.array(z.string()).default([]),
  jobLevel: z.string().nullish(),
  jobDescription: z.string().default(""),
  jobExcerpt: z.string().default(""),
  pubDate: z.string().nullish(),
});

export type JobicyJob = z.infer<typeof jobicyJobSchema>;

const envelopeSchema = z.object({ jobs: z.array(z.unknown()).default([]) });

/** Endpoint unificado (o /api/v2/remote-jobs está marcado como legado pela Jobicy). */
export function jobicyUrl(query: JobicyQuery): string {
  const params = new URLSearchParams({
    geo: query.geo,
    industry: query.industry,
    count: String(query.count),
  });
  if (query.tag) params.set("tag", query.tag);
  return `https://jobicy.com/api/jobs?${params}`;
}

export function normalizeJobicyJob(raw: JobicyJob): NormalizedJob {
  const description = htmlToText(raw.jobDescription) || raw.jobExcerpt.trim();
  const salary = parseSalary(description);
  return {
    source: "jobicy",
    externalId: String(raw.id),
    company: raw.companyName.trim(),
    title: raw.jobTitle.trim(),
    // Os termos da Jobicy pedem que a candidatura leve à URL do próprio feed.
    url: raw.url,
    location: raw.jobGeo.replace(/\s*,\s*/g, ", ").trim() || null,
    // A Jobicy só publica vagas remotas.
    modality: "remoto",
    seniority: inferSeniority(raw.jobTitle, raw.jobLevel ?? ""),
    contract: inferContract(raw.jobType.join(" "), raw.jobTitle, description),
    salaryMin: salary?.min ?? null,
    salaryMax: salary?.max ?? null,
    currency: salary?.currency ?? null,
    description,
    postedAt: parseDate(raw.pubDate),
  };
}

export function createJobicyCollector(
  query: JobicyQuery,
  deps: CollectorDeps,
): Collector<JobicyJob> {
  const id = `jobicy:${query.geo}${query.tag ? `:${query.tag}` : ""}`;
  return {
    id,
    source: "jobicy",
    async fetchJobs() {
      const body = envelopeSchema.parse(await getJson(deps.fetch, jobicyUrl(query)));
      return parseItems(body.jobs, jobicyJobSchema, id, deps.warn);
    },
    normalize: normalizeJobicyJob,
  };
}
