// 每项依次是平假名、罗马字、例词、释义和跟读提示。顺序与音频的秒数对应。
type Entry = [string, string, string, string, string]
const chart: Entry[][] = [
  [
    ['あ', 'a', 'あさ', '早晨', '放松下巴，自然张口发 a。把「あさ」拆成「あ・さ」两拍，第一拍不要拖长。'],
    ['い', 'i', 'いぬ', '狗', '嘴角稍向两边展开，舌面抬高。读「い・ぬ」时，先发一个短而清楚的 i。'],
    ['う', 'u', 'うみ', '海', '双唇放松，略向中间收，避免向前噘嘴。交替读「い・う」，感受嘴角的变化。'],
    ['え', 'e', 'えき', '车站', '嘴比发 i 时稍微张开，舌位降低。把 e 保持在一个音上，别在末尾滑向 i。'],
    ['お', 'o', 'おと', '声音', '嘴唇略圆，发一个稳定的 o。读「お・と」，两拍的元音相同。'],
  ],
  [
    ['か', 'ka', 'かさ', '伞', '舌根短暂贴住软腭，再放开发 a。读「か・さ」，听开头的 k 和后面的 s。'],
    ['き', 'ki', 'きく', '听', '从 i 的口形开始，舌根短暂挡住气流再放开。对比「き・く」，注意嘴角的变化。'],
    ['く', 'ku', 'くも', '云', '先发 k，再接双唇不前突的 u。读「く・も」，到第二拍再把嘴唇收圆。'],
    ['け', 'ke', 'けさ', '今天早上', '舌根放开时直接接 e。对比「き・け」，第二拍嘴张得稍大一些。'],
    ['こ', 'ko', 'こえ', '人声', '发 k 后嘴唇略圆。读「こ・え」时保留两拍，分别发清 o 和 e。'],
  ],
  [
    ['さ', 'sa', 'さかな', '鱼', '舌尖靠近上齿龈，留细缝让气流通过，再接 a。读「さ・か・な」时保持三拍等长。'],
    ['し', 'shi', 'しお', '盐', '舌面靠近硬腭前部，舌尖不卷起，轻轻送气再接 i。读「し・お」，两拍分明。'],
    ['す', 'su', 'すな', '沙子', '用细细的 s 起音，接短促的 u，双唇不向前噘。对比「し・す」，注意舌面位置。'],
    ['せ', 'se', 'せかい', '世界', '从 s 的摩擦音直接过渡到 e。读「せ・か・い」，最后的 a 和 i 分属两拍。'],
    ['そ', 'so', 'そら', '天空', '先让气流从舌尖附近通过，再把嘴略收圆发 o。对比「す・そ」，听元音的不同。'],
  ],
  [
    ['た', 'ta', 'たこ', '章鱼', '舌尖贴住上齿龈再迅速放开，接 a。读「た・こ」时，第一拍用舌尖，第二拍用舌根。'],
    ['ち', 'chi', 'ちか', '地下', '舌面前部先挡住气流，再擦出声音接 i，舌尖别卷起。对比「ち・し」，前者起音有短暂阻塞。'],
    ['つ', 'tsu', 'つき', '月亮', '舌尖先堵住气流，再放开成 s 的摩擦音并接 u。把 tsu 合成一拍，和「す」对照听。'],
    ['て', 'te', 'て', '手', '舌尖轻抵上齿龈再放开，接稳定的 e。「て」只有一拍，收音时别多带一个 i。'],
    ['と', 'to', 'とり', '鸟', '放开舌尖的同时接略圆的 o。读「と・り」，第二拍舌尖只轻触一下。'],
  ],
  [
    ['な', 'na', 'なつ', '夏天', '舌尖抵住上齿龈，气流先从鼻腔通过，再放开接 a。对比「な・た」的起音。'],
    ['に', 'ni', 'にく', '肉', '舌面前部抬高，让气流先经过鼻腔，接 i。读「に・く」，嘴角从微展变为放松。'],
    ['ぬ', 'nu', 'ぬの', '布', '用鼻音 n 起头，接双唇放松的 u。对比「ぬ・の」，嘴唇到第二拍才略微收圆。'],
    ['ね', 'ne', 'ねこ', '猫', '舌尖抵住上齿龈发鼻音，放开后接 e。读「ね・こ」，第一拍别滑向 i。'],
    ['の', 'no', 'のり', '海苔', '从鼻音 n 过渡到略圆的 o。对比「の・も」，发「の」时双唇不用闭合。'],
  ],
  [
    ['は', 'ha', 'はな', '花', '放松喉部，轻轻呼气接 a。「はな」里读 ha，标记话题的助词「は」读 wa。'],
    ['ひ', 'hi', 'ひる', '白天', '保持 i 的口形，舌面靠近硬腭，让气流从中间擦过。对比「ひ・し」，听气流的差别。'],
    ['ふ', 'fu', 'ふね', '船', '两唇轻轻靠拢，从唇缝吹气接 u。上齿不要碰下唇，像轻吹一口热茶。'],
    ['へ', 'he', 'へや', '房间', '轻轻呼气接 e。「へや」里读 he，表示方向的助词「へ」读 e。'],
    ['ほ', 'ho', 'ほし', '星星', '嘴唇略圆，轻轻呼气后接 o。读「ほ・し」，第二拍再把嘴角稍微展开。'],
  ],
  [
    ['ま', 'ma', 'まち', '城镇', '先闭双唇发鼻音，再张口接 a。对比「ま・な」，注意双唇和舌尖分别在哪里挡住气流。'],
    ['み', 'mi', 'みみ', '耳朵', '双唇先合拢，再向两边微展发 i。读「み・み」，每一拍开始前都要闭唇。'],
    ['む', 'mu', 'むし', '虫子', '双唇合拢发 m，再放松接 u。对比「む・ぬ」，前者起音时双唇闭合。'],
    ['め', 'me', 'め', '眼睛', '闭唇发 m，张开后发单一的 e。对比「め・み」，第二拍嘴张得更小。'],
    ['も', 'mo', 'もも', '桃子', '闭唇发 m，放开后略收圆发 o。两次轻轻合唇，读「も・も」两拍。'],
  ],
  [
    ['や', 'ya', 'やま', '山', '舌面从接近 i 的位置迅速滑到 a。把 ya 读成一拍，再接「ま」。'],
    ['ゆ', 'yu', 'ゆき', '雪', '舌面从接近 i 的位置滑向 u，嘴唇保持放松。读「ゆ・き」，总共两拍。'],
    ['よ', 'yo', 'よる', '夜晚', '从接近 i 的舌位迅速滑到 o，嘴唇略圆。比较「よ」一拍和「い・お」两拍。'],
  ],
  [
    ['ら', 'ra', 'らいねん', '明年', '舌尖在上齿龈附近轻弹一下，立刻放开接 a。读「ら・い・ね・ん」，别持续卷舌。'],
    ['り', 'ri', 'りす', '松鼠', '嘴角微展，舌尖在上齿龈附近轻触一下，带出 i。对比「り・に」，前者没有持续鼻音。'],
    ['る', 'ru', 'るす', '不在家', '舌尖轻弹后放松双唇发 u。读「る・す」，保持两拍的元音一致。'],
    ['れ', 're', 'れきし', '历史', '舌尖在上齿龈附近快速轻弹，接清楚的 e。对比「れ・ね」，前者接触时间更短。'],
    ['ろ', 'ro', 'ろく', '六', '舌尖轻弹一下，嘴略收圆接 o。读「ろ・く」，第二拍放松双唇。'],
  ],
  [
    ['わ', 'wa', 'わたし', '我', '双唇稍收，再迅速打开接 a。把 wa 读成一拍，「わ・た・し」共三拍。'],
    ['を', 'wo', 'みずをのむ', '喝水', '用 wo 区分写法，现代标准语通常和「お」一样读 o。「みずをのむ」中，「を」放在动作的对象后。'],
    ['ん', 'n', 'ほん', '书', '拨音「ん」单独占一拍，发音随下一音变化。轻拍两下读「ほ・ん」，第二拍保持鼻音，不添元音。'],
  ],
]

export const groups = ['あ行', 'か行', 'さ行', 'た行', 'な行', 'は行', 'ま行', 'や行', 'ら行', 'わ行与拨音']
export const kana = chart.flatMap((row, group) => row.map(([hira, romaji, word, meaning, hint]) => ({
  group, hira, kata: String.fromCharCode(hira.charCodeAt(0) + 0x60), romaji, word, meaning, hint,
  column: 'aiueo'.indexOf(romaji.at(-1)!) + 1,
}))).map((item, index) => ({ ...item, index }))

export type Kana = typeof kana[number]
export type Script = 'hira' | 'kata'
export type Mode = 'reading' | 'listening' | 'pair' | 'typing' | 'word'
export const usesAudio = (mode: Mode) => mode === 'word' || mode === 'listening'
export const rowOf = (item: Kana) => kana.filter(other => other.group === item.group)
export const alternate = (script: Script) => script === 'hira' ? 'kata' : 'hira'
export const optionText = (item: Kana, mode: Mode, script: Script) =>
  mode === 'reading' || mode === 'typing' ? item.romaji : item[mode === 'pair' ? alternate(script) : script]

const aliases: Record<string, string[]> = { shi: ['si'], chi: ['ti'], tsu: ['tu'], fu: ['hu'], wo: ['o'], n: ['nn'] }

export function matchesReading(item: Kana, input: string) {
  const value = input.trim().normalize('NFKC').toLowerCase()
  return value === item.romaji || !!aliases[item.romaji]?.includes(value)
}

export function wordReading(item: Kana) {
  return [...item.word].map(c => {
    if (c === 'ず') return 'zu'
    if (c === 'を') return ' o '
    return kana.find(k => k.hira === c)?.romaji
  }).join('')
}

// 同一个假名可能出现两次（みみ、もも），也可能在词中或词末。
export function maskedWord(item: Kana) {
  return item.word.replaceAll(item.hira, '＿')
}

// 同一音连对两次视为掌握。答错就重新排入复习，手动标记与测验共用这一份进度。
export type Progress = Partial<Record<number, 'review' | 'once' | 'known'>>

export function record(progress: Progress, item: Kana, correct: boolean): Progress {
  const before = progress[item.index]
  const next = !correct ? 'review' : before === 'once' || before === 'known' ? 'known' : 'once'
  return { ...progress, [item.index]: next }
}

export function priorityPractice(progress: Progress, limit = 10) {
  const pool = (['review', 'once', undefined, 'known'] as const)
    .flatMap(status => shuffle(kana.filter(k => progress[k.index] === status)))
  return pool.slice(0, limit)
}

function shuffle<T>(items: T[]) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

function sound(item: Kana) {
  return item.romaji === 'wo' ? 'o' : item.romaji
}

export function questionFor(answer: Kana, pool: Kana[], mode: Mode, partner?: Kana) {
  if (mode === 'typing') return { mode, answer, choices: [] as Kana[] }
  const choices = [answer]
  // 易混专项和订正题优先加入对照字。短行从全表补齐，听辨题的四个读音必须不同。
  for (const other of [partner, ...shuffle(pool), ...shuffle(kana)]) {
    if (!other || choices.includes(other)) continue
    if (usesAudio(mode) && choices.some(item => sound(item) === sound(other))) continue
    choices.push(other)
    if (choices.length === 4) break
  }
  return { mode, answer, choices: shuffle(choices) }
}

export function questions(pool: Kana[], mode: Mode, limit = pool.length, contrast?: (answer: Kana) => Kana | undefined) {
  return shuffle(pool).slice(0, limit).map(answer => questionFor(answer, pool, mode, contrast?.(answer)))
}
