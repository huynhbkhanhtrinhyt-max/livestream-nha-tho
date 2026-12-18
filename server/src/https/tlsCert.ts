// Chứng chỉ tự ký cho cổng https (điện thoại chỉ cho mở camera trên https). Lưu ở data/tls/ (gitignore).
import { X509Certificate } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { generate } from 'selfsigned'

const VALID_DAYS = 3650

type AltName = { type: 2; value: string } | { type: 7; ip: string }

/** Các tên máy trong chứng chỉ: mọi IP truyền vào + 127.0.0.1 + localhost. */
export function buildAltNames(ips: string[]): AltName[] {
  const unique = [...new Set(['127.0.0.1', ...ips.filter(Boolean)])]
  return [{ type: 2, value: 'localhost' }, ...unique.map((ip): AltName => ({ type: 7, ip }))]
}

/** Chứng chỉ (PEM) đã có đủ các IP này trong SAN và chưa hết hạn chưa? */
export function certCoversIps(certPem: string, ips: string[]): boolean {
  try {
    const cert = new X509Certificate(certPem)
    if (new Date(cert.validTo).getTime() < Date.now() + 86_400_000) return false
    const san = cert.subjectAltName ?? ''
    return ['127.0.0.1', ...ips].every((ip) => san.includes(`IP Address:${ip}`))
  } catch {
    return false
  }
}

export interface TlsFiles {
  key: string
  cert: string
}

export async function loadOrCreateCert({ dir, ips }: { dir: string; ips: string[] }): Promise<TlsFiles> {
  const keyFile = path.join(dir, 'key.pem')
  const certFile = path.join(dir, 'cert.pem')
  if (existsSync(keyFile) && existsSync(certFile)) {
    const existing = { key: readFileSync(keyFile, 'utf8'), cert: readFileSync(certFile, 'utf8') }
    if (certCoversIps(existing.cert, ips)) return existing
  }
  const notBeforeDate = new Date(Date.now() - 86_400_000)
  const notAfterDate = new Date(Date.now() + VALID_DAYS * 86_400_000)
  const pems = await generate([{ name: 'commonName', value: 'Live Nha Tho' }], {
    algorithm: 'sha256',
    keySize: 2048,
    notBeforeDate,
    notAfterDate,
    extensions: [
      { name: 'basicConstraints', cA: false },
      { name: 'keyUsage', digitalSignature: true, keyEncipherment: true },
      { name: 'extKeyUsage', serverAuth: true },
      { name: 'subjectAltName', altNames: buildAltNames(ips) },
    ],
  })
  mkdirSync(dir, { recursive: true })
  writeFileSync(keyFile, pems.private, 'utf8')
  writeFileSync(certFile, pems.cert, 'utf8')
  return { key: pems.private, cert: pems.cert }
}
