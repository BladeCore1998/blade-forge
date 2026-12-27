// 只封装固定 8 秒、无音轨的 VP8 视频。毫秒时间戳能放进同一个 WebM Cluster。
const fps = 30
const seconds = 8
const frames = seconds * fps
const bytes = (...values: number[]) => new Uint8Array(values)

function element(id: number, ...content: BlobPart[]) {
  const data = new Blob(content)
  const n = data.size
  const tag = bytes(id >>> 24, id >>> 16, id >>> 8, id)
  // EBML 长度使用四字节 VINT，最高位的 1 标记编码长度。
  if (n >= 0x0fffffff) throw new Error('视频过大')
  return new Blob([tag.slice(tag.findIndex(b => b !== 0)), bytes(0x10 | n >>> 24, n >>> 16, n >>> 8, n), data])
}

function webm(width: number, height: number, blocks: Blob[]) {
  const header = element(0x1a45dfa3,
    element(0x4286, bytes(1)), element(0x42f7, bytes(1)), element(0x42f2, bytes(4)),
    element(0x42f3, bytes(8)), element(0x4282, 'webm'), element(0x4287, bytes(2)), element(0x4285, bytes(2)))
  const duration = new DataView(new ArrayBuffer(8))
  duration.setFloat64(0, seconds * 1000)
  const info = element(0x1549a966,
    element(0x2ad7b1, bytes(0x0f, 0x42, 0x40)), element(0x4489, duration),
    element(0x4d80, 'Blade Forge'), element(0x5741, 'Blade Forge'))
  const interval = new DataView(new ArrayBuffer(4))
  interval.setUint32(0, Math.round(1e9 / fps))
  const video = element(0xe0, element(0xb0, bytes(width >> 8, width)), element(0xba, bytes(height >> 8, height)))
  const tracks = element(0x1654ae6b, element(0xae,
    element(0xd7, bytes(1)), element(0x73c5, bytes(1)), element(0x83, bytes(1)),
    element(0x86, 'V_VP8'), element(0x23e383, interval), video))
  const cluster = element(0x1f43b675, element(0xe7, bytes(0)), ...blocks)
  return new Blob([header, element(0x18538067, info, tracks, cluster)], { type: 'video/webm' })
}

type Render = (seconds: number, percent: number) => void

// 独立于预览时钟逐帧绘制，慢设备也能完整保留闭眼到睁眼的几帧。
export async function recordVoyage(canvas: HTMLCanvasElement, render: Render, signal: AbortSignal) {
  const { width, height } = canvas
  const config = { codec: 'vp8', width, height, bitrate: 8000000, framerate: fps }
  const supported = typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined'
    && await VideoEncoder.isConfigSupported(config).then(result => result.supported, () => false)
  signal.throwIfAborted()
  if (!supported) return capture(canvas, render, signal)

  const blocks: Blob[] = []
  let failure: DOMException | undefined
  const encoder = new VideoEncoder({
    error: error => { failure = error },
    output: chunk => {
      const ms = Math.round(chunk.timestamp / 1000)
      const data = new Uint8Array(chunk.byteLength)
      chunk.copyTo(data)
      blocks.push(element(0xa3, bytes(0x81, ms >> 8, ms, chunk.type === 'key' ? 128 : 0), data))
    },
  })
  try {
    encoder.configure(config)
    for (let i = 0; i < frames; i++) {
      if (i % 4 === 0 || encoder.encodeQueueSize > 4) {
        do {
          await new Promise(resolve => setTimeout(resolve, 4))
          signal.throwIfAborted()
          if (failure) throw failure
        } while (encoder.encodeQueueSize > 4)
      }
      render(i / fps, Math.floor(i * 100 / frames))
      const frame = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / fps) })
      try { encoder.encode(frame, { keyFrame: i % (2 * fps) === 0 }) }
      finally { frame.close() }
    }
    await encoder.flush()
    signal.throwIfAborted()
    if (blocks.length !== frames) throw new Error('视频帧不完整')
    return webm(width, height, blocks)
  } finally {
    if (encoder.state !== 'closed') encoder.close()
  }
}

// 未提供 WebCodecs 的浏览器使用实时录制。
function capture(canvas: HTMLCanvasElement, render: Render, signal: AbortSignal) {
  return new Promise<Blob>((resolve, reject) => {
    const mimeType = ['video/webm', 'video/mp4'].find(type => MediaRecorder.isTypeSupported(type))
    if (!mimeType) throw new Error('浏览器不支持录制')
    const stream = canvas.captureStream(fps)
    let recorder: MediaRecorder | undefined
    let frame = 0
    const close = () => {
      cancelAnimationFrame(frame)
      signal.removeEventListener('abort', close)
      if (recorder && recorder.state !== 'inactive') recorder.stop()
      stream.getTracks().forEach(track => track.stop())
    }
    try {
      recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8000000 })
      const chunks: Blob[] = []
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
      recorder.onstop = () => {
        close()
        if (chunks.length) resolve(new Blob(chunks, { type: mimeType }))
        else reject(new Error('录制为空'))
      }
      recorder.onerror = () => { close(); reject(new Error('录制失败')) }
      signal.addEventListener('abort', close, { once: true })
      recorder.start()
      const start = performance.now()
      let last = -100
      function tick(now: number) {
        const elapsed = now - start
        if (elapsed >= seconds * 1000) return close()
        if (elapsed - last >= 31) {
          render(elapsed / 1000, Math.floor(elapsed / (seconds * 10)))
          last = elapsed
        }
        frame = requestAnimationFrame(tick)
      }
      tick(start)
    } catch (err) {
      close()
      reject(err)
    }
  })
}
