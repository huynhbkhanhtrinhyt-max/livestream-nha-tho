// Ảnh của màn chờ trên TV (Daniel yêu cầu 22/12): ảnh nền và logo, mỗi loại 1 service. Tải lên ở thẻ "Màn chờ trên TV", TV
// đang ở màn chờ đổi ngay. Lưu đúng 1 file mỗi loại trong data/standby/ (JPG/PNG/WebP, ≤ 5 MB; trang điều khiển đã thu nhỏ còn ≤ 1920×1080).
// Địa chỉ ảnh có ?v=<lúc lưu> nên TV không dùng lại ảnh cũ trong bộ nhớ đệm.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { STANDBY_IMAGE_MAX_BYTES } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'

/** GET công khai (TV không có token). */
const KINDS = {
  background: { urlPath: '/api/standby-image', basename: 'nen-man-cho', label: 'ảnh nền màn chờ' },
  logo: { urlPath: '/api/standby-logo', basename: 'logo-man-cho', label: 'logo màn chờ' },
} as const

const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const
export type StandbyImageExt = keyof typeof TYPES

/** Loại ảnh theo đầu file (không tin Content-Type do trình duyệt gửi). */
export function imageExtOf(data: Buffer): StandbyImageExt | null {
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'jpg'
  if (data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (data.length >= 12 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP') return 'webp'
  return null
}

export interface StandbyImageDeps {
  /** Thư mục lưu ảnh (data/standby). */
  dir: string
  kind?: keyof typeof KINDS
  now?: () => number
}

export function createStandbyImageService({ dir, kind = 'background', now = Date.now }: StandbyImageDeps) {
  const { urlPath, basename, label } = KINDS[kind]
  const listeners = new Set<() => void>()
  const fileOf = (ext: StandbyImageExt) => path.join(dir, `${basename}.${ext}`)
  const existing = (): StandbyImageExt | null =>
    (Object.keys(TYPES) as StandbyImageExt[]).find((ext) => existsSync(fileOf(ext))) ?? null

  let ext = existing()
  let version = ext ? Math.round(statSync(fileOf(ext)).mtimeMs) : 0

  function removeFiles(): void {
    if (!existsSync(dir)) return
    for (const name of readdirSync(dir)) if (name.startsWith(`${basename}.`)) rmSync(path.join(dir, name), { force: true })
  }

  const notify = () => listeners.forEach((listener) => listener())

  return {
    /** Địa chỉ ảnh nền đang dùng; null = nền mặc định. */
    url: (): string | null => (ext ? `${urlPath}?v=${version}` : null),
    onChange(listener: () => void): () => void {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    /** PUT /api/standby-image */
    save(data: Buffer): string {
      const nextExt = imageExtOf(data)
      if (!nextExt) throw new ServiceError('bad-request', 'Ảnh không đọc được. Chọn ảnh JPG, PNG hoặc WebP.')
      if (data.length > STANDBY_IMAGE_MAX_BYTES) throw new ServiceError('bad-request', 'Ảnh quá lớn (tối đa 5 MB). Chọn ảnh nhỏ hơn.')
      mkdirSync(dir, { recursive: true })
      removeFiles()
      writeFileSync(fileOf(nextExt), data)
      ext = nextExt
      version = now()
      log.info(`Đổi ${label} (${Math.round(data.length / 1024)} KB)`)
      notify()
      return `${urlPath}?v=${version}`
    },
    /** DELETE /api/standby-image: quay về nền mặc định. */
    remove(): void {
      removeFiles()
      if (!ext) return
      ext = null
      log.info(`Bỏ ${label}, về mặc định`)
      notify()
    },
    /** GET /api/standby-image */
    read(): { data: Buffer; type: string } | null {
      if (!ext || !existsSync(fileOf(ext))) return null
      return { data: readFileSync(fileOf(ext)), type: TYPES[ext] }
    },
  }
}

export type StandbyImageService = ReturnType<typeof createStandbyImageService>
