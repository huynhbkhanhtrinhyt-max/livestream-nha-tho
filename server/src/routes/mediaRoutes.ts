// Route của ảnh / video thêm vào live (26/12), đều qua requireControl. Không có GET công khai: chỉ OBS trên máy chính đọc file.
import { Router, type RequestHandler } from 'express'
import { z } from 'zod'
import { mediaActionBodySchema, mediaIdSchema, mediaNameSchema, mediaPatchSchema } from '../../../shared/protocol'
import type { MediaController } from '../controllers/mediaController'
import { validateBody, validateParams } from '../middleware/validate'

const params = validateParams(z.object({ id: mediaIdSchema }))

const readName: RequestHandler = (req, res, next) => {
  const name = mediaNameSchema.safeParse(req.query.name)
  if (!name.success) {
    res.status(400).json({ error: 'File này không có tên. Chọn file khác.' })
    return
  }
  res.locals.mediaName = name.data
  next()
}

export function createMediaRoutes(c: MediaController, requireControl: RequestHandler): Router {
  const router = Router()
  router.use(['/media'], requireControl)
  router.post('/media', readName, c.upload)
  router.put('/media/:id', params, validateBody(mediaPatchSchema), c.setLoop)
  router.delete('/media/:id', params, c.remove)
  router.post('/media/:id/scene', params, c.addAgain)
  router.delete('/media/:id/scene', params, c.takeOut)
  router.post('/media/:id/action', params, validateBody(mediaActionBodySchema), c.control)
  return router
}
