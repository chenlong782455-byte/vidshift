import { Points, Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Rich } from "@/components/site/Copy";
import { ContactForm } from "./ContactForm";
import type { NativeRouteProps } from "./registry";

type SectionItem = { title?: string; body?: string };
type ContactSection = {
  id: string;
  title?: string;
  body?: string;
  items?: SectionItem[];
};

export function ContactPage({ content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as ContactSection[];
  const writeAbout = sections.find((section) => section.id === "write-about");
  const rest = sections.filter((section) => section.id !== "write-about");

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <article>
        <Section id="contact" level={1} title={content.h1}>
          <ContactForm />
        </Section>

        {writeAbout ? (
          <Section id={writeAbout.id} title={writeAbout.title} lead={writeAbout.body ? <Rich text={writeAbout.body} /> : undefined} band>
            <Points
              items={(writeAbout.items ?? []).map((item) => ({
                title: item.title,
                text: <Rich text={item.body ?? ""} />,
              }))}
            />
          </Section>
        ) : null}

        {rest.map((section) => (
          <Section key={section.id} id={section.id} title={section.title}>
            <p>
              <Rich text={section.body ?? ""} />
            </p>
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
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default ContactPage;
