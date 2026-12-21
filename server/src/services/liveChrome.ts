// Nút "Mở Chrome cho live" (Daniel chốt 21/12 + 22/12): mở Chrome riêng (lib/chrome.ts) và TỰ THÊM nguồn
// "Chrome cho live" (Window Capture cửa sổ Chrome đó) vào cảnh đang phát ở dạng ẨN, phủ vừa khung hình. Người vận hành
// chọn video xong thì bấm nút nguồn đó trong "Nguồn trong cảnh" để chiếu. Đã thử với OBS 33.0.3 (22/12): cửa sổ mới
// hiện trong danh sách Window của OBS sau ~2 giây ("Untitled" rồi "YouTube - Google Chrome").
import { z } from 'zod'
import { LIVE_CHROME_SOURCE, type LiveChromeResult } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import { obsErrorCode } from './obsClient'

/** Chụp kiểu "Modern (WGC)": chụp được Chrome có tăng tốc phần cứng (kiểu cũ BitBlt ra hình đen). */
export const METHOD_WGC = 2
/** "Khớp tiêu đề, không thì tìm cửa sổ cùng chương trình": tiêu đề Chrome đổi theo tên video. */
export const PRIORITY_SAME_EXE = 2
export const WINDOW_WAIT_MS = 12_000
const POLL_MS = 500
const OBS_RESOURCE_NOT_FOUND = 600

const inputListSchema = z.object({ inputs: z.array(z.object({ inputName: z.string() })) })
const createdSchema = z.object({ sceneItemId: z.number() })
const videoSchema = z.object({ baseWidth: z.number(), baseHeight: z.number() })
const specialSchema = z.object({ desktop1: z.string().nullable().optional(), desktop2: z.string().nullable().optional() })
const muteSchema = z.object({ inputMuted: z.boolean() })
const itemsSchema = z.object({ propertyItems: z.array(z.object({ itemValue: z.unknown() })) })
const currentWindowSchema = z.object({ inputSettings: z.object({ window: z.string().optional() }) })

type Request = (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>

export interface LiveChromeDeps {
  /** obsService.request (OBS chưa nối thì ném lỗi). */
  request: Request
  /** Cảnh đang phát; OBS chưa sẵn sàng = null. */
  currentScene: () => string | null
  /** Đường dẫn chrome.exe; chưa cài = null. */
  findChrome: () => string | null
  /** Mở cửa sổ Chrome cho live (tiến trình chạy riêng). */
  launch: (chromePath: string) => void
  sleep?: (ms: number) => Promise<void>
  now?: () => number
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))
const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Giá trị ô "Window" của OBS là "tiêu đề:lớp:chương trình"; chỉ lấy cửa sổ của chrome.exe. */
export const isChromeWindow = (value: string): boolean => /:chrome\.exe$/i.test(value)
const titleOf = (value: string) => value.split(':')[0] ?? ''

const isYoutube = (value: string) => /youtube/i.test(titleOf(value))

/**
 * Cửa sổ Chrome mới (nhiều hơn so với trước khi bấm nút), đã vào YouTube. Đếm theo số cửa sổ cùng tiêu đề, nên Chrome
 * thường đang mở YouTube (cùng tiêu đề "YouTube - Google Chrome") không làm lẫn.
 */
export function pickNewWindow(before: readonly string[], now: string[]): string | null {
  const left = new Map<string, number>()
  for (const value of before) left.set(value, (left.get(value) ?? 0) + 1)
  for (const value of now) {
    if (!isChromeWindow(value)) continue
    const count = left.get(value) ?? 0
    if (count > 0) left.set(value, count - 1)
    else if (isYoutube(value)) return value
  }
  return null
}

export function createLiveChrome({ request, currentScene, findChrome, launch, sleep = defaultSleep, now = Date.now }: LiveChromeDeps) {
  async function chromeWindows(): Promise<string[]> {
    const { propertyItems } = itemsSchema.parse(
      await request('GetInputPropertiesListPropertyItems', { inputName: LIVE_CHROME_SOURCE, propertyName: 'window' }),
    )
    return propertyItems.map((item) => item.itemValue).filter((value): value is string => typeof value === 'string' && isChromeWindow(value))
  }

  /** OBS đang thu "Desktop Audio" (không tắt tiếng) thì tiếng YouTube đã vào sẵn; thu thêm theo cửa sổ sẽ bị đôi tiếng. */
  async function desktopAudioOn(): Promise<boolean> {
    const special = specialSchema.parse(await request('GetSpecialInputs'))
    for (const name of [special.desktop1, special.desktop2]) {
      if (!name) continue
      if (!muteSchema.parse(await request('GetInputMute', { inputName: name })).inputMuted) return true
    }
    return false
  }

  /** Co nguồn vừa khung hình (giữ tỉ lệ), dù cửa sổ Chrome to nhỏ thế nào. */
  async function fit(sceneName: string, sceneItemId: number): Promise<void> {
    const video = videoSchema.parse(await request('GetVideoSettings'))
    await request('SetSceneItemTransform', {
      sceneName,
      sceneItemId,
      sceneItemTransform: {
        boundsType: 'OBS_BOUNDS_SCALE_INNER',
        boundsWidth: video.baseWidth,
        boundsHeight: video.baseHeight,
        boundsAlignment: 0,
        alignment: 5,
        positionX: 0,
        positionY: 0,
      },
    })
  }

  async function inScene(sceneName: string): Promise<boolean> {
    try {
      await request('GetSceneItemId', { sceneName, sourceName: LIVE_CHROME_SOURCE })
      return true
    } catch (error) {
      if (obsErrorCode(error) === OBS_RESOURCE_NOT_FOUND) return false
      throw error
    }
  }

  /** Thêm nguồn (ẩn) vào cảnh nếu chưa có. Trả 'added' | 'existing'. */
  async function ensureSource(sceneName: string): Promise<'added' | 'existing'> {
    const { inputs } = inputListSchema.parse(await request('GetInputList'))
    if (!inputs.some((input) => input.inputName === LIVE_CHROME_SOURCE)) {
      const inputSettings = { method: METHOD_WGC, priority: PRIORITY_SAME_EXE, cursor: false, capture_audio: !(await desktopAudioOn()) }
      const created = await request('CreateInput', {
        sceneName,
        inputName: LIVE_CHROME_SOURCE,
        inputKind: 'window_capture',
        inputSettings,
        sceneItemEnabled: false,
      })
      await fit(sceneName, createdSchema.parse(created).sceneItemId)
      log.info(`OBS: thêm nguồn "${LIVE_CHROME_SOURCE}" (đang ẩn) vào cảnh ${sceneName}`)
      return 'added'
    }
    if (await inScene(sceneName)) return 'existing'
    const created = await request('CreateSceneItem', { sceneName, sourceName: LIVE_CHROME_SOURCE, sceneItemEnabled: false })
    await fit(sceneName, createdSchema.parse(created).sceneItemId)
    log.info(`OBS: thêm nguồn "${LIVE_CHROME_SOURCE}" (đang ẩn) vào cảnh ${sceneName}`)
    return 'added'
  }

  async function point(window: string): Promise<string> {
    await request('SetInputSettings', { inputName: LIVE_CHROME_SOURCE, inputSettings: { window } })
    log.info(`OBS: nguồn "${LIVE_CHROME_SOURCE}" chụp cửa sổ ${titleOf(window)}`)
    return window
  }

  /** Chờ cửa sổ Chrome mới hiện trong OBS rồi trỏ nguồn vào đúng cửa sổ đó (không nhầm Chrome thường). */
  async function pointAtNewWindow(before: readonly string[]): Promise<string | null> {
    const deadline = now() + WINDOW_WAIT_MS
    while (now() < deadline) {
      await sleep(POLL_MS)
      const picked = pickNewWindow(before, await chromeWindows())
      if (picked) return point(picked)
    }
    // Không thấy cửa sổ mới (vd bấm lần 2, Chrome cho live đã mở sẵn): nguồn đã chụp 1 cửa sổ thì giữ nguyên;
    // nguồn mới chưa có cửa sổ nào thì lấy cửa sổ Chrome đang ở YouTube.
    const current = currentWindowSchema.parse(await request('GetInputSettings', { inputName: LIVE_CHROME_SOURCE })).inputSettings.window
    const fallback = (await chromeWindows()).filter(isYoutube).at(-1)
    if (!current && fallback) return point(fallback)
    if (!current) log.warn(`OBS: chưa thấy cửa sổ Chrome cho live sau ${WINDOW_WAIT_MS / 1000} giây`)
    return null
  }

  return {
    /** POST /api/obs/youtube. OBS lỗi thì vẫn mở Chrome (người vận hành tự thêm nguồn như trước). */
    async open(): Promise<LiveChromeResult & { pointing: Promise<string | null> | null }> {
      const chromePath = findChrome()
      if (!chromePath) throw new ServiceError('conflict', 'Máy chính chưa cài Google Chrome. Nhờ người kỹ thuật cài Chrome rồi bấm lại.')
      const scene = currentScene()
      let prepared: { source: 'added' | 'existing'; before: string[] } | null = null
      if (scene) {
        try {
          const source = await ensureSource(scene)
          prepared = { source, before: await chromeWindows() }
        } catch (error) {
          log.warn(`OBS chưa thêm được nguồn "${LIVE_CHROME_SOURCE}": ${message(error)}`)
        }
      }
      launch(chromePath)
      log.info('Mở Chrome riêng cho live (YouTube)')
      if (!prepared) return { source: 'no-obs', scene: null, pointing: null }
      const pointing = pointAtNewWindow(prepared.before).catch((error: unknown) => {
        log.warn(`OBS chưa trỏ được nguồn "${LIVE_CHROME_SOURCE}" vào cửa sổ Chrome: ${message(error)}`)
        return null
      })
      return { source: prepared.source, scene, pointing }
    },
  }
}

export type LiveChrome = ReturnType<typeof createLiveChrome>
