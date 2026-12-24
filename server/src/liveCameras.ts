// Điện thoại làm camera (Daniel chốt 18/12): danh sách điện thoại (data/cameras.json), nguồn OBS của từng máy (từ 22/12
// thêm vào cảnh đang phát, đang ẩn), cổng https 8443 cho trang trên điện thoại + chuyển tiếp WHIP. "Đang gửi hình" lấy
// theo MediaMTX (path camN có hình), nên điện thoại tắt ngang (mất wifi, đóng trang) cũng tự về "chưa gửi" sau tối đa 2 giây.
import type { Server } from 'node:https'
import os from 'node:os'
import path from 'node:path'
import { cameraSourceName, type CameraQuality, type CameraSignal, type CameraView } from '../../shared/protocol'
import { CAMERAS_FILE, DATA_DIR } from './config'
import type { Env } from './env'
import { createCameraApiRouter, createCameraWhipRouter } from './https/cameraRoutes'
import { createCameraHttpsServer } from './https/httpsServer'
import { loadOrCreateCert } from './https/tlsCert'
import { createFailureLimiter } from './lib/failureLimiter'
import { readJsonFile, writeJsonFile } from './lib/jsonFile'
import { pickLanIp } from './lib/lanAddress'
import { log } from './lib/log'
import { ServiceError } from './lib/serviceError'
import { CAMERA_WRONG_PER_MINUTE } from './https/cameraRoutes'
import { createCameraControl } from './services/cameraControl'
import { createCameraObs } from './services/cameraObs'
import { createCameraService, storedCamerasSchema } from './services/cameraService'
import { createMediamtxSessions } from './services/mediamtxSessions'

export const CAMERA_ON_AIR = 'Điện thoại này đang lên sóng. Bấm nguồn hoặc cảnh khác để chiếu rồi mới xoá.'

export interface LiveCamerasDeps {
  env: Env
  /** obsService.request */
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  currentScene: () => string | null
  obsReady: () => boolean
  /** Nguồn tên này đang hiện trong cảnh đang phát (obsSources). */
  sourceVisible: (sourceName: string) => boolean
  /** Path MediaMTX đang có hình (mediamtxService). */
  onlinePaths: () => string[]
  /** Path đang gửi hình nhưng mạng yếu (mediamtxService). */
  weakPaths: () => string[]
  /** Gọi API MediaMTX (test truyền fetch giả). */
  fetchFn?: typeof fetch
}

export function createLiveCameras(deps: LiveCamerasDeps) {
  const { env, request, currentScene, obsReady, sourceVisible, onlinePaths, weakPaths, fetchFn } = deps
  // Daniel chốt 22/12 "xoá hẳn điện thoại": bật hệ thống là bắt đầu sạch, điện thoại của buổi trước bị xoá (link cũ hết dùng).
  // Tắt hệ thống bằng nút thì đã xoá rồi (sessionCleanup); đây là khi máy tắt ngang / bật lại bằng biểu tượng.
  const leftover = readJsonFile(CAMERAS_FILE, storedCamerasSchema, [])
  if (leftover.length > 0) {
    writeJsonFile(CAMERAS_FILE, [])
    log.info(`Bật hệ thống: xoá ${leftover.length} điện thoại làm camera của buổi trước (link cũ hết dùng)`)
  }
  let controlChanged = () => {}
  const control = createCameraControl({ onChange: () => controlChanged() })
  const cameras = createCameraService({ initial: [], save: (list) => writeJsonFile(CAMERAS_FILE, list) })
  const webPort = env.PORT === 80 ? '' : `:${env.PORT}`
  const cameraObs = createCameraObs({ request, viewUrl: (p) => `http://127.0.0.1${webPort}/xem-camera/${p}` })
  const sessions = createMediamtxSessions({ apiUrl: env.MEDIAMTX_API, fetchFn })
  const lanHost = () => env.LAN_IP ?? pickLanIp(os.networkInterfaces()) ?? '127.0.0.1'
  const publishing = (id: string) => {
    const camera = cameras.list().find((c) => c.id === id)
    return camera ? onlinePaths().includes(camera.path) : false
  }
  let server: Server | null = null
  /** Điện thoại đã từng gửi hình (từ lúc bật server): thôi gửi thì báo "Ngừng kết nối" thay vì "Chưa gửi hình". */
  const everSent = new Set<string>()
  /** Path có hình ở lần MediaMTX báo trước: để biết điện thoại nào VỪA bắt đầu gửi hình. */
  let wasOnline = new Set<string>()

  function signalOf(id: string, path: string): CameraSignal {
    if (publishing(id)) {
      everSent.add(id)
      return weakPaths().includes(path) ? 'weak' : 'ok'
    }
    return everSent.has(id) ? 'lost' : 'idle'
  }

  const views = (): CameraView[] =>
    cameras.list().map((c) => ({
      id: c.id,
      name: c.name,
      link: `https://${lanHost()}:${env.HTTPS_PORT}/camera/${c.token}`,
      publishing: publishing(c.id),
      // Cảnh riêng kiểu cũ (bản 18/12) đang phát, hoặc nguồn của nó đang hiện trong cảnh đang phát.
      onAir: c.name === currentScene() || sourceVisible(cameraSourceName(c.name)),
      signal: signalOf(c.id, c.path),
      ...control.view(c.id, publishing(c.id)),
    }))

  function known(id: string) {
    const camera = cameras.list().find((c) => c.id === id)
    if (!camera) throw new ServiceError('bad-request', 'Không thấy điện thoại này. Bấm F5 (điện thoại: kéo màn hình xuống) rồi thử lại.')
    return camera
  }

  return {
    views,
    onChange: cameras.onChange,
    /** Điện thoại báo mức đang gửi, người vận hành đổi mức nét tối đa / góc xoay. */
    onControlChange: (listener: () => void): void => void (controlChanged = listener),
    /** OBS vừa nối: điện thoại nào chưa có nguồn trong OBS thì thêm (ẩn) vào cảnh đang phát. */
    ensureObs: () => cameraObs.ensureAll(cameras.list(), currentScene()),

    /**
     * MediaMTX báo đổi: điện thoại VỪA bắt đầu gửi hình thì bảo đảm cảnh đang phát có nguồn của nó (đang ẩn). Sửa lỗi 22/12:
     * nguồn bị xoá trong OBS (vd xoá cảnh riêng kiểu cũ) thì trước đây phải chờ OBS nối lại mới có lại. Không ném lỗi.
     */
    async syncObs(): Promise<void> {
      const online = new Set(onlinePaths())
      const started = cameras.list().filter((camera) => online.has(camera.path) && !wasOnline.has(camera.path))
      wasOnline = online
      if (started.length > 0 && obsReady()) await cameraObs.ensureAll(started, currentScene(), true)
    },

    /** Tắt hệ thống (Daniel chốt 22/12): xoá hẳn mọi điện thoại, link cũ hết dùng. Nguồn trong OBS: sessionCleanup gỡ. */
    forgetAll(): number {
      const list = cameras.list()
      for (const camera of list) cameras.remove(camera.id)
      everSent.clear()
      control.clear()
      return list.length
    },

    /** POST /api/cameras: thêm nguồn của điện thoại mới (đang ẩn) vào cảnh đang phát. */
    async add(): Promise<CameraView> {
      const camera = cameras.create()
      log.info(`Thêm điện thoại làm camera: ${camera.name}`)
      if (obsReady()) await cameraObs.ensureAll([camera], currentScene())
      const view = views().find((v) => v.id === camera.id)
      if (!view) throw new ServiceError('conflict', 'Chưa thêm được điện thoại. Thử lại.')
      return view
    },
    /** DELETE /api/cameras/:id: link cũ hết dùng được, ngắt hình nó đang gửi, xoá nguồn (và cảnh kiểu cũ) của nó trong OBS. */
    async remove(id: string): Promise<void> {
      const camera = known(id)
      // Đang lên sóng mà xoá thì người xem thấy hình đen.
      if (views().some((v) => v.id === id && v.onAir)) throw new ServiceError('conflict', CAMERA_ON_AIR)
      cameras.remove(id)
      everSent.delete(id)
      control.forget(id)
      // Link đã hết dùng được nên điện thoại không gửi lại được; không ngắt thì điện thoại thêm sau (dùng lại camN) hiện hình máy cũ.
      await sessions.kickPath(camera.path)
      await cameraObs.remove(camera)
      log.info(`Đã xoá ${camera.name}`)
    },

    /** PUT /api/cameras/:id/quality: mức nét tối đa của điện thoại này (null = bỏ giới hạn). Điện thoại tự hạ trong ~1 giây. */
    limit(id: string, max: CameraQuality | null): CameraView {
      const camera = known(id)
      control.limit(id, max)
      log.info(`${camera.name}: ${max ? `giới hạn độ nét ${max}` : 'bỏ giới hạn độ nét'}`)
      return views().find((v) => v.id === id) as CameraView
    },
    /** Nguồn OBS này là điện thoại làm camera thì xoay trong trang /xem-camera (sourceRotation), trả true. */
    rotateSource(sourceName: string, degrees: number): boolean {
      const camera = cameras.list().find((c) => cameraSourceName(c.name) === sourceName)
      if (camera) control.rotate(camera.id, degrees)
      return camera !== undefined
    },
    /** Góc xoay theo đường hình (cam1…cam8) cho trang /xem-camera. */
    rotations: (): Record<string, number> => Object.fromEntries(cameras.list().map((c) => [c.path, control.rotation(c.id)])),

    /** Mở cổng https (chứng chỉ tự ký trong data/tls). Lỗi thì chỉ mất tính năng camera, phần còn lại vẫn chạy. */
    async start(): Promise<void> {
      try {
        const tls = await loadOrCreateCert({ dir: path.join(DATA_DIR, 'tls'), ips: [lanHost()] })
        const routeDeps = {
          cameras: { ...cameras, isPublishing: publishing },
          isOnAir: (id: string) => views().some((v) => v.id === id && v.onAir),
          control,
          limiter: createFailureLimiter({ max: CAMERA_WRONG_PER_MINUTE }),
        }
        server = createCameraHttpsServer({ tls, apiRoutes: [createCameraApiRouter(routeDeps)], rootRoutes: [createCameraWhipRouter(routeDeps)] })
        server.on('error', (error) => log.warn(`Không mở được cổng ${env.HTTPS_PORT} cho điện thoại làm camera: ${error.message}`))
        server.listen(env.HTTPS_PORT, () => log.info(`Điện thoại làm camera: https cổng ${env.HTTPS_PORT}`))
      } catch (error) {
        log.warn(`Chưa bật được tính năng điện thoại làm camera: ${error instanceof Error ? error.message : String(error)}`)
      }
    },
    async stop(): Promise<void> {
      const current = server
      server = null
      if (current) await new Promise<void>((resolve) => current.close(() => resolve()))
    },
  }
}

export type LiveCameras = ReturnType<typeof createLiveCameras>
