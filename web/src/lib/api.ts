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

export async function apiRequest(method: string, path: string, { body, token }: RequestOptions = {}): Promise<unknown> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  let res: Response
  try {
    res = await fetch(`/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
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
