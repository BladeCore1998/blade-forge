import { siteConfig } from '../config/site'

export const fallbackSite = {
  email: siteConfig.email,
  tagline: siteConfig.tagline,
  biography:
    '系统架构设计师，计算机科学硕士。专注于 AI Agent Engineering、新兴技术与商业系统，持续构建能够被验证并投入真实使用的全栈产品。',
}
export type Site = typeof fallbackSite

// 仅在首页服务端读取公开信息。API 离线时仍可进入所有本地工具。
export async function getSite(): Promise<Site> {
  const origin = process.env.API_ORIGIN || 'http://127.0.0.1:8000'
  try {
    const response = await fetch(origin + '/api/v1/site', { cache: 'no-store', signal: AbortSignal.timeout(2000) })
    if (response.ok) {
      const { email, tagline, biography } = await response.json()
      if ([email, tagline, biography].every((value) => typeof value === 'string' && value.trim())) {
        return { email, tagline, biography }
      }
    }
  } catch {
    // 网络超时或响应损坏时使用随前端版本发布的文案。
  }
  return fallbackSite
}
