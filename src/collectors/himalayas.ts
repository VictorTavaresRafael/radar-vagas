import type { HimalayasQuery } from "@config/sources";
import { z } from "zod";
import type { Contract, Currency, NormalizedJob, Seniority } from "@/domain/job";
import { htmlToText } from "@/lib/text";
import { inferContract, inferSeniority, parseSalary, type SalaryRange } from "./infer";
import { type Collector, type CollectorDeps, getJson, parseItems } from "./types";

export const himalayasJobSchema = z.object({
  title: z.string().min(1),
  companyName: z.string().min(1),
  guid: z.string().min(1),
  applicationLink: z.url(),
  employmentType: z.string().nullish(),
  seniority: z.array(z.string()).default([]),
  locationRestrictions: z.array(z.string()).default([]),
  minSalary: z.number().nullish(),
  maxSalary: z.number().nullish(),
  currency: z.string().nullish(),
  salaryPeriod: z.string().nullish(),
  /** Segundos desde 1970. */
  pubDate: z.number().nullish(),
  description: z.string().default(""),
});

export type HimalayasJob = z.infer<typeof himalayasJobSchema>;

const envelopeSchema = z.object({ jobs: z.array(z.unknown()).default([]) });

/** A busca devolve 20 vagas por página. */
const PAGE_SIZE = 20;

export function himalayasUrl(query: HimalayasQuery, page: number): string {
  const params = new URLSearchParams({ q: query.q, country: query.country, sort: "recent" });
  if (query.seniority) params.set("seniority", query.seniority);
  if (page > 1) params.set("page", String(page));
  return `https://himalayas.app/jobs/api/search?${params}`;
}

const SENIORITY: Record<string, Seniority> = {
  "entry-level": "junior",
  junior: "junior",
  "mid-level": "pleno",
  senior: "senior",
};

// "Mid-level" e "Senior" juntos é uma faixa: pleno atende.
function himalayasSeniority(raw: HimalayasJob): Seniority | null {
  const levels = raw.seniority.map((label) => SENIORITY[label.toLowerCase()]);
  if (levels.includes("pleno")) return "pleno";
  return levels.find(Boolean) ?? inferSeniority(raw.title);
}

/** Faixa estruturada em valor mensal; hora não é comparável e só BRL e USD entram na conta. */
function himalayasSalary(raw: HimalayasJob): SalaryRange | null {
  const currency = raw.currency as Currency | null | undefined;
  if (!raw.minSalary || (currency !== "BRL" && currency !== "USD")) return null;
  const divisor = raw.salaryPeriod === "annual" ? 12 : raw.salaryPeriod === "monthly" ? 1 : null;
  if (divisor === null) return null;
  const max = raw.maxSalary ?? raw.minSalary;
  return { min: Math.round(raw.minSalary / divisor), max: Math.round(max / divisor), currency };
}

// Alguns anunciantes escrevem "# Cargo" ou "#117 - Cargo": o marcador não faz parte do título.
function cleanTitle(title: string): string {
  return title.replace(/^#\s*\d*\s*[-–:]?\s*/, "").trim();
}

export function normalizeHimalayasJob(raw: HimalayasJob): NormalizedJob {
  const description = htmlToText(raw.description);
  const salary = himalayasSalary(raw) ?? parseSalary(description);
  const title = cleanTitle(raw.title);
  const contract: Contract | null =
    raw.employmentType === "Contractor"
      ? "contractor"
      : inferContract(raw.employmentType ?? "", title, description);
  return {
    source: "himalayas",
    externalId: raw.guid,
    company: raw.companyName.trim(),
    title,
    // Termos da Himalayas: a candidatura passa sempre pelo `applicationLink`, e a fonte é creditada.
    url: raw.applicationLink,
    // Sem restrição de país, a vaga é aberta a qualquer lugar.
    location:
      raw.locationRestrictions.length > 0 ? raw.locationRestrictions.join(", ") : "Worldwide",
    modality: "remoto",
    seniority: himalayasSeniority(raw),
    contract,
    salaryMin: salary?.min ?? null,
    salaryMax: salary?.max ?? null,
    currency: salary?.currency ?? null,
    description,
    postedAt: raw.pubDate ? new Date(raw.pubDate * 1000) : null,
  };
}

export function createHimalayasCollector(
  query: HimalayasQuery,
  deps: CollectorDeps,
): Collector<HimalayasJob> {
  const id = `himalayas:${query.q}`;
  return {
    id,
    source: "himalayas",
    async fetchJobs() {
      const jobs: HimalayasJob[] = [];
      // Em sequência: a API pública compartilha um limite de chamadas entre todos os usuários.
      for (let page = 1; page <= query.pages; page += 1) {
        const body = envelopeSchema.parse(await getJson(deps.fetch, himalayasUrl(query, page)));
        jobs.push(...parseItems(body.jobs, himalayasJobSchema, id, deps.warn));
        if (body.jobs.length < PAGE_SIZE) break;
      }
      return jobs;
    },
    normalize: normalizeHimalayasJob,
  };
}
