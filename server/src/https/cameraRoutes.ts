// Route cho điện thoại làm camera (chạy trên cổng https). MediaMTX chỉ nhận hình từ máy chính, nên điện thoại
// gửi WHIP tới đây, server kiểm token rồi chuyển tiếp tới MediaMTX ở 127.0.0.1. Hình/tiếng đi thẳng điện thoại ↔ MediaMTX.
import express, { Router, type Request, type Response } from 'express'
import type { Camera, CameraService } from '../services/cameraService'
import { log } from '../lib/log'

export const CAMERA_NOT_FOUND = 'Link camera không đúng hoặc đã bị xoá. Xin link mới trên máy chính.'
const SESSION_PATTERN = /^[\w-]+$/

export interface CameraRoutesDeps {
  cameras: Pick<CameraService, 'byToken' | 'setPublishing' | 'isPublishing'>
  isOnAir: (cameraId: string) => boolean
  mediamtxWebrtcUrl?: string
  fetch?: typeof fetch
}

/** `Location` của MediaMTX (đường dẫn kết thúc bằng mã phiên) → đường dẫn qua server này. */
export function rewriteLocation(location: string, token: string): string {
  const session = location.split('?')[0].split('/').filter(Boolean).pop() ?? ''
  return `/whip/${token}/${session}`
}

export function createCameraApiRouter({ cameras, isOnAir }: CameraRoutesDeps): Router {
  const router = Router()
  router.get('/camera/:token', (req, res) => {
    const camera = cameras.byToken(req.params.token)
    if (!camera) {
      res.status(404).json({ error: CAMERA_NOT_FOUND })
      return
    }
    res.json({ id: camera.id, name: camera.name, onAir: isOnAir(camera.id), publishing: cameras.isPublishing(camera.id) })
  })
  return router
}

export function createCameraWhipRouter({
  cameras,
  mediamtxWebrtcUrl = 'http://127.0.0.1:8889',
  fetch: doFetch = fetch,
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
      res.status(502).json({ error: 'Máy chủ hình chưa chạy. Nhờ máy chính bấm "BẬT HỆ THỐNG LIVE".' })
    }
  }

  function guarded(session: boolean) {
    return async (req: Request, res: Response) => {
      const camera = cameras.byToken(req.params.token as string)
      if (!camera) {
        res.status(404).json({ error: CAMERA_NOT_FOUND })
        return
      }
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
