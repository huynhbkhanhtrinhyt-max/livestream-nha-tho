// Route của ảnh / video thêm vào live (26/12), đều qua requireControl. Riêng GET /media-file/:id (29/12) kiểm bằng mã bí mật trong link: thẻ
// <img> / <video> của khung Xem live không gửi được token. Mã chỉ có trong dashboard (trang đã đăng nhập) và đổi mỗi lần bật server.
import { Router, type RequestHandler } from 'express'
import { z } from 'zod'
import { mediaActionBodySchema, mediaIdSchema, mediaPatchSchema, mediaSeekBodySchema, mediaUploadQuerySchema } from '../../../shared/protocol'
import type { MediaController } from '../controllers/mediaController'
import { validateBody, validateParams } from '../middleware/validate'

const params = validateParams(z.object({ id: mediaIdSchema }))

const readQuery: RequestHandler = (req, res, next) => {
  const query = mediaUploadQuerySchema.safeParse(req.query)
  if (!query.success) {
    res.status(400).json({ error: 'File này không có tên. Chọn file khác.' })
    return
  }
  res.locals.media = query.data
  next()
}

export function createMediaRoutes(c: MediaController, requireControl: RequestHandler): Router {
  const router = Router()
  router.use(['/media'], requireControl)
  router.post('/media', readQuery, c.upload)
  router.put('/media/:id', params, validateBody(mediaPatchSchema), c.setLoop)
  router.delete('/media/:id', params, c.remove)
  router.post('/media/:id/scene', params, c.addAgain)
  router.delete('/media/:id/scene', params, c.takeOut)
  router.post('/media/:id/show', params, c.showNow)
  router.post('/media/:id/action', params, validateBody(mediaActionBodySchema), c.control)
  router.post('/media/:id/seek', params, validateBody(mediaSeekBodySchema), c.seek)
  router.get('/media-file/:id', params, c.file)
  return router
}
