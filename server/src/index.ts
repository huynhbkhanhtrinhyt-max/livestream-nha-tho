// Khởi động server: web + API (cổng 80) + WebSocket /ws + MediaMTX, OBS, Internet. Các phần được nối ở liveServer.ts.
// Chạy: npm start (máy nhà thờ) hoặc npm run dev:server (khi phát triển).
import os from 'node:os'
import { EnvError, loadEnv, type Env } from './env'
import { buildLanUrl, pickLanIp } from './lib/lanAddress'
import { log } from './lib/log'
import { createLiveServer } from './liveServer'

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
const live = createLiveServer(env, lanUrl)

live.server.on('error', (error: NodeJS.ErrnoException) => {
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

live.server.listen(env.PORT, () => {
  log.info(`Server đã chạy ở cổng ${env.PORT}`)
  log.info(`Link xem live: ${lanUrl}`)
  if (!lanIp) log.warn('Chưa tìm thấy IP mạng nội bộ (máy chưa cắm dây mạng/wifi?). Máy khác sẽ không vào được.')
  live.start()
})

let stopping = false
async function shutdown(signal: string) {
  if (stopping) return
  stopping = true
  log.info(`Đang tắt server (${signal})…`)
  setTimeout(() => process.exit(0), 4000).unref()
  await live.stop()
  live.server.close(() => process.exit(0))
}
process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
process.on('unhandledRejection', (reason) => log.error('Lỗi chưa xử lý', reason))
