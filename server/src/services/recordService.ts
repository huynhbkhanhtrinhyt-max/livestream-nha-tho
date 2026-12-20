// Ghi hình khi đang phát (Daniel chốt 20/12). OBS ghi file trên máy chính; server chỉ ra lệnh và lo chỗ lưu:
// - Cài đặt có "Nơi lưu bản ghi" → OBS ghi thẳng vào đó. Để trống → ghi vào thư mục tạm, dừng ghi thì hỏi lưu ở đâu.
// - Trang điều khiển bật ghi bị đóng quá ABANDON_MS mà không còn máy điều khiển nào mở → dừng ghi và XOÁ bản ghi.
// Gắn sự kiện vào mỗi client OBS lúc tạo (`attach`) như studioService, nên không sửa obsService.
import { EventEmitter } from 'node:events'
import path from 'node:path'
import { EMPTY_RECORD_STATE, type RecordState } from '../../../shared/protocol'
import { log } from '../lib/log'
import type { RecordFiles } from '../lib/recordFiles'
import { ServiceError } from '../lib/serviceError'
import { OUTPUT_STOPPED, type ObsClient } from './obsClient'
import { obsCall, recordEventSchema, recordStatusSchema, stopObs, type ObsRequest } from './recordObs'

export const ABANDON_MS = 30_000
const CHECK_MS = 5_000
/** Chưa đo được thì coi OBS ghi ~6 Mbps (cài đặt ghi mặc định 1080p). */
const DEFAULT_BYTES_PER_SEC = 750_000

export interface RecordServiceDeps {
  /** obsService.request: OBS chưa nối thì ném ServiceError 503. */
  request: ObsRequest
  isStreaming: () => boolean
  getFolder: () => string
  setFolder: (folder: string) => void
  tempFolder: string
  files: RecordFiles
  /** Trang điều khiển của phiên này còn mở (WebSocket còn nối)? */
  isControlOpen: (token: string) => boolean
  openControlCount: () => number
  now?: () => number
}

export function createRecordService(deps: RecordServiceDeps) {
  const { request, files, now = Date.now } = deps
  const events = new EventEmitter<{ change: [] }>()
  let state: RecordState = EMPTY_RECORD_STATE
  let pendingPath: string | null = null
  /** File vừa ghi xong: lệnh StopRecord và sự kiện của OBS cùng báo 1 file, chỉ xử lý 1 lần. */
  let lastFinished: string | null = null
  let owner: string | null = null
  let ownerGoneSince: number | null = null
  let bytesPerSec: number | null = null
  let timer: NodeJS.Timeout | null = null

  function set(patch: Partial<RecordState>): void {
    const next = { ...state, ...patch }
    if (JSON.stringify(next) === JSON.stringify(state)) return
    state = next
    events.emit('change')
  }
  const isTemp = (file: string) => path.dirname(path.resolve(file)) === path.resolve(deps.tempFolder)
  const recordingFolder = () => deps.getFolder() || deps.tempFolder
  const savedInfo = (file: string) => ({ fileName: path.basename(file), folder: path.dirname(file), at: now() })
  /** Không còn ai "giữ" bản ghi: đóng trang nào cũng không xoá. */
  const release = () => {
    owner = null
    ownerGoneSince = null
  }

  /** OBS báo đã ghi xong file (do mình dừng, bấm trong OBS hoặc hết ổ đĩa). Gọi 2 lần cùng file thì thôi. */
  function finished(reported: string | null): void {
    release()
    // OBS báo "C:/Video/x.mkv" (gạch xuôi): đổi về kiểu Windows để hiện cho người vận hành và so sánh.
    const file = reported && path.normalize(reported)
    if (!file || file === lastFinished) return set({ recording: false, startedAt: null })
    lastFinished = file
    if (isTemp(file)) {
      pendingPath = file
      set({ recording: false, startedAt: null, pending: { fileName: path.basename(file), durationMs: state.startedAt ? now() - state.startedAt : 0 } })
    } else {
      set({ recording: false, startedAt: null, lastSaved: savedInfo(file) })
    }
  }

  async function discard(): Promise<void> {
    release()
    try {
      const file = await stopObs(request)
      if (file) await files.remove(file)
      log.warn('Trang điều khiển bật ghi hình đã đóng: đã dừng ghi và xoá bản ghi')
    } catch (error) {
      log.error('Không xoá được bản ghi bị bỏ', error)
    }
    set({ recording: false, startedAt: null, discardedAt: now() })
  }

  /** Mỗi CHECK_MS: chỗ trống ổ đĩa, tốc độ ghi, trang bật ghi còn mở không. */
  async function check(): Promise<void> {
    if (state.recording) {
      try {
        const status = recordStatusSchema.parse(await request('GetRecordStatus'))
        if (status.outputBytes && status.outputDuration) bytesPerSec = status.outputBytes / (status.outputDuration / 1000)
      } catch {
        // OBS bận / vừa tắt: lần sau hỏi lại
      }
    }
    const free = await files.freeBytes(recordingFolder())
    set({ minutesLeft: free === null ? null : Math.floor(free / (bytesPerSec ?? DEFAULT_BYTES_PER_SEC) / 60) })
    if (!state.recording || owner === null) return
    if (deps.isControlOpen(owner)) return void (ownerGoneSince = null)
    ownerGoneSince ??= now()
    if (now() - ownerGoneSince < ABANDON_MS) return
    // Máy điều khiển khác còn mở: họ thấy "Đang ghi" và tự quyết, không xoá.
    if (deps.openControlCount() > 0) release()
    else await discard()
  }

  return {
    getState: (): RecordState => state,
    onChange(listener: () => void): () => void {
      events.on('change', listener)
      return () => events.off('change', listener)
    },
    attach(client: ObsClient): void {
      client.on('RecordStateChanged', (data) => {
        const event = recordEventSchema.safeParse(data)
        if (!event.success) return
        if (event.data.outputActive) set({ recording: true, startedAt: state.startedAt ?? now() })
        else if (event.data.outputState === OUTPUT_STOPPED) finished(event.data.outputPath ?? null)
      })
    },
    /** OBS vừa nối: đang ghi sẵn (bấm trong OBS) thì hiện "Đang ghi". */
    async refresh(): Promise<void> {
      try {
        const status = recordStatusSchema.parse(await request('GetRecordStatus'))
        if (status.outputActive && !state.recording) set({ recording: true, startedAt: now() - (status.outputDuration ?? 0) })
        if (!status.outputActive && state.recording) set({ recording: false, startedAt: null })
      } catch {
        // OBS cũ không trả lời: coi như chưa ghi
      }
    },
    markDisconnected(): void {
      release()
      set({ recording: false, startedAt: null })
    },

    /** `token`: phiên điều khiển bấm ghi (đóng trang đó = bỏ bản ghi). */
    async start(token: string): Promise<RecordState> {
      if (state.recording) return state
      if (!deps.isStreaming()) throw new ServiceError('conflict', 'Bấm BẮT ĐẦU PHÁT trước rồi mới ghi hình')
      const folder = recordingFolder()
      try {
        await files.ensureDir(folder)
      } catch {
        throw new ServiceError('conflict', `Không mở được thư mục lưu bản ghi (${folder}). Vào Cài đặt chọn thư mục khác.`)
      }
      await obsCall(request, 'SetRecordDirectory', { recordDirectory: folder })
      await obsCall(request, 'StartRecord')
      release()
      owner = token
      bytesPerSec = null
      set({ recording: true, startedAt: now(), toTemp: !deps.getFolder(), discardedAt: null })
      log.info(`Bắt đầu ghi hình vào ${folder}`)
      return state
    },
    async stop(): Promise<RecordState> {
      if (!state.recording) return state
      finished(await stopObs(request).catch(() => null))
      return state
    },
    /** Lưu bản ghi đang chờ (trong thư mục tạm) sang `folder`; `remember` = dùng thư mục này cho các lần sau. */
    async save(folder: string, remember: boolean): Promise<RecordState> {
      if (!pendingPath) throw new ServiceError('conflict', 'Không có bản ghi nào đang chờ lưu')
      try {
        await files.ensureDir(folder)
        const saved = await files.move(pendingPath, folder)
        pendingPath = null
        set({ pending: null, lastSaved: savedInfo(saved) })
      } catch (error) {
        log.error('Không chuyển được bản ghi', error)
        throw new ServiceError('bad-request', 'Không lưu được vào thư mục này. Chọn thư mục khác (vd D:\\Video).')
      }
      if (remember) deps.setFolder(folder)
      return state
    },
    /** Để bản ghi trong thư mục tạm (vẫn mở được bằng "Mở thư mục"). */
    keepTemp(): RecordState {
      if (pendingPath) set({ pending: null, lastSaved: savedInfo(pendingPath) })
      pendingPath = null
      return state
    },
    /** File/thư mục để "Mở thư mục bản ghi" chọn sẵn. */
    lastFile: (): string => (state.lastSaved ? path.join(state.lastSaved.folder, state.lastSaved.fileName) : recordingFolder()),
    run(intervalMs = CHECK_MS): void {
      timer ??= setInterval(() => void check(), intervalMs)
      void check()
    },
    halt(): void {
      if (timer) clearInterval(timer)
      timer = null
    },
    check,
  }
}

export type RecordService = ReturnType<typeof createRecordService>
