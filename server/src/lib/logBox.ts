// Mã hoá nhật ký trước khi gửi ra ngoài (theo dõi buổi lễ 24–25/12, Daniel chốt 24/12). Kho code công khai nên chỉ để khoá CÔNG
// KHAI ở đây: ai cũng mã hoá được, chỉ máy của anh Daniel (giữ khoá riêng) đọc được. X25519 + HKDF + AES-256-GCM, nén gzip trước.
import { createCipheriv, createDecipheriv, createPrivateKey, createPublicKey, diffieHellman, generateKeyPairSync, hkdfSync, randomBytes, type KeyObject } from 'node:crypto'
import { gunzipSync, gzipSync } from 'node:zlib'

const PUBLIC_KEY_BYTES = 44
const IV_BYTES = 12
const TAG_BYTES = 16

const keyFor = (privateKey: KeyObject, publicKey: KeyObject, salt: Buffer): Buffer =>
  Buffer.from(hkdfSync('sha256', diffieHellman({ privateKey, publicKey }), salt, 'live-nha-tho-log', 32))

const importPublic = (der: Buffer): KeyObject => createPublicKey({ key: der, type: 'spki', format: 'der' })

/** Chữ → gói base64. `publicKey`: khoá công khai X25519 (spki, base64). */
export function sealText(publicKey: string, text: string): string {
  const oneTime = generateKeyPairSync('x25519')
  const sender = oneTime.publicKey.export({ type: 'spki', format: 'der' })
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv('aes-256-gcm', keyFor(oneTime.privateKey, importPublic(Buffer.from(publicKey, 'base64')), sender), iv)
  const body = Buffer.concat([cipher.update(gzipSync(text)), cipher.final()])
  return Buffer.concat([sender, iv, cipher.getAuthTag(), body]).toString('base64')
}

/** Gói base64 → chữ (chỉ dùng trên máy anh Daniel và trong test). Gói hỏng hoặc sai khoá thì ném lỗi. */
export function openText(privateKeyPem: string, box: string): string {
  const raw = Buffer.from(box, 'base64')
  const sender = raw.subarray(0, PUBLIC_KEY_BYTES)
  const ivEnd = PUBLIC_KEY_BYTES + IV_BYTES
  const decipher = createDecipheriv(
    'aes-256-gcm',
    keyFor(createPrivateKey(privateKeyPem), importPublic(sender), sender),
    raw.subarray(PUBLIC_KEY_BYTES, ivEnd),
  )
  decipher.setAuthTag(raw.subarray(ivEnd, ivEnd + TAG_BYTES))
  const zipped = Buffer.concat([decipher.update(raw.subarray(ivEnd + TAG_BYTES)), decipher.final()])
  return gunzipSync(zipped, { maxOutputLength: 5_000_000 }).toString('utf8')
}
