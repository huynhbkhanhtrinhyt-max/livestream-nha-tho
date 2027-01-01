// Danh sách máy trình chiếu và slide/ảnh mỗi máy gửi tới: PowerPoint qua REST (Live-PowerPoint.cmd), FreeShow qua
// freeshowService (cổng Stage). Không biết gì về cách hiện: báo `onUpdate` để lyricsService tính lại thứ lên hình.
import { log } from '../../lib/log'
import type { LyricsSlide } from '../../../../shared/protocol'
import type { FreeshowSlideInfo, FreeshowStatus } from '../freeshow/freeshowService'
import { IMAGE_GRACE_MS, type ProjectorDevice, type ProjectorSlide } from './projectorDisplay'

export const SENDER_TIMEOUT_MS = 15_000
/** FreeShow mất nối: giữ slide chừng này rồi mới ẩn (nối lại kịp thì lời không chớp tắt trên live). */
export const FREESHOW_OFFLINE_HOLD_MS = 5_000
export const FREESHOW_PREFIX = 'freeshow:'
/** "Địa chỉ" của bài FreeShow do phần mềm tự chiếu, thay cho IP. */
export const OWN_HOST = 'tu-chieu'
const LOCKED_HINT = 'FreeShow chưa cho đọc slide. Trong FreeShow mở tab Stage, tạo 1 màn hình Stage không đặt mật khẩu.'

export interface Device extends ProjectorDevice {
  /** PowerPoint: lần cuối laptop gửi (im quá SENDER_TIMEOUT_MS là mất nối). FreeShow: kết nối tự báo `online`. */
  lastSeen: number
}

export interface ProjectorRegistryDeps {
  now: () => number
  /** Có gì đổi (slide, ảnh, trạng thái nối): tính lại thứ lên hình. */
  onUpdate: () => void
  /** Máy vừa nối lại. */
  onOnline: (device: Device) => void
}

export const pptId = (deviceName: string) => `ppt:${deviceName}`
const freeshowId = (host: string) => `${FREESHOW_PREFIX}${host}`

export function createProjectorRegistry({ now, onUpdate, onOnline }: ProjectorRegistryDeps) {
  const devices = new Map<string, Device>()
  let imageCount = 0
  /** Mỗi máy 1 hẹn giờ "hết chờ ảnh slide mới". */
  const graceTimers = new Map<string, NodeJS.Timeout>()
  /** FreeShow vừa báo mất nối: hẹn giờ ẩn slide (huỷ nếu nối lại kịp). */
  const offlineTimers = new Map<string, NodeJS.Timeout>()

  function upsert(id: string, name: string, app: Device['app']): Device {
    let device = devices.get(id)
    if (!device) {
      device = { id, name, app, online: false, problem: null, slide: null, showing: false, slideChangedAt: 0, image: null, lastSeen: 0 }
      devices.set(id, device)
    }
    device.name = name
    return device
  }

  /** Đặt slide mới; trả true nếu khác slide cũ. */
  function setSlide(device: Device, next: ProjectorSlide): boolean {
    const old = device.slide
    device.slide = next
    if (old && old.index === next.index && old.text === next.text) return false
    device.slideChangedAt = now()
    if (next.index === null) device.image = null
    // Hết thời gian chờ mà ảnh slide mới chưa tới thì tính lại (ẩn ảnh cũ).
    clearTimeout(graceTimers.get(device.id))
    graceTimers.set(device.id, setTimeout(onUpdate, IMAGE_GRACE_MS + 50))
    return true
  }

  function goOnline(device: Device): void {
    device.online = true
    log.info(`Máy trình chiếu đã nối: ${device.name}`)
    onOnline(device)
  }

  function freeshowSlide(host: string, info: FreeshowSlideInfo): void {
    const device = devices.get(freeshowId(host))
    if (!device) return
    const ctx = { app: 'freeshow' as const, showName: info.showName, category: info.category, isFirst: info.isFirst, temp: info.temp, mainLine: info.mainLine }
    const was = device.showing
    device.showing = info.showing
    if (setSlide(device, { text: info.text, index: info.index, total: info.total, ctx }) || was !== info.showing) onUpdate()
  }

  return {
    devices,

    /** POST /api/lyrics/slide: laptop PowerPoint gửi slide mới, hoặc gửi lại để báo "vẫn còn đây" (5 giây/lần). */
    pushSlide(deviceName: string, body: LyricsSlide): void {
      const device = upsert(pptId(deviceName), deviceName, 'powerpoint')
      const wasOnline = device.online
      device.lastSeen = now()
      if (!wasOnline) goOnline(device)
      const ctx = { app: 'powerpoint' as const, graphic: body.graphic, mainLine: body.main }
      if (setSlide(device, { text: body.text, index: body.index, total: body.total, ctx }) || !wasOnline) onUpdate()
    },
    /** POST /api/lyrics/slide-image?index=N: ảnh JPEG của slide N (tới sau chữ khoảng 0,3 giây). */
    pushImage(deviceName: string, data: Buffer, index: number): void {
      const device = devices.get(pptId(deviceName))
      if (!device?.online || !device.slide?.index) return
      device.image = { version: ++imageCount, index, takenAt: now(), data }
      onUpdate()
    },

    freeshowHost(host: string, name: string, status: FreeshowStatus): void {
      const device = upsert(freeshowId(host), name, 'freeshow')
      const wasOnline = device.online
      // Wifi chập chờn làm FreeShow nối lại: giữ slide đang chiếu thêm FREESHOW_OFFLINE_HOLD_MS (lời không tắt rồi hiện
      // lại trên live), nối lại kịp thì như chưa có gì; quá hạn mới tính là mất nối.
      if (status === 'offline' && wasOnline) {
        if (!offlineTimers.has(device.id))
          offlineTimers.set(
            device.id,
            setTimeout(() => {
              offlineTimers.delete(device.id)
              log.warn(`Mất liên lạc với ${name} (FreeShow)`)
              Object.assign(device, { online: false, slide: null, showing: false, image: null })
              onUpdate()
            }, FREESHOW_OFFLINE_HOLD_MS),
          )
        return
      }
      clearTimeout(offlineTimers.get(device.id))
      offlineTimers.delete(device.id)
      // Khoá Stage bằng mật khẩu: nối được nhưng không đọc được slide → coi như chưa nối, kèm lời nhắn cách mở.
      device.problem = status === 'locked' ? LOCKED_HINT : null
      if (status !== 'online') {
        if (wasOnline) log.warn(`Mất liên lạc với ${name} (FreeShow)`)
        Object.assign(device, { online: false, slide: null, showing: false, image: null })
      } else if (!wasOnline) {
        goOnline(device)
      }
      onUpdate()
    },
    freeshowSlide,
    /** Bài FreeShow hoặc ảnh slide PowerPoint do phần mềm tự chiếu (ownShow.ts, 29/12): 1 máy riêng, chỉ có mặt lúc đang chiếu. */
    ownShow(info: FreeshowSlideInfo | null, app: Device['app'] = 'freeshow'): void {
      if (!info) return void (devices.delete(freeshowId(OWN_HOST)) && onUpdate())
      const device = upsert(freeshowId(OWN_HOST), 'Máy chính', app)
      // Không có ai gửi đều đặn nên không bao giờ tính là im lặng quá lâu (sweep).
      Object.assign(device, { online: true, app, lastSeen: Infinity })
      if (app === 'freeshow') freeshowSlide(OWN_HOST, info)
      else {
        device.showing = true
        setSlide(device, { text: info.text, index: info.index, total: info.total, ctx: { app, graphic: info.hasBackground, mainLine: info.mainLine } })
      }
      onUpdate() // cùng chữ mà đổi ảnh / video nền thì cũng phải vẽ lại
    },
    /**
     * Ảnh khung hình FreeShow: freeshowConnection chỉ báo ảnh khi hình đã đứng (chuyển slide xong), nên ảnh nào tới
     * cũng là ảnh đúng của slide đang chiếu. FreeShow chỉ gửi khi màn hình đổi, bỏ ảnh nào là slide đó không có ảnh.
     */
    freeshowFrame(host: string, jpeg: Buffer): void {
      const device = devices.get(freeshowId(host))
      const slide = device?.slide
      if (!device || !slide?.index) return
      device.image = { version: ++imageCount, index: slide.index, takenAt: now(), data: jpeg }
      onUpdate()
    },

    /** Laptop PowerPoint im quá 15 giây: coi là mất nối, ẩn slide của máy đó. */
    sweep(): void {
      let changed = false
      for (const d of devices.values()) {
        if (d.app !== 'powerpoint' || !d.online || now() - d.lastSeen <= SENDER_TIMEOUT_MS) continue
        log.warn(`Mất liên lạc với ${d.name} (máy trình chiếu): ẩn lời/slide của máy này`)
        Object.assign(d, { online: false, slide: null, image: null })
        changed = true
      }
      if (changed) onUpdate()
    },
    stop(): void {
      for (const timer of [...graceTimers.values(), ...offlineTimers.values()]) clearTimeout(timer)
      graceTimers.clear()
      offlineTimers.clear()
    },
  }
}

export type ProjectorRegistry = ReturnType<typeof createProjectorRegistry>
