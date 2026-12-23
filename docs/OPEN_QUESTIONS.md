# Carried source discrepancies and pending design

- The fresh brief and slice spec list eight math cards including `ab_m009` 看準一指; the latest behavior reference's isolated roster omits it. Foundation follows the explicit fresh brief and supplies its shipped numbers plus T2 compare content. No card was invented or rebalanced.
- The spec's original G1 table asks 24 variants/12 spellings for ㄅㄆㄇ and 16/8 for the other symbols. Its later ruling asks 24 for every symbol except ㄇ=23. The reference default core vocabulary includes only 18 ㄌ and 23 ㄎ entries. All approved core and broad content is retained (core ㄇ=23); do not invent words to close this gap. A should report coverage for default eligibility and full source coverage separately and preserve the reference's core-only default pending a design ruling.
- The fresh brief calls listening the first-run default while the reference's default mode weights are recognize/listen/listenHard = 70/25/5. The supplied preferences retain those shipped weights. A should follow the current slice's first-prompt behavior and document any special first-run treatment, rather than silently changing the weighting.
- Math parent bands apply but no parent profile app is included in this standalone slice. The contract accepts a read-only preference snapshot, defaults to T1–T2, and exposes no grade label to the child. A owns lowering-only adaptation and must record how the floor behaves when the card's family lacks a lower supported cell.
- Palette remains pending approval. Use VS-A01-rev3 unchanged; no new palette was designed.
- 琉's approved VS-A07 recipe has not been delivered. B must label the placeholder in project documentation and avoid creating a new character design.
- Difficulty pass bands and duration targets remain proposed. A's simulation must report evidence and sample sizes without inventing acceptance win-rate bands.

Foundation does not claim engine gates G1–G5, a 200-seed simulation, full gameplay, audio playback integration, final browser matrix, or performance acceptance. Those are assigned to A/B; the existing foundation content checks are a subset.

## Engine behavior notes

- The reference has no special first-prompt override: this rebuild retains recognize/listen/listenHard weights 70/25/5, including the first cast. A listening-only parent preference remains listening-only. Changing the first-run default needs a copy/design ruling.
- Sparse math cells: parent bands and lowering stay within the existing family. `count` and `make10` can lower from T2 to T1; `add20` and `compare` have no T1 source cell and stay T2 even under a T1 ceiling. `add10` has no T2 source cell and stays T1 under a T2 floor. This preserves the reference slice families and all approved variants rather than authoring new content. The slice reference binds fixed cells; the fresh contract requires parent bands. The supported-cell fallback resolves that conflict explicitly.
- Math lowering uses the shipped miss window (two misses in five) and recovery window (six hits in eight), with a maximum one-tier drop in this T1–T2 slice. The effective prompt tier never changes card effects. Reference slice fixed-cell generation did not apply the parent band; coverage is audited for both the nominal pool and reachable supported lower cells.
- Automated G1 verifies source coverage, full-syllable syntax, initial, core/audio mapping and confusable distractors. It reports core versus complete approved-source counts separately. It cannot replace human dictionary and picture-sense review; the source data is reused unchanged. The later 24-variant ruling is met by the complete approved pool (ㄇ=23 exception), while default core-only ㄌ=18 and ㄎ=23 remain below that later ruling. No broad words were silently enabled to close the gap.
- G4 engine checks prove every prompt has a mapped clip or speech text plus read-aloud copy. Playback exclusivity, mute, zh-TW speech and visible playback-failure handling belong to B's UI/browser verification.
- Full 200-seed synthetic engine simulation: struggling wins were 共鳴武者 20.5% / 琉 1.0%; 注音-confusable wins were 6.5%. Steady cast-response-only median duration was 共鳴武者 10.46 minutes / 琉 16.59 minutes, so 琉 exceeds the proposed twelve-minute target before navigation time. These warrant difficulty review; the target and pass bands are still proposed, and no approved card/enemy numbers were changed. Full persona results and simulator assumptions are in `src/engine/README.md`.

## Adversarial engine parity audit (AC1–AC6)

The audit used PR162 as a read-only behavior source; installation, instrumentation and execution took place only in a disposable copy. No reference implementation was incorporated into this engine. The standalone fresh brief supersedes AC1's old flag-off requirement; there is no shipped-game route to preserve in this repository. AC2 now has an explicit Playwright-independent test for win and faint with **each hero**, using production commands, starter decks and normal HP. Winning simulations assert four fights, four reward screens, one rest and step 5. AC3/AC4 replay every observed state after JSON restoration at all stable checkpoints; fight reload tests also cover an unanswered prompt, wrong feedback, an open retry, a hinted retry and resolved retry feedback. AC5 covers correction dismissal, exact Energy/card consumption, hint exemption, retry acceptance/decline and exhaust. AC6 is checked for engine content/corrections; this audit does not claim a UI/browser copy review.

Compared: all 16 base cards (costs, ordered effects, targets, exhaust), both 40-HP starter decks/relics, Energy 3/draw 5/hand 10, every encounter's membership, enemy HP 10/12/17/42, all normal intent cycles, guardian threshold 21 and phase sequence, persistent enemy Block and sequential hits, vulnerability rounding/ticking, one-time summon and occupied dead slots, rewards/skip/keepsake, capped 16-HP rest healing, star wrapping/fill/spending/cap/direct damage, cast and resume edge cases, seeded streams, prompt modes, core vocabulary, math eligibility/coverage and nearby/confusable distractors.

An independent differential harness checked **2,304** card/resource configurations against the reference battle implementation: 16 cards × 3 target HP values × 2 Block values × 2 vulnerability values × 4 star counts × 3 constellation counts. HP, enemy Block/vulnerability, hero Block, stars and constellations agreed in every case. Another **800 enemy turns** (all five encounters, four guardian threshold timings, forty turns each) agreed on HP loss, enemy HP/Block and displayed current intents, including the summoned slime. Persistent numeric outcome regressions live in `tests/engine/parity.test.ts`; guardian/draw/relic edge tests remain in `combat.test.ts`.

Fixed real discrepancies:

- Declining the first eligible math retry previously let a later miss offer another retry. The first eligible miss now reserves the fight's sole retry immediately, matching the reference. Hint-assisted misses still leave it unused. The existing contract retains its explicit feedback/accept/dismiss controls and charges once on the first answer.
- A parent T2 floor could raise a nominal T1 `count`/`make10` card into T2. Eligibility now caps the requested tier at the card's nominal tier, preserving lowering-only adaptation and the approved sparse-cell fallback.
- The fresh simulator applied the extra 8% mistap error to single-choice math. The reference applies that extra error to keyboard/pad entry; slice math uses choices. Corrected the simulator without changing combat balance. 琉 mistap wins changed from 74.0% to 95.5%.

### Balance evidence: production simulation versus reference

Every row uses seeds 0–199. These are **two different decision policies**, not a seed-for-seed engine parity assertion. The stock reference `sim:slice` runs only 共鳴武者. The 琉 reference rows below come from a separate audit driver using its unchanged child-model functions and run implementation, including actually answering the once-per-fight retry; the stock script does not support that loop. All ten reference/fresh controlled pairs below used those same child-model functions.

| Persona | Reference 共鳴 wins | Fresh production sim 共鳴 wins | Reference 琉 wins | Fresh production sim 琉 wins |
| --- | --- | --- | --- | --- |
| steady | 18.5% | 66.0% | 5.5% | 94.5% |
| struggling | 1.0% | 20.5% | 0.0% | 1.0% |
| confusable | 1.0% | 6.5% | 6.0% | 94.5% |
| mistap | 5.5% | 38.0% | 8.0% | 95.5% |
| fast | 66.0% | 98.0% | 25.5% | 100.0% |

The production sim has always documented its fresh combat/reward heuristics. It targets low HP+Block, scores attacks/vulnerability/draw, adds a limited defense preference, and takes its best reward except for a 6% skip. The reference model keeps the selected/first living target, plays a threatened block first, otherwise the largest printed attack, and takes best/second/skip with probabilities 74%/16.12%/9.88%. Its metadata-based simulation view sees `ab_m002` as a skill with no `bonusBlock`, so it does **not** count that card's explicit four-Block effect as a threatened-block option. The fresh content normalizes that card to the Block presentation role and its policy sees the actual shield. Effects themselves agree. Reference mistakes/time share one decision stream; fresh response time is isolated. Fresh error token selection is a simpler model (visible confusable partners and tone/omission errors), not the reference's full keyboard/error-tag sampler. These deliberate simulator-policy differences make direct balance comparisons misleading.

To separate that policy difference from engine behavior, an audit driver fed **the reference's exact unmodified** `chooseMapNode`, `chooseReward`, `printedCardScore`, `chooseCombatAction` and `decideCast` to both engines. It used reference printed card metadata for both sides, including the shield-view limitation above, and no extra fresh target selection. Results:

| Persona | Reference 共鳴 wins | Fresh with reference policy | Reference 琉 wins | Fresh with reference policy |
| --- | --- | --- | --- | --- |
| steady | 18.5% | 18.0% | 5.5% | 7.0% |
| struggling | 1.0% | 3.5% | 0.0% | 0.0% |
| confusable | 1.0% | 0.0% | 6.0% | 7.0% |
| mistap | 5.5% | 6.5% | 8.0% | 5.5% |
| fast | 66.0% | 69.0% | 25.5% | 25.0% |

These controlled rates are close in absolute terms, but are not expected to be identical: the fresh contract specifies different RNG streams/seed mapping, the math roster includes the required eighth card, parent bands/adaptation apply, and prompt sampling uses fresh serializable balancing. The stock reference's five 共鳴 results were reproduced exactly by the audit driver before extending it to 琉. Reference simulation and controlled audit completed without softlocks.

**Ruling needed, no rebalance made:** the reported fresh struggling rates (琉 1.0%, 共鳴 20.5%) and confusable rate (共鳴 6.5%) are reproducible under the documented fresh heuristic. No damage/HP/relic/deck discrepancy explains them: the differential checks pass, and the reference policy produces similarly poor outcomes in both engines (琉 struggling 0.0% on both). They are policy-dependent observations with the approved numbers, not a universal win-rate property or an accepted difficulty target. Review the intended child decision model and approved balance separately. No card, enemy, heal, relic or accuracy baseline was rebalanced.

Duration also depends on policy and how far a run reaches. Fresh production steady median cast-only duration is 共鳴 10.46 minutes / 琉 16.59 minutes; reference-policy medians are reference/fresh 共鳴 7.38/7.25 and 琉 6.23/6.35. Shorter reference runs often faint earlier. 琉's production estimate remains above the proposed twelve-minute target. Navigation time and human play are not measured.

Remaining intentional differences: the standalone format, explicit cast feedback/cancel controls and first-answer payment (versus reference payment at opening), actual-attempt adult counts, nominal-tier cap and parent-band adaptation, all eight specified math cards including compare, uniform reachable math cells, serializable balanced vocabulary draws, new state/RNG schema and seed mapping. G1 still reports approved-source versus default-core shortfalls separately; no broad words were enabled. G2 covers all 725 variants, including 441 compare variants absent from the isolated reference roster, with 10,000 draws per eligible card/tier cell. G5 checks 1,000 seeded expanding decks per hero; distinct offers contain at most one unseen design (and thus at most one unseen 注音 symbol). The reference's within-offer sampling consumes random draws differently but has the same rule/distribution.
