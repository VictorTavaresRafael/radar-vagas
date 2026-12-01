"use client";

import { useActionState } from "react";
import { addManualJobAction, type ManualJobFormState } from "@/app/actions";
import { MODALITIES, MODALITY_LABELS } from "@/domain/job";

export interface ManualJobDefaults {
  readonly url: string;
  readonly title: string;
  readonly company: string;
  readonly description: string;
}

const field =
  "w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950";

export function ManualJobForm({ defaults }: { defaults: ManualJobDefaults }) {
  const initial: ManualJobFormState = { errors: [], values: {} };
  const [state, action, pending] = useActionState(addManualJobAction, initial);
  const value = (key: string, fallback: string) => state.values[key] ?? fallback;

  return (
    <form action={action} className="space-y-4">
      {state.errors.length > 0 && (
        <ul className="rounded-md bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
          {state.errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
      <label className="block space-y-1">
        <span className="text-sm font-medium">Link da vaga</span>
        <input
          name="url"
          type="url"
          required
          defaultValue={value("url", defaults.url)}
          className={field}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-sm font-medium">Título</span>
          <input
            name="title"
            required
            defaultValue={value("title", defaults.title)}
            className={field}
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">Empresa</span>
          <input
            name="company"
            required
            defaultValue={value("company", defaults.company)}
            className={field}
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">Local (opcional)</span>
          <input name="location" defaultValue={value("location", "")} className={field} />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">Modalidade</span>
          <select name="modality" defaultValue={value("modality", "")} className={field}>
            <option value="">Descobrir pela descrição</option>
            {MODALITIES.map((modality) => (
              <option key={modality} value={modality}>
                {MODALITY_LABELS[modality]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-sm font-medium">Descrição da vaga</span>
        <textarea
          name="description"
          required
          rows={14}
          defaultValue={value("description", defaults.description)}
          className={field}
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-white dark:text-zinc-900"
      >
        {pending ? "Pontuando…" : "Adicionar e pontuar"}
      </button>
    </form>
  );
}
