import { expect, it } from 'vitest'
import { voteLayout } from './voteLayout'

it('8 người mỗi cột, đọc từ trên xuống rồi sang cột kế', () => {
  expect([1, 8, 9, 16, 17, 24, 25, 60].map((n) => voteLayout(n).columns)).toEqual([1, 1, 2, 2, 3, 3, 4, 4])
  const { place } = voteLayout(20)
  expect(place(7).x).toBe(place(0).x)
  expect(place(8).x).toBeGreaterThan(place(0).x)
  expect(place(8).y).toBe(place(0).y)
})

it('bao nhiêu người cũng nằm gọn trong hình, không đè tên cuộc bầu và dòng cuối', () => {
  for (let people = 1; people <= 60; people++) {
    const { place, width, height } = voteLayout(people)
    for (let i = 0; i < people; i++) {
      const { x, y } = place(i)
      expect(x).toBeGreaterThanOrEqual(3)
      expect(x + width).toBeLessThanOrEqual(97.01)
      expect(y).toBeGreaterThanOrEqual(9)
      expect(y + height).toBeLessThanOrEqual(52)
    }
  }
})
