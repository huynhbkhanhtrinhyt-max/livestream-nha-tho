import { describe, expect, it } from 'vitest'
import { frameStyle, toFrame } from './showStyle'

describe('số đo FreeShow (khung 1920) → theo bề ngang khung chứa', () => {
  it('đổi mọi số có px, giữ số không đơn vị', () => {
    expect(toFrame('96px')).toBe('5cqw')
    expect(toFrame('2px 2px 10px #000000')).toBe('0.1042cqw 0.1042cqw 0.5208cqw #000000')
    expect(toFrame('-19.2px')).toBe('-1cqw')
    expect(toFrame('1.1')).toBe('1.1')
  })
  it('phông riêng của bài luôn có phông dự phòng đủ dấu tiếng Việt', () => {
    expect(frameStyle({ fontFamily: "'SVN-Anastasia'", fontSize: '192px' })).toEqual({ fontFamily: "'SVN-Anastasia', CMGSans, 'Be Vietnam Pro', sans-serif", fontSize: '10cqw' })
  })
})
