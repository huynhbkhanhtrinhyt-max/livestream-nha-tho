// Thiết bị trình chiếu: laptop PowerPoint gửi chữ + ảnh slide; người điều khiển chọn máy lên hình, đổi cách hiện từng
// máy, tìm máy FreeShow, thêm lớp vào OBS; ảnh slide cho lớp trong OBS.
// Body đã kiểm bằng zod ở route (ảnh: express.raw + kiểm đầu file JPEG ở đây).
import { z } from 'zod'
import type { HdmiSettingsPatch, LocalSettingsPatch, LyricsSlide, ProjectorSettingsPatch, SlideSource, SlideStep } from '../../../shared/protocol'
import type { ControlLock } from '../services/controlLock'
import { isPng } from '../services/freeshow/freeshowJpeg'
import type { HdmiService } from '../services/hdmiService'
import type { LocalSlides } from '../services/localSlides'
import type { LyricsService } from '../services/lyricsService'
import type { ObsOverlay } from '../services/obsOverlay'
import { senderStatus } from '../services/projectors/senderStatus'
import { handle } from './handle'

export interface LyricsControllerDeps {
  lyrics: Pick<
    LyricsService,
    'pushSlide' | 'pushImage' | 'imageData' | 'select' | 'updateSettings' | 'remove' | 'notifyChange' | 'getState'
  >
  /** Nhận slide qua HDMI (21/12). */
  hdmi: Pick<HdmiService, 'setSource' | 'update' | 'updateLocal'>
  /** Chuyển slide trên máy chính (25/12), chỉnh FreeShow cho máy 1 màn hình (26/12). */
  local: Pick<LocalSlides, 'step' | 'fixFreeshow'>
  lock: Pick<ControlLock, 'session'>
  overlay: Pick<ObsOverlay, 'ensure'>
  /** Các cảnh đang hiện trên nút (OBS đã nối). */
  getScenes: () => string[]
  /** Tìm máy FreeShow trong wifi ngay (freeshowService.scan): trả số máy đang thấy. */
  scanFreeshow: () => Promise<number>
}

const isJpeg = (data: unknown): data is Buffer => Buffer.isBuffer(data) && data.length > 3 && data[0] === 0xff && data[1] === 0xd8
const imageQuery = z.object({ index: z.coerce.number().int().min(1).max(10_000) })

export function createLyricsController({ lyrics, hdmi, local, lock, overlay, getScenes, scanFreeshow }: LyricsControllerDeps) {
  const senderName = (token: unknown) => lock.session(String(token))?.deviceName ?? 'Laptop trình chiếu'

  return {
    /** POST /api/lyrics/slide (Bearer của laptop PowerPoint) → người vận hành đang lấy gì từ laptop này. */
    slide: handle((req, res) => {
      const name = senderName(res.locals.token)
      lyrics.pushSlide(name, req.body as LyricsSlide)
      res.json(senderStatus(lyrics.getState(), name))
    }),
    /** POST /api/lyrics/slide-image?index=N (image/jpeg) */
    slideImage: handle((req, res) => {
      const query = imageQuery.safeParse(req.query)
      if (!isJpeg(req.body) || !query.success) {
        res.status(400).json({ error: 'Ảnh slide không hợp lệ (phải là JPEG, kèm số slide)' })
        return
      }
      lyrics.pushImage(senderName(res.locals.token), req.body, query.data.index)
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
      // Ảnh chụp FreeShow từng tấm là PNG; PowerPoint và cách nhận ảnh liên tục là JPEG.
      res.type(isPng(data) ? 'image/png' : 'image/jpeg').send(data)
    }),
    /** PUT /api/lyrics/active {id} */
    select: handle((req, res) => void res.json(lyrics.select((req.body as { id: string | null }).id))),
    /** PUT /api/lyrics/projectors/:id {mode?, chroma?, corner?, size?} */
    update: handle((req, res) => void res.json(lyrics.updateSettings(String(req.params.id), req.body as ProjectorSettingsPatch))),
    /** DELETE /api/lyrics/projectors/:id */
    remove: handle((req, res) => void res.json(lyrics.remove(String(req.params.id)))),
    /** POST /api/lyrics/scan: tìm máy FreeShow ngay. */
    scan: handle(async (_req, res) => {
      const pending = scanFreeshow()
      lyrics.notifyChange()
      const found = await pending
      lyrics.notifyChange()
      res.json({ found })
    }),
    /** PUT /api/lyrics/source {source}: nhận slide qua mạng nội bộ, dây HDMI hay từ máy này. */
    source: handle(async (req, res) => {
      await hdmi.setSource((req.body as { source: SlideSource }).source)
      res.json(lyrics.getState())
    }),
    /** PUT /api/lyrics/hdmi {inputName?, mode?, chroma?, corner?, size?} */
    hdmi: handle(async (req, res) => {
      await hdmi.update(req.body as HdmiSettingsPatch)
      res.json(lyrics.getState())
    }),
    /** PUT /api/lyrics/local {screenId?, mode?, chroma?, corner?, size?} */
    local: handle(async (req, res) => {
      await hdmi.updateLocal(req.body as LocalSettingsPatch)
      res.json(lyrics.getState())
    }),
    /** POST /api/lyrics/step {step}: nút ◀ ▶ của kiểu "Máy này". Slide mới tới qua dashboard. */
    step: handle(async (req, res) => {
      await local.step((req.body as { step: SlideStep }).step)
      res.status(204).end()
    }),
    /** POST /api/lyrics/freeshow-fix: đóng FreeShow, đặt cửa sổ chiếu ra ngoài màn hình, mở lại (khoảng 10 giây). */
    fixFreeshow: handle(async (_req, res) => {
      await local.fixFreeshow()
      res.status(204).end()
    }),
    /** POST /api/lyrics/obs: thêm lớp lời bài hát vào mọi cảnh OBS. */
    addToObs: handle(async (_req, res) => void res.json({ added: await overlay.ensure(getScenes()) })),
  }
}

export type LyricsController = ReturnType<typeof createLyricsController>
