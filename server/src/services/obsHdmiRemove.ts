// Gỡ hết cảnh / lớp "_HDMI …" khỏi OBS khi chuyển sang nhận slide qua mạng nội bộ (Daniel chốt 22/12): danh sách cảnh trong
// OBS gọn lại. Chọn lại Dây HDMI thì obsHdmi.apply tự dựng lại. Chỉ gỡ đúng các tên phần mềm tự tạo.
import { z } from 'zod'

const scenesSchema = z.object({ scenes: z.array(z.object({ sceneName: z.string() })) })
const inputsSchema = z.object({ inputs: z.array(z.object({ inputName: z.string() })) })
const itemsSchema = z.object({ sceneItems: z.array(z.object({ sceneItemId: z.number(), sourceName: z.string() })) })

type Request = (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>

/** Gỡ lớp khỏi các cảnh khác trước, rồi mới xoá nguồn `inputs` và cảnh phụ `scenes` (theo thứ tự truyền vào). */
export async function removeHdmiLayers(request: Request, own: { scenes: string[]; inputs: string[] }): Promise<void> {
  const all = scenesSchema.parse(await request('GetSceneList')).scenes.map((scene) => scene.sceneName)
  for (const sceneName of all.filter((name) => !own.scenes.includes(name))) {
    const { sceneItems } = itemsSchema.parse(await request('GetSceneItemList', { sceneName }))
    for (const { sceneItemId, sourceName } of sceneItems)
      if (own.scenes.includes(sourceName)) await request('RemoveSceneItem', { sceneName, sceneItemId })
  }
  const { inputs } = inputsSchema.parse(await request('GetInputList'))
  for (const inputName of own.inputs) if (inputs.some((input) => input.inputName === inputName)) await request('RemoveInput', { inputName })
  for (const sceneName of own.scenes) if (all.includes(sceneName)) await request('RemoveScene', { sceneName })
}
