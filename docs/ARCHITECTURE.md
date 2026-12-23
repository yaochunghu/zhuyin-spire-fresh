# Application structure

`src/main.ts` loads a validated save and mounts the UI with the real engine. The engine owns immutable JSON state and synchronous command transitions; the UI renders snapshots, handles local audio and persists transitions. Engine RNG streams for combat, rewards and casting are independent of rendering.

- `src/engine`: run flow, combat, seeded content providers and synthetic simulation.
- `src/types`: commands, events, state and content contracts.
- `src/content`: approved card, word, math, audio and art data.
- `src/platform`: RNG, validated saves, namespaced storage and settings.
- `src/theme/roles.json`: the single approved light/dark palette table.
- `src/ui`: DOM controls, SVG recipe renderer, pencil layer and audio channel.
- `tests/fixtures` and `tests/e2e/harness.*`: isolated presentation fixtures. No production entry imports them.

Stable saves restore map, reward and rest exactly. A fight checkpoint records the complete pre-entry map state; loading a fight restores it and repeats encounter entry. Cast feedback remains visible until dismissed, including the last hit. Opening a cast spends the card and Energy immediately. Unanswered prompts stay open until answered; a math retry spends no additional Energy.

See the engine and UI READMEs for implementation details. Integration browser tests read the documented save format for answers and seed selection; production exposes no test state hook.
