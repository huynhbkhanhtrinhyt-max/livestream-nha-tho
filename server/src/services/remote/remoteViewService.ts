// Bật / tắt link xem live từ xa (Daniel chốt 24/12). Link = địa chỉ đường hầm + mã 6 ký tự; [Đổi link] chỉ đổi mã nên có ngay.
import { randomInt } from 'node:crypto'
import { DEFAULT_REMOTE_RESOLUTION, type RemoteResolution, type RemoteView } from '../../../../shared/protocol'
import { log } from '../../lib/log'
import { ServiceError } from '../../lib/serviceError'
import { createRemoteViewers } from './remoteViewers'
import type { Tunnel } from './tunnel'

const SWEEP_MS = 5_000
/** Bỏ chữ dễ đọc nhầm (0/o, 1/l/i). */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'
const newCode = () => Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('')

export interface RemoteViewDeps {
  /** Mở cửa nội bộ (chỉ có hình live) + đường hầm. `onNote`: câu báo đang làm gì. */
  open: (onNote: (note: string) => void, onClosed: () => void) => Promise<Tunnel>
  onChange: () => void
  now?: () => number
}

type Phase = { state: 'off' } | { state: 'preparing'; note: string } | { state: 'on'; tunnel: Tunnel } | { state: 'error'; note: string }

export function createRemoteViewService({ open, onChange, now }: RemoteViewDeps) {
  /** Mặc định tắt duyệt: có link là vào xem ngay (Daniel chốt 24/12). */
  let approval = false
  const viewers = createRemoteViewers({ onChange, needsApproval: () => approval, now })
  let phase: Phase = { state: 'off' }
  let code = newCode()
  let resolution: RemoteResolution = DEFAULT_REMOTE_RESOLUTION
  /** Tăng mỗi lần bật / tắt: bấm Tắt lúc đang mở dở thì lần mở đó bị bỏ. */
  let round = 0
  let timer: NodeJS.Timeout | null = null

  function setPhase(next: Phase): void {
    phase = next
    onChange()
  }
  const link = () => (phase.state === 'on' ? `${phase.tunnel.address}/xem/${code}` : null)

  function shut(next: Phase): void {
    round += 1
    if (phase.state === 'on') phase.tunnel.close()
    if (timer) clearInterval(timer)
    timer = null
    viewers.clear()
    setPhase(next)
  }

  async function openLink(mine: number): Promise<void> {
    try {
      const tunnel = await open(
        (note) => mine === round && setPhase({ state: 'preparing', note }),
        () => {
          if (mine !== round) return
          log.warn('Link xem từ xa bị ngắt')
          shut({ state: 'error', note: 'Link xem từ xa bị ngắt. Bấm Bật link để lấy link mới.' })
        },
      )
      if (mine !== round) return tunnel.close()
      code = newCode()
      timer = setInterval(viewers.sweep, SWEEP_MS)
      setPhase({ state: 'on', tunnel })
      log.info(`Link xem từ xa: ${link()}`)
    } catch (error) {
      log.warn(`Chưa bật được link xem từ xa: ${error instanceof Error ? error.message : String(error)}`)
      if (mine === round) setPhase({ state: 'error', note: 'Chưa mở được link. Kiểm tra internet của máy chính rồi bấm Bật link lại.' })
    }
  }

  return {
    viewers,
    getState: (): RemoteView => ({
      state: phase.state,
      note: 'note' in phase ? phase.note : null,
      link: link(),
      resolution,
      approval,
      viewers: viewers.viewers(),
      waiting: viewers.waiting(),
    }),
    getResolution: (): RemoteResolution => resolution,
    /** Đổi giữa chừng được: máy người xem thấy độ nét mới ở lần hỏi thăm kế tiếp rồi tự mở lại hình. */
    setResolution(next: RemoteResolution): void {
      if (next === resolution) return
      resolution = next
      onChange()
      log.info(`Xem từ xa: đổi độ nét ${next}p`)
    },
    /** Bật / tắt duyệt người xem. Tắt thì người đang chờ được vào luôn; người đang xem không bị ảnh hưởng. */
    setApproval(next: boolean): void {
      if (next === approval) return
      approval = next
      if (next) onChange()
      else viewers.admitAll()
      log.info(`Xem từ xa: ${next ? 'bật' : 'tắt'} duyệt người xem`)
    },
    isCode: (value: string): boolean => phase.state === 'on' && value === code,
    /** Trả lời ngay, link hiện sau (dashboard báo tiến độ). */
    start(): void {
      if (phase.state === 'on' || phase.state === 'preparing') return
      round += 1
      setPhase({ state: 'preparing', note: 'Đang mở link, chờ khoảng 1 phút…' })
      void openLink(round)
    },
    stop(): void {
      if (phase.state === 'off') return
      shut({ state: 'off' })
      log.info('Đã tắt link xem từ xa')
    },
    newLink(): void {
      if (phase.state !== 'on') throw new ServiceError('conflict', 'Link xem từ xa chưa bật.')
      code = newCode()
      viewers.clear()
      onChange()
      log.info(`Đổi link xem từ xa: ${link()}`)
    },
  }
}

export type RemoteViewService = ReturnType<typeof createRemoteViewService>
