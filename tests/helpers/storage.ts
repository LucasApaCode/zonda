export function createMemoryStorage(): Storage {
  const items = new Map<string, string>();

  const storage = {
    get length(): number {
      return items.size;
    },
    clear(): void {
      items.clear();
    },
    getItem(key: string): string | null {
      const value = items.get(key);
      return value === undefined ? null : value;
    },
    key(index: number): string | null {
      return Array.from(items.keys())[index] ?? null;
    },
    removeItem(key: string): void {
      items.delete(key);
    },
    setItem(key: string, value: string): void {
      items.set(key, String(value));
    },
  };

  return storage as Storage;
}
