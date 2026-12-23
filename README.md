# 注音之塔

A fresh standalone code-drawn vertical slice, inspired by Slay the Spire.
Traditional Chinese learning prompts, local assets and local saves; no account
or third-party runtime requests.

This checkout currently contains **the foundation only**. The navigation shell
uses a typed fake engine. It is not yet a playable combat game. The next tasks
implement the engine and SVG UI in parallel using the shared contract.

Use Node 22.12 or newer:

```sh
npm install
npm run dev
npm run build
npm run preview
npm test
npm run test:gates
```

`npm run sim` is an explicit pending entry point (exits nonzero) for the engine
agent's 200-seed simulation. `npm run test:e2e` runs the foundation browser smoke;
install browser binaries with `npx playwright install chromium` first. The UI
agent will extend this to the required browser/theme/viewport matrix.

See [architecture and ownership](docs/ARCHITECTURE.md),
[open questions](docs/OPEN_QUESTIONS.md), and [asset notices](THIRD_PARTY_NOTICES.md).
All colours live in `src/theme/roles.json`, the approved VS-A01-rev3 role table.
琉's on-screen figure must remain an obviously temporary stand-in while waiting
on Art VS-A07. The palette decision remains open. Neither placeholder implies
approval of a new character look or palette.

The app saves only under `zhuyin-spire-slice-` keys. Mid-fight resume is specified
to restart the same fight from its checkpoint; map, reward and rest resume
exactly. The engine task will implement that reconstruction. Settings default
to following the device, pencil on and sound on. All data stays on the device.
