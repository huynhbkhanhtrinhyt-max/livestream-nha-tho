import { expect, it } from 'vitest'
import { createSettingsService } from './settingsService'

const settings = (slideStyle?: 'auto' | 'full') => createSettingsService({ initial: { restream: {}, ...(slideStyle && { slideStyle }) }, save: () => {}, env: { STANDBY_TEXT: 'x' }, readObsPassword: async () => undefined })

it('chưa ai chọn thì Nhẹ máy ở mọi máy; đã tự chọn thì giữ nguyên (Daniel chốt 2/1/2027)', () => {
  expect(settings().slideStyle()).toBe('light')
  expect(settings('full').slideStyle()).toBe('full')
  expect(settings('auto').slideStyle()).toBe('auto')
})
