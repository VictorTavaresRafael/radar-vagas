import { describe, expect, it } from "vitest";
import { isManagementRole } from "@/domain/role";

describe("cargo de gestão pelo título", () => {
  it("reconhece gestão, liderança e contas em inglês e português", () => {
    for (const title of [
      "Engineering Manager",
      "Technical Account Manager (AI Driven) - Curveglass",
      "Head of Engineering",
      "Gerente de Projetos de TI",
      "Coordenadora de Desenvolvimento",
      "VP of Product",
      "Diretor de Tecnologia",
    ]) {
      expect(isManagementRole(title), title).toBe(true);
    }
  });

  it("não pega cargos de contribuição individual", () => {
    for (const title of [
      "Desenvolvedor Front-end Pleno",
      "Full Stack Engineer (React & Node)",
      "QA Automation Engineer",
      "Desenvolvedor de Sistemas de Gestão",
      "Headless CMS Developer",
    ]) {
      expect(isManagementRole(title), title).toBe(false);
    }
  });
});
