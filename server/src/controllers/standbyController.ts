// Ảnh nền, logo, video của màn chờ trên TV (22/12): tải lên / bỏ (qua requireControl), TV đọc (công khai).
// Thân ảnh đã được express.raw đọc ở route; video thì đọc thẳng từ kết nối ra đĩa vì file lớn.
import type { StandbyImageService } from '../services/standbyImageService'
import type { StandbyService } from '../services/standbyService'
import { handle } from './handle'

/** Địa chỉ có ?v=<lúc lưu>: đổi file là đổi địa chỉ, nên TV được giữ lâu trong bộ nhớ đệm. */
const CACHE_SECONDS = 604_800

function imageHandlers(images: Pick<StandbyImageService, 'save' | 'remove' | 'read'>) {
  return {
    /** PUT (image/jpeg | image/png | image/webp, ≤ 5 MB) */
    save: handle((req, res) => {
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Chưa nhận được ảnh. Chọn ảnh JPG, PNG hoặc WebP rồi thử lại.' })
        return
      }
      res.json({ standbyImage: images.save(req.body) })
    }),
    /** DELETE: quay về mặc định. */
    remove: handle((_req, res) => {
      images.remove()
      res.status(204).end()
    }),
    /** GET (công khai: TV không có token). */
    get: handle((_req, res) => {
      const image = images.read()
      if (!image) {
        res.status(404).json({ error: 'Chưa có ảnh này' })
        return
      }
      res.setHeader('Cache-Control', `public, max-age=${CACHE_SECONDS}`)
      res.type(image.type).send(image.data)
    }),
  }
}

export function createStandbyController(standby: Pick<StandbyService, 'background' | 'logo' | 'video'>) {
  return {
    background: imageHandlers(standby.background),
    logo: imageHandlers(standby.logo),
    /** POST /api/standby-video (thân là file video) → 202, chuyển đổi chạy ngầm. */
    uploadVideo: handle(async (req, res) => {
      try {
        await standby.video.upload(req, Number(req.headers['content-length']) || null)
      } catch (error) {
        // Từ chối thì vẫn đọc cho hết phần đang gửi, để trình duyệt nhận được câu báo lỗi.
        req.resume()
        throw error
      }
      res.status(202).json({ ok: true })
    }),
    /** GET /api/standby-video (công khai). sendFile trả được từng đoạn (Range): Safari và TV bắt buộc có. */
    video: handle((_req, res) => {
      const name = standby.video.fileName()
      if (!name) {
        res.status(404).json({ error: 'Chưa có video này' })
        return
      }
      res.sendFile(name, { root: standby.video.dir, maxAge: CACHE_SECONDS * 1000 }, (error) => {
        // TV tắt giữa chừng thì bỏ qua; còn lại (file mất) báo 404.
        if (error && !res.headersSent) res.status(404).json({ error: 'Chưa có video này' })
      })
    }),
  }
}

export type StandbyController = ReturnType<typeof createStandbyController>
