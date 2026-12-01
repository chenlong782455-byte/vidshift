# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
- 2026-12-01 · Do not sell monthly session counts, name Stripe, or write 1,024 MB and 2,048 MB. Paid plans unlock local batch and larger files only: Regular 10 files at 1 GB, Studio 30 files at 2 GB, billed through the payment provider — why: The pricing contract and D09/D10 sell 1 GB and 2 GB of local batch. QA found invented sessions, MB figures and a Stripe claim on pricing. (from run_c2980278-e19-infra-qa)
- 2026-12-01 · Vidshift 的强调色不能用橙或陶土色，检查会判 palette-terracotta。 — why: #e07a2f 在首屏渲染里被测为陶土橙，已改为票面黄 #e6c229，按钮字用深墨 #1a1208。 (from run_8fe9f6a1-66c-design)

## Product decisions
- 2026-12-01 · Maker chose build: The home converter accepts one local MP4 immediately, finishes a real conversion, and shows the ready MP4 (play and Download MP4) inside data-tool-output, with — why: All seven blockers are defects in the built pages against a plan that already requires them. Done criteria D01 and D14 require a real handoff and a credited sample that produces a result; tool-specs.json marks the source input multiple and (from run_c2980278-e19-infra-qa)
- 2026-12-01 · The converter ships a real public-domain sample marked data-shipsite-example, with title, creator and source in data-shipsite-example-credit, and states when the fixed audible H.264+AAC MP4 applies (picture and sound bot — why: Done criteria D14 and differentiator diff-1 require a credited sample and published failure-sample conditions. QA found neither on the home converter. (from run_c2980278-e19-infra-qa)

## Open issues
_(none yet)_

## Lessons
- 2026-12-01 · The file input must stay multiple=false until the visitor's plan is known, and the batch cap is enforced in script, never by flipping the multiple attribute after load. — why: Playwright setInputFiles on one MP4 throws 'Non-multiple file input can only accept single file' when multiple is toggled by the plan fetch. Real-use failed in Chromium and WebKit on that race. (from run_c2980278-e19-infra-qa)
- 2026-12-01 · free_first_entry_points is not in the local QA scripts. The local probe only flags data-shipsite-google-login, data-shipsite-checkout, and links into /api/pay or /api/auth. Commit 4a1cf37 has none of those, no /sign-in/  — why: A full local shipsite-check on that tree did not report free_first_entry_points. It failed later on tool-sample:local-mp4-handoff/one-clip (expected success, observed error). (from run_c2980278-e19)
