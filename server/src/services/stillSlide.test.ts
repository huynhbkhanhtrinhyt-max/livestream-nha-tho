import { expect, it } from 'vitest'
import { createStillSlide, STILL_MS } from './stillSlide'

it('slide phải đứng yên vài giây mới tính; vừa qua slide thì đếm lại', () => {
  let [key, now] = ['a|1', 0]
  const still = createStillSlide(() => key, () => now)
  expect(still.isStill()).toBe(false)
  now = STILL_MS
  expect(still.isStill()).toBe(true)
  key = 'a|2'
  expect(still.isStill()).toBe(false)
  now += STILL_MS
  expect(still.isStill()).toBe(true)
})
