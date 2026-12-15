// Khởi động server: web + API (cổng 80) + WebSocket /ws + hỏi MediaMTX định kỳ.
// Chạy: npm start (máy nhà thờ) hoặc npm run dev:server (khi phát triển).
import { createServer } from 'node:http'
import os from 'node:os'
import { createApp } from './app'
import { createStatusController } from './controllers/statusController'
import { EnvError, loadEnv, type Env } from './env'
import { buildLanUrl, pickLanIp } from './lib/lanAddress'
import { log } from './lib/log'
import { createDashboardService } from './services/dashboardService'
import { createMediamtxService } from './services/mediamtxService'
import { createPresenceService } from './services/presenceService'
import { createStatusService } from './services/statusService'
import { createHub } from './ws/hub'

function readEnvOrExit(): Env {
  try {
    return loadEnv()
  } catch (error) {
    if (error instanceof EnvError) {
      log.error(`${error.message}\nSửa file .env ở thư mục LiveStream rồi chạy lại.`)
      process.exit(1)
    }
    throw error
  }
}

const env = readEnvOrExit()
const lanIp = env.LAN_IP ?? pickLanIp(os.networkInterfaces())
const lanUrl = buildLanUrl(lanIp, env.PORT)

const mediamtx = createMediamtxService({ apiUrl: env.MEDIAMTX_API })
const presence = createPresenceService()
const status = createStatusService({ mediamtx, standbyText: env.STANDBY_TEXT })
const dashboard = createDashboardService({
  lanUrl,
  mediamtx,
  presence,
  restreamConfigured: { facebook: Boolean(env.FB_RTMP_URL), youtube: Boolean(env.YT_RTMP_URL) },
})

const server = createServer(createApp({ statusController: createStatusController(status) }))
const hub = createHub(server, {
  presence,
  getViewerState: status.getViewerState,
  buildDashboard: dashboard.build,
  verifyControlToken: () => false, // T7: controlLock.verify (trang điều khiển thật nối được từ T7)
})

mediamtx.onOnline((online) => {
  hub.broadcastViewers({ type: 'stream:status', online })
  log.info(online ? 'Có hình: TV các tầng bắt đầu phát' : 'Mất hình: TV chuyển về màn hình chờ')
})
mediamtx.onChange((next, previous) => {
  if (next.mediamtxUp !== previous.mediamtxUp) {
    if (next.mediamtxUp) log.info('Đã nối được MediaMTX')
    else log.warn('Không nối được MediaMTX (đã bật chưa?). TV sẽ không xem được.')
  }
  hub.pushDashboard()
})

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE' || error.code === 'EACCES') {
    log.error(
      `Cổng ${env.PORT} đang bị chương trình khác dùng.\n` +
        'Mở file .env ở thư mục LiveStream, thêm dòng PORT=3000 rồi chạy lại.',
    )
  } else {
    log.error('Không bật được server', error)
  }
  process.exit(1)
})

server.listen(env.PORT, () => {
  log.info(`Server đã chạy ở cổng ${env.PORT}`)
  log.info(`Link xem live: ${lanUrl}`)
  if (!lanIp) log.warn('Chưa tìm thấy IP mạng nội bộ (máy chưa cắm dây mạng/wifi?). Máy khác sẽ không vào được.')
  mediamtx.start()
})

function shutdown(signal: string) {
  log.info(`Đang tắt server (${signal})…`)
  mediamtx.stop()
  hub.close()
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 2000).unref()
}
process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('unhandledRejection', (reason) => log.error('Lỗi chưa xử lý', reason))
