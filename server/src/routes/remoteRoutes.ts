// API điều khiển của link xem từ xa (đều qua requireControl): bật, tắt, đổi link, đổi độ nét, bật / tắt duyệt, cho vào, cho thoát / từ chối.
import { Router, type RequestHandler } from 'express'
import { z } from 'zod'
import { remoteApprovalBodySchema, remoteResolutionBodySchema } from '../../../shared/protocol'
import { handle } from '../controllers/handle'
import { log } from '../lib/log'
import { validateBody, validateParams } from '../middleware/validate'
import type { RemoteViewService } from '../services/remote/remoteViewService'

const personParams = z.object({ id: z.uuid() })

export function createRemoteRoutes(service: RemoteViewService, requireControl: RequestHandler): Router {
  const router = Router()
  const act = (action: () => void) => handle((_req, res) => {
    action()
    res.status(204).end()
  })
  router.use(['/remote-view'], requireControl)
  router.post('/remote-view/start', act(service.start))
  router.post('/remote-view/stop', act(service.stop))
  router.post('/remote-view/new-link', act(service.newLink))
  router.put('/remote-view/resolution', validateBody(remoteResolutionBodySchema), handle((req, res) => {
    service.setResolution(req.body.resolution)
    res.status(204).end()
  }))
  router.put('/remote-view/approval', validateBody(remoteApprovalBodySchema), handle((req, res) => {
    service.setApproval(req.body.approval)
    res.status(204).end()
  }))
  router.post('/remote-view/people/:id/admit', validateParams(personParams), handle((_req, res) => {
    log.info(`Xem từ xa: cho ${service.viewers.admit(res.locals.params.id)} vào`)
    res.status(204).end()
  }))
  router.delete('/remote-view/people/:id', validateParams(personParams), handle((_req, res) => {
    log.info(`Xem từ xa: cho ${service.viewers.remove(res.locals.params.id)} ra`)
    res.status(204).end()
  }))
  return router
}
