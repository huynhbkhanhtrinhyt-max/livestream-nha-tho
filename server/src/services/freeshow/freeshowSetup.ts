// Nút [Chỉnh giúp FreeShow] (Daniel chốt 26/12): FreeShow trên máy chính đã sẵn sàng cho kiểu "Máy này" chưa, chưa thì đóng nó, sửa cài đặt rồi
// mở lại. Hai thứ cần chỉnh nằm ở freeshowSettings.ts: chỗ đặt cửa sổ chiếu (máy 1 màn hình) và API (bảng slide, phím ← →).
import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { FreeshowApi } from '../../../../shared/protocol'
import type { FreeshowApp } from '../../lib/freeshowApp'
import { log } from '../../lib/log'
import { ServiceError } from '../../lib/serviceError'
import { freeshowSettingsSchema, improve, isApiOn, isOnMainScreen, type FreeshowSettings } from './freeshowSettings'

export const CLOSE_WAIT_MS = 20_000
/** Đã bật API trong cài đặt mà cổng chưa mở: FreeShow đang khởi động, chờ tối đa chừng này rồi mới coi là chưa bật. */
export const START_MS = 30_000
const POLL_MS = 250

const NO_SETTINGS = 'Không đọc được cài đặt của FreeShow. Mở FreeShow lên 1 lần rồi bấm lại.'

export interface FreeshowSetupDeps {
  /** settings.json của FreeShow (%APPDATA%\freeshow). */
  file: string
  /** Chỗ giữ bản cũ trước khi sửa. */
  backupDir: string
  app: FreeshowApp
  /** Cổng API của FreeShow đang mở. Tin cổng hơn file: bật / tắt trong FreeShow thì tới lúc thoát nó mới ghi file. */
  apiOpen: () => Promise<boolean>
  now?: () => number
  closeWaitMs?: number
}

export function createFreeshowSetup({ file, backupDir, app, apiOpen, now = Date.now, closeWaitMs = CLOSE_WAIT_MS }: FreeshowSetupDeps) {
  let onMainScreen = false
  let refused = false
  let api: FreeshowApi = 'on'
  let startingSince: number | null = null
  let fixing = false

  const read = async (): Promise<FreeshowSettings> => freeshowSettingsSchema.parse(JSON.parse(await readFile(file, 'utf8')))

  async function readApi(settings: FreeshowSettings | null): Promise<FreeshowApi> {
    if (await apiOpen()) {
      startingSince = null
      return 'on'
    }
    if (!settings || !isApiOn(settings)) return 'off'
    startingSince ??= now()
    return now() - startingSince < START_MS ? 'starting' : 'off'
  }

  async function closeApp(pid: number): Promise<void> {
    await app.close(pid).catch(() => {})
    for (let waited = 0; app.isRunning(pid); waited += POLL_MS) {
      if (waited >= closeWaitMs) throw new ServiceError('not-ready', 'FreeShow chưa đóng được, có thể đang hỏi lưu bài. Trả lời trong FreeShow rồi bấm lại.')
      await new Promise((resolve) => setTimeout(resolve, POLL_MS))
    }
  }

  async function save(settings: FreeshowSettings): Promise<void> {
    await mkdir(backupDir, { recursive: true })
    await copyFile(file, path.join(backupDir, `settings-${new Date(now()).toISOString().replace(/[:.]/g, '-')}.json`))
    const temp = `${file}.live-nha-tho`
    await writeFile(temp, JSON.stringify(settings, null, '\t'), 'utf8')
    await rename(temp, file)
  }

  /** Đóng FreeShow nếu đang mở (nó ghi đè file cài đặt lúc thoát), làm việc này rồi mở lại. */
  async function whileClosed(task: () => Promise<void>): Promise<void> {
    if (fixing) throw new ServiceError('conflict', 'Đang chỉnh FreeShow, chờ vài giây.')
    fixing = true
    try {
      const running = await app.find()
      if (running) await closeApp(running.pid)
      try {
        await task()
      } finally {
        if (running) app.open(running.exe)
      }
    } finally {
      fixing = false
    }
  }

  return {
    whileClosed,
    /** Cửa sổ chiếu đang đặt ở màn hình chính (theo lần xem gần nhất): bấm chiếu là FreeShow báo lỗi. */
    isBlocked: () => onMainScreen,
    /** Đã bảo chiếu mà không thấy cửa sổ chiếu nào mở ra (vd vừa chọn lại màn hình trong FreeShow, chưa ghi file). */
    isRefused: () => refused,
    setRefused: (next: boolean): void => void (refused = next),
    api: () => api,
    /** Xem lại; chưa cài hoặc chưa mở FreeShow (`opened`) thì coi như không có gì phải chỉnh. */
    async check(opened: boolean): Promise<void> {
      if (fixing) return
      const settings = await read().catch(() => null)
      onMainScreen = settings !== null && isOnMainScreen(settings)
      if (opened) api = await readApi(settings)
      else {
        api = 'on'
        startingSince = null
      }
    },
    /** Đóng FreeShow → bật API, máy 1 màn hình thì dời cửa sổ chiếu nếu cần → mở lại. */
    async fix(oneScreen: boolean): Promise<void> {
      const better = (settings: FreeshowSettings) => improve(settings, oneScreen && (refused || isOnMainScreen(settings)))
      const before = fixing ? null : await read().catch(() => null)
      if (!before && !fixing) throw new ServiceError('not-ready', NO_SETTINGS)
      if (before) better(before) // không chỉnh được thì báo ngay, đừng đóng FreeShow
      await whileClosed(async () => {
        await save(better(await read())) // đọc lại: FreeShow vừa ghi file lúc thoát
        onMainScreen = false
        refused = false
        api = 'starting'
        startingSince = now()
        log.info(`FreeShow: đã bật API${oneScreen ? ', cửa sổ chiếu không nằm ở màn hình chính' : ''}`)
      })
    },
  }
}

export type FreeshowSetup = ReturnType<typeof createFreeshowSetup>
