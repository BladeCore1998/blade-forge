import type { Studio } from '../../config/site'
import type { Ink } from './paint'

type Settings = {
  gesture: string
  sliders: [name: string, min: number, max: number, initial: number][]
  colors: { name: string; ink: Ink }[]
}

export const settings: Record<Studio['id'], Settings> = {
  galaxy: {
    gesture: '拖动旋转星系',
    sliders: [['旋臂数量', 2, 8, 4], ['卷曲程度', 16, 96, 62], ['星尘密度', 15, 100, 85]],
    colors: [
      { name: '熔金', ink: ['#ff9a33', '#ff7c32', '#d13d13'] },
      { name: '蓝移', ink: ['#65f4ff', '#6588ff', '#274bf8'] },
      { name: '赤焰', ink: ['#ffda7e', '#ff543e', '#ee1956'] },
      { name: '星云', ink: ['#ff9ddd', '#9643ff', '#2252ff'] },
    ],
  },
  aurora: {
    gesture: '拖动改变光带的走向',
    sliders: [['波形频率', 1, 9, 5], ['振幅', 5, 100, 65], ['展开幅度', 8, 100, 61]],
    colors: [
      { name: '极昼', ink: ['#95ff86', '#06f6d7', '#4451ff'] },
      { name: '暮光', ink: ['#ffa04c', '#ff447d', '#6808ff'] },
      { name: '冰川', ink: ['#ffffff', '#37bfff', '#2936db'] },
      { name: '青柠', ink: ['#e8ff5c', '#80f019', '#02b77b'] },
    ],
  },
  kaleidoscope: {
    gesture: '拖动绘制对称笔迹',
    sliders: [['对称数量', 3, 18, 10], ['笔触粗细', 1, 7, 2], ['旋转角度', -90, 90, 0]],
    colors: [
      { name: '绯樱', ink: ['#ffbe71', '#ff3c88', '#8453ff'] },
      { name: '霓虹', ink: ['#fff093', '#00eeff', '#ff3587'] },
      { name: '琉璃', ink: ['#ffffff', '#56ffd3', '#2182ff'] },
      { name: '鎏金', ink: ['#fff0cc', '#fca531', '#ff502c'] },
    ],
  },
}
