// Lỗi nghiệp vụ có lời nhắn tiếng Việt cho người vận hành. Service ném, controller chọn mã HTTP.

export type ServiceErrorCode = 'bad-request' | 'forbidden' | 'conflict' | 'not-ready'

const HTTP_STATUS: Record<ServiceErrorCode, number> = {
  'bad-request': 400,
  forbidden: 403,
  conflict: 409,
  'not-ready': 503,
}

export class ServiceError extends Error {
  constructor(
    readonly code: ServiceErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'ServiceError'
  }

  get httpStatus(): number {
    return HTTP_STATUS[this.code]
  }
}
