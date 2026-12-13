import { SOURCE_LABELS } from "@/domain/job";
import type { SourceQuality } from "@/domain/source-quality";
import type { ScoreBreakdown } from "@/scoring/types";

export interface TopJob {
  readonly score: number;
  readonly title: string;
  readonly company: string;
  readonly url: string;
  readonly breakdown: ScoreBreakdown;
}

/** Motivo da nota em uma linha: eliminação, ou cada componente com seus pontos. */
export function scoreReason(breakdown: ScoreBreakdown): string {
  if (breakdown.eliminations.length > 0) {
    return `eliminada: ${breakdown.eliminations.map((item) => item.reason).join("; ")}`;
  }
  const parts = breakdown.components.map(
    (component) => `${component.label} ${component.points}/${component.max} (${component.reason})`,
  );
  if (breakdown.llm) parts.push(`LLM ${breakdown.llm.score}: ${breakdown.llm.justification}`);
  return parts.join(" · ");
}

export function topJobs(jobs: readonly TopJob[], limit: number): TopJob[] {
  return jobs.toSorted((a, b) => b.score - a.score).slice(0, limit);
}

export function formatTopJobs(jobs: readonly TopJob[]): string[] {
  if (jobs.length === 0) return ["Nenhuma vaga nova nesta coleta."];
  return [
    `Top ${jobs.length} vagas novas por score:`,
    ...jobs.flatMap((job, index) => [
      `${String(index + 1).padStart(2)}. [${job.score}] ${job.company} — ${job.title}`,
      `    ${scoreReason(job.breakdown)}`,
      `    ${job.url}`,
    ]),
  ];
}

/**
 * Rendimento de cada fonte depois da coleta: quantas vagas abertas ela tem no banco e
 * quantas valem abrir. É o número que decide quais fontes ficam em config/sources.ts.
 */
export function formatSourceYield(rows: readonly SourceQuality[]): string[] {
  if (rows.length === 0) return [];
  const byRelevance = rows.toSorted((a, b) => b.relevant - a.relevant || b.total - a.total);
  return [
    "Rendimento por fonte (abertas · relevantes · fortes · eliminadas):",
    ...byRelevance.map((row) => {
      const name = `${SOURCE_LABELS[row.source]}${row.board ? ` · ${row.board}` : ""}`;
      const flag = row.noisy ? "  ← ruído" : "";
      return `  ${name.padEnd(34)} ${String(row.total).padStart(4)} · ${String(row.relevant).padStart(3)} · ${String(row.strong).padStart(3)} · ${String(row.eliminated).padStart(4)}${flag}`;
    }),
  ];
}
