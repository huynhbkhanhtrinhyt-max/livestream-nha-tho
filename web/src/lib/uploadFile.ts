// Gửi 1 file lớn lên máy chính có báo phần trăm (26/12). `fetch` không cho biết đã gửi tới đâu nên dùng XMLHttpRequest.
import { apiErrorSchema } from '@shared/protocol'
import { ApiError } from './api'

function parse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

export function uploadFile(path: string, file: Blob, token: string | null, onPercent: (percent: number) => void): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', `/api${path}`)
    request.setRequestHeader('Content-Type', file.type || 'application/octet-stream')
    if (token) request.setRequestHeader('Authorization', `Bearer ${token}`)
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onPercent(Math.floor((event.loaded / event.total) * 100))
    }
    request.onerror = () => reject(new ApiError(0, 'Gửi file bị ngắt. Kiểm tra wifi rồi thử lại.', null))
    request.onload = () => {
      const data = parse(request.responseText)
      if (request.status >= 200 && request.status < 300) return resolve(data)
      const problem = apiErrorSchema.safeParse(data)
      reject(new ApiError(request.status, problem.success ? problem.data.error : 'Máy chính đang bận hoặc bị lỗi, thử lại sau', data))
    }
    request.send(file)
  })
}
