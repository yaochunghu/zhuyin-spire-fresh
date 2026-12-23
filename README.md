# 注音之塔

Standalone, code-drawn learning game for 一年級 / 5–7 歲. Pick 共鳴武者 to practise 注音 or 琉 to count stars and answer math questions. Each journey has three normal fights, a rest, a boss and card rewards.

Use Node.js 22.12 or later:

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. `npm run build` creates `dist`; `npm run preview` serves it locally.

```sh
npm test
npm run test:gates
npm run sim
npx playwright install chromium webkit
npm run build
npm run test:e2e
```

The simulation runs 200 seeds × five personas × both heroes, with deterministic save/load comparisons. Browser tests cover real full runs and isolated presentation states. CI runs these checks on pull requests and pushes to main; it does not deploy.

Tab moves between controls; Enter or Space activates them. Escape closes settings; an unanswered cast stays open. Playing a card spends the card and Energy as the prompt opens; Backspace removes the last 注音 token. Settings offer device/light/dark appearance, pencil lines and sound. When audio is unavailable or muted, an adult read-aloud line appears.

Progress saves locally under `zhuyin-spire-slice-` keys. Reload resumes the map, reward or rest. Reload during combat restarts that fight and displays a notice. Reload after an ending returns to the title; 再玩一次 starts with a new seed. 清除這次記錄 removes only this game's local data.

琉 uses a temporary stand-in figure while waiting on Art VS-A07. The teacher word clips and the card name and description clips are the reused ElevenLabs teacher clips from the original 注音之塔 project: placeholder synthetic speech generated with ElevenLabs, as described in the asset notices. Palette selection is awaiting the owner; the current approved role table is retained. 琉 visual samples are also awaiting Art and owner selection. See [open questions](docs/OPEN_QUESTIONS.md) and [asset notices](THIRD_PARTY_NOTICES.md).
