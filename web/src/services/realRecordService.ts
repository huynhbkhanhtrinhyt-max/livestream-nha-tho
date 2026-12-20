// Ghi hình với server thật: POST /api/record/* (cần phiên điều khiển). Trạng thái ghi đi theo dashboard (WebSocket).
import { pickFolderResultSchema } from '@shared/protocol'
import { STORAGE_KEYS } from '@/config'
import { apiRequest } from '@/lib/api'
import { ServiceError, type RecordService } from './types'

async function call(path: string, body?: unknown): Promise<unknown> {
  try {
    return await apiRequest('POST', `/record/${path}`, { body, token: sessionStorage.getItem(STORAGE_KEYS.token) })
  } catch (error) {
    throw new ServiceError(error instanceof Error ? error.message : 'Có lỗi, hãy thử lại')
  }
}

export const realRecordService: RecordService = {
  start: async () => void (await call('start')),
  stop: async () => void (await call('stop')),
  save: async (folder, remember) => void (await call('save', { folder, remember })),
  keepTemp: async () => void (await call('keep-temp')),
  openFolder: async () => void (await call('open-folder')),
  pickFolder: async () => pickFolderResultSchema.parse(await call('pick-folder')).folder,
}
