// Xem từ xa, bản nối máy chính thật: nút trên màn hình điều khiển (qua token) và trang /xem/<mã> của người ở xa (qua link internet).
import { DEFAULT_REMOTE_RESOLUTION, remoteBeatSchema, remoteJoinedSchema } from '@shared/protocol'
import { ApiError, apiRequest } from '@/lib/api'
import { act } from './controlApi'
import { ServiceError, type ControlService, type RemoteViewerService } from './types'

export type RemoteControls = Pick<ControlService, 'startRemoteView' | 'stopRemoteView' | 'newRemoteLink' | 'setRemoteResolution' | 'setRemoteApproval' | 'admitRemote' | 'removeRemote'>

export const realRemoteControls: RemoteControls = {
  startRemoteView: () => act('POST', '/remote-view/start'),
  stopRemoteView: () => act('POST', '/remote-view/stop'),
  newRemoteLink: () => act('POST', '/remote-view/new-link'),
  setRemoteResolution: (resolution) => act('PUT', '/remote-view/resolution', { resolution }),
  setRemoteApproval: (approval) => act('PUT', '/remote-view/approval', { approval }),
  admitRemote: (id) => act('POST', `/remote-view/people/${encodeURIComponent(id)}/admit`),
  removeRemote: (id) => act('DELETE', `/remote-view/people/${encodeURIComponent(id)}`),
}

export const realRemoteViewerService: RemoteViewerService = {
  async join(code, body) {
    try {
      return remoteJoinedSchema.parse(await apiRequest('POST', `/xem/${encodeURIComponent(code)}/join`, { body }))
    } catch (error) {
      if (error instanceof ApiError && error.status > 0 && error.status < 500) throw new ServiceError(error.message)
      throw new ServiceError('Chưa nối được nhà thờ. Kiểm tra mạng của bạn rồi thử lại.')
    }
  },
  async beat(code, token, picture) {
    try {
      return remoteBeatSchema.parse(await apiRequest('POST', `/xem/${encodeURIComponent(code)}/beat`, { body: { token, ...picture } }))
    } catch (error) {
      // 404: nhà thờ đã đổi link. Còn lại là mất mạng hoặc nhà thờ đã tắt link: hỏi lại.
      if (error instanceof ApiError && error.status === 404) return { seat: 'removed', online: false, resolution: DEFAULT_REMOTE_RESOLUTION }
      return null
    }
  },
  async leave(code, token) {
    try {
      await apiRequest('POST', `/xem/${encodeURIComponent(code)}/leave`, { body: { token }, keepalive: true })
    } catch {
      // Mất mạng / link đã tắt: máy chính tự bỏ sau 25 giây
    }
  },
}
