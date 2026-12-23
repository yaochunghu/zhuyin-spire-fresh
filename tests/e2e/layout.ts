import type { Page } from "@playwright/test";
export async function layoutProblems(page: Page, allowDialogScroll = false) {
  return page.evaluate((allowDialogScroll) => {
    const issues: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth + 1)
      issues.push("document horizontal overflow");
    const dialog = [
      ...document.querySelectorAll<HTMLElement>("[role=dialog]"),
    ].at(-1);
    const scope = dialog ?? document.querySelector("main")!;
    if (dialog && dialog.scrollWidth > dialog.clientWidth + 1)
      issues.push("dialog horizontal overflow");
    if (!allowDialogScroll && dialog && dialog.scrollHeight > dialog.clientHeight + 1)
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
  }, allowDialogScroll);
}
