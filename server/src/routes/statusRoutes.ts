import { Router } from 'express'
import type { StatusController } from '../controllers/statusController'

/** Route công khai cho máy xem. GET không có body/params nên không cần zod. */
export function createStatusRoutes(controller: StatusController): Router {
  const router = Router()
  router.get('/status', controller.getStatus)
  return router
}
