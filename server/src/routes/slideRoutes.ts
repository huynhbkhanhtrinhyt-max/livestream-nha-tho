// Hình của kiểu "Máy này" cho thẻ <img> / <video> (29/12): ảnh slide PowerPoint, ảnh / video nền trong bài FreeShow, phông chữ của FreeShow. Không gửi được token
// nên kiểm bằng mã bí mật trong link (slideLinks.ts, đổi mỗi lần bật server); phông chữ thì ai cũng lấy được.
import path from 'node:path'
import { Router, type Response } from 'express'
import { z } from 'zod'
import { FREESHOW_FONTS, readFreeshowFont } from '../lib/freeshowFont'
import { handle } from '../controllers/handle'
import { validateParams } from '../middleware/validate'
import type { BackdropFeed } from '../services/projectors/backdropFeed'
import type { SlideLinks } from '../services/projectors/slideLinks'
import { createBackdropRoutes } from './backdropRoutes'

const id = z.string().regex(/^[a-f0-9]{16}$/)
const photoParams = z.object({ id, index: z.coerce.number().int().min(1).max(2_000) })
const fontParams = z.object({ name: z.enum(FREESHOW_FONTS) })
const missing = (res: Response) => void (res.headersSent || res.status(404).json({ error: 'Không có file này' }))

export function createSlideRoutes(links: Pick<SlideLinks, 'resolve'>, photo: (file: string, index: number) => Promise<Buffer>): Router {
  const router = Router()
  router.get(
    '/slide-photo/:id/:index',
    validateParams(photoParams),
    handle(async (req, res) => {
      const params = res.locals.params as z.infer<typeof photoParams>
      const file = links.resolve(params.id, String(req.query.key ?? ''))
      if (!file) return missing(res)
      res.set('Cache-Control', 'private, max-age=3600').type('jpeg').send(await photo(file, params.index))
    }),
  )
  router.get('/slide-file/:id', validateParams(z.object({ id })), (req, res) => {
    const file = links.resolve((res.locals.params as { id: string }).id, String(req.query.key ?? ''))
    if (!file) return missing(res)
    // sendFile trả được từng đoạn nên video dài mở được ngay. Trình duyệt ngắt giữa chừng thì bỏ qua.
    res.sendFile(path.basename(file), { root: path.dirname(file), dotfiles: 'allow', headers: { 'Cache-Control': 'private, max-age=3600' } }, (error) => void (error && missing(res)))
  })
  router.get(
    '/freeshow-font/:name',
    validateParams(fontParams),
    handle(async (_req, res) => {
      const font = await readFreeshowFont((res.locals.params as z.infer<typeof fontParams>).name)
      if (!font) return missing(res)
      res.set('Cache-Control', 'public, max-age=86400').type('font/woff2').send(font)
    }),
  )
  return router
}

/** Mọi route cho cửa sổ máy chiếu và hình slide (liveStage.ts). */
export const createStageRoutes = (stage: { feed: BackdropFeed; links: SlideLinks }, photo: (file: string, index: number) => Promise<Buffer>): Router[] => [createBackdropRoutes(stage.feed), createSlideRoutes(stage.links, photo)]
