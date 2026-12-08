import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import type { NativeRouteProps } from "./registry";
import { ConverterTool } from "./ConverterTool";
import { Prose } from "./prose";

export function ConvertVideoToMp4Page({ content: page }: NativeRouteProps) {
  const t = uiStringsFor();
  const [stepsSection, formatsSection, playbackSection, whySection] = page.sections;
  const playback = playbackSection.image;

  return (
    <>
      <SiteHeader config={siteConfig} />

    <main className="container page tool-page">
      <header className="page-head">
        <h1>{page.h1}</h1>
        <p className="lede">{page.heroText}</p>
      </header>

      <section className="tool-card tool-solo" id="tool" aria-label="Convert a video to MP4">
        <ConverterTool t={t} />
        <div className="tool-note">
          <Prose>{stepsSection.body ?? ""}</Prose>
        </div>
      </section>

      <section className="section" id={stepsSection.id} aria-labelledby={`${stepsSection.id}-h`}>
        <h2 id={`${stepsSection.id}-h`}>{stepsSection.title}</h2>
        {stepsSection.steps ? (
          <ol className="step-list">
            {stepsSection.steps.map((step) => (
              <li key={step.title}>
                <strong>{step.title}</strong>
                <Prose>{step.body}</Prose>
              </li>
            ))}
          </ol>
        ) : null}
      </section>

      <section className="section" id={formatsSection.id} aria-labelledby={`${formatsSection.id}-h`}>
        <h2 id={`${formatsSection.id}-h`}>{formatsSection.title}</h2>
        {formatsSection.table ? (
          <table className="data-table">
            {formatsSection.table.caption ? <caption>{formatsSection.table.caption}</caption> : null}
            <thead>
              <tr>
                {formatsSection.table.columns?.map((col) => (
                  <th scope="col" key={col}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {formatsSection.table.rows?.map((row) => (
                <tr key={row.cells[0]}>
                  {row.cells.map((cell, i) =>
                    i === 0 ? <th scope="row" key={i}>{cell}</th> : <td key={i}>{cell}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        <div className="section-copy">
          <Prose>{formatsSection.body ?? ""}</Prose>
        </div>
      </section>

      <section className="section" id={playbackSection.id} aria-labelledby={`${playbackSection.id}-h`}>
        <h2 id={`${playbackSection.id}-h`}>{playbackSection.title}</h2>
        <div className="section-pair">
          <div className="section-copy">
            <Prose>{playbackSection.body ?? ""}</Prose>
          </div>
          {playback ? (
            <figure className="section-photo">
              <img src={playback.src} alt={playback.alt} width={680} height={452} loading="lazy" />
              {playback.caption ? <figcaption>{playback.caption}</figcaption> : null}
            </figure>
          ) : null}
        </div>
      </section>

      <section className="section" id={whySection.id} aria-labelledby={`${whySection.id}-h`}>
        <h2 id={`${whySection.id}-h`}>{whySection.title}</h2>
        <div className="section-copy">
          <Prose>{whySection.body ?? ""}</Prose>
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
        <h2 id="closing-h">Convert your video now</h2>
        <p>Drop the file in at the top of this page and take the MP4 with you.</p>
        <a className="btn btn-primary" href="#tool">
          Convert video to MP4
        </a>
      </section>
    </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
