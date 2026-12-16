// Tải file ngoài /api: "Gui-loi-bai-hat.cmd" cho laptop trình chiếu (không chứa bí mật, chỉ có địa chỉ máy live).
import { Router } from 'express'
import { handle } from '../controllers/handle'
import { buildLyricsSenderCmd, isSafeServerUrl } from '../lib/lyricsSender'

export function createDownloadRoutes(lanUrl: string): Router {
  const router = Router()
  router.get(
    '/gui-loi-bai-hat.cmd',
    handle(async (req, res) => {
      // Laptop tải được bằng địa chỉ nào thì script nối về đúng địa chỉ đó.
      const fromRequest = `http://${req.get('host') ?? ''}`
      const serverUrl = isSafeServerUrl(fromRequest) ? fromRequest : lanUrl
      res.setHeader('Content-Disposition', 'attachment; filename="Gui-loi-bai-hat.cmd"')
      res.type('application/octet-stream').send(await buildLyricsSenderCmd(serverUrl))
    }),
  )
  return router
}
