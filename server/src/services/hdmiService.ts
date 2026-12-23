// Nhận slide qua dây HDMI (Daniel chốt 21/12): lưu lựa chọn (projectorStore → data/projectors.json), dựng lớp HDMI
// trong OBS (obsHdmi), đọc chữ khi Lời tự động dùng cách "đọc chữ" (hdmiOcr), báo lyricsService tính lại thứ lên hình.
import { z } from 'zod'
import type { HdmiInput, HdmiSettingsPatch, HdmiState, SlideSource } from '../../../shared/protocol'
import { log } from '../lib/log'
import { joinWrappedLines } from '../lib/ocrEngine'
import { ServiceError } from '../lib/serviceError'
import { pictureBox, type Canvas } from './hdmiLayout'
import type { HdmiOcr } from './hdmiOcr'
import type { HdmiPlan, ObsHdmi } from './obsHdmi'
import { isAudioOnlyKind, isManagedSource } from './obsManaged'
import type { DisplayRoute, ProjectorDevice } from './projectors/projectorDisplay'
import type { ProjectorStore } from './projectors/projectorStore'

const inputListSchema = z.object({ inputs: z.array(z.object({ inputName: z.string(), inputKind: z.string() })) })
const videoSchema = z.object({ baseWidth: z.number(), baseHeight: z.number() })
const OBS_FAILED = 'OBS chưa làm theo được lớp hình HDMI. Chờ vài giây rồi bấm lại; vẫn lỗi thì nhờ người kỹ thuật.'

export interface HdmiServiceDeps {
  store: ProjectorStore
  /** obsService.request; OBS chưa nối thì ném lỗi. */
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  layers: Pick<ObsHdmi, 'apply' | 'exists' | 'remove'>
  ocr: Pick<HdmiOcr, 'start' | 'stop'>
  /** Cảnh hiện trên nút; OBS chưa nối = null. */
  getScenes: () => string[] | null
  /** Tính lại thứ lên hình (lyricsService.refreshDisplay). */
  onRoute: () => void
  /** Báo trang điều khiển. */
  onChange: () => void
  now?: () => number
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function createHdmiService({ store, request, layers, ocr, getScenes, onRoute, onChange, now = Date.now }: HdmiServiceDeps) {
  let inputs: HdmiInput[] = []
  let obsProblem: string | null = null
  let ocrProblem: string | null = null
  let ocrText: string | null = null
  let ocrDevice: ProjectorDevice | null = null
  let ocrCount = 0

  const settings = () => store.hdmi()
  const usingHdmi = () => store.source() === 'hdmi'

  function plan(canvas: Canvas): HdmiPlan {
    const s = settings()
    const on = usingHdmi()
    return {
      inputName: s.inputName,
      picture: on ? pictureBox(s.mode, s.corner, s.size, canvas) : null,
      chroma: on && s.chroma,
    }
  }

  async function loadInputs(): Promise<void> {
    const { inputs: list } = inputListSchema.parse(await request('GetInputList'))
    inputs = list
      .filter((input) => !isManagedSource(input.inputName) && !isAudioOnlyKind(input.inputKind))
      .map((input) => ({ name: input.inputName, kind: input.inputKind }))
  }

  /**
   * Đưa OBS về đúng lựa chọn hiện tại (Daniel chốt 22/12): đang chọn Dây HDMI thì tự thêm cảnh _HDMI (kể cả lúc vừa vào
   * chương trình), chọn Mạng nội bộ thì gỡ hết; chưa từng dùng HDMI thì không đụng vào cảnh của người vận hành.
   */
  async function syncObs(): Promise<void> {
    const scenes = getScenes()
    if (!scenes) return
    try {
      await loadInputs()
      if (usingHdmi()) {
        const video = videoSchema.parse(await request('GetVideoSettings'))
        await layers.apply(plan({ width: video.baseWidth, height: video.baseHeight }), scenes)
      } else if (await layers.exists()) {
        await layers.remove()
        log.info('OBS: gỡ các cảnh _HDMI (không dùng dây HDMI)')
      }
      const name = settings().inputName
      const missing = usingHdmi() && name !== null && !inputs.some((input) => input.name === name)
      obsProblem = missing ? `Không thấy nguồn "${name}" trong OBS. Bấm "Chọn nguồn OBS" để chọn lại.` : null
    } catch (error) {
      log.warn(`Lớp hình HDMI trong OBS lỗi: ${message(error)}`)
      obsProblem = OBS_FAILED
    }
    onChange()
  }

  function syncOcr(): void {
    const { mode, lyricsMethod, inputName } = settings()
    if (usingHdmi() && mode === 'lyrics' && lyricsMethod === 'ocr' && inputName && getScenes()) {
      ocr.start(inputName)
      return
    }
    ocr.stop()
    ocrText = ocrDevice = ocrProblem = null
  }

  async function sync(): Promise<void> {
    syncOcr()
    onRoute()
    onChange()
    await syncObs()
  }

  return {
    getState: (): { source: SlideSource; hdmi: HdmiState } => ({
      source: store.source(),
      hdmi: { settings: settings(), inputs, problem: ocrProblem ?? obsProblem, ocrText },
    }),
    /** Cho lyricsService: lớp "Lời bài hát" vẽ gì. */
    route: (): DisplayRoute => ({
      source: store.source(),
      hdmiMode: settings().mode,
      method: settings().lyricsMethod,
      ocr: ocrDevice,
    }),

    /** PUT /api/lyrics/source */
    async setSource(source: SlideSource): Promise<void> {
      store.setSource(source)
      log.info(`Nhận slide qua: ${source === 'hdmi' ? 'dây HDMI' : 'mạng nội bộ'}`)
      await sync()
    },
    /** PUT /api/lyrics/hdmi: chọn nguồn HDMI, cách hiện, cách lấy chữ. */
    async update(patch: HdmiSettingsPatch): Promise<void> {
      if (patch.inputName && inputs.length > 0 && !inputs.some((input) => input.name === patch.inputName)) {
        throw new ServiceError('bad-request', 'Không thấy nguồn này trong OBS. Bấm F5 (điện thoại: kéo màn hình xuống) rồi chọn lại.')
      }
      store.updateHdmi(patch)
      await sync()
    },

    /** OBS vừa nối, danh sách cảnh đổi, hoặc lớp / cảnh phụ HDMI bị xoá trong OBS (obsHdmiWatch, 22/12). */
    refreshObs: async (): Promise<void> => {
      syncOcr()
      await syncObs()
    },
    markDisconnected(): void {
      ocr.stop()
      inputs = []
      obsProblem = null
      onChange()
    },

    /** hdmiOcr đọc được chữ của slide mới: coi như 1 máy trình chiếu ảo vừa đổi slide. */
    receiveOcrText(raw: string): void {
      const text = joinWrappedLines(raw)
      ocrText = text
      const slide = { text, index: ++ocrCount, total: null, ctx: { app: 'powerpoint' as const } }
      ocrDevice = { id: 'hdmi:ocr', name: 'Hình HDMI', app: 'powerpoint', online: true, problem: null, slide, slideChangedAt: now(), image: null }
      onRoute()
      onChange()
    },
    receiveOcrProblem(problem: string | null): void {
      ocrProblem = problem
      onChange()
    },
  }
}

export type HdmiService = ReturnType<typeof createHdmiService>
