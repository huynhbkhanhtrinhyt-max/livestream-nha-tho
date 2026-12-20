// Route ghi hình (đều qua requireControl). Mở thư mục / hộp chọn thư mục hiện trên màn hình máy chính nên chỉ máy chính.
import { Router, type RequestHandler } from 'express'
import { saveRecordingBodySchema } from '../../../shared/protocol'
import type { RecordController } from '../controllers/recordController'
import { requireMainPc } from '../middleware/requireControl'
import { validateBody } from '../middleware/validate'

export function createRecordRoutes(c: RecordController, requireControl: RequestHandler): Router {
  const router = Router()
  router.use('/record', requireControl)
  router.post('/record/start', c.start)
  router.post('/record/stop', c.stop)
  router.post('/record/save', validateBody(saveRecordingBodySchema), c.save)
  router.post('/record/keep-temp', c.keepTemp)
  router.post('/record/open-folder', requireMainPc, c.openFolder)
  router.post('/record/pick-folder', requireMainPc, c.pickFolder)
  return router
}
