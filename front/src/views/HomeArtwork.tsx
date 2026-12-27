// 固定粒子分布，资料更新时不会重排或重新开始动画。
const embers = Array.from({ length: 56 }, (_, i) => (
  <i
    key={i}
    style={{
      left: (i * 37.4) % 101 + '%',
      bottom: (i * 13.6) % 24 + '%',
      height: 2 + (i % 7) + 'px',
      animationDuration: 5 + (i % 6) + 's',
      animationDelay: -(i * 4.33) + 's',
    }}
  />
))

export function ForgeEmbers() {
  return <div className="embers" aria-hidden="true">{embers}</div>
}

// 字标共用小写字母的字形，标题文字仍由首页提供。
export function ForgeWordmark() {
  return (
    <>
      <svg className="blade-word" viewBox="0 0 312 84" aria-hidden="true" fillRule="evenodd">
        <defs>
          <linearGradient id="steel" gradientUnits="userSpaceOnUse" x2="0" y2="88">
            <stop stopColor="var(--ink)" />
            <stop offset=".48" stopColor="var(--ink)" />
            <stop offset="1" stopColor="var(--steel)" />
          </linearGradient>
          <linearGradient id="plasma" gradientUnits="userSpaceOnUse" x2="0" y2="100">
            <stop stopColor="var(--flare)" />
            <stop offset=".48" stopColor="var(--acid)" />
            <stop offset="1" stopColor="var(--edge)" />
          </linearGradient>
          <path id="bowl" d="M25 21H34Q42 21 47 27V21H64V84H47V78Q42 84 34 84H21Q0 84 0 62V45Q0 21 25 21ZM26 37Q18 37 18 45V60Q18 68 26 68H37Q46 68 46 59V46Q46 37 37 37Z" />
          <path id="letter-e" d="M23 21H41Q64 21 64 44V58H18V62Q18 70 26 70H40Q46 70 47 65H64Q63 84 42 84H23Q0 84 0 61V44Q0 21 23 21ZM18 46H46V43Q46 35 38 35H26Q18 35 18 43Z" />
        </defs>
        <g fill="url(#steel)">
          <path d="M0 0H49Q71 0 71 21V27Q71 37 62 41Q73 44 73 57V63Q73 84 51 84H0V29L20 13H0ZM20 17V34H44Q51 34 51 27V23Q51 17 44 17ZM20 50V67H46Q53 67 53 60V57Q53 50 46 50Z" />
          <path d="M80 0H99V84H80Z" />
          <use href="#bowl" x="106" />
          <use href="#bowl" x="177" />
          <path d="M223 0H241V34H223Z" />
          <use href="#letter-e" x="248" />
        </g>
      </svg>
      <svg className="forge-word" viewBox="342 0 346 105" aria-hidden="true" fillRule="evenodd">
        <g fill="url(#plasma)">
          <path d="M342 0H415L401 18H362V35H399V53H362V84H342Z" />
          <path d="M431 21H450Q473 21 473 44V61Q473 84 450 84H431Q408 84 408 61V44Q408 21 431 21ZM435 37Q426 37 426 46V59Q426 68 435 68H446Q455 68 455 59V46Q455 37 446 37Z" />
          <path d="M480 21H498V30Q503 21 514 21H521V39H511Q499 39 499 51V84H480Z" />
          <use href="#bowl" x="526" />
          <path d="M572 70H590V83Q590 105 567 105H529L541 90H564Q572 90 572 82Z" />
          <use href="#letter-e" x="597" />
        </g>
      </svg>
    </>
  )
}
