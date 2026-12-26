import { describe, expect, it } from 'vitest'
import { parseColumns, PHONE_COLUMNS, WIDE_COLUMNS, zoomColumns } from './slideColumns'

describe('cỡ slide trong bảng slide', () => {
  it('phóng to thì ít ô hơn, thu nhỏ thì nhiều ô hơn, dừng ở 2 đầu', () => {
    expect(zoomColumns(3, 'in', WIDE_COLUMNS)).toBe(2)
    expect(zoomColumns(3, 'out', WIDE_COLUMNS)).toBe(4)
    expect(zoomColumns(1, 'in', WIDE_COLUMNS)).toBe(1)
    expect(zoomColumns(6, 'out', WIDE_COLUMNS)).toBe(6)
  })

  it('số đã nhớ hỏng hoặc quá giới hạn thì về mặc định', () => {
    expect(parseColumns('5', WIDE_COLUMNS)).toBe(5)
    expect(parseColumns('5', PHONE_COLUMNS)).toBe(2)
    for (const saved of [null, '', '0', '2.5', 'x']) expect(parseColumns(saved, WIDE_COLUMNS)).toBe(3)
  })
})
