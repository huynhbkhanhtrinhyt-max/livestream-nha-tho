// Chặn đoán PIN: quá `max` lần sai trong `windowMs` từ 1 địa chỉ thì tạm khoá địa chỉ đó.

export interface FailureLimiterOptions {
  max?: number
  windowMs?: number
  now?: () => number
}

export function createFailureLimiter({ max = 5, windowMs = 60_000, now = Date.now }: FailureLimiterOptions = {}) {
  const failures = new Map<string, number[]>()

  const recent = (key: string): number[] => {
    const since = now() - windowMs
    const list = (failures.get(key) ?? []).filter((at) => at > since)
    if (list.length === 0) failures.delete(key)
    else failures.set(key, list)
    return list
  }

  return {
    isBlocked: (key: string): boolean => recent(key).length >= max,
    fail(key: string): void {
      failures.set(key, [...recent(key), now()])
    },
    reset(key: string): void {
      failures.delete(key)
    },
  }
}

export type FailureLimiter = ReturnType<typeof createFailureLimiter>
