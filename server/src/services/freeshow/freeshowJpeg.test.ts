import { describe, expect, it } from 'vitest'
import { decodeJpeg } from './freeshowJpeg'

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])

describe('decodeJpeg', () => {
  it('nhận base64, data URL, Buffer, Uint8Array; từ chối cái khác', () => {
    expect(decodeJpeg(JPEG.toString('base64'))).toEqual(JPEG)
    expect(decodeJpeg(`data:image/jpeg;base64,${JPEG.toString('base64')}`)).toEqual(JPEG)
    expect(decodeJpeg(JPEG)).toEqual(JPEG)
    expect(decodeJpeg(new Uint8Array(JPEG))).toEqual(JPEG)
    expect(decodeJpeg(Buffer.from([1, 2, 3, 4]))).toBeNull()
    expect(decodeJpeg(5)).toBeNull()
  })
})
