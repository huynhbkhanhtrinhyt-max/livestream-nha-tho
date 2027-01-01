// Mọi API điều khiển đều qua requireControl. Tắt hệ thống và bắt đầu cập nhật thêm điều kiện: chỉ máy chính.
import { Router, type RequestHandler } from 'express'
import { z } from 'zod'
import { cameraWindowPatchSchema, restreamTargetSchema, rotationBodySchema, sceneBodySchema, showSourceParamsSchema, sourceZoomBodySchema, tickerBodySchema, usbAddBodySchema, usbPowerBodySchema } from '../../../shared/protocol'
import type { ActionsController } from '../controllers/actionsController'
import { requireMainPc } from '../middleware/requireControl'
import { validateBody, validateParams } from '../middleware/validate'

const tvParams = z.object({ id: z.uuid() })
const targetParams = z.object({ target: restreamTargetSchema })

export function createActionRoutes(controller: ActionsController, requireControl: RequestHandler): Router {
  const router = Router()
  router.use(['/obs', '/ticker', '/restream', '/tvs', '/system', '/update'], requireControl)

  router.post('/obs/stream/start', controller.startStream)
  router.post('/obs/stream/stop', controller.stopStream)
  router.post('/obs/stream/open-and-start', controller.openAndStart)
  router.delete('/obs/stream/open-and-start', controller.cancelOpenAndStart)
  router.post('/obs/scene', validateBody(sceneBodySchema), controller.setScene)
  router.post('/obs/launch', controller.launchObs)
  router.post('/obs/restart', controller.restartObs)
  router.post('/obs/sources/:id/show', validateParams(showSourceParamsSchema), controller.showSource)
  router.put('/obs/sources/:id/rotation', validateParams(showSourceParamsSchema), validateBody(rotationBodySchema), controller.rotateSource)
  router.put('/obs/sources/:id/zoom', validateParams(showSourceParamsSchema), validateBody(sourceZoomBodySchema), controller.zoomSource)
  router.put('/obs/camera-window', validateBody(cameraWindowPatchSchema), controller.setCameraWindow)
  router.post('/obs/youtube', controller.openYoutube)
  router.post('/obs/cameras/lighten', controller.lightenCameras)
  // Camera cắm vào máy (29/12); `:id` là sceneItemId như các nút khác của hàng nguồn.
  router.get('/obs/cameras', controller.findCameras)
  router.post('/obs/cameras', validateBody(usbAddBodySchema), controller.addCamera)
  router.put('/obs/cameras/:id/power', validateParams(showSourceParamsSchema), validateBody(usbPowerBodySchema), controller.powerCamera)
  router.delete('/obs/cameras/:id', validateParams(showSourceParamsSchema), controller.removeCamera)

  router.post('/ticker', validateBody(tickerBodySchema), controller.showTicker)
  router.delete('/ticker', controller.hideTicker)

  router.post('/restream/:target/start', validateParams(targetParams), controller.startRestream)
  router.post('/restream/:target/stop', validateParams(targetParams), controller.stopRestream)

  router.post('/tvs/restart', controller.restartTvs)
  router.post('/tvs/live', controller.allToLive)
  router.post('/tvs/:id/live', validateParams(tvParams), controller.tvToLive)
  router.post('/system/shutdown', requireMainPc, controller.shutdown)
  router.post('/system/window-closing', requireMainPc, controller.windowClosing)
  router.get('/update', controller.checkUpdate)
  router.post('/update', requireMainPc, controller.startUpdate)
  return router
}
