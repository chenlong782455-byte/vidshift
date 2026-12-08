import { Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Rich } from "@/components/site/Copy";
import type { NativeRouteProps } from "./registry";

type SectionItem = { title?: string; body?: string };
type LegalSection = {
  id: string;
  title?: string;
  body?: string;
  items?: SectionItem[];
};

export function PrivacyPage({ content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as LegalSection[];

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <article>
        {sections.map((section) => (
          <Section key={section.id} id={section.id} title={section.title}>
            <p>
              <Rich text={section.body ?? ""} />
            </p>
            {section.items?.length ? (
              <ul className="legal-list">
                {section.items.map((item) => (
                  <li key={item.title}>
                    {item.title ? <strong>{item.title}</strong> : null}
                    {item.body ? (
                      <>
                        {item.title ? " — " : ""}
                        <Rich text={item.body} />
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </Section>
        ))}
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default PrivacyPage;
