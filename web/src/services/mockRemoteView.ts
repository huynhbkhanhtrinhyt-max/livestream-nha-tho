// Xem từ xa, dữ liệu giả. Màn hình điều khiển: Bật link → 2 giây sau có link + 2 người đang xem, 3 giây nữa có thêm 1 người (đang bật
// duyệt thì nằm ở khung chờ). Trang /xem/<mã>: vào thẳng; ?duyet=1 thì chờ 3 giây, mật khẩu bất kỳ vào thẳng (1111 = sai).
import { DEFAULT_REMOTE_RESOLUTION, REMOTE_VIEW_OFF, type RemoteView } from '@shared/protocol'
import { delay, getDashboard, update } from './mockStore'
import type { RemoteControls } from './realRemoteView'
import { ServiceError, type RemoteViewerService } from './types'

const setRemote = (change: (remote: RemoteView) => RemoteView) => update((d) => ({ ...d, remoteView: change(d.remoteView) }))
const link = (code: string) => `https://vi-du-link-xem-tu-xa.trycloudflare.com/xem/${code}`

/** Đang tắt duyệt: người chờ vào xem luôn. */
function enter(r: RemoteView): RemoteView {
  if (r.approval) return r
  const admitted = r.waiting.map((person) => ({ ...person, since: Date.now(), withPassword: false, quality: 'good' as const, route: 'direct' as const }))
  return { ...r, waiting: [], viewers: [...r.viewers, ...admitted] }
}

export const mockRemoteControls: RemoteControls = {
  async startRemoteView() {
    await delay()
    setRemote((r) => ({ ...r, state: 'preparing', note: 'Đang mở link, chờ khoảng 1 phút…' }))
    setTimeout(() => {
      if (getDashboard().remoteView.state !== 'preparing') return
      const viewers: RemoteView['viewers'] = [
        { id: 'xa-1', name: 'Anh Tuấn', device: 'iPhone', since: Date.now() - 12 * 60_000, withPassword: true, quality: 'good', route: 'direct' },
        { id: 'xa-2', name: 'Nam', device: 'Điện thoại Samsung', since: Date.now() - 60_000, withPassword: false, quality: 'weak', route: 'relay' },
      ]
      setRemote((r) => ({ ...r, state: 'on', note: null, link: link('k7m2pq'), viewers, waiting: [] }))
    }, 2000)
    setTimeout(() => {
      const person = { id: 'xa-3', name: 'Cô Hoa', device: 'Máy tính Windows', since: Date.now() }
      setRemote((r) => (r.state === 'on' ? enter({ ...r, waiting: [person] }) : r))
    }, 5000)
  },
  async stopRemoteView() {
    await delay()
    setRemote((r) => ({ ...REMOTE_VIEW_OFF, resolution: r.resolution, approval: r.approval }))
  },
  async newRemoteLink() {
    await delay()
    setRemote((r) => ({ ...r, link: link('t4x9wz'), viewers: [], waiting: [] }))
  },
  async setRemoteResolution(resolution) {
    await delay()
    setRemote((r) => ({ ...r, resolution }))
  },
  async setRemoteApproval(approval) {
    await delay()
    setRemote((r) => enter({ ...r, approval }))
  },
  async admitRemote(id) {
    await delay()
    setRemote((r) => {
      const person = r.waiting.find((entry) => entry.id === id)
      if (!person) return r
      return { ...r, waiting: r.waiting.filter((entry) => entry.id !== id), viewers: [...r.viewers, { ...person, since: Date.now(), withPassword: false, quality: 'good', route: 'direct' }] }
    })
  },
  async removeRemote(id) {
    await delay()
    setRemote((r) => ({ ...r, waiting: r.waiting.filter((entry) => entry.id !== id), viewers: r.viewers.filter((entry) => entry.id !== id) }))
  },
}

let admittedAt = 0
export const mockRemoteViewerService: RemoteViewerService = {
  async join(_code, { password }) {
    await delay()
    if (password === '1111') throw new ServiceError('Sai mật khẩu.')
    const waits = !password && new URLSearchParams(location.search).get('duyet') === '1'
    admittedAt = Date.now() + (waits ? 3000 : 0)
    return { token: 'mock-xa', seat: waits ? 'waiting' : 'watching' }
  },
  async beat() {
    return { seat: Date.now() >= admittedAt ? 'watching' : 'waiting', online: true, resolution: DEFAULT_REMOTE_RESOLUTION }
  },
  async leave() {},
}
