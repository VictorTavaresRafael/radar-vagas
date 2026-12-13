import { scoring } from "@config/scoring";
import { SOURCE_LABELS } from "@/domain/job";
import { formatPercent } from "@/domain/metrics";
import type { SourceQuality } from "@/domain/source-quality";

export function SourceQualityTable({ rows }: { rows: readonly SourceQuality[] }) {
  if (rows.length === 0) return <p className="text-sm text-zinc-500">Nenhuma vaga aberta ainda.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[36rem] text-left text-sm tabular-nums">
        <thead className="text-zinc-500">
          <tr>
            <th className="py-1 font-medium">Fonte</th>
            <th className="py-1 text-right font-medium">Abertas</th>
            <th className="py-1 text-right font-medium">Eliminadas</th>
            <th className="py-1 text-right font-medium">Relevantes (≥ {scoring.listMinScore})</th>
            <th className="py-1 text-right font-medium">
              Fortes (≥ {scoring.sourceQuality.strongScore})
            </th>
            <th className="py-1 text-right font-medium">Score médio</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={`${row.source}:${row.board ?? ""}`}
              className="border-t border-zinc-100 dark:border-zinc-800"
            >
              <td className="py-1.5">
                {SOURCE_LABELS[row.source]}
                {row.board ? ` · ${row.board}` : ""}
                {row.noisy && (
                  <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                    ruído
                  </span>
                )}
              </td>
              <td className="py-1.5 text-right">{row.total}</td>
              <td className="py-1.5 text-right">
                {row.eliminated}{" "}
                <span className="text-xs text-zinc-500">
                  ({formatPercent(row.eliminatedShare)})
                </span>
              </td>
              <td className="py-1.5 text-right">{row.relevant}</td>
              <td className="py-1.5 text-right">{row.strong}</td>
              <td className="py-1.5 text-right">{row.averageScore ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
