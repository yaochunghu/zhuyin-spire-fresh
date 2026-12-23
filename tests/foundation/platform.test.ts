import { describe, expect, it } from 'vitest';
import { createRng, createStreams, random, randomInt, shuffled } from '../../src/platform/rng';
import { createFixture } from '../../src/fixtures/game';
import { decodeSave, encodeSave, loadSave, persistSave } from '../../src/platform/save';
import { createSettingsStore, resolveTheme } from '../../src/platform/settings';
import { clearSliceData, SAVE_KEY, SETTINGS_KEY } from '../../src/platform/storage';
import type { StoragePort } from '../../src/platform/storage';
function memory(): StoragePort {
  const entries = new Map<string, string>();
  return { get length() { return entries.size; }, key: i => [...entries.keys()][i] ?? null,
    getItem: k => entries.get(k) ?? null, setItem: (k, v) => { entries.set(k, v); }, removeItem: k => { entries.delete(k); } };
}
describe('deterministic streams', () => {
  it('continues byte-identically after a fresh JSON boot', () => {
    const streams = createStreams(12345);
    for (let i = 0; i < 27; i++) random(streams.cast);
    const restored = JSON.parse(JSON.stringify(streams)) as typeof streams;
    expect(Array.from({ length: 100 }, () => random(restored.cast))).toEqual(Array.from({ length: 100 }, () => random(streams.cast)));
    expect(restored).toEqual(streams);
  });
  it('keeps reward and combat independent of cast draws', () => {
    const streams = createStreams(42), baseline = createStreams(42);
    for (let i = 0; i < 1000; i++) random(streams.cast);
    expect(shuffled(streams.reward, [1, 2, 3, 4, 5])).toEqual(shuffled(baseline.reward, [1, 2, 3, 4, 5]));
    expect(random(streams.combat)).toBe(random(baseline.combat));
    expect(() => randomInt(createRng(0), 0)).toThrow(RangeError);
  });
});
describe('save boundary', () => {
  it('round trips every stable screen and the pre-fight checkpoint for both heroes', () => {
    for (const hero of ['echoMage', 'abacusFist'] as const) for (const phase of ['map', 'reward', 'rest', 'fight'] as const) {
      const fixture = createFixture(phase, hero);
      expect(decodeSave(encodeSave(fixture))?.game).toEqual(fixture);
      const store = memory(); expect(persistSave(store, fixture)).toBe(true);
      expect(loadSave(store)?.game).toEqual(fixture);
    }
  });
  it('rejects truncated, unknown-version, invalid RNG, foreign cards and incomplete fight saves', () => {
    const valid = JSON.parse(encodeSave(createFixture('fight')));
    expect(decodeSave('{')).toBeNull();
    for (const mutate of [
      (v: typeof valid) => { v.version = 2; },
      (v: typeof valid) => { v.game.run.rng.cast.value = -1; },
      (v: typeof valid) => { v.game.run.combat.enemies[0].intent.value = '3'; },
      (v: typeof valid) => { v.game.run.deck.push('foreign-card'); },
      (v: typeof valid) => { v.game.fightCheckpoint = null; },
    ]) { const damaged = structuredClone(valid); mutate(damaged); expect(decodeSave(JSON.stringify(damaged))).toBeNull(); }
  });
  it('drops ended runs and keeps unavailable storage nonfatal', () => {
    const store = memory(); persistSave(store, createFixture('map'));
    persistSave(store, createFixture('end')); expect(store.getItem(SAVE_KEY)).toBeNull();
    expect(loadSave(null)).toBeNull(); expect(persistSave(null, createFixture('map'))).toBe(false);
  });
});
it('persists independent settings and resets only slice keys', () => {
  const storage = memory(); storage.setItem('another-app', 'keep');
  const settings = createSettingsStore(storage);
  expect(settings.get()).toEqual({ theme: 'system', pencil: true, sound: true });
  settings.update({ theme: 'dark', pencil: false, sound: false });
  expect(createSettingsStore(storage).get()).toEqual(settings.get());
  expect(resolveTheme({ theme: 'system', pencil: true, sound: true }, true)).toBe('dark');
  expect(resolveTheme({ theme: 'light', pencil: false, sound: true }, true)).toBe('light');
  storage.setItem(SAVE_KEY, '{}'); expect(storage.getItem(SETTINGS_KEY)).not.toBeNull();
  expect(clearSliceData(storage)).toBe(true);
  expect(storage.length).toBe(1); expect(storage.getItem('another-app')).toBe('keep');
});
