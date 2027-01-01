// Sức máy chính (1/1/2027): chi tiết cho bảng đang mở. Phải đăng nhập: có tên phần mềm đang chạy trên máy chính.
import { Router, type RequestHandler } from 'express'
import { handle } from '../controllers/handle'
import type { PowerDetailService } from '../services/powerDetail'

export function createPowerRoutes(detail: Pick<PowerDetailService, 'get'>, requireControl: RequestHandler): Router {
  const router = Router()
  router.get('/power', requireControl, handle(async (_req, res) => void res.json(await detail.get())))
  return router
}
