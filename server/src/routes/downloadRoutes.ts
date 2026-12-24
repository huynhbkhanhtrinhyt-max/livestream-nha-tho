// Tải file ngoài /api: "Live-PowerPoint.cmd" cho laptop trình chiếu (không chứa bí mật, chỉ có địa chỉ máy live).
import { Router } from 'express'
import { POWERPOINT_FILE_PATH } from '../../../shared/protocol'
import { handle } from '../controllers/handle'
import { buildLyricsSenderCmd, isSafeServerUrl } from '../lib/lyricsSender'

/** Tên trước 24/12: laptop đã lưu link cũ vẫn tải được. */
const OLD_FILE_PATH = '/gui-loi-bai-hat.cmd'

export function createDownloadRoutes(lanUrl: string): Router {
  const router = Router()
  router.get(
    [POWERPOINT_FILE_PATH, OLD_FILE_PATH],
    handle(async (req, res) => {
      // Laptop tải được bằng địa chỉ nào thì script nối về đúng địa chỉ đó.
      const fromRequest = `http://${req.get('host') ?? ''}`
      const serverUrl = isSafeServerUrl(fromRequest) ? fromRequest : lanUrl
      res.setHeader('Content-Disposition', 'attachment; filename="Live-PowerPoint.cmd"')
      res.type('application/octet-stream').send(await buildLyricsSenderCmd(serverUrl))
    }),
  )
  return router
}
