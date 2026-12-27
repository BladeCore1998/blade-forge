import type { TravelerOptions } from '../traveler/motion'
import { voyagePose } from './voyage-motion'

// 以秒为单位传播风力。八秒里先有一阵长风，再有一阵较短的风，所有频率在循环处对齐。
export function flightPose(time: number, options: TravelerOptions, hat: number) {
  const pose = voyagePose(time,options)
  const t = time%8 * Math.PI/4
  const gust = (delay: number) => {
    const p = t-delay*Math.PI/4
    return (.79+.21*Math.cos(p-.92))*Math.sin(2*p+.24)
      + .22*Math.sin(3*p-1.28) + .12*Math.sin(5*p+.42)
  }
  const wind = options.breeze/100
  const fabric = hat/100
  const air = (delay: number) => wind*gust(delay)
  // 细发末端有更快的回弹，发辫只跟随主风向。帽尖比帽带松软。
  const flutter = (delay: number) => wind*(.69*Math.sin(4*t-4*delay)+.31*Math.sin(7*t-5*delay+.76))
  return {
    ...pose, air, flutter,
    brim: fabric*gust(.18), edge: fabric*gust(.58),
    crown: fabric*(.8*gust(.43)+.2*Math.sin(4*t-1.1)),
    band: fabric*gust(.07),
  }
}

export type FlightPose = ReturnType<typeof flightPose>
