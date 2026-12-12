"use client";

import { useActionState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { deleteCreatorRequest, updateCreatorRequest } from "@/app/actions/admin";
import { CREATOR_STATUSES, CREATOR_STATUS_LABEL } from "@/config/creator-requests";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function RequestUpdateForm({ id, status, adminNote, clientName }: { id: string; status: string; adminNote: string | null; clientName: string }) {
  const [state, action, pending] = useActionState(updateCreatorRequest.bind(null, id), null);
  return (
    <form action={action} className="mt-5 grid gap-3 border-t border-border pt-5 sm:grid-cols-[auto_1fr_auto] sm:items-end">
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Status</span>
        <select name="status" defaultValue={status} className="min-h-10 rounded-xl border border-border bg-bg px-3">
          {CREATOR_STATUSES.map((s) => (
            <option key={s} value={s}>
              {CREATOR_STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">
          Message to client <span className="font-normal text-fg-muted">(included in the email)</span>
        </span>
        <input
          name="adminNote"
          defaultValue={adminNote ?? ""}
          maxLength={2000}
          placeholder="e.g. Their manager replied, they're keen. Quote coming tomorrow."
          className="min-h-10 rounded-xl border border-border bg-bg px-3"
        />
      </label>
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" variant="secondary" className="h-10" disabled={pending}>
          {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Update
        </Button>
        <button
          type="submit"
          formAction={deleteCreatorRequest.bind(null, id)}
          onClick={(e) => {
            if (!confirm(`Delete the request from ${clientName}? This can't be undone.`)) e.preventDefault();
          }}
          aria-label={`Delete request from ${clientName}`}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border text-fg-muted hover:border-red-500 hover:text-red-500"
        >
          <Trash2 className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <label className="flex min-h-10 items-center gap-2 text-sm text-fg-muted sm:col-span-3">
        <input type="checkbox" name="notify" defaultChecked className="h-4 w-4 accent-[var(--color-accent)]" /> Email the client about this update
      </label>
      <p aria-live="polite" className={cn("text-sm sm:col-span-3", state?.ok ? "text-emerald-500" : "text-red-500", !state && "sr-only")}>
        {state?.message}
      </p>
    </form>
  );
}
