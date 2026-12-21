import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { STANDBY_IMAGE_MAX_BYTES } from '../../../shared/protocol'
import { ServiceError } from '../lib/serviceError'
import { createStandbyImageService, imageExtOf } from './standbyImageService'

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 9])
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBPVP8 ')])

const dirs: string[] = []
function setup() {
  const dir = path.join(mkdtempSync(path.join(os.tmpdir(), 'man-cho-')), 'standby')
  dirs.push(path.dirname(dir))
  let clock = 1_000
  const service = createStandbyImageService({ dir, now: () => ++clock })
  const changed = vi.fn()
  service.onChange(changed)
  return { service, dir, changed }
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('imageExtOf', () => {
  it('nhận đúng JPG / PNG / WebP theo đầu file, chữ khác thì không', () => {
    expect(imageExtOf(JPEG)).toBe('jpg')
    expect(imageExtOf(PNG)).toBe('png')
    expect(imageExtOf(WEBP)).toBe('webp')
    expect(imageExtOf(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull()
  })
})

describe('standbyImageService', () => {
  it('chưa có ảnh → nền mặc định', () => {
    const { service } = setup()
    expect(service.url()).toBeNull()
    expect(service.read()).toBeNull()
  })

  it('lưu ảnh → địa chỉ đổi theo lần lưu, TV được báo, đọc lại đúng loại; lưu ảnh khác thì chỉ còn 1 file', () => {
    const { service, dir, changed } = setup()
    const first = service.save(PNG)
    expect(first).toMatch(/^\/api\/standby-image\?v=\d+$/)
    expect(service.read()).toEqual({ data: PNG, type: 'image/png' })
    const second = service.save(JPEG)
    expect(second).not.toBe(first)
    expect(service.url()).toBe(second)
    expect(service.read()?.type).toBe('image/jpeg')
    expect(readdirSync(dir)).toEqual(['nen-man-cho.jpg'])
    expect(changed).toHaveBeenCalledTimes(2)
  })

  it('không phải ảnh hoặc quá 5 MB → báo lỗi, giữ ảnh cũ', () => {
    const { service } = setup()
    const url = service.save(JPEG)
    expect(() => service.save(Buffer.from('không phải ảnh'))).toThrow(ServiceError)
    const big = Buffer.concat([JPEG, Buffer.alloc(STANDBY_IMAGE_MAX_BYTES)])
    expect(() => service.save(big)).toThrow(/quá lớn/)
    expect(service.url()).toBe(url)
  })

  it('bỏ ảnh → về nền mặc định; chưa có ảnh thì bỏ không báo gì', () => {
    const { service, changed } = setup()
    service.remove()
    expect(changed).not.toHaveBeenCalled()
    service.save(WEBP)
    service.remove()
    expect(service.url()).toBeNull()
    expect(service.read()).toBeNull()
    expect(changed).toHaveBeenCalledTimes(2)
  })

  it('bật lại server → vẫn dùng ảnh đã lưu', () => {
    const { service, dir } = setup()
    service.save(PNG)
    const again = createStandbyImageService({ dir })
    expect(again.url()).toMatch(/^\/api\/standby-image\?v=\d+$/)
    expect(again.read()?.type).toBe('image/png')
  })
})
