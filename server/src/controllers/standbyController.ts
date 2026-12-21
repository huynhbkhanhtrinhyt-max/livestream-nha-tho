// Ảnh nền màn chờ trên TV (Daniel yêu cầu 22/12): tải lên / bỏ (qua requireControl), TV đọc ảnh (công khai).
// Thân ảnh đã được express.raw đọc ở route; loại ảnh kiểm bằng đầu file trong standbyImageService.
import type { StandbyImageService } from '../services/standbyImageService'
import { handle } from './handle'

export function createStandbyController(standby: Pick<StandbyImageService, 'save' | 'remove' | 'read'>) {
  return {
    /** PUT /api/standby-image (image/jpeg | image/png | image/webp, ≤ 5 MB) */
    save: handle((req, res) => {
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Chưa nhận được ảnh. Chọn ảnh JPG, PNG hoặc WebP rồi thử lại.' })
        return
      }
      res.json({ standbyImage: standby.save(req.body) })
    }),
    /** DELETE /api/standby-image: quay về nền mặc định. */
    remove: handle((_req, res) => {
      standby.remove()
      res.status(204).end()
    }),
    /** GET /api/standby-image (công khai: TV không có token; ảnh chỉ là nền màn chờ). */
    image: handle((_req, res) => {
      const image = standby.read()
      if (!image) {
        res.status(404).json({ error: 'Chưa có ảnh nền màn chờ' })
        return
      }
      // Địa chỉ có ?v=<lúc lưu>: đổi ảnh là đổi địa chỉ, nên TV được giữ ảnh lâu trong bộ nhớ đệm.
      res.setHeader('Cache-Control', 'public, max-age=604800')
      res.type(image.type).send(image.data)
    }),
  }
}

export type StandbyController = ReturnType<typeof createStandbyController>
