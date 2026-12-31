// Bản nhẹ của video nặng (Daniel chốt 29/12). Video 4K hoặc kiểu nén mới (AV1, HEVC, VP9) card màn hình của máy chính không giải mã được thì CPU phải gánh: đo
// trên máy dev, 1 video nền 4K AV1 ngốn 40% cả máy, bản Full HD H264 chỉ 3%, mọi thứ khác (thanh thời gian, đổi slide) hết giật.
import { spawn, type ChildProcess } from 'node:child_process'
import os from 'node:os'
import type { MediaInfo } from './mediaProbe'
import { parsePercent } from './standbyVideoArgs'

/** Bản nhẹ cao mấy dòng: 1080, máy yếu 720 (machinePower.ts). */
export type LightHeight = 720 | 1080
const WIDTH: Record<LightHeight, number> = { 720: 1280, 1080: 1920 }
/** Máy yếu: 30 hình/giây là đủ, OBS cũng phát 30. */
const MAX_FPS: Record<LightHeight, number> = { 720: 30, 1080: 60 }
/** Kiểu nén mà card đời cũ hoặc trình duyệt không đọc được. */
const HARD_CODECS = new Set(['av1', 'hevc', 'vp9', 'vvc', 'prores', 'dnxhd', 'cfhd'])

/** Video quay dọc (có góc xoay) thì để nguyên: phần mềm đang xoay nguồn trong OBS theo góc đó. Video HDR cũng vậy: đổi sang bản thường là bạc màu. */
export const isHeavy = ({ hasPicture, rotation, hdr, codec, width, height }: MediaInfo, limit: LightHeight = 1080): boolean =>
  hasPicture && rotation === 0 && !hdr && (HARD_CODECS.has(codec) || width * height > WIDTH[limit] * limit * 1.2)

const NVENC = ['-c:v', 'h264_nvenc', '-preset', 'p5', '-rc', 'vbr', '-cq', '21', '-b:v', '0']
const CPU = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-threads', '2']

export function lightArgs(input: string, output: string, byCard: boolean, height: LightHeight = 1080): string[] {
  return [
    // Giải mã tối đa nửa số luồng: chừa máy cho OBS và slide.
    '-hide_banner', '-loglevel', 'error', '-y', '-threads', String(Math.max(1, Math.floor(os.cpus().length / 2))), '-i', input,
    '-map', '0:v:0', '-map', '0:a:0?', '-sn', '-dn',
    '-vf', `scale=w='min(${WIDTH[height]},iw)':h='min(${height},ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1,format=yuv420p`,
    '-fpsmax', String(MAX_FPS[height]), ...(byCard ? NVENC : CPU), '-maxrate', '16M', '-bufsize', '32M', '-g', '60',
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-f', 'mp4', '-progress', 'pipe:1', output,
  ]
}

export interface LightJob {
  /** true = xong; false = không làm được, hoặc bị dừng giữa chừng. */
  done: Promise<boolean>
  stop: () => void
}

/**
 * Card NVIDIA nén được thì dùng, không thì CPU. Mức ưu tiên bình thường: chính video nặng đang chiếu đã ăn hết CPU, hạ ưu tiên thì việc này đứng yên mãi (đo
 * 29/12: 1 phút được 0 khung hình). Bù lại chỉ làm khi không phát sóng và chỉ dùng nửa số luồng.
 */
export function convertLight(input: string, output: string, seconds: number, onPercent: (percent: number) => void, height: LightHeight = 1080, spawnFn: typeof spawn = spawn): LightJob {
  let child: ChildProcess | null = null
  let stopped = false

  const run = (byCard: boolean): Promise<boolean> =>
    new Promise((resolve) => {
      const mine = spawnFn('ffmpeg', lightArgs(input, output, byCard, height), { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })
      child = mine
      mine.stdout?.on('data', (chunk) => {
        const percent = parsePercent(String(chunk), seconds)
        if (percent !== null) onPercent(percent)
      })
      mine.on('error', () => resolve(false))
      mine.on('close', (code) => resolve(code === 0))
    })

  return {
    done: (async () => (await run(true)) || (!stopped && (await run(false))))(),
    stop(): void {
      stopped = true
      child?.kill()
    },
  }
}
