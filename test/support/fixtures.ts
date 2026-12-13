import { readFileSync } from "node:fs";
import path from "node:path";
import type { SourcesConfig } from "@config/sources";
import { ashbyUrl } from "@/collectors/ashby";
import { githubIssuesUrl } from "@/collectors/github-issues";
import { greenhouseUrl } from "@/collectors/greenhouse";
import { himalayasUrl } from "@/collectors/himalayas";
import { jobicyUrl } from "@/collectors/jobicy";
import { leverUrl } from "@/collectors/lever";
import { remotiveUrl } from "@/collectors/remotive";
import type { FetchLike } from "@/collectors/types";

/** Instante de referência das fixtures: todas as datas foram escritas em relação a ele. */
export const FIXTURE_NOW = new Date("2026-11-20T12:00:00Z");

/** Subconjunto de `config/sources.ts` que tem fixture gravada em test/fixtures. */
export const FIXTURE_SOURCES: SourcesConfig = {
  greenhouse: [
    { token: "ilia", company: "ília" },
    { token: "platformscience", company: "Platform Science" },
  ],
  lever: [
    { slug: "ciandt", company: "CI&T" },
    { slug: "oowlish", company: "Oowlish" },
  ],
  // Ashby tem fixture própria (ASHBY_FIXTURE_SOURCES) para não mudar as contagens do pipeline.
  ashby: [],
  github: [
    { owner: "frontendbr", repo: "vagas" },
    { owner: "react-brasil", repo: "vagas" },
    { owner: "backend-br", repo: "vagas" },
  ],
  remotive: [{ category: "software-dev", search: "react" }],
  // Jobicy também tem fixture própria (JOBICY_FIXTURE_QUERY), fora das contagens do pipeline.
  jobicy: [],
  himalayas: [],
};

export const ASHBY_FIXTURE_BOARDS = [
  { org: "tako", company: "Tako" },
  { org: "supabase", company: "Supabase" },
] as const;

export const HIMALAYAS_FIXTURE_QUERY = {
  q: "react",
  country: "BR",
  seniority: "Mid-level",
  pages: 1,
} as const;

export const JOBICY_FIXTURE_QUERY = { geo: "brazil", industry: "engineering", count: 50 } as const;

const FIXTURES_DIR = path.join(process.cwd(), "test", "fixtures");

const ROUTES: Record<string, string> = {
  [greenhouseUrl("ilia")]: "greenhouse-ilia.json",
  [greenhouseUrl("platformscience")]: "greenhouse-platformscience.json",
  [leverUrl("ciandt")]: "lever-ciandt.json",
  [leverUrl("oowlish")]: "lever-oowlish.json",
  [githubIssuesUrl({ owner: "frontendbr", repo: "vagas" })]: "github-frontendbr-vagas.json",
  [githubIssuesUrl({ owner: "react-brasil", repo: "vagas" })]: "github-react-brasil-vagas.json",
  [githubIssuesUrl({ owner: "backend-br", repo: "vagas" })]: "github-backend-br-vagas.json",
  [ashbyUrl("tako")]: "ashby-tako.json",
  [ashbyUrl("supabase")]: "ashby-supabase.json",
  [jobicyUrl({ geo: "brazil", industry: "engineering", count: 50 })]: "jobicy-brazil.json",
  [himalayasUrl(HIMALAYAS_FIXTURE_QUERY, 1)]: "himalayas-react-br.json",
  [remotiveUrl({ category: "software-dev", search: "react" })]: "remotive-software-dev-react.json",
};

export function readFixture(file: string): unknown {
  return JSON.parse(readFileSync(path.join(FIXTURES_DIR, file), "utf8"));
}

export interface FixtureFetch extends FetchLike {
  readonly calls: string[];
}

/** `fetch` falso: responde com a fixture da URL e 404 para qualquer outra, sem tocar a rede. */
export function createFixtureFetch(overrides: Record<string, Response> = {}): FixtureFetch {
  const calls: string[] = [];
  const fetchFn = async (input: string): Promise<Response> => {
    calls.push(input);
    const override = overrides[input];
    if (override) return override;
    const file = ROUTES[input];
    if (!file) return new Response("not found", { status: 404 });
    return new Response(JSON.stringify(readFixture(file)), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return Object.assign(fetchFn, { calls });
}
