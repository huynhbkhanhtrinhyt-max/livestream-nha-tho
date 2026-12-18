// Phòng phát (Daniel chốt 18/12): bàn âm thanh (mức tiếng, kéo âm lượng, tắt tiếng từng nguồn), kiểu chuyển cảnh
// mờ / cắt, ảnh nhỏ từng cảnh. Mọi thứ đi qua OBS WebSocket: OBS vẫn là máy ghép hình + mã hoá.
// Gắn sự kiện vào mỗi client OBS lúc tạo (`attach`), nên không phải sửa obsService.
import { EventEmitter } from 'node:events'
import { z } from 'zod'
import { mulToDb, type AudioLevel, type AudioPatch, type CameraView, type StudioState, type TransitionKind } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import type { ObsClient } from './obsClient'
import { LYRICS_INPUT_NAME } from './obsOverlay'

const FADE_MS = 300
/** Ảnh nhỏ: rộng 320 điểm ảnh, lấy lại tối đa 1 lần/0,9 giây dù nhiều trang cùng xem. */
const THUMB_WIDTH = 320
const THUMB_CACHE_MS = 900
const TRANSITION_KIND: Record<TransitionKind, string> = { fade: 'fade_transition', cut: 'cut_transition' }

const inputListSchema = z.object({ inputs: z.array(z.object({ inputName: z.string() })) })
const volumeSchema = z.object({ inputVolumeDb: z.number() })
const muteSchema = z.object({ inputMuted: z.boolean() })
const transitionListSchema = z.object({
  currentSceneTransitionKind: z.string().nullish(),
  transitions: z.array(z.object({ transitionName: z.string(), transitionKind: z.string() })),
})
const metersSchema = z.object({
  inputs: z.array(z.object({ inputName: z.string(), inputLevelsMul: z.array(z.array(z.number())) })),
})
const screenshotSchema = z.object({ imageData: z.string() })
const nameEvent = z.object({ inputName: z.string() })

export interface StudioServiceDeps {
  /** obsService.request: OBS chưa nối thì ném ServiceError 503. */
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  /** Điện thoại làm camera (cameraService), ghép vào StudioState. */
  getCameras?: () => CameraView[]
  now?: () => number
}

/** Phần do OBS quyết định (bàn âm thanh + chuyển cảnh). */
type Mixer = Omit<StudioState, 'cameras'>

/** Nguồn tiếng hiện trên bàn: bỏ lớp trình chiếu và nguồn phụ tên bắt đầu bằng "_". */
const shownOnMixer = (name: string) => name !== LYRICS_INPUT_NAME && !name.startsWith('_')

/** OBS gửi mức tiếng ~20 lần/giây; quá chừng này không có số mới thì coi nguồn đó mất tín hiệu. */
export const LEVEL_STALE_MS = 2_000

/** Mức tiếng từ sự kiện InputVolumeMeters: mỗi kênh [trung bình, đỉnh, đỉnh trước thanh kéo] (hệ số 0..1). */
export function levelFromMeters(name: string, channels: number[][]): AudioLevel {
  const level = Math.max(0, ...channels.map((c) => c[0] ?? 0))
  const peak = Math.max(0, ...channels.map((c) => c[1] ?? 0))
  return { name, levelDb: mulToDb(level), peakDb: mulToDb(peak) }
}

export function createStudioService({ request, getCameras = () => [], now = Date.now }: StudioServiceDeps) {
  const events = new EventEmitter<{ change: [] }>()
  let state: Mixer = { audio: [], transition: null }
  /** Mức tiếng mới nhất + lúc nhận. Nguồn rút dây / mất thiết bị thì OBS thôi gửi: quá LEVEL_STALE_MS thì bỏ. */
  const levels = new Map<string, { level: AudioLevel; at: number }>()
  let thumbs: { at: number; data: Record<string, string> } = { at: -Infinity, data: {} }

  function set(next: Mixer): void {
    if (JSON.stringify(next) === JSON.stringify(state)) return
    state = next
    events.emit('change')
  }
  const getState = (): StudioState => ({ ...state, cameras: getCameras() })
  const patchAudio = (name: string, patch: Partial<StudioState['audio'][number]>) =>
    set({ ...state, audio: state.audio.map((a) => (a.name === name ? { ...a, ...patch } : a)) })

  /** Đọc lại danh sách nguồn tiếng + kiểu chuyển cảnh (OBS vừa nối, hoặc thêm/bớt nguồn). */
  async function refresh(): Promise<void> {
    try {
      const { inputs } = inputListSchema.parse(await request('GetInputList'))
      const audio: StudioState['audio'] = []
      for (const { inputName } of inputs.filter((i) => shownOnMixer(i.inputName))) {
        try {
          const { inputVolumeDb } = volumeSchema.parse(await request('GetInputVolume', { inputName }))
          const { inputMuted } = muteSchema.parse(await request('GetInputMute', { inputName }))
          audio.push({ name: inputName, volumeDb: Math.round(inputVolumeDb * 10) / 10, muted: inputMuted })
        } catch {
          // Nguồn không có tiếng (camera, ảnh, trang web): không lên bàn âm thanh
        }
      }
      const list = transitionListSchema.parse(await request('GetSceneTransitionList'))
      const kind = list.currentSceneTransitionKind
      const transition = kind === 'fade_transition' ? 'fade' : kind === 'cut_transition' ? 'cut' : null
      set({ audio, transition })
    } catch (error) {
      log.warn(`Chưa đọc được bàn âm thanh OBS: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  async function obsCall(requestType: string, data: Record<string, unknown>): Promise<void> {
    try {
      await request(requestType, data)
    } catch (error) {
      if (error instanceof ServiceError) throw error
      throw new ServiceError('conflict', 'OBS không làm theo lệnh. Thử lại sau vài giây.')
    }
  }

  return {
    /** Gắn sự kiện vào client OBS vừa tạo (liveServices bọc createObsClient). */
    attach(client: ObsClient): void {
      client.on('InputVolumeMeters', (data) => {
        const parsed = metersSchema.safeParse(data)
        if (!parsed.success) return
        for (const { inputName, inputLevelsMul } of parsed.data.inputs) {
          if (inputLevelsMul.length === 0) continue // nguồn không còn kênh tiếng nào (mất thiết bị)
          levels.set(inputName, { level: levelFromMeters(inputName, inputLevelsMul), at: now() })
        }
      })
      client.on('InputVolumeChanged', (data) => {
        const parsed = nameEvent.extend(volumeSchema.shape).safeParse(data)
        if (parsed.success) patchAudio(parsed.data.inputName, { volumeDb: Math.round(parsed.data.inputVolumeDb * 10) / 10 })
      })
      client.on('InputMuteStateChanged', (data) => {
        const parsed = nameEvent.extend(muteSchema.shape).safeParse(data)
        if (parsed.success) patchAudio(parsed.data.inputName, { muted: parsed.data.inputMuted })
      })
      for (const event of ['InputCreated', 'InputRemoved', 'InputNameChanged', 'CurrentSceneTransitionChanged']) {
        client.on(event, () => void refresh())
      }
    },
    refresh,
    /** OBS mất nối: bàn âm thanh trống. */
    markDisconnected(): void {
      levels.clear()
      set({ audio: [], transition: null })
    },
    getState,
    /** Mức tiếng mới nhất của các nguồn đang có trên bàn. */
    levels: (): AudioLevel[] =>
      state.audio.flatMap((a) => {
        const entry = levels.get(a.name)
        return entry && now() - entry.at <= LEVEL_STALE_MS ? [entry.level] : []
      }),

    async setAudio(name: string, patch: AudioPatch): Promise<StudioState> {
      if (!state.audio.some((a) => a.name === name)) throw new ServiceError('bad-request', 'Không có nguồn tiếng này trong OBS')
      if (patch.volumeDb !== undefined) await obsCall('SetInputVolume', { inputName: name, inputVolumeDb: patch.volumeDb })
      if (patch.muted !== undefined) await obsCall('SetInputMute', { inputName: name, inputMuted: patch.muted })
      patchAudio(name, patch)
      return getState()
    },
    async setTransition(kind: TransitionKind): Promise<StudioState> {
      const list = transitionListSchema.parse(await request('GetSceneTransitionList'))
      const found = list.transitions.find((t) => t.transitionKind === TRANSITION_KIND[kind])
      if (!found) throw new ServiceError('conflict', 'OBS chưa có kiểu chuyển cảnh này (Fade / Cut). Nhờ người kỹ thuật thêm trong OBS.')
      await obsCall('SetCurrentSceneTransition', { transitionName: found.transitionName })
      if (kind === 'fade') await obsCall('SetCurrentSceneTransitionDuration', { transitionDuration: FADE_MS })
      set({ ...state, transition: kind })
      return getState()
    },

    /** Ảnh nhỏ JPEG (data URL) của từng cảnh; cảnh nào OBS lỗi thì bỏ qua. */
    async thumbnails(scenes: string[]): Promise<Record<string, string>> {
      if (now() - thumbs.at < THUMB_CACHE_MS) return thumbs.data
      const data: Record<string, string> = {}
      for (const sourceName of scenes) {
        try {
          const shot = screenshotSchema.parse(
            await request('GetSourceScreenshot', { sourceName, imageFormat: 'jpg', imageWidth: THUMB_WIDTH, imageCompressionQuality: 60 }),
          )
          data[sourceName] = shot.imageData
        } catch {
          // Cảnh vừa bị xoá / OBS bận: lần sau lấy lại
        }
      }
      thumbs = { at: now(), data }
      return data
    },

    onChange(listener: () => void): () => void {
      events.on('change', listener)
      return () => events.off('change', listener)
    },
  }
}

export type StudioService = ReturnType<typeof createStudioService>
