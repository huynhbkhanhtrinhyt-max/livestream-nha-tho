// Ghi hình giả (cùng chữ ký với realRecordService). Cài đặt để trống nơi lưu (mặc định) thì dừng ghi sẽ hiện hộp
// "Lưu bản ghi ở đâu?". Hộp chọn thư mục giả trả D:\Video Nha Tho. ?disk=low: ổ đĩa chỉ còn ~20 phút.
import { WINDOWS_FOLDER_PATTERN, type RecordState } from '@shared/protocol'
import { mockRecordFolder } from './mockControlFeatures'
import { delay, getDashboard, isMainPc, update } from './mockStore'
import { ServiceError, type RecordService } from './types'

const TEMP_FOLDER = 'D:\\LiveStream\\data\\ban-ghi-tam'

function setRecord(patch: Partial<RecordState>): void {
  update((d) => ({ ...d, record: { ...d.record, ...patch } }))
}

function fileName(startedAt: number): string {
  const d = new Date(startedAt)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}.mkv`
}

/** Dừng ghi (bấm DỪNG GHI hoặc DỪNG PHÁT). */
export function mockStopRecording(): void {
  const { recording, startedAt, toTemp } = getDashboard().record
  if (!recording || startedAt === null) return
  const name = fileName(startedAt)
  if (toTemp) setRecord({ recording: false, startedAt: null, pending: { fileName: name, durationMs: Date.now() - startedAt } })
  else setRecord({ recording: false, startedAt: null, lastSaved: { fileName: name, folder: mockRecordFolder.get(), at: Date.now() } })
}

export const mockRecordService: RecordService = {
  async start() {
    await delay()
    if (!getDashboard().obs.streaming) throw new ServiceError('Bấm BẮT ĐẦU PHÁT trước rồi mới ghi hình')
    setRecord({ recording: true, startedAt: Date.now(), toTemp: !mockRecordFolder.get(), discardedAt: null })
  },
  async stop() {
    await delay()
    mockStopRecording()
  },
  async save(folder, remember) {
    await delay(600)
    const { pending } = getDashboard().record
    if (!pending) throw new ServiceError('Không có bản ghi nào đang chờ lưu')
    if (!WINDOWS_FOLDER_PATTERN.test(folder)) throw new ServiceError('Không lưu được vào thư mục này. Chọn thư mục khác (vd D:\\Video).')
    if (remember) mockRecordFolder.set(folder)
    setRecord({ pending: null, lastSaved: { fileName: pending.fileName, folder, at: Date.now() } })
  },
  async keepTemp() {
    await delay()
    const { pending } = getDashboard().record
    if (pending) setRecord({ pending: null, lastSaved: { fileName: pending.fileName, folder: TEMP_FOLDER, at: Date.now() } })
  },
  async openFolder() {
    await delay()
    if (!isMainPc) throw new ServiceError('Chỉ máy chính mới làm được việc này')
  },
  async pickFolder() {
    await delay(800)
    if (!isMainPc) throw new ServiceError('Chỉ máy chính mới làm được việc này')
    return 'D:\\Video Nha Tho'
  },
}
