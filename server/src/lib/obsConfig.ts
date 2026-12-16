// Tự đọc mật khẩu OBS WebSocket từ cấu hình của chính OBS trên máy chính, để không ai phải gõ mật khẩu.
// Tên khoá đã kiểm với OBS 33 (obs-websocket 5.7): server_enabled, server_port, auth_required, server_password.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'

const obsWebsocketConfigSchema = z.object({
  auth_required: z.boolean().optional(),
  server_password: z.string().optional(),
})

export function obsWebsocketConfigPath(appData = process.env.APPDATA ?? ''): string {
  return path.join(appData, 'obs-studio', 'plugin_config', 'obs-websocket', 'config.json')
}

/** Mật khẩu OBS đang dùng; OBS không bật mật khẩu, chưa có file hoặc file lạ → undefined. */
export async function readObsPassword(file = obsWebsocketConfigPath()): Promise<string | undefined> {
  try {
    const parsed = obsWebsocketConfigSchema.safeParse(JSON.parse(await readFile(file, 'utf8')))
    if (!parsed.success || parsed.data.auth_required === false) return undefined
    return parsed.data.server_password || undefined
  } catch {
    return undefined
  }
}
