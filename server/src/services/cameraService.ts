// Điện thoại làm camera: mỗi điện thoại có 1 link riêng (token), 1 đường hình trong MediaMTX (cam1..cam8).
// Danh sách lưu ở data/cameras.json. Trạng thái "đang gửi hình" chỉ giữ trong bộ nhớ.
import { randomBytes, timingSafeEqual } from 'node:crypto'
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

const defaultToken = () => randomBytes(12).toString('hex')

function sameToken(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}

export function createCameraService({ initial, save, randomToken = defaultToken, now = Date.now }: CameraDeps) {
  let cameras: Camera[] = initial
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
