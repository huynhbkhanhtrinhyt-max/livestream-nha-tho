import { useState } from 'react'
import { STORAGE_KEYS } from '@/config'
import { readSetting, saveSetting } from '@/lib/localSetting'
import { parseColumns, PHONE_COLUMNS, WIDE_COLUMNS, zoomColumns } from '@/lib/slideColumns'
import { PHONE_QUERY, useMediaQuery } from './useMediaQuery'

/** Cỡ slide của bảng slide trên máy này: số ô mỗi hàng + nút phóng to / thu nhỏ. */
export function useSlideColumns() {
  const limits = useMediaQuery(PHONE_QUERY) ? PHONE_COLUMNS : WIDE_COLUMNS
  const [saved, setSaved] = useState(() => readSetting(STORAGE_KEYS.slideColumns))
  const columns = parseColumns(saved, limits)

  const zoom = (way: 'in' | 'out') => {
    const next = String(zoomColumns(columns, way, limits))
    setSaved(next)
    saveSetting(STORAGE_KEYS.slideColumns, next)
  }

  return { columns, canZoomIn: columns > limits.min, canZoomOut: columns < limits.max, zoom }
}
