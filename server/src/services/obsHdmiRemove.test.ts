import { describe, expect, it } from 'vitest'
import { removeHdmiLayers } from './obsHdmiRemove'

describe('removeHdmiLayers', () => {
  it('gỡ lớp khỏi cảnh của người vận hành rồi xoá đúng cảnh + nguồn tự tạo, không đụng thứ khác', async () => {
    const calls: Array<[string, unknown]> = []
    const request = async (type: string, data?: Record<string, unknown>) => {
      if (type === 'GetSceneList') return { scenes: [{ sceneName: 'Scene' }, { sceneName: '_HDMI hình' }, { sceneName: '_HDMI dải' }] }
      if (type === 'GetInputList') return { inputs: [{ inputName: 'USB Video' }, { inputName: '_HDMI nền' }] }
      if (type === 'GetSceneItemList')
        return { sceneItems: [{ sceneItemId: 1, sourceName: 'USB Video' }, { sceneItemId: 2, sourceName: '_HDMI hình' }] }
      calls.push([type, data])
      return {}
    }
    await removeHdmiLayers(request, { scenes: ['_HDMI dải', '_HDMI lọc', '_HDMI hình'], inputs: ['_HDMI nền'] })
    expect(calls).toEqual([
      ['RemoveSceneItem', { sceneName: 'Scene', sceneItemId: 2 }],
      ['RemoveInput', { inputName: '_HDMI nền' }],
      ['RemoveScene', { sceneName: '_HDMI dải' }],
      ['RemoveScene', { sceneName: '_HDMI hình' }],
    ])
  })
})
