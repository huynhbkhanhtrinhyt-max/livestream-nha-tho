// Link xem live từ xa (Daniel chốt 24/12): mở 1 server nội bộ riêng chỉ có hình live rồi cho cloudflared nối vào. Người vận
// hành chọn độ nét 480p / 720p / 1080p cho mọi người ở xa (~1,1 / 2,2 / 3,7 Mbps tải lên mỗi người). Hình đi thẳng người xem ↔ máy
// này (tối 24/12, trễ thấp); máy nào không nối thẳng được thì xem HLS qua đường hầm.
import { timingSafeEqual } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { DEFAULT_PIN_SHA256, ROOT_DIR, WEB_DIST_DIR } from './config'
import type { Env } from './env'
import { createFailureLimiter } from './lib/failureLimiter'
import { createRemotePublicApp } from './routes/remotePublicApp'
import { sha256Hex } from './services/controlLock'
import { createDirectServer } from './services/remote/directServer'
import { createDirectSessions } from './services/remote/directSessions'
import { createRemoteViewService } from './services/remote/remoteViewService'
import { ensureCloudflared, openTunnel } from './services/remote/tunnel'

const TEN_MINUTES = 10 * 60_000
const HLS_BASE = 'http://127.0.0.1:8888'

export interface LiveRemoteDeps {
  env: Pick<Env, 'CONTROL_PIN'>
  isOnline: () => boolean
  onChange: () => void
  /** Thử nghiệm với máy chủ hình / bản web khác. */
  hlsBase?: string
  webDistDir?: string
}

export function createLiveRemote({ env, isOnline, onChange, hlsBase = HLS_BASE, webDistDir = WEB_DIST_DIR }: LiveRemoteDeps) {
  // Mật khẩu vào thẳng = PIN điều khiển (Daniel chốt 24/12).
  const pinHash = Buffer.from(env.CONTROL_PIN ? sha256Hex(env.CONTROL_PIN) : DEFAULT_PIN_SHA256, 'hex')
  let server: Server | null = null
  const directServer = createDirectServer(path.join(ROOT_DIR, 'mediamtx'))

  /** Cổng tự chọn, chỉ máy này nối được: không phải mở tường lửa. */
  async function listen(): Promise<number> {
    if (!server) {
      const created = createServer(app)
      await new Promise<void>((resolve, reject) => {
        created.once('error', reject)
        created.listen(0, '127.0.0.1', resolve)
      })
      server = created
    }
    return (server.address() as AddressInfo).port
  }

  const direct = createDirectSessions({ base: directServer.ensure, isWatching: (token) => service.viewers.isWatching(token) })
  const service = createRemoteViewService({
    onChange() {
      direct.sweep()
      onChange()
    },
    async open(onNote, onClosed) {
      const exe = await ensureCloudflared(path.join(ROOT_DIR, 'cloudflared'), () => onNote('Lần đầu: đang tải phần mở link (56 MB)…'))
      onNote('Đang mở link, chờ khoảng 1 phút…')
      const tunnel = await openTunnel(exe, await listen(), () => {
        directServer.stop()
        onClosed()
      })
      void directServer.ensure()
      return {
        address: tunnel.address,
        close() {
          tunnel.close()
          directServer.stop()
        },
      }
    },
  })
  const app = createRemotePublicApp({
    service,
    isOnline,
    checkPassword: (password) => timingSafeEqual(Buffer.from(sha256Hex(password), 'hex'), pinHash),
    wrongPerIp: createFailureLimiter({ max: 5, windowMs: TEN_MINUTES }),
    wrongTotal: createFailureLimiter({ max: 15, windowMs: TEN_MINUTES }),
    // Nhiều người dùng chung 1 địa chỉ (mạng 4G, wifi gia đình): đừng chặn nhầm lúc cả nhóm vào cùng lúc.
    joins: createFailureLimiter({ max: 60 }),
    direct,
    hlsBase,
    webDistDir,
  })

  return {
    service,
    stop(): void {
      service.stop()
      directServer.stop()
      server?.close()
      server = null
    },
  }
}

export type LiveRemote = ReturnType<typeof createLiveRemote>
