import type { ReactNode } from 'react'

// 按词卡的当前义项选图，例如 right 在词库里表示“正确的”，不画成向右箭头。
const drawings = new Map<string, ReactNode>()
const ink = '#163c49'
const teal = '#087f77'
const coral = '#ee6144'
const paper = '#fffcf3'

function add(words: string, drawing: ReactNode) {
  for (const word of words.split(' ')) drawings.set(word, drawing)
}

function Ball({ x, y, r = 11, color = coral }: { x: number; y: number; r?: number; color?: string }) {
  return <g transform={`translate(${x} ${y})`}>
    <circle cy={r * .15} r={r} fill={ink} opacity=".16" />
    <circle r={r} fill={color} />
    <circle cx={-r * .28} cy={-r * .33} r={r * .22} fill="white" opacity=".5" />
  </g>
}

function Arrow({ angle = 0 }: { angle?: number }) {
  return <path transform={`rotate(${angle} 50 50)`} d="M19 50H80M60 30L80 50L60 70"
    stroke={ink} strokeWidth="9" fill="none" />
}

for (const [words, angle] of [
  ['left backward', 180], ['forward ahead', 0], ['upwards upward', -90], ['down', 90],
] as const) add(words, <Arrow angle={angle} />)

for (const [words, angle] of [
  ['east', 0], ['south southern', 90], ['west western', 180], ['northern', -90], ['northwest', -135],
] as const) add(words, <>
  <circle cx="50" cy="50" r="35" fill={paper} stroke={ink} strokeWidth="3" />
  <circle cx="50" cy="50" r="30" fill="none" stroke={ink} strokeDasharray="1 10.78" strokeWidth="3" />
  <g transform={`rotate(${angle} 50 50)`}>
    <path d="M50 42L78 50L50 58Z" fill={coral} /><path d="M50 42L28 50L50 58Z" fill={ink} />
  </g>
  <circle cx="50" cy="50" r="4" fill={paper} />
</>)

for (const [words, y, line] of [
  ['above upper', 29, 61], ['below under underneath', 68, 37],
  ['top', 34, 47], ['bottom', 68, 81],
] as const) add(words, <>
  <rect x="15" y={line} width="70" height="9" rx="4.5" fill={ink} />
  <Ball x={50} y={y} r={13} />
</>)

for (const [words, x, y] of [
  ['inside', 43, 50], ['outside', 82, 50], ['behind', 60, 35],
] as const) add(words, <>
  {words === 'behind' && <Ball x={x} y={y} r={17} />}
  <rect x="16" y="23" width="52" height="55" rx="9" fill={words === 'behind' ? teal : paper}
    stroke={ink} strokeWidth="4" />
  {words !== 'behind' && <Ball x={x} y={y} />}
</>)

for (const [words, x] of [['beside near', 47], ['far distance', 82]] as const) add(words, <>
  <path d="M20 67H82" stroke={ink} strokeWidth="3" strokeDasharray="2 6" />
  <rect x="10" y="39" width="21" height="21" rx="5" fill={teal} />
  <Ball x={x} y={49} r={10} />
</>)

add('centre center central middle', <>
  <circle cx="50" cy="50" r="33" stroke={teal} strokeWidth="5" fill={paper} />
  <circle cx="50" cy="50" r="21" stroke={teal} strokeWidth="4" fill="none" />
  <Ball x={50} y={50} />
</>)
add('among', <>
  {[0, 1, 2, 3, 4, 5].map(i => <circle key={i} cx="50" cy="22" r="10" fill={teal}
    transform={`rotate(${i * 60} 50 50)`} />)}
  <Ball x={50} y={50} />
</>)

for (const [words, up] of [
  ['increase rise growth increasingly improvement', true], ['decrease decline reduce reduction', false],
] as const) add(words, <g>
  {(up ? [14, 24, 34, 48] : [48, 34, 24, 14]).map((h, i) => <rect key={h} x={15 + i * 19} y={83 - h} width="13" height={h}
    rx="3" fill={up ? teal : coral} />)}
  <path d={up ? 'M17 54L34 38L49 43L78 16H62M78 16V30' : 'M19 17L41 38L55 33L80 56H65M80 56V41'}
    stroke={ink} strokeWidth="5" fill="none" />
</g>)

for (const [words, x] of [
  ['before previous past', 26], ['after later next', 70],
] as const) add(words, <>
  <path d="M10 50H92L84 42M92 50L84 58" fill="none" stroke={ink} strokeWidth="4" />
  <rect x="46" y="26" width="8" height="48" rx="4" fill={teal} />
  <Ball x={x} y={50} r={10} />
</>)

for (const [words, sizes] of [
  ['big large', [8, 8, 18]], ['huge enormous', [5, 5, 21]], ['small', [14, 14, 7]], ['tiny', [14, 14, 4]],
] as const) add(words, <>
  {sizes.map((r, i) => <Ball key={i} x={19 + i * 27} y={50} r={r} color={i === 2 ? coral : teal} />)}
</>)
for (const [words, lengths, vertical] of [
  ['short narrow', [60, 24], false], ['long wide length width', [24, 66], false],
  ['tall high', [26, 62], true], ['low', [62, 26], true],
] as const) add(words, <g transform={vertical ? 'translate(0 100) rotate(-90)' : undefined}>
  <rect x="17" y="26" width={lengths[0]} height="17" rx="6" fill={teal} />
  <rect x="17" y="56" width={lengths[1]} height="17" rx="6" fill={coral} />
</g>)

add('triangle', <path d="M50 17L85 78H15Z" fill={teal} />)
add('square', <rect x="20" y="20" width="60" height="60" rx="3" fill={teal} />)
add('circle', <circle cx="50" cy="50" r="30" stroke={teal} strokeWidth="8" fill="none" />)
add('round', <Ball x={50} y={50} r={32} color={teal} />)
add('point', <Ball x={50} y={50} r={9} />)
add('line straight horizontal', <path d="M15 50H85" stroke={teal} strokeWidth="7" />)
add('parallel', <path d="M18 38H82M18 62H82" stroke={teal} strokeWidth="7" />)
add('angle', <>
  <path d="M19 74H83M19 74L64 20" fill="none" stroke={ink} strokeWidth="6" />
  <path d="M44 45A38 38 0 0 1 57 74" stroke={coral} strokeWidth="6" fill="none" />
</>)
for (const [words, count] of [['half', 2], ['quarter', 1], ['whole', 4], ['part', 3]] as const) {
  add(words, <g stroke={paper} strokeWidth="2.5">{[0, 1, 2, 3].map(i =>
    <path key={i} d="M50 50V15A35 35 0 0 1 85 50Z" transform={`rotate(${90 * i} 50 50)`}
      fill={i < count ? teal : paper} />)}</g>)
}

function Label({ value }: { value: string }) {
  return <text x="50" y="53" dominantBaseline="middle" textAnchor="middle" fill={ink}
    fontSize={value.length > 3 ? 30 : value.length === 3 ? 38 : 52} fontWeight="800">{value}</text>
}
for (const [words, symbol] of [
  ['equal equality', '='], ['plus add addition', '+'], ['minus subtract', '−'], ['divide division', '÷'],
  ['percent percentage', '%'], ['double', '×2'], ['twice', '×2'], ['once', '×1'], ['odd', '1 3 5'],
]) add(words, <Label value={symbol} />)

function sequence(words: string, draw: (n: number) => ReactNode, start = 1) {
  words.split(' ').forEach((word, i) => add(word, draw(start + i)))
}
sequence('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty',
  n => <Label value={String(n)} />, 0)
sequence('thirty forty fifty sixty seventy eighty ninety', n => <Label value={String(n * 10)} />, 3)
add('thousand', <Label value="1000" />)
add('hundred', <Label value="100" />)
add('nil naught', <Label value="0" />)
sequence('first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth',
  n => <Label value={n + (['', 'st', 'nd', 'rd'][n] || 'th')} />)

function Calendar({ n, week = false }: { n: number; week?: boolean }) {
  return <>
    <rect x="14" y="18" width="72" height="66" rx="9" fill={paper} />
    <path d="M14 35V27Q14 18 23 18H77Q86 18 86 27V35Z" fill={week ? teal : coral} />
    <path d="M30 14V24M70 14V24" stroke={ink} strokeWidth="5" />
    <text x="50" y="61" fontSize="28" fontWeight="800" fill={ink} textAnchor="middle">{n}</text>
    {Array.from({ length: week ? 7 : 12 }, (_, i) =>
      <circle key={i} cx={(week ? 23 : 22.5) + i * (week ? 9 : 5)} cy="72"
        r={week ? 3.6 : 2.1} fill={i + 1 === n ? ink : '#bad0ce'} />)}
  </>
}
sequence('monday tuesday wednesday thursday friday saturday sunday', n => <Calendar n={n} week />)
sequence('january february march april', n => <Calendar n={n} />)
sequence('june july august september october november december', n => <Calendar n={n} />, 6)
add('may', <Label value="?" />)

for (const [names, color] of [
  ['red', '#da3029'], ['yellow', '#ffda17'], ['blue', '#1761d6'], ['green', '#0f9d46'],
  ['purple', '#8730bf'], ['pink', '#ff83ba'], ['grey gray', '#888'], ['black', '#111'], ['white', '#fff'],
]) add(names, <g transform="rotate(-12 50 50)">
  <rect x="21" y="17" width="58" height="70" rx="7" fill={paper} />
  <rect x="26" y="22" width="48" height="48" rx="4" fill={color} stroke="#163c4922" strokeWidth="1.5" />
  <path d="M29 78H51" stroke={ink} strokeWidth="3" />
</g>)

export function diagramFor(term: string) {
  return drawings.get(term)
}

export function WordDiagram({ diagram }: { diagram: ReactNode }) {
  return <svg className="word-diagram" viewBox="0 0 100 100" strokeLinecap="round" strokeLinejoin="round">
    {diagram}
  </svg>
}
