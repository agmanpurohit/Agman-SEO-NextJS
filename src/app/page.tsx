import { pageMeta, webPageJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { Hero } from "@/components/home/Hero";
import { IndexBand } from "@/components/home/IndexBand";
import { Approach } from "@/components/home/Approach";
import { Disciplines } from "@/components/home/Disciplines";
import { Signals } from "@/components/home/Signals";
import { SelectedWork } from "@/components/home/SelectedWork";
import { JourneyPreview } from "@/components/home/JourneyPreview";
import { Closing } from "@/components/home/Closing";
import { AuditTeaser } from "@/components/home/AuditTeaser";
import { withSeo } from "@/lib/site/seo";
import { PageSchema } from "@/components/seo/PageSchema";
import { homeClosing } from "@/content/home";

const TITLE = "Agman Rajpurohit | SEO Specialist in India";
// Target keywords (keep exactly as written): seo specialist ahmedabad,
// digital marketing consultant ahmedabad, business growth specialist ahmedabad.
const DESCRIPTION =
  "Agman Rajpurohit: SEO specialist Ahmedabad, digital marketing consultant Ahmedabad and business growth specialist Ahmedabad. More traffic, more leads.";

export const generateMetadata = () => withSeo(pageMeta({
  title: TITLE,
  absoluteTitle: true,
  description: DESCRIPTION,
  path: "/",
  socialTitle: "Agman Rajpurohit, SEO specialist in India",
}));

export default function HomePage() {
  return (
    <>
      <PageSchema path={"/"} />
      <JsonLd data={webPageJsonLd({ type: "ProfilePage", name: TITLE, description: DESCRIPTION, path: "/" })} />
      <Hero />
      <IndexBand />
      <Approach />
      <Disciplines />
      <Signals />
      <SelectedWork />
      <JourneyPreview />
      <AuditTeaser />
      <Closing body={homeClosing} />
    </>
  );
}
