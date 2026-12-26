// Ảnh / video thêm vào live: tải lên (đọc thẳng từ kết nối ra đĩa vì file lớn), thêm lại, gỡ, xoá, lặp, tạm dừng / từ đầu.
import type { Response } from 'express'
import type { MediaAction } from '../../../shared/protocol'
import type { MediaService } from '../services/media/mediaService'
import { handle } from './handle'

const idOf = (res: Response) => (res.locals.params as { id: string }).id

export function createMediaController(media: MediaService) {
  return {
    /** POST /api/media?name=… (thân là file) */
    upload: handle(async (req, res) => {
      try {
        res.status(201).json(await media.upload(req, res.locals.mediaName as string, Number(req.headers['content-length']) || null))
      } catch (error) {
        // Từ chối thì vẫn đọc cho hết phần đang gửi, để trình duyệt nhận được câu báo lỗi.
        req.resume()
        throw error
      }
    }),
    addAgain: handle(async (_req, res) => void res.json(await media.addAgain(idOf(res)))),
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
  }
}

export type MediaController = ReturnType<typeof createMediaController>
