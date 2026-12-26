// Route của Cài đặt, câu chữ chạy có sẵn, thiết bị trình chiếu, ảnh/logo/video màn chờ (đều qua requireControl), ảnh slide
// cho OBS, file màn chờ cho TV và kết quả /kiem-tra (công khai).
import express, { Router, type RequestHandler } from 'express'
import { z } from 'zod'
import {
  deviceReportBodySchema,
  hdmiSettingsPatchSchema,
  localSettingsPatchSchema,
  lyricsSlideBodySchema,
  projectorSettingsPatchSchema,
  selectProjectorBodySchema,
  settingsPatchSchema,
  slideSourceBodySchema,
  slideStepBodySchema,
  STANDBY_IMAGE_TYPES,
  tickerPresetBodySchema,
} from '../../../shared/protocol'
import type { DeviceController } from '../controllers/deviceController'
import type { LyricsController } from '../controllers/lyricsController'
import type { SettingsController } from '../controllers/settingsController'
import type { StandbyController } from '../controllers/standbyController'
import { validateBody, validateParams } from '../middleware/validate'

const idParams = z.object({ id: z.string().min(1).max(40) })
const projectorParams = z.object({ id: z.string().min(1).max(120) })
/** Ảnh slide 1920×1080 JPEG thường 150–600 KB. */
const slideImageBody = express.raw({ type: 'image/jpeg', limit: '5mb' })
/** Ảnh nền màn chờ (trang điều khiển đã thu nhỏ còn ≤ 1920×1080). */
const standbyImageBody = express.raw({ type: [...STANDBY_IMAGE_TYPES], limit: '5mb' })

export interface FeatureControllers {
  settings: SettingsController
  lyrics: LyricsController
  devices: DeviceController
  standby: StandbyController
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
  router.post('/lyrics/scan', c.lyrics.scan)
  router.post('/lyrics/obs', c.lyrics.addToObs)
  router.put('/lyrics/source', validateBody(slideSourceBodySchema), c.lyrics.source)
  router.put('/lyrics/hdmi', validateBody(hdmiSettingsPatchSchema), c.lyrics.hdmi)
  router.put('/lyrics/local', validateBody(localSettingsPatchSchema), c.lyrics.local)
  router.post('/lyrics/step', validateBody(slideStepBodySchema), c.lyrics.step)
  router.post('/lyrics/freeshow-fix', c.lyrics.fixFreeshow)
  router.get('/slide-image.jpg', c.lyrics.image)

  router.put('/standby-image', requireControl, standbyImageBody, c.standby.background.save)
  router.delete('/standby-image', requireControl, c.standby.background.remove)
  router.get('/standby-image', c.standby.background.get)
  router.put('/standby-logo', requireControl, standbyImageBody, c.standby.logo.save)
  router.delete('/standby-logo', requireControl, c.standby.logo.remove)
  router.get('/standby-logo', c.standby.logo.get)
  router.post('/standby-video', requireControl, c.standby.uploadVideo)
  router.get('/standby-video', c.standby.video)

  router.post('/devices/report', validateBody(deviceReportBodySchema), c.devices.report)
  return router
}
