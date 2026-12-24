// Route cho điện thoại làm camera (chạy trên cổng https). MediaMTX chỉ nhận hình từ máy chính, nên điện thoại
// gửi WHIP tới đây, server kiểm token rồi chuyển tiếp tới MediaMTX ở 127.0.0.1. Hình/tiếng đi thẳng điện thoại ↔ MediaMTX.
import express, { Router, type Request, type Response } from 'express'
import { cameraReportSchema } from '../../../shared/protocol'
import type { CameraControl } from '../services/cameraControl'
import type { Camera, CameraService } from '../services/cameraService'
import { createFailureLimiter, type FailureLimiter } from '../lib/failureLimiter'
import { log } from '../lib/log'

export const CAMERA_NOT_FOUND = 'Link camera không đúng hoặc đã bị xoá. Xin link mới trên máy chính.'
export const CAMERA_TOO_MANY = 'Mở sai link quá nhiều lần. Chờ 1 phút rồi quét lại mã QR trên máy chính.'
const SESSION_PATTERN = /^[\w-]+$/
/** Mã link chỉ 6 ký tự: 1 địa chỉ mở sai quá chừng này lần/phút thì tạm chặn (chống đoán mã). */
export const CAMERA_WRONG_PER_MINUTE = 10

export interface CameraRoutesDeps {
  cameras: Pick<CameraService, 'byToken' | 'setPublishing' | 'isPublishing'>
  isOnAir: (cameraId: string) => boolean
  /** Mức nét tối đa người vận hành cho phép + nơi nhận tin điện thoại báo đang gửi mức nào. */
  control: Pick<CameraControl, 'maxQuality' | 'report'>
  mediamtxWebrtcUrl?: string
  fetch?: typeof fetch
  /** Dùng chung cho cả 2 router (liveCameras tạo 1 cái). */
  limiter?: FailureLimiter
}

/** Tìm camera theo mã trong link; sai thì đếm theo địa chỉ, sai nhiều thì 429. Trả null khi đã trả lời lỗi. */
function findCamera(req: Request, res: Response, cameras: CameraRoutesDeps['cameras'], limiter: FailureLimiter): Camera | null {
  const key = req.ip ?? 'unknown'
  if (limiter.isBlocked(key)) {
    res.status(429).json({ error: CAMERA_TOO_MANY })
    return null
  }
  const camera = cameras.byToken(req.params.token as string)
  if (!camera) {
    limiter.fail(key)
    res.status(404).json({ error: CAMERA_NOT_FOUND })
  }
  return camera
}

const defaultLimiter = () => createFailureLimiter({ max: CAMERA_WRONG_PER_MINUTE })

/** `Location` của MediaMTX (đường dẫn kết thúc bằng mã phiên) → đường dẫn qua server này. */
export function rewriteLocation(location: string, token: string): string {
  const session = location.split('?')[0].split('/').filter(Boolean).pop() ?? ''
  return `/whip/${token}/${session}`
}

export function createCameraApiRouter({ cameras, isOnAir, control, limiter = defaultLimiter() }: CameraRoutesDeps): Router {
  const router = Router()
  router.get('/camera/:token', (req, res) => {
    const camera = findCamera(req, res, cameras, limiter)
    if (!camera) return
    const { id, name } = camera
    res.json({ id, name, onAir: isOnAir(id), publishing: cameras.isPublishing(id), maxQuality: control.maxQuality(id) })
  })
  router.post('/camera/:token/status', (req, res) => {
    const camera = findCamera(req, res, cameras, limiter)
    if (!camera) return
    const report = cameraReportSchema.safeParse(req.body)
    if (!report.success) {
      res.status(400).json({ error: 'Dữ liệu gửi lên không hợp lệ' })
      return
    }
    control.report(camera.id, report.data)
    res.status(204).end()
  })
  return router
}

export function createCameraWhipRouter({
  cameras,
  mediamtxWebrtcUrl = 'http://127.0.0.1:8889',
  fetch: doFetch = fetch,
  limiter = defaultLimiter(),
}: CameraRoutesDeps): Router {
  const router = Router()
  const base = mediamtxWebrtcUrl.replace(/\/+$/, '')
  const sdp = express.text({ type: ['application/sdp', 'application/trickle-ice-sdpfrag'], limit: '64kb' })

  async function forward(req: Request, res: Response, camera: Camera, session: string | null) {
    const upstream = `${base}/${camera.path}/whip${session ? `/${session}` : ''}`
    const headers: Record<string, string> = {}
    for (const name of ['content-type', 'if-match']) {
      const value = req.header(name)
      if (value) headers[name] = value
    }
    const hasBody = req.method === 'POST' || req.method === 'PATCH'
    try {
      const response = await doFetch(upstream, {
        method: req.method,
        headers,
        body: hasBody && typeof req.body === 'string' ? req.body : undefined,
      })
      if (response.status === 201 && req.method === 'POST') cameras.setPublishing(camera.id, true)
      if (req.method === 'DELETE') cameras.setPublishing(camera.id, false)
      const location = response.headers.get('location')
      if (location) res.setHeader('Location', rewriteLocation(location, camera.token))
      const type = response.headers.get('content-type')
      if (type) res.type(type)
      res.status(response.status).send(await response.text())
    } catch (error) {
      log.warn(`Chuyển tiếp hình ${camera.path} tới MediaMTX lỗi: ${error instanceof Error ? error.message : String(error)}`)
      res.status(502).json({ error: 'Máy chủ hình chưa chạy. Nhờ máy chính bấm đúp biểu tượng "Live Nhà Thờ".' })
    }
  }

  function guarded(session: boolean) {
    return async (req: Request, res: Response) => {
      const camera = findCamera(req, res, cameras, limiter)
      if (!camera) return
      const id = session ? (req.params.session as string) : null
      if (id !== null && !SESSION_PATTERN.test(id)) {
        res.status(400).json({ error: 'Mã phiên không hợp lệ' })
        return
      }
      await forward(req, res, camera, id)
    }
  }

  router.post('/whip/:token', sdp, guarded(false))
  router.patch('/whip/:token/:session', sdp, guarded(true))
  router.delete('/whip/:token/:session', guarded(true))
  return router
}
