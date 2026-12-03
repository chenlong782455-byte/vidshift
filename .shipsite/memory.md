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
- 2026-12-02 · Maker chose build: A chosen local MP4 and Try the sample clip both finish in the browser and show a playable MP4 with Download MP4 inside data-tool-output. GET /runtime/ffmpeg-0.1 — why: All ten blockers are defects in the built home converter against a plan that already requires a finished local conversion. D01 and D14 require a real handoff and a credited sample that produces a result. The PRD freezes single-thread ffmpeg (from run_d57833e7-7e6-infra-qa)
- 2026-12-02 · The sample credit names \"Big Buck Bunny trailer\" in quotes, says by the Blender Foundation, and the peach.blender.org address must be a real anchor to that source page, not plain text. Failure-sample conditions stay in — why: The credit text is already complete. QA still finds zero anchors inside data-shipsite-example-credit, and the real-use script treats a URL that is not a link as a missing source. (from run_d57833e7-7e6-infra-qa)
- 2026-12-02 · Maker chose build: The home converter finishes a real one-file conversion and the sample path inside data-tool-output, treats two valid videos as a free-plan limit (Upgrade to Reg — why: Every blocker is a defect in the built pages against a plan that already requires it. tool-specs.json marks the source input multiple:true and only treats a non-video as unsupported. Done criteria D01 and D14 require a real handoff and a cr (from run_f85c8936-3db-infra-qa)
- 2026-12-02 · The sample credit in data-shipsite-example-credit must name the work as \"Big Buck Bunny trailer\" in quotation marks, with creator and source only. Failure-sample conditions (when the fixed audible H.264+AAC MP4 applies — why: D14 and the real-use example step require a quoted title. QA rejected the credit that named the title without quotes and mixed in the failure-sample sentence. (from run_f85c8936-3db-infra-qa)
- 2026-12-01 · Maker chose build: The home converter accepts one local MP4 immediately, finishes a real conversion, and shows the ready MP4 (play and Download MP4) inside data-tool-output, with — why: All seven blockers are defects in the built pages against a plan that already requires them. Done criteria D01 and D14 require a real handoff and a credited sample that produces a result; tool-specs.json marks the source input multiple and (from run_c2980278-e19-infra-qa)
- 2026-12-01 · The converter ships a real public-domain sample marked data-shipsite-example, with title, creator and source in data-shipsite-example-credit, and states when the fixed audible H.264+AAC MP4 applies (picture and sound bot — why: Done criteria D14 and differentiator diff-1 require a credited sample and published failure-sample conditions. QA found neither on the home converter. (from run_c2980278-e19-infra-qa)

## Open issues
- 2026-12-03 · QA keeps finding: route-5:jtbd-e2e-failed:text-transform:contact-message:capability_action_failed: observed error state — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_1a8c26f0-6c0-infra-qa)
- 2026-12-02 · QA keeps finding: route-1:jtbd-e2e-failed:tool-spec:local-mp4-handoff:sample:one-clip:tool_output_missing:render the result inside data-tool-output — why: it blocked 3 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 3×] (from run_d57833e7-7e6-infra-qa)
- 2026-12-02 · QA keeps finding: jtbd-e2e:no-tool-route-completed-a-real-browser-action — why: it blocked 3 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 3×] (from run_d57833e7-7e6-infra-qa)
- 2026-12-02 · QA keeps finding: real-use-run:local-mp4-handoff: the file input refused sintel-trailer-1080p.mp4: locator.setInputFiles: Error: Non-multiple file input can only accept single file, in Chromium — why: it blocked 3 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 3×] (from run_d57833e7-7e6-infra-qa)
- 2026-12-02 · QA keeps finding: real-use-example:local-mp4-handoff:try-the-sample-clip: 示例素材的署名不完整: the example "Try the sample clip"'s Creative Commons Attribution credit lacks the work's title in quotes: "Sample: Big Buck Bunny trai — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_d57833e7-7e6-infra-qa)

## Lessons
- 2026-12-02 · The in-browser encoder must request a file the site actually serves: one complete ffmpeg-core.wasm (single-thread ffmpeg.wasm 0.12) at the same URL the loader uses. Split .part files that never get assembled 404 the conv — why: QA on ver_d57833e7-7e6: HEAD /runtime/ffmpeg-0.12.6/ffmpeg-core.wasm is 404 while part0 and the manifest are 200. Sample and real MP4s then show “The conversion did not finish” with no Download MP4. Two earlier builds fixed the file input and the quoted credit (from run_d57833e7-7e6-infra-qa)
- 2026-12-02 · The example's Creative Commons credit puts the work's title in quotation marks and does not mix in an unrelated sentence. — why: QA sent it back on / (from copy agent)
- 2026-12-02 · The source file input must have multiple set in the initial HTML, before any script runs, and stay multiple. A free plan of one file is enforced in script: two or more valid videos show the one-file limit and Upgrade to  — why: tool-specs.json marks source multiple true. QA failed twice: first a post-load toggle made setInputFiles throw on one MP4, then pinning multiple=false made two valid MP4s error in 0.1s as an unsupported type. (from run_f85c8936-3db-infra-qa)
- 2026-12-01 · free_first_entry_points is not in the local QA scripts. The local probe only flags data-shipsite-google-login, data-shipsite-checkout, and links into /api/pay or /api/auth. Commit 4a1cf37 has none of those, no /sign-in/  — why: A full local shipsite-check on that tree did not report free_first_entry_points. It failed later on tool-sample:local-mp4-handoff/one-clip (expected success, observed error). (from run_c2980278-e19)
