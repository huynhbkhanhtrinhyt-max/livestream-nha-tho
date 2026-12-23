// Đo hình live có bị giật từ máy chính không (Daniel gặp 22/12, chốt cách báo 23/12): lúc đang phát, mỗi vài giây hỏi OBS
// `GetStats`. OBS nhìn vẫn mượt mà TV giật = nén không kịp (`outputSkippedFrames`); OBS cũng giật = vẽ không kịp
// (`renderSkippedFrames`). Chỉ báo khi giật liên tục, hết giật một lúc mới thôi báo.
import { z } from 'zod'
import type { HeavyCamera, StreamLag } from '../../../shared/protocol'
import { log } from '../lib/log'

export const SAMPLE_MS = 2_000
/** Bỏ từ chừng này phần khung hình trở lên là mắt thấy giật. */
export const LAG_RATIO = 0.05
/** Giật liên tiếp chừng này lần đo (6 giây) mới báo; mượt liên tiếp chừng này lần (10 giây) mới hết báo. */
export const BAD_SAMPLES = 3
export const GOOD_SAMPLES = 5
/**
 * Xem trước lấy hình thẳng từ OBS lúc đang phát (24/12) phải nhường buổi live: bỏ từ 1% khung hình 2 lần đo liền (hoặc 5% trong
 * 1 lần) là ngừng chụp tới hết buổi phát đó.
 */
export const STRAIN_RATIO = 0.01

const statsSchema = z.object({
  outputSkippedFrames: z.number(),
  outputTotalFrames: z.number(),
  renderSkippedFrames: z.number(),
  renderTotalFrames: z.number(),
})
type Stats = z.infer<typeof statsSchema>
const videoSchema = z.object({ fpsNumerator: z.number(), fpsDenominator: z.number().min(1) })

export interface ObsHealthDeps {
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  isStreaming: () => boolean
  heavyCameras: () => Promise<HeavyCamera[]>
  onChange: () => void
}

/** Tỉ lệ khung hình bị bỏ giữa 2 lần đo (OBS đếm lại từ đầu mỗi lần bấm phát: số lùi lại thì coi như 0). */
function ratio(skipped: number, total: number): number {
  return total > 0 && skipped > 0 ? Math.min(1, skipped / total) : 0
}

export function createObsHealth({ request, isStreaming, heavyCameras, onChange }: ObsHealthDeps) {
  let timer: NodeJS.Timeout | null = null
  let previous: Stats | null = null
  let bad = 0
  let good = 0
  let lag: StreamLag | null = null
  let busy = false
  let strain = 0
  let strained = false

  function clear(): void {
    previous = null
    bad = good = 0
    if (lag === null) return
    lag = null
    onChange()
  }

  async function describe(cause: StreamLag['cause'], dropped: number): Promise<StreamLag> {
    const video = videoSchema.parse(await request('GetVideoSettings'))
    return {
      cause,
      droppedPercent: Math.round(dropped * 100),
      heavyCameras: await heavyCameras(),
      obsFps: Math.round(video.fpsNumerator / video.fpsDenominator),
    }
  }

  function watchStrain(dropped: number): void {
    strain = dropped >= STRAIN_RATIO ? strain + 1 : 0
    if (strained || (strain < 2 && dropped < LAG_RATIO)) return
    strained = true
    log.warn(`OBS hụt ${(dropped * 100).toFixed(1)}% khung hình lúc đang phát: khung Xem live thôi lấy hình thẳng từ OBS cho nhẹ máy`)
  }

  async function sample(): Promise<void> {
    if (busy) return
    if (!isStreaming()) {
      strain = 0
      strained = false
      return clear()
    }
    busy = true
    try {
      const now = statsSchema.parse(await request('GetStats'))
      const before = previous
      previous = now
      if (!before) return
      const encoder = ratio(now.outputSkippedFrames - before.outputSkippedFrames, now.outputTotalFrames - before.outputTotalFrames)
      const render = ratio(now.renderSkippedFrames - before.renderSkippedFrames, now.renderTotalFrames - before.renderTotalFrames)
      const dropped = Math.max(encoder, render)
      watchStrain(dropped)
      if (dropped < LAG_RATIO) {
        bad = 0
        if (lag !== null && ++good >= GOOD_SAMPLES) {
          log.info('Hình live hết giật')
          clear()
        }
        return
      }
      good = 0
      if (++bad < BAD_SAMPLES) return
      const first = lag === null
      lag = await describe(render >= encoder ? 'render' : 'encoder', dropped)
      if (first) {
        const cameras = lag.heavyCameras.map((camera) => `${camera.name} (${camera.detail})`).join(', ') || 'không có camera đặt nặng'
        log.warn(`Hình live đang giật: OBS bỏ ${lag.droppedPercent}% khung hình (${lag.cause}), OBS ${lag.obsFps} hình/giây, ${cameras}`)
      }
      onChange()
    } catch {
      previous = null // OBS vừa mất kết nối / đang bận: lần đo sau tính lại từ đầu
    } finally {
      busy = false
    }
  }

  return {
    getLag: (): StreamLag | null => lag,
    /** Đang phát mà OBS hụt hình: không được bắt OBS làm thêm việc gì. */
    isStrained: (): boolean => strained && isStreaming(),
    /** Cho test: đo 1 lần ngay. */
    sample,
    start(): void {
      timer ??= setInterval(() => void sample(), SAMPLE_MS)
    },
    stop(): void {
      if (timer) clearInterval(timer)
      timer = null
    },
  }
}

export type ObsHealth = ReturnType<typeof createObsHealth>
