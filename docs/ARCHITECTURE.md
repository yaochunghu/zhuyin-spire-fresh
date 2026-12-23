# Foundation and parallel ownership

This is a standalone Vite/TypeScript application. Foundation is complete; the current UI and engine are explicitly a navigation harness. No combat completion or final acceptance is claimed.

| Owner | Files | Responsibility |
| --- | --- | --- |
| A: engine | `src/engine/**`, `scripts/simulate.mjs`, `tests/engine/**`, new `tests/gates/engine*.test.ts` | Run/combat, cast providers, content eligibility, rewards, replay/resume, 200 seeds × 5 personas × both heroes |
| B: UI | `src/ui/**`, `src/main.ts`, `src/theme/index.ts`, `tests/e2e/**`, `playwright.config.ts` | SVG renderer and recipe adapter, screens, cast DOM controls, audio playback, theme/pencil/reduced motion, responsive layout and browser tests |
| Shared foundation | `src/types/index.ts`, `src/content/**`, `src/theme/roles.json`, `src/platform/**`, `src/fixtures/**`, `tests/foundation/**`, `tests/gates/foundation.test.ts` | Stable contract, approved content, persistence and RNG |

A and B should add files in their owned directories. A owns the engine barrel; B imports it but does not edit it. B owns the application entry point. A may add content eligibility selectors inside `src/engine/content/`; keep approved data and its numbers stable. Neither agent needs to edit the other's files. Contract changes must be additive and announced to the other worker; synchronize any required schema change before proceeding. Keep package scripts stable: A replaces the simulation entry point, B replaces the shell e2e test. Integration owns package/config changes if needed.

## Exact interface

`src/types/index.ts` is the public, DOM-free API. It contains all IDs, content definitions, JSON state, prompts/results, commands/events, settings and saves. UI can compile against it and `src/content/index.ts` without importing combat internals.

```ts
import { createEngine } from './engine';
import type { Engine, EngineOptions, Transition } from './types';
// createEngine: (options?: EngineOptions) => Engine
const engine = createEngine({ seed: 123, hero: 'echoMage' });
const stop = engine.subscribe((transition: Transition) => {
  // Render transition.state and play transition.events in order.
});
engine.dispatch({ type: 'start', hero: 'echoMage', seed: 123 });
// getState(), exportSave(), dispose(); stop() removes this listener.
```

`dispatch` is synchronous and emits exactly one transition to each subscriber. Subscribers are not called on registration: render `getState()` first. The returned transition is also the dispatched value. The engine owns its state; consumers must never mutate snapshots. `exportSave()` returns an independent JSON copy. Invalid commands leave the state unchanged and emit `invalidCommand`, with a developer-facing reason. There are no browser globals, timers, wall-clock IDs, audio playback, storage reads or DOM dependencies in A's engine. `EngineOptions.save` is already schema-validated by the platform loader. A must also handle `EngineOptions.preferences` without writing parent settings.

`GameState.run` owns the entire run. `fightCheckpoint` is a nonrecursive PRE-entry map snapshot and the selected node. Steps are zero-based: 0 first fight, 1 fork, 2 third fight, 3 rest, 4 boss, 5 end. `EnemyState.intent` is the displayed promise for this turn; `nextIntent` is the preview. `totalDamage` is the current intent total for live text; UI never shows multiplication. `Intent.summon` accompanies the block intent and also needs a summon cue. Enemy `phase` is zero before the boss transition; pattern indices and all generated UIDs belong to state.

## Command behavior A must implement

- `start`: new run with the supplied hero and unsigned seed, then map. `returnToTitle`: title without resuming a finished run. UI chooses a fresh seed for each replay; render/pencil randomness never advances engine RNG.
- `chooseNode`: accept only a node on the current map step; record the fork, checkpoint before combat entry, or enter rest.
- `selectTarget`: select a living enemy. `playCard`: choose an affordable hand card, preserve its target and open a cast. Pending selection costs nothing until resolved. `cancelCast` returns the pending card without spending it or Energy.
- `answerCast`: compare full token sequence or one math choice. On resolution spend card and Energy exactly once. A wrong 注音 answer fizzles and shows/speaks correction with no retry. A wrong math answer can enter one retry per fight, same pending card, with no second Energy charge. The engine owns retry eligibility; UI follows `castResult.retryAvailable`. A hinted wrong answer does not consume the fight retry. `retryMath` opens that retry. `dismissCastResult` dismisses correction/feedback and commits any deferred reward/end transition; do not silently discard wrong-answer correction when an encounter ends.
- `hint`: mark assistance on the prompt and expose the answer to UI. `endTurn`: blocked while a cast or unresolved correction is open. Apply immutable current intents, then update previews; summoned enemies wait a phase.
- `chooseReward`: one offered card or `null` for skip. Boss reward becomes a keepsake; normal reward enters deck. `rest`: heal with the real capped amount and advance once.

`CastPrompt.answer` is available to the local engine and test fixtures, never a visible answer aid unless a hint or correction is active. It is not a production debug hook. UI renders DOM tokens/choices, keeps glyphs unfiltered and ≥48px tokens/≥64px primary controls, and hides the word in listening modes as appropriate. `recognize` shows word/picture; `listen` is listen with picture; `listenHard` is listen only. Every prompt has `speechText`; unavailable clips, playback failures or unavailable zh-TW speech require visible `請大人讀給我聽：` text. No zh-CN speech and no network TTS.

## Fixtures for B

Use `createFixture(phase, hero, seed)` for every screen and either hero, `createPromptFixture(hero)` for either cast gate, and `UI_FIXTURES.faint()` for the gentle ending. `createFakeEngine` implements the exact interface, supports basic title/map/card navigation, and emits invalid-command events for unimplemented gameplay. It deliberately does not implement combat. `src/engine/index.ts` initially re-exports the fake factory; A replaces that export. B must not add a separate production combat shortcut. Fixtures stay available after A lands; do not ship a development fixture selector/debug oracle in production.

## Persistence and RNG

`src/platform/rng.ts` provides `createStreams`, `random`, `randomInt`, `shuffled`. All mutate only the supplied JSON RNG state. Streams are separate for combat, rewards and casts. Save `algorithm`, `value` and `draws`; never substitute `Math.random` in the engine.

`src/platform/save.ts` validates the v1 envelope and nested structures. `loadSave(storage)` returns validated JSON or null and ignores title/end saves. It does not reconstruct fights. A's factory must restore map/reward/rest exactly; for a fight it must restore `fightCheckpoint.state`, re-enter `nodeId` deterministically, and set `restartedFight=true` plus the event. B displays the restart line. Full-run and pre-entry RNG, cast history, counts and learned stickers must rewind together. B persists `engine.getState()` after transitions using `persistSave`; settings are a separate store. No settings belong in run saves. Storage errors are nonfatal. `clearSliceData` removes only the `zhuyin-spire-slice-` namespace.

## Content and art

`CARDS` includes the exact 16 slice cards; effects run in listed order. `spendConstellation.amount` is bonus damage if one constellation can be consumed, not the number consumed. `fillStars.amount` caps the number added while aiming for ten; wrapping grants a constellation and invokes the relic. Ten-frame stars are 0–9 after wrapping; 星座 is banked tens, capped at 9. Maximum hand size is 10; maximum enemy row size is 3. `tuningFork` adds one to the first successful attack hit before 易傷, once per turn; a fizzle does not consume it. `woodBeads` deals two direct damage on each ten, bypassing block and 易傷.

`WORDS` retains all approved words for the eight symbols with core/broad metadata. The default playable bank is core only. All 208 core entries have local audio; broad content has null audio and requires read-aloud fallback if enabled in future. No new vocabulary was authored. `MATH_ITEMS` enumerates 725 variants for seven distinct (family,tier) cells shared by eight cards. Draw uniformly within each card's eligible cell; do not select globally then filter, which made variants unreachable in the reference. Compare answers are literal `>`, `<`, `=`; numeric choice formatting uses a figure space for equal-width one-digit numbers. Build three nearby-error distractors in A, not in UI. Keep every eligible variant reachable in the 10,000-draw gate.

`AUDIO` maps stable ids to relative `public/` files (prepend Vite `BASE_URL`, never `/audio`). Only the mapped 255 assets are shipped: 208 words, 32 card name/description clips and 15 SFX. UI owns a single audio channel that cancels the previous clip, honors mute, and provides fallback. No narrator/gold/shop/potion/painted assets are included.

Art recipe JSON is content under `src/content/art/`: A02 frames, A03 Rurik, A04 monsters, A05-rev1 intents/map, A06 cast, A08 title, A08-rev1 ending/sticker/campfire. No reference renderer code was copied. `src/theme/roles.json` is the unmodified VS-A01-rev3 table and the only palette. UI reads role names; never invent colour literals. 琉 is explicitly a temporary stand-in pending VS-A07.
