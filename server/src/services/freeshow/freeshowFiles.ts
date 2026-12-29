// Ảnh / video nền và âm thanh trong thư mục của FreeShow (Daniel chốt 29/12): liệt kê, ảnh nhỏ, bấm là FreeShow phát qua API (play_media / play_audio, đọc mã
// FreeShow 1.6.8: gọi play_audio với bài đang tạm dừng là phát tiếp). Ra ngoài chỉ có mã ngắn, không có đường dẫn trên máy chính.
import { execFile } from 'node:child_process'
import { mkdir, readFile, rename } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { z } from 'zod'
import type { FreeshowAudioAction, FreeshowFile, FreeshowFiles, FreeshowMusic } from '../../../../shared/protocol'
import { shortHash, type FolderFile } from '../../lib/folderFiles'
import { probeMedia, type MediaInfo } from '../../lib/mediaProbe'
import { ServiceError } from '../../lib/serviceError'
import type { FreeshowCall } from './freeshowApi'

export const MUSIC_MS = 2_000
/** Vừa bấm nút: FreeShow cho bài cũ nhỏ dần ~1,5 giây rồi mới dừng, lúc đó nó vẫn báo đang phát bài cũ. Khoan nghe theo. */
const SETTLE_MS = 2_500
/** Đang đổi bài, tạm dừng hay phát tiếp thì FreeShow có lúc trả lời "không phát gì": phải thấy 2 lần liền mới tin là hết nhạc (gặp 29/12). */
const SILENT_TIMES = 2
const run = promisify(execFile)
const outputSchema = z.looseObject({ background: z.looseObject({ path: z.string().nullish(), id: z.string().nullish() }).nullish() }).nullable()
const playingSchema = z.looseObject({ id: z.string(), name: z.string().nullish(), paused: z.boolean().nullish() }).nullish()
const VIDEO = /\.(mp4|m4v|mov|webm|mkv|avi|wmv)$/i

/** Ảnh nhỏ 480 px của ảnh hoặc giây đầu video, chạy ưu tiên thấp để không giành máy với OBS. */
async function shoot(file: string, target: string): Promise<void> {
  const seek = VIDEO.test(file) ? ['-ss', '1'] : []
  const temp = `${target}.tam.jpg`
  const args = ['-v', 'error', '-y', '-threads', '1', ...seek, '-i', file, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '5', temp]
  const shooting = run('ffmpeg', args, { windowsHide: true, timeout: 20_000 })
  if (shooting.child.pid) try { os.setPriority(shooting.child.pid, os.constants.priority.PRIORITY_LOW) } catch { /* vừa chạy xong */ }
  await shooting
  await rename(temp, target)
}

export interface FreeshowFilesDeps {
  call: FreeshowCall
  files: (kind: 'backgrounds' | 'audio') => Promise<{ files: FolderFile[] }>
  cacheDir: string
  onChange: () => void
  probe?: (file: string) => Promise<MediaInfo | null>
  takePicture?: (file: string, target: string) => Promise<void>
}

export function createFreeshowFiles({ call, files, cacheDir, onChange, probe = probeMedia, takePicture = shoot }: FreeshowFilesDeps) {
  const lengths = new Map<string, number | null>()
  let queue: Promise<unknown> = Promise.resolve()
  let music: (FreeshowMusic & { path: string }) | null = null
  let timer: NodeJS.Timeout | null = null
  let silent = 0
  let settleUntil = 0
  const idOf = (file: FolderFile) => shortHash(file.path.toLowerCase())

  /** ffmpeg chạy từng cái một. */
  function serial<T>(task: () => Promise<T>): Promise<T> {
    const next = queue.then(task, task)
    queue = next.catch(() => {})
    return next
  }
  async function lengthOf(file: FolderFile): Promise<number | null> {
    const key = `${file.path}|${file.stamp}`
    const known = lengths.get(key)
    if (known !== undefined) return known
    const seconds = (await serial(() => probe(file.path)).catch(() => null))?.seconds ?? null
    lengths.set(key, seconds)
    return seconds
  }
  async function toView(file: FolderFile, audio: boolean): Promise<FreeshowFile> {
    const kind = audio ? 'audio' : VIDEO.test(file.path) ? 'video' : 'image'
    return { id: idOf(file), name: file.name, kind, seconds: kind === 'image' ? null : await lengthOf(file) }
  }
  async function find(kind: 'backgrounds' | 'audio', id: string): Promise<FolderFile> {
    const file = (await files(kind)).files.find((entry) => idOf(entry) === id)
    if (!file) throw new ServiceError('bad-request', 'Không thấy file này nữa. Xem lại thư mục (nút thư mục).')
    return file
  }

  function settle(): void {
    settleUntil = Date.now() + SETTLE_MS
    silent = 0
  }
  function setMusic(next: typeof music): void {
    if (JSON.stringify(next) === JSON.stringify(music)) return
    music = next
    if (music && !timer) timer = setInterval(() => void checkMusic(), MUSIC_MS)
    if (!music && timer) {
      clearInterval(timer)
      timer = null
    }
    onChange()
  }
  /** Bài hết, hoặc người dùng bấm trong cửa sổ FreeShow: thanh nhạc đi theo. */
  async function checkMusic(): Promise<void> {
    if (Date.now() < settleUntil) return
    const now = playingSchema.safeParse(await call('get_playing_audio_data').catch(() => null)).data
    if (Date.now() < settleUntil) return // vừa bấm nút trong lúc hỏi: câu trả lời đã cũ
    if (!now) {
      if (++silent >= SILENT_TIMES) setMusic(null)
      return
    }
    silent = 0
    setMusic({ id: shortHash(now.id.toLowerCase()), name: now.name || path.basename(now.id, path.extname(now.id)), paused: now.paused === true, path: now.id })
  }

  return {
    music: (): FreeshowMusic | null => music && { id: music.id, name: music.name, paused: music.paused },
    /** GET /api/lyrics/freeshow-files */
    async list(): Promise<FreeshowFiles> {
      const [media, audio] = await Promise.all([files('backgrounds'), files('audio')])
      const output = outputSchema.safeParse(await call('get_output').catch(() => null)).data
      const shown = output?.background?.path ?? output?.background?.id ?? null
      void checkMusic()
      return {
        media: await Promise.all(media.files.map((file) => toView(file, false))),
        audio: await Promise.all(audio.files.map((file) => toView(file, true))),
        playing: shown && media.files.some((file) => file.path.toLowerCase() === shown.toLowerCase()) ? shortHash(shown.toLowerCase()) : null,
      }
    },
    /** GET /api/lyrics/freeshow-files/:id/picture */
    async picture(id: string): Promise<string> {
      const file = await find('backgrounds', id)
      const target = path.join(cacheDir, `${shortHash(`${file.path}|${file.stamp}`)}.jpg`)
      const jpeg = await readFile(target).catch(() =>
        serial(async () => {
          await mkdir(cacheDir, { recursive: true })
          await takePicture(file.path, target)
          return readFile(target)
        }),
      )
      return `data:image/jpeg;base64,${jpeg.toString('base64')}`
    },
    /** Chiếu ảnh / video làm nền (lặp, không tiếng, như bấm trong FreeShow). Mở cửa sổ chiếu do slideDeck lo. */
    async playMedia(id: string): Promise<void> {
      await call('play_media', { path: (await find('backgrounds', id)).path })
    },
    clearMedia: async (): Promise<void> => void (await call('clear_background')),
    /** POST /api/lyrics/freeshow-files/:id/play với file âm thanh: thay bài đang phát. */
    async playAudio(id: string): Promise<void> {
      const file = await find('audio', id)
      settle()
      if (music && music.path !== file.path) await call('stop_audio', { path: music.path })
      await call('play_audio', { path: file.path })
      setMusic({ id, name: file.name, paused: false, path: file.path })
    },
    /** POST /api/lyrics/freeshow-audio */
    async control(action: FreeshowAudioAction): Promise<void> {
      if (!music) throw new ServiceError('conflict', 'Nhạc đã hết rồi.')
      settle()
      await call({ pause: 'pause_audio', resume: 'play_audio', stop: 'stop_audio' }[action], { path: music.path })
      setMusic(action === 'stop' ? null : { ...music, paused: action === 'pause' })
    },
    stop(): void {
      if (timer) clearInterval(timer)
      timer = null
    },
  }
}

export type FreeshowFilesService = ReturnType<typeof createFreeshowFiles>
