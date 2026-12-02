import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isAdmin } from "@/lib/audit/admin-auth";
import { getRelease } from "@/lib/press/db";
import { AdminLogin } from "@/components/audit/AdminControls";
import { PressEditor } from "@/components/admin/press/PressEditor";
import { site } from "@/content/site";
import type { PressInput } from "@/lib/press/types";

export const metadata: Metadata = { title: "Edit press release" };
export const dynamic = "force-dynamic";

export default async function EditPressPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) {
    return (
      <section className="wrap flex min-h-[80svh] items-center pt-[var(--header-h)]">
        <AdminLogin />
      </section>
    );
  }
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const r = await getRelease(id);
  if (!r) notFound();
  const { id: _id, wordCount: _w, createdAt: _c, updatedAt: _u, ...initial } = r;
  void _id;
  void _w;
  void _c;
  void _u;
  return (
    <section className="wrap pt-[var(--header-h)]">
      <PressEditor key={r.id} id={r.id} initial={initial as PressInput} siteUrl={site.url} />
    </section>
  );
}
