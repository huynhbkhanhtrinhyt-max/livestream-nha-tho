// Chỗ đặt cửa sổ chiếu của FreeShow khi máy chính chỉ có 1 màn hình (Daniel chốt 26/12, nút [Chỉnh giúp FreeShow]). Đọc mã + thử FreeShow
// 1.6.8: cửa sổ chiếu đặt ở màn hình chính mà FreeShow đang mở to thì nó không chịu chiếu, báo "Could not show output window on current
// display". Đặt hẳn ra NGOÀI màn hình thì bấm nút chiếu là chiếu luôn, không che gì, OBS vẫn quay được cửa sổ đó (đã đo: chạy đều, không
// đen). Cắm máy chiếu vào thì FreeShow thấy chỗ đó không thuộc màn hình nào nên tự đưa sang màn hình thứ 2 (chỉ khi có đúng 1 cửa sổ chiếu).
import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import { log } from '../../lib/log'
import { ServiceError } from '../../lib/serviceError'
import type { FreeshowApp } from '../../lib/freeshowApp'

/** Xa mọi màn hình thật, vẫn dưới giới hạn toạ độ 32767 của Windows khi màn hình phóng 200–300%. */
export const OFF_SCREEN_X = 10_000
export const CLOSE_WAIT_MS = 20_000
const POLL_MS = 250

const boundsSchema = z.looseObject({ x: z.number(), y: z.number(), width: z.number(), height: z.number() })
const outputSchema = z.looseObject({
  enabled: z.boolean().optional(),
  invisible: z.boolean().optional(),
  stageOutput: z.string().optional(),
  boundsLocked: z.boolean().optional(),
  forcedResolution: z.unknown().optional(),
  bounds: boundsSchema,
})
const settingsSchema = z.looseObject({ outputs: z.record(z.string(), outputSchema) })
type Settings = z.infer<typeof settingsSchema>

const NOT_SIMPLE = 'FreeShow trên máy này đặt cửa sổ chiếu theo kiểu riêng nên không tự chỉnh được. Thu cửa sổ FreeShow nhỏ lại (chưa tới nửa màn hình) rồi bấm Ctrl + O.'
const NO_SETTINGS = 'Không đọc được cài đặt của FreeShow. Thu cửa sổ FreeShow nhỏ lại (chưa tới nửa màn hình) rồi bấm Ctrl + O.'

/** Các cửa sổ chiếu thật (không tính loại chỉ gửi qua mạng, FreeShow không mở cửa sổ cho nó). */
const windows = (settings: Settings) => Object.entries(settings.outputs).filter(([, output]) => output.enabled !== false && !output.invisible)

/** Màn hình chính luôn bắt đầu ở 0,0: cửa sổ chiếu chồng quá nửa lên đó là FreeShow không chịu chiếu. */
export function isOnMainScreen(settings: Settings): boolean {
  return windows(settings).some(([, { bounds, boundsLocked }]) => !boundsLocked && Math.abs(bounds.x) < bounds.width / 2 && Math.abs(bounds.y) < bounds.height / 2)
}

/** Đặt cửa sổ chiếu ra ngoài màn hình; mọi cài đặt khác giữ nguyên. */
export function moveOffScreen(settings: Settings): Settings {
  const shown = windows(settings)
  if (shown.length !== 1 || shown[0][1].forcedResolution) throw new ServiceError('conflict', NOT_SIMPLE)
  const [id, output] = shown[0]
  const bounds = { ...output.bounds, x: OFF_SCREEN_X, y: 0, width: output.bounds.width || 1920, height: output.bounds.height || 1080 }
  // `screen` trống: giống hệt lúc tự gõ X trong FreeShow (Choose screen → Change output values).
  return { ...settings, outputs: { ...settings.outputs, [id]: { ...output, bounds, screen: null, boundsLocked: false } } }
}

export interface FreeshowPlaceDeps {
  /** settings.json của FreeShow (%APPDATA%\freeshow). */
  file: string
  /** Chỗ giữ bản cũ trước khi sửa. */
  backupDir: string
  app: FreeshowApp
  now?: () => Date
  closeWaitMs?: number
}

export function createFreeshowPlace({ file, backupDir, app, now = () => new Date(), closeWaitMs = CLOSE_WAIT_MS }: FreeshowPlaceDeps) {
  let blocked = false
  let fixing = false

  const read = async (): Promise<Settings> => settingsSchema.parse(JSON.parse(await readFile(file, 'utf8')))

  async function closeApp(pid: number): Promise<void> {
    await app.close(pid).catch(() => {})
    for (let waited = 0; app.isRunning(pid); waited += POLL_MS) {
      if (waited >= closeWaitMs) throw new ServiceError('not-ready', 'FreeShow chưa đóng được, có thể đang hỏi lưu bài. Trả lời trong FreeShow rồi bấm lại.')
      await new Promise((resolve) => setTimeout(resolve, POLL_MS))
    }
  }

  async function save(settings: Settings): Promise<void> {
    await mkdir(backupDir, { recursive: true })
    await copyFile(file, path.join(backupDir, `settings-${now().toISOString().replace(/[:.]/g, '-')}.json`))
    const temp = `${file}.live-nha-tho`
    await writeFile(temp, JSON.stringify(settings, null, '\t'), 'utf8')
    await rename(temp, file)
  }

  return {
    /** Cửa sổ chiếu đang đặt ở màn hình chính (theo lần xem gần nhất). */
    isBlocked: () => blocked,
    /** Xem lại file cài đặt; chưa cài FreeShow thì coi như không bị chặn. */
    async check(): Promise<void> {
      blocked = await read().then(isOnMainScreen, () => false)
    },
    /** Đóng FreeShow → sửa chỗ đặt cửa sổ chiếu → mở lại. */
    async fix(): Promise<void> {
      if (fixing) throw new ServiceError('conflict', 'Đang chỉnh FreeShow, chờ vài giây.')
      fixing = true
      try {
        const before = await read().catch(() => null)
        if (!before) throw new ServiceError('not-ready', NO_SETTINGS)
        moveOffScreen(before) // không chỉnh được thì báo ngay, đừng đóng FreeShow
        const running = await app.find()
        if (running) await closeApp(running.pid)
        try {
          await save(moveOffScreen(await read())) // đọc lại: FreeShow vừa ghi file lúc thoát
          blocked = false
          log.info('FreeShow: đã đặt cửa sổ chiếu ra ngoài màn hình (máy 1 màn hình)')
        } finally {
          if (running) app.open(running.exe)
        }
      } finally {
        fixing = false
      }
    },
  }
}

export type FreeshowPlace = ReturnType<typeof createFreeshowPlace>
