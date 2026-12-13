/**
 * Empresas e repositórios monitorados. Para acompanhar uma nova empresa, basta
 * acrescentar o token do board (Greenhouse), o slug (Lever) ou a organização (Ashby) aqui.
 */

import type { SourceId } from "@/domain/job";

export interface GreenhouseBoard {
  /** Token do board: o trecho após boards.greenhouse.io/ na página de vagas da empresa. */
  readonly token: string;
  readonly company: string;
}

export interface LeverSite {
  /** Slug da empresa: o trecho após jobs.lever.co/ na página de vagas. */
  readonly slug: string;
  readonly company: string;
}

export interface AshbyBoard {
  /** Organização: o trecho após jobs.ashbyhq.com/ na página de vagas. */
  readonly org: string;
  readonly company: string;
}

export interface GithubRepo {
  readonly owner: string;
  readonly repo: string;
}

export interface RemotiveQuery {
  readonly category: string;
  readonly search: string;
}

export interface JobicyQuery {
  /** Região aceita pela API: brazil, latam, usa… */
  readonly geo: string;
  readonly industry: string;
  /** Palavra-chave da API (react, node, typescript...): só chegam vagas que a citam. */
  readonly tag?: string;
  readonly count: number;
}

export interface HimalayasQuery {
  /** Palavra-chave da busca (título e descrição). */
  readonly q: string;
  /** País com vaga aberta a quem mora lá, em ISO 3166-1 alpha-2 (BR = Brasil). */
  readonly country: string;
  /** Nível pedido à API: Entry-level, Mid-level, Senior... */
  readonly seniority?: string;
  /** Páginas de 20 vagas, da mais recente para a mais antiga. */
  readonly pages: number;
}

export interface SourcesConfig {
  readonly greenhouse: readonly GreenhouseBoard[];
  readonly lever: readonly LeverSite[];
  readonly ashby: readonly AshbyBoard[];
  readonly github: readonly GithubRepo[];
  readonly remotive: readonly RemotiveQuery[];
  readonly jobicy: readonly JobicyQuery[];
  readonly himalayas: readonly HimalayasQuery[];
}

/**
 * Fontes tiradas em 13/12/2026 por não entregar nenhuma vaga com score >= 50 (rendimento do
 * log da coleta). Todas são recrutamento global sem foco no Brasil, cobertas hoje pela Himalayas
 * com filtro de país e nível. Para voltar com uma, acrescente o token na lista da ATS:
 * greenhouse `gitlab` (207 vagas), `nortal` (26), `launchpadtechnologiesinc` (8);
 * lever `toptal` (22), `bluelightconsulting` (15); ashby `oyster` (11).
 */
export const sources: SourcesConfig = {
  greenhouse: [
    { token: "ilia", company: "ília" },
    { token: "platformscience", company: "Platform Science" },
    { token: "vtex", company: "VTEX" },
    { token: "quintoandar", company: "QuintoAndar" },
    { token: "gympass", company: "Wellhub" },
    { token: "jusbrasil", company: "Jusbrasil" },
    { token: "stone", company: "Stone" },
    { token: "inter", company: "Inter" },
    { token: "vercel", company: "Vercel" },
  ],
  lever: [
    { slug: "ciandt", company: "CI&T" },
    { slug: "oowlish", company: "Oowlish" },
    { slug: "kavak", company: "Kavak" },
  ],
  // Validadas com chamada real em 01/12/2026: têm vagas abertas no Brasil ou na LatAm.
  ashby: [
    { org: "nubank", company: "Nubank" },
    { org: "supabase", company: "Supabase" },
    { org: "tako", company: "Tako" },
    { org: "resend", company: "Resend" },
  ],
  github: [
    { owner: "frontendbr", repo: "vagas" },
    { owner: "react-brasil", repo: "vagas" },
    { owner: "backend-br", repo: "vagas" },
  ],
  // Os termos da Remotive limitam a ~4 chamadas/dia: veja `callIntervalHours` abaixo, que a limita a 2 ou 3.
  remotive: [{ category: "software-dev", search: "react" }],
  // Vagas remotas abertas ao Brasil e à LatAm, buscadas por tecnologia (validado em 13/12/2026:
  // brazil+react 12 vagas, latam+react 24, brazil+node 4; sem a tag, 46 de 50 eram de outra área).
  // Os termos pedem crédito com link e candidatura pela URL do feed, o que o painel já faz.
  jobicy: [
    { geo: "brazil", industry: "engineering", tag: "react", count: 50 },
    { geo: "brazil", industry: "engineering", tag: "node", count: 50 },
    { geo: "brazil", industry: "engineering", tag: "typescript", count: 50 },
    { geo: "latam", industry: "engineering", tag: "react", count: 50 },
    { geo: "latam", industry: "engineering", tag: "node", count: 50 },
  ],
  // Vagas remotas abertas a quem mora no Brasil, nível pleno, já filtradas pela API (validado
  // em 13/12/2026: 514 para react, 136 para node, 311 para qa). Os termos pedem crédito com link
  // para himalayas.app e candidatura pelo `applicationLink`, o que o painel já faz.
  himalayas: [
    { q: "react", country: "BR", seniority: "Mid-level", pages: 2 },
    { q: "node", country: "BR", seniority: "Mid-level", pages: 2 },
    { q: "typescript", country: "BR", seniority: "Mid-level", pages: 2 },
    { q: "qa", country: "BR", seniority: "Mid-level", pages: 1 },
  ],
};

/**
 * Intervalo mínimo, em horas, entre duas chamadas à mesma fonte. Os termos da Remotive pedem
 * poucas chamadas por dia, e as APIs públicas da Jobicy e da Himalayas dividem um limite entre
 * todos os usuários. A coleta roda 4 vezes por dia; estas fontes entram em 2 ou 3 delas.
 */
export const callIntervalHours: Partial<Record<SourceId, number>> = {
  remotive: 6,
  jobicy: 6,
  himalayas: 6,
};
