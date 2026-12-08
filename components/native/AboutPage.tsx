import { Closing, Points, Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Rich } from "@/components/site/Copy";
import type { NativeRouteProps } from "./registry";

type SectionItem = { title?: string; body?: string };
type AboutSection = {
  id: string;
  title?: string;
  body?: string;
  items?: SectionItem[];
  steps?: SectionItem[];
};

export function AboutPage({ content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as AboutSection[];

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <article>
        {sections.map((section) => (
          <Section key={section.id} id={section.id} title={section.title} lead={section.body ? <Rich text={section.body} /> : undefined}>
            {section.items?.length ? (
              <Points
                items={section.items.map((item) => ({
                  title: item.title,
                  text: <Rich text={item.body ?? ""} />,
                }))}
              />
            ) : null}
          </Section>
        ))}

        {content.faq?.length ? (
          <Section id="faq" title="Questions people ask about Vidshift">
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
          id="try-the-tool"
          title="See what the converter does"
          line="The whole converter runs in this browser tab, nothing uploaded."
          action={
            <a className="btn btn-primary" href="/">
              Convert a video free
            </a>
          }
        />
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default AboutPage;
