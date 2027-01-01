// Nhận slide qua dây HDMI (Daniel chốt 21/12): lưu lựa chọn (projectorStore → data/projectors.json), dựng lớp HDMI
// trong OBS (obsHdmi), báo lyricsService tính lại thứ lên hình. Lời tự động lấy chữ qua mạng (đọc chữ trên hình bỏ 24/12).
// Kiểu "Máy này" (25/12) dùng chung lớp đó, nguồn là màn hình máy chiếu, hoặc cửa sổ đang chiếu nếu máy có 1 màn hình (localSlides).
import { z } from 'zod'
import type { HdmiInput, HdmiSettingsPatch, HdmiState, LocalSettingsPatch, LocalState, SlideSource } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import { pictureBox, type Canvas } from './hdmiLayout'
import type { LocalSlides } from './localSlides'
import type { HdmiPlan, ObsHdmi } from './obsHdmi'
import { isAudioOnlyKind, isManagedSource } from './obsManaged'
import type { DisplayRoute } from './projectors/projectorDisplay'
import type { ProjectorStore } from './projectors/projectorStore'

const inputListSchema = z.object({ inputs: z.array(z.object({ inputName: z.string(), inputKind: z.string() })) })
const videoSchema = z.object({ baseWidth: z.number(), baseHeight: z.number() })
const OBS_FAILED = 'OBS chưa làm theo được lớp hình HDMI. Chờ vài giây rồi bấm lại; vẫn lỗi thì nhờ người kỹ thuật.'
const LOCAL_FAILED = 'OBS chưa lấy được hình trình chiếu trên máy này. Chờ vài giây rồi bấm lại; vẫn lỗi thì nhờ người kỹ thuật.'
const OBS_WAIT_MS = 1_500
const SOURCE_NAME: Record<SlideSource, string> = { network: 'mạng nội bộ', hdmi: 'dây HDMI', local: 'máy này' }

export interface HdmiServiceDeps {
  store: ProjectorStore
  /** obsService.request; OBS chưa nối thì ném lỗi. */
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  layers: Pick<ObsHdmi, 'apply' | 'exists' | 'remove'>
  local: Pick<LocalSlides, 'plan' | 'sync' | 'markDisconnected'> & { getState: () => LocalState }
  /** Cảnh hiện trên nút; OBS chưa nối = null. */
  getScenes: () => string[] | null
  /** Tính lại thứ lên hình (lyricsService.refreshDisplay). */
  onRoute: () => void
  /** Báo trang điều khiển. */
  onChange: () => void
  /** Vừa đổi cách hiện của kiểu "Máy này" (liveStage). */
  onLocalSettings?: () => void
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function createHdmiService({ store, request, layers, local, getScenes, onRoute, onChange, onLocalSettings = () => {} }: HdmiServiceDeps) {
  let inputs: HdmiInput[] = []
  let obsProblem: string | null = null

  const settings = () => store.hdmi()
  const usingHdmi = () => store.source() === 'hdmi'
  const usingLocal = () => store.source() === 'local'

  function plan(canvas: Canvas): HdmiPlan {
    if (usingLocal()) return local.plan(canvas)
    const s = settings()
    const on = usingHdmi()
    return {
      inputName: s.inputName,
      picture: on ? pictureBox(s.mode, s.corner, s.size, canvas) : null,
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
      if (usingHdmi() || usingLocal()) {
        const video = videoSchema.parse(await request('GetVideoSettings'))
        await layers.apply(plan({ width: video.baseWidth, height: video.baseHeight }), scenes)
      } else if (await layers.exists()) {
        await layers.remove()
        log.info('OBS: gỡ các cảnh _HDMI (không dùng dây HDMI)')
      }
      // Lời tự động không cần hình HDMI: thiếu nguồn cũng không báo.
      const { inputName: name, mode } = settings()
      const missing = usingHdmi() && (mode === 'window' || mode === 'full') && name !== null && !inputs.some((input) => input.name === name)
      obsProblem = missing ? `Không thấy nguồn "${name}" trong OBS. Chọn lại ở ô "Hình HDMI trong OBS".` : null
    } catch (error) {
      log.warn(`Lớp hình HDMI trong OBS lỗi: ${message(error)}`)
      obsProblem = usingLocal() ? LOCAL_FAILED : OBS_FAILED
    }
    onChange()
  }

  async function sync(): Promise<void> {
    onRoute()
    onChange()
    await syncObs()
  }

  return {
    getState: (): { source: SlideSource; hdmi: HdmiState; local: LocalState } => {
      const state = local.getState()
      return {
        source: store.source(),
        hdmi: { settings: settings(), inputs, problem: usingLocal() ? null : obsProblem },
        local: usingLocal() && obsProblem ? { ...state, problem: obsProblem } : state,
      }
    },
    /** Cho lyricsService: lớp "Lời bài hát" vẽ gì. */
    route: (): DisplayRoute => ({
      source: store.source(),
      hdmiMode: usingLocal() ? store.local().mode : settings().mode,
    }),

    /** PUT /api/lyrics/source */
    async setSource(source: SlideSource): Promise<void> {
      store.setSource(source)
      log.info(`Nhận slide qua: ${SOURCE_NAME[source]}`)
      local.sync()
      await sync()
    },
    /** PUT /api/lyrics/hdmi: chọn nguồn HDMI, cách hiện. */
    async update(patch: HdmiSettingsPatch): Promise<void> {
      if (patch.inputName && inputs.length > 0 && !inputs.some((input) => input.name === patch.inputName)) {
        throw new ServiceError('bad-request', 'Không thấy nguồn này trong OBS. Bấm F5 (điện thoại: kéo màn hình xuống) rồi chọn lại.')
      }
      store.updateHdmi(patch)
      await sync()
    },

    /** PUT /api/lyrics/local: chọn màn hình máy chiếu, cách hiện của kiểu "Máy này". */
    async updateLocal(patch: LocalSettingsPatch): Promise<void> {
      store.updateLocal(patch)
      onLocalSettings()
      // OBS chậm hay treo thì nút không bị khoá theo; lỗi (nếu có) hiện ở `problem`.
      await Promise.race([sync(), new Promise((resolve) => setTimeout(resolve, OBS_WAIT_MS))])
    },

    /** OBS vừa nối, danh sách cảnh đổi, hoặc lớp / cảnh phụ HDMI bị xoá trong OBS (obsHdmiWatch, 22/12). */
    refreshObs: (): Promise<void> => syncObs(),
    markDisconnected(): void {
      inputs = []
      obsProblem = null
      local.markDisconnected()
      onChange()
    },
  }
}

export type HdmiService = ReturnType<typeof createHdmiService>
