import { Router, type RequestHandler } from 'express'
import { z } from 'zod'
import { loginBodySchema } from '../../../shared/protocol'
import type { ControlController } from '../controllers/controlController'
import { requireMainPc } from '../middleware/requireControl'
import { validateBody, validateParams } from '../middleware/validate'

const sessionParams = z.object({ id: z.string().min(1).max(64) })

export function createControlRoutes(controller: ControlController, requireControl: RequestHandler): Router {
  const router = Router()
  router.post('/control/login', validateBody(loginBodySchema), controller.login)
  router.post('/control/sessions/:id/kick', requireControl, requireMainPc, validateParams(sessionParams), controller.kick)
  router.get('/control/session', requireControl, controller.session)
  router.post('/control/logout', requireControl, controller.logout)
  return router
}
