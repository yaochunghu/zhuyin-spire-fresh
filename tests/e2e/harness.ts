// Browser-only fixture entry. This module is never imported by src or the production HTML.
import { createFixture, createPromptFixture } from "../../src/fixtures/game";
import { CARDS, ENEMIES } from "../../src/content";
import { artFace } from "../../src/ui/art";
import { mountApp } from "../../src/ui/app";
import type {
  Command,
  Engine,
  GameState,
  HeroId,
  Phase,
  Transition,
  GameEvent,
} from "../../src/types";
const params = new URLSearchParams(location.search),
  hero = (params.get("hero") ?? "echoMage") as HeroId;
let state = createFixture((params.get("phase") ?? "title") as Phase, hero);
const r = state.run;
if (params.has("allcards"))
  r.reward = {
    cards: Object.values(CARDS)
      .filter((c) => c.hero === hero)
      .map((c) => c.id),
    boss: false,
  };
if (params.has("prompt")) {
  r.prompt = createPromptFixture(hero);
  if (r.prompt.kind === "zhuyin")
    r.prompt.mode = (params.get("mode") ?? "listen") as
      "listen" | "recognize" | "listenHard";
}
if (params.has("result"))
  r.castResult = {
    promptId: "test",
    correct: params.get("result") === "right",
    answer: hero === "echoMage" ? ["ㄅ", "ㄚ"] : [" 5"],
    correction: hero === "echoMage" ? "一起念：ㄅㄚ" : "答案是 5",
    retryAvailable: hero === "abacusFist" && params.get("result") !== "right",
  };
if (params.has("faint")) {
  r.ending = "faint";
  r.hp = 0;
}
if (params.has("empty")) {
  r.stickers = [];
  r.keepsake = null;
}
if (params.has("restart")) r.restartedFight = true;
if (params.has("fork")) {
  r.step = 2;
  r.branchTaken = "tankFodder";
}
if (params.has("pack") && r.combat) {
  const ids =
    params.get("pack") === "boss"
      ? (["boss1", "slimeWeak", "bat"] as const)
      : (["slimeWeak", "bat", "rock"] as const);
  r.combat.enemies = ids.map((id, i) => ({
    ...r.combat!.enemies[0]!,
    uid: `e${i}`,
    enemyId: id,
    hp: ENEMIES[id].maxHp,
    maxHp: ENEMIES[id].maxHp,
    intent:
      i === 0
        ? { kind: "heavy", value: 10 }
        : i === 1
          ? { kind: "block", value: 6, summon: "slimeWeak" }
          : { kind: "multi", value: 2, hits: 3 },
    nextIntent: { kind: "heavy", value: 10 },
    totalDamage: i === 0 ? 10 : 6,
  }));
}
const listeners = new Set<(t: Transition) => void>();
const engine: Engine = {
  getState: () => state,
  exportSave: () => ({
    format: "zhuyin-spire-slice",
    version: 1,
    game: structuredClone(state),
  }),
  dispose: () => listeners.clear(),
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  dispatch(c: Command) {
    const events: GameEvent[] = [];
    switch (c.type) {
      case "start":
        state = createFixture("map", c.hero, c.seed);
        break;
      case "chooseNode":
        state = createFixture(
          c.nodeId === "rest" ? "rest" : "fight",
          state.run.hero,
          state.run.seed,
        );
        break;
      case "selectTarget":
        state.run.combat!.targetUid = c.enemyUid;
        break;
      case "playCard":
        state.run.prompt = {
          ...createPromptFixture(state.run.hero),
          cardUid: c.cardUid,
        };
        break;
      case "cancelCast":
        state.run.prompt = null;
        break;
      case "hint":
        state.run.prompt!.hintUsed = true;
        break;
      case "answerCast": {
        const p = state.run.prompt!;
        const correct = p.answer.join("") === c.tokens.join("");
        state.run.castResult = {
          promptId: p.id,
          correct,
          answer: p.answer,
          correction: p.correction,
          retryAvailable: p.kind === "math" && !correct,
        };
        state.run.prompt = null;
        events.push({ type: "castResolved", result: state.run.castResult });
        break;
      }
      case "retryMath":
        state.run.castResult = null;
        state.run.prompt = createPromptFixture(state.run.hero);
        break;
      case "dismissCastResult":
        state.run.castResult = null;
        break;
      default:
        break;
    }
    const t = { state, events };
    listeners.forEach((fn) => fn(t));
    return t;
  },
};
mountApp(document.querySelector("#app")!, engine);
if (params.has("settings"))
  document.querySelector<HTMLButtonElement>(".topbar button")!.click();
if (params.has("gallery")) {
  const gallery = document.createElement("div");
  gallery.className = "gallery";
  for (const c of Object.values(CARDS)) {
    const face = artFace(`frame.${c.type}`, {
      cost: String(c.cost),
      glyph: c.glyph,
      effect: c.teacherLine,
      typeLabel: c.name,
    });
    face.style.width = "177px";
    gallery.append(face);
  }
  document.querySelector("main")!.append(gallery);
}
// Only this isolated test entry has a state hook. It is not part of the shipped app.
(
  window as unknown as {
    uiTest: {
      state: () => GameState;
      send: (c: Command) => Transition;
      emit: (events: GameEvent[]) => void;
    };
  }
).uiTest = {
  state: () => structuredClone(state),
  send: (c) => engine.dispatch(c),
  emit: (events) => listeners.forEach((fn) => fn({ state, events })),
};
