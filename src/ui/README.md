# Presentation layer

The SVG adapter reads the approved A02–A06, A08 and A08-rev1 JSON recipes.
It resolves parameters, ordered parts, poses, foot anchors and live text slots.
Card illustrations reuse the approved A02 sound, shield and score parts.
All sixteen faces carry their content glyph, cost, name and teacher line.
琉 remains a labelled temporary star stand-in pending Art VS-A07.

Pencil uses an intact contour with a second broken graphite trace and a small
noise displacement on shape groups. Glyph slots are separate DOM siblings.
Token and choice faces are clean. Boil changes only noise seeds, at about four
redraws per second. Reduced motion retains a static pencil contour. Two slow
measurement windows reduce boil to about one redraw per second; two further
slow windows disable it until the app is remounted. Settings cannot override
that session fallback. Render randomness never uses the engine RNG.

Dialogs trap focus, keep the board inert, restore their opener, and preserve
token focus during updates. Space/Enter activate controls; Escape closes settings
and leaves the cast prompt open; Backspace removes the last 注音 token. Counts, corrections and
battle feedback have text equivalents and live announcements. Listening modes
hide the word unless a hint or visible adult read-aloud fallback requires it.
Only local clips or a local zh-TW system voice are used; mute stops both.

Browser fixtures and their state hook live under tests/e2e and are separate
HTML entry points. Vite's production entry does not import those tests.
The production smoke also serves dist and checks that no browser oracle exists.

## Validation and integration boundary

The browser suite covers both heroes and themes, five required viewports,
all screens and cast states, glyph pixels, setting persistence, theme/pencil
geometry, focus, audio cancellation, privacy reset and a 4× CPU frame proxy.
Review screenshots are generated under `test-results/screenshots` by
the browser suite. Vertical page scrolling remains available for longer
hands and large text; the matrix forbids horizontal overflow and overlapping
controls. Short landscape casts use two columns with a dedicated action row.

The application imports the real engine. Full integration tests complete both heroes
in both themes, exercise map/reward/rest reloads, restart a pending fight,
check wrong-answer spending and retry controls, and repeat dark-theme runs
using only Tab and Enter. Fixture screens supplement those real runs for the
responsive, glyph and presentation matrix; they are not shipped.
