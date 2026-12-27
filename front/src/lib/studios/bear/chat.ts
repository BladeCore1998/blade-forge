export const gestures = {
  wave: '挥挥手', hug: '抱一下', nod: '点点头', dance: '跳支舞',
  sleep: '打个盹', shy: '害羞了', jump: '跳起来', pet: '摸摸头', snack: '喂饼干',
  confused: '疑惑', angry: '生气', surprised: '惊讶', sad: '委屈', laugh: '大笑',
}
export type Action = keyof typeof gestures
export type Reply = { reply: string; action: Action; then?: Action[] }
export type Turn = { message: string; response: Reply }

export function steps(reply: Reply) {
  return [reply.action, ...(reply.then ?? [])]
}

// 只在画面里显示短句，完整答复仍可在对话中阅读。多步表演按标点分配台词。
export function caption(reply: Reply, step: number) {
  const parts = reply.reply.split(/(?<=[。！？!?，,；;])|\n/u).map(s => s.trim()).filter(Boolean)
  const count = Math.min(steps(reply).length, parts.length)
  if (step >= count) return ''
  const from = Math.round(parts.length * step / count)
  const end = Math.round(parts.length * (step + 1) / count)
  let text = parts[from]
  for (let i = from + 1; i < end; i++) {
    if ([...text, ...parts[i]].length > 16) break
    text += parts[i]
  }
  const chars = [...text]
  return chars.length > 16 ? chars.slice(0, 15).join('') + '…' : text.replace(/[，,；;]$/, '')
}

const lines: Record<Action, [string, string]> = {
  wave: ['这边这边！窗边的位置一直给你留着呢。', '看见你啦！小爪子都快挥出风了。'],
  hug: ['靠过来一点，分你一个软乎乎的熊抱。', '这次抱久一点。把不开心的事先放在我的小靠垫上吧。'],
  nod: ['嗯嗯，我在呢。两只耳朵都竖好啦。', '慢慢说，我还有一整晚的时间。'],
  dance: ['一二，左脚，右脚……哎呀，两只脚都踩在节拍上啦！', '这次你来打拍子，我负责扭一扭。'],
  sleep: ['嘘，窗边的月光刚好够盖一床被子。', '那我们在梦里碰头。暗号是两块饼干。'],
  shy: ['耳朵有点烫。你再说一遍，我还想听。', '让我躲在爪子后面偷偷笑一下。'],
  jump: ['好耶！我连脚底的肉垫都要开心得弹起来了！', '再高一点点！蝴蝶结都跟着飞起来啦。'],
  pet: ['嗯哼，就是这里。再往左耳朵那边挠挠？', '呼噜呼噜……小熊也是会打呼噜的。'],
  snack: ['咔嚓！巧克力豆掉到蝴蝶结上啦。下一块分给你。', '这块好酥！我得接着点，免得碎屑钻进毛毛里。'],
  confused: ['咦？让我换只耳朵再想想。', '脑袋歪到这边，还是有个小问号。'],
  angry: ['哼！我要跺两下脚。好啦，气跑掉一半了。', '我就气三秒钟。一、二……忘了气什么啦。'],
  surprised: ['哇！两只耳朵都竖起来了！', '真的呀？我的小爪子都忘了放下来。'],
  sad: ['呜，眼角怎么湿湿的。借我一小会儿擦擦。', '鼻尖有一点酸。我先把这颗小泪珠擦掉。'],
  laugh: ['哈哈哈，快扶住我！肚皮都在抖啦。', '等一下，让我喘口气……噗，又笑出来了！'],
}

const requests: [RegExp, Action][] = [
  [/跳(?:个|支|一支|一个)?舞|舞蹈|扭一扭|dance/i, 'dance'],
  [/抱(?!臂)|爱心|靠垫|hug/i, 'hug'], [/摸摸|摸头|揉揉|蹭蹭|挠挠|\bpet\b/i, 'pet'],
  [/喂你|投喂|饼干|饿了|cookie/i, 'snack'], [/挥|招手|wave/i, 'wave'],
  [/点(?:个|点)?头|nod/i, 'nod'], [/害羞|捂脸|shy/i, 'shy'],
  [/疑惑|困惑|歪(?:个|歪|一下)?头|满头问号|一脸不解|confused|puzzled/i, 'confused'],
  [/生(?:个|下)?气|生闷气|气鼓鼓|气呼呼|发脾气|发火|愤怒|跺跺?脚|抱臂|angry/i, 'angry'],
  [/惊讶|惊喜|震惊|吃惊|吓(?:了)?一跳|surprised?|shocked/i, 'surprised'],
  [/委屈|哭(?:一下|一个|泣|鼻子|哭)|掉眼泪|难过的样子|伤心的表情|^哭$|\b(?:sad|cry)\b/i, 'sad'],
  [/大笑|笑(?:一笑|一下|一个|起来|出声|出来|翻了|笑)|哈哈|捧腹|laugh/i, 'laugh'],
  [/睡觉|去睡|打(?:个)?盹|休息|sleep/i, 'sleep'], [/(?<!心)跳|蹦|jump/i, 'jump'],
]

const verbs: Record<Action, string> = {
  wave: '挥挥手', hug: '抱抱你', nod: '点点头', dance: '跳支舞', sleep: '打个盹',
  shy: '捂住脸', jump: '跳起来', pet: '蹭蹭你的手', snack: '吃块饼干',
  confused: '歪歪头', angry: '气鼓鼓地跺脚', surprised: '惊讶地捧脸', sad: '擦擦眼泪', laugh: '捧着肚子笑',
}

function response(action: Action, previous?: Reply): Reply {
  const [first, second] = lines[action]
  return { action, reply: previous?.reply === first ? second : first }
}

export function localReply(message: string, previous?: Reply): Reply {
  // 先按语序识别要求，再用心情词补充。把「不想抱，陪我说说话」与请求拥抱分开。
  const actions: Action[] = []
  let declined = false
  let listening = false
  const request = message.replace(/(别|不要|不想|不必|不用)再/g, '$1')
  for (const part of request.split(/然后|接着|最后|再|之后|并且|[和与，、。！？；,!?;]|\b(?:and|then)\b/i)) {
    // “我很生气”是在倾诉，“给我表演生气”才是指令。后续还可以明确要求抱抱。
    if (/我.{0,8}(生气|委屈|愤怒|困惑|疑惑|想哭|发火)|气死我了|气坏了|我被气|i(?:'m| am) (?:angry|sad|confused)/i.test(part)
      && !/给我|帮我|想看|让我看|你能|你来|让你|表演|假装|装作|演个|做个|来个/.test(part)) {
      listening = true
      continue
    }
    const action = requests.find(([pattern]) => pattern.test(part))
    if (!action) continue
    if (/(?<!特)别|不要|不想|不需|不必|不用|不吃|不跳|不抱|不睡|不摸|不生气|不哭|不笑|don't/i.test(part)) declined = true
    else actions.push(action[1])
  }
  if (actions.length > 1) return {
    action: actions[0], then: actions.slice(1, 3),
    reply: '先' + actions.slice(0, 3).map(action => verbs[action]).join('，再') + '！',
  }
  if (actions.length) return response(actions[0], previous)
  if (listening) return { action: 'nod', reply: '我把耳朵凑近一点。慢慢说，我在听呢。' }
  if (declined) return { action: 'nod', reply: '好，我就坐在这里陪着你。' }
  if (previous && /再来|再一次|再一遍|再做/.test(message)) return { ...previous, reply: '好呀，再来一次！' }
  if (/叫什么|你是谁|你的名字|为什么叫麦麦/.test(message)) return { action: 'wave', reply: '我叫麦麦。晒过太阳，身上就有烤麦子的味道。' }
  if (/睡不着|失眠|难过|委屈|累|不开心|不高兴|压力|烦|伤心|紧张|想哭|害怕|孤单|孤独|sad/i.test(message)) return response('hug', previous)
  if (/困|晚安|night/i.test(message)) return response('sleep', previous)
  if (/可爱|喜欢|爱你|谢谢|夸|cute/i.test(message)) return response('shy', previous)
  if (/开心|快乐|加油|真棒|好消息|成功|太好了|耶/i.test(message)) return response('jump', previous)
  if (/你好|嗨|拜拜|再见|早安|早上好|hello|^hi/i.test(message)) return response('wave', previous)
  return response('nod', previous)
}

export async function agentConfigured(signal: AbortSignal) {
  const res = await fetch('/api/v1/bear/status', { cache: 'no-store', signal })
  if (!res.ok) throw new Error()
  return (await res.json())?.configured === true
}

function validAction(value: unknown): value is Action {
  return typeof value === 'string' && Object.hasOwn(gestures, value)
}

export async function chat(message: string, history: Turn[], signal: AbortSignal): Promise<Reply> {
  const res = await fetch('/api/v1/bear/chat', {
    method: 'POST', cache: 'no-store', signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history: history.slice(-4) }),
  })
  if (!res.ok) throw new Error()
  const data = await res.json()
  if (typeof data?.reply !== 'string' || !data.reply.trim() || [...data.reply].length > 160 ||
      !validAction(data.action) || (data.then !== undefined &&
        (!Array.isArray(data.then) || data.then.length > 2 || !data.then.every(validAction)))) throw new Error()
  return { reply: data.reply.trim(), action: data.action, then: data.then }
}
