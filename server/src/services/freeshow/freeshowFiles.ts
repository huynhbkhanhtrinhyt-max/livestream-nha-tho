// Ảnh / video nền và âm thanh trong thư mục của FreeShow (Daniel chốt 29/12): liệt kê, ảnh nhỏ, bấm là phát (ai phát: freeshowPlayer.ts). Ra ngoài chỉ có mã
// ngắn, không có đường dẫn trên máy chính.
import { execFile } from 'node:child_process'
import { mkdir, readFile, rename } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import type { FreeshowAudioAction, FreeshowFile, FreeshowFiles, FreeshowMusic } from '../../../../shared/protocol'
import { shortHash, type FolderFile } from '../../lib/folderFiles'
import { probeMedia, type MediaInfo } from '../../lib/mediaProbe'
import { ServiceError } from '../../lib/serviceError'
import type { FreeshowPlayer } from './freeshowPlayer'
import { VIDEO_FILE as VIDEO } from './showFiles'

export const MUSIC_MS = 2_000
/** Vừa bấm nút: FreeShow cho bài cũ nhỏ dần ~1,5 giây rồi mới dừng, lúc đó nó vẫn báo đang phát bài cũ. Khoan nghe theo. */
const SETTLE_MS = 2_500
/** Đang đổi bài, tạm dừng hay phát tiếp thì FreeShow có lúc trả lời "không phát gì": phải thấy 2 lần liền mới tin là hết nhạc (gặp 29/12). */
const SILENT_TIMES = 2
const run = promisify(execFile)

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
  /** FreeShow (đang mở) hoặc phần mềm tự phát (FreeShow đang tắt). */
  player: () => FreeshowPlayer
  files: (kind: 'backgrounds' | 'audio') => Promise<{ files: FolderFile[] }>
  cacheDir: string
  onChange: () => void
  probe?: (file: string) => Promise<MediaInfo | null>
  takePicture?: (file: string, target: string) => Promise<void>
}

export function createFreeshowFiles({ player, files, cacheDir, onChange, probe = probeMedia, takePicture = shoot }: FreeshowFilesDeps) {
  const lengths = new Map<string, number | null>()
  let queue: Promise<unknown> = Promise.resolve()
  /** `by`: bên đã phát bài này; FreeShow mở lên giữa chừng thì vẫn tạm dừng, tắt được. */
  let music: (FreeshowMusic & { path: string; by: FreeshowPlayer }) | null = null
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
  const lengthKey = (file: FolderFile) => `${file.path}|${file.stamp}`
  async function lengthOf(file: FolderFile): Promise<number | null> {
    const key = lengthKey(file)
    const known = lengths.get(key)
    if (known !== undefined) return known
    const seconds = (await serial(() => probe(file.path)).catch(() => null))?.seconds ?? null
    lengths.set(key, seconds)
    return seconds
  }
  /** Chưa biết dài bao lâu thì để trống, không bắt cả danh sách phải chờ (freeshowPrep đang hỏi dần). */
  function toView(file: FolderFile, audio: boolean): FreeshowFile {
    const kind = audio ? 'audio' : VIDEO.test(file.path) ? 'video' : 'image'
    return { id: idOf(file), name: file.name, kind, seconds: kind === 'image' ? null : (lengths.get(lengthKey(file)) ?? null) }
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
    if (next?.path === music?.path && next?.paused === music?.paused && next?.by === music?.by) return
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
    const by = music?.by ?? player()
    const now = await by.audio().catch(() => null)
    if (Date.now() < settleUntil) return // vừa bấm nút trong lúc hỏi: câu trả lời đã cũ
    if (!now) {
      if (++silent >= SILENT_TIMES) setMusic(null)
      return
    }
    silent = 0
    setMusic({ ...now, id: shortHash(now.path.toLowerCase()), by })
  }

  async function pictureOf(file: FolderFile): Promise<Buffer> {
    const target = path.join(cacheDir, `${shortHash(`${file.path}|${file.stamp}`)}.jpg`)
    return readFile(target).catch(() =>
      serial(async () => {
        const taken = await readFile(target).catch(() => null) // vừa chụp xong lúc đang xếp hàng
        if (taken) return taken
        await mkdir(cacheDir, { recursive: true })
        await takePicture(file.path, target)
        return readFile(target)
      }),
    )
  }

  return {
    /** Làm sẵn ảnh nhỏ + hỏi độ dài 1 file (freeshowPrep.ts). */
    async prepare(kind: 'backgrounds' | 'audio', file: FolderFile): Promise<void> {
      if (kind === 'audio' || VIDEO.test(file.path)) await lengthOf(file)
      if (kind === 'backgrounds') await pictureOf(file)
    },
    music: (): FreeshowMusic | null => music && { id: music.id, name: music.name, paused: music.paused },
    /** GET /api/lyrics/freeshow-files */
    async list(): Promise<FreeshowFiles> {
      const [media, audio] = await Promise.all([files('backgrounds'), files('audio')])
      const shown = await player().shownMedia()
      void checkMusic()
      return {
        media: media.files.map((file) => toView(file, false)),
        audio: audio.files.map((file) => toView(file, true)),
        playing: shown && media.files.some((file) => file.path.toLowerCase() === shown.toLowerCase()) ? shortHash(shown.toLowerCase()) : null,
      }
    },
    /** GET /api/lyrics/freeshow-files/:id/picture */
    async picture(id: string): Promise<string> {
      return `data:image/jpeg;base64,${(await pictureOf(await find('backgrounds', id))).toString('base64')}`
    },
    /** Chiếu ảnh / video làm nền (lặp, không tiếng, như bấm trong FreeShow). Mở cửa sổ chiếu do slideDeck lo. */
    async playMedia(id: string): Promise<void> {
      await player().playMedia((await find('backgrounds', id)).path)
    },
    clearMedia: (): Promise<void> => player().clearMedia(),
    /** POST /api/lyrics/freeshow-files/:id/play với file âm thanh: thay bài đang phát. */
    async playAudio(id: string): Promise<void> {
      const file = await find('audio', id)
      settle()
      const by = player()
      if (music && (music.path !== file.path || music.by !== by)) await music.by.stopAudio(music.path)
      if (music?.path === file.path && music.by === by) await by.resumeAudio(file.path)
      else await by.playAudio(file.path)
      setMusic({ id, name: file.name, paused: false, path: file.path, by })
    },
    /** POST /api/lyrics/freeshow-audio */
    async control(action: FreeshowAudioAction): Promise<void> {
      if (!music) throw new ServiceError('conflict', 'Nhạc đã hết rồi.')
      settle()
      await music.by[({ pause: 'pauseAudio', resume: 'resumeAudio', stop: 'stopAudio' } as const)[action]](music.path)
      setMusic(action === 'stop' ? null : { ...music, paused: action === 'pause' })
    },
    stop(): void {
      if (timer) clearInterval(timer)
      timer = null
    },
  }
}

export type FreeshowFilesService = ReturnType<typeof createFreeshowFiles>
