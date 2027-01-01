// Các nút của trang điều khiển: OBS, chữ chạy, Facebook/YouTube, kết nối lại TV, tắt hệ thống, cập nhật phần mềm.
// Body/params đã được route kiểm bằng zod; ở đây chỉ gọi service và chọn mã HTTP.
import type { Request, Response } from 'express'
import type { CameraWindowPatch, LightenResult, LiveChromeResult, RestreamTarget, SourceZoomBody } from '../../../shared/protocol'
import type { CameraWindowService } from '../services/cameraWindow'
import type { GoLive } from '../services/goLive'
import type { ObsAutoStart } from '../services/obsAutoStart'
import type { ObsService } from '../services/obsService'
import type { ObsSourcesService } from '../services/obsSources'
import type { RestreamService } from '../services/restreamService'
import type { SourceRotation } from '../services/sourceRotation'
import type { SystemService } from '../services/systemService'
import type { TickerService } from '../services/tickerService'
import type { UpdateService } from '../services/updateService'
import type { UsbCameras } from '../services/usbCameras'
import { handle } from './handle'

export interface ActionsDeps {
  obs: Pick<ObsService, 'startStream' | 'stopStream' | 'setScene' | 'launch' | 'restart'>
  /** Nút MỞ OBS VÀ PHÁT + Huỷ (29/12). */
  autoStart: Pick<ObsAutoStart, 'start' | 'cancel'>
  ticker: Pick<TickerService, 'show' | 'hide'>
  restream: Pick<RestreamService, 'start' | 'stop' | 'stopAll'>
  system: Pick<SystemService, 'shutdown'>
  update: Pick<UpdateService, 'check' | 'start'>
  sources: Pick<ObsSourcesService, 'show'>
  rotation: Pick<SourceRotation, 'rotate' | 'zoom'>
  cameraWindow: Pick<CameraWindowService, 'update'>
  restartTvs: () => void
  /** Cho 1 máy / mọi máy xem nhảy về hiện tại. */
  goLive: GoLive
  /** Mở Chrome riêng cho YouTube trên máy chính + tự thêm nguồn vào cảnh đang phát (chưa cài Chrome thì ném ServiceError). */
  openLiveChrome: () => Promise<LiveChromeResult>
  /** Cửa sổ điều khiển trên máy chính báo đang đóng (windowClose.closed). */
  windowClosing: () => void
  /** Đưa camera USB đang đặt nặng về 1080p 30 hình/giây; trả tên các camera đã giảm. */
  lightenCameras: () => Promise<string[]>
  /** Camera cắm vào máy: tìm, thêm, bật / tắt, gỡ (29/12). */
  usb: Pick<UsbCameras, 'devices' | 'add' | 'power' | 'remove'>
}

const itemId = (res: Response) => (res.locals.params as { id: number }).id
const target = (res: Response) => (res.locals.params as { target: RestreamTarget }).target

export function createActionsController(deps: ActionsDeps) {
  const { obs, autoStart, ticker, restream, system, update, sources, rotation, cameraWindow, restartTvs, goLive, openLiveChrome, windowClosing, lightenCameras, usb } = deps
  return {
    startStream: handle(async (_req, res) => void res.json(await obs.startStream())),
    /** DỪNG PHÁT tắt luôn Facebook/YouTube (Daniel chốt 24/12): để chờ thì lần phát sau, kể cả phát thử, tự lên mạng công khai. */
    stopStream: handle(async (_req, res) => {
      const [stream] = await Promise.allSettled([obs.stopStream(), restream.stopAll()])
      if (stream.status === 'rejected') throw stream.reason
      res.json(stream.value)
    }),
    setScene: handle(async (req: Request, res) => void res.json(await obs.setScene((req.body as { sceneName: string }).sceneName))),
    /** POST / DELETE /api/obs/stream/open-and-start */
    openAndStart: handle(async (_req, res) => void res.json(await autoStart.start())),
    cancelOpenAndStart: handle((_req, res) => {
      autoStart.cancel()
      res.status(204).end()
    }),
    launchObs: handle(async (_req, res) => void res.json(await obs.launch())),
    /** POST /api/obs/restart: OBS bị treo, tắt hẳn rồi mở lại; đang phát thì từ chối. */
    restartObs: handle(async (_req, res) => void res.json(await obs.restart())),
    /** POST /api/obs/sources/:id/show: chỉ chiếu nguồn này trong cảnh đang phát. */
    showSource: handle(async (_req, res) => void res.json(await sources.show((res.locals.params as { id: number }).id))),
    /** PUT /api/obs/sources/:id/rotation {rotation}: xoay hình 1 nguồn (điện thoại xoay trong trang /xem-camera). */
    rotateSource: handle(async (req, res) => {
      const { id } = res.locals.params as { id: number }
      res.json(await rotation.rotate(id, (req.body as { rotation: number }).rotation))
    }),
    /** PUT /api/obs/sources/:id/zoom {zoom} | {look}: zoom gần / xa, dời chỗ nhìn. */
    zoomSource: handle(async (req, res) => {
      res.json(await rotation.zoom((res.locals.params as { id: number }).id, req.body as SourceZoomBody))
    }),
    /** PUT /api/obs/camera-window {on, corner, size}: cửa sổ nhỏ của camera / video khi slide toàn màn hình (30/12). */
    setCameraWindow: handle(async (req, res) => void res.json(await cameraWindow.update(req.body as CameraWindowPatch))),
    /** POST /api/obs/youtube: mở Chrome riêng cho live + thêm nguồn "Chrome cho live" (ẩn) vào cảnh đang phát. */
    openYoutube: handle(async (_req, res) => void res.json(await openLiveChrome())),
    /** POST /api/obs/cameras/lighten: hình live giật → giảm camera USB. */
    lightenCameras: handle(async (_req, res) => void res.json({ cameras: await lightenCameras() } satisfies LightenResult)),
    /** /api/obs/cameras */
    findCameras: handle(async (_req, res) => void res.json({ devices: await usb.devices() })),
    addCamera: handle(async (req, res) => void res.status(201).json(await usb.add((req.body as { id: string }).id))),
    powerCamera: handle(async (req, res) => {
      await usb.power(itemId(res), (req.body as { on: boolean }).on)
      res.status(204).end()
    }),
    removeCamera: handle(async (_req, res) => {
      await usb.remove(itemId(res))
      res.status(204).end()
    }),

    showTicker: handle((req: Request, res) => {
      const { text, repeat } = req.body as { text: string; repeat: number }
      res.json(ticker.show(text, repeat))
    }),
    hideTicker: handle((_req, res) => {
      ticker.hide()
      res.status(204).end()
    }),

    startRestream: handle((_req, res) => void res.json(restream.start(target(res)))),
    stopRestream: handle(async (_req, res) => void res.json(await restream.stop(target(res)))),

    restartTvs: handle((_req, res) => {
      restartTvs()
      res.status(204).end()
    }),
    /** POST /api/tvs/:id/live và /api/tvs/live (Daniel chốt 25/12). */
    tvToLive: handle((_req, res) => void res.json(goLive.one((res.locals.params as { id: string }).id))),
    allToLive: handle((_req, res) => void res.json(goLive.all())),
    shutdown: handle(async (_req, res) => {
      await system.shutdown()
      res.status(202).end()
    }),
    /** POST /api/system/window-closing: bấm X (hoặc F5) trang điều khiển trên máy chính. */
    windowClosing: handle((_req, res) => {
      windowClosing()
      res.status(202).end()
    }),
    checkUpdate: handle(async (_req, res) => void res.json(await update.check())),
    startUpdate: handle(async (_req, res) => {
      await update.start()
      res.status(202).end()
    }),
  }
}

export type ActionsController = ReturnType<typeof createActionsController>
