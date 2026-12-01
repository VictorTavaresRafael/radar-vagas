import type { BoardSuggestion } from "@/domain/company-discovery";

const KIND_LABELS = { greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby" } as const;

export function BoardSuggestions({ items }: { items: readonly BoardSuggestion[] }) {
  if (items.length === 0) {
    return (
      <p className="text-sm text-zinc-500">
        Nenhuma empresa nova citada nas vagas de outras fontes por enquanto.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
      {items.map((item) => (
        <li
          key={`${item.kind}:${item.slug}`}
          className="flex flex-wrap items-baseline justify-between gap-2 py-2"
        >
          <span>
            <span className="font-medium">{item.slug}</span>{" "}
            <span className="text-zinc-500">
              · {KIND_LABELS[item.kind]} · {item.mentions}{" "}
              {item.mentions === 1 ? "vaga cita" : "vagas citam"} (ex.: {item.example.title})
            </span>
          </span>
          <a
            href={item.checkUrl}
            target="_blank"
            rel="noreferrer"
            className="text-emerald-700 hover:underline dark:text-emerald-400"
          >
            conferir vagas ↗
          </a>
        </li>
      ))}
    </ul>
  );
}
