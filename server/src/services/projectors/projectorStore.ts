// Nhớ máy nào đang lên hình và cách hiện của từng máy (Daniel chọn "mỗi máy nhớ cách hiện riêng", 18/12).
// Lưu ở data/projectors.json (gitignore) để tắt/bật hệ thống live vẫn giữ.
import { z } from 'zod'
import {
  DEFAULT_PROJECTOR_SETTINGS,
  projectorSettingsSchema,
  type ProjectorSettings,
  type ProjectorSettingsPatch,
} from '../../../../shared/protocol'

export const storedProjectorsSchema = z.object({
  activeId: z.string().nullable(),
  settings: z.record(z.string(), projectorSettingsSchema),
})
export type StoredProjectors = z.infer<typeof storedProjectorsSchema>
export const EMPTY_PROJECTORS: StoredProjectors = { activeId: null, settings: {} }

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
      commit({ activeId: data.activeId === id ? null : data.activeId, settings })
    },
  }
}

export type ProjectorStore = ReturnType<typeof createProjectorStore>
