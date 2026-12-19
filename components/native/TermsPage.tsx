import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopyProse } from "@/components/CopyProse";
import { Section, Faq, type FaqEntry } from "@/components/Layout";
import type { NativeRouteProps } from "@/components/native/registry";

type Clause = { title?: string; body?: string };
type TermsSection = { id?: string; title?: string; body?: string; items?: Clause[] };

export default function TermsPage({ content }: NativeRouteProps) {
  const sections = (content.sections ?? []) as TermsSection[];
  const faq: FaqEntry[] = (content.faq ?? []).map((item) => ({
    question: String(item.question ?? ""),
    answer: String(item.answer ?? ""),
  }));

  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <article>
          <Section id="terms" title={String(content.h1 ?? "Terms")} level={1}>
            <p>
              <CopyProse text={String(content.heroText ?? "")} />
              {content.schema?.dateModified ? (
                <>
                  {" "}
                  Last updated{" "}
                  <time dateTime={String(content.schema.dateModified)}>
                    {String(content.schema.dateModified)}
                  </time>
                  .
                </>
              ) : null}
            </p>
          </Section>
          {sections.map((s) => (
            <Section key={s.id} id={s.id} title={s.title}>
              {s.body ? <CopyProse text={s.body} /> : null}
              {s.items?.length ? (
                <ul className="point-list">
                  {s.items.map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}.</strong>{" "}
                      {item.body ? <CopyProse text={item.body} /> : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </Section>
          ))}
          {faq.length ? (
            <Section id="questions" title="Questions">
              <Faq items={faq} />
            </Section>
          ) : null}
        </article>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
