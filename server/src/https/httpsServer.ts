// Cổng https (mặc định 8443) cho điện thoại làm camera: phục vụ trang /camera/<token> và nhận WHIP chuyển tiếp.
import { createServer, type Server } from 'node:https'
import type { Router } from 'express'
import { createApp } from '../app'
import type { TlsFiles } from './tlsCert'

export interface CameraHttpsDeps {
  tls: TlsFiles
  /** Các router gắn dưới /api (vd GET /api/camera/:token). */
  apiRoutes: Router[]
  /** Các router ở gốc (vd /whip/:token). */
  rootRoutes: Router[]
  webDistDir?: string
}

/** Tạo server https (chưa listen). Nơi gọi tự listen và bắt lỗi cổng bận. */
export function createCameraHttpsServer({ tls, apiRoutes, rootRoutes, webDistDir }: CameraHttpsDeps): Server {
  const app = createApp({ apiRoutes, rootRoutes, webDistDir })
  return createServer({ key: tls.key, cert: tls.cert }, app)
}
