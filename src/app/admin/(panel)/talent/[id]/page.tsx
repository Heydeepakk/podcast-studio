import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { TalentForm } from "@/components/admin/talent-form";
import { DeleteButton } from "@/components/admin/row-actions";
import { PageHeader } from "../../page-header";
import { SyncStatsButton } from "@/components/admin/sync-stats-button";

export const metadata = { title: "Edit talent" };

export default async function EditTalentPage({ params }: PageProps<"/admin/talent/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const talent = await db.talent.findUnique({ where: { id } });
  if (!talent) notFound();
  return (
    <>
      <PageHeader title={talent.name} back={{ href: "/admin/talent", label: "Talent" }} />
      <SyncStatsButton id={talent.id} className="mb-6" />
      <TalentForm talent={talent} footer={<DeleteButton model="talent" id={talent.id} name={talent.name} />} />
    </>
  );
}
