import { describe, expect, it } from 'vitest'
import { localSettingsPatchSchema } from '../../../../shared/protocol'
import { createProjectorStore, storedProjectorsSchema } from './projectorStore'

describe('nhớ cách hiện của máy trình chiếu', () => {
  it('file lưu trước 26/12 (còn xoá nền xanh) vẫn đọc được, giữ các lựa chọn khác', () => {
    const old = { mode: 'window', chroma: true, corner: 'bottom-left', size: 'large' }
    const initial = storedProjectorsSchema.parse({ activeId: 'ppt:MAY-1', settings: { 'ppt:MAY-1': old }, source: 'local', hdmi: { ...old, inputName: 'USB Video' }, local: { ...old, screenId: null } })
    const store = createProjectorStore({ initial })
    const kept = { mode: 'window', corner: 'bottom-left', size: 'large' }
    expect(store.settingsOf('ppt:MAY-1')).toEqual(kept)
    expect(store.hdmi()).toEqual({ ...kept, inputName: 'USB Video' })
    expect(store.local()).toEqual({ ...kept, screenId: null })
    expect(store.source()).toBe('local')
  })

  it('đổi cách hiện của "Máy này" không đưa lựa chọn nền máy chiếu về mặc định', () => {
    const store = createProjectorStore()
    store.updateLocal(localSettingsPatchSchema.parse({ corner: 'bottom-left' }))
    store.updateLocal(localSettingsPatchSchema.parse({ mode: 'full' }))
    expect(store.local()).toMatchObject({ corner: 'bottom-left', mode: 'full' })
    expect(storedProjectorsSchema.parse({ activeId: null, settings: {}, local: { mode: 'full' } }).local).toEqual({ mode: 'full' })
  })
})
