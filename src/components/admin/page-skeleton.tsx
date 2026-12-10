/** Placeholder shown instantly while an admin page checks the login and loads its data. */
export function PageSkeleton() {
  return (
    <div className="animate-pulse space-y-4" aria-label="Loading">
      <div className="h-10 w-64 rounded-xl bg-fg/10" />
      <div className="h-28 rounded-3xl bg-fg/5" />
      <div className="h-28 rounded-3xl bg-fg/5" />
    </div>
  );
}
