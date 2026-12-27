import { useEffect, useRef, useState } from 'react'
import { Video } from 'lucide-react'
import type { Format } from '../lib/studios/elaina'
import { recordVoyage } from '../lib/studios/elaina/voyage-video'
import type { Voyage } from '../lib/studios/elaina/voyage'
import type { createLandscape } from '../lib/studios/elaina/paint'
import { useToolActions } from '../lib/tool-actions'

type Props = {
  draw: NonNullable<ReturnType<typeof createLandscape>>
  actor: Voyage
  format: Format
  speed: number
}

// 单独录制开始时的画面参数，不捕获页面控件，也不改变预览的播放位置。
export default function VoyageRecorder({ draw, actor, format, speed }: Props) {
  const [progress, setProgress] = useState<number>()
  const [failed, setFailed] = useState(false)
  const recording = useRef<AbortController>(undefined)
  const file = useToolActions()

  useEffect(() => {
    const hidden = () => {
      if (document.hidden) recording.current?.abort()
    }
    document.addEventListener('visibilitychange', hidden)
    return () => {
      recording.current?.abort()
      recording.current = undefined
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [])

  async function record() {
    if (recording.current) {
      recording.current.abort()
      return
    }
    const controller = new AbortController()
    recording.current = controller
    setProgress(0)
    setFailed(false)
    file.reset()
    try {
      const c = document.createElement('canvas')
      const scale = 1440 / Math.max(format.width, format.height)
      c.width = Math.round(format.width * scale / 2) * 2
      c.height = Math.round(format.height * scale / 2) * 2
      const ctx = c.getContext('2d')
      if (!ctx) throw new Error()
      ctx.scale(c.width / format.width, c.height / format.height)
      const clip = await recordVoyage(c, (time, percent) => {
        draw(ctx, time * speed / 100, actor)
        setProgress(percent)
      }, controller.signal)
      if (!controller.signal.aborted) file.download(clip, ('flight' in actor ? 'elaina-flight.' : 'elaina-harbor.') + clip.type.split('/')[1])
    } catch {
      if (!controller.signal.aborted) setFailed(true)
    } finally {
      if (recording.current === controller) {
        recording.current = undefined
        setProgress(undefined)
      }
    }
  }

  return <span className="voyage-recorder" data-recording={progress != null || undefined}>
    <button type="button" onClick={record} title={progress != null ? '取消录制' : '使用当前画面参数录制 8 秒视频'}>
      <Video />{progress != null ? '取消 ' + progress + '%' : '录制 8 秒'}
    </button>
    {(failed || file.failed) && <span role="alert">录制失败，请换用支持视频录制的浏览器</span>}
  </span>
}
