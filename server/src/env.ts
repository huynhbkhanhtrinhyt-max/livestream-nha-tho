// Đọc cấu hình từ .env + biến môi trường, kiểm tra bằng zod. Bí mật (stream key, mật khẩu OBS) chỉ nằm ở .env.
import { existsSync } from 'node:fs'
import { z } from 'zod'
import { ENV_FILE } from './config'

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(80),
  /** Cổng https cho điện thoại làm camera (chứng chỉ tự ký). */
  HTTPS_PORT: z.coerce.number().int().min(1).max(65535).default(8443),
  /** Trống = dùng PIN mặc định (hash trong config.ts). */
  CONTROL_PIN: z.string().regex(/^\d{4,8}$/, 'phải là 4–8 chữ số').optional(),
  /** start-all.ps1 tự đặt lúc khởi động; trống thì server tự tìm IP mạng nội bộ. */
  LAN_IP: z.ipv4({ error: 'phải là địa chỉ IPv4, vd 192.168.1.10' }).optional(),
  STANDBY_TEXT: z.string().max(200).default('Chương trình sắp bắt đầu'),
  MEDIAMTX_API: z.url().default('http://127.0.0.1:9997'),
  RESTREAM_SOURCE: z.string().default('rtsp://127.0.0.1:8554/live-aac'),
  OBS_WS_URL: z.string().default('ws://127.0.0.1:4455'),
  OBS_WS_PASSWORD: z.string().optional(),
  OBS_PATH: z.string().default('C:\\Program Files\\obs-studio\\bin\\64bit\\obs64.exe'),
  FB_RTMP_URL: z.string().optional(),
  YT_RTMP_URL: z.string().optional(),
})

export type Env = z.infer<typeof envSchema>

/** Cấu hình sai: `problems` là các dòng tiếng Việt để in ra cho người cài đặt. */
export class EnvError extends Error {
  constructor(readonly problems: string[]) {
    super(`Cấu hình .env sai:\n${problems.map((p) => `  - ${p}`).join('\n')}`)
    this.name = 'EnvError'
  }
}

/** Kiểm tra biến môi trường. Giá trị trống (vd "LAN_IP=") coi như không đặt. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const cleaned: Record<string, string> = {}
  for (const key of Object.keys(envSchema.shape)) {
    const value = source[key]?.trim()
    if (value) cleaned[key] = value
  }
  const result = envSchema.safeParse(cleaned)
  if (!result.success) {
    throw new EnvError(result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`))
  }
  return result.data
}

/**
 * Nạp .env ở thư mục gốc (nếu có) rồi kiểm tra. `process.loadEnvFile` KHÔNG ghi đè biến đã đặt sẵn
 * (vd LAN_IP do start-all.ps1 đặt) và bỏ chú thích `# ...` cuối dòng (đã thử với .env.example).
 */
export function loadEnv(): Env {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE)
  return parseEnv(process.env)
}
