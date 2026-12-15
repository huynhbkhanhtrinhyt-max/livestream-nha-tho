// hls.js bản nhẹ (không phụ đề, không DRM) dùng chung kiểu với bản đầy đủ.
declare module 'hls.js/light' {
  export * from 'hls.js'
  export { default } from 'hls.js'
}
