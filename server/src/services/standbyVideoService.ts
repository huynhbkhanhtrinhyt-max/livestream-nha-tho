// Video nền màn chờ trên TV (Daniel yêu cầu 22/12). Nhận file bất kỳ → ffmpeg chuyển sang H264 mà TV cũ đọc được, chạy ngầm,
// ưu tiên thấp → chụp 1 ảnh làm nền tĩnh → báo `onReady`. Mỗi lúc chỉ chuyển 1 video. Lưu 1 file data/standby/video-<bản>.mp4.
import { spawn, type ChildProcess } from 'node:child_process'
import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Transform, type Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { STANDBY_VIDEO_MAX_BYTES, STANDBY_VIDEO_MAX_SECONDS, type StandbyVideoJob } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import { convertArgs, parseDuration, parsePercent, posterArgs } from '../lib/standbyVideoArgs'

export const STANDBY_VIDEO_PATH = '/api/standby-video'
const IDLE: StandbyVideoJob = { state: 'idle', percent: 0, error: null }
const VIDEO_FILE = /^video-(\d+)\.mp4$/
const TOO_BIG = `Video quá lớn (tối đa ${STANDBY_VIDEO_MAX_BYTES / 1024 / 1024} MB). Chọn video ngắn hơn.`
const TOO_LONG = `Video quá dài (tối đa ${STANDBY_VIDEO_MAX_SECONDS / 60} phút). Cắt ngắn rồi chọn lại.`

type SpawnFn = (command: string, args: string[]) => ChildProcess

export interface StandbyVideoDeps {
  dir: string
  /** Đang phát sóng thì không chuyển video (máy nặng, hình live giật). */
  isStreaming: () => boolean
  /** Video xong: lưu ảnh chụp từ video làm ảnh nền. */
  savePoster: (jpeg: Buffer) => void
  onChange: () => void
  spawnFn?: SpawnFn
  now?: () => number
  maxBytes?: number
}

export function createStandbyVideoService(deps: StandbyVideoDeps) {
  const { dir, isStreaming, savePoster, onChange, now = Date.now, maxBytes = STANDBY_VIDEO_MAX_BYTES } = deps
  const spawnFn: SpawnFn = deps.spawnFn ?? ((command, args) => spawn(command, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }))
  const file = (name: string) => path.join(dir, name)
  const list = () => (existsSync(dir) ? readdirSync(dir) : [])

  let job = IDLE
  /** Lần tải lên hiện tại; bỏ giữa chừng thì tăng lên để phần chạy ngầm của lần cũ tự thôi. */
  let run = 0
  let proc: ChildProcess | null = null
  let receiving = false
  let version = Math.max(0, ...list().map((name) => Number(VIDEO_FILE.exec(name)?.[1] ?? 0)))
  removeWhere((name) => name.startsWith('tam-'))

  /** TV có thể đang đọc dở file cũ: xoá không được thì để lần sau. */
  function removeWhere(match: (name: string) => boolean): void {
    for (const name of list().filter(match)) {
      try {
        rmSync(file(name), { force: true })
      } catch (error) {
        log.warn(`Chưa xoá được ${name}: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
  }

  function setJob(next: StandbyVideoJob): void {
    job = next
    onChange()
  }

  /** Chạy ffmpeg tới khi thoát. `onOut` / `onErr` nhận chữ in ra. */
  function ffmpeg(args: string[], onOut: (text: string) => void = () => {}, onErr: (text: string) => void = () => {}): Promise<void> {
    return new Promise((resolve, reject) => {
      const child = spawnFn('ffmpeg', args)
      proc = child
      let tail = ''
      if (child.pid) {
        try {
          os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL)
        } catch {
          // Không hạ được ưu tiên thì vẫn chuyển bình thường
        }
      }
      child.stdout?.on('data', (chunk) => onOut(String(chunk)))
      child.stderr?.on('data', (chunk) => {
        tail = (tail + String(chunk)).slice(-2000)
        onErr(tail)
      })
      child.on('error', () => reject(new ServiceError('not-ready', 'Máy chưa cài ffmpeg. Nhờ anh Daniel cài lại phần mềm.')))
      child.on('close', (code) => {
        if (proc === child) proc = null
        if (code === 0) return resolve()
        log.warn(`ffmpeg video màn chờ dừng (mã ${code ?? '?'}): ${tail.trim().split(/\r?\n/).slice(-3).join(' | ')}`)
        reject(new ServiceError('bad-request', 'Video này không đọc được. Chọn video MP4 hoặc MOV khác.'))
      })
    })
  }

  async function convert(id: number, input: string): Promise<void> {
    const output = file(`tam-${id}.mp4`)
    const poster = file(`tam-${id}.jpg`)
    let seconds = 0
    let tooLong = false
    try {
      await ffmpeg(
        convertArgs(input, output),
        (text) => {
          const percent = parsePercent(text, seconds)
          if (id === run && percent !== null && percent > job.percent) setJob({ ...job, percent })
        },
        (text) => {
          if (seconds) return
          seconds = parseDuration(text) ?? 0
          if (seconds > STANDBY_VIDEO_MAX_SECONDS) {
            tooLong = true
            proc?.kill()
          }
        },
      )
      if (id !== run) return
      await ffmpeg(posterArgs(output, poster, seconds))
      if (id !== run) return
      const next = Math.max(version + 1, now())
      renameSync(output, file(`video-${next}.mp4`))
      version = next
      removeWhere((name) => VIDEO_FILE.test(name) && name !== `video-${next}.mp4`)
      job = IDLE
      log.info(`Đổi video nền màn chờ (${Math.round(seconds)} giây)`)
      savePoster(readFileSync(poster))
      onChange()
    } catch (error) {
      if (id !== run) return
      const message = tooLong ? TOO_LONG : error instanceof ServiceError ? error.message : 'Chưa chuyển được video. Thử lại hoặc chọn video khác.'
      if (!(error instanceof ServiceError)) log.error('Lỗi khi chuyển video màn chờ', error)
      setJob({ state: 'error', percent: 0, error: message })
    } finally {
      removeWhere((name) => name.startsWith(`tam-${id}.`))
    }
  }

  /** Bỏ việc đang chạy (chọn nền khác, bỏ video, tắt hệ thống). */
  function cancel(): void {
    run += 1
    proc?.kill()
    job = IDLE
  }

  return {
    url: (): string | null => (version ? `${STANDBY_VIDEO_PATH}?v=${version}` : null),
    job: (): StandbyVideoJob => job,
    /** GET /api/standby-video: tên file trong `dir`. */
    fileName: (): string | null => (version ? `video-${version}.mp4` : null),
    dir,

    /** POST /api/standby-video: nhận xong file là trả lời, chuyển đổi chạy ngầm (tiến độ trong dashboard). */
    async upload(body: Readable, size: number | null): Promise<void> {
      if (isStreaming()) throw new ServiceError('conflict', 'Đang phát sóng: chuyển video làm máy nặng, hình live dễ giật. Dừng phát rồi đổi video.')
      if (receiving || job.state === 'converting') throw new ServiceError('conflict', 'Đang chuyển một video khác. Chờ xong rồi thử lại.')
      if (size !== null && size > maxBytes) throw new ServiceError('bad-request', TOO_BIG)
      receiving = true
      const id = ++run
      const input = file(`tam-${id}.goc`)
      let received = 0
      const limit = new Transform({
        transform(chunk: Buffer, _encoding, done) {
          received += chunk.length
          done(received > maxBytes ? new ServiceError('bad-request', TOO_BIG) : null, chunk)
        },
      })
      try {
        mkdirSync(dir, { recursive: true })
        await pipeline(body, limit, createWriteStream(input))
        if (received === 0) throw new ServiceError('bad-request', 'Chưa nhận được video. Chọn lại rồi thử lại.')
      } catch (error) {
        removeWhere((name) => name.startsWith(`tam-${id}.`))
        if (error instanceof ServiceError) throw error
        throw new ServiceError('bad-request', 'Gửi video bị ngắt giữa chừng. Thử lại.')
      } finally {
        receiving = false
      }
      if (id !== run) return removeWhere((name) => name.startsWith(`tam-${id}.`))
      setJob({ state: 'converting', percent: 0, error: null })
      void convert(id, input)
    },
    /** Bỏ video (và video đang chuyển dở). Không tự báo: nơi gọi báo sau khi đổi nền xong. */
    clear(): void {
      cancel()
      version = 0
      removeWhere((name) => VIDEO_FILE.test(name))
    },
    stop: cancel,
  }
}

export type StandbyVideoService = ReturnType<typeof createStandbyVideoService>
