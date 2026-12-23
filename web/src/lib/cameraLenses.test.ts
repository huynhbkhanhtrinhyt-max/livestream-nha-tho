import { describe, expect, it } from 'vitest'
import { cameraConstraint, cameraOptions } from './cameraLenses'

const cam = (deviceId: string, label: string) => ({ kind: 'videoinput' as const, deviceId, label })

describe('cameraOptions', () => {
  it('1 camera sau, hoặc chưa biết tên → 2 lựa chọn như trước', () => {
    expect(cameraOptions([cam('a', 'camera2 0, facing back'), cam('b', 'camera2 1, facing front')]).map((o) => o.value)).toEqual(['environment', 'user'])
    expect(cameraOptions([cam('', ''), cam('', '')])).toHaveLength(2)
  })

  it('nhiều ống kính sau (Android, iPhone) → thêm từng ống kính', () => {
    const android = cameraOptions([cam('a', 'camera2 0, facing back'), cam('b', 'camera2 1, facing front'), cam('c', 'camera2 2, facing back')])
    expect(android.slice(2)).toEqual([{ value: 'a', label: 'Sau: ống kính 1' }, { value: 'c', label: 'Sau: ống kính 2' }])
    const iphone = cameraOptions([cam('a', 'Back Camera'), cam('b', 'Back Ultra Wide Camera'), cam('c', 'Back Telephoto Camera'), cam('d', 'Front Camera')])
    expect(iphone.slice(3).map((o) => o.label)).toEqual(['Sau: góc siêu rộng', 'Sau: tele (gần)'])
    const vi = cameraOptions([cam('a', 'Camera mặt sau'), cam('b', 'Camera góc siêu rộng mặt sau'), cam('c', 'Camera mặt trước')])
    expect(vi.slice(2).map((o) => o.label)).toEqual(['Sau: ống kính 1', 'Sau: góc siêu rộng'])
  })
})

describe('cameraConstraint', () => {
  it('trước/sau theo hướng, ống kính theo đúng mã', () => {
    expect(cameraConstraint('user')).toEqual({ facingMode: { ideal: 'user' } })
    expect(cameraConstraint('abc')).toEqual({ deviceId: { exact: 'abc' } })
  })
})
