// Danh sách người xem từ xa: chờ duyệt (chỉ khi bật duyệt), đang xem (tối đa 50), tạm vắng (khoá màn hình điện thoại: nhường chỗ, quay lại thì khỏi
// duyệt lại nếu còn chỗ), đã cho ra. Không đụng mạng nên test được.
import { randomBytes, randomUUID } from 'node:crypto'
import { MAX_REMOTE_VIEWERS, type RemoteQuality, type RemoteRoute, type RemoteSeat, type RemoteViewer, type RemoteWaiting } from '../../../../shared/protocol'
import { ServiceError } from '../../lib/serviceError'

/** Im lặng quá chừng này: coi như không còn xem / không còn chờ. */
export const REMOTE_AWAY_MS = 25_000
/** Được duyệt rồi mà vắng quá lâu thì phải xin lại. */
export const REMOTE_FORGET_MS = 30 * 60_000
/** Người lạ có link cũng không làm đầy danh sách chờ được. */
export const MAX_WAITING = 50

interface Person {
  id: string
  token: string
  name: string
  device: string
  since: number
  lastSeen: number
  seat: 'waiting' | 'watching' | 'away' | 'removed'
  withPassword: boolean
  quality: RemoteQuality | null
  route: RemoteRoute | null
}

export interface RemoteViewersDeps {
  onChange: () => void
  /** Đang bật duyệt: người mới phải chờ bấm [Cho vào]. */
  needsApproval: () => boolean
  now?: () => number
}

export function createRemoteViewers({ onChange, needsApproval, now = Date.now }: RemoteViewersDeps) {
  const people = new Map<string, Person>()
  const bySeat = (seat: Person['seat']) => [...people.values()].filter((person) => person.seat === seat)
  const isFull = () => bySeat('watching').length >= MAX_REMOTE_VIEWERS
  const byId = (id: string, seat: Person['seat']): Person => {
    const person = bySeat(seat).find((entry) => entry.id === id)
    if (!person) throw new ServiceError('bad-request', 'Người này không còn ở đây nữa.')
    return person
  }

  function sit(person: Person): void {
    person.seat = 'watching'
    person.since = now()
  }

  return {
    /** Đủ chỗ thì trả null (không thêm vào danh sách). */
    join(input: { name: string; device: string; withPassword: boolean }): { token: string; seat: 'waiting' | 'watching' } | null {
      const direct = input.withPassword || !needsApproval()
      if (direct ? isFull() : bySeat('waiting').length >= MAX_WAITING) return null
      const person: Person = {
        ...input, id: randomUUID(), token: randomBytes(18).toString('hex'), since: now(), lastSeen: now(), seat: 'waiting', quality: null, route: null,
      }
      if (direct) sit(person)
      people.set(person.token, person)
      onChange()
      return { token: person.token, seat: direct ? 'watching' : 'waiting' }
    },

    /** Người xem hỏi thăm: trả chỗ hiện tại của họ. */
    beat(token: string, quality: RemoteQuality | null, route: RemoteRoute | null = null): RemoteSeat {
      const person = people.get(token)
      if (!person || person.seat === 'removed') return 'removed'
      person.lastSeen = now()
      if (person.seat === 'away') {
        if (isFull()) return 'full'
        sit(person)
        onChange()
      }
      // Vừa tắt duyệt mà hết chỗ nên còn phải chờ: có chỗ trống là vào.
      if (person.seat === 'waiting' && !needsApproval() && !isFull()) {
        sit(person)
        onChange()
      }
      if (person.seat === 'watching' && (person.quality !== quality || person.route !== route)) {
        person.quality = quality
        person.route = route
        onChange()
      }
      return person.seat === 'watching' ? 'watching' : 'waiting'
    },
    /** Người xem tự bấm [Huỷ tham gia]: bỏ khỏi danh sách ngay. Trả tên, null = không còn trong danh sách. */
    leave(token: string): string | null {
      const person = people.get(token)
      if (!person) return null
      people.delete(token)
      onChange()
      return person.name
    },
    /** Còn được xem không, không tính là vừa hỏi thăm (dùng để cắt hình nối thẳng). */
    isWatching: (token: string): boolean => people.get(token)?.seat === 'watching',
    canWatch(token: string): boolean {
      const person = people.get(token)
      if (person?.seat !== 'watching') return false
      person.lastSeen = now()
      return true
    },

    admit(id: string): string {
      const person = byId(id, 'waiting')
      if (isFull()) throw new ServiceError('conflict', `Đã đủ ${MAX_REMOTE_VIEWERS} người xem. Cho bớt 1 người thoát rồi bấm lại.`)
      sit(person)
      person.lastSeen = now()
      onChange()
      return person.name
    },
    /** Vừa tắt duyệt: ai đang chờ thì cho vào hết, tới khi đủ chỗ. */
    admitAll(): void {
      for (const person of bySeat('waiting')) {
        if (isFull()) break
        sit(person)
      }
      onChange()
    },
    /** Từ chối người đang chờ hoặc cho người đang xem thoát. Họ bấm lại link thì xin vào lại được (Daniel chốt 24/12). */
    remove(id: string): string {
      const person = [...bySeat('waiting'), ...bySeat('watching')].find((entry) => entry.id === id)
      if (!person) throw new ServiceError('bad-request', 'Người này không còn ở đây nữa.')
      person.seat = 'removed'
      onChange()
      return person.name
    },
    clear(): void {
      if (people.size === 0) return
      people.clear()
      onChange()
    },
    /** Gọi vài giây 1 lần: ai im lặng thì bỏ khỏi danh sách. */
    sweep(): void {
      let changed = false
      for (const person of people.values()) {
        const silent = now() - person.lastSeen
        if (person.seat === 'watching' && silent > REMOTE_AWAY_MS) {
          person.seat = 'away'
          person.quality = null
          person.route = null
          changed = true
        } else if ((person.seat === 'waiting' && silent > REMOTE_AWAY_MS) || silent > REMOTE_FORGET_MS) {
          people.delete(person.token)
          changed = true
        }
      }
      if (changed) onChange()
    },

    viewers: (): RemoteViewer[] => bySeat('watching').map(({ id, name, device, since, withPassword, quality, route }) => ({ id, name, device, since, withPassword, quality, route })),
    waiting: (): RemoteWaiting[] => bySeat('waiting').map(({ id, name, device, since }) => ({ id, name, device, since })),
  }
}

export type RemoteViewers = ReturnType<typeof createRemoteViewers>
