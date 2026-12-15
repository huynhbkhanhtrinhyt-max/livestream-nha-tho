// Che stream key Facebook/YouTube: không bao giờ để lộ trong log, giao diện hay tin nhắn lỗi.

const HIDDEN = '****'

/** `rtmp://a.rtmp.youtube.com/live2/<khoá>` → `rtmp://a.rtmp.youtube.com/live2/****` */
export function maskUrl(url: string): string {
  const slash = url.lastIndexOf('/')
  return slash > url.indexOf('//') + 1 ? url.slice(0, slash + 1) + HIDDEN : HIDDEN
}

/** Che mọi URL/stream key đã biết, và mọi đoạn cuối của địa chỉ rtmp(s) còn sót. */
export function maskStreamKeys(text: string, urls: string[]): string {
  let out = text
  for (const url of urls) {
    out = out.split(url).join(maskUrl(url))
    const key = url.slice(url.lastIndexOf('/') + 1)
    if (key.length >= 6) out = out.split(key).join(HIDDEN)
  }
  return out.replace(/(rtmps?:\/\/[^\s'"]+\/)([^\s/'"]{6,})/gi, `$1${HIDDEN}`)
}
