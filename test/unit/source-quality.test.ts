import { describe, expect, it } from "vitest";
import { rateSources } from "@/domain/source-quality";

const row = (board: string, total: number, eliminated: number, strong: number) => ({
  source: "lever" as const,
  board,
  total,
  eliminated,
  relevant: strong,
  strong,
  averageScore: 40,
});

describe("qualidade por fonte", () => {
  it("marca como ruído só a fonte grande, quase toda eliminada e sem vaga forte", () => {
    const rated = rateSources([
      row("Ruidosa", 600, 560, 0),
      row("Boa", 40, 10, 3),
      row("Pequena", 5, 5, 0),
      row("Eliminada mas com forte", 100, 95, 1),
    ]);
    const noisy = Object.fromEntries(rated.map((item) => [item.board, item.noisy]));
    expect(noisy).toEqual({
      Ruidosa: true,
      Boa: false,
      Pequena: false,
      "Eliminada mas com forte": false,
    });
  });

  it("ordena pelas fortes e depois pela menor parcela eliminada", () => {
    const rated = rateSources([row("A", 50, 40, 0), row("B", 50, 10, 0), row("C", 50, 45, 2)]);
    expect(rated.map((item) => item.board)).toEqual(["C", "B", "A"]);
    expect(rated[1]?.eliminatedShare).toBeCloseTo(0.2);
  });
});
