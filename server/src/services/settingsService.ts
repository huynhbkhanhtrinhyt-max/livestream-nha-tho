// Cài đặt nhập trên trang điều khiển (menu ☰ → Cài đặt), lưu ở data/settings.json (gitignore, không lên GitHub).
// Thứ tự ưu tiên: nhập trên web → file .env (cài kiểu cũ) → mặc định. Stream key KHÔNG bao giờ gửi ra ngoài
// (chỉ 4 ký tự cuối) và không ghi vào log.
import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { z } from 'zod'
import {
  DEFAULT_RESTREAM_SERVER,
  DEFAULT_STANDBY_LOOK,
  DEFAULT_TICKER_PRESETS,
  MAX_TICKER_PRESETS,
  slideStyleSchema,
  standbyLookSchema,
  tickerPresetSchema,
  transitionKindSchema,
  type MachinePower,
  type ObsPasswordSource,
  type RestreamSetting,
  type RestreamTarget,
  type SettingsPatch,
  type SettingsView,
  type SlideStyle,
  type StandbyLook,
  type TickerPreset,
  type TransitionKind,
} from '../../../shared/protocol'
import type { Env } from '../env'
import { ServiceError } from '../lib/serviceError'

const storedRestreamSchema = z.object({ server: z.string(), key: z.string().nullable() })

/** Nội dung data/settings.json. Trường không có = chưa ai nhập trên web (dùng .env/mặc định). */
export const storedSettingsSchema = z.object({
  restream: z
    .object({ facebook: storedRestreamSchema.optional(), youtube: storedRestreamSchema.optional() })
    .default({}),
  /** Dòng phụ màn chờ nhập bằng bản cũ (trước hộp "Sửa màn chờ"). */
  standbyText: z.string().optional(),
  /** Hỏng thì về mặc định, không được kéo theo mất stream key. */
  standby: standbyLookSchema.optional().catch(undefined),
  obsPassword: z.string().optional(),
  tickerPresets: z.array(tickerPresetSchema).optional(),
  transition: transitionKindSchema.optional(),
  /** Script bật hệ thống đọc thẳng trường này (Test-AutoOpenObs trong scripts/lib/mo-obs.ps1). */
  autoOpenObs: z.boolean().optional(),
  lightVideos: z.boolean().optional(),
  slideStyle: slideStyleSchema.optional(),
})
export type StoredSettings = z.infer<typeof storedSettingsSchema>
type StoredRestream = z.infer<typeof storedRestreamSchema>

export type SettingsChange = 'restream' | 'standby' | 'obsPassword' | 'presets' | 'transition' | 'autoOpenObs' | 'lightVideos' | 'slideStyle'

export interface SettingsDeps {
  initial: StoredSettings
  save: (settings: StoredSettings) => void
  env: Pick<Env, 'FB_RTMP_URL' | 'YT_RTMP_URL' | 'STANDBY_TEXT' | 'OBS_WS_PASSWORD'>
  /** Mật khẩu trong cấu hình OBS trên máy chính (obsConfig.ts). */
  readObsPassword: () => Promise<string | undefined>
  /** Cấu hình máy chính (machinePower.ts), hiện trong Cài đặt. */
  getMachine?: () => MachinePower | null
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

export function createSettingsService({ initial, save, env, readObsPassword, getMachine = () => null, newId = randomUUID }: SettingsDeps) {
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

  const presets = (): TickerPreset[] =>
    stored.tickerPresets ?? DEFAULT_TICKER_PRESETS.map((text, i) => ({ id: `mac-dinh-${i + 1}`, text }))
  /** Kiểu chuyển hình khi đổi cảnh / đổi nguồn: mặc định mờ dần (Daniel chốt 22/12). */
  const transition = (): TransitionKind => stored.transition ?? 'fade'
  /** Bật phần mềm là mở OBS luôn (Daniel chốt 29/12: mặc định Bật để thấy lỗi camera, tiếng trước giờ lễ). */
  const autoOpenObs = (): boolean => stored.autoOpenObs ?? true
  /** Tự giảm video nặng (Daniel yêu cầu nút bật / tắt 31/12): mặc định Bật. */
  const lightVideos = (): boolean => stored.lightVideos ?? true
  /** Cách chiếu PowerPoint (Daniel chốt 1/1/2027): mặc định theo sức máy. */
  const slideStyle = (): SlideStyle => stored.slideStyle ?? 'light'
  /** Màn chờ TV: hộp "Sửa màn chờ" → dòng phụ nhập bản cũ / .env → mặc định. */
  const standby = (): StandbyLook =>
    stored.standby ?? { ...DEFAULT_STANDBY_LOOK, text: { show: true, text: stored.standbyText ?? env.STANDBY_TEXT } }

  /** Bản cho trang điều khiển: đã che stream key. */
  async function view(): Promise<SettingsView> {
    const setting = (target: RestreamTarget): RestreamSetting => {
      const current = restream(target)
      return { server: current.server, keyHint: current.key ? keyHint(current.key) : null, fromEnv: current.fromEnv }
    }
    return {
      facebook: setting('facebook'),
      youtube: setting('youtube'),
      obsPassword: (await obsPassword()).source,
      transition: transition(),
      autoOpenObs: autoOpenObs(),
      lightVideos: lightVideos(),
      slideStyle: slideStyle(),
      machine: getMachine(),
    }
  }

  return {
    /** URL đầy đủ để ffmpeg đẩy luồng (có stream key, chỉ dùng trong máy chính). */
    restreamUrl(target: RestreamTarget): string | undefined {
      const current = restream(target)
      return current.key ? joinUrl(current.server, current.key) : undefined
    },
    standby,
    transition,
    autoOpenObs,
    lightVideos,
    slideStyle,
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
      if (patch.standby !== undefined) commit({ ...stored, standby: patch.standby }, 'standby')
      if (patch.transition !== undefined) commit({ ...stored, transition: patch.transition }, 'transition')
      if (patch.autoOpenObs !== undefined) commit({ ...stored, autoOpenObs: patch.autoOpenObs }, 'autoOpenObs')
      if (patch.lightVideos !== undefined && patch.lightVideos !== lightVideos()) commit({ ...stored, lightVideos: patch.lightVideos }, 'lightVideos')
      if (patch.slideStyle !== undefined) commit({ ...stored, slideStyle: patch.slideStyle }, 'slideStyle')
      if (patch.obsPassword !== undefined) {
        const { obsPassword: _old, ...rest } = stored
        commit(patch.obsPassword === null ? rest : { ...rest, obsPassword: patch.obsPassword }, 'obsPassword')
      }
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
