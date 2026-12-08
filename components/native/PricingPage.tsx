import { Closing, Cards, Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Rich } from "@/components/site/Copy";
import type { NativeRouteProps } from "./registry";

type PlanItem = { title?: string; body?: string };
type TableSpec = {
  caption?: string;
  columns?: string[];
  rows?: { cells: string[] }[];
};
type PricingSection = {
  id: string;
  title?: string;
  body?: string;
  items?: PlanItem[];
  table?: TableSpec;
};

/** Split a plan line ("$9.90 a month. Built for…") into its price and what the plan includes. */
function splitPlan(body: string): { price: string; includes: string } {
  const dot = body.indexOf(". ");
  return dot === -1 ? { price: body, includes: "" } : { price: body.slice(0, dot), includes: body.slice(dot + 2) };
}

export function PricingPage({ content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as PricingSection[];
  const plans = sections.find((section) => section.id === "plans");
  const comparison = sections.find((section) => section.id === "comparison");
  const billing = sections.find((section) => section.id === "faq");

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Section id="plans" level={1} title={content.h1} lead={plans?.body}>
          <Cards>
            {(plans?.items ?? []).map((item) => {
              const { price, includes } = splitPlan(item.body ?? "");
              const free = item.title === "Free";
              return (
                <article key={item.title} className="ss-card tier-card">
                  <h3>{item.title}</h3>
                  <p className="price-line">
                    <strong>{price}</strong>
                  </p>
                  <p className="tier-includes">{includes}</p>
                  {free ? (
                    <a className="btn btn-primary" href="/">
                      Convert a video free
                    </a>
                  ) : (
                    <p className="tier-availability">Sales are paused — the free converter still runs here, one file at a time.</p>
                  )}
                </article>
              );
            })}
          </Cards>
        </Section>

        {comparison ? (
          <Section id="comparison" title={comparison.title} lead={comparison.body} band>
            {comparison.table ? (
              <div className="table-wrap">
                <table>
                  {comparison.table.caption ? <caption>{comparison.table.caption}</caption> : null}
                  <thead>
                    <tr>
                      {(comparison.table.columns ?? []).map((column, index) => (
                        <th key={index} scope="col">
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(comparison.table.rows ?? []).map((row, index) => (
                      <tr key={index}>
                        {row.cells.map((cell, cellIndex) =>
                          cellIndex === 0 ? (
                            <th key={cellIndex} scope="row">
                              {cell}
                            </th>
                          ) : (
                            <td key={cellIndex}>{cell}</td>
                          ),
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </Section>
        ) : null}

        {content.faq?.length ? (
          <Section id="faq" title={billing?.title ?? "Billing questions"} lead={billing?.body}>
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
          title="Convert a video now"
          line="The free converter runs in this tab — pick your file and press convert."
          action={
            <a className="btn btn-primary" href="/">
              Convert a video free
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default PricingPage;
