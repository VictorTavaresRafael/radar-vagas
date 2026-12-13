import type { SourcesConfig } from "@config/sources";
import { describe, expect, it } from "vitest";
import { boardCheckUrl, extractBoardRefs, suggestBoards } from "@/domain/company-discovery";

const config: SourcesConfig = {
  greenhouse: [{ token: "ilia", company: "ília" }],
  lever: [{ slug: "ciandt", company: "CI&T" }],
  ashby: [{ org: "nubank", company: "Nubank" }],
  github: [],
  remotive: [],
  jobicy: [],
  himalayas: [],
};

describe("descoberta de empresas", () => {
  it("reconhece links de Greenhouse, Lever e Ashby, inclusive variações", () => {
    const text = [
      "Candidate-se em https://job-boards.greenhouse.io/Acme/jobs/123",
      "ou https://boards.greenhouse.io/embed/job_board?for=beta&b=x",
      "https://jobs.lever.co/gamma/abc-123/apply",
      "https://jobs.ashbyhq.com/delta.io/e4f",
      "https://jobs.ashbyhq.com/delta.io/outra",
    ].join("\n");
    expect(extractBoardRefs(text)).toEqual([
      { kind: "greenhouse", slug: "acme" },
      { kind: "greenhouse", slug: "beta" },
      { kind: "lever", slug: "gamma" },
      { kind: "ashby", slug: "delta.io" },
    ]);
  });

  it("sugere só boards fora da configuração, os mais citados primeiro", () => {
    const jobs = [
      { title: "Front-end Pleno", company: "Acme", text: "https://jobs.lever.co/acme/1" },
      { title: "Full Stack", company: "Acme", text: "https://jobs.lever.co/acme/2" },
      { title: "React", company: "Zeta", text: "https://jobs.ashbyhq.com/zeta/9" },
      {
        title: "Já acompanhada",
        company: "ília",
        text: "https://job-boards.greenhouse.io/ilia/jobs/1",
      },
      { title: "Já acompanhada", company: "Nubank", text: "https://jobs.ashbyhq.com/Nubank/1" },
    ];
    const suggestions = suggestBoards(jobs, config, 10);
    expect(suggestions.map((item) => [item.kind, item.slug, item.mentions])).toEqual([
      ["lever", "acme", 2],
      ["ashby", "zeta", 1],
    ]);
    expect(suggestions[0]?.example.title).toBe("Front-end Pleno");
    expect(suggestBoards(jobs, config, 1)).toHaveLength(1);
  });

  it("aponta para a API pública de cada ATS para validar antes de incluir", () => {
    expect(boardCheckUrl({ kind: "greenhouse", slug: "acme" })).toBe(
      "https://boards-api.greenhouse.io/v1/boards/acme/jobs",
    );
    expect(boardCheckUrl({ kind: "lever", slug: "acme" })).toBe(
      "https://api.lever.co/v0/postings/acme?mode=json",
    );
    expect(boardCheckUrl({ kind: "ashby", slug: "acme" })).toBe(
      "https://api.ashbyhq.com/posting-api/job-board/acme",
    );
  });
});
