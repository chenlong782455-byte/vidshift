import { Cards, Closing, Points, Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Rich } from "@/components/site/Copy";
import { ConverterTool } from "./ConverterTool";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

type SectionItem = { title?: string; body?: string };
type SectionImage = { src: string; alt: string; credit?: string; sourceUrl?: string };
type ToolSection = {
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

export function ConvertVideoToMp4Page({ content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as ToolSection[];
  // The tool is the first screen; the frozen sections follow in their order, and
  // the page ends back at the tool.
  const rest = sections.filter((section) => section.id !== "closing");
  const strings = uiStringsFor();

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Section id="converter" level={1} title={content.h1}>
          <ConverterTool strings={strings} />
        </Section>

        {rest.map((section) => (
          <Section
            key={section.id}
            id={section.id}
            title={section.title}
            lead={section.body ? <Rich text={section.body} /> : undefined}
            band={section.id === "how-it-works"}
            aside={<Figure image={section.image} />}
          >
            {section.items?.length ? (
              <Points
                items={section.items.map((item) => ({
                  title: item.title,
                  text: <Rich text={item.body ?? ""} />,
                }))}
              />
            ) : null}
            {section.steps?.length ? (
              <Cards>
                {section.steps.map((step) => (
                  <article key={step.title} className="ss-card">
                    <h3>{step.title}</h3>
                    <p>
                      <Rich text={step.body ?? ""} />
                    </p>
                  </article>
                ))}
              </Cards>
            ) : null}
          </Section>
        ))}

        {content.faq?.length ? (
          <Section id="faq" title="Questions about converting MOV to MP4">
            <div className="faq-list">
              {content.faq.map((item) => (
                <details key={item.question} className="faq-item">
                  <summary>{item.question}</summary>
                  <p>
                    <Rich text={item.answer} />
                  </p>
                </details>
              ))}
            </div>
          </Section>
        ) : null}

        <Closing
          id="convert-now"
          title="Convert your MOV now"
          line="Drop the file in, watch it convert, download the MP4."
          action={
            <a className="btn btn-primary" href="#converter">
              Convert a MOV to MP4
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default ConvertVideoToMp4Page;
