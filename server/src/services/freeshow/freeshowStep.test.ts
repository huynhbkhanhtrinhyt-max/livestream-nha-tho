import { describe, expect, it, vi } from 'vitest'
import { createFreeshowCall } from './freeshowApi'
import { createFreeshowStep } from './freeshowStep'

const stepFreeshow = (step: 'next' | 'previous', fetchFn: typeof fetch) => createFreeshowStep(createFreeshowCall(fetchFn))(step)

const reply = (status: number) => vi.fn(async () => new Response(null, { status })) as unknown as typeof fetch

describe('stepFreeshow', () => {
  it('gửi đúng lệnh tới FreeShow trên máy chính', async () => {
    const fetchFn = reply(204)
    await stepFreeshow('next', fetchFn)
    await stepFreeshow('previous', fetchFn)
    const calls = vi.mocked(fetchFn).mock.calls.map(([url, init]) => [url, init?.body])
    expect(calls).toEqual([
      ['http://127.0.0.1:5506/', '{"action":"next_slide"}'],
      ['http://127.0.0.1:5506/', '{"action":"previous_slide"}'],
    ])
  })

  it('chưa bật API / đặt mật khẩu: nói rõ phải bật ở đâu', async () => {
    const refused = vi.fn(async () => Promise.reject(new TypeError('fetch failed'))) as unknown as typeof fetch
    await expect(stepFreeshow('next', refused)).rejects.toThrow(/^FreeShow chưa cho chuyển slide từ hệ thống live này\.\nCách setting:\nBấm Chỉnh giúp FreeShow .* → API/)
    await expect(stepFreeshow('next', reply(401))).rejects.toThrow(/mật khẩu/)
    await expect(stepFreeshow('next', reply(500))).rejects.toThrow(/cửa sổ FreeShow/)
  })
})
