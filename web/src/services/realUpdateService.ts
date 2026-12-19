// Cập nhật phần mềm với server thật: GET/POST /api/update (cần phiên điều khiển), GET /api/status để chờ server bật lại.
import { statusResponseSchema, updateInfoSchema } from '@shared/protocol'
import { STORAGE_KEYS } from '@/config'
import { apiRequest } from '@/lib/api'
import { ServiceError, type UpdateService } from './types'

async function call(method: string, path: string): Promise<unknown> {
  try {
    return await apiRequest(method, path, { token: sessionStorage.getItem(STORAGE_KEYS.token) })
  } catch (error) {
    throw new ServiceError(error instanceof Error ? error.message : 'Có lỗi, hãy thử lại')
  }
}

export const realUpdateService: UpdateService = {
  check: async () => updateInfoSchema.parse(await call('GET', '/update')),
  start: async () => void (await call('POST', '/update')),
  async serverVersion() {
    try {
      const status = statusResponseSchema.parse(await apiRequest('GET', '/status'))
      return status.version ?? 'không rõ'
    } catch {
      return null
    }
  },
}
