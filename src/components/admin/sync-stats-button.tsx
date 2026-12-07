"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";
import { syncAllTalentStatsAction, syncTalentStatsAction } from "@/app/actions/admin";
import { cn } from "@/lib/utils";

/** "Sync live stats" for one profile (id) or the whole roster (no id). */
export function SyncStatsButton({ id, className }: { id?: string; className?: string }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const router = useRouter();

  return (
    <div className={cn("flex flex-col items-start gap-2", className)}>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setResult(null);
            const res = id ? await syncTalentStatsAction(id) : await syncAllTalentStatsAction();
            setResult(res);
            router.refresh();
          })
        }
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <RefreshCw className="h-4 w-4" aria-hidden />}
        {id ? "Sync live stats" : "Sync live stats for all"}
      </button>
      {result && (
        <p role="status" className={cn("max-w-xl text-sm", result.ok ? "text-green-600" : "text-red-500")}>
          {result.message}
        </p>
      )}
    </div>
  );
}
