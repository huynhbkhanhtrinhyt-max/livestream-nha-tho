// Ảnh / video thêm vào live: tải lên (đọc thẳng từ kết nối ra đĩa vì file lớn), thêm lại, chiếu ngay, gỡ, xoá, lặp, tạm dừng / từ đầu, tua,
// và trả file cho khung Xem live lúc chưa mở OBS.
import path from 'node:path'
import type { Response } from 'express'
import type { MediaAction, MediaUploadQuery } from '../../../shared/protocol'
import type { MediaService } from '../services/media/mediaService'
import { handle } from './handle'

const idOf = (res: Response) => (res.locals.params as { id: string }).id

export function createMediaController(media: MediaService) {
  return {
    /** POST /api/media?name=…&show=0|1 (thân là file) */
    upload: handle(async (req, res) => {
      try {
        const { name, show } = res.locals.media as MediaUploadQuery
        res.status(201).json(await media.upload(req, name, Number(req.headers['content-length']) || null, show === '1'))
      } catch (error) {
        // Từ chối thì vẫn đọc cho hết phần đang gửi, để trình duyệt nhận được câu báo lỗi.
        req.resume()
        throw error
      }
    }),
    addAgain: handle(async (_req, res) => void res.json(await media.addAgain(idOf(res)))),
    showNow: handle(async (_req, res) => {
      await media.showNow(idOf(res))
      res.status(204).end()
    }),
    takeOut: handle(async (_req, res) => {
      await media.takeOut(idOf(res))
      res.status(204).end()
    }),
    remove: handle(async (_req, res) => {
      await media.remove(idOf(res))
      res.status(204).end()
    }),
    setLoop: handle(async (req, res) => {
      await media.setLoop(idOf(res), (req.body as { loop: boolean }).loop)
      res.status(204).end()
    }),
    control: handle(async (req, res) => {
      await media.control(idOf(res), (req.body as { action: MediaAction }).action)
      res.status(204).end()
    }),
    seek: handle(async (req, res) => {
      await media.seek(idOf(res), (req.body as { atMs: number }).atMs)
      res.status(204).end()
    }),
    /** GET /api/media-file/:id?key=…: sendFile trả được từng đoạn (Range) nên video dài mở và tua được ngay. Mã sai thì như không có. */
    file: handle((req, res) => {
      const file = media.fileOf(idOf(res), String(req.query.key ?? ''))
      const missing = () => void res.status(404).json({ error: 'Không có file này' })
      if (!file) return missing()
      res.sendFile(path.basename(file), { root: path.dirname(file), headers: { 'Cache-Control': 'private, max-age=3600' } }, (error) => {
        // Trình duyệt ngắt giữa chừng (tua, đổi hình) thì bỏ qua.
        if (error && !res.headersSent) missing()
      })
    }),
  }
}

export type MediaController = ReturnType<typeof createMediaController>
