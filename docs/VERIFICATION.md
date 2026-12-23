# Integration verification

The browser suite runs real full journeys against the built production app and a separate development-only presentation harness. Seed selection and answers use the documented local save format; no production debug hook is installed. Screenshots are saved in the integration screenshot directory used by CI.

| Brief criterion | Evidence and limits |
| --- | --- |
| 1. Public standalone repository and README | README documents running, temporary art/voices and pending owner decisions. No deployment or git mutation was performed. Public repository creation/history and hosted CI status are external to this local verification. |
| 2. 共鳴武者 complete run and both endings | `REAL echoMage light/dark: title to boss win, resume, cast rules, replay seed and local keyboard controls`; `REAL echoMage: gentle faint and end reload returns to title`. |
| 3. 琉 complete run, ten-frame and 星座 | Equivalent `REAL abacusFist` tests pick 琉 on the title, complete four fights/rest/rewards, verify all ten cells against saved star counts, and observe a banked constellation. |
| 4. Determinism and resume | `replays both complete heroes with independent checkpoint reconstruction`; `rewinds the complete mid-fight checkpoint for %s`; real browser runs reload every map/reward/rest checkpoint and an unanswered fight, then verify the restart notice. Replay changes seed. The simulator compares every observed state after checkpoint restoration. |
| 5. Cast rules and copy | `cast lifecycle AC5`; G3 copy gate; full browser runs spend a wrong card and Energy, show correction, test one math retry, its focus/cancel rules, and once-per-fight hints. Source vocabulary exceptions and the reference first-cast weighting are listed in OPEN_QUESTIONS. |
| 6. Themes, pencil, keyboard, local requests | `every screen, five viewports and screenshots`; `all screens keep identical geometry and glyph fonts across theme and pencil settings`; `pencil changes art only; crisp glyph pixels and boxes, reduced motion stops boil`; `settings persist, follow device live, trap focus and restore it`; real dark runs use only Tab and Enter. All real win runs reject console errors and external requests. |
| 7. CI content gates | Separately named G1, G2, G3/G4 and G5 steps, plus approved-content/contrast checks. G2 test: `has zero violations and reaches EVERY eligible variant in 10,000 uniform draws PER card/tier cell`. G1 reports default core versus full-source coverage rather than concealing the source gap. |
| 8. CI simulation and browser smoke | Workflow invokes the full 200 seeds × five personas × both heroes simulation and browser suite. Local results are recorded below; hosted CI cannot be called green until it runs. |

Long real prompts and their adult read-aloud lines may scroll vertically inside the dialog; token sizes stay intact, controls remain keyboard reachable, and horizontal overflow/overlap checks still apply. Fixed presentation fixtures additionally fit without dialog scrolling.

The original spec's AC1 flag-off criterion is superseded by the standalone brief. AC2–AC6 are exercised through real engine/browser tests. AC7–AC13 have responsive, palette, glyph, pencil, settings, keyboard and request checks. AC14 uses a Chromium 4× CPU frame-rate proxy plus deterministic pencil-fallback unit tests; physical tablet performance still needs QA. WebKit skips the CDP-only frame proxy.

Visual inspection covered both heroes in both themes: title, normal/boss boards, casts/corrections, rewards, rest, stickers/keepsake, faint and win. The integration pass corrected unavailable hint/cancel controls, math-result focus, misleading summon/defeated intents, reload persistence, title labels, guaranteed fresh replay seeds and the keepsake/sticker grouping. All colours remain in the approved role table; 琉 remains a temporary stand-in.

Independent Claude Opus review could not authenticate; see CLAUDE_REVIEW.md. Palette, art, content rulings, balance bands and independent QA remain in OPEN_QUESTIONS.

## Final local results

Validated on Node.js 22 after moving the previous dependency directory aside and running `npm ci` into an empty project dependency location. The shell safety policy rejected the requested recursive deletion; the clean-install precondition was verified before installation.

- `npm ci`: 71 packages installed, zero reported vulnerabilities.
- `npm run build`: passed, including TypeScript checks and the production artifact.
- `npm test`: 86 passed across nine files.
- `npm run test:gates`: 20 passed across three files. The CI G1 filter was also checked separately: three G1 tests selected and passed.
- `npm run sim`: passed 200 seeds × five personas × both heroes, plus 2,000 checkpoint-restored replays; 74.5 seconds. No invalid commands, softlocks, resource violations, intent mismatches or replay divergence.
- `npm run test:e2e`: 47 passed, one expected WebKit skip for the Chromium-only CDP frame proxy; 6.2 minutes. Both browser engines completed both hero victories and faint endings. Full dark runs used only Tab and Enter.
- Screenshots: `/tmp/zr-shots-int`, including additional direct Playwright inspection of 琉 with a banked 星座 in each theme. The final keepsake grouping and both hero endings were inspected.
- Public hygiene: source/asset scan and all 255 MP3 metadata records checked. Metadata contains only the encoder tag. No private machine paths, emails, personal names, bot identities or internal URLs were found in public text/metadata. One email-shaped match inside compressed MP3 data was verified to be a binary false positive.
- `git diff --check`: passed. No LICENSE file, deployment job, deployment or git mutation was added. This checkout has no configured remote, so public repository/history and hosted CI remain unverified.

This integration and verification pass used Codex (GPT-6). Claude CLI Opus produced no review because authentication failed; its preliminary usage invocation reported zero tokens. Independent QA has not issued a verdict.
