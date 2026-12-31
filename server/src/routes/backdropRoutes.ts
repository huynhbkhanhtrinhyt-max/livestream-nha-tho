// Cho trang /nen-may-chieu (cửa sổ nền trên máy chiếu, 29/12), mở trên chính máy này. Không có token phiên điều khiển: kiểm bằng mã bí mật trong link
// (chỉ script nen-may-chieu.ps1 biết, đổi mỗi lần bật server) và chỉ nhận từ máy chính.
import { Router, type RequestHandler } from 'express'
import { z } from 'zod'
import { isLocalRequest } from '../lib/isLocalRequest'
import { validateBody } from '../middleware/validate'
import type { BackdropFeed } from '../services/projectors/backdropFeed'

const brokenBody = z.object({ url: z.string().min(1).max(200) })
const readyBody = z.object({ show: z.string().max(400) })

export function createBackdropRoutes(feed: BackdropFeed): Router {
  const router = Router()
  const guard: RequestHandler = (req, res, next) => {
    if (isLocalRequest(req) && feed.opens(String(req.query.key ?? ''))) next()
    else res.status(404).json({ error: 'Không có trang này' })
  }
  /** Giữ kết nối, có gì đổi thì báo ngay (Server-Sent Events); mất kết nối thì trình duyệt tự nối lại. */
  router.get('/backdrop', guard, (req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' })
    req.on('close', feed.listen((view) => void res.write(`data: ${JSON.stringify(view)}\n\n`)))
  })
  router.post('/backdrop/broken', guard, validateBody(brokenBody), (req, res) => {
    feed.reportBroken((req.body as z.infer<typeof brokenBody>).url)
    res.status(204).end()
  })
  router.post('/backdrop/ready', guard, validateBody(readyBody), (_req, res) => {
    feed.reportReady()
    res.status(204).end()
  })
  return router
}
