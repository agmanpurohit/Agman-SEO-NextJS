import type { Metadata } from "next";
import Link from "next/link";
import { isAdmin } from "@/lib/audit/admin-auth";
import { listAllReleases } from "@/lib/press/db";
import { isEmbargoed, pressPath } from "@/lib/press/types";
import { AdminLogin } from "@/components/audit/AdminControls";
import { AdminTabs } from "@/components/admin/AdminTabs";
import { DeletePressButton } from "@/components/admin/press/DeletePressButton";

export const metadata: Metadata = { title: "Press releases" };
export const dynamic = "force-dynamic";

const fmt = (d: string | null) => (d ? new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) : "–");

export default async function PressAdminPage() {
  if (!(await isAdmin())) {
    return (
      <section className="wrap flex min-h-[80svh] items-center pt-[var(--header-h)]">
        <AdminLogin />
      </section>
    );
  }
  const releases = await listAllReleases();
  const live = releases.filter((r) => r.status === "published" && !isEmbargoed(r)).length;
  const scheduled = releases.filter(isEmbargoed).length;

  return (
    <section className="wrap pt-[calc(var(--header-h)+2.5rem)] pb-20">
      <AdminTabs
        active="press"
        title="Press releases"
        actions={
          <Link href="/admin/press/new" className="btn btn-primary !h-11">
            New release
          </Link>
        }
      />
      <p className="t-body mt-4 max-w-[52rem] text-sm">
        Published releases appear on{" "}
        <a href="/news" target="_blank" rel="noopener noreferrer" className="link-u text-bone">
          Latest News ↗
        </a>
        , in the sitemap and in the news RSS feed. A future release date schedules a release (embargo).
      </p>

      <dl className="mt-8 grid grid-cols-3 gap-px border border-line bg-line">
        {[
          ["Live", live],
          ["Scheduled", scheduled],
          ["Drafts", releases.length - live - scheduled],
        ].map(([k, v]) => (
          <div key={k as string} className="bg-ink p-4 md:p-5">
            <dt className="t-label">{k}</dt>
            <dd className="mt-1 text-2xl font-light md:text-3xl">{v}</dd>
          </div>
        ))}
      </dl>

      {releases.length === 0 ? (
        <div className="mt-10 border border-dashed border-line-2 p-10 text-center">
          <p className="t-h3">No press releases yet</p>
          <p className="t-body mt-2">The editor follows the standard newswire format and checks the SEO basics as you write.</p>
          <Link href="/admin/press/new" className="btn btn-primary mt-6 inline-flex">
            Write a release
          </Link>
        </div>
      ) : (
        <div className="mt-8 overflow-x-auto border border-line">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-ink-2">
              <tr className="t-label">
                {["Headline", "Status", "Category", "Release date", ""].map((h) => (
                  <th key={h} className="px-4 py-3 font-normal">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {releases.map((r) => {
                const sched = isEmbargoed(r);
                const isLive = r.status === "published" && !sched;
                const tone = isLive ? "border-[#4fd18b]/50 text-[#4fd18b]" : sched ? "border-[#f0b64a]/50 text-[#f0b64a]" : "border-line-2 text-bone-dim";
                return (
                  <tr key={r.id} className="border-t border-line align-top">
                    <td className="max-w-[28rem] px-4 py-3">
                      <Link href={`/admin/press/${r.id}`} className="link-u font-medium text-bone">
                        {r.headline}
                      </Link>
                      <span className="t-mono mt-0.5 block text-xs text-mute">{pressPath(r.slug)}</span>
                      {r.noindex && <span className="t-label mt-1 block !text-[0.6rem] !text-ember-soft">noindex</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full border px-2.5 py-0.5 text-xs ${tone}`}>{isLive ? "Live" : sched ? "Scheduled" : "Draft"}</span>
                    </td>
                    <td className="px-4 py-3 text-bone-dim">{r.category || "–"}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-bone-dim">{fmt(r.publishedAt)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Link href={`/admin/press/${r.id}`} className="link-u text-bone">
                        Edit
                      </Link>
                      {isLive && (
                        <>
                          {" · "}
                          <a href={pressPath(r.slug)} target="_blank" rel="noopener noreferrer" className="link-u text-bone">
                            View ↗
                          </a>
                        </>
                      )}
                      {" · "}
                      <DeletePressButton id={r.id} headline={r.headline} live={isLive} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
