// Route Bầu cử (2/1/2027), đều qua requireControl (cả GET: kết quả chưa công bố).
import { Router, type RequestHandler } from 'express'
import { voteActionSchema, voteParamsSchema, voteShowBodySchema, type VoteAction } from '../../../shared/protocol'
import { handle } from '../controllers/handle'
import { validateBody, validateParams } from '../middleware/validate'
import type { VoteService } from '../services/voteService'

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export function createVoteRoutes(votes: Pick<VoteService, 'act' | 'setShowing' | 'sheet'>, requireControl: RequestHandler): Router {
  const router = Router()
  router.use(['/votes'], requireControl)
  router.post('/votes/action', validateBody(voteActionSchema), handle(async (req, res) => {
    await votes.act(req.body as VoteAction)
    res.status(204).end()
  }))
  router.put('/votes/show', validateBody(voteShowBodySchema), handle(async (req, res) => {
    await votes.setShowing((req.body as { on: boolean }).on)
    res.status(204).end()
  }))
  router.get('/votes/:id/excel', validateParams(voteParamsSchema), handle((_req, res) => {
    res.type(XLSX).send(votes.sheet((res.locals.params as { id: string }).id))
  }))
  return router
}
