import { describe, expect, it } from "vitest";
import {
  canonicalUrl,
  manualJobSchema,
  manualToNormalized,
  suggestFromPageTitle,
} from "@/domain/manual-job";
import { bookmarkletCode } from "@/lib/bookmarklet";

const valid = {
  url: "https://www.linkedin.com/jobs/view/4012345678/?trackingId=abc&refId=xyz",
  company: "Empresa Exemplo",
  title: "Desenvolvedor Front-end Pleno",
  location: "",
  modality: "",
  description: "Requisitos\n- React, Next.js e TypeScript\n- Trabalho 100% remoto, CLT",
};

describe("vaga adicionada à mão", () => {
  it("valida o formulário e aceita só http(s)", () => {
    expect(manualJobSchema.safeParse(valid).success).toBe(true);
    expect(manualJobSchema.safeParse({ ...valid, url: "javascript:alert(1)" }).success).toBe(false);
    expect(manualJobSchema.safeParse({ ...valid, description: "curta" }).success).toBe(false);
    expect(manualJobSchema.safeParse({ ...valid, company: " " }).success).toBe(false);
  });

  it("tira parâmetros de rastreio para o mesmo link virar a mesma vaga", () => {
    expect(canonicalUrl(valid.url)).toBe("https://www.linkedin.com/jobs/view/4012345678/");
    expect(canonicalUrl("https://example.com/vaga?id=7&utm_source=x#topo")).toBe(
      "https://example.com/vaga?id=7",
    );
  });

  it("normaliza com fonte manual, id estável e inferências da descrição", () => {
    const now = new Date("2026-12-01T12:00:00Z");
    const input = manualJobSchema.parse(valid);
    const job = manualToNormalized(input, now);
    expect(job).toMatchObject({
      source: "manual",
      url: "https://www.linkedin.com/jobs/view/4012345678/",
      seniority: "pleno",
      modality: "remoto",
      contract: "clt",
      postedAt: now,
    });
    const again = manualToNormalized(
      manualJobSchema.parse({ ...valid, url: `${valid.url}&utm_medium=email` }),
      now,
    );
    expect(again.externalId).toBe(job.externalId);
  });

  it("sugere título e empresa a partir do título da aba", () => {
    expect(suggestFromPageTitle("(3) Desenvolvedor Front-end | Empresa X | LinkedIn")).toEqual({
      title: "Desenvolvedor Front-end",
      company: "Empresa X",
    });
    expect(suggestFromPageTitle("Engenheiro de Software – Acme")).toEqual({
      title: "Engenheiro de Software",
      company: "Acme",
    });
    expect(suggestFromPageTitle("Vaga de React")).toEqual({ title: "Vaga de React", company: "" });
  });

  it("o favorito aponta para o painel e só lê endereço, título e seleção", () => {
    const code = bookmarkletCode("https://radar.example.com/");
    expect(code.startsWith("javascript:")).toBe(true);
    expect(code).toContain("https://radar.example.com/vagas/nova?url=");
    expect(code).toContain("location.href");
    expect(code).toContain("document.title");
    expect(code).toContain("getSelection()");
  });
});
