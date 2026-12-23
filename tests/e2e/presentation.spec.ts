import { expect, test, type Page } from "@playwright/test";
import { mkdir, readdir, readFile } from "node:fs/promises";
const sizes = [
  { width: 640, height: 360 },
  { width: 844, height: 390 },
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
  { width: 1024, height: 768 },
];
const scenes: Record<string, string> = {
  title: "phase=title",
  map: "phase=map&fork=1",
  battle: "phase=fight&pack=triple&restart=1",
  boss: "phase=fight&pack=boss",
  reward: "phase=reward",
  rest: "phase=rest",
  win: "phase=end",
  faint: "phase=end&faint=1",
  empty: "phase=end&faint=1&empty=1",
  cast: "phase=fight&prompt=1",
  recognize: "phase=fight&prompt=1&mode=recognize",
  listenHard: "phase=fight&prompt=1&mode=listenHard",
  right: "phase=fight&result=right",
  wrong: "phase=fight&result=wrong",
  settings: "phase=title&settings=1",
};
async function open(page: Page, scene: string, hero = "echoMage") {
  await page.goto(`/tests/e2e/harness.html?hero=${hero}&${scene}`);
  await expect(page.locator("main")).toBeVisible();
}
async function layoutProblems(page: Page) {
  return page.evaluate(() => {
    const issues: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth + 1)
      issues.push("document horizontal overflow");
    const dialog = [
      ...document.querySelectorAll<HTMLElement>("[role=dialog]"),
    ].at(-1);
    const scope = dialog ?? document.querySelector("main")!;
    if (dialog && dialog.scrollWidth > dialog.clientWidth + 1)
      issues.push("dialog horizontal overflow");
    if (dialog && dialog.scrollHeight > dialog.clientHeight + 1)
      issues.push("fixture dialog content exceeds viewport");
    const controls = [
      ...scope.querySelectorAll<HTMLElement>("button,summary"),
    ].filter(
      (n) => !n.closest("[inert]") && getComputedStyle(n).display !== "none",
    );
    for (const n of controls) {
      const r = n.getBoundingClientRect();
      if (r.left < -0.5 || r.right > innerWidth + 0.5)
        issues.push(
          `${n.getAttribute("aria-label") ?? n.textContent} outside horizontally`,
        );
    }
    for (let i = 0; i < controls.length; i++)
      for (let j = i + 1; j < controls.length; j++) {
        const a = controls[i]!,
          b = controls[j]!;
        if (a.contains(b) || b.contains(a)) continue;
        const x = a.getBoundingClientRect(),
          y = b.getBoundingClientRect();
        if (
          Math.min(x.right, y.right) - Math.max(x.left, y.left) > 2 &&
          Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 2
        )
          issues.push(
            `controls overlap: ${a.getAttribute("aria-label") ?? a.textContent} / ${b.getAttribute("aria-label") ?? b.textContent}`,
          );
      }
    for (const n of document.querySelectorAll(
      "[data-glyph],.button-label,.hud span,.question,.correction",
    ))
      for (let p: Element | null = n; p; p = p.parentElement) {
        const style = getComputedStyle(p);
        if (style.filter !== "none")
          issues.push(`filtered glyph ${n.textContent}`);
      }
    return issues;
  });
}
for (const theme of ["light", "dark"] as const)
  for (const hero of ["echoMage", "abacusFist"])
    test(`${hero} ${theme}: every screen, five viewports and screenshots`, async ({
      page,
    }) => {
      test.setTimeout(120000);
      const errors: string[] = [],
        external: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      page.on("request", (r) => {
        if (new URL(r.url()).origin !== "http://127.0.0.1:4173")
          external.push(r.url());
      });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await mkdir("/tmp/zr-shots", { recursive: true });
      for (const [scene, query] of Object.entries(scenes)) {
        await open(page, query, hero);
        for (const size of sizes) {
          await page.setViewportSize(size);
          expect(
            await layoutProblems(page),
            `${hero} ${theme} ${scene} ${size.width}`,
          ).toEqual([]);
          if (size.width === 390 || size.width === 1024 || size.width === 640)
            await page.screenshot({
              path: `/tmp/zr-shots/${hero}-${theme}-${scene}-${size.width}.png`,
              fullPage: true,
            });
        }
        if (scene === "wrong") {
          await expect(
            page.getByText("一起看看答案", { exact: true }),
          ).toBeVisible();
          if (hero === "abacusFist")
            await expect(
              page.getByRole("button", { name: "再算一次" }),
            ).toBeVisible();
          else
            await expect(
              page.getByRole("button", { name: "再算一次" }),
            ).toHaveCount(0);
        }
        if (scene === "battle")
          await expect(
            page.getByText("這場重新開始，一起再試試。"),
          ).toBeVisible();
        if (scene === "map")
          await expect(page.getByText("沒走", { exact: true })).toBeVisible();
      }
      expect(errors).toEqual([]);
      expect(external).toEqual([]);
    });
test("settings persist, follow device live, trap focus and restore it", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "設定", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "設定", exact: true });
  await expect(dialog.getByRole("button", { name: "跟隨裝置" })).toBeFocused();
  await dialog.getByRole("button", { name: "深色", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const pencil = dialog
    .locator("fieldset")
    .filter({ has: page.locator("legend", { hasText: "鉛筆線" }) });
  await pencil.getByRole("button", { name: "關", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-pencil", "off");
  await dialog.getByRole("button", { name: "清除這次記錄" }).focus();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "跟隨裝置" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(
    dialog.getByRole("button", { name: "清除這次記錄" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "設定", exact: true }),
  ).toBeFocused();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-pencil", "off");
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await page.getByRole("button", { name: "跟隨裝置" }).click();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
test("pencil changes art only; crisp glyph pixels and boxes, reduced motion stops boil", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "phase=reward");
  const glyph = page.locator(".card .slot-glyph").first();
  const before = await glyph.screenshot();
  const boxes = await page.locator(".card").evaluateAll((nodes) =>
    nodes.map((n) => {
      const r = n.getBoundingClientRect();
      return [r.x, r.y, r.width, r.height];
    }),
  );
  const seed = await page.locator(".pencil-grain").first().getAttribute("seed");
  await page.waitForTimeout(600);
  expect(await page.locator(".pencil-grain").first().getAttribute("seed")).toBe(
    seed,
  );
  await page.getByRole("button", { name: "設定", exact: true }).click();
  const field = page
    .getByRole("dialog")
    .locator("fieldset")
    .filter({ has: page.locator("legend", { hasText: "鉛筆線" }) });
  await field.getByRole("button", { name: "關", exact: true }).click();
  await page.keyboard.press("Escape");
  expect(
    (await glyph.screenshot()).equals(before),
    "glyph pixels stay identical",
  ).toBe(true);
  expect(
    await page.locator(".card").evaluateAll((nodes) =>
      nodes.map((n) => {
        const r = n.getBoundingClientRect();
        return [r.x, r.y, r.width, r.height];
      }),
    ),
  ).toEqual(boxes);
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await field.getByRole("button", { name: "開", exact: true }).click();
  await page.keyboard.press("Escape");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => page.locator(".pencil-grain").first().getAttribute("seed"))
    .not.toBe(seed);
});
test("keyboard cast, accessible groups, hint, cancellation and correction", async ({
  page,
}) => {
  await open(page, "phase=fight");
  const card = page.getByRole("button", { name: /音波擊/ }).first();
  await card.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "出招" });
  await expect(dialog.getByRole("button", { name: "再聽一次" })).toBeFocused();
  for (const label of ["聲母 ㄅ", "韻母 ㄚ", "聲調 ˋ"]) {
    await dialog.getByRole("button", { name: label, exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(
      dialog.getByRole("button", { name: label, exact: true }),
    ).toBeFocused();
  }
  await dialog.getByRole("button", { name: "出招", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "答對了！" })).toBeVisible();
  await page.getByRole("button", { name: "繼續" }).click();
  await expect(card).toBeFocused();
  await card.press("Enter");
  await page.keyboard.press("Escape");
  await expect(card).toBeFocused();
  await open(page, "phase=fight&prompt=1", "abacusFist");
  await page.getByRole("button", { name: "4", exact: true }).press("Enter");
  await expect(
    page.getByRole("heading", { name: "一起看看答案" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "再算一次" }).press("Enter");
  await expect(
    page.getByRole("button", { name: "5", exact: true }),
  ).toBeVisible();
});
test("muting stops playback and provides adult read-aloud; listening keeps word hidden", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "zhuyin-spire-slice-settings-v1",
      JSON.stringify({ theme: "system", pencil: true, sound: false }),
    );
  });
  await open(page, "phase=fight&prompt=1&mode=listenHard");
  await expect(page.getByText("請大人讀給我聽：爸爸")).toBeVisible();
  await expect(page.locator('[data-recipe="cast.pictureFrame"]')).toHaveCount(
    0,
  );
  await expect(page.locator(".question")).toHaveCount(0);
});
test("all sixteen card faces use frame recipes and production has no browser harness", async ({
  page,
}) => {
  await open(page, "phase=reward&gallery=1");
  await expect(page.locator(".gallery>.art-face")).toHaveCount(16);
  await expect(
    page.locator('.gallery [data-recipe="frame.skill"]'),
  ).not.toHaveCount(0);
  const files = await readdir("dist/assets");
  const shipped = (
    await Promise.all(
      files
        .filter((f) => f.endsWith(".js"))
        .map((f) => readFile(`dist/assets/${f}`, "utf8")),
    )
  ).join("");
  expect(shipped).not.toContain("uiTest");
  expect(shipped).not.toContain("tests/e2e");
});
test("4× CPU battle frame proxy remains above 24 fps", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await open(page, "phase=fight&pack=boss", "abacusFist");
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const fps = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let count = 0;
        const start = performance.now();
        function frame(t: number) {
          count++;
          if (t - start >= 3000) resolve((count * 1000) / (t - start));
          else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      }),
  );
  expect(fps).toBeGreaterThanOrEqual(24);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
});
test("one audio channel cancels replay, mute stops it, and reset clears only game data", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const calls = { play: 0, pause: 0 };
    (window as unknown as { audioCalls: typeof calls }).audioCalls = calls;
    class LocalAudio extends EventTarget {
      constructor(_src: string) {
        super();
      }
      play() {
        calls.play++;
        return Promise.resolve();
      }
      pause() {
        calls.pause++;
      }
    }
    Object.defineProperty(window, "Audio", {
      value: LocalAudio,
      configurable: true,
    });
  });
  await open(page, "phase=fight&prompt=1");
  await page.getByRole("button", { name: "再聽一次" }).click();
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { audioCalls: { play: number; pause: number } })
          .audioCalls,
    ),
  ).toEqual({ play: 2, pause: 1 });
  await page
    .getByRole("dialog", { name: "出招" })
    .getByRole("button", { name: "設定", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "設定", exact: true })
    .locator("fieldset")
    .filter({ has: page.locator("legend", { hasText: "聲音" }) })
    .getByRole("button", { name: "關", exact: true })
    .click();
  await page.keyboard.press("Escape");
  await expect(
    page
      .getByRole("dialog", { name: "出招" })
      .getByRole("button", { name: "設定", exact: true }),
  ).toBeFocused();
  await page.getByRole("button", { name: "再聽一次" }).click();
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { audioCalls: { play: number } }).audioCalls.play,
    ),
  ).toBe(2);
  await expect(page.getByText("請大人讀給我聽：爸爸")).toBeVisible();
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("unrelated-app", "keep"));
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await page.getByRole("button", { name: "清除這次記錄" }).click();
  await expect(
    page.getByRole("heading", { name: "注音之塔", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((k) =>
        k.startsWith("zhuyin-spire-slice-"),
      ),
    ),
  ).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem("unrelated-app"))).toBe(
    "keep",
  );
});
test("all screens keep identical geometry and glyph fonts across theme and pencil settings", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1024, height: 768 });
  for (const hero of ["echoMage", "abacusFist"])
    for (const scene of Object.values(scenes)) {
      let baseline: unknown;
      for (const theme of ["light", "dark"])
        for (const pencil of [true, false]) {
          await page.goto("/");
          await page.evaluate(
            ({ theme, pencil }) =>
              localStorage.setItem(
                "zhuyin-spire-slice-settings-v1",
                JSON.stringify({ theme, pencil, sound: false }),
              ),
            { theme, pencil },
          );
          await open(page, scene, hero);
          const geometry = await page
            .locator("button,.art-slot,.question,.hud")
            .evaluateAll((nodes) =>
              nodes.map((n) => {
                const b = n.getBoundingClientRect(),
                  s = getComputedStyle(n);
                return [
                  b.x,
                  b.y,
                  b.width,
                  b.height,
                  s.fontFamily,
                  s.fontSize,
                  s.fontWeight,
                ];
              }),
            );
          if (baseline)
            expect(geometry, `${hero} ${scene} ${theme} ${pencil}`).toEqual(
              baseline,
            );
          else baseline = geometry;
        }
    }
});
test("cast Backspace deletes one token and all target sizes meet the contract", async ({
  page,
}) => {
  await open(page, "phase=fight&prompt=1");
  const token = page.getByRole("button", { name: "聲母 ㄅ", exact: true });
  await token.press("Space");
  await expect(token).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Backspace");
  await expect(token).toHaveAttribute("aria-pressed", "false");
  for (const size of sizes) {
    await page.setViewportSize(size);
    const problems = await page
      .locator(".token,.choice,.primary,.cast-settings")
      .evaluateAll((nodes) =>
        nodes.flatMap((n) => {
          const r = n.getBoundingClientRect(),
            min = n.classList.contains("token")
              ? 48
              : n.classList.contains("cast-settings")
                ? 44
                : 64;
          return r.width < min || r.height < min
            ? [`${n.textContent} ${r.width}×${r.height}`]
            : [];
        }),
      );
    expect(problems).toEqual([]);
  }
});
test("battle events announce damage and real card faces cover both complete pools", async ({
  page,
}) => {
  await open(page, "phase=fight&pack=boss", "abacusFist");
  await expect(page.locator(".ten-frame")).toHaveAttribute(
    "aria-label",
    "湊十：6 顆星星，星座 1",
  );
  await expect(page.locator(".ten-frame span", { hasText: "★" })).toHaveCount(
    6,
  );
  await page.evaluate(() =>
    (
      window as unknown as { uiTest: { emit: (events: unknown[]) => void } }
    ).uiTest.emit([
      { type: "damage", targetUid: "hero", amount: 3 },
      { type: "damage", targetUid: "e0", amount: 5 },
    ]),
  );
  await expect(page.getByRole("status")).toHaveText(
    "夥伴受到 3 點傷害，對手受到 5 點傷害",
  );
  await expect(page.locator(".battle-feedback")).toHaveText(
    "夥伴受到 3 點傷害，對手受到 5 點傷害",
  );
  await expect(
    page.locator('[data-recipe="chip.heavy"] .pencil-grain'),
  ).toHaveCount(1);
  await expect(page.locator(".intent .slot-value").first()).toHaveText("10");
  expect(await page.locator(".arena").innerText()).not.toMatch(/[×✕]/u);
  for (const hero of ["echoMage", "abacusFist"]) {
    await open(page, "phase=reward&allcards=1", hero);
    await expect(page.locator(".card")).toHaveCount(8);
    await expect(page.locator(".card .slot-effect")).toHaveCount(8);
    for (const face of await page.locator(".card .slot-effect").all())
      expect((await face.innerText()).length).toBeGreaterThan(0);
  }
});
