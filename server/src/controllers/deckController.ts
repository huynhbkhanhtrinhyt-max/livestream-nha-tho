// Bảng slide của kiểu "Máy này" (26/12). Dữ liệu đã kiểm bằng zod ở route.
import type { DeckPictureQuery, DeckQuery, DeckShowBody, ProjectorApp } from '../../../shared/protocol'
import type { SlideDeckService } from '../services/slideDeck'
import { handle } from './handle'

export function createDeckController(deck: SlideDeckService) {
  return {
    /** GET /api/lyrics/deck?app=&show=&fresh= */
    load: handle(async (_req, res) => void res.json(await deck.load(res.locals.query as DeckQuery))),
    /** GET /api/lyrics/deck/picture?show=&index= */
    picture: handle(async (_req, res) => {
      const { show, index } = res.locals.query as DeckPictureQuery
      res.json({ picture: await deck.picture(show, index) })
    }),
    /** POST /api/lyrics/deck/show {app, showId, index} */
    show: handle(async (req, res) => {
      await deck.show(req.body as DeckShowBody)
      res.status(204).end()
    }),
    /** POST /api/lyrics/deck/stop {app} */
    stop: handle(async (req, res) => {
      await deck.stop((req.body as { app: ProjectorApp }).app)
      res.status(204).end()
    }),
  }
}

export type DeckController = ReturnType<typeof createDeckController>
