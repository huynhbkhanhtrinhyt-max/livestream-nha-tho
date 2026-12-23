// Mọi API điều khiển phải đi qua đây: kiểm token phiên điều khiển (Bearer) và gia hạn phiên.
import type { RequestHandler } from 'express'
import { isLocalRequest } from '../lib/isLocalRequest'
import type { ControlLock } from '../services/controlLock'

export const SESSION_GONE = 'Phiên điều khiển đã hết. Bấm F5 (điện thoại: kéo màn hình xuống) để vào lại.'

export function bearerToken(header: string | undefined): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(header ?? '')
  return match ? match[1] : null
}

export function createRequireControl(lock: Pick<ControlLock, 'touch'>): RequestHandler {
  return (req, res, next) => {
    const token = bearerToken(req.get('authorization'))
    if (!token || !lock.touch(token)) {
      res.status(403).json({ error: SESSION_GONE })
      return
    }
    res.locals.token = token
    next()
  }
}

/** Chỉ máy chính (máy chạy server) được làm: cho máy khác thoát, tắt hệ thống. */
export const requireMainPc: RequestHandler = (req, res, next) => {
  if (!isLocalRequest(req)) {
    res.status(403).json({ error: 'Chỉ máy chính mới làm được việc này' })
    return
  }
  next()
}
