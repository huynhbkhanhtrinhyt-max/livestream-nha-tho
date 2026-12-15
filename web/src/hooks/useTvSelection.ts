import { useCallback, useState } from 'react'
import { toTvId } from '@shared/tvList'
import { STORAGE_KEYS } from '@/config'

export interface TvSelection {
  id: string
  name: string
}

export const DEVICE_NAME_MAX = 40

/** Tên thiết bị đã nhập lần trước, để lần sau chỉ cần bấm XEM LIVE. */
function readSavedName(): string {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.tv) ?? 'null') as Partial<TvSelection> | null
    return typeof saved?.name === 'string' ? saved.name : ''
  } catch {
    // TV không cho dùng bộ nhớ, hoặc dữ liệu cũ hỏng: coi như chưa nhập tên
    return ''
  }
}

/** Máy xem live: nhập tên rồi bấm XEM LIVE. Chưa bấm thì `tv` = null. */
export function useTvSelection() {
  const [lastName, setLastName] = useState(readSavedName)
  const [tv, setTv] = useState<TvSelection | null>(null)

  const join = useCallback((rawName: string) => {
    const name = rawName.trim().slice(0, DEVICE_NAME_MAX)
    if (!name) return
    const next = { id: toTvId(name), name }
    try {
      localStorage.setItem(STORAGE_KEYS.tv, JSON.stringify(next))
    } catch {
      // không lưu được thì lần sau nhập lại tên, vẫn xem bình thường
    }
    setLastName(name)
    setTv(next)
  }, [])

  const leave = useCallback(() => setTv(null), [])

  return { lastName, tv, join, leave }
}
