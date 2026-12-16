import type { Request, Response } from 'express'
import type { LoginOk } from '../../../shared/protocol'
import type { FailureLimiter } from '../lib/failureLimiter'
import { isLocalAddress, requestIp } from '../lib/isLocalRequest'
import type { ControlLock, LoginOutcome } from '../services/controlLock'
import { SESSION_GONE } from '../middleware/requireControl'
import { handle } from './handle'

/** Đăng nhập / cho thoát / đăng xuất trang điều khiển. Body đã được route kiểm bằng zod. */
export function createControlController(lock: ControlLock, limiter: FailureLimiter) {
  function reply(res: Response, outcome: LoginOutcome): void {
    if (outcome.ok) {
      const body: LoginOk = { token: outcome.token, id: outcome.id, isMainPc: outcome.isMainPc }
      res.json(body)
    } else if (outcome.reason === 'pin-required') {
      res.status(401).json({ error: 'Cần nhập mã PIN', code: 'pin-required' })
    } else {
      res.status(401).json({ error: 'Mã PIN không đúng', code: 'wrong-pin' })
    }
  }

  return {
    /** POST /api/control/login {pin?, deviceName} */
    login: handle((req: Request, res: Response) => {
      const ip = requestIp(req)
      if (limiter.isBlocked(ip)) {
        res.status(429).json({ error: 'Nhập sai quá nhiều lần. Chờ 1 phút rồi thử lại.' })
        return
      }
      const { pin, deviceName } = req.body as { pin?: string; deviceName: string }
      const outcome = lock.login({ pin, deviceName, isLocal: isLocalAddress(ip) })
      if (!outcome.ok && outcome.reason === 'wrong-pin') limiter.fail(ip)
      if (outcome.ok) limiter.reset(ip)
      reply(res, outcome)
    }),

    /** POST /api/control/sessions/:id/kick (Bearer + máy chính): cho một máy thoát khỏi điều khiển. */
    kick: handle((_req: Request, res: Response) => {
      const { id } = res.locals.params as { id: string }
      if (id === lock.session(String(res.locals.token))?.id) {
        res.status(400).json({ error: 'Muốn thoát máy này thì bấm Thoát trong menu' })
        return
      }
      lock.kick(id)
      res.status(204).end()
    }),

    /** GET /api/control/session (Bearer): phiên còn dùng được không. */
    session: handle((_req: Request, res: Response) => {
      const info = lock.session(String(res.locals.token))
      if (info) res.json(info)
      else res.status(403).json({ error: SESSION_GONE })
    }),

    /** POST /api/control/logout (Bearer) */
    logout: handle((_req: Request, res: Response) => {
      lock.logout(String(res.locals.token))
      res.status(204).end()
    }),
  }
}

export type ControlController = ReturnType<typeof createControlController>
