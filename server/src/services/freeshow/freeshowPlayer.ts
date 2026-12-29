// Ai phát ảnh / video nền và âm thanh của FreeShow (Daniel chốt 29/12): FreeShow đang mở thì nhờ nó qua API, đang tắt thì phần mềm tự làm (hình: ownShow, nhạc:
// ownMusic). freeshowFiles.ts chỉ nói "phát file này", không cần biết ai phát.
import path from 'node:path'
import { z } from 'zod'
import { ServiceError } from '../../lib/serviceError'
import type { FreeshowCall } from './freeshowApi'
import type { OwnMusic } from './ownMusic'
import type { OwnShowService } from './ownShow'
import { VIDEO_FILE } from './showFiles'

export interface PlayingAudio {
  path: string
  name: string
  paused: boolean
}
export interface FreeshowPlayer {
  shownMedia: () => Promise<string | null>
  playMedia: (file: string) => Promise<void>
  clearMedia: () => Promise<void>
  /** Bài đang phát; null = không phát gì. */
  audio: () => Promise<PlayingAudio | null>
  playAudio: (file: string) => Promise<void>
  pauseAudio: (file: string) => Promise<void>
  resumeAudio: (file: string) => Promise<void>
  stopAudio: (file: string) => Promise<void>
}

const outputSchema = z.looseObject({ background: z.looseObject({ path: z.string().nullish(), id: z.string().nullish() }).nullish() }).nullable()
const playingSchema = z.looseObject({ id: z.string(), name: z.string().nullish(), paused: z.boolean().nullish() }).nullish()
const nameOf = (file: string) => path.basename(file, path.extname(file))

/** Qua API của FreeShow 1.6.8 (gọi play_audio với bài đang tạm dừng là phát tiếp). */
export function createAppPlayer(call: FreeshowCall): FreeshowPlayer {
  const send = async (action: string, file?: string) => void (await call(action, file === undefined ? undefined : { path: file }))
  return {
    async shownMedia() {
      const output = outputSchema.safeParse(await call('get_output').catch(() => null)).data
      return output?.background?.path ?? output?.background?.id ?? null
    },
    playMedia: (file) => send('play_media', file),
    clearMedia: () => send('clear_background'),
    async audio() {
      const now = playingSchema.safeParse(await call('get_playing_audio_data').catch(() => null)).data
      return now ? { path: now.id, name: now.name || nameOf(now.id), paused: now.paused === true } : null
    },
    playAudio: (file) => send('play_audio', file),
    pauseAudio: (file) => send('pause_audio', file),
    resumeAudio: (file) => send('play_audio', file),
    stopAudio: (file) => send('stop_audio', file),
  }
}

/** Trình duyệt không mở được 2 kiểu này. */
const ONLY_FREESHOW = /\.(avi|wmv)$/i

export function createOwnPlayer(show: Pick<OwnShowService, 'media' | 'playMedia' | 'clearMedia'>, music: OwnMusic): FreeshowPlayer {
  return {
    shownMedia: async () => show.media(),
    async playMedia(file) {
      if (ONLY_FREESHOW.test(file)) throw new ServiceError('conflict', 'Video kiểu AVI, WMV thì chỉ FreeShow chiếu được. Mở FreeShow rồi bấm lại, hoặc dùng file MP4.')
      show.playMedia({ path: file, kind: VIDEO_FILE.test(file) ? 'video' : 'image', loop: true })
    },
    clearMedia: async () => show.clearMedia(),
    async audio() {
      const now = music.playing()
      return now && { path: now.path, name: nameOf(now.path), paused: now.paused }
    },
    playAudio: async (file) => music.play(file),
    pauseAudio: async () => music.pause(),
    resumeAudio: async () => music.resume(),
    stopAudio: async () => music.stop(),
  }
}
