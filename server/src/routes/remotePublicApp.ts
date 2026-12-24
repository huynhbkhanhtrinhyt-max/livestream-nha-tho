// Ứng dụng web RIÊNG cho người xem từ xa (chỉ nghe 127.0.0.1, đường hầm cloudflared nối vào đây). Tuyệt đối không gắn route điều
// khiển hay /ws vào đây: mọi yêu cầu từ internet đều đi tới từ 127.0.0.1, nên ở server chính sẽ bị coi là máy chính, khỏi cần PIN.
import { existsSync } from 'node:fs'
import path from 'node:path'
import express, { type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { remoteBeatBodySchema, remoteJoinBodySchema, remoteLeaveBodySchema, type RemoteBeat, type RemoteJoinBody, type RemoteJoined, type RemoteResolution } from '../../../shared/protocol'
import type { FailureLimiter } from '../lib/failureLimiter'
import { log } from '../lib/log'
import { validateBody } from '../middleware/validate'
import type { DirectSessions } from '../services/remote/directSessions'
import type { RemoteViewService } from '../services/remote/remoteViewService'

export const LINK_GONE = 'Link này không còn dùng được. Xin nhà thờ gửi link mới.'
export const WRONG_PASSWORD = 'Sai mật khẩu.'
export const PASSWORD_BLOCKED = 'Nhập sai mật khẩu nhiều lần. Để trống mật khẩu rồi chờ nhà thờ cho vào.'
export const ROOM_FULL = 'Đã đủ người xem. Thử lại sau ít phút.'
const TOO_FAST = 'Bấm quá nhiều lần. Chờ 1 phút rồi thử lại.'
const HLS_FILE = /^[\w-]+\.(m3u8|ts)$/
const HLS_SESSION = /^[\w-]{1,64}$/

/** Đường hình trong mediamtx.yml theo độ nét. `live-aac` = hình OBS gửi nguyên bản + tiếng AAC. */
const HLS_PATH: Record<RemoteResolution, string> = { '480': 'live-xa', '720': 'live-xa-720', '1080': 'live-aac' }

export interface RemotePublicDeps {
  service: Pick<RemoteViewService, 'isCode' | 'viewers' | 'getResolution'>
  checkPassword: (password: string) => boolean
  isOnline: () => boolean
  /** Sai mật khẩu theo từng địa chỉ, và của mọi địa chỉ gộp lại (mật khẩu chính là PIN điều khiển). */
  wrongPerIp: FailureLimiter
  wrongTotal: FailureLimiter
  joins: FailureLimiter
  /** Nối thẳng người xem ↔ máy này (24/12). */
  direct: Pick<DirectSessions, 'open' | 'close'>
  /** Địa chỉ HLS của máy chủ hình, vd http://127.0.0.1:8888 */
  hlsBase: string
  webDistDir: string
  fetchFn?: typeof fetch
}

/** Địa chỉ người xem do Cloudflare ghi (chỉ cloudflared trên máy này mới nối được vào đây nên tin được). */
const visitor = (req: Request) => req.header('cf-connecting-ip') ?? req.socket.remoteAddress ?? 'unknown'

export function createRemotePublicApp(deps: RemotePublicDeps) {
  const { service, checkPassword, isOnline, wrongPerIp, wrongTotal, joins, direct, hlsBase, webDistDir, fetchFn = fetch } = deps
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '4kb' }))
  app.use((_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex')
    res.setHeader('Referrer-Policy', 'no-referrer')
    next()
  })

  const knownCode: RequestHandler = (req, res, next) => {
    if (service.isCode(req.params.code as string)) return next()
    res.status(404).json({ error: LINK_GONE })
  }

  app.post('/api/xem/:code/join', knownCode, validateBody(remoteJoinBodySchema), (req, res) => {
    const { name, device, password } = req.body as RemoteJoinBody
    const ip = visitor(req)
    if (joins.isBlocked(ip)) return void res.status(429).json({ error: TOO_FAST })
    joins.fail(ip)
    const typed = password?.trim() ?? ''
    if (typed) {
      if (wrongPerIp.isBlocked(ip) || wrongTotal.isBlocked('all')) return void res.status(429).json({ error: PASSWORD_BLOCKED })
      if (!checkPassword(typed)) {
        wrongPerIp.fail(ip)
        wrongTotal.fail('all')
        log.warn(`Xem từ xa: "${name}" nhập sai mật khẩu`)
        return void res.status(401).json({ error: WRONG_PASSWORD })
      }
    }
    const joined = service.viewers.join({ name, device, withPassword: Boolean(typed) })
    if (!joined) return void res.status(409).json({ error: ROOM_FULL })
    log.info(`Xem từ xa: ${name} (${device}) ${joined.seat === 'waiting' ? 'xin vào, đang chờ duyệt' : typed ? 'vào bằng mật khẩu' : 'vào xem'}`)
    res.json(joined satisfies RemoteJoined)
  })

  app.post('/api/xem/:code/beat', knownCode, validateBody(remoteBeatBodySchema), (req, res) => {
    const seat = service.viewers.beat(req.body.token as string, req.body.quality ?? null, req.body.route ?? null)
    res.json({ seat, online: isOnline(), resolution: service.getResolution() } satisfies RemoteBeat)
  })

  app.post('/api/xem/:code/leave', knownCode, validateBody(remoteLeaveBodySchema), (req, res) => {
    const name = service.viewers.leave(req.body.token as string)
    if (name) log.info(`Xem từ xa: ${name} tự huỷ tham gia`)
    res.status(204).end()
  })

  // Nối thẳng: chỉ lời mời WebRTC đi qua đường hầm, hình đi thẳng. 404 = chưa phát, 502 = không nối thẳng được (dùng đường dự phòng).
  app.post('/xem-truc-tiep/:token', express.text({ type: 'application/sdp', limit: '64kb' }), async (req, res) => {
    const token = req.params.token as string
    if (!service.viewers.canWatch(token)) return void res.status(403).end()
    if (!isOnline()) return void res.status(404).end()
    if (typeof req.body !== 'string' || !req.body) return void res.status(400).end()
    const opened = await direct.open(token, service.getResolution(), req.body)
    if (!opened) return void res.status(502).end()
    res.status(201).setHeader('Location', `/xem-truc-tiep/${token}/${opened.id}`)
    res.type('application/sdp').send(opened.answer)
  })
  app.delete('/xem-truc-tiep/:token/:session', (req, res) => {
    direct.close(req.params.token, req.params.session)
    res.status(204).end()
  })

  app.get('/xem-hls/:token/:file', async (req, res) => {
    const { token, file } = req.params
    if (!service.viewers.canWatch(token)) return void res.status(403).end()
    if (!HLS_FILE.test(file)) return void res.status(404).end()
    const session = typeof req.query.session === 'string' && HLS_SESSION.test(req.query.session) ? `?session=${req.query.session}` : ''
    try {
      const upstream = await fetchFn(`${hlsBase}/${HLS_PATH[service.getResolution()]}/${file}${session}`, { signal: AbortSignal.timeout(15_000) })
      const body = Buffer.from(await upstream.arrayBuffer())
      res.status(upstream.status)
      res.setHeader('Cache-Control', 'no-store')
      res.type(upstream.headers.get('content-type') ?? 'application/octet-stream')
      res.send(body)
    } catch {
      res.status(502).end()
    }
  })

  app.use(express.static(webDistDir, { index: false }))
  app.get('/xem/:code', (_req, res) => {
    const page = path.join(webDistDir, 'index.html')
    if (!existsSync(page)) return void res.status(503).end()
    res.setHeader('Cache-Control', 'no-cache')
    res.sendFile(page)
  })
  app.use((_req, res) => void res.status(404).type('text/plain; charset=utf-8').send(LINK_GONE))
  app.use((_error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    res.status(400).json({ error: 'Dữ liệu gửi lên không hợp lệ' })
  })
  return app
}
