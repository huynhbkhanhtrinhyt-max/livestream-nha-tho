// Route của bàn âm thanh + điện thoại làm camera (đều qua requireControl).
import { Router, type RequestHandler } from 'express'
import { z } from 'zod'
import { audioPatchSchema, cameraLimitBodySchema } from '../../../shared/protocol'
import type { StudioController } from '../controllers/studioController'
import { validateBody, validateParams } from '../middleware/validate'

const inputParams = z.object({ name: z.string().min(1).max(200) })
const cameraParams = z.object({ id: z.string().regex(/^dt\d{1,2}$/) })

export function createStudioRoutes(c: StudioController, requireControl: RequestHandler): Router {
  const router = Router()
  router.use(['/studio', '/cameras'], requireControl)
  router.put('/studio/audio/:name', validateParams(inputParams), validateBody(audioPatchSchema), c.setAudio)
  router.post('/cameras', c.addCamera)
  router.delete('/cameras/:id', validateParams(cameraParams), c.removeCamera)
  router.put('/cameras/:id/quality', validateParams(cameraParams), validateBody(cameraLimitBodySchema), c.limitCamera)
  return router
}
