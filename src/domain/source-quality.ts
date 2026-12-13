import { scoring } from "@config/scoring";
import type { SourceId } from "./job";

/** Fontes com uma lista por empresa (board): a qualidade é medida por empresa. */
export const BOARD_SOURCES: readonly SourceId[] = ["greenhouse", "lever", "ashby"];

export interface SourceQualityRow {
  readonly source: SourceId;
  /** Empresa do board (Greenhouse, Lever, Ashby); null nas fontes de busca e agregadores. */
  readonly board: string | null;
  readonly total: number;
  readonly eliminated: number;
  /** Vagas que aparecem na lista por padrão (score >= `scoring.listMinScore`). */
  readonly relevant: number;
  readonly strong: number;
  readonly averageScore: number | null;
}

export interface SourceQuality extends SourceQualityRow {
  readonly eliminatedShare: number;
  readonly noisy: boolean;
}

/** Marca como ruído a fonte que só traz vaga eliminada e nenhuma forte. */
export function rateSources(rows: readonly SourceQualityRow[]): SourceQuality[] {
  const { minJobs, noiseShare } = scoring.sourceQuality;
  return rows
    .map((row) => {
      const eliminatedShare = row.total === 0 ? 0 : row.eliminated / row.total;
      const noisy = row.total >= minJobs && row.strong === 0 && eliminatedShare > noiseShare;
      return { ...row, eliminatedShare, noisy };
    })
    .toSorted((a, b) => b.strong - a.strong || a.eliminatedShare - b.eliminatedShare);
}
