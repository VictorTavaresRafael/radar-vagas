import { scoring } from "@config/scoring";
import { and, count, countDistinct, gte, inArray, or, sql } from "drizzle-orm";
import type { DiscoveryJob } from "@/domain/company-discovery";
import {
  buildFunnel,
  type DayCount,
  type FunnelStep,
  fillDays,
  responseRate,
} from "@/domain/metrics";
import { BOARD_SOURCES, rateSources, type SourceQuality } from "@/domain/source-quality";
import type { JobStatus } from "@/domain/status";
import type { Db } from "../client";
import { applications, events, jobs } from "../schema";

export interface SearchMetrics {
  readonly newJobsPerDay: DayCount[];
  readonly funnel: FunnelStep[];
  readonly applications: number;
  readonly responded: number;
  readonly responseRate: number | null;
}

async function newJobsPerDay(db: Db, now: Date, days: number): Promise<DayCount[]> {
  const since = new Date(now.getTime() - days * 86_400_000);
  const day = sql<string>`to_char(${jobs.firstSeenAt} at time zone 'America/Sao_Paulo', 'YYYY-MM-DD')`;
  const rows = await db
    .select({ day, count: count() })
    .from(jobs)
    .where(gte(jobs.firstSeenAt, since))
    .groupBy(day);
  return fillDays(rows, now, days);
}

/** Vagas que já passaram por algum destes status: o atual ou qualquer evento de troca. */
async function reached(db: Db, statuses: readonly JobStatus[]): Promise<number> {
  const viaEvents = db
    .select({ jobId: events.jobId })
    .from(events)
    .where(
      and(sql`${events.type} = 'status'`, inArray(sql`${events.payload}->>'to'`, [...statuses])),
    );
  const [row] = await db
    .select({ total: countDistinct(jobs.id) })
    .from(jobs)
    .where(or(inArray(jobs.status, [...statuses]), inArray(jobs.id, viaEvents)));
  return row?.total ?? 0;
}

async function total(db: Db): Promise<number> {
  const [row] = await db.select({ total: count() }).from(jobs);
  return row?.total ?? 0;
}

async function applicationCount(db: Db): Promise<number> {
  // A candidatura nasce ao chegar em "candidatado" e nunca é apagada, então ela é o registro do funil.
  const [row] = await db.select({ total: count() }).from(applications);
  return row?.total ?? 0;
}

export async function getSearchMetrics(db: Db, now: Date, days = 30): Promise<SearchMetrics> {
  // Em sequência de propósito: na Vercel há uma conexão só, pelo pooler de transações do
  // Supabase, e consultas simultâneas nela travavam a página até o timeout de 300 s.
  const perDay = await newJobsPerDay(db, now, days);
  const nova = await total(db);
  const candidatado = await applicationCount(db);
  const entrevista = await reached(db, ["entrevista", "oferta"]);
  const oferta = await reached(db, ["oferta"]);
  const responded = await reached(db, ["entrevista", "oferta", "recusado"]);
  return {
    newJobsPerDay: perDay,
    funnel: buildFunnel({ nova, candidatado, entrevista, oferta }),
    applications: candidatado,
    responded,
    responseRate: responseRate(candidatado, responded),
  };
}

/**
 * Quanto cada fonte (ou board de empresa) entrega: vagas abertas, eliminadas por filtro ou
 * fora de tecnologia, fortes (score alto) e score médio das que passaram nos filtros.
 */
export async function getSourceQuality(db: Db): Promise<SourceQuality[]> {
  // Literais fixos (não parâmetros): o Postgres só aceita o mesmo CASE no SELECT e no GROUP BY
  // se as duas expressões forem idênticas, e parâmetros numerados as tornam diferentes.
  const boardList = BOARD_SOURCES.map((source) => `'${source}'`).join(", ");
  const board = sql<
    string | null
  >`case when ${jobs.source} in (${sql.raw(boardList)}) then ${jobs.company} end`;
  const eliminated = sql<number>`count(*) filter (where ${jobs.score} = 0 or ${jobs.area} = 'fora')`;
  const relevant = sql<number>`count(*) filter (where ${jobs.score} >= ${sql.raw(String(scoring.listMinScore))})`;
  const strong = sql<number>`count(*) filter (where ${jobs.score} >= ${sql.raw(String(scoring.sourceQuality.strongScore))})`;
  const average = sql<string | null>`round(avg(${jobs.score}) filter (where ${jobs.score} > 0))`;
  const rows = await db
    .select({
      source: jobs.source,
      board,
      total: count(),
      eliminated,
      relevant,
      strong,
      averageScore: average,
    })
    .from(jobs)
    .where(sql`${jobs.closedAt} is null`)
    .groupBy(jobs.source, board);
  return rateSources(
    rows.map((row) => ({
      source: row.source,
      board: row.board,
      total: Number(row.total),
      eliminated: Number(row.eliminated),
      relevant: Number(row.relevant),
      strong: Number(row.strong),
      averageScore: row.averageScore === null ? null : Number(row.averageScore),
    })),
  );
}

/**
 * Vagas abertas de fontes que não são boards (GitHub, agregadores, manuais) e que citam um
 * link de Greenhouse, Lever ou Ashby: matéria-prima da sugestão de empresas.
 */
export async function listDiscoveryJobs(db: Db): Promise<DiscoveryJob[]> {
  const boardList = BOARD_SOURCES.map((source) => `'${source}'`).join(", ");
  const rows = await db
    .select({
      title: jobs.title,
      company: jobs.company,
      url: jobs.url,
      altUrls: jobs.altUrls,
      description: jobs.description,
    })
    .from(jobs)
    .where(
      sql`${jobs.closedAt} is null and ${jobs.source} not in (${sql.raw(boardList)}) and (${jobs.description} || ' ' || ${jobs.url} || ' ' || ${jobs.altUrls}::text) ~* '(greenhouse\.io|lever\.co|ashbyhq\.com)'`,
    );
  return rows.map((row) => ({
    title: row.title,
    company: row.company,
    text: [row.url, ...row.altUrls, row.description].join(" "),
  }));
}
