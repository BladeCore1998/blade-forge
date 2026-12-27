import type { Layout } from '../lib/brief'

// 报头作为矢量插画随简报配色变化，打印时不依赖背景图选项。
export default function BriefCover({ cover, color, page }: Pick<Layout, 'cover' | 'color'> & { page: number }) {
  if (cover === 'plain') return null
  if (cover === 'wave') return <svg viewBox="0 0 300 96" aria-hidden="true" fill="none" stroke={color}>
    {Array.from({ length: 26 }, (_, i) =>
      <path key={i} opacity={.16 + i * .016} d={`M0 ${88 - i} C110 ${130 - i * 2},130 ${-90 + i * 5},300 ${32 + i * 2.3}`} />)}
  </svg>
  const prefix = 'bf-' + page + '-'
  return (
    <svg viewBox="0 0 420 150" aria-hidden="true" fill={color} preserveAspectRatio="xMaxYMax meet">
      <defs>
        <linearGradient id={prefix + 'sky'} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor={color} stopOpacity="0"/><stop offset="1" stopColor={color} stopOpacity=".16"/>
        </linearGradient>
        <pattern id={prefix + 'windows'} patternUnits="userSpaceOnUse" width="4" height="5">
          <rect width="2" height="3" fill="white" opacity=".45"/>
        </pattern>
        <linearGradient id={prefix + 'haze'}>
          <stop stopColor="white"/><stop offset=".44" stopColor="white" stopOpacity=".28"/><stop offset="1" stopColor="white" stopOpacity="0"/>
        </linearGradient>
      </defs>
      <path fill={'url(#' + prefix + 'sky)'} d="M0 0H420V146H0z"/>
      <circle cx="303" cy="67" r="47" opacity=".13"/>
      <circle cx="303" cy="67" r="54" opacity=".23" fill="none" stroke={color} strokeWidth=".75"/>
      <path d="M35 120 96 99l20 2 34-17 15 3 19-7 40 16 53-24 45 13 42-22 56 15v52H35" opacity=".1"/>
      <path d="m0 113 110-9 28-9 37 6 53-18 42 11 83-23 67 9v50H0" opacity=".13"/>
      <g opacity=".26">{Array.from({ length: 29 }, (_, i) => {
        const h = 10 + ((i * 31) % 23) + (i > 10 ? 14 : 0)
        return <rect x={73 + 12 * i} y={118 - h} width={11 + i % 5} height={h} key={i}/>
      })}</g>
      <g opacity=".72">
        <path d="M148 119V95h15v24m23 0V81h9v38m3 0V72l12-4v51m6 0V61h17v58m-14-58v-5h10v5m23 58V64h15v55m2 0V49l12 5v65m3 0V73h15v46m6 0V58h9v61m3 0V39l18-7v87m5 0V61h13v58m5 0V28h17v91m3 0V70h18v49m3 0V52h12v67m5 0V64h16v55"/>
        <path d="M236 119l3-75 3-8 1-13 2 13 3 8 2 75ZM361 29l4-12 2-14 1 14 4 12Z"/>
        <path fill={'url(#' + prefix + 'windows)'} d="M218 63h12v52h-12zm37 5h9v50h-9zm17-12h6v62h-6zm48-15h11v74h-11zm40-10h13v82h-13zm22 41h12v45h-12z"/>
        <path fill="#fff" opacity=".5" d="M242 45h2v62h-2zm90-9h2v68h-2zm37-7h1v69h-1zm-3 0h1v69h-1zm37 26h2v56h-2z"/>
      </g>
      <path d="M186 120v-14h22v-8h18v8h19V95h18V83h15v19h11V88h17v8h11V81h15v7h16v9h16V72h15v9h17V64h14v31h10v25" opacity=".9"/>
      <path d="M0 119h420v31H0z" fill="white"/>
      <path d="M60 119h360v31H60z" opacity=".14"/>
      <path d="M207 122h148l-41 3h54l-121 3 57-3zm86 10h127v3zm-30 8h118l-68 3z" opacity=".22"/>
      <g fill="none" stroke={color}>
        <path d="M0 120h420M35 112l277-1" strokeWidth="3"/>
        <path d="M124 125V77m4 48V77m56 47V66m4 58V66" strokeWidth="2.5"/>
        <path d="M45 112q57 0 81-31 26 60 60-11 33 45 98 41" strokeWidth="1.5"/>
        <path d="M90 112l36-30 30 30 30-41 37 41m-132 0 35-22 23 22m14 0 23-33 29 33" strokeWidth=".8"/>
        <path d="M156 48q5-2 8 2 2-6 8-6m-34 17q4-1 6 2 1-4 6-4m37-24q4-2 7 1 1-4 5-5" strokeWidth="1.6"/>
      </g>
      <path fill={'url(#' + prefix + 'haze)'} d="M0 0H420V150H0z"/>
    </svg>
  )
}
