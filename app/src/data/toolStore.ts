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
