// Gương máy chiếu (Daniel chốt 29/12): đang mở OBS + Cửa sổ nhỏ thì máy chiếu hiện y hệt khung Xem live, kể cả camera. OBS mở 1 cửa sổ chiếu hình đang phát,
// scripts/lib/guong-obs.ps1 dời cửa sổ đó ra ngoài màn hình rồi vẽ lại lên máy chiếu. Ở đây chỉ lo nhờ OBS mở, và chịu thua khi không làm được (Windows cũ, OBS
// không mở): máy chiếu quay về slide gốc.
import { z } from 'zod'
import { log } from '../../lib/log'

export const RETRY_MS = 4_000
const MAX_TRIES = 3
const monitorsSchema = z.object({ monitors: z.array(z.object({ monitorIndex: z.number(), monitorPositionX: z.number(), monitorPositionY: z.number() })) })

/** Mở ở màn hình không phải màn hình chính (chính luôn ở 0,0), kẻo cửa sổ chớp qua che màn hình điều khiển. */
export async function openObsProjector(request: (type: string, data?: Record<string, unknown>) => Promise<unknown>): Promise<void> {
  const { monitors } = monitorsSchema.parse(await request('GetMonitorList'))
  const target = monitors.find((monitor) => monitor.monitorPositionX !== 0 || monitor.monitorPositionY !== 0)
  if (!target) throw new Error('OBS không thấy máy chiếu')
  await request('OpenVideoMixProjector', { videoMixType: 'OBS_WEBSOCKET_VIDEO_MIX_TYPE_PROGRAM', monitorIndex: target.monitorIndex })
}

export function createMirrorAsk({ open, onFailed }: { open: () => Promise<void>; onFailed: () => void }) {
  let tries = 0
  let failed = false
  let timer: NodeJS.Timeout | undefined

  function giveUp(why: string): void {
    failed = true
    log.warn(`Máy chiếu chưa hiện giống khung Xem live được (${why}), giữ slide gốc`)
    onFailed()
  }
  function ask(): void {
    if (tries >= MAX_TRIES) return giveUp('OBS không mở cửa sổ chiếu')
    tries++
    open().catch((error: unknown) => log.warn(`OBS chưa mở được cửa sổ chiếu: ${error instanceof Error ? error.message : String(error)}`))
    timer = setTimeout(ask, RETRY_MS)
  }

  return {
    /** Tình trạng nen-may-chieu.ps1 vừa báo. */
    follow(state: string): void {
      clearTimeout(timer)
      if (state === 'need-obs') return ask()
      if (state === 'no-mirror') return giveUp('Windows bản cũ')
      if (state === 'mirror') tries = 0
    },
    failed: (): boolean => failed,
    /** OBS vừa nối, hoặc người vận hành vừa bấm lại cách hiện: cho thử lại. */
    reset(): void {
      tries = 0
      failed = false
    },
  }
}

export type MirrorAsk = ReturnType<typeof createMirrorAsk>
