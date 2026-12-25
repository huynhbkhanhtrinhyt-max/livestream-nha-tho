// Nhớ máy nào đang lên hình và cách hiện của từng máy (Daniel chọn "mỗi máy nhớ cách hiện riêng", 18/12), cùng cách
// nhận slide (mạng / HDMI / máy này) và cài đặt hình HDMI (21/12), hình của máy này (25/12). Lưu ở data/projectors.json (gitignore) để tắt/bật vẫn giữ.
import { z } from 'zod'
import {
  DEFAULT_HDMI_SETTINGS,
  DEFAULT_LOCAL_SETTINGS,
  DEFAULT_PROJECTOR_SETTINGS,
  hdmiSettingsSchema,
  localSettingsSchema,
  projectorSettingsSchema,
  slideSourceSchema,
  type HdmiSettings,
  type HdmiSettingsPatch,
  type LocalSettings,
  type LocalSettingsPatch,
  type ProjectorSettings,
  type ProjectorSettingsPatch,
  type SlideSource,
} from '../../../../shared/protocol'

export const storedProjectorsSchema = z.object({
  activeId: z.string().nullable(),
  settings: z.record(z.string(), projectorSettingsSchema),
  // File ghi trước 21/12 không có 2 trường này: dùng mặc định (không coi là file hỏng). File ghi trước 24/12 có thêm
  // `lyricsMethod` (cách lấy chữ, đã bỏ): zod tự bỏ qua, giữ các lựa chọn khác.
  source: slideSourceSchema.default('network'),
  hdmi: hdmiSettingsSchema.partial().default({}),
  // Kiểu "Máy này" (25/12).
  local: localSettingsSchema.partial().default({}),
})
export type StoredProjectors = z.infer<typeof storedProjectorsSchema>
export const EMPTY_PROJECTORS: StoredProjectors = { activeId: null, settings: {}, source: 'network', hdmi: {}, local: {} }

export interface ProjectorStoreDeps {
  initial?: StoredProjectors
  save?: (data: StoredProjectors) => void
}

export function createProjectorStore({ initial = EMPTY_PROJECTORS, save = () => {} }: ProjectorStoreDeps = {}) {
  let data: StoredProjectors = initial

  function commit(next: StoredProjectors): void {
    data = next
    save(data)
  }

  return {
    activeId: (): string | null => data.activeId,
    setActive(id: string | null): void {
      if (id !== data.activeId) commit({ ...data, activeId: id })
    },
    settingsOf: (id: string): ProjectorSettings => data.settings[id] ?? DEFAULT_PROJECTOR_SETTINGS,
    update(id: string, patch: ProjectorSettingsPatch): ProjectorSettings {
      const next = { ...(data.settings[id] ?? DEFAULT_PROJECTOR_SETTINGS), ...patch }
      commit({ ...data, settings: { ...data.settings, [id]: next } })
      return next
    },
    /** Gỡ máy khỏi danh sách: quên luôn cách hiện; đang lên hình thì bỏ chọn. */
    forget(id: string): void {
      const settings = Object.fromEntries(Object.entries(data.settings).filter(([key]) => key !== id))
      commit({ ...data, activeId: data.activeId === id ? null : data.activeId, settings })
    },

    source: (): SlideSource => data.source,
    setSource(source: SlideSource): void {
      if (source !== data.source) commit({ ...data, source })
    },
    hdmi: (): HdmiSettings => ({ ...DEFAULT_HDMI_SETTINGS, ...data.hdmi }),
    updateHdmi(patch: HdmiSettingsPatch): HdmiSettings {
      const next = { ...DEFAULT_HDMI_SETTINGS, ...data.hdmi, ...patch }
      commit({ ...data, hdmi: next })
      return next
    },
    local: (): LocalSettings => ({ ...DEFAULT_LOCAL_SETTINGS, ...data.local }),
    updateLocal(patch: LocalSettingsPatch): LocalSettings {
      const next = { ...DEFAULT_LOCAL_SETTINGS, ...data.local, ...patch }
      commit({ ...data, local: next })
      return next
    },
  }
}

export type ProjectorStore = ReturnType<typeof createProjectorStore>
