import { describe, expect, it } from "vitest";
import { createJobicyCollector, jobicyUrl } from "@/collectors/jobicy";
import { createFixtureFetch, JOBICY_FIXTURE_QUERY } from "../support/fixtures";

async function collect() {
  const collector = createJobicyCollector(JOBICY_FIXTURE_QUERY, {
    fetch: createFixtureFetch(),
    warn: () => {},
  });
  return (await collector.fetchJobs()).map((raw) => collector.normalize(raw));
}

describe("coletor Jobicy", () => {
  it("usa o endpoint unificado com região e área", () => {
    expect(jobicyUrl(JOBICY_FIXTURE_QUERY)).toBe(
      "https://jobicy.com/api/jobs?geo=brazil&industry=engineering&count=50",
    );
  });

  it("filtra por tecnologia na própria API e separa o id do coletor por tag", () => {
    const query = { geo: "latam", industry: "engineering", tag: "react", count: 50 };
    expect(jobicyUrl(query)).toBe(
      "https://jobicy.com/api/jobs?geo=latam&industry=engineering&count=50&tag=react",
    );
    const collector = createJobicyCollector(query, { fetch: createFixtureFetch(), warn: () => {} });
    expect(collector.id).toBe("jobicy:latam:react");
  });

  it("normaliza remoto, região, senioridade, contrato e descrição em texto", async () => {
    const jobs = await collect();
    expect(jobs).toHaveLength(3);
    expect(jobs[0]).toMatchObject({
      source: "jobicy",
      company: "Oowlish Technology",
      title: "Senior React Native Engineer (Expo & TypeScript)",
      location: "Argentina, Brazil, Mexico",
      modality: "remoto",
      seniority: "senior",
    });
    expect(jobs[0]?.url).toMatch(/^https:\/\/jobicy\.com\/jobs\//);
    expect(jobs[0]?.description).not.toMatch(/<p>/);
    expect(jobs[2]).toMatchObject({ company: "Wellhub", location: "Brazil" });
  });
});
