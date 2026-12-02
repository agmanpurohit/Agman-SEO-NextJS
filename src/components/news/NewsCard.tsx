import { TLink } from "@/components/ui/TLink";
import { COVER_ASPECT, Cover } from "@/components/blog/PostCard";
import { pressPath, type PressSummary } from "@/lib/press/types";

export const fmtNewsDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }) : "";

/** One release in a list: dateline, headline, summary. The cover shows when there is one. */
export function NewsCard({ r, priority, headingLevel = "h2" }: { r: PressSummary; priority?: boolean; headingLevel?: "h2" | "h3" }) {
  const H = headingLevel;
  return (
    <article className="group h-full">
      <TLink href={pressPath(r.slug)} className="flex h-full flex-col" data-cursor="Read">
        {r.coverImage && (
          <Cover src={r.coverImage} alt={r.coverAlt || r.headline} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" priority={priority} className={`${COVER_ASPECT} mb-5 border border-line transition-colors duration-500 group-hover:border-ember/60`} />
        )}
        <p className="t-label flex flex-wrap gap-x-3 gap-y-1">
          <span className="ember">{r.category || "Press release"}</span>
          <time dateTime={r.publishedAt ?? undefined}>{fmtNewsDate(r.publishedAt)}</time>
        </p>
        <H className="mt-3 text-[clamp(1.3rem,2vw,1.6rem)] leading-[1.15] font-semibold tracking-[-0.02em] text-bone transition-colors group-hover:text-ember">{r.headline}</H>
        {r.subheadline && <p className="t-body mt-3 line-clamp-3 text-sm">{r.subheadline}</p>}
        <span className="t-label mt-auto inline-flex items-center gap-2 pt-5 !text-bone transition-colors group-hover:!text-ember">
          Read release <span aria-hidden="true">→</span>
        </span>
      </TLink>
    </article>
  );
}
