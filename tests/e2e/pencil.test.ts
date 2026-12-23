// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { startPencil } from "../../src/ui/pencil";
afterEach(() => vi.unstubAllGlobals());
function clock(reduced = false) {
  let callback: FrameRequestCallback = () => {};
  let stopped = false;
  vi.stubGlobal("matchMedia", () => ({
    matches: reduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    callback = cb;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {
    stopped = true;
  });
  return { tick: (ms: number) => callback(ms), stopped: () => stopped };
}
it("reduces art boil rate before turning pencil off for the session; preference refresh cannot re-enable it", () => {
  const c = clock();
  let preference = true;
  const pencil = startPencil(() => preference);
  expect(document.documentElement.dataset.pencilRate).toBe("normal");
  for (let t = 50; t <= 4250; t += 50) c.tick(t);
  expect(document.documentElement.dataset.pencilRate).toBe("slow");
  expect(document.documentElement.dataset.pencil).toBe("on");
  for (let t = 4300; t <= 8500; t += 50) c.tick(t);
  expect(document.documentElement.dataset.pencilRate).toBe("off");
  expect(document.documentElement.dataset.pencil).toBe("off");
  preference = false;
  pencil.refresh();
  preference = true;
  pencil.refresh();
  expect(document.documentElement.dataset.pencil).toBe("off");
  pencil.dispose();
  expect(c.stopped()).toBe(true);
});
it("keeps one static pencil under reduced motion and clean lines when disabled", () => {
  const c = clock(true);
  let enabled = true;
  const grain = document.createElement("div");
  grain.className = "pencil-grain";
  grain.setAttribute("seed", "7");
  document.body.append(grain);
  const pencil = startPencil(() => enabled);
  for (let t = 50; t <= 10000; t += 50) c.tick(t);
  expect(grain.getAttribute("seed")).toBe("7");
  expect(document.documentElement.dataset.pencilRate).toBe("normal");
  enabled = false;
  pencil.refresh();
  expect(document.documentElement.dataset.pencil).toBe("off");
  pencil.dispose();
  grain.remove();
});
