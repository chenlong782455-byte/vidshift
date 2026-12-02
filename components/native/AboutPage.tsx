import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderCopy } from "../../lib/render-copy";

function sectionOf(content: PageContent, id: string): PageContent["sections"][number] | undefined {
  return content.sections?.find((section) => section.id === id);
}

export function AboutPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const method = sectionOf(content, "how-a-result-is-made");
  const limits = sectionOf(content, "limits");
  const leaves = sectionOf(content, "what-it-leaves-out");
  const who = sectionOf(content, "who-runs-it");
  const known = content.sections?.filter(
    (section) => !["how-a-result-is-made", "limits", "what-it-leaves-out", "who-runs-it"].includes(section.id),
  );

  return (
    <>
      <SiteHeader config={config} />
      <main id="main" className="about-main">
        <div className="wrap about-ticket">
          <header className="about-heading">
            <p className="about-kicker">About</p>
            <h1>{renderCopy(content.h1, "about-h1")}</h1>
            <p className="lede">{renderCopy(content.heroText || "", "about-hero")}</p>
            {content.ctas?.[0] ? (
              <a className="primary-button" href={content.ctas[0].href}>
                {content.ctas[0].label}
              </a>
            ) : null}
          </header>
          <aside className="about-stub" aria-label="Vidshift">
            <p className="about-stub-mark" aria-hidden="true">V</p>
            <p className="about-stub-title">Vidshift</p>
            <p>Independent site, run by its owner</p>
          </aside>

          {method ? (
            <section className="about-section" id={method.id} aria-labelledby={`${method.id}-title`}>
              <h2 id={`${method.id}-title`}>{method.title}</h2>
              {method.body ? <p>{renderCopy(method.body, method.id)}</p> : null}
              {method.steps ? (
                <ol className="about-steps">
                  {method.steps.map((step, index) => (
                    <li key={step.title}>
                      <span className="about-step-index" aria-hidden="true">{index + 1}</span>
                      <div>
                        <h3>{step.title}</h3>
                        <p>{renderCopy(step.body, `${method.id}-${step.title}`)}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : null}
            </section>
          ) : null}

          {limits ? (
            <section className="about-section" id={limits.id} aria-labelledby={`${limits.id}-title`}>
              <h2 id={`${limits.id}-title`}>{limits.title}</h2>
              {limits.body ? <p>{renderCopy(limits.body, limits.id)}</p> : null}
              {limits.items ? (
                <div className="about-cards">
                  {limits.items.map((item) => (
                    <article className="about-card" key={item.title}>
                      <h3>{item.title}</h3>
                      <p>{renderCopy(item.body, `${limits.id}-${item.title}`)}</p>
                    </article>
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}

          {leaves ? (
            <section className="about-section" id={leaves.id} aria-labelledby={`${leaves.id}-title`}>
              <h2 id={`${leaves.id}-title`}>{leaves.title}</h2>
              {leaves.body ? <p>{renderCopy(leaves.body, leaves.id)}</p> : null}
              {leaves.items ? (
                <ul className="about-not">
                  {leaves.items.map((item) => (
                    <li key={item.title}>
                      <h3>{item.title}</h3>
                      <p>{renderCopy(item.body, `${leaves.id}-${item.title}`)}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}

          {who ? (
            <section className="about-section about-who" id={who.id} aria-labelledby={`${who.id}-title`}>
              <h2 id={`${who.id}-title`}>{who.title}</h2>
              {who.body ? <p>{renderCopy(who.body, who.id)}</p> : null}
            </section>
          ) : null}

          {known?.map((section) => (
            <section className="about-section" id={section.id} key={section.id} aria-labelledby={`${section.id}-title`}>
              <h2 id={`${section.id}-title`}>{section.title}</h2>
              {section.body ? <p>{renderCopy(section.body, section.id)}</p> : null}
            </section>
          ))}
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
