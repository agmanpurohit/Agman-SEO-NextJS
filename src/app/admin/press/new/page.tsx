import type { Metadata } from "next";
import { isAdmin } from "@/lib/audit/admin-auth";
import { AdminLogin } from "@/components/audit/AdminControls";
import { PressEditor } from "@/components/admin/press/PressEditor";
import { emptyPress } from "@/lib/press/types";
import { getSite } from "@/lib/site/settings";
import { site } from "@/content/site";

export const metadata: Metadata = { title: "New press release" };
export const dynamic = "force-dynamic";

/** Standard "About" paragraph for new releases (editable per release). */
const DEFAULT_BOILERPLATE =
  "Agman Rajpurohit is an SEO and digital marketing specialist based in Ahmedabad, India, working with businesses around the world. He helps companies get found on Google and in AI answers through technical SEO, local SEO, GEO and AEO, paid media and SEO-friendly web development. Learn more at agmanrajpurohit.com.";

export default async function NewPressPage() {
  if (!(await isAdmin())) {
    return (
      <section className="wrap flex min-h-[80svh] items-center pt-[var(--header-h)]">
        <AdminLogin />
      </section>
    );
  }
  const live = await getSite();
  const initial = emptyPress({ name: site.name, email: live.email, phone: live.locations[0]?.phone ?? "", city: live.base.city, country: live.base.country, about: DEFAULT_BOILERPLATE });
  return (
    <section className="wrap pt-[var(--header-h)]">
      <PressEditor initial={initial} siteUrl={site.url} />
    </section>
  );
}
