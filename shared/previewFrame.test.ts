import { describe, expect, it } from 'vitest'
import { packPreviewFrame, unpackPreviewFrame } from './previewFrame'

describe('previewFrame', () => {
  it('gói rồi mở ra đúng giờ và đúng ảnh', () => {
    const packed = packPreviewFrame(12345.678, new Uint8Array([0xff, 0xd8, 1, 2]))
    const frame = unpackPreviewFrame(packed.buffer)
    expect(frame?.time).toBe(12345.678)
    expect([...(frame?.jpeg ?? [])]).toEqual([0xff, 0xd8, 1, 2])
  })

  it('dữ liệu hỏng → null', () => {
    expect(unpackPreviewFrame(new ArrayBuffer(3))).toBeNull()
  })
})
