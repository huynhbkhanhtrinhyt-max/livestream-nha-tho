// Trình chiếu PowerPoint: laptop gửi chữ + ảnh slide, 4 nút chế độ, nút "Thêm vào OBS", ảnh slide cho lớp trong OBS.
// Body đã kiểm bằng zod ở route (ảnh: express.raw + kiểm đầu file JPEG ở đây).
import { z } from 'zod'
import type { LyricsSlide, ProjectionMode } from '../../../shared/protocol'
import type { ControlLock } from '../services/controlLock'
import type { LyricsService } from '../services/lyricsService'
import type { ObsOverlay } from '../services/obsOverlay'
import { handle } from './handle'

export interface LyricsControllerDeps {
  lyrics: Pick<LyricsService, 'pushSlide' | 'pushImage' | 'imageData' | 'setMode'>
  lock: Pick<ControlLock, 'session'>
  overlay: Pick<ObsOverlay, 'ensure'>
  /** Các cảnh đang hiện trên nút (OBS đã nối). */
  getScenes: () => string[]
}

const isJpeg = (data: unknown): data is Buffer => Buffer.isBuffer(data) && data.length > 3 && data[0] === 0xff && data[1] === 0xd8
const imageQuery = z.object({ index: z.coerce.number().int().min(1).max(10_000) })

export function createLyricsController({ lyrics, lock, overlay, getScenes }: LyricsControllerDeps) {
  return {
    /** POST /api/lyrics/slide (Bearer của laptop trình chiếu) */
    slide: handle((req, res) => {
      const deviceName = lock.session(String(res.locals.token))?.deviceName ?? 'Laptop trình chiếu'
      lyrics.pushSlide(deviceName, req.body as LyricsSlide)
      res.status(204).end()
    }),
    /** POST /api/lyrics/slide-image?index=N (image/jpeg) */
    slideImage: handle((req, res) => {
      const query = imageQuery.safeParse(req.query)
      if (!isJpeg(req.body) || !query.success) {
        res.status(400).json({ error: 'Ảnh slide không hợp lệ (phải là JPEG, kèm số slide)' })
        return
      }
      lyrics.pushImage(req.body, query.data.index)
      res.status(204).end()
    }),
    /** GET /api/slide-image.jpg (công khai: lớp trong OBS không có token; ảnh là thứ đang chiếu trong nhà thờ). */
    image: handle((_req, res) => {
      const data = lyrics.imageData()
      if (!data) {
        res.status(404).json({ error: 'Chưa có ảnh slide' })
        return
      }
      res.setHeader('Cache-Control', 'no-store')
      res.type('image/jpeg').send(data)
    }),
    /** PUT /api/lyrics {mode} */
    setMode: handle((req, res) => void res.json(lyrics.setMode((req.body as { mode: ProjectionMode }).mode))),
    /** POST /api/lyrics/obs: thêm lớp lời bài hát vào mọi cảnh OBS. */
    addToObs: handle(async (_req, res) => void res.json({ added: await overlay.ensure(getScenes()) })),
  }
}

export type LyricsController = ReturnType<typeof createLyricsController>
