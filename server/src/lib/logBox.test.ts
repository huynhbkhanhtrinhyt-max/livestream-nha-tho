import { generateKeyPairSync } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { openText, sealText } from './logBox'

function newKeys() {
  const { publicKey, privateKey } = generateKeyPairSync('x25519')
  return {
    publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
  }
}

describe('logBox', () => {
  it('mở ra đúng chữ tiếng Việt đã gói', () => {
    const keys = newKeys()
    const text = 'Mất hình: TV chuyển về màn hình chờ\n'.repeat(50)
    const box = sealText(keys.publicKey, text)
    expect(openText(keys.privateKey, box)).toBe(text)
    expect(Buffer.from(box, 'base64').includes('Mất hình')).toBe(false)
  })

  it('khoá khác hoặc gói bị sửa thì không mở được', () => {
    const keys = newKeys()
    const box = sealText(keys.publicKey, 'bí mật')
    expect(() => openText(newKeys().privateKey, box)).toThrow()
    const broken = Buffer.from(box, 'base64')
    broken[broken.length - 1] ^= 1
    expect(() => openText(keys.privateKey, broken.toString('base64'))).toThrow()
  })
})
