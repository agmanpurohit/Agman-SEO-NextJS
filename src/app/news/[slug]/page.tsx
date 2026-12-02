import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLiveRelease, listLiveReleases } from "@/lib/press/db";
import { datelineText, effectiveDescription, pressPath, type PressRelease } from "@/lib/press/types";
import { renderContent } from "@/lib/blog/markdown";
import { parseCustomSchema } from "@/lib/blog/custom-schema";
import { breadcrumbJsonLd, absUrl } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { PageSchema } from "@/components/seo/PageSchema";
import { TLink } from "@/components/ui/TLink";
import { ButtonLink } from "@/components/ui/Buttons";
import { COVER_ASPECT, Cover } from "@/components/blog/PostCard";
import { ShareLinks } from "@/components/blog/ShareLinks";
import { NewsCard, fmtNewsDate } from "@/components/news/NewsCard";
import { site } from "@/content/site";
import { withSeo } from "@/lib/site/seo";

export const revalidate = 60;
export const dynamicParams = true;

const abs = (u: string | null) => (!u ? null : u.startsWith("/") ? `${site.url}${u}` : u);

export async function generateStaticParams() {
  try {
    return (await listLiveReleases()).map((r) => ({ slug: r.slug }));
  } catch {
    return [];
  }
}

async function load(slug: string): Promise<PressRelease | null> {
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return null;
  try {
    return await getLiveRelease(slug);
  } catch (e) {
    console.error("press release load failed", e);
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const r = await load((await params).slug);
  if (!r) return { title: "Release not found", robots: { index: false } };
  const path = pressPath(r.slug);
  const url = absUrl(path);
  const description = effectiveDescription(r);
  const image = abs(r.ogImage) ?? abs(r.coverImage);
  const base: Metadata = {
    // A custom SEO title is used exactly as written; otherwise the site name is appended.
    title: r.metaTitle ? { absolute: r.metaTitle } : r.headline,
    description,
    keywords: [r.focusKeyword, ...r.tags].filter(Boolean),
    alternates: { canonical: r.canonicalUrl || url, types: { "application/rss+xml": [{ url: "/news/feed.xml", title: `${site.name}: press releases` }] } },
    robots: { index: !r.noindex, follow: true, googleBot: { index: !r.noindex, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
    authors: [{ name: site.name, url: site.url }],
    openGraph: {
      type: "article",
      url,
      title: r.metaTitle || r.headline,
      description,
      siteName: site.name,
      locale: "en_IN",
      publishedTime: r.publishedAt ?? undefined,
      modifiedTime: r.updatedAt,
      authors: [site.url],
      section: r.category || "Press release",
      tags: r.tags,
      images: image ? [{ url: image, alt: r.coverAlt || r.headline }] : [{ url: "/opengraph-image", width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image", title: r.metaTitle || r.headline, description, images: image ? [image] : ["/opengraph-image"] },
  };
  return withSeo(base, path);
}

export default async function PressReleasePage({ params }: { params: Promise<{ slug: string }> }) {
  const r = await load((await params).slug);
  if (!r) notFound();

  const path = pressPath(r.slug);
  const url = absUrl(path);
  const dateline = datelineText(r);
  const { html } = renderContent(r.bodyHtml, "html");
  const image = abs(r.coverImage);
  const edited = r.publishedAt && new Date(r.updatedAt).getTime() - new Date(r.publishedAt).getTime() > 86_400_000;
  const more = (await listLiveReleases().catch(() => [])).filter((x) => x.id !== r.id).slice(0, 3);

  const newsLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    "@id": `${url}#release`,
    headline: r.headline.slice(0, 110),
    alternativeHeadline: r.subheadline || undefined,
    description: effectiveDescription(r),
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    datePublished: r.publishedAt,
    dateModified: r.updatedAt,
    dateline,
    articleSection: r.category || "Press release",
    genre: "Press release",
    keywords: [r.focusKeyword, ...r.tags].filter(Boolean).join(", ") || undefined,
    wordCount: r.wordCount,
    inLanguage: "en",
    author: { "@type": "Person", "@id": `${site.url}/#person`, name: site.name, url: site.url },
    publisher: { "@id": `${site.url}/#person` },
    ...(image ? { image: [image] } : {}),
    ...(r.datelineCity ? { locationCreated: { "@type": "Place", name: [r.datelineCity, r.datelineCountry].filter(Boolean).join(", ") } } : {}),
  };
  const custom = parseCustomSchema(r.customSchema);

  return (
    <>
      <JsonLd data={newsLd} />
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Latest News", path: "/news" }, { name: r.headline, path }])} />
      {custom.ok && custom.blocks.map((b, i) => <JsonLd key={`custom-${i}`} data={b} />)}
      <PageSchema path={path} />

      <article className="pt-[calc(var(--header-h)+2.5rem)] md:pt-[calc(var(--header-h)+4rem)]">
        <header className="wrap">
          <nav aria-label="Breadcrumb" className="t-label flex flex-wrap items-center gap-2">
            <TLink href="/" className="hover:!text-bone">
              Home
            </TLink>
            <span aria-hidden="true">/</span>
            <TLink href="/news" className="hover:!text-bone">
              Latest News
            </TLink>
            <span aria-hidden="true">/</span>
            <span className="ember">{r.category || "Press release"}</span>
          </nav>
          <p className="t-label mt-8 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="rounded-full border border-ember/60 px-2.5 py-0.5 !text-bone">Press release</span>
            <span>For immediate release</span>
          </p>
          <h1 className="mt-5 max-w-[24ch] text-[clamp(2rem,4.8vw,4.2rem)] leading-[1.04] font-bold tracking-[-0.035em] text-bone">{r.headline}</h1>
          {r.subheadline && <p className="t-lead mt-6 max-w-[48rem] text-bone-dim">{r.subheadline}</p>}
          <p className="t-label mt-8 flex flex-wrap gap-x-5 gap-y-1 border-y border-line py-4">
            <span>
              Released <time dateTime={r.publishedAt ?? undefined} className="!text-bone">{fmtNewsDate(r.publishedAt)}</time>
            </span>
            {edited && (
              <span>
                Updated <time dateTime={r.updatedAt} className="!text-bone">{fmtNewsDate(r.updatedAt)}</time>
              </span>
            )}
            <span>
              By <span translate="no" className="notranslate !text-bone">{site.name}</span>
            </span>
          </p>
        </header>

        {r.coverImage && (
          <figure className="wrap mt-10">
            <Cover src={r.coverImage} alt={r.coverAlt || r.headline} sizes="(min-width: 1760px) 1650px, 100vw" priority className={`${COVER_ASPECT} border border-line`} />
            {r.coverAlt && <figcaption className="t-label mt-3 !normal-case !tracking-normal text-sm">{r.coverAlt}</figcaption>}
          </figure>
        )}

        <div className="wrap mt-12 grid gap-12 md:mt-16 lg:grid-cols-[minmax(0,1fr)_280px] xl:gap-16">
          <div className="min-w-0 max-w-[52rem]">
            {/* Dateline opens the release, newswire style. */}
            <p className="mb-6 text-[1.02rem] font-semibold tracking-wide text-bone">{`${dateline} —`}</p>
            <div id="release-body" className="blog-prose" dangerouslySetInnerHTML={{ __html: html }} />

            {r.highlights.length > 0 && (
              <section aria-labelledby="highlights-title" className="mt-12 border border-line bg-ink-2/60 p-6 md:p-8">
                <h2 id="highlights-title" className="t-label !text-bone">
                  Key highlights
                </h2>
                <ul className="mt-5 space-y-3">
                  {r.highlights.map((h, i) => (
                    <li key={i} className="flex gap-3 text-bone">
                      <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rotate-45 bg-ember" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {r.quote.text && (
              <figure className="mt-12 border-l-2 border-ember pl-6 md:pl-8">
                <blockquote className="text-[clamp(1.25rem,2.2vw,1.7rem)] leading-[1.35] font-medium tracking-[-0.01em] text-bone">“{r.quote.text}”</blockquote>
                {r.quote.name && (
                  <figcaption className="t-label mt-4">
                    — <span className="!text-bone">{r.quote.name}</span>
                    {r.quote.role ? `, ${r.quote.role}` : ""}
                  </figcaption>
                )}
              </figure>
            )}

            {r.boilerplate && (
              <section aria-labelledby="about-title" className="mt-14 border-t border-line pt-8">
                <h2 id="about-title" className="text-xl font-semibold tracking-tight text-bone">
                  {r.boilerplateTitle || `About ${site.name}`}
                </h2>
                <p className="t-body mt-3 whitespace-pre-line">{r.boilerplate}</p>
              </section>
            )}

            <p className="mt-12 text-center text-lg tracking-[0.5em] text-bone-dim" aria-label="End of press release">
              ###
            </p>

            {r.tags.length > 0 && (
              <ul className="mt-10 flex flex-wrap gap-2" aria-label="Tags">
                {r.tags.map((t) => (
                  <li key={t} className="rounded-full border border-line-2 px-3 py-1 text-xs text-bone-dim">
                    #{t}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-8">
              <ShareLinks url={url} title={r.headline} />
            </div>
          </div>

          <aside aria-label="Media contact" className="space-y-6 lg:sticky lg:top-[calc(var(--header-h)+2rem)] lg:self-start">
            {(r.contact.email || r.contact.phone) && (
              <div className="border border-line p-5">
                <h2 className="t-label ember">Media contact</h2>
                {r.contact.name && (
                  <p translate="no" className="notranslate mt-3 font-medium text-bone">
                    {r.contact.name}
                  </p>
                )}
                <ul className="mt-2 space-y-1.5 text-sm">
                  {r.contact.email && (
                    <li>
                      <a translate="no" href={`mailto:${r.contact.email}`} className="link-u break-all text-bone-dim hover:text-bone">
                        {r.contact.email}
                      </a>
                    </li>
                  )}
                  {r.contact.phone && (
                    <li>
                      <a translate="no" href={`tel:${r.contact.phone.replace(/[^\d+]/g, "")}`} className="link-u text-bone-dim hover:text-bone">
                        {r.contact.phone}
                      </a>
                    </li>
                  )}
                </ul>
              </div>
            )}
            <div className="border border-line p-5">
              <p className="t-label">More</p>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <TLink href="/news" className="link-u text-bone">
                    All press releases
                  </TLink>
                </li>
                <li>
                  <a href="/news/feed.xml" className="link-u text-bone">
                    RSS feed ↗
                  </a>
                </li>
                <li>
                  <TLink href="/contact" className="link-u text-bone">
                    Contact page
                  </TLink>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </article>

      {more.length > 0 && (
        <section aria-labelledby="more-news-title" className="section mt-16 border-t border-line">
          <div className="wrap">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="more-news-title" className="t-h2">
                More news
              </h2>
              <ButtonLink href="/news" variant="ghost">
                All releases
              </ButtonLink>
            </div>
            <div className="mt-10 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
              {more.map((x) => (
                <NewsCard key={x.id} r={x} headingLevel="h3" />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
