// Route của Cài đặt, câu chữ chạy có sẵn, thiết bị trình chiếu (đều qua requireControl), ảnh slide cho OBS và
// kết quả /kiem-tra (công khai).
import express, { Router, type RequestHandler } from 'express'
import { z } from 'zod'
import {
  deviceReportBodySchema,
  hideSlideBodySchema,
  lyricsSlideBodySchema,
  projectorSettingsPatchSchema,
  selectProjectorBodySchema,
  settingsPatchSchema,
  tickerPresetBodySchema,
} from '../../../shared/protocol'
import type { DeviceController } from '../controllers/deviceController'
import type { LyricsController } from '../controllers/lyricsController'
import type { SettingsController } from '../controllers/settingsController'
import { validateBody, validateParams } from '../middleware/validate'

const idParams = z.object({ id: z.string().min(1).max(40) })
const projectorParams = z.object({ id: z.string().min(1).max(120) })
/** Ảnh slide 1920×1080 JPEG thường 150–600 KB. */
const slideImageBody = express.raw({ type: 'image/jpeg', limit: '5mb' })

export interface FeatureControllers {
  settings: SettingsController
  lyrics: LyricsController
  devices: DeviceController
}

export function createFeatureRoutes(c: FeatureControllers, requireControl: RequestHandler): Router {
  const router = Router()
  router.use(['/settings', '/ticker-presets', '/lyrics'], requireControl)

  router.get('/settings', c.settings.get)
  router.put('/settings', validateBody(settingsPatchSchema), c.settings.update)
  router.post('/ticker-presets', validateBody(tickerPresetBodySchema), c.settings.addPreset)
  router.delete('/ticker-presets/:id', validateParams(idParams), c.settings.removePreset)

  router.post('/lyrics/slide', validateBody(lyricsSlideBodySchema), c.lyrics.slide)
  router.post('/lyrics/slide-image', slideImageBody, c.lyrics.slideImage)
  router.put('/lyrics/active', validateBody(selectProjectorBodySchema), c.lyrics.select)
  router.put('/lyrics/projectors/:id', validateParams(projectorParams), validateBody(projectorSettingsPatchSchema), c.lyrics.update)
  router.delete('/lyrics/projectors/:id', validateParams(projectorParams), c.lyrics.remove)
  router.put('/lyrics/hidden', validateBody(hideSlideBodySchema), c.lyrics.hide)
  router.post('/lyrics/scan', c.lyrics.scan)
  router.post('/lyrics/obs', c.lyrics.addToObs)
  router.get('/slide-image.jpg', c.lyrics.image)

  router.post('/devices/report', validateBody(deviceReportBodySchema), c.devices.report)
  return router
}
