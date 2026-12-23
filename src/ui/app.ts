import {
  AUDIO,
  CARDS,
  COPY,
  ENEMIES,
  HEROES,
  MAP,
  RELICS,
  RULES,
  STICKER_ORDER,
} from "../content";
import { persistSave } from "../platform/save";
import { browserStorage, clearSliceData } from "../platform/storage";
import { createSettingsStore, resolveTheme } from "../platform/settings";
import { applyTheme } from "../theme";
import type { CardId, CastResult, Command, Engine, HeroId } from "../types";
import { art, artFace, enemyArt, heroArt } from "./art";
import { startPencil } from "./pencil";
import "./shell.css";

export function mountApp(root: HTMLElement, engine: Engine): () => void {
  const settings = createSettingsStore(),
    device = matchMedia("(prefers-color-scheme: dark)");
  let selectedHero: HeroId = engine.getState().run.hero,
    settingsOpen = false,
    tokens: string[] = [],
    promptId = "",
    audio: HTMLAudioElement | null = null,
    fallback = false;
  let revealedResultId = "";
  const offersRetry = (result: CastResult) =>
    result.retryAvailable && result.promptId !== revealedResultId;
  let hurtTargets: string[] = [];
  let lastPrompt = "",
    feedback = "",
    lastView = "",
    returnFocus = "",
    settingsReturnFocus = "settings",
    adultOpen = false,
    audioGeneration = 0;
  const pencil = startPencil(() => settings.get().pencil);
  const live = document.createElement("div");
  live.className = "sr-only";
  live.setAttribute("role", "status");
  live.setAttribute("aria-live", "polite");
  document.body.append(live);
  const freshSeed = () => {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    return seed === engine.getState().run.seed ? (seed + 1) >>> 0 : seed;
  };
  const send = (command: Command) => {
    if (
      ["dismissCastResult", "start", "returnToTitle"].includes(
        command.type,
      )
    ) {
      audioGeneration++;
      audio?.pause();
      audio = null;
      window.speechSynthesis?.cancel();
    }
    return engine.dispatch(command);
  };
  const el = (tag: string, text = "", cls = "") => {
    const n = document.createElement(tag);
    n.textContent = text;
    if (cls) n.className = cls;
    if (cls === "selection") n.setAttribute("aria-live", "polite");
    return n;
  };
  const button = (text: string, action: () => void, cls = "") => {
    const b = el("button", text, cls) as HTMLButtonElement;
    b.type = "button";
    b.addEventListener("click", action);
    return b;
  };
  const say = (id: string | null, text: string) => {
    const generation = ++audioGeneration;
    audio?.pause();
    audio = null;
    window.speechSynthesis?.cancel();
    fallback = false;
    const unavailable = () => {
      if (generation === audioGeneration) {
        fallback = true;
        render();
      }
    };
    if (!settings.get().sound) {
      fallback = true;
      render();
      return;
    }
    const entry = id ? AUDIO[id] : undefined;
    if (entry) {
      audio = new Audio(`${import.meta.env.BASE_URL}${entry.file}`);
      audio.addEventListener("error", unavailable, { once: true });
      audio.play().catch(unavailable);
    } else {
      const voice = (window.speechSynthesis?.getVoices() ?? []).find(
        (v) => v.localService && v.lang.toLowerCase() === "zh-tw",
      );
      if (voice) {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = "zh-TW";
        utterance.voice = voice;
        utterance.onerror = unavailable;
        window.speechSynthesis?.speak(utterance);
      } else {
        fallback = true;
        render();
      }
    }
  };
  const theme = () => {
    applyTheme(
      document.documentElement,
      resolveTheme(settings.get(), device.matches),
    );
    pencil.refresh();
  };
  theme();
  device.addEventListener("change", theme);
  const unsubSettings = settings.subscribe(() => {
    if (!settings.get().sound) {
      audioGeneration++;
      audio?.pause();
      window.speechSynthesis?.cancel();
      fallback = true;
    }
    theme();
    render();
  });
  function openSettings() {
    settingsReturnFocus =
      (document.activeElement as HTMLElement | null)?.dataset.focusKey ??
      "settings";
    settingsOpen = true;
    render();
  }
  function decorated(
    text: string,
    action: () => void,
    recipe: string,
    cls = "",
    pose = "idle",
  ): HTMLButtonElement {
    const b = button("", action, `drawn-button ${cls}`);
    b.setAttribute("aria-label", text);
    b.append(art(recipe, pose), el("span", text, "button-label"));
    return b;
  }
  function card(id: CardId, action: () => void): HTMLElement {
    const c = CARDS[id],
      b = button("", action, `card card-${c.type}`);
    b.setAttribute(
      "aria-label",
      `${c.name}，${c.cast.kind === "math" ? "算一算" : "認注音"}，能量 ${c.cost}，${c.description}`,
    );
    const face = artFace(`frame.${c.type}`, {
      cost: String(c.cost),
      typeLabel: { attack: "攻擊", block: "防禦", skill: "技能" }[c.type],
      glyph: c.glyph,
      effect: c.teacherLine,
    });
    const illustration = el("span", "", "card-illustration");
    illustration.append(art(`frame.${c.type}`, "idle", `typeIcon.${c.type}`));
    face.append(illustration, el("strong", c.name, "card-name"));
    b.append(face);
    return b;
  }
  function render(): void {
    const focused =
      document.activeElement instanceof HTMLElement &&
      root.contains(document.activeElement)
        ? document.activeElement
        : null;
    const active = focused?.dataset.focusKey;
    if (focused && !root.querySelector("[role=dialog]"))
      returnFocus = active ?? returnFocus;
    const oldDetails = root.querySelector("details");
    if (oldDetails) adultOpen = oldDetails.open;
    const run = engine.getState().run;
    root.replaceChildren();
    const shell = el("main", "", "shell");
    root.append(shell);
    const top = el("header", "", "topbar");
    top.append(
      el("span", "✦ 注音之塔", "brand"),
      button("設定", openSettings, "small-button"),
    );
    top.querySelector("button")!.dataset.focusKey = "settings";
    shell.append(top);
    if (run.phase === "title") {
      const title = el("section", "", "title-screen");
      title.append(
        el("p", "一起走進", "eyebrow"),
        el("h1", "注音之塔", "sr-only"),
        artFace("title.mark", { title: "注音之塔", startLabel: "開始爬塔" }),
        el("p", "選一位夥伴，一起出發！", "subtitle"),
      );
      const picks = el("div", "", "hero-picks");
      for (const hero of Object.values(HEROES)) {
        const b = button(
          "",
          () => {
            selectedHero = hero.id;
            render();
          },
          `hero-pick ${selectedHero === hero.id ? "selected" : ""}`,
        );
        b.setAttribute("aria-label", `${hero.className} ${hero.name}`);
        b.setAttribute("aria-pressed", String(selectedHero === hero.id));
        b.append(
          heroArt(hero.id === "abacusFist"),
          el("strong", hero.className),
          el("span", hero.name),
        );
        picks.append(b);
      }
      const start = button(
        "開始爬塔",
        () =>
          send({
            type: "start",
            hero: selectedHero,
            seed: freshSeed(),
          }),
        "title-start",
      );
      title
        .querySelector(".slot-startLabel")!
        .setAttribute("aria-hidden", "true");
      title.querySelector(".art-face")!.append(start);
      title.append(picks);
      shell.append(title);
    } else if (run.phase === "map") {
      const section = el("section", "", "panel map-screen");
      section.append(
        el("p", "旅程", "eyebrow"),
        el("h1", "往塔頂出發"),
        el("p", "選一個亮起的地方。"),
      );
      if (run.restartedFight)
        section.append(el("p", COPY.fightRestarted, "notice"));
      const route = el("div", "", "route");
      for (let step = 0; step < 5; step++) {
        const row = el("div", "", "route-row");
        for (const node of MAP.filter((n) => n.step === step)) {
          const active = step === run.step;
          const status =
            step < run.step
              ? step === 1 && run.branchTaken && run.branchTaken !== node.id
                ? "沒走"
                : "走過了"
              : active
                ? "往這裡走"
                : "還沒到";
          const b = button(
            "",
            () => send({ type: "chooseNode", nodeId: node.id }),
            `node ${active ? "active" : ""}`,
          );
          b.disabled = !active;
          b.dataset.focusKey = `node-${node.id}`;
          b.append(
            art(
              `node.${node.kind}`,
              step < run.step
                ? status === COPY.untaken
                  ? "locked"
                  : "done"
                : active
                  ? "current"
                  : step === run.step + 1
                    ? "next"
                    : "locked",
            ),
            el("strong", node.name),
            el("small", status),
          );
          row.append(b);
        }
        route.append(row);
      }
      section.append(route);
      shell.append(section);
    } else if (run.phase === "fight" && run.combat) {
      const c = run.combat,
        board = el("section", "", "battle");
      const hud = el("div", "", "hud");
      hud.append(
        el("span", `生命 ${run.hp} / ${run.maxHp}`),
        el("span", `護盾 ${c.block}`),
        el("span", `能量 ${c.energy} / ${c.maxEnergy}`),
        el("span", `回合 ${c.turn}`),
      );
      board.append(hud);
      board.append(
        el("p", feedback || "選一張牌，再聽老師說。", "battle-feedback"),
      );
      if (run.restartedFight)
        board.append(el("p", COPY.fightRestarted, "notice"));
      const arena = el("div", "", "arena");
      const player = el("div", "", "fighter player");
      player.append(
        heroArt(
          run.hero === "abacusFist",
          hurtTargets.includes("hero") ? "hurt" : "idle",
        ),
        el("strong", HEROES[run.hero].className),
        el("small", RELICS[run.relics[0]!]?.name ?? ""),
      );
      arena.append(player);
      const enemies = el("div", "", "enemies");
      for (const enemy of c.enemies) {
        const b = button(
          "",
          () => send({ type: "selectTarget", enemyUid: enemy.uid }),
          `fighter enemy ${c.targetUid === enemy.uid ? "selected" : ""}`,
        );
        b.disabled = enemy.hp <= 0;
        const intent = { ...enemy.intent };
        // The guardian's summon is once per fight and requires a free slot.
        if (!(enemy.phase === 2 && enemy.patternIndex === 1 && c.enemies.length < RULES.maxEnemies))
          delete intent.summon;
        const nextSummons = enemy.nextIntent.summon && enemy.phase === 2 && enemy.patternIndex === 0 && c.enemies.length < RULES.maxEnemies;
        const intentLabel = {
          attack: "攻擊",
          heavy: "重擊",
          multi: "連擊",
          block: "護盾",
        };
        const chip = el("span", "", "intent");
        chip.append(
          artFace(
            `chip.${intent.kind === "multi" ? "multiHit" : intent.kind}`,
            {
              value: String(
                intent.kind === "block" ? intent.value : enemy.totalDamage,
              ),
            },
          ),
        );
        if (intent.summon) chip.append(art("chip.summon"));
        if (enemy.hp === 0) { chip.replaceChildren(); chip.hidden = true; }
        b.setAttribute(
          "aria-label",
          `${ENEMIES[enemy.enemyId].name}，生命 ${enemy.hp}，${enemy.hp === 0 ? "休息中" : `${intentLabel[intent.kind]} ${intent.kind === "block" ? intent.value : enemy.totalDamage}${intent.summon ? "，召喚" : ""}`}`,
        );
        b.setAttribute("aria-pressed", String(c.targetUid === enemy.uid));
        b.dataset.focusKey = `enemy-${enemy.uid}`;
        b.append(
          chip,
          el(
            "small",
            enemy.hp === 0 ? "休息中" : `${intentLabel[intent.kind]}${intent.summon ? "・召喚" : ""}`,
          ),
          enemyArt(
            enemy.enemyId,
            enemy.hp <= 0
              ? "defeated"
              : hurtTargets.includes(enemy.uid)
                ? "hurt"
                : intent.kind === "heavy"
                  ? "bigHit"
                  : "idle",
          ),
          el("strong", ENEMIES[enemy.enemyId].name),
          el("span", `生命 ${enemy.hp} / ${enemy.maxHp}　護盾 ${enemy.block}`),
          el(
            "small",
            enemy.hp === 0 ? "" : `${enemy.vulnerable ? "易傷 " + enemy.vulnerable + "　" : ""}下回合：${intentLabel[enemy.nextIntent.kind]}${nextSummons ? "・召喚" : ""}`,
          ),
        );
        enemies.append(b);
      }
      arena.append(enemies);
      board.append(arena);
      if (run.hero === "abacusFist") {
        const stars = el("div", "", "stars");
        stars.append(
          el("strong", `星星 ${c.stars} / 10　・　星座 ${c.constellations}`),
        );
        const grid = el("div", "", "ten-frame");
        grid.setAttribute(
          "aria-label",
          `湊十：${c.stars} 顆星星，星座 ${c.constellations}`,
        );
        for (let i = 0; i < 10; i++)
          grid.append(el("span", i < c.stars ? "★" : "☆"));
        stars.append(grid);
        board.append(stars);
      }
      const hand = el("div", "", "hand");
      for (const item of c.hand) {
        const b = card(item.cardId, () =>
          send({
            type: "playCard",
            cardUid: item.uid,
            ...(c.targetUid ? { targetUid: c.targetUid } : {}),
          }),
        );
        b.dataset.focusKey = `card-${item.uid}`;
        if (CARDS[item.cardId].cost > c.energy)
          (b as HTMLButtonElement).disabled = true;
        hand.append(b);
      }
      board.append(
        el("h2", "手牌", "hand-title"),
        hand,
        button(
          COPY.endTurn,
          () => send({ type: "endTurn" }),
          "primary end-turn",
        ),
      );
      shell.append(board);
    } else if (run.phase === "reward" && run.reward) {
      const section = el("section", "", "panel centered");
      section.append(el("p", "做得好！", "eyebrow"), el("h1", "選一張牌"));
      const cards = el("div", "", "reward-cards");
      for (const id of run.reward.cards)
        cards.append(
          card(id, () => send({ type: "chooseReward", cardId: id })),
        );
      section.append(
        cards,
        button(
          COPY.skipReward,
          () => send({ type: "chooseReward", cardId: null }),
          "secondary",
        ),
      );
      shell.append(section);
    } else if (run.phase === "rest") {
      const section = el("section", "", "panel centered");
      section.append(
        artFace("campfire", {
          heal: `+${Math.min(run.maxHp - run.hp, Math.floor(run.maxHp * RULES.restHealFraction))}`,
        }),
        el("h1", "休息"),
        el("p", `生命 ${run.hp} / ${run.maxHp}`),
        button(
          `回復 ${Math.min(run.maxHp - run.hp, Math.floor(run.maxHp * RULES.restHealFraction))} 點生命`,
          () => send({ type: "rest" }),
          "primary",
        ),
      );
      shell.append(section);
    } else if (run.phase === "end") {
      const section = el("section", "", "panel centered ending");
      const endingArt = el("div", "", "ending-scene");
      endingArt.append(
        artFace(
          "end.screen",
          { message: run.ending === "win" ? COPY.win : COPY.faint },
          run.ending === "win" ? "cheer" : "faint",
        ),
        heroArt(
          run.hero === "abacusFist",
          run.ending === "win" ? "idle" : "faint",
        ),
      );
      section.append(
        endingArt,
        el("h1", run.ending === "win" ? COPY.win : COPY.faint, "sr-only"),
        el("h2", COPY.stickers),
      );
      const sorted =
        run.hero === "echoMage"
          ? [...STICKER_ORDER].filter((s) => run.stickers.includes(s))
          : run.stickers;
      const stickers = el("div", "", "stickers");
      for (const s of sorted)
        stickers.append(artFace("sticker.frame", { glyph: s }));
      const earned = el("div", "", "earned");
      earned.append(stickers);
      section.append(
        earned,
        el(
          "p",
          sorted.length ? `你認得了 ${sorted.join(" ")}` : COPY.noStickers,
        ),
      );
      if (run.keepsake) {
        const keepsake = el("div", "", "keepsake");
        const face = card(run.keepsake, () => {});
        keepsake.setAttribute("aria-label", CARDS[run.keepsake].name);
        keepsake.append(...face.childNodes);
        earned.append(keepsake);
      }
      const details = el("details") as HTMLDetailsElement;
      details.open = adultOpen;
      details.append(
        el("summary", COPY.adult),
        el(
          "p",
          `答對 ${run.correctCount} 題，答錯 ${run.wrongCount} 題，認得 ${sorted.length} 個音`,
        ),
      );
      section.append(
        details,
        button(
          COPY.again,
          () =>
            send({
              type: "start",
              hero: run.hero,
              seed: freshSeed(),
            }),
          "primary",
        ),
      );
      shell.append(section);
    }
    if (run.prompt || run.castResult) {
      const overlay = el("div", "", "overlay");
      const modal = el("section", "", "modal");
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-label", "出招");
      modal.append(button("設定", openSettings, "cast-settings"));
      if (run.castResult) {
        const result = run.castResult;
        const retryOffered = offersRetry(result);
        if (!retryOffered)
          modal.append(el("h2", result.correct ? "答對了！" : "一起看看答案"));
        modal.append(
          art(
            result.correct ? "fx.right" : "fx.wrong",
            result.correct ? "burst" : "static",
          ),
        );
        if (!retryOffered) {
          modal.append(
            el(
              "p",
              result.correct ? "這張牌出招了！" : result.correction,
              "correction",
            ),
          );
          if (!result.correct && fallback)
            modal.append(el("p", `${COPY.readAloud}${result.correction}`, "notice"));
        }
        if (retryOffered)
          modal.append(
            decorated(
              COPY.retry,
              () => send({ type: "retryMath" }),
              "cast.again",
              "retry",
            ),
          );
        modal.append(
          button(
            "繼續",
            () => {
              if (retryOffered) {
                revealedResultId = result.promptId;
                live.textContent = result.correction;
                render();
                say(null, result.correction);
                root.querySelector<HTMLButtonElement>(".result-continue")
                  ?.focus({ preventScroll: true });
              } else send({ type: "dismissCastResult" });
            },
            "secondary result-continue",
          ),
        );
      } else if (run.prompt) {
        const p = run.prompt;
        modal.classList.add("cast-modal");
        if (promptId !== p.id) {
          promptId = p.id;
          tokens = [];
        }
        modal.append(el("h2", p.kind === "math" ? "一起算一算" : "聽老師說"));
        const content = el("div", "", "cast-content"),
          clue = el("div", "", "cast-clue"),
          answer = el("div", "", "cast-answer"),
          actions = el("div", "", "cast-actions");
        clue.append(
          decorated(
            "再聽一次",
            () => say(p.audioId, p.speechText),
            "cast.speaker",
            "speaker",
            fallback ? "unavailable" : "idle",
          ),
        );
        if (fallback)
          clue.append(el("p", `${COPY.readAloud}${p.speechText}`, "notice"));
        if (p.kind === "zhuyin") {
          if (p.mode !== "listenHard")
            clue.append(artFace("cast.pictureFrame", { picture: p.emoji }));
          if (p.mode === "recognize") clue.append(el("p", p.word, "question"));
          answer.append(
            el("p", `已選：${tokens.join(" ") || "　"}`, "selection"),
          );
          const groups = [
            ["聲母", p.tokens.filter((t) => /[ㄅ-ㄙ]/u.test(t))],
            ["韻母", p.tokens.filter((t) => /[ㄚ-ㄩ]/u.test(t))],
            ["聲調", p.tokens.filter((t) => !/[ㄅ-ㄩ]/u.test(t))],
          ] as const;
          for (const [label, items] of groups) {
            const group = el("div", "", "token-group");
            group.setAttribute("role", "group");
            group.setAttribute("aria-label", label);
            group.append(el("strong", label));
            for (const t of items) {
              const token = decorated(
                t,
                () => {
                  tokens.push(t);
                  render();
                },
                `cast.token.${label === "聲母" ? "initial" : label === "韻母" ? "final" : "tone"}`,
                `token ${label === "聲調" ? "tone" : label === "韻母" ? "final" : ""}`,
              );
              token.setAttribute("aria-label", `${label} ${t}`);
              token.setAttribute("aria-pressed", String(tokens.includes(t)));
              group.append(token);
            }
            answer.append(group);
          }
          actions.append(
            button(
              "清除",
              () => {
                tokens = [];
                render();
              },
              "secondary",
            ),
            button(
              "出招",
              () => send({ type: "answerCast", tokens }),
              "primary",
            ),
          );
        } else {
          const question = el("p", p.question, "question");
          const count = p.question.match(
            /^(\p{Extended_Pictographic}\uFE0F?)\1{10,19}(?=\s)/u,
          );
          if (count) {
            const icons = Array<string>(count[0].length / count[1]!.length)
              .fill(count[1]!);
            question.classList.add("count-question");
            question.setAttribute("aria-label", p.question);
            question.replaceChildren();
            const grid = el("span", "", "count-icons");
            for (const icon of icons) grid.append(el("span", icon, "count-icon"));
            question.append(
              grid,
              el("span", p.question.slice(count[0].length), "count-text"),
            );
          }
          answer.append(question);
          const choices = el("div", "", "choices");
          for (const choice of p.choices)
            choices.append(
              decorated(
                choice,
                () => send({ type: "answerCast", tokens: [choice] }),
                "cast.choice",
                "choice",
              ),
            );
          answer.append(choices);
        }
        if (p.hintUsed)
          answer.append(el("p", `提示：${p.answer.join("")}`, "notice"));
        else if (!run.history[`hint:${run.step}`])
          actions.append(
            decorated(
              "提示",
              () => send({ type: "hint" }),
              "cast.hint",
              "hint",
              "available",
            ),
          );
        content.append(clue, answer);
        modal.append(content, actions);
      }
      overlay.append(modal);
      shell.append(overlay);
    }
    if (settingsOpen) {
      const overlay = el("div", "", "overlay");
      const modal = el("section", "", "modal settings");
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-label", "設定");
      modal.append(el("h2", "設定"));
      const themeGroup = el("fieldset");
      themeGroup.append(el("legend", "外觀"));
      for (const [value, label] of [
        ["system", "跟隨裝置"],
        ["light", "淺色"],
        ["dark", "深色"],
      ] as const) {
        const b = button(
          label,
          () => settings.update({ theme: value }),
          settings.get().theme === value ? "selected" : "",
        );
        b.setAttribute("aria-pressed", String(settings.get().theme === value));
        themeGroup.append(b);
      }
      modal.append(themeGroup);
      for (const [key, label] of [
        ["pencil", "鉛筆線"],
        ["sound", "聲音"],
      ] as const) {
        const group = el("fieldset");
        group.append(el("legend", label));
        for (const value of [true, false]) {
          const b = button(
            value ? "開" : "關",
            () => settings.update({ [key]: value }),
            settings.get()[key] === value ? "selected" : "",
          );
          b.setAttribute("aria-pressed", String(settings.get()[key] === value));
          group.append(b);
        }
        modal.append(group);
      }
      modal.append(
        button(
          "關閉",
          () => {
            settingsOpen = false;
            render();
          },
          "primary",
        ),
        button(
          COPY.reset,
          () => {
            clearSliceData(browserStorage());
            location.reload();
          },
          "reset-button secondary",
        ),
      );
      overlay.append(modal);
      shell.append(overlay);
    }
    const dialogs = [...root.querySelectorAll<HTMLElement>('[role="dialog"]')];
    const currentDialog = dialogs.at(-1);
    for (const child of [...shell.children])
      (child as HTMLElement).inert =
        !!currentDialog && child !== currentDialog.parentElement;
    if (dialogs.length > 1) dialogs[0]!.parentElement!.inert = true;
    const scope = currentDialog ?? shell;
    const counts = new Map<string, number>();
    for (const control of root.querySelectorAll<HTMLElement>(
      "button,summary",
    )) {
      const label =
        control.getAttribute("aria-label") ?? control.textContent ?? "";
      const count = counts.get(label) ?? 0;
      counts.set(label, count + 1);
      control.dataset.focusKey ??= `${label}-${count}`;
    }
    const view = `${run.phase}-${settingsOpen ? "settings" : run.castResult ? "result" : run.prompt ? "cast" : "screen"}`;
    const closingSettings = lastView.endsWith("-settings") && !settingsOpen;
    const restoreKey = closingSettings ? settingsReturnFocus : returnFocus;
    const same = [
      ...scope.querySelectorAll<HTMLElement>("[data-focus-key]"),
    ].find((n) => n.dataset.focusKey === active && !n.hasAttribute("disabled"));
    if (same) same.focus({ preventScroll: true });
    else if (view !== lastView) {
      const restored =
        !currentDialog || !settingsOpen
          ? [...scope.querySelectorAll<HTMLElement>("[data-focus-key]")].find(
              (n) =>
                n.dataset.focusKey === restoreKey &&
                !n.hasAttribute("disabled"),
            )
          : null;
      const target =
        restored ??
        (currentDialog
          ? currentDialog.querySelector<HTMLElement>(
              "button:not(:disabled):not(.cast-settings)",
            )
          : scope.querySelector<HTMLElement>("h1,.battle-feedback"));
      if (target) {
        if (!target.matches("button,summary")) target.tabIndex = -1;
        target.focus({ preventScroll: true });
      }
    }
    lastView = view;
  }
  const keydown = (event: KeyboardEvent) => {
    const dialogs = root.querySelectorAll<HTMLElement>('[role="dialog"]'),
      dialog = dialogs[dialogs.length - 1];
    if (!dialog) return;
    if (event.key === "Escape") {
      event.preventDefault();
      if (settingsOpen) {
        settingsOpen = false;
        render();
      }
      return;
    }
    const prompt = engine.getState().run.prompt;
    if (
      !settingsOpen &&
      prompt?.kind === "zhuyin" &&
      event.key === "Backspace"
    ) {
      event.preventDefault();
      tokens.pop();
      render();
      return;
    }
    if (
      !settingsOpen &&
      prompt?.kind === "zhuyin" &&
      event.key === "Enter" &&
      !(event.target instanceof HTMLButtonElement)
    ) {
      event.preventDefault();
      send({ type: "answerCast", tokens });
      return;
    }
    if (event.key === "Tab") {
      const controls = [
        ...dialog.querySelectorAll<HTMLElement>(
          'button:not(:disabled),summary,[tabindex="0"]',
        ),
      ];
      const first = controls[0],
        last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  };
  root.addEventListener("keydown", keydown);
  const unsub = engine.subscribe((t) => {
    persistSave(browserStorage(), t.state);
    hurtTargets = t.events.flatMap((e) =>
      e.type === "damage" ? [e.targetUid] : [],
    );
    feedback = t.events
      .filter((e) => e.type === "damage" || e.type === "heal")
      .map((e) =>
        e.type === "damage"
          ? `${e.targetUid === "hero" ? "夥伴" : "對手"}受到 ${e.amount} 點傷害`
          : e.type === "heal"
            ? `回復 ${e.amount} 點生命`
            : "",
      )
      .join("，");
    const result = t.state.run.castResult;
    if (!result) revealedResultId = "";
    live.textContent = result && offersRetry(result)
      ? "再數數看"
      : result?.correction ?? feedback ?? "";
    render();
    const p = t.state.run.prompt;
    const correction = t.events.find(
      (e) => e.type === "castResolved" && !e.result.correct,
    );
    // Teaching speech has priority over short scene sounds on the same transition.
    for (const event of t.events)
      if (event.type === "audio" && !p && !correction)
        say(event.audioId, AUDIO[event.audioId]?.text ?? "");
    if (p && p.id !== lastPrompt) {
      lastPrompt = p.id;
      say(p.audioId, p.speechText);
    }
    if (!p) lastPrompt = "";
    if (correction?.type === "castResolved")
      say(null, offersRetry(correction.result)
        ? "再數數看" : correction.result.correction);
  });
  persistSave(browserStorage(), engine.getState());
  render();
  const initialPrompt = engine.getState().run.prompt;
  const initialResult = engine.getState().run.castResult;
  if (initialResult && offersRetry(initialResult)) {
    lastPrompt = initialPrompt?.id ?? "";
    live.textContent = "再數數看";
    say(null, "再數數看");
  } else if (initialPrompt) {
    lastPrompt = initialPrompt.id;
    say(initialPrompt.audioId, initialPrompt.speechText);
  }
  return () => {
    unsub();
    unsubSettings();
    device.removeEventListener("change", theme);
    pencil.dispose();
    root.removeEventListener("keydown", keydown);
    live.remove();
    audio?.pause();
    window.speechSynthesis?.cancel();
    engine.dispose();
    root.replaceChildren();
  };
}
