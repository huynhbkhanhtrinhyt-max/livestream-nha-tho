// Gọi REST /api/* của máy chính. Lỗi luôn có câu tiếng Việt (server gửi trong `error`).
import { apiErrorSchema } from '@shared/protocol'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Thân JSON server trả về (vd 409 có thông tin máy đang giữ quyền). */
    readonly body: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

interface RequestOptions {
  body?: unknown
  token?: string | null
  /** Vẫn gửi cho xong khi trang đang đóng (bấm X). */
  keepalive?: boolean
}

async function readJson(res: Response): Promise<unknown> {
  const text = await res.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** Tải 1 file về máy đang bấm (cần token nên không dùng link thẳng được). */
export async function apiDownload(path: string, token: string | null, fileName: string): Promise<void> {
  const res = await fetch(`/api${path}`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => null)
  if (!res?.ok) throw new ApiError(res?.status ?? 0, 'Chưa tải được file, thử lại sau.', null)
  saveFile(await res.blob(), fileName)
}

export function saveFile(data: Blob, fileName: string): void {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(data)
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}

/** `body` là Blob (vd ảnh nền màn chờ) thì gửi nguyên ảnh kèm đúng loại; còn lại gửi JSON. */
export async function apiRequest(method: string, path: string, { body, token, keepalive }: RequestOptions = {}): Promise<unknown> {
  const headers: Record<string, string> = {}
  const blob = typeof Blob !== 'undefined' && body instanceof Blob ? body : null
  if (body !== undefined) headers['Content-Type'] = blob ? blob.type || 'application/octet-stream' : 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  let res: Response
  try {
    res = await fetch(`/api${path}`, { method, headers, body: blob ?? (body === undefined ? undefined : JSON.stringify(body)), keepalive })
  } catch {
    throw new ApiError(0, 'Không nối được máy chính. Kiểm tra wifi rồi thử lại.', null)
  }
  const data = await readJson(res)
  if (!res.ok) {
    const parsed = apiErrorSchema.safeParse(data)
    throw new ApiError(res.status, parsed.success ? parsed.data.error : 'Máy chính đang bận hoặc bị lỗi, thử lại sau', data)
  }
  return data
}
