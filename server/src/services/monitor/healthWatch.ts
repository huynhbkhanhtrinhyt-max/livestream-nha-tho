// So sự cố đang có với lần trước: sự cố kéo dài đủ lâu thì ghi 1 dòng "SỰ CỐ", hết thì ghi "HẾT". Kèm dòng tình trạng chung.
import { findProblems, type HealthInput, type Problem } from './healthRules'

export interface HealthLine {
  text: string
  /** Gửi ngay, không chờ gom. */
  urgent: boolean
}

/** Hết sự cố chừng này mới ghi "HẾT": chập chờn thì không ghi đi ghi lại. */
export const CLEAR_AFTER_MS = 20_000

interface Tracked {
  problem: Problem
  since: number
  lastSeen: number
  reported: boolean
}

const seconds = (ms: number) => `${Math.round(ms / 1000)} giây`

export function createHealthWatch() {
  const tracked = new Map<string, Tracked>()
  return {
    check(input: HealthInput, now: number): HealthLine[] {
      const lines: HealthLine[] = []
      for (const problem of findProblems(input)) {
        const entry = tracked.get(problem.key) ?? { problem, since: now, lastSeen: now, reported: false }
        entry.problem = problem
        entry.lastSeen = now
        tracked.set(problem.key, entry)
        if (entry.reported || now - entry.since < problem.afterMs) continue
        entry.reported = true
        lines.push({ text: `SỰ CỐ [${problem.severity}] ${problem.key} | ${problem.text}`, urgent: problem.severity === 'nang' })
      }
      for (const [key, entry] of tracked) {
        const gone = now - entry.lastSeen
        if (gone === 0 || (entry.reported && gone < CLEAR_AFTER_MS)) continue
        tracked.delete(key)
        if (entry.reported && !entry.problem.oneOff) lines.push({ text: `HẾT ${key} | ${entry.problem.text} (kéo dài ${seconds(entry.lastSeen - entry.since)})`, urgent: false })
      }
      return lines
    },
  }
}

const db = (value: number) => Math.round(value)

/** 1 dòng tình trạng chung (mỗi phút 1 lần). Không có link camera, mã phiên hay stream key. */
export function describeHealth({ dashboard: d, levels, load, cameraErrors }: HealthInput): string {
  const viewers = d.viewers.map((v) => `${v.tvName}:${v.device.kind}/${v.playback}/${v.state}/${v.quality ?? '-'}/${v.variant ?? 'high'}`)
  const active = d.lyrics.projectors.find((projector) => projector.id === d.lyrics.activeId)
  const cameras = d.studio.cameras.map((c) => `${c.name}:${c.signal}${c.mode ? `/${c.mode.height}p` : ''}${c.onAir ? '/lên sóng' : ''}`)
  const sources = d.sources.items.filter((item) => item.visible).map((item) => item.name)
  return [
    `TÌNH TRẠNG phát=${d.obs.streaming ? 1 : 0} hình=${d.stream.online ? 1 : 0} kbps=${Math.round(d.stream.bitrateKbps)}`,
    `obs=${d.obs.status} net=${d.internet} fb=${d.restream.facebook.state} yt=${d.restream.youtube.state}`,
    `cpu=${load.cpu ?? '?'}% ram trống=${load.freeMemMb}MB lỗi camera=${cameraErrors}/phút`,
    `cảnh=${d.obs.currentScene ?? '-'} nguồn=[${sources.join(', ')}]`,
    `tiếng=[${levels.map((l) => `${l.name} ${db(l.levelDb)}/${db(l.peakDb)}dB`).join(', ')}]`,
    `lời=${active ? `${active.name}/${active.settings.mode}/${active.online ? 'nối' : 'mất'}` : '-'}`,
    `điện thoại=[${cameras.join(', ')}] xem=[${viewers.join(', ')}] điều khiển=${d.controllers.length}`,
  ].join(' · ')
}
