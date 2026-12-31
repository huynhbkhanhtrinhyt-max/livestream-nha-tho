// Hàng chờ làm bản nhẹ cho video nặng (Daniel chốt 29/12, lib/lightVideo.ts): file gốc vẫn chiếu được ngay, bản nhẹ làm ở phía sau từng cái một, xong thì
// `onReady` để nơi dùng đổi sang. Đang phát sóng thì không làm, đang làm dở mà bấm phát thì dừng, hết phát làm lại. Bản nhẹ giữ ở data/video-nhe để buổi sau dùng.
// Bản nhẹ đã có sẵn thì dùng ngay, kể cả đang phát (31/12: thêm video lúc đang phát, OBS mở file 4K gốc nên chạy chậm 25%, thanh thời gian giật lùi).
// Tắt được trong Cài đặt (`isOn`); máy yếu thì giảm xuống 720p (`getHeight`).
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, utimesSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import { shortHash } from '../../lib/folderFiles'
import { convertLight, isHeavy, type LightHeight, type LightJob } from '../../lib/lightVideo'
import { log } from '../../lib/log'
import type { MediaInfo } from '../../lib/mediaProbe'

export const LIGHT_TICK_MS = 5_000
const TEMP = 'tam-'
/** Lâu không dùng tới thì xoá, cần thì làm lại. */
const KEEP_MS = 60 * 24 * 60 * 60_000

export interface LightVideosDeps {
  dir: string
  isStreaming: () => boolean
  /** Công tắc "Tự giảm video nặng" trong Cài đặt. */
  isOn?: () => boolean
  getHeight?: () => LightHeight
  probe: (file: string) => Promise<MediaInfo | null>
  /** Phần trăm đổi. */
  onChange: () => void
  /** Bản nhẹ của `file` vừa xong. */
  onReady: (file: string) => void
  convert?: (input: string, output: string, seconds: number, onPercent: (percent: number) => void, height: LightHeight) => LightJob
}

export type LightVideos = ReturnType<typeof createLightVideos>

export function createLightVideos({ dir, isStreaming, isOn = () => true, getHeight = () => 1080, probe, onChange, onReady, convert = convertLight }: LightVideosDeps) {
  /** Đường dẫn file gốc (chữ thường) → bản nhẹ; null = không cần, hoặc không làm được. */
  const known = new Map<string, string | null>()
  const queue: string[] = []
  let now: { file: string; percent: number; job: LightJob } | null = null
  let working = false
  let timer: NodeJS.Timeout | null = null
  const keyOf = (file: string) => file.toLowerCase()

  function drop(name: string): void {
    try {
      rmSync(path.join(dir, name), { force: true })
    } catch {
      // Đang có ai mở: lần bật sau xoá
    }
  }

  const targetOf = (file: string, { size, mtimeMs }: { size: number; mtimeMs: number }, height: LightHeight) =>
    path.join(dir, `${shortHash(`${keyOf(file)}|${size}|${Math.round(mtimeMs)}`)}${height === 1080 ? '' : `-${height}`}.mp4`)

  function adopt(file: string, target: string): void {
    try {
      utimesSync(target, new Date(), new Date())
    } catch {
      // Chỉ để biết lần dùng gần nhất
    }
    known.set(keyOf(file), target)
  }

  /** Buổi trước đã làm rồi: dùng luôn, không phải chờ hết phát. */
  function reuse(file: string): boolean {
    const info = statSync(file, { throwIfNoEntry: false })
    const target = info && targetOf(file, info, getHeight())
    if (!target || !existsSync(target)) return false
    adopt(file, target)
    return true
  }

  async function make(file: string): Promise<void> {
    const info = await stat(file).catch(() => null)
    const about = info && (await probe(file).catch(() => null))
    const height = getHeight()
    if (!info || !about || !isHeavy(about, height)) return void known.set(keyOf(file), null)
    const target = targetOf(file, info, height)
    if (!existsSync(target)) {
      mkdirSync(dir, { recursive: true })
      const temp = path.join(dir, `${TEMP}${path.basename(target)}`)
      const started = Date.now()
      const job = convert(file, temp, about.seconds ?? 0, (percent) => {
        if (isStreaming()) return job.stop()
        if (now?.file !== file || percent === now.percent) return
        now.percent = percent
        onChange()
      }, height)
      now = { file, percent: 0, job }
      onChange()
      const done = await job.done
      now = null
      if (!done) {
        drop(path.basename(temp))
        if (!isOn()) return onChange() // vừa tắt trong Cài đặt
        if (isStreaming()) return void queue.push(file) // làm lại sau khi hết phát
        log.warn(`Chưa làm được bản nhẹ của "${path.basename(file)}", vẫn chiếu file gốc`)
        known.set(keyOf(file), null)
        return onChange()
      }
      renameSync(temp, target)
      log.info(`Đã làm bản nhẹ của "${path.basename(file)}" trong ${Math.round((Date.now() - started) / 1000)} giây`)
    }
    adopt(file, target)
    onReady(file)
    onChange()
  }

  async function work(): Promise<void> {
    if (working) return
    working = true
    try {
      while (queue.length > 0 && isOn() && !isStreaming()) {
        const file = queue.shift()
        if (file) await make(file).catch((error: unknown) => log.warn(`Làm bản nhẹ bị lỗi: ${error instanceof Error ? error.message : String(error)}`))
      }
    } finally {
      working = false
    }
  }

  return {
    /** Sắp chiếu video này: nặng thì xếp hàng làm bản nhẹ. */
    want(file: string): void {
      if (!isOn() || known.has(keyOf(file)) || queue.includes(file) || now?.file === file || reuse(file)) return
      queue.push(file)
      void work()
    },
    /** File nên mở: bản nhẹ nếu có, không thì file gốc. */
    fileOf: (file: string): string => (isOn() ? known.get(keyOf(file)) : null) ?? file,
    isLight: (file: string): boolean => isOn() && Boolean(known.get(keyOf(file))),
    /** Vừa tắt trong Cài đặt: thôi việc đang làm dở. */
    halt(): void {
      queue.length = 0
      now?.job.stop()
    },
    /** Đang làm tới đâu (0–99); null = không phải làm. */
    percent: (file: string): number | null => (now?.file === file ? now.percent : null),
    /** File gốc bị xoá khỏi kho. */
    forget(file: string): void {
      if (now?.file === file) now.job.stop()
      const light = known.get(keyOf(file))
      known.delete(keyOf(file))
      if (light) drop(path.basename(light))
    },
    start(): void {
      if (existsSync(dir)) for (const name of readdirSync(dir)) if (name.startsWith(TEMP) || Date.now() - statSync(path.join(dir, name)).mtimeMs > KEEP_MS) drop(name)
      timer ??= setInterval(() => void work(), LIGHT_TICK_MS)
    },
    stop(): void {
      if (timer) clearInterval(timer)
      timer = null
      queue.length = 0
      now?.job.stop()
    },
  }
}
