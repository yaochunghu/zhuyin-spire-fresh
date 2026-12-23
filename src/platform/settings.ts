import type { Settings, Theme } from '../types';
import { browserStorage, SETTINGS_KEY } from './storage';
import type { StoragePort } from './storage';
export const DEFAULT_SETTINGS: Readonly<Settings> = { theme: 'system', pencil: true, sound: true };
export function readSettings(storage: StoragePort | null): Settings {
  try {
    const raw: unknown = JSON.parse(storage?.getItem(SETTINGS_KEY) ?? 'null');
    if (typeof raw === 'object' && raw !== null) {
      const value = raw as Partial<Settings>;
      return { theme: ['system', 'light', 'dark'].includes(value.theme ?? '') ? value.theme! : 'system',
        pencil: typeof value.pencil === 'boolean' ? value.pencil : true,
        sound: typeof value.sound === 'boolean' ? value.sound : true };
    }
  } catch { /* Corrupt or unavailable storage uses defaults. */ }
  return { ...DEFAULT_SETTINGS };
}
export function resolveTheme(settings: Settings, deviceDark: boolean): Theme {
  return settings.theme === 'system' ? (deviceDark ? 'dark' : 'light') : settings.theme;
}
export function createSettingsStore(storage: StoragePort | null = browserStorage()) {
  let current = readSettings(storage);
  const listeners = new Set<(settings: Readonly<Settings>) => void>();
  return {
    get: (): Readonly<Settings> => ({ ...current }),
    update(patch: Partial<Settings>): Readonly<Settings> {
      current = { ...current, ...patch };
      try { storage?.setItem(SETTINGS_KEY, JSON.stringify(current)); } catch { /* Session remains usable. */ }
      for (const listener of listeners) listener({ ...current });
      return { ...current };
    },
    subscribe(listener: (settings: Readonly<Settings>) => void): () => void {
      listeners.add(listener); return () => { listeners.delete(listener); };
    },
  };
}
