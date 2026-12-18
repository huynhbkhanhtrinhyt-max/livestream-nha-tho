// Điện thoại làm camera: mỗi điện thoại có 1 link riêng (token), 1 đường hình trong MediaMTX (cam1..cam8).
// Danh sách lưu ở data/cameras.json. Trạng thái "đang gửi hình" chỉ giữ trong bộ nhớ.
import { randomInt, timingSafeEqual } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { z } from 'zod'
import { ServiceError } from '../lib/serviceError'

export const MAX_CAMERAS = 8

export const cameraSchema = z.object({
  id: z.string(),
  name: z.string(),
  path: z.string(),
  token: z.string(),
  createdAt: z.number(),
})
export type Camera = z.infer<typeof cameraSchema>
export const storedCamerasSchema = z.array(cameraSchema)

export interface CameraDeps {
  initial: Camera[]
  save: (cameras: Camera[]) => void
  randomToken?: () => string
  now?: () => number
}

/** Mã trong link (Daniel chốt 18/12: 6 ký tự cho link ngắn). Bỏ 0/o, 1/l/i dễ nhìn nhầm: 31^6 ≈ 887 triệu mã. */
export const TOKEN_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'
export const TOKEN_LENGTH = 6
const defaultToken = () => Array.from({ length: TOKEN_LENGTH }, () => TOKEN_ALPHABET[randomInt(TOKEN_ALPHABET.length)]).join('')
const isCurrentToken = (token: string) => token.length === TOKEN_LENGTH && [...token].every((ch) => TOKEN_ALPHABET.includes(ch))

function sameToken(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}

export function createCameraService({ initial, save, randomToken = defaultToken, now = Date.now }: CameraDeps) {
  // Mã kiểu cũ (24 ký tự) đổi sang mã ngắn: điện thoại đó phải quét lại mã QR.
  let cameras: Camera[] = initial.map((camera) => (isCurrentToken(camera.token) ? camera : { ...camera, token: randomToken() }))
  if (cameras.some((camera, i) => camera.token !== initial[i].token)) save(cameras)
  const publishing = new Set<string>()
  const events = new EventEmitter<{ change: [] }>()
  const emit = () => events.emit('change')

  return {
    list: (): Camera[] => cameras,

    create(): Camera {
      const used = new Set(cameras.map((camera) => camera.id))
      let n = 1
      while (n <= MAX_CAMERAS && used.has(`dt${n}`)) n++
      if (n > MAX_CAMERAS) throw new ServiceError('conflict', `Đã đủ ${MAX_CAMERAS} điện thoại. Xoá bớt rồi thêm lại.`)
      const camera: Camera = { id: `dt${n}`, name: `Điện thoại ${n}`, path: `cam${n}`, token: randomToken(), createdAt: now() }
      cameras = [...cameras, camera].sort((a, b) => a.path.localeCompare(b.path, 'en', { numeric: true }))
      save(cameras)
      emit()
      return camera
    },

    remove(id: string): void {
      if (!cameras.some((camera) => camera.id === id)) return
      cameras = cameras.filter((camera) => camera.id !== id)
      publishing.delete(id)
      save(cameras)
      emit()
    },

    byToken(token: string): Camera | null {
      let found: Camera | null = null
      for (const camera of cameras) if (sameToken(camera.token, token)) found = camera
      return found
    },

    setPublishing(id: string, on: boolean): void {
      if (publishing.has(id) === on) return
      if (on) publishing.add(id)
      else publishing.delete(id)
      emit()
    },

    isPublishing: (id: string): boolean => publishing.has(id),

    onChange(listener: () => void): () => void {
      events.on('change', listener)
      return () => events.off('change', listener)
    },
  }
}

export type CameraService = ReturnType<typeof createCameraService>
