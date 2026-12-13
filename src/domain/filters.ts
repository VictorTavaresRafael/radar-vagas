import { scoring } from "@config/scoring";
import { z } from "zod";
import { MODALITIES, SOURCES } from "./job";
import { REGIONS } from "./region";
import { JOB_STATUSES } from "./status";

export const ALL_STATUSES = "todas";
/** Janelas do filtro por data de publicação, em dias. */
export const POSTED_WITHIN_DAYS = [1, 3, 7, 14, 30] as const;
/** Tudo menos Brasil: o "mundo" do filtro de região. */
export const ABROAD = "exterior";

const firstValue = (value: unknown): unknown => (Array.isArray(value) ? value[0] : value);
const emptyToUndefined = (value: unknown): unknown => {
  const first = firstValue(value);
  return first === "" ? undefined : first;
};

/**
 * Filtros da listagem vindos da query string. Valores inválidos viram "sem filtro"
 * em vez de erro, porque a URL é editável à mão.
 */
export const jobFiltersSchema = z.object({
  minScore: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number()
      .int()
      .min(0)
      .max(100)
      .catch(scoring.listMinScore)
      .default(scoring.listMinScore),
  ),
  /** "score" (padrão) ou "recentes": primeiro as coletadas por último. */
  sort: z.preprocess(
    emptyToUndefined,
    z.enum(["score", "recentes"]).catch("score").default("score"),
  ),
  /** Inclui vagas que não aparecem mais na fonte (provavelmente encerradas). */
  closed: z.preprocess(
    (value) => firstValue(value) === "1",
    z.boolean().catch(false).default(false),
  ),
  source: z.preprocess(emptyToUndefined, z.enum(SOURCES).optional().catch(undefined)),
  modality: z.preprocess(emptyToUndefined, z.enum(MODALITIES).optional().catch(undefined)),
  status: z.preprocess(
    emptyToUndefined,
    z
      .enum([...JOB_STATUSES, ALL_STATUSES])
      .optional()
      .catch(undefined),
  ),
  q: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional().catch(undefined)),
  region: z.preprocess(
    emptyToUndefined,
    z
      .enum([...REGIONS, ABROAD])
      .optional()
      .catch(undefined),
  ),
  /** Salário mínimo mensal em reais definido por você; vagas em reais abaixo dele saem. */
  minSalary: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(0).max(1_000_000).optional().catch(undefined),
  ),
  /** Publicadas nos últimos N dias (data da vaga; na falta dela, a da primeira coleta). */
  days: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number()
      .int()
      .refine((value) => (POSTED_WITHIN_DAYS as readonly number[]).includes(value))
      .optional()
      .catch(undefined),
  ),
  /** Só vagas que trazem um e-mail de contato na descrição. */
  contact: z.preprocess(
    (value) => firstValue(value) === "1",
    z.boolean().catch(false).default(false),
  ),
  page: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(1000).catch(1).default(1),
  ),
});

/** Vagas por página na listagem. */
export const PAGE_SIZE = 50;

/** Query string dos filtros ativos, para links de paginação que preservam a busca. */
export function filtersToQuery(filters: JobFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.minScore !== scoring.listMinScore) params.set("minScore", String(filters.minScore));
  if (filters.sort !== "score") params.set("sort", filters.sort);
  if (filters.closed) params.set("closed", "1");
  if (filters.source) params.set("source", filters.source);
  if (filters.modality) params.set("modality", filters.modality);
  if (filters.status) params.set("status", filters.status);
  if (filters.region) params.set("region", filters.region);
  if (filters.minSalary) params.set("minSalary", String(filters.minSalary));
  if (filters.days) params.set("days", String(filters.days));
  if (filters.contact) params.set("contact", "1");
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `?${query}` : "";
}

export type JobFilters = z.infer<typeof jobFiltersSchema>;

export function parseJobFilters(params: Record<string, string | string[] | undefined>): JobFilters {
  return jobFiltersSchema.parse(params);
}
