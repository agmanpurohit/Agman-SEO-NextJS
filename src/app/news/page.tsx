import { pageMeta, breadcrumbJsonLd, webPageJsonLd, absUrl } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { PageHero } from "@/components/ui/PageHero";
import { Reveal } from "@/components/ui/motion";
import { ButtonLink } from "@/components/ui/Buttons";
import { NewsCard } from "@/components/news/NewsCard";
import { listLiveReleases } from "@/lib/press/db";
import { pressPath, type PressSummary } from "@/lib/press/types";
import { site } from "@/content/site";
import { withSeo } from "@/lib/site/seo";
import { PageSchema } from "@/components/seo/PageSchema";
import { ServicesStrip } from "@/components/services/ServicesStrip";

// Rebuilt at most every minute, and immediately whenever a release is published or edited.
export const revalidate = 60;

const TITLE = "Latest News and Press Releases";
const DESCRIPTION = "Press releases and announcements from Agman Rajpurohit: new services, launches, partnerships and milestones, with media contact details.";

export const generateMetadata = () =>
  withSeo({
    ...pageMeta({ title: TITLE, description: DESCRIPTION, path: "/news", socialTitle: "Latest news | Agman Rajpurohit" }),
    alternates: { canonical: absUrl("/news"), types: { "application/rss+xml": [{ url: "/news/feed.xml", title: `${site.name}: press releases` }] } },
  });

async function getReleases(): Promise<PressSummary[]> {
  try {
    return await listLiveReleases();
  } catch (e) {
    console.error("news list failed", e);
    return [];
  }
}

export default async function NewsPage() {
  const releases = await getReleases();
  const [latest, ...rest] = releases;

  const listLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Press releases",
    itemListElement: releases
      .filter((r) => !r.noindex)
      .slice(0, 50)
      .map((r, i) => ({ "@type": "ListItem", position: i + 1, url: absUrl(pressPath(r.slug)), name: r.headline })),
  };

  return (
    <>
      <PageSchema path="/news" />
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Latest News", path: "/news" }])} />
      <JsonLd data={webPageJsonLd({ type: "CollectionPage", name: TITLE, description: DESCRIPTION, path: "/news" })} />
      {releases.length > 0 && <JsonLd data={listLd} />}

      <PageHero
        index="06"
        title="Latest News"
        display={
          <>
            Press releases and <span className="ember">announcements.</span>
          </>
        }
        aside={
          <a href="/news/feed.xml" className="t-label link-u !text-bone">
            RSS feed ↗
          </a>
        }
      >
        <p>New services, launches, partnerships and milestones. Journalists: every release ends with a media contact you can reach directly.</p>
      </PageHero>

      <section aria-label="Press releases" className="wrap pb-20 md:pb-28">
        {!latest ? (
          <Reveal className="border border-dashed border-line-2 px-6 py-20 text-center">
            <p className="t-label ember">No releases yet</p>
            <p className="t-h3 mt-4">The first announcement is on its way.</p>
            <p className="t-body mx-auto mt-3 max-w-[32rem]">Meanwhile, read the blog or see recent results in the case studies.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <ButtonLink href="/blog">Read the blog</ButtonLink>
              <ButtonLink href="/work" variant="ghost">
                Case studies
              </ButtonLink>
            </div>
          </Reveal>
        ) : (
          <>
            <Reveal className="border-b border-line pb-14 md:pb-16">
              <p className="t-label mb-6 !text-bone">Latest release</p>
              <div className="max-w-[58rem]">
                <NewsCard r={latest} priority />
              </div>
            </Reveal>
            {rest.length > 0 && (
              <>
                <h2 className="t-label mt-14 !text-bone">Earlier releases</h2>
                <div className="mt-8 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
                  {rest.map((r) => (
                    <NewsCard key={r.id} r={r} headingLevel="h3" />
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </section>
      <ServicesStrip title="Want results worth announcing?" highlight={["seo-specialist", "digital-marketing", "local-seo"]} />
    </>
  );
}
