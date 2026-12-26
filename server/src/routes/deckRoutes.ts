// Route bảng slide của kiểu "Máy này" (26/12), đều qua requireControl (cả GET: nội dung bài hát, tên file trên máy chính).
import { Router, type RequestHandler } from 'express'
import { deckPictureQuerySchema, deckQuerySchema, deckShowBodySchema, deckStopBodySchema } from '../../../shared/protocol'
import type { DeckController } from '../controllers/deckController'
import { validateBody, validateQuery } from '../middleware/validate'

export function createDeckRoutes(c: DeckController, requireControl: RequestHandler): Router {
  const router = Router()
  router.use('/lyrics/deck', requireControl)
  router.get('/lyrics/deck', validateQuery(deckQuerySchema), c.load)
  router.get('/lyrics/deck/picture', validateQuery(deckPictureQuerySchema), c.picture)
  router.post('/lyrics/deck/show', validateBody(deckShowBodySchema), c.show)
  router.post('/lyrics/deck/stop', validateBody(deckStopBodySchema), c.stop)
  return router
}
