/** All persistence is explicitly injected; engine code never reads browser globals. */
export interface StoragePort {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
export const STORAGE_PREFIX = 'zhuyin-spire-slice-';
export const SAVE_KEY = `${STORAGE_PREFIX}run-v1`;
export const SETTINGS_KEY = `${STORAGE_PREFIX}settings-v1`;
export function browserStorage(): StoragePort | null {
  try { return typeof window === 'undefined' ? null : window.localStorage; } catch { return null; }
}
export function clearSliceData(storage: StoragePort | null): boolean {
  if (!storage) return false;
  try {
    const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i));
    for (const key of keys) if (key?.startsWith(STORAGE_PREFIX)) storage.removeItem(key);
    return true;
  } catch { return false; }
}
