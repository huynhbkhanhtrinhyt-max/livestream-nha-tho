// Lệnh ghi hình của OBS WebSocket (đã gọi thử với OBS 33) dùng cho recordService.
import { z } from 'zod'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'

export type ObsRequest = (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>

export const recordStatusSchema = z.object({
  outputActive: z.boolean(),
  outputDuration: z.number().optional(),
  outputBytes: z.number().optional(),
})
export const recordEventSchema = z.object({
  outputActive: z.boolean(),
  outputState: z.string().optional(),
  outputPath: z.string().nullish(),
})
const stopResultSchema = z.object({ outputPath: z.string().optional() })

/** Dừng ghi; trả đường dẫn file OBS vừa ghi xong (null = OBS không báo). */
export async function stopObs(request: ObsRequest): Promise<string | null> {
  const result = stopResultSchema.safeParse(await request('StopRecord'))
  return result.success ? (result.data.outputPath ?? null) : null
}

/** Lệnh OBS từ chối (ổ đầy, thư mục không ghi được…) → câu tiếng Việt cho người vận hành. */
export async function obsCall(request: ObsRequest, type: string, data?: Record<string, unknown>): Promise<unknown> {
  try {
    return await request(type, data)
  } catch (error) {
    if (error instanceof ServiceError) throw error
    log.warn(`OBS từ chối lệnh ${type}: ${error instanceof Error ? error.message : String(error)}`)
    throw new ServiceError('conflict', 'OBS không ghi hình được. Kiểm tra ổ đĩa còn trống rồi thử lại.')
  }
}
