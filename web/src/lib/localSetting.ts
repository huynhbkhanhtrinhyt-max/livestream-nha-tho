// Nhớ 1 lựa chọn giao diện trên máy này. Trình duyệt chặn localStorage thì vẫn dùng được, chỉ không nhớ.
export function readSetting(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/** `null` = quên, lần sau về mặc định. */
export function saveSetting(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // không nhớ được: lần sau về mặc định
  }
}
