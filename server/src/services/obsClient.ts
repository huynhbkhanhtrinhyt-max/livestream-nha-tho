// Lớp mỏng quanh obs-websocket-js (v5) để obsService test được bằng client giả.
import { spawn } from 'node:child_process'
import path from 'node:path'
import OBSWebSocket, { EventSubscription, RequestBatchExecutionType } from 'obs-websocket-js'
import { z } from 'zod'
import { clearObsCrashMarks } from '../lib/obsCrashMark'
import { ServiceError } from '../lib/serviceError'

export interface ObsBatchRequest {
  requestType: string
  requestData?: Record<string, unknown>
}

export interface ObsClient {
  connect(url: string, password?: string): Promise<unknown>
  disconnect(): Promise<void>
  call(requestType: string, requestData?: Record<string, unknown>): Promise<unknown>
  /** Cả lô lệnh chạy trong OBS theo nhịp khung hình (`Sleep` với `sleepFrames`). */
  batch(requests: ObsBatchRequest[]): Promise<unknown>
  on(event: string, listener: (data: unknown) => void): void
}

export function createObsClient(): ObsClient {
  const obs = new OBSWebSocket()
  return {
    // Nhận thêm mức tiếng (InputVolumeMeters, ~20 lần/giây) cho bàn âm thanh của Phòng phát.
    connect: (url, password) =>
      obs.connect(url, password, { eventSubscriptions: EventSubscription.All | EventSubscription.InputVolumeMeters }),
    disconnect: () => obs.disconnect(),
    call: (requestType, requestData) => obs.call(requestType as never, requestData as never),
    batch: (requests) => obs.callBatch(requests as never, { executionType: RequestBatchExecutionType.SerialFrame }),
    on: (event, listener) => {
      obs.on(event as never, listener as never)
    },
  }
}

/** Mã lỗi của OBS (vd 4009 = sai mật khẩu); không có thì null. */
export function obsErrorCode(error: unknown): number | null {
  return typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'number' ? error.code : null
}

export const OBS_AUTH_FAILED = 4009

export async function safeDisconnect(client: ObsClient): Promise<void> {
  try {
    await client.disconnect()
  } catch {
    // đã đóng
  }
}

const OBS_HUNG = 'OBS không trả lời (có thể bị treo). Bấm lại; vẫn vậy thì bấm đúp biểu tượng "Live Nhà Thờ" trên máy chính để mở lại.'

/** OBS treo thì lệnh không bao giờ có trả lời: quá `timeoutMs` là báo lỗi, không thì nút trên màn hình bị khoá mãi (sửa 24/12). */
export async function callInTime(client: Pick<ObsClient, 'call'>, timeoutMs: number, requestType: string, requestData?: Record<string, unknown>): Promise<unknown> {
  let timer: NodeJS.Timeout | undefined
  const tooLong = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new ServiceError('not-ready', OBS_HUNG)), timeoutMs)
  })
  try {
    return await Promise.race([client.call(requestType, requestData), tooLong])
  } finally {
    clearTimeout(timer)
  }
}

type OutputListener = (active: boolean, outputState: string) => void

/**
 * Chờ OBS báo đã phát (`active` = true) hoặc đã dừng. Đang chờ phát mà OBS báo dừng (vd sai cài đặt Stream)
 * thì trả false. Hết giờ thì trả theo trạng thái hiện tại.
 */
export function waitForOutput(
  subscribe: (listener: OutputListener) => () => void,
  active: boolean,
  timeoutMs: number,
  isActiveNow: () => boolean,
): Promise<boolean> {
  return new Promise((resolve) => {
    const done = (result: boolean) => {
      clearTimeout(timeout)
      unsubscribe()
      resolve(result)
    }
    const unsubscribe = subscribe((isActive, outputState) => {
      if (isActive === active) done(true)
      else if (active && outputState === OUTPUT_STOPPED) done(false)
    })
    const timeout = setTimeout(() => done(isActiveNow() === active), timeoutMs)
  })
}

/** Mở OBS (gọi khi OBS chưa chạy). OBS phải chạy với thư mục làm việc là thư mục chứa obs64.exe. */
export function spawnObs(obsPath: string, onError: (error: Error) => void): void {
  clearObsCrashMarks()
  const child = spawn(obsPath, ['--disable-shutdown-check', '--minimize-to-tray'], {
    cwd: path.dirname(obsPath),
    detached: true,
    stdio: 'ignore',
  })
  child.on('error', onError)
  child.unref()
}

// ---------- Dữ liệu OBS trả về (đã gọi thử với OBS 33) ----------

const sceneSchema = z.object({ sceneName: z.string(), sceneIndex: z.number().optional() })

export const sceneListSchema = z.object({
  currentProgramSceneName: z.string().nullable().optional(),
  scenes: z.array(sceneSchema),
})
const sceneListEventSchema = z.object({ scenes: z.array(sceneSchema) })
const sceneChangedSchema = z.object({ sceneName: z.string() })
export const streamStatusSchema = z.object({ outputActive: z.boolean(), outputDuration: z.number().optional() })
const streamStateEventSchema = z.object({ outputActive: z.boolean(), outputState: z.string().optional() })

export const OUTPUT_STOPPED = 'OBS_WEBSOCKET_OUTPUT_STOPPED'
/** OBS mất nối tới máy chủ hình và đang tự nối lại. OBS báo `outputActive: false` nhưng luồng phát chưa dừng (sửa 24/12). */
const OUTPUT_RECONNECTING = 'OBS_WEBSOCKET_OUTPUT_RECONNECTING'

/** Cảnh hiện trên nút: thứ tự giống danh sách trong OBS (trên → dưới), bỏ cảnh phụ tên bắt đầu bằng "_". */
export function visibleScenes(scenes: Array<z.infer<typeof sceneSchema>>): string[] {
  return [...scenes]
    .sort((a, b) => (b.sceneIndex ?? 0) - (a.sceneIndex ?? 0))
    .map((scene) => scene.sceneName)
    .filter((name) => !name.startsWith('_'))
}

export interface ObsEventHandlers {
  closed(): void
  streamState(outputActive: boolean, outputState: string): void
  currentScene(sceneName: string): void
  /** Danh sách cảnh mới (đã lọc + sắp như trong OBS). */
  scenes(scenes: string[]): void
}

/** Nghe các sự kiện OBS cần dùng; dữ liệu sai dạng thì bỏ qua. */
export function wireObsEvents(client: ObsClient, handlers: ObsEventHandlers): void {
  client.on('ConnectionClosed', () => handlers.closed())
  client.on('StreamStateChanged', (data) => {
    const parsed = streamStateEventSchema.safeParse(data)
    if (!parsed.success) return
    const { outputActive, outputState = '' } = parsed.data
    handlers.streamState(outputActive || outputState === OUTPUT_RECONNECTING, outputState)
  })
  client.on('CurrentProgramSceneChanged', (data) => {
    const parsed = sceneChangedSchema.safeParse(data)
    if (parsed.success) handlers.currentScene(parsed.data.sceneName)
  })
  client.on('SceneListChanged', (data) => {
    const parsed = sceneListEventSchema.safeParse(data)
    if (parsed.success) handlers.scenes(visibleScenes(parsed.data.scenes))
  })
}
