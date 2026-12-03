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
- 2026-12-03 · Maker chose build: On contact, show accessible field-level validation and terminal error inside data-tool-output for invalid attempts; valid sends leave idle promptly, store once — why: Valid no-name browser submission already reached the canonical inbox with HTTP 200 and durable success, corroborated by tester t2.7's stored receipt. A blank click reproduced idle and empty output because native validation prevents submit. (from run_6e7bf952-60b-infra-qa)
- 2026-12-03 · Maker chose build: Expose only Name (optional), Email and Message as visitor-editable contact fields. Keep the spam trap if used, but make it genuinely hidden in initial HTML and — why: The deployed form still sends POST /api/contact, contrary to owner-accounts.md §Contact form. A browser click with name omitted returned 200 stored:true and durable success through that alias; a separate ordinary test POST to the canonical (from run_466c914f-0f7-infra-qa)
- 2026-12-03 · Maker chose build: Wire /contact/ to the approved same-origin POST /api/_site/contact and align the real form payload, optional-name behavior, honeypot and response handling with — why: The plan already specifies the form and converter behavior. A named valid submission on the deployed preview returned 200 and success through /api/contact, but the approved same-origin inbox route is POST /api/_site/contact (owner-accounts. (from run_783cde53-dc7-infra-qa)

## Open issues
- 2026-12-03 · QA keeps finding: real-use-example:local-mp4-handoff:try-the-sample-clip: 示例素材的署名不完整: the example "Try the sample clip"'s Creative Commons Attribution credit lacks the work's title in quotes: "Sample: Big Buck Bunny trai — why: it blocked 3 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 3×] (from run_a86f2cc4-469-infra-qa)
- 2026-12-03 · QA keeps finding: route-5:jtbd-e2e-failed:text-transform:contact-message:capability_action_failed: observed error state — why: it blocked 5 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 5×] (from run_d702600c-6d4-infra-qa)
- 2026-12-02 · QA keeps finding: route-1:jtbd-e2e-failed:tool-spec:local-mp4-handoff:sample:one-clip:tool_output_missing:render the result inside data-tool-output — why: it blocked 3 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 3×] (from run_d57833e7-7e6-infra-qa)

## Lessons
- 2026-12-03 · On Contact, invalid submissions need a visible, accessible error in the same status area used for submission results; a valid message succeeds only after the inbox confirms storage. — why: On ver_6e7bf952-60b, a blank click left the form idle with no status because native validation prevented submit; a valid submission without a name reached the canonical endpoint and showed durable success. (from run_6e7bf952-60b-infra-qa)
- 2026-12-03 · 验证联系页留言时，应按有效表单返回的 id 查询预览 D1 的 shipsite_contact_messages 表。 — why: 真实提交的回执与该表记录一致；查询猜测的表名失败不是迁移缺失的证据。 (from run_6e7bf952-60b)
- 2026-12-03 · Keep the marked Big Buck Bunny trailer credit separate from the audible-output limits: quote the title, name Blender Foundation, and link the source and CC BY 3.0 license. — why: The current preview’s real-use check passed the example with that markup; failure conditions belong in the converter guidance, not the credit. (from run_783cde53-dc7-infra-qa)
- 2026-12-02 · The in-browser encoder must request a file the site actually serves: one complete ffmpeg-core.wasm (single-thread ffmpeg.wasm 0.12) at the same URL the loader uses. Split .part files that never get assembled 404 the conv — why: QA on ver_d57833e7-7e6: HEAD /runtime/ffmpeg-0.12.6/ffmpeg-core.wasm is 404 while part0 and the manifest are 200. Sample and real MP4s then show “The conversion did not finish” with no Download MP4. Two earlier builds fixed the file input and the quoted credit (from run_d57833e7-7e6-infra-qa)
- 2026-12-02 · The source file input must have multiple set in the initial HTML, before any script runs, and stay multiple. A free plan of one file is enforced in script: two or more valid videos show the one-file limit and Upgrade to  — why: tool-specs.json marks source multiple true. QA failed twice: first a post-load toggle made setInputFiles throw on one MP4, then pinning multiple=false made two valid MP4s error in 0.1s as an unsupported type. (from run_f85c8936-3db-infra-qa)
- 2026-12-01 · free_first_entry_points is not in the local QA scripts. The local probe only flags data-shipsite-google-login, data-shipsite-checkout, and links into /api/pay or /api/auth. Commit 4a1cf37 has none of those, no /sign-in/  — why: A full local shipsite-check on that tree did not report free_first_entry_points. It failed later on tool-sample:local-mp4-handoff/one-clip (expected success, observed error). (from run_c2980278-e19)
