// Xem máy chính mạnh cỡ nào (card màn hình, CPU, RAM) để biết video nặng nên giảm xuống bao nhiêu (Daniel yêu cầu 31/12). Chỉ đọc 1 lần lúc bật.
// Mức cao nhất là Full HD, không phải 2K: OBS và TV đều ở Full HD nên 2K không nét hơn mà máy phải làm gần gấp đôi.
import { execFile } from 'node:child_process'
import os from 'node:os'
import type { MachinePower } from '../../../shared/protocol'
import { log } from './log'

/** Từ chừng này luồng CPU trở xuống, hoặc dưới chừng này RAM, là máy yếu. */
const WEAK_THREADS = 4
const WEAK_RAM_GB = 7
/**
 * Đủ sức vừa live vừa chiếu bằng PowerPoint thật (Daniel chốt 1/1/2027: CPU 8 luồng, RAM 16 GB). Máy 16 GB mà card nằm trong CPU thì Windows chỉ thấy 14–15,8 GB.
 */
const STRONG_THREADS = 8
const STRONG_RAM_GB = 14
export const isStrong = (threads: number, ramGb: number): boolean => threads >= STRONG_THREADS && ramGb >= STRONG_RAM_GB
/** Không cần đọc card nên biết ngay lúc bật. */
export const isStrongMachine = (): boolean => isStrong(os.cpus().length, os.totalmem() / 1024 ** 3)
/** Card giả của Windows (thiếu driver, điều khiển từ xa): không giải mã video được. */
const FAKE_CARD = /microsoft|remote|virtual|basic|parsec|displaylink/i

export function rateMachine(cards: string[], threads: number, ramGb: number): MachinePower {
  const real = cards.map((name) => name.trim()).filter((name) => name && !FAKE_CARD.test(name))
  const card = real.find((name) => /nvidia|radeon|\barc\b/i.test(name)) ?? real[0] ?? null
  const weak = card === null || threads <= WEAK_THREADS || ramGb < WEAK_RAM_GB
  return { card, threads, ramGb: Math.round(ramGb), videoHeight: weak ? 720 : 1080, strong: isStrong(threads, ramGb) }
}

const readCards = (): Promise<string[] | null> =>
  new Promise((resolve) => {
    const command = '(Get-CimInstance Win32_VideoController).Name'
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], { windowsHide: true, timeout: 20_000 }, (error, stdout) => resolve(error ? null : stdout.split(/\r?\n/)))
  })

export function createMachinePower(cards: () => Promise<string[] | null> = readCards) {
  let power: MachinePower | null = null
  return {
    /** null = chưa đọc xong hoặc không đọc được: coi như máy thường. */
    get: (): MachinePower | null => power,
    async detect(): Promise<void> {
      const names = await cards()
      if (!names) return log.warn('Không đọc được card màn hình: video nặng giảm xuống Full HD như máy thường')
      power = rateMachine(names, os.cpus().length, os.totalmem() / 1024 ** 3)
      log.info(`Máy chính: ${power.card ?? 'không có card màn hình'} · ${power.threads} luồng CPU · RAM ${power.ramGb} GB → video nặng giảm xuống ${power.videoHeight}p`)
    },
  }
}
