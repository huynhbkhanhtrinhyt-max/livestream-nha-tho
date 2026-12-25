// Giờ của máy chính, để máy xem tính đúng mình đang trễ bao nhiêu: đồng hồ TV hay sai vài phút.
let offset: number | null = null

/** Máy chính vừa gửi giờ của nó (tin `state`). */
export const setServerTime = (serverNow: number): void => void (offset = serverNow - Date.now())

/** Bây giờ là mấy giờ trên máy chính; null = chưa biết. */
export const serverTime = (): number | null => (offset === null ? null : Date.now() + offset)
