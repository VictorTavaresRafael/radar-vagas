import { cv } from "@config/cv";
import { profile } from "@config/profile";
import { scoring } from "@config/scoring";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ScoreBadge } from "@/components/score-badge";
import { getDb } from "@/db";
import { listContactJobs } from "@/db/repositories/jobs";
import { buildApplicationEmail, gmailComposeUrl, mailtoUrl } from "@/drafts/email";
import { daysSince, formatAge } from "@/lib/dates";

export const metadata: Metadata = { title: "Contatos de recrutadores" };

const LIMIT = 100;
const linkButton =
  "rounded-md border border-zinc-300 px-2.5 py-1 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";

export default async function ContactsPage() {
  await connection();
  const now = new Date();
  const jobs = await listContactJobs(await getDb(), LIMIT);
  const rows = jobs
    .map((job) => ({
      job,
      email: buildApplicationEmail(job, profile, cv),
      age: daysSince(job.postedAt ?? job.firstSeenAt, now),
    }))
    .filter((row) => row.email.to !== null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Contatos de recrutadores</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Vagas com score ≥ {scoring.listMinScore} que trazem o e-mail de contato na própria
          descrição. Cada linha abre um e-mail pronto, só com fatos do seu perfil: você anexa o{" "}
          <Link href="/curriculo" className="underline underline-offset-2">
            currículo em PDF
          </Link>{" "}
          e aperta Enviar. Vagas com mais de {scoring.freshDays} dias já têm fila de candidatos, e
          escrever direto ao recrutador é o que mais ajuda nelas.
        </p>
      </div>
      {rows.length === 0 ? (
        <p className="rounded-xl border border-zinc-200 bg-white p-5 text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
          Nenhuma vaga aberta traz e-mail de contato por enquanto. Os e-mails vêm das descrições que
          a coleta já lê, e as issues do GitHub (frontendbr, react-brasil, backend-br) são onde mais
          aparecem.
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map(({ job, email, age }) => (
            <li
              key={job.id}
              className="flex flex-wrap items-start gap-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
            >
              <ScoreBadge score={job.score} />
              <div className="min-w-0 flex-1 space-y-1">
                <Link href={`/vagas/${job.id}`} className="font-medium hover:underline">
                  {job.title}
                </Link>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  {job.company} ·{" "}
                  <span
                    className={
                      age > scoring.freshDays
                        ? "font-medium text-amber-700 dark:text-amber-400"
                        : ""
                    }
                  >
                    {formatAge(age)}
                  </span>
                </p>
                <p className="text-sm">
                  Para: <span className="font-mono text-xs">{email.to}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={gmailComposeUrl(email)}
                  target="_blank"
                  rel="noreferrer"
                  className={linkButton}
                >
                  Escrever no Gmail ↗
                </a>
                <a href={mailtoUrl(email)} className={linkButton}>
                  App de e-mail
                </a>
                <a href={job.url} target="_blank" rel="noreferrer" className={linkButton}>
                  Vaga original ↗
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
