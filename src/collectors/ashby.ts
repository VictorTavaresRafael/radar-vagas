import type { AshbyBoard } from "@config/sources";
import { z } from "zod";
import type { Modality, NormalizedJob } from "@/domain/job";
import { parseDate } from "@/lib/dates";
import {
  inferContract,
  inferModality,
  inferSeniority,
  parseSalary,
  type SalaryRange,
} from "./infer";
import { type Collector, type CollectorDeps, getJson, parseItems } from "./types";

const salaryComponentSchema = z.object({
  compensationType: z.string(),
  interval: z.string().nullish(),
  currencyCode: z.string().nullish(),
  minValue: z.number().nullish(),
  maxValue: z.number().nullish(),
});

export const ashbyJobSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  location: z.string().default(""),
  secondaryLocations: z.array(z.object({ location: z.string() })).default([]),
  employmentType: z.string().nullish(),
  workplaceType: z.string().nullish(),
  isRemote: z.boolean().nullish(),
  isListed: z.boolean().default(true),
  publishedAt: z.string().nullish(),
  jobUrl: z.url(),
  descriptionPlain: z.string().default(""),
  address: z
    .object({ postalAddress: z.object({ addressCountry: z.string().nullish() }).nullish() })
    .nullish(),
  compensation: z
    .object({ summaryComponents: z.array(salaryComponentSchema).default([]) })
    .nullish(),
});

export type AshbyJob = z.infer<typeof ashbyJobSchema>;

const envelopeSchema = z.object({ jobs: z.array(z.unknown()) });

export function ashbyUrl(org: string): string {
  return `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(org)}?includeCompensation=true`;
}

const WORKPLACE: Record<string, Modality> = {
  Remote: "remoto",
  Hybrid: "hibrido",
  OnSite: "presencial",
};

/** Faixa estruturada do Ashby em valor mensal; só salário em BRL ou USD é comparável. */
function ashbySalary(job: AshbyJob): SalaryRange | null {
  const salary = job.compensation?.summaryComponents.find(
    (component) => component.compensationType === "Salary",
  );
  const currency = salary?.currencyCode;
  if (!salary?.minValue || (currency !== "BRL" && currency !== "USD")) return null;
  const interval = salary.interval ?? "";
  if (!/YEAR|MONTH/.test(interval)) return null;
  const divisor = interval.includes("YEAR") ? 12 : 1;
  const max = salary.maxValue ?? salary.minValue;
  return { min: Math.round(salary.minValue / divisor), max: Math.round(max / divisor), currency };
}

function ashbyLocation(job: AshbyJob): string | null {
  const country = job.address?.postalAddress?.addressCountry?.trim();
  const places = [job.location, ...job.secondaryLocations.map((item) => item.location)]
    .map((place) => place.trim())
    .filter(Boolean);
  if (country && !places.some((place) => place.includes(country))) places.push(country);
  return places.length > 0 ? places.join(" / ") : null;
}

export function normalizeAshbyJob(raw: AshbyJob, board: AshbyBoard): NormalizedJob {
  const description = raw.descriptionPlain.trim();
  const location = ashbyLocation(raw);
  const salary = ashbySalary(raw) ?? parseSalary(description);
  return {
    source: "ashby",
    externalId: raw.id,
    company: board.company,
    title: raw.title.trim(),
    url: raw.jobUrl,
    location,
    modality:
      WORKPLACE[raw.workplaceType ?? ""] ??
      (raw.isRemote ? "remoto" : inferModality(`${raw.title} ${location ?? ""}`, description)),
    seniority: inferSeniority(raw.title),
    contract: inferContract(raw.employmentType ?? "", raw.title, description),
    salaryMin: salary?.min ?? null,
    salaryMax: salary?.max ?? null,
    currency: salary?.currency ?? null,
    description,
    postedAt: parseDate(raw.publishedAt),
  };
}

export function createAshbyCollector(board: AshbyBoard, deps: CollectorDeps): Collector<AshbyJob> {
  const id = `ashby:${board.org}`;
  return {
    id,
    source: "ashby",
    async fetchJobs() {
      const body = envelopeSchema.parse(await getJson(deps.fetch, ashbyUrl(board.org)));
      const jobs = parseItems(body.jobs, ashbyJobSchema, id, deps.warn);
      return jobs.filter((job) => job.isListed);
    },
    normalize: (raw) => normalizeAshbyJob(raw, board),
  };
}
