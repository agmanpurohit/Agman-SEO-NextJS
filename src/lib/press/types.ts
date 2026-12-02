/**
 * Press releases ("Latest News"). Shared by the admin editor (client), the API and the
 * public pages. Structure follows the standard newswire format:
 *   headline · subheadline · dateline (CITY, Country, Date —) · lead + body · key highlights
 *   · quote with attribution · "About" boilerplate · media contact · ### end mark
 */
import { parseCustomSchema } from "@/lib/blog/custom-schema";

export type PressStatus = "draft" | "published";
export type PressQuote = { text: string; name: string; role: string };
export type PressContact = { name: string; email: string; phone: string };

export type PressInput = {
  headline: string;
  slug: string;
  subheadline: string;
  datelineCity: string;
  datelineCountry: string;
  /** Visual editor HTML; cleaned on the server before it is stored. */
  bodyHtml: string;
  highlights: string[];
  quote: PressQuote;
  boilerplateTitle: string;
  boilerplate: string;
  contact: PressContact;
  category: string;
  tags: string[];
  coverImage: string | null;
  coverAlt: string;
  focusKeyword: string;
  metaTitle: string;
  metaDescription: string;
  canonicalUrl: string;
  noindex: boolean;
  ogImage: string | null;
  customSchema: string;
  status: PressStatus;
  /** Release date. A future date with status "published" holds it (embargo) until then. */
  publishedAt: string | null;
};

export type PressRelease = PressInput & { id: number; wordCount: number; createdAt: string; updatedAt: string };
export type PressSummary = Pick<PressRelease, "id" | "slug" | "headline" | "subheadline" | "datelineCity" | "datelineCountry" | "category" | "coverImage" | "coverAlt" | "status" | "publishedAt" | "updatedAt" | "noindex" | "canonicalUrl">;

export const PRESS_CATEGORIES = ["Announcement", "Launch", "Partnership", "Milestone", "Award", "Event", "Company news"];
export const NEWS_PATH = "/news";
export const pressPath = (slug: string) => `${NEWS_PATH}/${slug}`;

export const isEmbargoed = (p: { status: PressStatus; publishedAt: string | null }) => p.status === "published" && !!p.publishedAt && new Date(p.publishedAt).getTime() > Date.now();

/** New release, pre-filled with the site owner's boilerplate and contact details. */
export function emptyPress(owner: { name: string; email: string; phone: string; city: string; country: string; about: string }): PressInput {
  return {
    headline: "",
    slug: "",
    subheadline: "",
    datelineCity: owner.city,
    datelineCountry: owner.country,
    bodyHtml: "",
    highlights: [],
    quote: { text: "", name: owner.name, role: "" },
    boilerplateTitle: `About ${owner.name}`,
    boilerplate: owner.about,
    contact: { name: owner.name, email: owner.email, phone: owner.phone },
    category: "Announcement",
    tags: [],
    coverImage: null,
    coverAlt: "",
    focusKeyword: "",
    metaTitle: "",
    metaDescription: "",
    canonicalUrl: "",
    noindex: false,
    ogImage: null,
    customSchema: "",
    status: "draft",
    publishedAt: null,
  };
}

export const pressSlugify = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90)
    .replace(/-+$/g, "");

/** "AHMEDABAD, India, December 2, 2026" (the dash is added where it's shown). */
export function datelineText(p: Pick<PressInput, "datelineCity" | "datelineCountry" | "publishedAt">) {
  const date = new Date(p.publishedAt ?? Date.now()).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "Asia/Kolkata" });
  return [p.datelineCity.toUpperCase(), p.datelineCountry, date].filter(Boolean).join(", ");
}

const stripTags = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
export const firstParagraph = (html: string) => stripTags(html.match(/<p[^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? html).slice(0, 600);
export const wordCountOf = (html: string) => (stripTags(html).match(/\S+/g) ?? []).length;

/** Meta description used when none is written: the subheadline, else the lead. */
export const effectiveDescription = (p: Pick<PressInput, "metaDescription" | "subheadline" | "bodyHtml">) => {
  const d = p.metaDescription || p.subheadline || firstParagraph(p.bodyHtml);
  return d.length > 160 ? `${d.slice(0, 157).replace(/\s+\S*$/, "")}…` : d;
};

// ── Validation (client and server) ──
type Obj = Record<string, unknown>;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "");
const safeUrl = (u: string) => !u || (u.startsWith("/") && !u.startsWith("//")) || /^https:\/\/[^\s"'<>]+$/i.test(u);
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;

export function parsePressInput(body: unknown): { input: PressInput; errors: Record<string, string> } {
  const o = (body && typeof body === "object" ? body : {}) as Obj;
  const q = (o.quote ?? {}) as Obj;
  const c = (o.contact ?? {}) as Obj;
  const list = (v: unknown, n: number, max: number) => (Array.isArray(v) ? v.map((x) => str(x, max)).filter(Boolean).slice(0, n) : []);
  const date = typeof o.publishedAt === "string" && !isNaN(Date.parse(o.publishedAt)) ? new Date(o.publishedAt).toISOString() : null;
  const input: PressInput = {
    headline: str(o.headline, 180),
    slug: pressSlugify(str(o.slug, 120)),
    subheadline: str(o.subheadline, 300),
    datelineCity: str(o.datelineCity, 60),
    datelineCountry: str(o.datelineCountry, 60),
    bodyHtml: typeof o.bodyHtml === "string" ? o.bodyHtml.slice(0, 100_000) : "",
    highlights: list(o.highlights, 8, 240),
    quote: { text: str(q.text, 800), name: str(q.name, 80), role: str(q.role, 120) },
    boilerplateTitle: str(o.boilerplateTitle, 120),
    boilerplate: str(o.boilerplate, 1500),
    contact: { name: str(c.name, 80), email: str(c.email, 200), phone: str(c.phone, 40) },
    category: str(o.category, 40),
    tags: list(o.tags, 12, 40),
    coverImage: str(o.coverImage, 600) || null,
    coverAlt: str(o.coverAlt, 200),
    focusKeyword: str(o.focusKeyword, 80),
    metaTitle: str(o.metaTitle, 120),
    metaDescription: str(o.metaDescription, 320),
    canonicalUrl: str(o.canonicalUrl, 600),
    noindex: o.noindex === true,
    ogImage: str(o.ogImage, 600) || null,
    customSchema: typeof o.customSchema === "string" ? o.customSchema.trim().slice(0, 50_000) : "",
    status: o.status === "published" ? "published" : "draft",
    publishedAt: date,
  };
  const e: Record<string, string> = {};
  if (!input.headline) e.headline = "Add a headline.";
  if (!input.slug) e.slug = "Add a URL.";
  if (!safeUrl(input.coverImage ?? "")) e.coverImage = "Use an image from the media library or a full https:// address.";
  if (!safeUrl(input.ogImage ?? "")) e.ogImage = "Use an image from the media library or a full https:// address.";
  if (input.canonicalUrl && !/^https:\/\/[^\s"'<>]+$/i.test(input.canonicalUrl)) e.canonicalUrl = "Use a full https:// address, or leave it empty.";
  if (input.contact.email && !EMAIL.test(input.contact.email)) e["contact.email"] = "Enter a valid email address.";
  if (input.customSchema) {
    const p = parseCustomSchema(input.customSchema);
    if (!p.ok) e.customSchema = p.error;
  }
  if (input.status === "published") {
    if (!input.subheadline) e.subheadline = "Add a subheadline: one sentence that sums up the news.";
    if (!input.datelineCity) e.datelineCity = "Add the dateline city.";
    if (wordCountOf(input.bodyHtml) < 40) e.bodyHtml = "Write the release body (at least a few sentences) before publishing.";
    if (!input.boilerplate) e.boilerplate = "Add the “About” paragraph.";
    if (!input.contact.email && !input.contact.phone) e["contact.email"] = "Add a media contact email or phone.";
    if (input.coverImage && !input.coverAlt) e.coverAlt = "Describe the image (alt text).";
    if (input.quote.text && !input.quote.name) e["quote.name"] = "Who said it?";
  }
  return { input, errors: e };
}

// ── SEO checklist shown in the editor ──
export type SeoCheck = { ok: boolean; label: string };
export function pressSeoChecks(p: PressInput): SeoCheck[] {
  const kw = p.focusKeyword.trim().toLowerCase();
  const title = (p.metaTitle || p.headline).trim();
  const desc = effectiveDescription(p);
  const lead = firstParagraph(p.bodyHtml).toLowerCase();
  const words = wordCountOf(p.bodyHtml);
  const has = (s: string) => !!kw && s.toLowerCase().includes(kw);
  return [
    { ok: !!kw, label: "Focus keyword set" },
    { ok: has(p.headline), label: "Keyword in the headline" },
    { ok: has(lead), label: "Keyword in the first paragraph" },
    { ok: has(desc), label: "Keyword in the meta description" },
    { ok: has(p.slug.replace(/-/g, " ")), label: "Keyword in the URL" },
    { ok: title.length >= 30 && title.length <= 65, label: `SEO title 30–65 characters (${title.length})` },
    { ok: desc.length >= 110 && desc.length <= 160, label: `Meta description 110–160 characters (${desc.length})` },
    { ok: words >= 300, label: `Body 300+ words (${words})` },
    { ok: /<a\s[^>]*href="\/(?!\/)/i.test(p.bodyHtml), label: "Links to another page on the site" },
    { ok: !!p.coverImage && !!p.coverAlt, label: "Featured image with alt text" },
    { ok: !!p.quote.text && !!p.quote.name, label: "Quote with attribution" },
    { ok: !!p.boilerplate && (!!p.contact.email || !!p.contact.phone), label: "About section and media contact" },
  ];
}
