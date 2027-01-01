// Route bảng slide của kiểu "Máy này" (26/12), thư mục + file của FreeShow (29/12), đều qua requireControl (cả GET: nội dung bài hát, tên file trên máy chính).
import { Router, type RequestHandler } from 'express'
import { deckOpenBodySchema, lightTodayBodySchema, deckPictureQuerySchema, deckQuerySchema, deckShowBodySchema, deckStopBodySchema, folderParamsSchema, freeshowAudioBodySchema, freeshowFileParamsSchema } from '../../../shared/protocol'
import type { DeckController } from '../controllers/deckController'
import { requireMainPc } from '../middleware/requireControl'
import { validateBody, validateParams, validateQuery } from '../middleware/validate'

export function createDeckRoutes(c: DeckController, requireControl: RequestHandler): Router {
  const router = Router()
  router.use(['/lyrics/deck', '/lyrics/folders', '/lyrics/freeshow-files', '/lyrics/freeshow-media', '/lyrics/freeshow-audio'], requireControl)
  router.get('/lyrics/deck', validateQuery(deckQuerySchema), c.load)
  router.get('/lyrics/deck/picture', validateQuery(deckPictureQuerySchema), c.picture)
  router.post('/lyrics/deck/show', validateBody(deckShowBodySchema), c.show)
  router.post('/lyrics/deck/open', validateBody(deckOpenBodySchema), c.open)
  router.put('/lyrics/deck/light-today', validateBody(lightTodayBodySchema), c.lightToday)
  router.post('/lyrics/deck/stop', validateBody(deckStopBodySchema), c.stop)

  const kind = validateParams(folderParamsSchema)
  router.get('/lyrics/folders', c.listFolders)
  router.post('/lyrics/folders/:kind/pick', requireMainPc, kind, c.pickFolder)
  router.post('/lyrics/folders/:kind/open', requireMainPc, kind, c.openFolder)

  const file = validateParams(freeshowFileParamsSchema)
  router.get('/lyrics/freeshow-files', c.listFiles)
  router.get('/lyrics/freeshow-files/:id/picture', file, c.filePicture)
  router.post('/lyrics/freeshow-media/:id/play', file, c.playMedia)
  router.delete('/lyrics/freeshow-media', c.clearMedia)
  router.post('/lyrics/freeshow-audio/:id/play', file, c.playAudio)
  router.post('/lyrics/freeshow-audio', validateBody(freeshowAudioBodySchema), c.controlAudio)
  return router
}
