"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { MediaPicker } from "@/components/admin/media/MediaPicker";
import { parseCustomSchema } from "@/lib/blog/custom-schema";
import { PRESS_CATEGORIES, datelineText, effectiveDescription, isEmbargoed, pressPath, pressSeoChecks, pressSlugify, type PressInput } from "@/lib/press/types";

const VisualEditor = dynamic(() => import("../VisualEditor").then((m) => m.VisualEditor), {
  ssr: false,
  loading: () => <div className="min-h-[40vh] p-5 text-sm text-mute">Loading editor…</div>,
});

const input = "w-full rounded border border-line-2 bg-ink-2 px-3 py-2.5 text-sm text-bone outline-none placeholder:text-mute focus:border-bone";

function Field({ label, hint, error, children, className = "" }: { label: string; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="t-label mb-1.5 block">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-xs text-ember-soft">{error}</span> : hint ? <span className="mt-1 block text-xs text-mute">{hint}</span> : null}
    </label>
  );
}

function Panel({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-4 border border-line p-4 md:p-5">
      <div>
        <h2 className="t-label !text-bone">{title}</h2>
        {hint && <p className="mt-1 text-xs text-mute">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Count({ n, ideal, max }: { n: number; ideal: [number, number]; max: number }) {
  const tone = n === 0 ? "text-mute" : n > max ? "text-ember" : n >= ideal[0] && n <= ideal[1] ? "text-[#4fd18b]" : "text-[#f0b64a]";
  return <span className={`t-mono ${tone}`}>{n}</span>;
}

/** ISO → value for <input type="datetime-local"> (local time) and back. */
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);

type Props = { id?: number; initial: PressInput; siteUrl: string };

export function PressEditor({ id, initial, siteUrl }: Props) {
  const router = useRouter();
  const [p, setP] = useState<PressInput>(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<"" | "draft" | "publish">("");
  const [uploading, setUploading] = useState(false);
  const [picker, setPicker] = useState<null | "cover" | "og">(null);
  const [slugTouched, setSlugTouched] = useState(!!id);
  const [tagDraft, setTagDraft] = useState(initial.tags.join(", "));

  const savedP = useMemo(() => JSON.parse(saved) as PressInput, [saved]);
  const dirty = JSON.stringify(p) !== saved;
  const live = !!id && savedP.status === "published" && !isEmbargoed(savedP);
  const scheduled = !!id && isEmbargoed(savedP);
  const checks = useMemo(() => pressSeoChecks(p), [p]);
  const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
  const schema = useMemo(() => parseCustomSchema(p.customSchema), [p.customSchema]);
  const desc = effectiveDescription(p);
  const title = p.metaTitle || `${p.headline || "Headline"} | Agman Rajpurohit`;

  const set = <K extends keyof PressInput>(k: K, v: PressInput[K]) => setP((x) => ({ ...x, [k]: v }));
  const setHeadline = (headline: string) => setP((x) => ({ ...x, headline, ...(slugTouched ? {} : { slug: pressSlugify(headline) }) }));

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  async function upload(file: File): Promise<string | null> {
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/admin/blog/media", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    setUploading(false);
    if (!res.ok) {
      setNotice({ ok: false, text: data.error ?? "Upload failed." });
      return null;
    }
    return data.url as string;
  }

  const save = useCallback(
    async (mode: "draft" | "publish") => {
      setBusy(mode);
      setNotice(null);
      setErrors({});
      const body = { ...p, status: mode === "publish" ? "published" : "draft" };
      const res = await fetch(id ? `/api/admin/press/${id}` : "/api/admin/press", { method: id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      setBusy("");
      if (!res.ok) {
        setErrors(data.errors ?? {});
        return setNotice({ ok: false, text: data.error ?? (res.status === 401 ? "Your session has expired. Sign in again in another tab, then save." : "Some fields need fixing (marked below).") });
      }
      const r = data.release as PressInput & { id: number };
      const clean: PressInput = { ...(Object.fromEntries(Object.keys(p).map((k) => [k, (r as Record<string, unknown>)[k]])) as PressInput) };
      setP(clean);
      setSaved(JSON.stringify(clean));
      setTagDraft(clean.tags.join(", "));
      const embargo = isEmbargoed(clean);
      setNotice({ ok: true, text: mode === "draft" ? (live ? "Moved back to draft. It's no longer public." : "Draft saved.") : embargo ? `Scheduled: goes live ${new Date(clean.publishedAt!).toLocaleString()}.` : live ? "Updated. The live release now shows these changes." : "Published. It's live on Latest News." });
      if (!id) router.replace(`/admin/press/${r.id}`);
      else router.refresh();
    },
    [p, id, live, router],
  );

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!busy) save(live || scheduled ? "publish" : "draft");
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [save, busy, live, scheduled]);

  const err = (k: string) => errors[k];

  return (
    <div className="pb-24">
      {/* Action bar */}
      <div className="sticky top-0 z-30 -mx-[var(--gutter)] border-b border-line bg-ink/90 px-[var(--gutter)] py-3 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Link href="/admin/press" className="t-label hover:!text-bone">
            ← Press releases
          </Link>
          <span className={`rounded-full border px-2.5 py-0.5 text-xs ${live ? "border-[#4fd18b]/50 text-[#4fd18b]" : scheduled ? "border-[#f0b64a]/50 text-[#f0b64a]" : "border-line-2 text-bone-dim"}`}>{live ? "Live" : scheduled ? "Scheduled" : "Draft"}</span>
          {dirty && <span className="t-label !text-[#f0b64a]">Unsaved changes</span>}
          {notice && <span className={`text-sm ${notice.ok ? "text-[#4fd18b]" : "text-ember-soft"}`}>{notice.text}</span>}
          <div className="flex w-full flex-wrap gap-2 sm:ml-auto sm:w-auto">
            {live && (
              <a href={pressPath(savedP.slug)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost !h-10 !px-3 sm:!px-4">
                View live ↗
              </a>
            )}
            <button type="button" className="btn btn-ghost !h-10 !px-3 disabled:opacity-50 sm:!px-4" disabled={!!busy} onClick={() => save("draft")}>
              {busy === "draft" ? "Saving…" : live || scheduled ? "Unpublish" : "Save draft"}
            </button>
            <button type="button" className="btn btn-primary !h-10 !px-4 disabled:opacity-50 sm:!px-5" disabled={!!busy} onClick={() => save("publish")}>
              {busy === "publish" ? "Saving…" : live ? "Update" : p.publishedAt && new Date(p.publishedAt).getTime() > Date.now() ? "Schedule" : "Publish"}
            </button>
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
        {/* Release */}
        <div className="min-w-0 space-y-6">
          <Panel title="Headline" hint="The news in one line, with the focus keyword near the start. This is the page's H1.">
            <Field label="Headline" error={err("headline")} hint={<>Aim for 50–90 characters. <Count n={p.headline.length} ideal={[50, 90]} max={110} /></>}>
              <textarea className={`${input} resize-y text-lg font-semibold`} rows={2} value={p.headline} onChange={(e) => setHeadline(e.target.value)} maxLength={180} placeholder="Agman Rajpurohit launches … for … in Ahmedabad" />
            </Field>
            <Field label="Subheadline" error={err("subheadline")} hint="One or two sentences that add the key detail. Also used as the summary on the news list.">
              <textarea className={`${input} resize-y`} rows={2} value={p.subheadline} onChange={(e) => set("subheadline", e.target.value)} maxLength={300} />
            </Field>
          </Panel>

          <Panel title="Dateline and release date" hint="Newswire style: the release opens with CITY, Country, Date —">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="City" error={err("datelineCity")}>
                <input className={input} value={p.datelineCity} onChange={(e) => set("datelineCity", e.target.value)} maxLength={60} />
              </Field>
              <Field label="Country">
                <input className={input} value={p.datelineCountry} onChange={(e) => set("datelineCountry", e.target.value)} maxLength={60} />
              </Field>
              <Field label="Release date & time" hint="Empty = when you publish. A future time schedules it (embargo).">
                <input type="datetime-local" className={`${input} [color-scheme:dark]`} value={toLocalInput(p.publishedAt)} onChange={(e) => set("publishedAt", fromLocalInput(e.target.value))} />
              </Field>
            </div>
            <p className="rounded border border-line bg-ink-2/60 px-3 py-2 text-sm text-bone">
              <span className="t-label mr-2">Preview</span>
              {datelineText(p)} —
            </p>
          </Panel>

          <Panel title="Featured image" hint="Optional. 1200×630 works best: it's also the social share image unless you set one below.">
            {p.coverImage ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[12rem_1fr]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.coverImage} alt="" className="aspect-[1200/630] w-full rounded border border-line object-cover" />
                <div className="space-y-2">
                  <Field label="Alt text" error={err("coverAlt")} hint="Describe what's in the image.">
                    <input className={input} value={p.coverAlt} onChange={(e) => set("coverAlt", e.target.value)} maxLength={200} />
                  </Field>
                  <div className="flex gap-3 text-sm">
                    <button type="button" className="link-u text-bone" onClick={() => setPicker("cover")}>
                      Replace
                    </button>
                    <button type="button" className="link-u text-ember-soft" onClick={() => setP((x) => ({ ...x, coverImage: null, coverAlt: "" }))}>
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setPicker("cover")} className="w-full rounded border border-dashed border-line-2 px-4 py-8 text-sm text-bone-dim hover:border-bone hover:text-bone">
                Choose or upload an image
              </button>
            )}
          </Panel>

          <section className="border border-line">
            <div className="p-4 md:p-5">
              <h2 className="t-label !text-bone">Release body</h2>
              <p className="mt-1 text-xs text-mute">
                Lead paragraph first: who, what, when, where and why in 2–3 sentences, with the focus keyword. Then details, context and a link to a relevant page. Paste from Google Docs or Word
                is fine.
              </p>
              {err("bodyHtml") && <p className="mt-2 text-xs text-ember-soft">{err("bodyHtml")}</p>}
            </div>
            <div className="border-t border-line">
              <VisualEditor value={p.bodyHtml} onChange={(v) => set("bodyHtml", v)} onUploadImage={upload} uploading={uploading} label="Release body" placeholder="Write the lead paragraph: who, what, when, where, why…" />
            </div>
          </section>

          <Panel title="Key highlights" hint="Optional: 3–5 short bullet points journalists can lift.">
            <ol className="space-y-2">
              {p.highlights.map((h, i) => (
                <li key={i} className="flex gap-2">
                  <input className={input} value={h} onChange={(e) => set("highlights", p.highlights.map((x, k) => (k === i ? e.target.value : x)))} maxLength={240} aria-label={`Highlight ${i + 1}`} />
                  <button type="button" className="shrink-0 rounded border border-line-2 px-3 text-sm text-bone-dim hover:border-ember hover:text-ember" onClick={() => set("highlights", p.highlights.filter((_, k) => k !== i))} aria-label="Remove highlight">
                    ✕
                  </button>
                </li>
              ))}
            </ol>
            {p.highlights.length < 8 && (
              <button type="button" className="rounded-full border border-dashed border-line-2 px-4 py-2 text-sm text-bone-dim hover:border-bone hover:text-bone" onClick={() => set("highlights", [...p.highlights, ""])}>
                + Add highlight
              </button>
            )}
          </Panel>

          <Panel title="Quote" hint="Optional but recommended: a real quote with name and role.">
            <Field label="Quote" error={err("quote.text")}>
              <textarea className={`${input} resize-y`} rows={3} value={p.quote.text} onChange={(e) => set("quote", { ...p.quote, text: e.target.value })} maxLength={800} />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Name" error={err("quote.name")}>
                <input className={input} value={p.quote.name} onChange={(e) => set("quote", { ...p.quote, name: e.target.value })} maxLength={80} />
              </Field>
              <Field label="Role / company">
                <input className={input} value={p.quote.role} onChange={(e) => set("quote", { ...p.quote, role: e.target.value })} maxLength={120} placeholder="SEO & Digital Marketing Specialist" />
              </Field>
            </div>
          </Panel>

          <Panel title="About (boilerplate)" hint="The standard closing paragraph about you. Pre-filled; edit once and reuse.">
            <Field label="Heading">
              <input className={input} value={p.boilerplateTitle} onChange={(e) => set("boilerplateTitle", e.target.value)} maxLength={120} />
            </Field>
            <Field label="Paragraph" error={err("boilerplate")}>
              <textarea className={`${input} resize-y`} rows={4} value={p.boilerplate} onChange={(e) => set("boilerplate", e.target.value)} maxLength={1500} />
            </Field>
          </Panel>

          <Panel title="Media contact" hint="Shown beside the release so journalists can reach you.">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="Name">
                <input className={input} value={p.contact.name} onChange={(e) => set("contact", { ...p.contact, name: e.target.value })} maxLength={80} />
              </Field>
              <Field label="Email" error={err("contact.email")}>
                <input type="email" className={input} value={p.contact.email} onChange={(e) => set("contact", { ...p.contact, email: e.target.value })} maxLength={200} />
              </Field>
              <Field label="Phone">
                <input className={input} value={p.contact.phone} onChange={(e) => set("contact", { ...p.contact, phone: e.target.value })} maxLength={40} />
              </Field>
            </div>
          </Panel>
        </div>

        {/* Settings + SEO */}
        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <Panel title={`SEO checklist · ${score}%`}>
            <div className="h-1.5 overflow-hidden rounded-full bg-line">
              <div className={`h-full ${score >= 80 ? "bg-[#4fd18b]" : score >= 50 ? "bg-[#f0b64a]" : "bg-ember"}`} style={{ width: `${score}%` }} />
            </div>
            <ul className="space-y-1.5 text-sm">
              {checks.map((c) => (
                <li key={c.label} className="flex gap-2">
                  <span aria-hidden="true" className={c.ok ? "text-[#4fd18b]" : "text-mute"}>
                    {c.ok ? "✓" : "○"}
                  </span>
                  <span className={c.ok ? "text-bone" : "text-bone-dim"}>{c.label}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="URL and category">
            <Field label="URL" error={err("slug")} hint={`${siteUrl.replace(/^https?:\/\//, "")}${pressPath(p.slug || "your-release")}`}>
              <div className="flex items-center rounded border border-line-2 bg-ink-2 focus-within:border-bone">
                <span className="t-mono pl-3 text-sm text-mute">/news/</span>
                <input
                  className="t-mono w-full min-w-0 bg-transparent px-1 py-2.5 text-sm text-bone outline-none"
                  value={p.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
                  }}
                  onBlur={() => set("slug", pressSlugify(p.slug))}
                  aria-label="URL"
                />
              </div>
            </Field>
            {live && savedP.slug !== p.slug && <p className="text-xs text-[#f0b64a]">The old URL will redirect here (301) when you update.</p>}
            <Field label="Category">
              <select className={input} value={p.category} onChange={(e) => set("category", e.target.value)}>
                {[...new Set([...PRESS_CATEGORIES, p.category].filter(Boolean))].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Tags" hint="Comma separated.">
              <input
                className={input}
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onBlur={() => set("tags", tagDraft.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 12))}
                placeholder="SEO, Ahmedabad"
              />
            </Field>
          </Panel>

          <Panel title="Search and social">
            <Field label="Focus keyword" hint="The phrase people would search to find this news.">
              <input className={input} value={p.focusKeyword} onChange={(e) => set("focusKeyword", e.target.value)} maxLength={80} />
            </Field>
            <Field label="SEO title" hint={<>Empty = headline + “| Agman Rajpurohit”. <Count n={title.length} ideal={[30, 65]} max={70} /></>}>
              <input className={input} value={p.metaTitle} onChange={(e) => set("metaTitle", e.target.value)} maxLength={120} placeholder={p.headline} />
            </Field>
            <Field label="Meta description" hint={<>Empty = the subheadline. <Count n={desc.length} ideal={[110, 160]} max={170} /></>}>
              <textarea className={`${input} resize-y`} rows={3} value={p.metaDescription} onChange={(e) => set("metaDescription", e.target.value)} maxLength={320} placeholder={p.subheadline} />
            </Field>
            <div className="rounded border border-line bg-[#fff] p-3 font-[arial,sans-serif]">
              <p className="truncate text-xs text-[#4d5156]">{siteUrl.replace(/^https?:\/\//, "")} › news › {p.slug || "…"}</p>
              <p className="line-clamp-2 text-[1.05rem] leading-snug text-[#1a0dab]">{title}</p>
              <p className="line-clamp-2 text-xs text-[#4d5156]">{desc || "Add a subheadline or meta description."}</p>
            </div>
            <div>
              <span className="t-label mb-1.5 block">Social share image</span>
              {p.ogImage ? (
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.ogImage} alt="" className="aspect-[1200/630] w-28 rounded border border-line object-cover" />
                  <div className="flex gap-3 text-sm">
                    <button type="button" className="link-u text-bone" onClick={() => setPicker("og")}>
                      Replace
                    </button>
                    <button type="button" className="link-u text-ember-soft" onClick={() => set("ogImage", null)}>
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" className="link-u text-sm text-bone" onClick={() => setPicker("og")}>
                  Choose a different image for social (optional)
                </button>
              )}
              {err("ogImage") && <p className="mt-1 text-xs text-ember-soft">{err("ogImage")}</p>}
            </div>
            <Field label="Canonical URL" error={err("canonicalUrl")} hint="Only if this release was first published elsewhere (e.g. a newswire).">
              <input className={input} value={p.canonicalUrl} onChange={(e) => set("canonicalUrl", e.target.value)} placeholder="https://…" inputMode="url" />
            </Field>
            <label className="flex items-start gap-2 text-sm text-bone">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#ff5a1f]" checked={p.noindex} onChange={(e) => set("noindex", e.target.checked)} />
              <span>
                Hide from search engines (noindex)
                <span className="block text-xs text-mute">Also leaves it out of the sitemap and RSS feed.</span>
              </span>
            </label>
          </Panel>

          <Panel title="Structured data" hint="NewsArticle (with dateline), breadcrumbs and author are added automatically.">
            <textarea className={`${input} t-mono min-h-[7rem] resize-y text-xs`} value={p.customSchema} onChange={(e) => set("customSchema", e.target.value)} placeholder="Extra JSON-LD (optional)" spellCheck={false} aria-label="Custom schema" />
            <p className={`text-xs ${err("customSchema") || !schema.ok ? "text-ember-soft" : "text-mute"}`}>
              {err("customSchema") || (!schema.ok ? schema.error : schema.types.length ? `Valid: ${schema.types.join(", ")}` : "Optional.")}
            </p>
          </Panel>
        </aside>
      </div>

      <MediaPicker
        open={picker !== null}
        onClose={() => setPicker(null)}
        title={picker === "og" ? "Choose a social share image" : "Choose the featured image"}
        onPick={(m) => {
          if (picker === "cover") setP((x) => ({ ...x, coverImage: m.url, coverAlt: x.coverAlt || m.alt }));
          else set("ogImage", m.url);
          setPicker(null);
        }}
      />
    </div>
  );
}
