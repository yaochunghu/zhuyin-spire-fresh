# Verification

| Criterion | Test coverage |
| --- | --- |
| Complete runs and both endings (AC2) | `tests/engine/endings.test.ts` and `tests/e2e/integration.spec.ts`: both heroes, four fights, rewards, rest, boss win and gentle faint. |
| Determinism and saves (AC3–AC4) | `tests/engine/run.test.ts`, `tests/engine/endings.test.ts`, integration tests and `npm run sim`: stable checkpoints restore exactly; mid-fight reload repeats fight entry, including an unanswered paid cast. |
| Required casts (AC5) | `cast lifecycle AC5` and integration tests: opening spends card/Energy; Escape, settings closure and feedback dismissal cannot dismiss an unanswered prompt; wrong answers reveal correction; no 注音 retry; one math retry per fight with no second payment. |
| Child copy and audio (AC6, G3–G4) | `tests/gates/engine-content.test.ts` and browser tests: approved copy, audio prerequisites, one playback channel, mute and visible read-aloud fallback. |
| Themes, layout and keyboard (AC7, AC9–AC12) | `tests/e2e/presentation.spec.ts` and integration tests: both heroes/themes, five viewports, glyph pixels/fonts, pencil geometry, reduced motion, saved settings, focus and complete keyboard runs. |
| Contrast (AC8) | `tests/gates/palette.test.ts`: approved role pairs in both themes. |
| Local-only runtime (AC13) | Integration tests reject external requests and console errors; production has no presentation harness. |
| Performance fallback (AC14) | Pencil unit tests and Chromium throttled frame-rate check. WebKit skips the Chromium-only check; physical tablet performance needs separate acceptance. |
| Content coverage (G1–G2) | `tests/gates/engine-content.test.ts`: 注音 grammar/coverage, exhaustive math curriculum and 10,000 draws per reachable card/tier cell. Approved-source/core vocabulary gaps remain in OPEN_QUESTIONS. |
| Reward teaching load (G5) | Content gates check 1,000 seeded expanding decks per hero for at most one unseen design per offer. |
| Combat parity and simulation | `tests/engine/combat.test.ts`, `tests/engine/parity.test.ts` and `npm run sim`: approved effects/resources, intents, guardian phases, relics, card conservation, progress bounds and 2,000 runs with checkpoint replays. See ENGINE_AUDIT for policy-dependent win rates. |
| Standalone delivery | `npm run build` checks production compilation. README records setup and temporary art. Public repository/history, hosted CI and independent acceptance require separate confirmation. |

The standalone brief supersedes the original flag-off AC1. Automated checks do not establish art approval, dictionary readings, human play time or a balance target.
