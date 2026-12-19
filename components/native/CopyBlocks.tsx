import { CopyProse } from "@/components/CopyProse";
import { Faq } from "@/components/Layout";
import { SectionTable } from "@/components/native/section-table";
import type { PageContent, PageSection } from "@/lib/content";

export function SectionBlocks({ sections }: { sections: PageSection[] }) {
  return (
    <>
      {sections.map((section) => (
        <section key={section.id} id={section.id} className="copy-section">
          <h2>{section.title}</h2>
          {section.body ? <CopyProse text={section.body} /> : null}
          {section.items && section.items.length > 0 ? (
            <ul className="point-list">
              {section.items.map((item) => (
                <li key={item.title}>
                  <strong>{item.title}</strong>
                  <CopyProse text={item.body} className="point-body" />
                </li>
              ))}
            </ul>
          ) : null}
          <SectionTable table={section.table} />
        </section>
      ))}
    </>
  );
}

export function PageFaq({ items }: { items: PageContent["faq"] }) {
  if (!items || items.length === 0) return null;
  return (
    <section className="copy-section" id="questions">
      <h2>Questions</h2>
      <Faq items={items} />
    </section>
  );
}
