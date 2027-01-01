import { SwitchField } from './SwitchField'

/** Bật phần mềm là mở OBS luôn hay chờ tới lúc phát (Daniel chốt 29/12: mặc định Bật, mỗi máy tự chọn). */
export function AutoOpenObsField({ value, onChange }: { value: boolean; onChange: (on: boolean) => void }) {
  return (
    <SwitchField title="Tự mở OBS khi bật phần mềm" value={value} onChange={onChange}>
      <p>
        {value
          ? 'Nên để Bật ở máy phát live: thấy lỗi camera, tiếng trước giờ lễ.'
          : 'Nhẹ máy, vào chỉ xem slide và ảnh / video. Bấm phát thì OBS tự mở, chờ thêm khoảng 15 giây. Có tác dụng từ lần bật sau.'}
      </p>
    </SwitchField>
  )
}
