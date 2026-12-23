# Engine parity audit

The current game (PR162) is the behavior reference. Combat checks cover all 16 base cards, both starter decks/relics, HP, Energy, draw/hand limits, every encounter, normal intents, guardian phases/summons, Block, vulnerability, rest, rewards, stars and constellations. Differential comparisons agreed for 2,304 card/resource configurations and 800 enemy turns. Persistent regressions are in `tests/engine/parity.test.ts` and `tests/engine/combat.test.ts`.

Cast tests require payment when the prompt opens, a required answer, correction feedback, one math retry without another payment, hint exemption and correct discard/exhaust handling. Save tests restore stable checkpoints exactly and restart the entire fight after reload, including paid unanswered prompts and retry states. Both heroes have complete-run and faint-ending coverage.

## Win-rate comparison

Each row uses seeds 0–199. The first table compares the current game’s child model with this repository’s stronger combat/reward policy. These are different policies, so this table alone cannot measure an engine difficulty change.

| Persona | Reference 共鳴 wins | Fresh production sim 共鳴 wins | Reference 琉 wins | Fresh production sim 琉 wins |
| --- | --- | --- | --- | --- |
| steady | 18.5% | 66.0% | 5.5% | 94.5% |
| struggling | 1.0% | 20.5% | 0.0% | 1.0% |
| confusable | 1.0% | 6.5% | 6.0% | 94.5% |
| mistap | 5.5% | 38.0% | 8.0% | 95.5% |
| fast | 66.0% | 98.0% | 25.5% | 100.0% |

The repository simulator selects low-HP/Block targets, scores actual card effects and favors threatened defense. The current game’s child model keeps the selected/first living target, prioritizes threatened Block then printed attack, and uses a different reward ranking/skip policy. Its printed metadata does not recognize 琉’s basic shield as a defensive option, although the actual Block effect matches. Error selection and response-time random streams also differ.

For a controlled comparison, the current game’s unchanged child-model functions drive both engines with identical printed card metadata, targeting, reward choices and cast decisions:

| Persona | Reference 共鳴 wins | Fresh with reference policy | Reference 琉 wins | Fresh with reference policy |
| --- | --- | --- | --- | --- |
| steady | 18.5% | 18.0% | 5.5% | 7.0% |
| struggling | 1.0% | 3.5% | 0.0% | 0.0% |
| confusable | 1.0% | 0.0% | 6.0% | 7.0% |
| mistap | 5.5% | 6.5% | 8.0% | 5.5% |
| fast | 66.0% | 69.0% | 25.5% | 25.0% |

When the current game’s own child model drives both engines, win rates match within a few percentage points (at most 3). The large gap in the first table comes from simulator policy, not a difficulty change. Approved card, enemy, heal, relic and accuracy numbers remain unchanged. Exact seeded results differ because prompt sampling, random streams, supported math content and adaptation differ.

The current game’s five 共鳴 simulation rates were reproduced before extending the comparison to 琉. The 琉 comparison includes the once-per-fight retry. Both controlled simulations completed without softlocks.

Production steady median cast-response estimates are 共鳴 10.46 minutes and 琉 16.59 minutes. With the current game’s policy, current/rebuilt medians are 共鳴 7.38/7.25 and 琉 6.23/6.35 minutes. Earlier faint endings shorten these estimates; navigation and human play time are excluded. 琉’s production estimate exceeds the proposed twelve-minute target. The balance-gate policy remains an open question.

## Content and scope

The rebuild retains standalone delivery, explicit answer feedback, actual-attempt adult counts, nominal-tier caps, parent-band adaptation, all eight required math cards, uniform reachable math cells, balanced vocabulary draws and its own state/random-stream schema. G1 reports approved-source versus default-core shortfalls separately. G2 covers all 725 math variants, including compare, with 10,000 draws per eligible cell. G5 checks 1,000 seeded expanding decks per hero. These slice results do not establish balance for the full hero catalogs.
