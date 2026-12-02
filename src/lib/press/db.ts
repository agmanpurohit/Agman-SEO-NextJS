import "server-only";
import { cache } from "react";
import { sql } from "@/lib/audit/db";
import type { PressInput, PressRelease, PressSummary } from "./types";

/** Press releases table. Created on first use, in the same Neon database as the blog. */
let ready: Promise<void> | null = null;
export function ensurePressSchema() {
  if (!ready) {
    ready = (async () => {
      const q = sql();
      await q`CREATE TABLE IF NOT EXISTS press_releases (
        id SERIAL PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        headline TEXT NOT NULL,
        subheadline TEXT NOT NULL DEFAULT '',
        dateline_city TEXT NOT NULL DEFAULT '',
        dateline_country TEXT NOT NULL DEFAULT '',
        body_html TEXT NOT NULL DEFAULT '',
        highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
        quote JSONB NOT NULL DEFAULT '{}'::jsonb,
        boilerplate_title TEXT NOT NULL DEFAULT '',
        boilerplate TEXT NOT NULL DEFAULT '',
        contact JSONB NOT NULL DEFAULT '{}'::jsonb,
        category TEXT NOT NULL DEFAULT '',
        tags TEXT[] NOT NULL DEFAULT '{}',
        cover_image TEXT,
        cover_alt TEXT NOT NULL DEFAULT '',
        focus_keyword TEXT NOT NULL DEFAULT '',
        meta_title TEXT NOT NULL DEFAULT '',
        meta_description TEXT NOT NULL DEFAULT '',
        canonical_url TEXT NOT NULL DEFAULT '',
        noindex BOOLEAN NOT NULL DEFAULT false,
        og_image TEXT,
        custom_schema TEXT NOT NULL DEFAULT '',
        word_count INT NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'draft',
        published_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await q`CREATE INDEX IF NOT EXISTS press_releases_live ON press_releases (status, published_at DESC)`;
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

type Row = Record<string, unknown>;
const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

function toRelease(r: Row): PressRelease {
  const q = (r.quote ?? {}) as Partial<PressRelease["quote"]>;
  const c = (r.contact ?? {}) as Partial<PressRelease["contact"]>;
  return {
    id: r.id as number,
    slug: r.slug as string,
    headline: r.headline as string,
    subheadline: r.subheadline as string,
    datelineCity: r.dateline_city as string,
    datelineCountry: r.dateline_country as string,
    bodyHtml: r.body_html as string,
    highlights: (r.highlights as string[]) ?? [],
    quote: { text: q.text ?? "", name: q.name ?? "", role: q.role ?? "" },
    boilerplateTitle: r.boilerplate_title as string,
    boilerplate: r.boilerplate as string,
    contact: { name: c.name ?? "", email: c.email ?? "", phone: c.phone ?? "" },
    category: r.category as string,
    tags: (r.tags as string[]) ?? [],
    coverImage: (r.cover_image as string) ?? null,
    coverAlt: r.cover_alt as string,
    focusKeyword: r.focus_keyword as string,
    metaTitle: r.meta_title as string,
    metaDescription: r.meta_description as string,
    canonicalUrl: r.canonical_url as string,
    noindex: r.noindex as boolean,
    ogImage: (r.og_image as string) ?? null,
    customSchema: r.custom_schema as string,
    wordCount: r.word_count as number,
    status: r.status === "published" ? "published" : "draft",
    publishedAt: iso(r.published_at),
    createdAt: iso(r.created_at)!,
    updatedAt: iso(r.updated_at)!,
  };
}

const toSummary = (r: Row): PressSummary => {
  const p = toRelease(r);
  return { id: p.id, slug: p.slug, headline: p.headline, subheadline: p.subheadline, datelineCity: p.datelineCity, datelineCountry: p.datelineCountry, category: p.category, coverImage: p.coverImage, coverAlt: p.coverAlt, status: p.status, publishedAt: p.publishedAt, updatedAt: p.updatedAt, noindex: p.noindex, canonicalUrl: p.canonicalUrl };
};

/** Live releases (published, release time passed), newest first. */
export const listLiveReleases = cache(async (): Promise<PressSummary[]> => {
  await ensurePressSchema();
  return ((await sql()`SELECT * FROM press_releases WHERE status = 'published' AND published_at <= now() ORDER BY published_at DESC LIMIT 500`) as Row[]).map(toSummary);
});

export const getLiveRelease = cache(async (slug: string): Promise<PressRelease | null> => {
  await ensurePressSchema();
  const [r] = (await sql()`SELECT * FROM press_releases WHERE slug = ${slug} AND status = 'published' AND published_at <= now() LIMIT 1`) as Row[];
  return r ? toRelease(r) : null;
});

export async function listAllReleases(): Promise<PressSummary[]> {
  await ensurePressSchema();
  return ((await sql()`SELECT * FROM press_releases ORDER BY updated_at DESC`) as Row[]).map(toSummary);
}

export async function getRelease(id: number): Promise<PressRelease | null> {
  await ensurePressSchema();
  const [r] = (await sql()`SELECT * FROM press_releases WHERE id = ${id}`) as Row[];
  return r ? toRelease(r) : null;
}

export async function pressSlugTaken(slug: string, exceptId?: number) {
  await ensurePressSchema();
  return ((await sql()`SELECT 1 FROM press_releases WHERE slug = ${slug} AND id <> ${exceptId ?? -1} LIMIT 1`) as unknown[]).length > 0;
}

export async function saveRelease(p: PressInput, wordCount: number, id?: number): Promise<PressRelease> {
  await ensurePressSchema();
  const q = sql();
  // Publishing without a date means "now", stamped by the database clock (an app-server clock
  // even a second ahead would make the release briefly "future" and cache a 404). Drafts keep
  // whatever date was set. `stampNow` selects now() in the SQL below.
  const publishedAt = p.publishedAt;
  const stampNow = p.status === "published" && !p.publishedAt;
  const hl = JSON.stringify(p.highlights);
  const quote = JSON.stringify(p.quote);
  const contact = JSON.stringify(p.contact);
  const rows = id
    ? ((await q`UPDATE press_releases SET
        slug = ${p.slug}, headline = ${p.headline}, subheadline = ${p.subheadline}, dateline_city = ${p.datelineCity},
        dateline_country = ${p.datelineCountry}, body_html = ${p.bodyHtml}, highlights = ${hl}::jsonb, quote = ${quote}::jsonb,
        boilerplate_title = ${p.boilerplateTitle}, boilerplate = ${p.boilerplate}, contact = ${contact}::jsonb, category = ${p.category},
        tags = ${p.tags}::text[], cover_image = ${p.coverImage}, cover_alt = ${p.coverAlt}, focus_keyword = ${p.focusKeyword},
        meta_title = ${p.metaTitle}, meta_description = ${p.metaDescription}, canonical_url = ${p.canonicalUrl}, noindex = ${p.noindex},
        og_image = ${p.ogImage}, custom_schema = ${p.customSchema}, word_count = ${wordCount}, status = ${p.status},
        published_at = CASE WHEN ${stampNow} THEN now() ELSE ${publishedAt}::timestamptz END, updated_at = now()
      WHERE id = ${id} RETURNING *`) as Row[])
    : ((await q`INSERT INTO press_releases (slug, headline, subheadline, dateline_city, dateline_country, body_html, highlights, quote,
        boilerplate_title, boilerplate, contact, category, tags, cover_image, cover_alt, focus_keyword, meta_title, meta_description,
        canonical_url, noindex, og_image, custom_schema, word_count, status, published_at)
      VALUES (${p.slug}, ${p.headline}, ${p.subheadline}, ${p.datelineCity}, ${p.datelineCountry}, ${p.bodyHtml}, ${hl}::jsonb, ${quote}::jsonb,
        ${p.boilerplateTitle}, ${p.boilerplate}, ${contact}::jsonb, ${p.category}, ${p.tags}::text[], ${p.coverImage}, ${p.coverAlt},
        ${p.focusKeyword}, ${p.metaTitle}, ${p.metaDescription}, ${p.canonicalUrl}, ${p.noindex}, ${p.ogImage}, ${p.customSchema},
        ${wordCount}, ${p.status}, CASE WHEN ${stampNow} THEN now() ELSE ${publishedAt}::timestamptz END) RETURNING *`) as Row[]);
  if (!rows[0]) throw new Error("not_found");
  return toRelease(rows[0]);
}

export async function deleteRelease(id: number): Promise<PressRelease | null> {
  await ensurePressSchema();
  const [r] = (await sql()`DELETE FROM press_releases WHERE id = ${id} RETURNING *`) as Row[];
  return r ? toRelease(r) : null;
}
