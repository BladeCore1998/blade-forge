import { useEffect, useState } from 'react'
import { fallbackSite, getSite } from '../lib/site'
import HomeView from './HomeView'

export default function HomePage() {
  const [site, setSite] = useState(fallbackSite)

  useEffect(() => {
    void getSite().then(setSite)
    // 从工具页返回时，浏览器可能在首页组件加载前就已尝试定位锚点。
    const id = location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' })
  }, [])

  return <HomeView site={site} />
}
