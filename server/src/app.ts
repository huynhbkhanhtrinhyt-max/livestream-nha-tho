// Ứng dụng Express: /api/* + giao diện web đã build (web/dist) + trả index.html cho mọi đường dẫn khác.
import { existsSync } from 'node:fs'
import path from 'node:path'
import express, { type NextFunction, type Request, type Response, type Router } from 'express'
import { WEB_DIST_DIR } from './config'
import { log } from './lib/log'

export interface AppDeps {
  /** Các nhóm route gắn dưới /api (status, control, obs, ticker...). */
  apiRoutes: Router[]
  /** Route ngoài /api (vd tải Gui-loi-bai-hat.cmd), xét trước giao diện web. */
  rootRoutes?: Router[]
  /** Thư mục web đã build; test truyền thư mục khác. */
  webDistDir?: string
}

export function createApp({ apiRoutes, rootRoutes = [], webDistDir = WEB_DIST_DIR }: AppDeps) {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '32kb' }))

  const api = express.Router()
  for (const routes of apiRoutes) api.use(routes)
  api.use((_req, res) => {
    res.status(404).json({ error: 'Không có API này' })
  })
  app.use('/api', api)
  for (const routes of rootRoutes) app.use(routes)

  app.use(express.static(webDistDir, { index: false }))

  // Trang web 1 trang (/, /dieu-khien, /kiem-tra): mọi đường dẫn GET khác trả index.html.
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next()
      return
    }
    const indexHtml = path.join(webDistDir, 'index.html')
    if (!existsSync(indexHtml)) {
      res
        .status(503)
        .type('text/plain; charset=utf-8')
        .send('Chưa có màn hình điều khiển. Trên máy chính chạy "npm run build" rồi bật lại hệ thống live.')
      return
    }
    res.setHeader('Cache-Control', 'no-cache')
    res.sendFile(indexHtml)
  })

  // Lỗi đọc body (JSON hỏng, quá lớn...) hoặc lỗi bất ngờ → trả JSON có lời nhắn, không lộ chi tiết.
  app.use((error: unknown, req: Request, res: Response, _next: NextFunction) => {
    const raw = typeof error === 'object' && error !== null && 'status' in error ? Number(error.status) : 500
    const status = raw >= 400 && raw < 500 ? raw : 500
    if (status === 500) log.error(`Lỗi khi xử lý ${req.method} ${req.path}`, error)
    res.status(status).json({ error: status === 500 ? 'Máy chủ bị lỗi, thử lại sau' : 'Dữ liệu gửi lên không hợp lệ' })
  })

  return app
}
