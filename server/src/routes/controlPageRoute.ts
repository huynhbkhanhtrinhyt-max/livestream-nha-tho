// GET /dieu-khien từ máy chính: trang điều khiển vừa mở (lại) nên huỷ việc tắt hệ thống đang chờ (services/windowClose.ts).
// Biểu tượng Live Nhà Thờ cũng hỏi trang này để biết phần mềm còn dùng được không: đang tắt dở thì trả 503.
import { Router } from 'express'
import { isLocalRequest } from '../lib/isLocalRequest'

export interface ControlPageDeps {
  onOpened: () => void
  isStopping: () => boolean
}

export function createControlPageRoute({ onOpened, isStopping }: ControlPageDeps): Router {
  const router = Router()
  router.get('/dieu-khien', (req, res, next) => {
    if (!isLocalRequest(req)) return next()
    if (isStopping()) return void res.status(503).type('text/plain; charset=utf-8').send('Hệ thống live đang tắt.')
    onOpened()
    next()
  })
  return router
}
