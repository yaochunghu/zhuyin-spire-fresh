# Asset notices

## Reused project audio

The files listed by `src/content/audio.json` are reused content from the original
注音之塔 project. The manifest is the exhaustive shipped asset list: teacher word
clips for the default core casting vocabulary, names and descriptions for the
sixteen slice cards, and the fifteen listed UI/combat/star/rest/ending SFX. No
other voice, music, shop, potion, gold or painted-art assets are included.

Teacher clips are placeholder synthetic speech generated with ElevenLabs
`eleven_v4` on a paid Starter plan whose terms include a commercial-use license,
according to the source project's audio notices. They use a synthetic designed
voice; no voice cloning or imitation of a real person was used. Voice identifiers
and account details are deliberately omitted from this public notice. These
clips may be replaced in a later audio pass. This notice records source
provenance; it does not relicense the recordings under an open-source license.

SFX are original procedural synthesis made for the project, with no downloaded
samples or third-party audio. The star sound `ding_A.mp3` was synthesized from
sine partials and encoded with ffmpeg/libmp3lame. Other included SFX are from the
project's original synthesized SFX batch. They carry no separate third-party
asset license. No synthesis or audio runtime source code has been copied.

## Reused code-drawn art content

The approved role table and JSON art recipes are original project content,
reused as data: VS-A01 revision 3, VS-A02, VS-A03, VS-A04, VS-A05 revision 1,
VS-A06, VS-A08 title content and VS-A08 revision 1. They define palette roles,
parts, layouts and poses for the SVG slice. No third-party artwork, painted
sprites, web fonts, or reference renderer source code is included. The recipes
carry no separate third-party asset license in the source notices. 琉's VS-A07
recipe is pending; the foundation supplies no new character design.

## Development dependencies

Vite, TypeScript, Vitest, jsdom, Playwright, Node type declarations and their
transitive dependencies are development tools. Their licenses remain in their
respective npm packages; package versions are pinned by `package-lock.json`.
There are no third-party runtime dependencies, CDNs, web-font services, analytics,
or remote audio requests. The new fixed five-step map does not reuse the original
project's procedural map-generation code.
