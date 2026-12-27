import { useEffect, useRef, useState } from 'react'
import { ArrowUpLeft, BookOpen, Heart, MessageCircle, Play, RefreshCw, RotateCcw, Send, Square } from 'lucide-react'
import { agentConfigured, chat, gestures, localReply, steps, type Action, type Reply, type Turn } from '../lib/studios/bear/chat'
import type { Motion } from '../lib/studios/bear/motion'
import type { Act, Perform } from '../lib/studios/bear/stage'

const openings = {
  day: [
    ['你为什么叫麦麦？', '今天有点累，陪我聊聊吧', '讲个窗边的小故事吧'],
    ['你今天在窗边看到了什么？', '我有个好消息想和你分享', '假如我们开一家饼干店呢？'],
    ['你的蝴蝶结是谁送的？', '有件事我一直拿不定主意', '我们来接龙讲故事吧'],
  ],
  night: [
    ['下雨的时候你最喜欢做什么？', '睡不着，陪我聊一会儿吧', '讲个睡前故事'],
    ['今天最让你开心的事是什么？', '明天有件事让我有点紧张', '雨滴落在窗台后去了哪里？'],
    ['小熊也会做梦吗？', '我想和你分享一件小事', '讲讲月亮和小熊的故事吧'],
  ],
  local: [
    ['你为什么叫麦麦？', '今天有点累', '我有个好消息'],
    ['你好呀，麦麦', '我有点紧张', '我想和你说声晚安'],
  ],
}
const topicIcons = [MessageCircle, Heart, BookOpen]
const activity: Record<Motion, string> = {
  pet: '闭眼蹭蹭你的手', snack: '在吃巧克力饼干',
  idle: '在窗边晒太阳', think: '在想怎么回答', wave: '在向你挥手', hug: '给你一个拥抱',
  nod: '点头听你说', dance: '在跳摇摆舞', sleep: '在打盹', shy: '害羞地捂住脸', jump: '开心地跳起来',
  confused: '疑惑地歪着头', angry: '气鼓鼓地跺脚', surprised: '惊讶地捧住脸',
  sad: '委屈地擦眼泪', laugh: '捧着肚子大笑',
}

type Props = { act: Act; night: boolean; perform: Perform }

export default function BearChat({ act, night, perform }: Props) {
  const { motion } = act
  const [mode, setMode] = useState<'checking' | 'agent' | 'local'>('checking')
  const [page, setPage] = useState(0)
  const agent = mode === 'agent'
  const checking = mode === 'checking'
  const [pending, setPending] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [text, setText] = useState('')
  const [notice, setNotice] = useState('')
  const welcome = night ? '雨点在敲窗呢。\n睡前想聊点什么？我陪你。' : '嗨，给你留了块饼干。\n坐一会儿吧，今天过得怎么样？'
  const topics = openings[mode === 'local' ? 'local' : night ? 'night' : 'day']
  const request = useRef<AbortController | null>(null)
  const log = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    // 首次进入和浏览器从缓存恢复时只检查配置，不发送问候、草稿或历史。
    void connect()
    function restore(event: PageTransitionEvent) {
      if (event.persisted) void connect()
    }
    function leave() {
      reset()
      setMode('local')
    }
    window.addEventListener('pagehide', leave)
    window.addEventListener('pageshow', restore)
    return () => {
      window.removeEventListener('pagehide', leave)
      window.removeEventListener('pageshow', restore)
      request.current?.abort()
      request.current = null
    }
  }, [])
  useEffect(() => {
    const panel = log.current!
    // 横竖屏切换时跟住最新消息。单条长回复放不下时，从正文开头读起。
    function reveal() {
      const reply = panel.querySelector<HTMLElement>('.bear-turn:last-child .bear-reply')
      const bottom = panel.scrollHeight - panel.clientHeight
      panel.scrollTop = reply ? Math.min(bottom, reply.offsetTop) : pending ? bottom : 0
    }
    const resize = new ResizeObserver(reveal)
    resize.observe(panel)
    reveal()
    return () => resize.disconnect()
  }, [turns, pending])

  // 切换模式同时切断上下文，避免把本地聊天或上一轮的迟到响应交给模型。
  function reset(greeting?: Reply) {
    request.current?.abort()
    request.current = null
    setPage(0)
    setPending('')
    setTurns([])
    setNotice('')
    setText('')
    perform(greeting?.action ?? 'idle', greeting)
  }

  async function connect(manual = false) {
    const controller = new AbortController()
    request.current = controller
    const timer = setTimeout(() => controller.abort(), 5000)
    setMode('checking')
    setNotice('')
    try {
      const configured = await agentConfigured(controller.signal)
      if (request.current !== controller) return
      if (configured) {
        if (manual) reset({ reply: welcome, action: 'wave' })
        setMode('agent')
      } else {
        setMode('local')
        setNotice('暂未配置 Agent，已切换为本地聊天。')
      }
    } catch {
      if (request.current !== controller) return
      setMode('local')
      setNotice('暂时连不上 Agent，已切换为本地聊天。')
    } finally {
      clearTimeout(timer)
      if (request.current === controller) request.current = null
    }
  }

  function toggleAgent() {
    if (mode === 'local') {
      void connect(true)
    } else {
      reset()
      setMode('local')
    }
  }

  function stopWaiting() {
    request.current?.abort()
    request.current = null
    setText(pending)
    setPending('')
    perform('idle')
    input.current?.focus()
  }

  async function send() {
    const message = text.trim()
    if (!message || checking || request.current) return
    setText('')
    setNotice('')
    let response: Reply | undefined
    if (agent) {
      const controller = new AbortController()
      request.current = controller
      const timer = setTimeout(() => controller.abort(), 22000)
      setPending(message)
      perform('think')
      try {
        response = await chat(message, turns, controller.signal)
      } catch {
        if (request.current !== controller) return
        setMode('local')
        setNotice('Agent 暂未回应，已切回本地互动。')
      } finally {
        clearTimeout(timer)
      }
      if (request.current !== controller) return
      request.current = null
      setPending('')
    }
    response ??= localReply(message, turns.at(-1)?.response)
    setTurns([...turns, { message, response }].slice(-12))
    perform(response.action, response)
  }

  return (
    <aside aria-label="与麦麦聊天">
      <div className="bear-heading">
        <span className="bear-avatar" aria-hidden="true" />
        <div className="bear-name">
          <strong>麦麦</strong>
          <span role="status">{night && motion === 'idle' ? '在窗边听雨' : activity[motion]}</span>
        </div>
        <button className="bear-switch" role="switch" aria-checked={agent || checking} aria-busy={checking}
          aria-label="Agent 对话" aria-describedby="bear-privacy" onClick={toggleAgent}>
          {checking ? '连接中' : 'Agent'}<span />
        </button>
        <button aria-label="新会话" title="新会话" disabled={checking} onClick={() => { reset(); input.current?.focus() }}><RotateCcw /></button>
      </div>
      <div className="bear-log" ref={log}>
        <div role="log" aria-label="当前会话">
          {!turns.length && !pending && (mode !== 'local' ? <p>{welcome}</p> :
            <p>嗨，我是麦麦！{night ? '陪我听雨吧。' : '来晒太阳吧。'}今天过得怎么样？</p>)}
          {turns.map(({ message, response }, i) => {
            const sequence = steps(response)
            const labels = sequence.map(step => gestures[step])
            const active = act.source === response
            return (
              <div key={i} className="bear-turn">
                <p className="bear-user">{message}</p>
                <p className="bear-reply">{response.reply}</p>
                <div className="bear-sequence">
                  <button className="bear-replay" title={sequence.length > 1 ? '重播整组动作' : '重播动作'}
                    aria-label={'重播动作 · ' + labels.join('、')}
                    onClick={() => perform(response.action, response)}>
                    <Play />{sequence.length === 1 ? '再看一次' : '重播整组'}
                  </button>
                  {sequence.length > 1 && sequence.map((name, index) => (
                    <button key={index} title={'单独播放' + gestures[name]} aria-label={'单独播放 · ' + gestures[name]}
                      aria-current={active && index === act.step ? 'step' : undefined}
                      onClick={() => perform(name, response, index)}>
                      {gestures[name]}
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
          {pending && <><p className="bear-user">{pending}</p><p className="bear-thinking">麦麦在想<i /><i /><i /></p></>}
        </div>
        {!turns.length && !pending && <div className="bear-suggestions" role="group" aria-label="聊天话题">
          <div className="bear-topics">
            <span>聊点什么</span>
            <button onClick={() => setPage((page + 1) % topics.length)}><RefreshCw />换一换</button>
          </div>
          <div className="bear-prompts" aria-live="polite">
            {topics[page % topics.length].map((sample, i) => {
              const Topic = topicIcons[i]
              return (
                <button key={sample} onClick={() => { setText(sample); input.current?.focus() }}>
                  <Topic />{sample}<ArrowUpLeft />
                </button>
              )
            })}
          </div>
        </div>}
      </div>
      <div className="bear-composer">
        <textarea
          ref={input} value={text} readOnly={!!pending} maxLength={300} rows={2} autoComplete="off" aria-label="给麦麦发消息" aria-describedby="bear-privacy"
          placeholder={pending ? '等麦麦回复中…' : '想和麦麦说点什么？'}
          onChange={event => setText(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              void send()
            }
          }}
        />
        {pending ? (
          <button aria-label="停止等待" title="停止等待，恢复草稿" onClick={stopWaiting}><Square /></button>
        ) : (
          <button aria-label="发送" title={agent ? '发送给 Agent（Enter）' : '发送（Enter）'} disabled={!text.trim() || checking} onClick={send}><Send /></button>
        )}
      </div>
      {notice && <div className="bear-notice" role="alert">{notice}</div>}
      <div id="bear-privacy">
        {checking ? '正在检查 Agent 配置，尚未发送消息。' : agent ?
          '模型会收到这条消息和最近 4 轮对话，请勿发送敏感信息。' :
          '本地聊天，消息只在浏览器内处理。开启 Agent 会新建会话。'}
      </div>
    </aside>
  )
}
