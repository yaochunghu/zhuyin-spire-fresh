/** Art-only boil. Slow devices reduce redraws before disabling pencil for this session. */
export function startPencil(getEnabled: () => boolean): {
  refresh: () => void;
  dispose: () => void;
} {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let raf = 0,
    previous = 0,
    sampleStart = 0,
    frames = 0,
    slowSamples = 0,
    lastBoil = 0,
    seed = 7,
    level = 0;
  const refresh = () => {
    document.documentElement.dataset.pencil =
      getEnabled() && level < 2 ? "on" : "off";
    document.documentElement.dataset.pencilRate =
      level === 0 ? "normal" : level === 1 ? "slow" : "off";
  };
  function tick(now: number) {
    if (previous && now - previous < 1000) {
      frames++;
      if (!sampleStart) sampleStart = now;
      if (now - sampleStart >= 2000) {
        const fps = (frames * 1000) / (now - sampleStart);
        if (getEnabled() && !motion.matches && fps < 30) slowSamples++;
        else slowSamples = 0;
        if (slowSamples >= 2 && level < 2) {
          level++;
          slowSamples = 0;
          refresh();
        }
        frames = 0;
        sampleStart = now;
      }
    }
    previous = now;
    if (
      getEnabled() &&
      level < 2 &&
      !motion.matches &&
      now - lastBoil > (level === 0 ? 240 : 700)
    ) {
      lastBoil = now;
      seed = seed === 7 ? 13 : 7;
      document
        .querySelectorAll(".pencil-grain")
        .forEach((n) => n.setAttribute("seed", String(seed)));
    }
    raf = requestAnimationFrame(tick);
  }
  const resetSample = () => {
    previous = 0;
    sampleStart = 0;
    frames = 0;
    slowSamples = 0;
  };
  document.addEventListener("visibilitychange", resetSample);
  motion.addEventListener("change", refresh);
  refresh();
  raf = requestAnimationFrame(tick);
  return {
    refresh,
    dispose() {
      cancelAnimationFrame(raf);
      motion.removeEventListener("change", refresh);
      document.removeEventListener("visibilitychange", resetSample);
    },
  };
}
