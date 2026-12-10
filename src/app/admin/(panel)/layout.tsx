import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { PageSkeleton } from "@/components/admin/page-skeleton";
import { SidebarFallback, SidebarFooter, SidebarLinks, MobileHeader } from "@/components/admin/sidebar";

async function Gate({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <>{children}</>;
}

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const { name } = await getSettings();
  return (
    <div className="lg:flex">
      {/* Mobile top bar + drawer */}
      <Suspense fallback={null}>
        <MobileHeader name={name} />
      </Suspense>

      {/* Desktop sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:gap-8 lg:border-r lg:border-border lg:px-4 lg:py-6">
        <Link href="/admin" className="flex items-center gap-2 px-3 font-display text-lg font-semibold">
          <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-accent" />
          {name} admin
        </Link>
        <nav aria-label="Admin" className="flex-1 overflow-y-auto">
          <Suspense fallback={<SidebarFallback />}>
            <SidebarLinks />
          </Suspense>
        </nav>
        <SidebarFooter />
      </aside>

      <main className="min-w-0 flex-1 px-4 py-8 sm:px-8 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-5xl">
          <Suspense fallback={<PageSkeleton />}>
            <Gate>{children}</Gate>
          </Suspense>
        </div>
      </main>
    </div>
  );
}
