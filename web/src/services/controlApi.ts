// Gọi API điều khiển kèm token của phiên (sessionStorage, mỗi tab 1 phiên). Dùng bởi realControlService.
import type { z } from 'zod'
import { STORAGE_KEYS } from '@/config'
import { apiRequest } from '@/lib/api'
import { ServiceError } from './types'

export const token = {
  get: () => sessionStorage.getItem(STORAGE_KEYS.token),
  set: (value: string) => sessionStorage.setItem(STORAGE_KEYS.token, value),
  clear: () => sessionStorage.removeItem(STORAGE_KEYS.token),
}

/** Gọi 1 API điều khiển; lỗi thành ServiceError để UI hiện thẳng câu tiếng Việt. */
async function call(method: string, path: string, body?: unknown): Promise<unknown> {
  try {
    return await apiRequest(method, path, { body, token: token.get() })
  } catch (error) {
    throw new ServiceError(error instanceof Error ? error.message : 'Có lỗi, hãy thử lại')
  }
}

export const act = async (method: string, path: string, body?: unknown): Promise<void> => void (await call(method, path, body))
export const fetchAs = async <T>(schema: z.ZodType<T>, method: string, path: string, body?: unknown): Promise<T> =>
  schema.parse(await call(method, path, body))
