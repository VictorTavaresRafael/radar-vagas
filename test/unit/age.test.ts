import { describe, expect, it } from "vitest";
import { daysSince, formatAge } from "@/lib/dates";

describe("idade da vaga", () => {
  const now = new Date("2026-12-13T15:00:00Z"); // 12:00 em Brasília

  it("conta dias no calendário de Brasília", () => {
    expect(daysSince(new Date("2026-12-13T03:30:00Z"), now)).toBe(0); // 00:30 de 13/12 em Brasília
    expect(daysSince(new Date("2026-12-13T02:30:00Z"), now)).toBe(1); // 23:30 de 12/12 em Brasília
    expect(daysSince(new Date("2026-12-09T15:00:00Z"), now)).toBe(4);
    expect(daysSince(new Date("2026-12-20T15:00:00Z"), now)).toBe(0); // data futura não fica negativa
  });

  it("escreve a idade em português", () => {
    expect(formatAge(0)).toBe("hoje");
    expect(formatAge(1)).toBe("há 1 dia");
    expect(formatAge(5)).toBe("há 5 dias");
  });
});
