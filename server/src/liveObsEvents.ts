// Nghe trạng thái OBS (tách khỏi liveServer.ts cho gọn): OBS vừa nối, đổi danh sách cảnh, mất kết nối → gọi lại các service tự
// dựng thứ trong OBS (lớp Lời bài hát, nguồn điện thoại, lớp HDMI…). Thêm service kiểu này thì nối vào đúng chỗ ở đây.
import type { ObsStatus } from '../../shared/protocol'
import { log } from './lib/log'
import type { LiveServices } from './liveServices'

/** `settled`: chờ lần dựng nguồn sau khi OBS vừa nối xong hẳn (obsAutoStart: dựng xong mới phát). */
export function wireObsState(s: LiveServices, pushDashboard: () => void): { settled: () => Promise<void> } {
  let building: Promise<void> = Promise.resolve()
  let obsStatus: ObsStatus = s.obs.getState().status
  let sceneKey = ''
  let obsSeen = false
  s.obs.onChange((state) => {
    // OBS vừa nối: tự thêm lớp lời bài hát vào cảnh còn thiếu, đưa lên trên cùng; mất OBS thì "chưa biết".
    const scenes = state.status === 'ready' ? state.scenes.join('\n') : ''
    if (state.status === 'ready' && obsStatus !== 'ready') {
      const firstTime = !obsSeen
      obsSeen = true
      building = (async () => {
        // Lần nối đầu sau khi bật hệ thống: gỡ nguồn điện thoại / Chrome cho live còn sót của buổi trước (Daniel chốt 22/12).
        if (firstTime) await s.sessionCleanup.cleanObs()
        // Lần trước tắt ngang thì cửa sổ nhỏ của camera có thể còn sót trong OBS.
        await s.cameraWindow.reset()
        await s.overlay.refresh(s.obs.getState().scenes)
        await s.cameras.ensureObs()
        await s.studio.refresh()
        await s.studio.applyTransition(s.settings.transition())
        await s.obsSources.refresh(s.obs.getState().currentScene)
        // Ảnh / video thêm lúc chưa mở OBS (29/12): sau khi đã biết nguồn của cảnh, để chiếu được luôn.
        await s.media.placePrepared()
        await s.hdmi.refreshObs()
      })()
      building.catch((error: unknown) => log.warn(`Dựng nguồn trong OBS chưa xong: ${error instanceof Error ? error.message : String(error)}`))
    } else if (state.status === 'ready' && scenes !== sceneKey) {
      // Thêm/xoá/đổi tên cảnh trong OBS: cảnh mới chưa có lớp thì tự thêm (lớp trình chiếu + lớp HDMI nếu đang dùng).
      void (async () => {
        await s.overlay.refresh(state.scenes)
        await s.hdmi.refreshObs()
      })()
    }
    sceneKey = scenes
    if (state.status !== 'ready') {
      s.overlay.markDisconnected()
      s.studio.markDisconnected()
      s.obsSources.markDisconnected()
      s.cameraWindow.markDisconnected()
      s.obsHdmi.markDisconnected()
      s.hdmi.markDisconnected()
    }
    // Máy chiếu và khung Xem live vẽ khác nhau khi có / chưa có OBS (29/12).
    if ((state.status === 'ready') !== (obsStatus === 'ready')) s.stage.obsChanged()
    obsStatus = state.status
    pushDashboard()
  })
  return { settled: () => building.catch(() => {}) }
}
