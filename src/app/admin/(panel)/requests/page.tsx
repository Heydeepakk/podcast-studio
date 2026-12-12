import Link from "next/link";
import { ExternalLink, Mail, MailCheck, MailX, Phone } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { CREATOR_PURPOSES, CREATOR_STATUSES, CREATOR_STATUS_LABEL, type CreatorPurpose, type CreatorStatus } from "@/config/creator-requests";
import { cn } from "@/lib/utils";
import { PageHeader } from "../page-header";
import { RequestUpdateForm } from "./request-update-form";

export const metadata = { title: "Creator requests" };

const badge: Record<CreatorStatus, string> = {
  new: "bg-accent text-accent-fg",
  "reaching-out": "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  interested: "bg-sky-500/15 text-sky-500",
  booked: "bg-emerald-500/15 text-emerald-500",
  unavailable: "bg-fg/10 text-fg-muted",
};

const toUrl = (s: string) => (/^https?:\/\//i.test(s) ? s : `https://${s}`);

export default async function CreatorRequestsPage({ searchParams }: PageProps<"/admin/requests">) {
  await requireAdmin();
  const { status } = await searchParams;
  const filter = typeof status === "string" && (CREATOR_STATUSES as readonly string[]).includes(status) ? (status as CreatorStatus) : undefined;

  const [requests, counts] = await Promise.all([
    db.creatorRequest.findMany({ where: filter ? { status: filter } : undefined, orderBy: { createdAt: "desc" }, take: 200 }),
    db.creatorRequest.groupBy({ by: ["status"], _count: true }),
  ]);
  const countOf = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const total = counts.reduce((n, c) => n + c._count, 0);

  return (
    <>
      <PageHeader
        title="Creator requests"
        description="Creators and influencers visitors asked for that aren't on the roster. Reach out, then update the status: the client is emailed each step."
      />

      <nav aria-label="Filter by status" className="mb-6 flex flex-wrap gap-2">
        {[undefined, ...CREATOR_STATUSES].map((s) => (
          <Link
            key={s ?? "all"}
            href={s ? `/admin/requests?status=${s}` : "/admin/requests"}
            aria-current={filter === s ? "page" : undefined}
            className={cn(
              "inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm",
              filter === s ? "border-accent bg-accent text-accent-fg" : "border-border text-fg-muted hover:text-fg",
            )}
          >
            {s ? CREATOR_STATUS_LABEL[s] : "All"} <span className="text-xs opacity-75">{s ? countOf(s) : total}</span>
          </Link>
        ))}
      </nav>

      {requests.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border p-12 text-center text-fg-muted">
          No requests here yet. Visitors can send one from{" "}
          <Link href="/request-creator" target="_blank" className="text-accent underline-offset-4 hover:underline">
            /request-creator
          </Link>
          .
        </p>
      ) : (
        <ul className="space-y-4">
          {requests.map((r) => {
            const st = (CREATOR_STATUSES as readonly string[]).includes(r.status) ? (r.status as CreatorStatus) : "new";
            const links = (r.links ?? "").split(/\s+/).filter(Boolean);
            return (
              <li key={r.id} id={r.id} className="scroll-mt-24 rounded-3xl border border-border bg-bg-elevated p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold", badge[st])}>{CREATOR_STATUS_LABEL[st]}</span>
                      <span className="text-xs text-fg-muted">{r.createdAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
                    </div>
                    <h2 className="mt-2 font-sans text-xl font-semibold tracking-normal">{r.creatorName}</h2>
                    <p className="text-sm text-accent">{CREATOR_PURPOSES[r.purpose as CreatorPurpose] ?? r.purpose}</p>
                    <p className="mt-1 text-sm text-fg-muted">
                      Requested by <span className="font-medium text-fg">{r.name}</span>
                      {r.company && <> · {r.company}</>}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a href={`mailto:${r.email}`} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-4 text-sm hover:border-fg/40">
                      <Mail className="h-4 w-4" aria-hidden /> {r.email}
                    </a>
                    {r.phone && (
                      <a
                        href={`https://wa.me/${r.phone.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-4 text-sm hover:border-fg/40"
                      >
                        <Phone className="h-4 w-4" aria-hidden /> {r.phone}
                      </a>
                    )}
                  </div>
                </div>

                {links.length > 0 && (
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {links.map((l) => (
                      <li key={l}>
                        <a
                          href={toUrl(l)}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className="inline-flex max-w-[22rem] items-center gap-1.5 truncate rounded-full bg-bg px-3 py-1.5 font-mono text-xs hover:text-accent"
                        >
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden /> <span className="truncate">{l.replace(/^https?:\/\/(www\.)?/i, "")}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}

                {(r.budget || r.timeline) && (
                  <p className="mt-3 flex flex-wrap gap-x-6 text-sm text-fg-muted">
                    {r.budget && <span>Budget: {r.budget}</span>}
                    {r.timeline && <span>When: {r.timeline}</span>}
                  </p>
                )}
                {r.details && <p className="mt-4 whitespace-pre-line rounded-2xl bg-bg p-4 leading-relaxed">{r.details}</p>}

                {r.notifiedAt ? (
                  <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-emerald-500">
                    <MailCheck className="h-3.5 w-3.5" aria-hidden /> Emailed to the team
                  </p>
                ) : r.notifyError ? (
                  <p className="mt-3 flex items-start gap-1.5 text-xs text-red-500">
                    <MailX className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                    <span>
                      Email not sent: {r.notifyError}{" "}
                      <Link href="/admin/settings" className="underline">
                        Check email settings
                      </Link>
                    </span>
                  </p>
                ) : null}

                <RequestUpdateForm id={r.id} status={st} adminNote={r.adminNote} clientName={r.name} />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
