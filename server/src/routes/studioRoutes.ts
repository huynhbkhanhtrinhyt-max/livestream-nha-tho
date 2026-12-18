// Route của Phòng phát + điện thoại làm camera (đều qua requireControl).
import { Router, type RequestHandler } from 'express'
import { z } from 'zod'
import { audioPatchSchema, transitionBodySchema } from '../../../shared/protocol'
import type { StudioController } from '../controllers/studioController'
import { validateBody, validateParams } from '../middleware/validate'

const inputParams = z.object({ name: z.string().min(1).max(200) })
const cameraParams = z.object({ id: z.string().regex(/^dt\d{1,2}$/) })

export function createStudioRoutes(c: StudioController, requireControl: RequestHandler): Router {
  const router = Router()
  router.use(['/studio', '/cameras'], requireControl)
  router.put('/studio/audio/:name', validateParams(inputParams), validateBody(audioPatchSchema), c.setAudio)
  router.put('/studio/transition', validateBody(transitionBodySchema), c.setTransition)
  router.post('/cameras', c.addCamera)
  router.delete('/cameras/:id', validateParams(cameraParams), c.removeCamera)
  return router
}
