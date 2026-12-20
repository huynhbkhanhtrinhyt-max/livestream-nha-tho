// Cài đặt nhập trên trang điều khiển (menu ☰ → Cài đặt), lưu ở data/settings.json (gitignore, không lên GitHub).
// Thứ tự ưu tiên: nhập trên web → file .env (cài kiểu cũ) → mặc định. Stream key KHÔNG bao giờ gửi ra ngoài
// (chỉ 4 ký tự cuối) và không ghi vào log.
import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { z } from 'zod'
import {
  DEFAULT_RESTREAM_SERVER,
  DEFAULT_TICKER_PRESETS,
  MAX_TICKER_PRESETS,
  tickerPresetSchema,
  type ObsPasswordSource,
  type RestreamSetting,
  type RestreamTarget,
  type SettingsPatch,
  type SettingsView,
  type TickerPreset,
} from '../../../shared/protocol'
import type { Env } from '../env'
import { ServiceError } from '../lib/serviceError'

const storedRestreamSchema = z.object({ server: z.string(), key: z.string().nullable() })

/** Nội dung data/settings.json. Trường không có = chưa ai nhập trên web (dùng .env/mặc định). */
export const storedSettingsSchema = z.object({
  restream: z
    .object({ facebook: storedRestreamSchema.optional(), youtube: storedRestreamSchema.optional() })
    .default({}),
  standbyText: z.string().optional(),
  obsPassword: z.string().optional(),
  tickerPresets: z.array(tickerPresetSchema).optional(),
  recordFolder: z.string().optional(),
})
export type StoredSettings = z.infer<typeof storedSettingsSchema>
type StoredRestream = z.infer<typeof storedRestreamSchema>

export type SettingsChange = 'restream' | 'standby' | 'obsPassword' | 'presets' | 'recordFolder'

export interface SettingsDeps {
  initial: StoredSettings
  save: (settings: StoredSettings) => void
  env: Pick<Env, 'FB_RTMP_URL' | 'YT_RTMP_URL' | 'STANDBY_TEXT' | 'OBS_WS_PASSWORD'>
  /** Mật khẩu trong cấu hình OBS trên máy chính (obsConfig.ts). */
  readObsPassword: () => Promise<string | undefined>
  newId?: () => string
}

const TARGETS: RestreamTarget[] = ['facebook', 'youtube']
const keyHint = (key: string) => key.slice(-4)
const joinUrl = (server: string, key: string) => `${server.replace(/\/+$/, '')}/${key}`

/** `rtmp://máy-chủ/live2/<khoá>` → máy chủ + khoá (khoá là đoạn sau dấu "/" cuối). */
export function splitStreamUrl(url: string): StoredRestream {
  const slash = url.lastIndexOf('/')
  if (slash <= url.indexOf('//') + 1) return { server: url, key: null }
  return { server: url.slice(0, slash), key: url.slice(slash + 1) || null }
}

export function createSettingsService({ initial, save, env, readObsPassword, newId = randomUUID }: SettingsDeps) {
  let stored: StoredSettings = initial
  const events = new EventEmitter<{ change: [SettingsChange] }>()
  const envUrl: Record<RestreamTarget, string | undefined> = { facebook: env.FB_RTMP_URL, youtube: env.YT_RTMP_URL }

  /** Cấu hình FB/YT đang dùng: nhập trên web, không có thì lấy từ .env, không có nữa thì máy chủ mặc định + chưa có key. */
  function restream(target: RestreamTarget): StoredRestream & { fromEnv: boolean } {
    const fromWeb = stored.restream[target]
    if (fromWeb) return { ...fromWeb, fromEnv: false }
    const legacy = envUrl[target]
    if (legacy) return { ...splitStreamUrl(legacy), fromEnv: true }
    return { server: DEFAULT_RESTREAM_SERVER[target], key: null, fromEnv: false }
  }

  function commit(next: StoredSettings, change: SettingsChange): void {
    save(next)
    stored = next
    events.emit('change', change)
  }

  async function obsPassword(): Promise<{ value: string | undefined; source: ObsPasswordSource }> {
    if (stored.obsPassword) return { value: stored.obsPassword, source: 'web' }
    if (env.OBS_WS_PASSWORD) return { value: env.OBS_WS_PASSWORD, source: 'env' }
    const fromObs = await readObsPassword()
    return fromObs ? { value: fromObs, source: 'obs' } : { value: undefined, source: 'none' }
  }

  /** null = để trống (ghi tạm rồi hỏi nơi lưu mỗi lần dừng ghi). */
  function setRecordFolder(folder: string | null): void {
    const { recordFolder: _old, ...rest } = stored
    commit(folder === null ? rest : { ...rest, recordFolder: folder }, 'recordFolder')
  }

  const presets = (): TickerPreset[] =>
    stored.tickerPresets ?? DEFAULT_TICKER_PRESETS.map((text, i) => ({ id: `mac-dinh-${i + 1}`, text }))
  const standbyText = (): string => stored.standbyText ?? env.STANDBY_TEXT

  /** Bản cho trang điều khiển: đã che stream key. */
  async function view(): Promise<SettingsView> {
    const setting = (target: RestreamTarget): RestreamSetting => {
      const current = restream(target)
      return { server: current.server, keyHint: current.key ? keyHint(current.key) : null, fromEnv: current.fromEnv }
    }
    return {
      facebook: setting('facebook'),
      youtube: setting('youtube'),
      standbyText: standbyText(),
      obsPassword: (await obsPassword()).source,
      recordFolder: stored.recordFolder ?? '',
    }
  }

  return {
    /** URL đầy đủ để ffmpeg đẩy luồng (có stream key, chỉ dùng trong máy chính). */
    restreamUrl(target: RestreamTarget): string | undefined {
      const current = restream(target)
      return current.key ? joinUrl(current.server, current.key) : undefined
    },
    standbyText,
    /** Nơi lưu bản ghi hình; '' = chưa chọn (ghi tạm rồi hỏi). */
    recordFolder: (): string => stored.recordFolder ?? '',
    setRecordFolder,
    obsPassword: async (): Promise<string | undefined> => (await obsPassword()).value,
    tickerPresets: presets,
    /** GET /api/settings */
    view,

    /** PUT /api/settings: chỉ đổi phần được gửi lên. */
    async update(patch: SettingsPatch): Promise<SettingsView> {
      for (const target of TARGETS) {
        const change = patch[target]
        if (!change || (change.server === undefined && change.key === undefined)) continue
        const current = restream(target)
        const next = { server: change.server ?? current.server, key: change.key === undefined ? current.key : change.key }
        commit({ ...stored, restream: { ...stored.restream, [target]: next } }, 'restream')
      }
      if (patch.standbyText !== undefined) commit({ ...stored, standbyText: patch.standbyText }, 'standby')
      if (patch.obsPassword !== undefined) {
        const { obsPassword: _old, ...rest } = stored
        commit(patch.obsPassword === null ? rest : { ...rest, obsPassword: patch.obsPassword }, 'obsPassword')
      }
      if (patch.recordFolder !== undefined) setRecordFolder(patch.recordFolder)
      return view()
    },

    addTickerPreset(text: string): TickerPreset[] {
      const list = presets()
      if (list.some((preset) => preset.text === text)) throw new ServiceError('conflict', 'Câu này đã có sẵn trong danh sách')
      if (list.length >= MAX_TICKER_PRESETS) {
        throw new ServiceError('conflict', `Đã đủ ${MAX_TICKER_PRESETS} câu có sẵn. Xoá bớt một câu rồi thêm lại.`)
      }
      commit({ ...stored, tickerPresets: [...list, { id: newId(), text }] }, 'presets')
      return presets()
    },

    /** Xoá câu có sẵn. Câu đã bị máy khác xoá trước đó thì thôi (không báo lỗi). */
    removeTickerPreset(id: string): TickerPreset[] {
      const list = presets()
      if (list.some((preset) => preset.id === id)) {
        commit({ ...stored, tickerPresets: list.filter((preset) => preset.id !== id) }, 'presets')
      }
      return presets()
    },

    onChange(listener: (change: SettingsChange) => void): () => void {
      events.on('change', listener)
      return () => events.off('change', listener)
    },
  }
}

export type SettingsService = ReturnType<typeof createSettingsService>
