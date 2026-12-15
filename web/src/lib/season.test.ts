import { describe, expect, it } from 'vitest'
import { isChristmasSeason, seasonFromUrl } from './season'

const day = (month: number, date: number) => new Date(2026, month - 1, date, 12)

describe('isChristmasSeason', () => {
  it('từ 1/12 tới hết 6/1 là mùa Giáng sinh', () => {
    for (const [m, d] of [[12, 1], [12, 24], [12, 31], [1, 1], [1, 6]]) {
      expect(isChristmasSeason(day(m, d)), `${d}/${m}`).toBe(true)
    }
  })

  it('các ngày khác là ngày thường', () => {
    for (const [m, d] of [[11, 30], [1, 7], [4, 5], [8, 15]]) {
      expect(isChristmasSeason(day(m, d)), `${d}/${m}`).toBe(false)
    }
  })
})

describe('seasonFromUrl', () => {
  it('đọc ?season=christmas hoặc normal, giá trị khác thì bỏ qua', () => {
    expect(seasonFromUrl('?season=christmas')).toBe('christmas')
    expect(seasonFromUrl('?obs=off&season=normal')).toBe('normal')
    expect(seasonFromUrl('?season=tet')).toBeNull()
    expect(seasonFromUrl('')).toBeNull()
  })
})
