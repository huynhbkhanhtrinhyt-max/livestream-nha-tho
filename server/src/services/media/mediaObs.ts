// Nguồn OBS của ảnh / video thêm vào live (Daniel chốt 26/12). Đã thử với OBS 33.0.3: bấm chiếu là chạy từ đầu, có hình sau ~0,1 giây; hết thì
// đứng ở hình cuối; bật / tắt Lặp giữa chừng không làm video chạy lại; OBS không tự xoay video điện thoại quay dọc nên phải đặt góc.
import { z } from 'zod'
import type { AudioPatch, MediaAction, MediaPlay } from '../../../../shared/protocol'
import { log } from '../../lib/log'
import { obsErrorCode } from '../obsClient'
import { muteNew } from '../sourceMute'
import { frameSizeSchema, fullFrame, rotatedTransform, type ItemTransform } from '../sourceTransform'
import type { StoredMedia } from './mediaLibrary'

const OBS_RESOURCE_NOT_FOUND = 600
const inputListSchema = z.object({ inputs: z.array(z.object({ inputName: z.string() })) })
const createdSchema = z.object({ sceneItemId: z.number() })
const sizeSchema = z.object({ sceneItemTransform: z.object({ sourceWidth: z.number() }) })
const statusSchema = z.object({ mediaState: z.string(), mediaDuration: z.number().nullish(), mediaCursor: z.number().nullish() })
const ACTIONS: Record<MediaAction | 'stop', string> = { play: 'PLAY', pause: 'PAUSE', restart: 'RESTART', stop: 'STOP' }

/** Đổi file xong OBS mở lại từ đầu: hỏi mỗi chừng này, tối đa chừng này lần, thấy đã chạy lại từ đầu rồi mới được tua. */
const REOPEN_STEP_MS = 100
const REOPEN_TIMES = 30
const REOPENED_MS = 1_000

type Request = (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>

function settingsOf(item: StoredMedia, file: string): { inputKind: string; inputSettings: Record<string, unknown> } {
  if (item.kind === 'image') return { inputKind: 'image_source', inputSettings: { file } }
  const inputSettings = {
    is_local_file: true,
    local_file: file,
    looping: item.loop,
    restart_on_activate: true,
    close_when_inactive: false,
    // Hết video thì đứng ở hình cuối (Daniel chốt 26/12).
    clear_on_media_end: false,
    hw_decode: true,
  }
  return { inputKind: 'ffmpeg_source', inputSettings }
}

export interface MediaObsDeps {
  request: Request
  /** Vừa đặt sẵn góc xoay cho video quay dọc: nhớ vị trí lúc chưa xoay (sourceRotation.adopt). */
  onRotated: (sceneName: string, sourceName: string, original: ItemTransform, degrees: number) => void
}

export function createMediaObs({ request, onRotated }: MediaObsDeps) {
  /** OBS đã mở xong file mới chưa. Tua sớm hơn thì OBS bỏ lệnh, video chạy lại từ đầu (31/12). */
  async function reopened(inputName: string): Promise<void> {
    for (let i = 0; i < REOPEN_TIMES; i++) {
      await new Promise((resolve) => setTimeout(resolve, REOPEN_STEP_MS))
      const { mediaState, mediaDuration, mediaCursor } = statusSchema.parse(await request('GetMediaInputStatus', { inputName }))
      if (/PLAYING/.test(mediaState) && mediaDuration && (mediaCursor ?? 0) > 0 && (mediaCursor ?? 0) < REOPENED_MS) return
    }
  }

  async function inScene(sceneName: string, sourceName: string): Promise<boolean> {
    try {
      await request('GetSceneItemId', { sceneName, sourceName })
      return true
    } catch (error) {
      if (obsErrorCode(error) === OBS_RESOURCE_NOT_FOUND) return false
      throw error
    }
  }
  const inputs = async () => inputListSchema.parse(await request('GetInputList')).inputs.map((input) => input.inputName)

  return {
    inputs,
    /** Thêm nguồn (đang ẩn, vừa khung hình) vào cảnh; có sẵn thì thôi. Lớp Lời bài hát tự nằm trên (obsOverlay). */
    async add(item: StoredMedia, file: string, sceneName: string): Promise<void> {
      const exists = (await inputs()).includes(item.name)
      if (exists && (await inScene(sceneName, item.name))) return
      const created = exists
        ? await request('CreateSceneItem', { sceneName, sourceName: item.name, sceneItemEnabled: false })
        : await request('CreateInput', { sceneName, inputName: item.name, ...settingsOf(item, file), sceneItemEnabled: false })
      if (!exists && item.kind === 'video') await muteNew(request, item.name)
      const original = fullFrame(frameSizeSchema.parse(await request('GetVideoSettings')))
      const { positionX, positionY, alignment, boundsType, boundsAlignment, boundsWidth, boundsHeight } = original
      await request('SetSceneItemTransform', {
        sceneName,
        sceneItemId: createdSchema.parse(created).sceneItemId,
        sceneItemTransform: item.rotation
          ? rotatedTransform(original, item.rotation)
          : { positionX, positionY, alignment, boundsType, boundsAlignment, boundsWidth, boundsHeight },
      })
      if (item.rotation) onRotated(sceneName, item.name, original, item.rotation)
      log.info(`OBS: thêm nguồn "${item.name}" (đang ẩn) vào cảnh ${sceneName}`)
    },
    /** Gỡ khỏi mọi cảnh. */
    async remove(name: string): Promise<void> {
      if ((await inputs()).includes(name)) await request('RemoveInput', { inputName: name })
    },
    /** Đổi sang bản nhẹ của cùng video: OBS mở lại từ đầu, nơi gọi tự tua về chỗ cũ. */
    async setFile(name: string, file: string): Promise<void> {
      if (!(await inputs()).includes(name)) return
      await request('SetInputSettings', { inputName: name, inputSettings: { local_file: file }, overlay: true })
      await reopened(name)
    },
    async setLoop(name: string, looping: boolean): Promise<void> {
      if ((await inputs()).includes(name)) await request('SetInputSettings', { inputName: name, inputSettings: { looping }, overlay: true })
    },
    act: (name: string, action: MediaAction | 'stop'): Promise<unknown> =>
      request('TriggerMediaInputAction', { inputName: name, mediaAction: `OBS_WEBSOCKET_MEDIA_INPUT_ACTION_${ACTIONS[action]}` }),
    /** Tua tới `atMs`. OBS chỉ nhận khi video đang chạy hoặc tạm dừng: đã hết thì phải chiếu lại trước (mediaPlayback). */
    seek: (name: string, atMs: number): Promise<unknown> => request('SetMediaInputCursor', { inputName: name, mediaCursor: atMs }),
    async setSound(name: string, { volumeDb, muted }: AudioPatch): Promise<void> {
      if (volumeDb !== undefined) await request('SetInputVolume', { inputName: name, inputVolumeDb: volumeDb })
      if (muted !== undefined) await request('SetInputMute', { inputName: name, inputMuted: muted })
    },
    /** Đã có khung hình để vẽ chưa. OBS báo "đang chạy" sớm hơn khung hình đầu tiên nên không dựa vào `status` được (loé đen, 26/12). */
    async hasPicture(sceneName: string, sourceName: string): Promise<boolean> {
      const { sceneItemId } = createdSchema.parse(await request('GetSceneItemId', { sceneName, sourceName }))
      return sizeSchema.parse(await request('GetSceneItemTransform', { sceneName, sceneItemId })).sceneItemTransform.sourceWidth > 0
    },
    async status(name: string): Promise<MediaPlay> {
      const { mediaState, mediaDuration, mediaCursor } = statusSchema.parse(await request('GetMediaInputStatus', { inputName: name }))
      const totalMs = mediaDuration || null
      const leftMs = totalMs ? Math.max(0, totalMs - (mediaCursor ?? 0)) : null
      if (/PAUSED/.test(mediaState)) return { state: 'paused', leftMs, totalMs }
      if (/PLAYING|OPENING|BUFFERING/.test(mediaState)) return { state: 'playing', leftMs, totalMs }
      return { state: 'ended', leftMs: 0, totalMs }
    },
  }
}

export type MediaObs = ReturnType<typeof createMediaObs>
