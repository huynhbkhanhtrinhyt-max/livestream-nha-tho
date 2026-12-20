// Ghi hình: bật/tắt, lưu bản ghi đang chờ, mở thư mục và chọn thư mục (2 việc cuối chỉ máy chính, route kiểm).
import type { SaveRecordingBody } from '../../../shared/protocol'
import type { RecordService } from '../services/recordService'
import { handle } from './handle'

export interface RecordControllerDeps {
  record: Pick<RecordService, 'start' | 'stop' | 'save' | 'keepTemp' | 'lastFile'>
  pickFolder: () => Promise<string | null>
  openInExplorer: (target: string) => Promise<void>
}

export function createRecordController({ record, pickFolder, openInExplorer }: RecordControllerDeps) {
  return {
    /** POST /api/record/start: phiên bấm ghi "giữ" bản ghi (đóng trang đó = bỏ bản ghi). */
    start: handle(async (_req, res) => void res.json(await record.start(String(res.locals.token)))),
    stop: handle(async (_req, res) => void res.json(await record.stop())),
    /** POST /api/record/save {folder, remember} */
    save: handle(async (req, res) => {
      const { folder, remember } = req.body as SaveRecordingBody
      res.json(await record.save(folder, remember))
    }),
    keepTemp: handle((_req, res) => void res.json(record.keepTemp())),
    openFolder: handle(async (_req, res) => {
      await openInExplorer(record.lastFile())
      res.status(204).end()
    }),
    pickFolder: handle(async (_req, res) => void res.json({ folder: await pickFolder() })),
  }
}

export type RecordController = ReturnType<typeof createRecordController>
