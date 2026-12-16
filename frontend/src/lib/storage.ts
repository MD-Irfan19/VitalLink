/** Safe browser storage helper that never throws when storage is unavailable or blocked. */
export function readStorageItem(key: string): string | null {
  try {
    if (typeof window === "undefined" || !("localStorage" in window)) {
      return null;
    }
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorageItem(key: string, value: string): boolean {
  try {
    if (typeof window === "undefined" || !("localStorage" in window)) {
      return false;
    }
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
