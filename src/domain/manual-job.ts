import { createHash } from "node:crypto";
import { z } from "zod";
import { inferContract, inferModality, inferSeniority, parseSalary } from "@/collectors/infer";
import { MODALITIES, type NormalizedJob } from "./job";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null);

/** Formulário de /vagas/nova: a vaga que você viu (LinkedIn, indicação…) e colou aqui. */
export const manualJobSchema = z.object({
  url: z
    .string()
    .trim()
    .max(2000)
    .pipe(z.url({ protocol: /^https?$/, error: "Informe o link da vaga (http ou https)." })),
  company: z.string().trim().min(1, "Informe a empresa.").max(200),
  title: z.string().trim().min(1, "Informe o título.").max(300),
  location: optionalText(200),
  modality: z.union([z.literal(""), z.enum(MODALITIES)]).transform((value) => value || null),
  description: z
    .string()
    .trim()
    .min(
      30,
      "Cole a descrição da vaga (ao menos algumas linhas): é dela que saem score e palavras-chave.",
    )
    .max(50_000),
});

export type ManualJobInput = z.infer<typeof manualJobSchema>;

// Parâmetros de rastreio mudam a cada clique e não identificam a vaga.
const TRACKING_PARAMS = /^(utm_|trk|ref|refId|trackingId|eBP|originalSubdomain)/i;

export function canonicalUrl(raw: string): string {
  const url = new URL(raw);
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING_PARAMS.test(key)) url.searchParams.delete(key);
  }
  return url.toString();
}

export function manualToNormalized(input: ManualJobInput, now: Date): NormalizedJob {
  const url = canonicalUrl(input.url);
  const salary = parseSalary(input.description);
  return {
    source: "manual",
    externalId: createHash("sha256").update(url).digest("hex").slice(0, 24),
    company: input.company,
    title: input.title,
    url,
    location: input.location,
    modality:
      input.modality ?? inferModality(`${input.title} ${input.location ?? ""}`, input.description),
    seniority: inferSeniority(input.title),
    contract: inferContract(input.title, input.description),
    salaryMin: salary?.min ?? null,
    salaryMax: salary?.max ?? null,
    currency: salary?.currency ?? null,
    description: input.description,
    postedAt: now,
  };
}

export interface TitleSuggestion {
  readonly title: string;
  readonly company: string;
}

/**
 * Sugere título e empresa a partir do título da aba enviado pelo favorito. O LinkedIn usa
 * "Cargo | Empresa | LinkedIn"; outros sites, "Cargo - Empresa". Na dúvida, só o título.
 */
export function suggestFromPageTitle(pageTitle: string): TitleSuggestion {
  const clean = pageTitle.replace(/^\(\d+\)\s*/, "").trim();
  const parts = clean
    .split(/\s+[|–—]\s+/)
    .map((part) => part.trim())
    .filter((part) => part && !/^linkedin$/i.test(part));
  if (parts.length >= 2) return { title: parts[0] ?? "", company: parts[1] ?? "" };
  return { title: clean, company: "" };
}
