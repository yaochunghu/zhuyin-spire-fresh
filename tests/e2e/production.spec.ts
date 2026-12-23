import { expect, test } from "@playwright/test";
import { readdir, readFile } from "node:fs/promises";
test("built application starts a fight with no test oracle, fixture page or external requests", async ({
  page,
  request,
}) => {
    const errors: string[] = [],
      external: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("request", (r) => {
      if (new URL(r.url()).origin !== "http://127.0.0.1:4273")
        external.push(r.url());
    });
    await page.goto("http://127.0.0.1:4273");
    await page.getByRole("button", { name: "開始爬塔" }).press("Enter");
    await page.getByRole("button", { name: /史萊姆雙人組/ }).press("Enter");
    await expect(
      page.getByRole("button", { name: /音波擊/ }).first(),
    ).toBeVisible();
    expect(await page.evaluate(() => "uiTest" in window)).toBe(false);
    const harness = await request.get(
      "http://127.0.0.1:4273/tests/e2e/harness.html",
    );
    expect(await harness.text()).not.toContain("/tests/e2e/harness.ts");
    const scripts = (await readdir("dist/assets")).filter(name => name.endsWith(".js"));
    const bundle = (await Promise.all(scripts.map(name => readFile(`dist/assets/${name}`, "utf8")))).join("\n");
    for (const marker of ["uiTest", "createFixture", "createFakeEngine", "Synthetic simulation", "tests/e2e", "fixtures/game"])
      expect(bundle).not.toContain(marker);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
});
