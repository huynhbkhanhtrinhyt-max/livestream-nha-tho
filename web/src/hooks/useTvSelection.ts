import { useCallback, useState } from 'react'
import { TV_LIST, toTvId } from '@shared/tvList'
import { STORAGE_KEYS } from '@/config'

export interface TvSelection {
  id: string
  name: string
}

/** Lấy vị trí TV từ URL (?tv=tang-2) hoặc từ lần chọn trước (localStorage). */
function readInitial(): TvSelection | null {
  const fromUrl = new URLSearchParams(window.location.search).get('tv')
  if (fromUrl) {
    const known = TV_LIST.find((tv) => tv.id === fromUrl)
    return known ? { id: known.id, name: known.name } : { id: toTvId(fromUrl), name: fromUrl.slice(0, 40) }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.tv) ?? 'null') as TvSelection | null
    if (saved?.id && saved.name) return saved
  } catch {
    // dữ liệu cũ hỏng: coi như chưa chọn
  }
  return null
}

export function useTvSelection() {
  const [tv, setTvState] = useState<TvSelection | null>(readInitial)
  const setTv = useCallback((next: TvSelection | null) => {
    if (next) localStorage.setItem(STORAGE_KEYS.tv, JSON.stringify(next))
    else localStorage.removeItem(STORAGE_KEYS.tv)
    setTvState(next)
  }, [])
  return [tv, setTv] as const
}
