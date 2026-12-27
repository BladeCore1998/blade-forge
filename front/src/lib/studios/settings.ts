import type { Ink } from './paint'
import { skies } from './skyline/palette'

type Settings = {
  gesture: string
  sliders: [name: string, min: number, max: number, initial: number][]
  colors: { name: string; ink: Ink }[]
}

export const skylineSettings: Settings = {
  gesture: '拖动或使用方向键移动视角',
  sliders: [['行车速度', 15, 100, 48], ['水波强度', 0, 100, 55], ['流萤数量', 0, 100, 42]],
  colors: skies,
}
