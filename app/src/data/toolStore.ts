import Storage from 'expo-sqlite/kv-store';

/** Reads a JSON value kept on the device, or `fallback` when it is missing or unreadable. */
export async function loadJson<T>(key: string, fallback: T): Promise<T> {
  const text = await Storage.getItem(key);
  if (text === null) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

export async function saveJson(key: string, value: unknown): Promise<void> {
  await Storage.setItem(key, JSON.stringify(value));
}

/**
 * Reads a list kept on the device. Missing gives an empty list. A value that is not a JSON
 * array is moved to `<key>:corrupt` first, so the next save cannot silently destroy it.
 */
export async function loadList<T>(key: string): Promise<T[]> {
  const text = await Storage.getItem(key);
  if (text === null) return [];
  try {
    const value: unknown = JSON.parse(text);
    if (Array.isArray(value)) return value as T[];
  } catch {
    // fall through: unreadable
  }
  await Storage.setItem(`${key}:corrupt`, text);
  return [];
}
