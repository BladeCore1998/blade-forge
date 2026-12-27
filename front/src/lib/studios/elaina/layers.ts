import { details, type Section } from './details'
import { refineVoyage, voyageParts } from './voyage-parts'
import { flightParts } from './flight-parts'

// 在 1536 × 1024 原画上按遮挡顺序划分静态区域。后画的路径优先。
// 只对可见像素分类，保留原画坐标、颜色和透明度。
type Part = [name: string, path: string]
const regions: Record<string, Part[]> = {
  witch: [
    ['后发主体', 'M0 0H1140V585L1045 597L1001 550L945 535Q888 520 808 587Q746 662 716 733L736 740Q793 721 815 658Q808 728 730 765L693 843L641 903L603 913L514 1024H0Z'],
    ['后发主体', 'M684 0H1140V399L1074 447L1035 418Q1031 513 965 538L947 529L832 468Q748 429 715 374Z'],
    ['魔女帽与飘带', 'M0 0H1536V388L1167 416L1081 471Q1132 424 1026 286L1010 294L1010 254Q950 199 836 270Q770 315 707 346Q633 437 607 524L568 530Q450 531 362 448L0 438Z'],
    ['胸前蝴蝶结', 'M996 604Q1023 591 1050 620L1068 613Q1105 587 1105 640Q1129 645 1126 696L1112 687Q1158 733 1171 771L1146 757L1150 816L1111 782L1074 712Z'],
    ['扶帽的手', 'M1161 387L1201 370L1260 410L1242 524L1218 594L1221 678L1168 610L1176 484L1167 446L1167 420L1186 394L1201 384L1176 392Z'],
  ],
  letter: [
    ['后发主体', 'M0 0H1200V547L948 555L907 538L768 526L714 540Q619 612 637 721L612 850L661 901L649 925L661 996L594 1024H0Z'],
    ['后发主体', 'M527 0H1250V406L1005 387L974 397L947 456L897 461L886 506L850 499L730 430L695 376L607 428L558 323Z'],
    ['花冠', 'M515 326L529 240L611 207L666 203L688 218L672 277L692 291L682 341L653 344L634 398L619 372L597 415L579 380L576 350Z'],
    ['发带', 'M495 663L506 631Q535 628 542 647L559 652Q592 655 606 675L585 701L559 678L580 744L551 764L551 671L499 736L482 704L539 665Z'],
    ['信与双手', 'M907 573L1066 533L1111 658L1089 664L1095 692L1058 775L1073 814L1026 837L1012 794L992 816L960 782L969 765L956 691Z'],
  ],
  festival: [
    ['后发主体', 'M0 0H1110V620L1010 616L921 548L805 531Q724 537 698 574L714 615L680 716L653 747L526 756L530 824L420 911L430 1024H0Z'],
    ['后发主体', 'M689 0H1117L1078 438L1030 405Q991 485 930 474Q915 506 920 561L869 543L801 450L746 417L676 485L663 330Z'],
    ['肩前长发', 'M805 438L854 432Q906 491 893 555Q921 672 798 679Q871 674 882 599Q853 627 816 608Q920 637 859 514Q845 474 805 438Z'],
    ['发髻与花簪', 'M390 0H780L756 110Q700 123 654 194L691 256L679 296L614 338L607 391L602 555L563 486L568 586L536 592L548 421L526 557L485 501L508 430L430 453L451 405L523 395L390 384Z'],
    ['苹果糖与手', 'M1040 443Q1053 392 1131 396L1207 435L1263 634L1203 718L1216 824L1152 746L1146 686L1127 622L1142 567L1117 518Q1052 544 1040 443Z'],
    ['腰带与结饰', 'M456 1024L470 875L539 825L529 771Q608 741 659 762L646 785L662 857L560 1024ZM887 830Q989 769 1112 826V1016L876 1003Z'],
  ],
  lamp: [
    ['后发主体', 'M530 0H1536V1024H1154L1176 971L1087 875L1065 821Q1113 806 1069 738L963 693L922 677L874 599L749 584L720 664Q691 618 640 614Q583 620 571 643L571 550L540 485ZM651 619Q706 703 609 804Q553 866 611 907Q614 830 687 768Q749 734 651 619Z'],
    ['后发主体', 'M568 0H971L880 381L884 488Q875 554 845 555L849 615L818 643L753 603L751 570Q696 547 654 505L587 461Z'],
    ['魔女帽与飘带', 'M0 0H1536V424L1116 441L1016 505L993 495Q1014 404 889 294L845 308L849 272Q796 238 698 289L560 357Q508 425 547 458L540 497L554 552L428 566L372 556L328 548L281 527L0 481Z'],
    ['胸前蝴蝶结', 'M736 673L806 684L838 673L869 687Q923 664 943 692L934 777L910 778L929 925L888 886L851 935L856 745L830 749L838 907L803 870L775 944L776 882L747 877L799 761L762 789L729 766Z'],
    ['提灯与手', 'M318 579L379 440L407 396L463 375L493 390L512 422C553 437 548 496 506 506L523 530L516 539Q604 574 565 602L567 729Q590 765 518 768L492 802L471 769Q393 762 418 739L419 596Q383 573 470 538L463 526L480 509L448 478L400 517L369 611Z M455 474Q475 505 496 494Q539 490 529 450Q522 425 491 427L470 456Z'],
  ],
  winter: [
    ['后发主体', 'M0 0H1536V1024H1114L1011 905L973 770L924 679L903 623L771 531L556 519L491 535L443 624L359 657L0 678Z'],
    ['后发主体', 'M490 156L797 142L856 374L838 471L816 520L765 528L756 558L674 516L556 490Z'],
    ['魔女帽与帽带', 'M0 0H1536V397L901 430Q905 331 766 218Q690 224 606 277Q508 347 462 357Q418 446 399 552L303 557L0 512Z'],
    ['红围巾', 'M0 704L452 626L459 575L535 518Q671 507 761 556L767 534Q884 535 902 609L806 707Q764 779 547 675L462 770L399 809L343 1024H0Z'],
    ['辫尾发束', 'M503 513L535 516L469 693L492 708L464 741L452 736L461 766L426 775L427 746L401 810L348 801L337 752L405 711L392 704L414 674L445 690Z'],
    ['热可可与手套', 'M740 767L739 689L777 642L777 607Q803 567 849 592L896 606L895 616Q942 609 922 672L928 715L901 796L871 820L847 808L840 748L811 745L787 813Z'],
  ],
}

type Frame = { x: number; y: number; w: number; h: number }
type PartInfo = { name: string; section: Section; frame: Frame }

export function partitionPortrait(id: string, image: HTMLImageElement | HTMLCanvasElement) {
  const paths = regions[id]
  const { width, height } = image
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0, 0, width, height)
  const partition = new Uint8Array(width * height)
  const full = { x: 0, y: 0, w: width, h: height }
  const flight = id === 'flight'
  const layers: PartInfo[] = [{ name: flight ? '天空与云层' : '服装与躯干', section: '服饰', frame: full }]
  const live = id === 'voyage'
  const sx = width / (live ? 864 : flight ? 1192 : 1536), sy = height / (live ? 1152 : flight ? 1686 : 1024)
  ctx.scale(sx, sy)

  // 五官不到整图面积的 1%，只读回路径控制点包围的矩形。
  function mark(section: Section, name: string, path: string, base?: Uint8Array) {
    const existing = layers.findIndex(item => item.name === name)
    const layer = existing >= 0 ? existing : layers.push({ name, section, frame: full }) - 1
    const iris = name.endsWith('瞳孔') || name.endsWith('高光')
      ? layers.findIndex(l => l.name === name.slice(0, 2) + '虹膜') : -1
    const line = name.endsWith('睫线')
    const lip = name === '唇线与微笑'
    let x = 0, y = 0, w = width, h = height
    if (!/[HV]/.test(path)) {
      const coords = path.match(/\d+/g)!.map(Number)
      const xs = coords.filter((_, i) => !(i % 2)), ys = coords.filter((_, i) => i % 2)
      x = Math.floor(Math.min(...xs) * sx)
      y = Math.floor(Math.min(...ys) * sy)
      w = Math.min(width, Math.ceil(Math.max(...xs) * sx)) - x
      h = Math.min(height, Math.ceil(Math.max(...ys) * sy)) - y
    }
    ctx.clearRect(0, 0, width / sx, height / sy)
    ctx.fill(new Path2D(path))
    const mask = ctx.getImageData(x, y, w, h).data
    for (let row = 0; row < h; row++) {
      let index = (row + y) * width + x
      for (let col = 0; col < w; col++, index++) {
        if (mask[(row * w + col) * 4 + 3] < 128) continue
        if (base && !base[index]) continue
        if (iris !== -1 && partition[index] !== iris) continue
        // 排除睫毛尖之间的皮肤色，避免细线单独显示时带出一圈肤色。
        const p = index * 4
        if (line && pixels.data[p] > 206 && pixels.data[p + 1] > 154 && pixels.data[p + 2] > 132) continue
        if (lip && pixels.data[p] > 238 && pixels.data[p + 1] > 181) continue
        partition[index] = layer
      }
    }
  }
  if (flight) {
    for (const [section, name, path] of flightParts) mark(section, name, path)
    return { canvas, ctx, pixels, partition, layers, full }
  }
  if (live) {
    for (const [section, name, path] of voyageParts) mark(section, name, path)
    refineVoyage(pixels, partition, layers)
    return { canvas, ctx, pixels, partition, layers, full }
  }
  for (const [name, path] of paths) {
    const hair = ['后发主体', '肩前长发', '辫尾发束', '发髻与花簪', '发带'].includes(name)
    mark(hair ? '头发' : '服饰', name, path)
  }
  const split = layers.map(({ name }) => name === '后发主体' || name === '辫尾发束')
  const base = partition.map(index => split[index] ? 1 : 0)
  for (const [section, name, path] of details[id]) mark(section, name, path, base)
  return { canvas, ctx, pixels, partition, layers, full }
}

export function splitPortrait(id: string, image: HTMLImageElement | HTMLCanvasElement) {
  const { canvas, ctx, pixels, partition, layers, full } = partitionPortrait(id, image)
  const { width, height } = canvas
  const rgba = new Uint32Array(pixels.data.buffer)
  const bounds = layers.map(() => ({ left: width, right: 0, top: height, bottom: 0 }))
  for (let i = 0; i < partition.length; i++) {
    if (pixels.data[4 * i + 3] < 8) continue
    const b = bounds[partition[i]]
    const x = i % width, y = Math.floor(i / width)
    b.left = Math.min(b.left, x)
    b.top = Math.min(b.top, y)
    b.right = Math.max(b.right, x)
    b.bottom = Math.max(b.bottom, y)
  }
  layers.forEach((layer, i) => {
    const b = bounds[i]
    const w = Math.min(width, Math.max(id === 'voyage' ? 66 : 150, (b.right - b.left + 1) * 1.35, (b.bottom - b.top + 1) * width / height * 1.35))
    const h = w * height / width
    layer.frame = {
      x: Math.max(0, Math.min(width - w, (b.left + b.right - w) / 2)),
      y: Math.max(0, Math.min(height - h, (b.top + b.bottom - h) / 2)), w, h,
    }
  })

  const output = ctx.createImageData(width, height)
  const buffer = new Uint32Array(output.data.buffer)
  // 原尺寸导出与局部检查共用同一份像素归属，裁切和参照底图只影响预览。
  function paint(target: HTMLCanvasElement, visible: ReadonlySet<number>) {
    const enabled = layers.map((_, i) => visible.has(i))
    for (let i = 0; i < partition.length; i++) {
      buffer[i] = enabled[partition[i]] ? rgba[i] : 0
    }
    target.getContext('2d')!.putImageData(output, 0, 0)
  }

  const scratch = document.createElement('canvas')
  scratch.width = width
  scratch.height = height
  function preview(dest: HTMLCanvasElement, visible: ReadonlySet<number>, frame: Frame, reference: boolean) {
    if (frame === full && !reference) return paint(dest, visible)
    paint(scratch, visible)
    const target = dest.getContext('2d')!
    const { x, y, w, h } = frame
    target.clearRect(0, 0, width, height)
    if (reference) {
      target.globalAlpha = .24
      target.drawImage(image, x, y, w, h, 0, 0, width, height)
      target.globalAlpha = 1
    }
    target.drawImage(scratch, x, y, w, h, 0, 0, width, height)
  }

  function pick(x: number, y: number, frame: Frame) {
    const i = Math.floor(frame.y + y * frame.h) * width + Math.floor(frame.x + x * frame.w)
    return pixels.data[4 * i + 3] > 8 ? partition[i] : null
  }

  function png(visible: ReadonlySet<number>) {
    paint(canvas, visible)
    return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error())))
  }

  async function archive(progress: (n: number) => boolean) {
    const { zipSync } = await import('fflate')
    const files: Record<string, Uint8Array> = {}
    for (const [i, layer] of layers.entries()) {
      if (!progress(i + 1)) throw new Error()
      const blob = await png(new Set([i]))
      const name = String(i + 1).padStart(2, '0') + '-' + layer.name + '.png'
      files[name] = new Uint8Array(await blob.arrayBuffer())
    }
    return new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' })
  }
  return { layers, full, all: new Set(layers.keys()), preview, pick, archive, png }
}
