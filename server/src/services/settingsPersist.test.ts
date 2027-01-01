// Cài đặt phải còn nguyên sau khi tắt rồi bật lại phần mềm (Daniel gặp 1/1/2027): ghi file thật, đọc lại như lúc khởi động.
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { SettingsPatch } from '../../../shared/protocol'
import { readJsonFile, writeJsonFile } from '../lib/jsonFile'
import { createSettingsService, storedSettingsSchema } from './settingsService'

let dir = ''
beforeEach(() => void (dir = mkdtempSync(path.join(os.tmpdir(), 'live-cai-dat-'))))
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const boot = () => {
  const file = path.join(dir, 'settings.json')
  return createSettingsService({ initial: readJsonFile(file, storedSettingsSchema, { restream: {} }), save: (data) => writeJsonFile(file, data), env: { STANDBY_TEXT: 'x' }, readObsPassword: async () => undefined })
}

const CASES: SettingsPatch[] = [{ autoOpenObs: false }, { autoOpenObs: true }, { transition: 'cut' }, { transition: 'fade' }, { lightVideos: false }, { lightVideos: true }, { slideStyle: 'light' }, { slideStyle: 'full' }, { slideStyle: 'auto' }]

it('từng cài đặt, cả 2 chiều: bật lại phần mềm vẫn như vừa chọn, không làm đổi mục khác', async () => {
  for (const patch of CASES) {
    const before = await boot().view()
    await boot().update(patch)
    expect(await boot().view()).toEqual({ ...before, ...patch })
  }
})

it('stream key và mật khẩu OBS cũng còn', async () => {
  await boot().update({ youtube: { key: 'gia.khoa.1234' }, facebook: { key: 'gia.khoa.5678' }, obsPassword: 'mk' })
  await boot().update({ autoOpenObs: false })
  expect(await boot().view()).toMatchObject({ youtube: { keyHint: '1234' }, facebook: { keyHint: '5678' }, obsPassword: 'web', autoOpenObs: false })
})
