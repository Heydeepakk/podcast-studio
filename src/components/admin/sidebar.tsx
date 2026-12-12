"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { Briefcase, CalendarCheck, Clapperboard, Settings, ExternalLink, HelpCircle, Inbox, LayoutDashboard, LogOut, Menu, Newspaper, Sparkles, Star, UserRoundSearch, X } from "lucide-react";
import { logout } from "@/app/actions/auth";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { useState } from "react";

export const adminNav = [
  { href: "/admin", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/admin/bookings", label: "Bookings", Icon: CalendarCheck },
  { href: "/admin/enquiries", label: "Enquiries", Icon: Inbox },
  { href: "/admin/requests", label: "Creator requests", Icon: UserRoundSearch },
  { href: "/admin/talent", label: "Talent", Icon: Star },
  { href: "/admin/services", label: "Services", Icon: Sparkles },
  { href: "/admin/videos", label: "Videos", Icon: Clapperboard },
  { href: "/admin/work", label: "Work", Icon: Briefcase },
  { href: "/admin/blog", label: "Blog", Icon: Newspaper },
  { href: "/admin/faqs", label: "FAQs", Icon: HelpCircle },
  { href: "/admin/settings", label: "Settings", Icon: Settings },
];

function NavLinks({ active, onNav }: { active?: string; onNav?: () => void }) {
  return (
    <ul className="flex flex-col gap-1">
      {adminNav.map(({ href, label, Icon }) => {
        const isActive = active ? (href === "/admin" ? active === href : active.startsWith(href)) : false;
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNav}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                isActive ? "text-fg" : "text-fg-muted hover:text-fg",
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="admin-nav"
                  className="absolute inset-0 -z-10 rounded-xl bg-fg/[0.07]"
                  transition={{ type: "spring", stiffness: 400, damping: 34 }}
                />
              )}
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              <span>{label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function SidebarLinks() {
  return <NavLinks active={usePathname()} />;
}

export function SidebarFallback() {
  return <NavLinks />;
}

export function SidebarFooter() {
  return (
    <div className="flex flex-col gap-2">
      <Link
        href="/"
        target="_blank"
        className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm text-fg-muted hover:text-fg"
      >
        <ExternalLink className="h-4 w-4 shrink-0" aria-hidden /> View website
      </Link>
      <div className="flex items-center gap-2 px-3">
        <ThemeToggle />
        <form action={logout}>
          <button
            type="submit"
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-4 text-sm text-fg-muted hover:text-fg"
          >
            <LogOut className="h-4 w-4" aria-hidden /> Log out
          </button>
        </form>
      </div>
    </div>
  );
}

export function MobileHeader({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <>
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-border bg-bg/90 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/admin" className="flex items-center gap-2 font-display text-base font-semibold">
          <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-accent" />
          {name} admin
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-40 bg-black/40 lg:hidden"
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col gap-6 border-r border-border bg-bg px-4 py-6 lg:hidden"
            >
              <div className="flex items-center justify-between px-3">
                <span className="font-display text-base font-semibold">{name} admin</span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close menu"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav aria-label="Admin" className="flex-1 overflow-y-auto">
                <NavLinks active={pathname} onNav={() => setOpen(false)} />
              </nav>
              <SidebarFooter />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
