import { describe, expect, it } from "vitest";
import { createHimalayasCollector, himalayasUrl } from "@/collectors/himalayas";
import { inferRegion } from "@/domain/region";
import { createFixtureFetch, HIMALAYAS_FIXTURE_QUERY } from "../support/fixtures";

async function collect() {
  const collector = createHimalayasCollector(HIMALAYAS_FIXTURE_QUERY, {
    fetch: createFixtureFetch(),
    warn: () => {},
  });
  return (await collector.fetchJobs()).map((raw) => collector.normalize(raw));
}

describe("coletor Himalayas", () => {
  it("filtra por país, nível e palavra-chave direto na API", () => {
    expect(himalayasUrl(HIMALAYAS_FIXTURE_QUERY, 1)).toBe(
      "https://himalayas.app/jobs/api/search?q=react&country=BR&sort=recent&seniority=Mid-level",
    );
    expect(himalayasUrl(HIMALAYAS_FIXTURE_QUERY, 3)).toContain("&page=3");
  });

  it("normaliza remoto, pleno, país aberto, link da Himalayas e data em segundos", async () => {
    const [job] = await collect();
    expect(job).toMatchObject({
      source: "himalayas",
      company: "YouNoodle",
      title: "Front-end Software Engineer - (Full Time - Remote - LATAM)",
      modality: "remoto",
      seniority: "pleno",
    });
    expect(job?.url).toMatch(/^https:\/\/himalayas\.app\/companies\/younoodle\/jobs\//);
    expect(job?.externalId).toBe(
      "https://himalayas.app/companies/younoodle/jobs/front-end-software-engineer-full-time-remote-latam",
    );
    expect(job?.location).toContain("Brazil");
    expect(inferRegion(job?.location ?? null, "himalayas")).toBe("brasil");
    expect(job?.postedAt?.toISOString().slice(0, 4)).toBe("2026");
  });

  it("lê vaga em português, aberta só ao Brasil, e contratação como contractor", async () => {
    const jobs = await collect();
    expect(jobs[1]).toMatchObject({
      title: "Desenvolvedor(a) React Native Pleno | Desenvolvimento com IA",
      location: "Brazil",
      contract: "contractor",
    });
  });

  it("ignora salário por hora ou em moeda sem conversão e usa Worldwide sem restrição de país", async () => {
    const jobs = await collect();
    expect(jobs[2]?.salaryMin).toBeNull();
    expect(jobs[3]).toMatchObject({ location: "Worldwide", salaryMin: null, currency: null });
  });
});
