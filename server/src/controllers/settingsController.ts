// Cài đặt (stream key FB/YT, chữ màn chờ, mật khẩu OBS) + câu chữ chạy có sẵn. Body/params đã kiểm bằng zod ở route.
import type { SettingsPatch } from '../../../shared/protocol'
import type { SettingsService } from '../services/settingsService'
import { handle } from './handle'

export function createSettingsController(settings: SettingsService) {
  return {
    /** GET /api/settings: stream key chỉ có 4 ký tự cuối. */
    get: handle(async (_req, res) => void res.json(await settings.view())),
    /** PUT /api/settings */
    update: handle(async (req, res) => void res.json(await settings.update(req.body as SettingsPatch))),
    /** POST /api/ticker-presets {text} */
    addPreset: handle((req, res) => void res.json(settings.addTickerPreset((req.body as { text: string }).text))),
    /** DELETE /api/ticker-presets/:id */
    removePreset: handle((_req, res) => void res.json(settings.removeTickerPreset((res.locals.params as { id: string }).id))),
  }
}

export type SettingsController = ReturnType<typeof createSettingsController>
