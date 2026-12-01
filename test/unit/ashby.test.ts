import { describe, expect, it } from "vitest";
import { createAshbyCollector } from "@/collectors/ashby";
import { inferRegion } from "@/domain/region";
import { ASHBY_FIXTURE_BOARDS, createFixtureFetch } from "../support/fixtures";

async function collect(index: 0 | 1) {
  const board = ASHBY_FIXTURE_BOARDS[index];
  const collector = createAshbyCollector(board, { fetch: createFixtureFetch(), warn: () => {} });
  return (await collector.fetchJobs()).map((raw) => collector.normalize(raw));
}

describe("coletor Ashby", () => {
  it("normaliza vaga presencial em São Paulo com país e modalidade estruturados", async () => {
    const [job] = await collect(0);
    expect(job).toMatchObject({
      source: "ashby",
      company: "Tako",
      title: "Staff Software Engineer",
      modality: "presencial",
      location: "São Paulo / Brazil",
    });
    expect(job?.url).toMatch(/^https:\/\/jobs\.ashbyhq\.com\/tako\//);
    expect(job?.description).toContain("Tako");
    expect(job?.postedAt?.toISOString()).toBe("2025-04-23T21:28:05.872Z");
    expect(inferRegion(job?.location ?? null, "ashby")).toBe("brasil");
  });

  it("usa remoto, faixa salarial anual em USD convertida para mensal e campos ausentes", async () => {
    const jobs = await collect(1);
    expect(jobs).toHaveLength(3);
    expect(jobs[0]).toMatchObject({ modality: "remoto", location: "Remote, AMER" });
    expect(jobs[1]).toMatchObject({ currency: "USD", salaryMin: 16667, salaryMax: 22500 });
    expect(jobs[2]?.title).toBe("AI Platform Engineer");
  });
});
