import { Cards, Closing, Points, Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Rich } from "@/components/site/Copy";
import { ConverterTool } from "./ConverterTool";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

type SectionItem = { title?: string; body?: string };
type SectionImage = { src: string; alt: string; credit?: string; sourceUrl?: string };
type HomeSection = {
  id: string;
  title?: string;
  body?: string;
  items?: SectionItem[];
  steps?: SectionItem[];
  image?: SectionImage;
};

function Figure({ image }: { image?: SectionImage }) {
  if (!image) return null;
  return (
    <figure>
      <img src={image.src} alt={image.alt} width={640} height={400} loading="lazy" />
      {image.credit ? (
        <figcaption>
          {image.credit}
          {image.sourceUrl ? (
            <>
              {" · "}
              <a href={image.sourceUrl} target="_blank" rel="noopener noreferrer">
                {new URL(image.sourceUrl).hostname}
              </a>
            </>
          ) : null}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function HomePage({ content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as HomeSection[];
  const byId = (id: string) => sections.find((section) => section.id === id);
  const converter = byId("converter");
  const supported = byId("supported-inputs");
  const verify = byId("verify-playback");
  const limits = byId("example-and-limits");
  const after = sections.filter((section) => !["converter", "supported-inputs", "verify-playback", "example-and-limits"].includes(section.id));
  const strings = uiStringsFor();

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        {/* First screen: the headline, one sentence, and the tool. */}
        <Section id="converter" level={1} title={content.h1} lead={converter?.body}>
          <ConverterTool strings={strings} />
          <p className="home-freeline">
            <a href="/pricing/">See what the paid plans add</a>.
          </p>
        </Section>

        {converter?.items ? (
          <Section id="what-it-is" title="What the converter does" band>
            <Points
              items={converter.items.map((item) => ({ title: item.title, text: <Rich text={item.body ?? ""} /> }))}
            />
          </Section>
        ) : null}

        {supported ? (
          <Section
            id={supported.id}
            title={supported.title}
            lead={supported.body}
            aside={<Figure image={supported.image} />}
          >
            <Points items={(supported.items ?? []).map((item) => ({ title: item.title, text: <Rich text={item.body ?? ""} /> }))} />
          </Section>
        ) : null}

        {verify ? (
          <Section
            id={verify.id}
            title={verify.title}
            lead={verify.body}
            band
            aside={<Figure image={verify.image} />}
          >
            <Cards>
              {(verify.steps ?? []).map((step) => (
                <article key={step.title} className="ss-card">
                  <h3>{step.title}</h3>
                  <p><Rich text={step.body ?? ""} /></p>
                </article>
              ))}
            </Cards>
          </Section>
        ) : null}

        {limits ? (
          <Section id={limits.id} title={limits.title} lead={limits.body}>
            <Points items={(limits.items ?? []).map((item) => ({ title: item.title, text: <Rich text={item.body ?? ""} /> }))} />
          </Section>
        ) : null}

        {after.map((section) => (
          <Section key={section.id} id={section.id} title={section.title} lead={section.body} band>
            <Points items={(section.items ?? []).map((item) => ({ title: item.title, text: <Rich text={item.body ?? ""} /> }))} />
          </Section>
        ))}

        {content.faq?.length ? (
          <Section id="faq" title="Questions about converting">
            <div className="faq-list">
              {content.faq.map((item) => (
                <details key={item.question} className="faq-item">
                  <summary>{item.question}</summary>
                  <p><Rich text={item.answer} /></p>
                </details>
              ))}
            </div>
          </Section>
        ) : null}

        <Closing
          id="convert-again"
          title="Convert MOV to MP4 now"
          line="One file, your browser, nothing uploaded."
          action={
            <a className="btn btn-primary" href="#converter">
              Convert my video now
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default HomePage;
