import "server-only";
import { revalidatePath } from "next/cache";
import { cleanHtml } from "@/lib/blog/markdown";
import { revalidateSite } from "@/lib/blog/service";
import { listRedirects, saveRedirect } from "@/lib/site/db";
import { saveRelease, pressSlugTaken, deleteRelease, getRelease } from "./db";
import { pressPath, wordCountOf, type PressInput, type PressRelease } from "./types";

export class PressSlugTakenError extends Error {}
const AUTO_NOTE = "Press release: URL changed";

/**
 * Save a release: the body is cleaned with the same allow-list as blog posts, a changed URL
 * of a live release gets a 301 from the old address, and the site is refreshed (news list,
 * sitemap, RSS feed and the release itself).
 */
export async function persistRelease(input: PressInput, id?: number): Promise<PressRelease> {
  if (await pressSlugTaken(input.slug, id)) throw new PressSlugTakenError();
  const before = id ? await getRelease(id) : null;
  const clean: PressInput = { ...input, bodyHtml: cleanHtml(input.bodyHtml) };
  const saved = await saveRelease(clean, wordCountOf(clean.bodyHtml), id);

  if (before && before.slug !== saved.slug && before.status === "published") {
    const from = pressPath(before.slug);
    const redirects = await listRedirects().catch(() => []);
    if (!redirects.some((r) => r.source.toLowerCase() === from)) {
      await saveRedirect({ source: from, destination: pressPath(saved.slug), status: 301, enabled: true, note: `${AUTO_NOTE} (${saved.headline.slice(0, 60)})` });
    }
  }
  refresh();
  return saved;
}

export async function removeRelease(id: number) {
  const r = await deleteRelease(id);
  if (r) refresh();
  return r;
}

function refresh() {
  revalidateSite();
  revalidatePath("/news/feed.xml");
}
