import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import type { NativeRouteProps } from "./registry";
import { ConverterTool } from "./ConverterTool";
import { AudioExtractorTool } from "./AudioExtractorTool";
import { Prose } from "./prose";

const STATUS_WORDS: Record<string, string> = {
  working: "Accepted",
  expired: "Refused",
};

export function HomePage({ content: page }: NativeRouteProps) {
  const t = uiStringsFor();
  const [converterSection, inputsSection, verifySection, limitsSection] = page.sections;

  return (
    <>
      <SiteHeader config={siteConfig} />

    <main className="container home-page">
      <div className="stage">
        <div className="stage-intro">
          <h1>{page.h1}</h1>
          <p className="lede">{page.heroText}</p>
        </div>

        <section className="tool-card" id="converter" aria-label="Convert a video to MP4">
          <h2 id={`${converterSection.id}-h`}>{converterSection.title}</h2>
          <ConverterTool t={t} />
          <figure className="hero-photo">
            <img
              src="/images/phone-wont-open.png"
              alt="A person at night holding a phone whose video shows as unplayable, beside a laptop"
              width={680}
              height={452}
              loading="lazy"
            />
            <figcaption className="hero-note">
              The moment before the fix: the receiver&rsquo;s player shows the file it cannot open.
            </figcaption>
          </figure>
          <div className="tool-note">
            <Prose>{converterSection.body ?? ""}</Prose>
          </div>
        </section>
      </div>

      <section className="section" id="mp3-extract" aria-label={t.mp3Label}>
        <AudioExtractorTool t={t} />
      </section>

      <section className="section" id={inputsSection.id} aria-labelledby={`${inputsSection.id}-h`}>
        <h2 id={`${inputsSection.id}-h`}>{inputsSection.title}</h2>
        <div className="section-pair">
          <div className="section-copy">
            <Prose>{inputsSection.body ?? ""}</Prose>
            {inputsSection.table?.lastCheckedAt ? (
              <p className="table-note">
                Checked <time dateTime={inputsSection.table.lastCheckedAt}>{inputsSection.table.lastCheckedAt}</time> against the files listed.
              </p>
            ) : null}
          </div>
          {inputsSection.table ? (
            <table className="data-table">
              {inputsSection.table.caption ? <caption>{inputsSection.table.caption}</caption> : null}
              <thead>
                <tr>
                  <th scope="col">Input</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {inputsSection.table.rows?.map((row) => (
                  <tr key={row.cells[0]}>
                    <td>{row.cells[0]}</td>
                    <td>{STATUS_WORDS[row.status ?? ""] ?? row.cells[1]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </div>
      </section>

      <section className="section" id={verifySection.id} aria-labelledby={`${verifySection.id}-h`}>
        <h2 id={`${verifySection.id}-h`}>{verifySection.title}</h2>
        <div className="section-copy">
          <Prose>{verifySection.body ?? ""}</Prose>
        </div>
        {verifySection.steps ? (
          <ol className="step-list">
            {verifySection.steps.map((step) => (
              <li key={step.title}>
                <strong>{step.title}</strong>
                <Prose>{step.body}</Prose>
              </li>
            ))}
          </ol>
        ) : null}
      </section>

      <section className="section" id={limitsSection.id} aria-labelledby={`${limitsSection.id}-h`}>
        <h2 id={`${limitsSection.id}-h`}>{limitsSection.title}</h2>
        <div className="section-copy">
          <Prose>{limitsSection.body ?? ""}</Prose>
        </div>
      </section>

      <section className="section" id="faq" aria-labelledby="faq-h">
        <h2 id="faq-h">Questions people ask</h2>
        {(page.faq ?? []).map((item) => (
          <details key={item.question} className="faq-item">
            <summary>{item.question}</summary>
            <div className="faq-body">
              <Prose>{item.answer}</Prose>
            </div>
          </details>
        ))}
      </section>

      <section className="section closing" aria-labelledby="closing-h">
        <h2 id="closing-h">Convert a video now</h2>
        <p>
          Put the file that will not open where you send it in, and walk away with an MP4 that does.
        </p>
        <a className="btn btn-primary" href="#converter">
          Convert video to MP4
        </a>
      </section>

    </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
