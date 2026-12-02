import { listLiveReleases } from "@/lib/press/db";
import { pressPath } from "@/lib/press/types";
import { site } from "@/content/site";

export const revalidate = 60;

const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

/** RSS 2.0 feed of live, indexable press releases (for journalists, aggregators and news readers). */
export async function GET() {
  const releases = (await listLiveReleases().catch(() => [])).filter((r) => !r.noindex).slice(0, 50);
  const items = releases
    .map((r) => {
      const url = `${site.url}${pressPath(r.slug)}`;
      return `    <item>
      <title>${esc(r.headline)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${new Date(r.publishedAt!).toUTCString()}</pubDate>
      <category>${esc(r.category || "Press release")}</category>
      <description>${esc(r.subheadline)}</description>
    </item>`;
    })
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(site.name)}: Press releases</title>
    <link>${site.url}/news</link>
    <description>Press releases and announcements from ${esc(site.name)}.</description>
    <language>en</language>
    <atom:link href="${site.url}/news/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=60" } });
}
