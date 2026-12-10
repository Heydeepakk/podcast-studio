import { PageSkeleton } from "@/components/admin/page-skeleton";

/**
 * Own Suspense boundary for this segment: navigating between admin pages shows the
 * skeleton instantly while the page checks the login (cookies) and loads its data.
 */
export default function Loading() {
  return <PageSkeleton />;
}
