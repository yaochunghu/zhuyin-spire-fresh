import { expect, test } from "@playwright/test";
import { spawn } from "node:child_process";
test("built application starts a fight with no test oracle, fixture page or external requests", async ({
  page,
  request,
}) => {
  const server = spawn(
    process.execPath,
    [
      "node_modules/vite/bin/vite.js",
      "preview",
      "--host",
      "127.0.0.1",
      "--port",
      "4273",
      "--strictPort",
    ],
    { stdio: "ignore" },
  );
  try {
    let ready = false;
    for (let i = 0; i < 100; i++) {
      try {
        if ((await request.get("http://127.0.0.1:4273")).ok()) {
          ready = true;
          break;
        }
      } catch {}
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
    expect(ready).toBe(true);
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
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  } finally {
    server.kill();
  }
});
