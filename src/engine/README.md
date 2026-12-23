# Engine handoff

`createEngine` is the real production factory. It imports no fixture, DOM, storage, timer, wall clock or process-global random source. The public types, approved content, package scripts and UI files were left unchanged. State and transition snapshots are recursively frozen; saves are independent JSON copies. Invalid commands emit one transition with the previous state object and an `invalidCommand` event. Every engine RNG mutation uses the supplied combat, reward or cast stream.

## UI integration

- Render `getState()` before subscribing. Subscription does not immediately call the listener.
- Give `castResult` display priority over `prompt`. For an eligible math retry both are present: the result contains feedback and the retained prompt supplies `retryMath`. Dismissing feedback declines that retry. Selecting a card reserves it for free; cancel is available before its initial answer. The first answer spends the card and Energy. A retry cannot be cancelled and never pays again.
- A successful cast also leaves feedback open. Dismiss it before another play or end turn. The final hit defers the reward transition until this dismissal. A wrong answer always retains correction until dismissal or retry.
- `hint` is once per fight. A hinted wrong math answer does not consume the retry. The first eligible miss reserves the fight's retry, including when its offer is declined. Successful exhaust cards enter exhaust; a fizzle enters discard. A retry's draw effect cannot draw the pending card itself.
- `EnemyState.intent` and `totalDamage` describe this enemy phase. Damage can change `nextIntent`, but cannot change that current promise. Guardian `phase`: 0 normal, 1 queued phase-entry shield, 2 phase pattern. Crossing 21 HP preserves the current action, then shield 8, heavy 10, shield 6 with a summon, three hits of 2, attack 7, repeat. Only the first summon step summons; the newborn waits until the following enemy phase. Defeated slots still count toward the three-slot limit, as in the reference.
- Initial restoration of a fight rewinds the entire pre-entry map snapshot and re-enters the selected node. Render `restartedFight` immediately. Because subscriptions are not called on registration, the `fightRestarted` event is queued for the first dispatch. Stable map, reward and rest saves restore byte-for-byte. End saves open title.
- The boss pick is a keepsake, never added to the playable deck. The ending step is 5 for both endings. Rest emits the real capped heal amount, including zero when already full.

## Content and learning state

The immutable definitions remain in `src/content`. The engine uses HP 40, Energy 3, draw 5, maximum hand 10, maximum row 3, rest floor(max HP × 0.4), floor(damage × 1.5) for 易傷, and duration cap 9. 初心音叉 adds 1 to the first successful living attack hit before 易傷. 小星盤 deals 2 direct damage on every ten, including when the constellation bank is capped; it bypasses Block and 易傷 and falls back to a living target. 十星閃 consumes one constellation for a second ordinary attack hit of 5. It consumes the constellation even if its opening hit defeats the target.

注音 draws balance spelling keys, then words within each spelling, using serializable draw counts. Default eligibility is core only. Confusable distractors prioritize partners of the answer and cap tone distractors at two. There is no first-cast override of the approved 70/25/5 mode weights. Every math draw samples uniformly inside its eligible card/family/tier cell; choices are the answer and nearby one/off-by-two errors, with figure-space padding. Compare answers are literal `>`, `<`, `=`; their spoken correction names the relation.

`history` contains lesson progress (`zhuyin:<symbol>`, `math:<family>@<tier>`), aggregate math family progress (`math:<family>`), balanced draw counters (`pool:*`), once-per-fight hint markers (`hint:<step>`), and active one-tier lowering markers (`lowered:math:<family>`). All use the existing JSON `LessonProgress` shape; marker entries are not answer counts. Top-level `correctCount` and `wrongCount` remain the adult-facing totals, including retry attempts. Math lowering uses two misses in five and recovers after six correct in eight. See `docs/OPEN_QUESTIONS.md` for supported-cell fallback and the source's core vocabulary coverage discrepancies.

## Verification and scope

`npm test` covers command atomicity, immutable snapshots, both endings, both heroes, stable saves, full fight rewinds, targeting, cast costs, hints, both retry outcomes, exhaust, draw order, guardian phase promises, summons, 易傷, ten-frame wrapping and relic damage.

`npm run test:gates` adds G1 grammar/coverage/token checks, G2 exhaustive curriculum/choice checks and 10,000 production-provider draws for every reachable card/tier cell, G3 copy and G4 engine audio prerequisites, and over 1,000 seeded reward offers per hero for G5. Default core coverage is separately reported from the full approved bank:

| Initial | Core variants / spellings | Full source variants / spellings |
| --- | --- | --- |
| ㄅ | 24 / 19 | 54 / 35 |
| ㄆ | 24 / 19 | 35 / 26 |
| ㄇ | 23 / 20 | 39 / 30 |
| ㄊ | 26 / 21 | 53 / 40 |
| ㄌ | 18 / 16 | 51 / 38 |
| ㄍ | 31 / 23 | 57 / 37 |
| ㄎ | 23 / 18 | 43 / 31 |
| ㄏ | 39 / 29 | 58 / 37 |

Dictionary readings and exact pictured senses remain review of the approved source content, not something a syntax gate can prove. Audio playback overlap, mute and visible fallback behavior are UI/browser responsibilities.

`npm run sim` runs seeds 0–199 for five personas and both heroes, then repeats each run with JSON restoration at every stable checkpoint. Every observed state is compared byte-for-byte, including hands, intents, prompts, rewards, RNG, learning history and final state. It fails on invalid commands, crashes, missing damaging enemy moves, incorrect intent resolution, card conservation/resource/bounds violations or a 2,500-command softlock. It prints win rates, mean turns/casts, estimated median cast-response minutes, maximum wrong streak and fork coverage. No debug oracle or simulation policy is imported into the production entry point.

The personas use the reference's baseline accuracy, family adjustments, retry/hint/early-pass probabilities, additional confusable swaps and mistaps. Response time uses a separate deterministic policy stream and the reference's response buckets. Combat choice and reward ranking are fresh, explicit heuristic policies, not calibrated human behavior. These slice-only results are not evidence for the full hero catalogs, and no difficulty acceptance bands or balance changes were invented.

## Latest verification

All four requested commands passed: build, 84 unit/content tests, 20 content/palette gates, and the full simulation. Simulation runtime was 69.6 seconds for 2,000 runs plus 2,000 complete checkpoint replays.

| Persona | 共鳴武者 wins / 200 | Win rate | 琉 wins / 200 | Win rate |
| --- | --- | --- | --- | --- |
| steady | 132 | 66.0% | 189 | 94.5% |
| struggling | 41 | 20.5% | 2 | 1.0% |
| confusable | 13 | 6.5% | 189 | 94.5% |
| mistap | 76 | 38.0% | 191 | 95.5% |
| fast | 196 | 98.0% | 200 | 100.0% |

The low struggling and 注音-confusable results deserve review; no approved combat or card numbers were changed. Median steady cast-response estimates were 10.46 minutes for 共鳴武者 and 16.59 minutes for 琉, excluding map/reward/rest time. The latter exceeds the proposed twelve-minute target. These are synthetic observations, not new difficulty rulings.

The adversarial parity audit, reference and controlled-policy simulation tables, fixes and remaining intentional differences are recorded in `docs/OPEN_QUESTIONS.md`. The production heuristic is not the reference decision policy; the reported win rates must retain that qualification.
