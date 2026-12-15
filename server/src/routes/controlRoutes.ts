import { Router, type RequestHandler } from 'express'
import { loginBodySchema, takeoverBodySchema } from '../../../shared/protocol'
import type { ControlController } from '../controllers/controlController'
import { requireMainPc } from '../middleware/requireControl'
import { validateBody } from '../middleware/validate'

export function createControlRoutes(controller: ControlController, requireControl: RequestHandler): Router {
  const router = Router()
  router.post('/control/login', validateBody(loginBodySchema), controller.login)
  router.post('/control/takeover', requireMainPc, validateBody(takeoverBodySchema), controller.takeover)
  router.get('/control/session', requireControl, controller.session)
  router.post('/control/logout', requireControl, controller.logout)
  return router
}
