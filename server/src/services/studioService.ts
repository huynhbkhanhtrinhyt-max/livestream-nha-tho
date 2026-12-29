// Bàn âm thanh (mức tiếng, kéo âm lượng, tắt tiếng từng nguồn) và kiểu chuyển cảnh mờ / cắt (Daniel chốt 18/12; từ 22/12
// nằm trong nút loa + dòng Chuyển cảnh của khung Xem live, tab Phòng phát đã bỏ). Mọi thứ đi qua OBS WebSocket: OBS vẫn là
// máy ghép hình + mã hoá. Gắn sự kiện vào mỗi client OBS lúc tạo (`attach`), nên không phải sửa obsService.
import { EventEmitter } from 'node:events'
import { z } from 'zod'
import { mulToDb, type AudioLevel, type AudioPatch, type CameraView, type StudioAudio, type StudioState, type TransitionKind } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import type { ObsClient } from './obsClient'
import { LYRICS_INPUT_NAME } from './obsOverlay'
import { FADE_MS } from './sourceFade'

const TRANSITION_KIND: Record<TransitionKind, string> = { fade: 'fade_transition', cut: 'cut_transition' }

const inputListSchema = z.object({ inputs: z.array(z.object({ inputName: z.string() })) })
const volumeSchema = z.object({ inputVolumeDb: z.number() })
const muteSchema = z.object({ inputMuted: z.boolean() })
const transitionListSchema = z.object({
  transitions: z.array(z.object({ transitionName: z.string(), transitionKind: z.string() })),
})
const metersSchema = z.object({
  inputs: z.array(z.object({ inputName: z.string(), inputLevelsMul: z.array(z.array(z.number())) })),
})
const nameEvent = z.object({ inputName: z.string() })

export interface StudioServiceDeps {
  /** obsService.request: OBS chưa nối thì ném ServiceError 503. */
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  /** Điện thoại làm camera (cameraService), ghép vào StudioState. */
  getCameras?: () => CameraView[]
  /** Chưa mở OBS: tiếng của video đã để sẵn (mediaService), nút loa trên hàng nguồn vẫn chỉnh được (29/12). */
  prepared?: { list: () => StudioAudio[]; set: (name: string, patch: AudioPatch) => void }
  now?: () => number
}

/** Phần do OBS quyết định (bàn âm thanh). */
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

const NOTHING_PREPARED = { list: () => [], set: () => {} }

export function createStudioService({ request, getCameras = () => [], prepared = NOTHING_PREPARED, now = Date.now }: StudioServiceDeps) {
  const events = new EventEmitter<{ change: [] }>()
  let state: Mixer = { audio: [] }
  /** Mức tiếng mới nhất + lúc nhận. Nguồn rút dây / mất thiết bị thì OBS thôi gửi: quá LEVEL_STALE_MS thì bỏ. */
  const levels = new Map<string, { level: AudioLevel; at: number }>()

  function set(next: Mixer): void {
    if (JSON.stringify(next) === JSON.stringify(state)) return
    state = next
    events.emit('change')
  }
  const audioNow = () => (state.audio.length > 0 ? state.audio : prepared.list())
  const getState = (): StudioState => ({ audio: audioNow(), cameras: getCameras() })
  /** Thay đổi tới giữa lúc đang đọc lại danh sách: số vừa đọc có thể đã cũ (vd nguồn mới thêm được tắt tiếng ngay sau đó), phải áp lên sau. */
  const reading = new Set<Map<string, Partial<StudioAudio>>>()
  function patchAudio(name: string, patch: Partial<StudioAudio>): void {
    for (const late of reading) late.set(name, { ...late.get(name), ...patch })
    set({ ...state, audio: state.audio.map((a) => (a.name === name ? { ...a, ...patch } : a)) })
  }

  /** Đọc lại danh sách nguồn tiếng (OBS vừa nối, hoặc thêm/bớt nguồn). */
  async function refresh(): Promise<void> {
    const late = new Map<string, Partial<StudioAudio>>()
    reading.add(late)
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
      set({ audio: audio.map((a) => ({ ...a, ...late.get(a.name) })) })
    } catch (error) {
      log.warn(`Chưa đọc được bàn âm thanh OBS: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      reading.delete(late)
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
      for (const event of ['InputCreated', 'InputRemoved', 'InputNameChanged']) {
        client.on(event, () => void refresh())
      }
    },
    refresh,
    /** OBS mất nối: bàn âm thanh trống. */
    markDisconnected(): void {
      levels.clear()
      set({ audio: [] })
    },
    getState,
    /** Mức tiếng mới nhất của các nguồn đang có trên bàn. */
    levels: (): AudioLevel[] =>
      state.audio.flatMap((a) => {
        const entry = levels.get(a.name)
        return entry && now() - entry.at <= LEVEL_STALE_MS ? [entry.level] : []
      }),

    async setAudio(name: string, patch: AudioPatch): Promise<StudioState> {
      if (state.audio.length === 0 && prepared.list().some((a) => a.name === name)) {
        prepared.set(name, patch)
        return getState()
      }
      if (!state.audio.some((a) => a.name === name)) throw new ServiceError('bad-request', 'Không có nguồn tiếng này trong OBS')
      if (patch.volumeDb !== undefined) await obsCall('SetInputVolume', { inputName: name, inputVolumeDb: patch.volumeDb })
      if (patch.muted !== undefined) await obsCall('SetInputMute', { inputName: name, inputMuted: patch.muted })
      patchAudio(name, patch)
      return getState()
    },
    /** Kiểu chuyển khi đổi cảnh theo Cài đặt (đổi nguồn: sourceFade). OBS không có kiểu đó thì chỉ ghi log. */
    async applyTransition(kind: TransitionKind): Promise<void> {
      try {
        const list = transitionListSchema.parse(await request('GetSceneTransitionList'))
        const found = list.transitions.find((t) => t.transitionKind === TRANSITION_KIND[kind])
        if (!found) throw new Error('OBS chưa có kiểu Fade / Cut')
        await obsCall('SetCurrentSceneTransition', { transitionName: found.transitionName })
        if (kind === 'fade') await obsCall('SetCurrentSceneTransitionDuration', { transitionDuration: FADE_MS })
      } catch (error) {
        log.warn(`Chưa đặt được kiểu chuyển cảnh: ${error instanceof Error ? error.message : String(error)}`)
      }
    },

    onChange(listener: () => void): () => void {
      events.on('change', listener)
      return () => events.off('change', listener)
    },
  }
}

export type StudioService = ReturnType<typeof createStudioService>
