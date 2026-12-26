import { describe, expect, it } from 'vitest'
import { createObsHdmi, HDMI_PICTURE_SCENE } from './obsHdmi'

/** OBS giả: đã có cảnh phụ, `filters` là các bộ lọc đang nằm trên cảnh đó. */
function fakeObs(filters: string[]) {
  const sent: string[] = []
  const request = async (type: string, data: Record<string, unknown> = {}) => {
    sent.push(type === 'RemoveSourceFilter' ? `${type} ${String(data.filterName)}` : type)
    if (type === 'GetVideoSettings') return { baseWidth: 1920, baseHeight: 1080 }
    if (type === 'GetSceneList') return { scenes: [{ sceneName: HDMI_PICTURE_SCENE }] }
    if (type === 'GetSceneItemList') return { sceneItems: [] }
    if (type === 'CreateSceneItem') return { sceneItemId: 1 }
    if (type === 'GetSourceFilterList') return { filters: filters.map((filterName) => ({ filterName, filterEnabled: true })) }
    return {}
  }
  return { sent, layers: createObsHdmi({ request }) }
}

const PLAN = { inputName: 'USB Video', picture: { x: 0, y: 0, width: 1920, height: 1080 } }

describe('lớp hình HDMI / Máy này trong OBS', () => {
  it('OBS còn bộ lọc Xoá nền xanh của bản cũ thì tự gỡ, không đụng bộ lọc khác', async () => {
    const { sent, layers } = fakeObs(['Xoá nền xanh (tự động)', 'Bộ lọc của người dùng'])
    await layers.apply(PLAN, [])
    expect(sent.filter((line) => line.includes('Filter '))).toEqual(['RemoveSourceFilter Xoá nền xanh (tự động)'])
  })

  it('không còn bộ lọc cũ thì không gỡ, không thêm bộ lọc nào', async () => {
    const { sent, layers } = fakeObs([])
    await layers.apply(PLAN, [])
    expect(sent.some((line) => /(Remove|Create|Set)SourceFilter/.test(line))).toBe(false)
  })
})
