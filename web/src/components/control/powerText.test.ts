import { describe, expect, it } from 'vitest'
import { levelOf, powerAdvice } from './powerText'

const power = { level: 'heavy' as const, cpu: 95, ramUsedGb: 8, ramGb: 16 }
const app = (name: string, cpu: number) => ({ name, cpu, ramMb: 100 })

describe('sức máy (Daniel yêu cầu 1/1/2027)', () => {
  it('khuyên đóng phần mềm ngoài, không bao giờ bảo đóng OBS hay PowerPoint', () => {
    expect(powerAdvice('heavy', power, { gpu: 10, apps: [app('OBS', 50), app('Chrome', 30)] }, false)).toBe('Đóng bớt Chrome cho nhẹ máy.')
    expect(powerAdvice('heavy', power, { gpu: 10, apps: [app('OBS', 50), app('PowerPoint', 30)] }, false)).toMatch(/chiếu PowerPoint bằng ảnh/)
    expect(powerAdvice('busy', { ...power, ramUsedGb: 15.5 }, null, false)).toMatch(/RAM gần đầy/)
    expect(powerAdvice('ok', power, null, false)).toBe('Máy đang chạy tốt.')
  })
  it('hình live giật là quá tải dù CPU còn trống', () => {
    expect(levelOf({ ...power, level: 'ok' }, { cause: 'encoder', droppedPercent: 20, heavyCameras: [], obsFps: 30 })).toBe('heavy')
    expect(levelOf({ ...power, level: 'ok' }, null)).toBe('ok')
  })
})
