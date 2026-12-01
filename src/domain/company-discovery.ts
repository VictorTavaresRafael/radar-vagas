import type { SourcesConfig } from "@config/sources";

export type BoardKind = "greenhouse" | "lever" | "ashby";

export interface BoardRef {
  readonly kind: BoardKind;
  readonly slug: string;
}

export interface BoardSuggestion extends BoardRef {
  /** Quantas vagas abertas de outras fontes apontam para este board. */
  readonly mentions: number;
  /** Uma das vagas que citam o board, para conferir o contexto. */
  readonly example: { readonly title: string; readonly company: string };
  /** Endpoint público para validar o board antes de incluí-lo em config/sources.ts. */
  readonly checkUrl: string;
}

// Trechos de URL que identificam o board de uma empresa nos três ATS que a coleta já lê.
const PATTERNS: readonly [BoardKind, RegExp][] = [
  [
    "greenhouse",
    /\b(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/(?:embed\/job_board\?for=)?([a-z0-9_-]+)/gi,
  ],
  ["lever", /\bjobs\.(?:eu\.)?lever\.co\/([a-z0-9_.-]+)/gi],
  ["ashby", /\bjobs\.ashbyhq\.com\/([a-z0-9_.%-]+)/gi],
];

const IGNORED_SLUGS = new Set(["embed", "jobs", "job", "api", "v1"]);

export function extractBoardRefs(text: string): BoardRef[] {
  const found = new Map<string, BoardRef>();
  for (const [kind, pattern] of PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      const slug = decodeURIComponent(match[1] ?? "")
        .toLowerCase()
        .replace(/[.]+$/, "");
      if (!slug || IGNORED_SLUGS.has(slug)) continue;
      found.set(`${kind}:${slug}`, { kind, slug });
    }
  }
  return [...found.values()];
}

export function boardCheckUrl(ref: BoardRef): string {
  const slug = encodeURIComponent(ref.slug);
  if (ref.kind === "greenhouse") return `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs`;
  if (ref.kind === "lever") return `https://api.lever.co/v0/postings/${slug}?mode=json`;
  return `https://api.ashbyhq.com/posting-api/job-board/${slug}`;
}

function configuredKeys(config: SourcesConfig): Set<string> {
  return new Set([
    ...config.greenhouse.map((board) => `greenhouse:${board.token.toLowerCase()}`),
    ...config.lever.map((site) => `lever:${site.slug.toLowerCase()}`),
    ...config.ashby.map((board) => `ashby:${board.org.toLowerCase()}`),
  ]);
}

export interface DiscoveryJob {
  readonly title: string;
  readonly company: string;
  readonly text: string;
}

/** Boards citados nas vagas de agregadores e ainda fora de config/sources.ts, mais citados primeiro. */
export function suggestBoards(
  jobs: readonly DiscoveryJob[],
  config: SourcesConfig,
  limit: number,
): BoardSuggestion[] {
  const known = configuredKeys(config);
  const byKey = new Map<string, BoardSuggestion>();
  for (const job of jobs) {
    for (const ref of extractBoardRefs(job.text)) {
      const key = `${ref.kind}:${ref.slug}`;
      if (known.has(key)) continue;
      const current = byKey.get(key);
      byKey.set(key, {
        ...ref,
        mentions: (current?.mentions ?? 0) + 1,
        example: current?.example ?? { title: job.title, company: job.company },
        checkUrl: boardCheckUrl(ref),
      });
    }
  }
  return [...byKey.values()]
    .toSorted((a, b) => b.mentions - a.mentions || a.slug.localeCompare(b.slug))
    .slice(0, limit);
}
