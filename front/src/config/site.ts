export const studios = [
  { id: 'galaxy', label: '03 / PARTICLE GALAXY', title: '粒子星系', to: '/tools/galaxy' },
  { id: 'aurora', label: '04 / AURORA LOOM', title: '极光织机', to: '/tools/aurora' },
  { id: 'kaleidoscope', label: '05 / KALEIDOSCOPE', title: '万花光绘', to: '/tools/kaleidoscope' },
] as const

export type Studio = typeof studios[number]

export const siteConfig = {
  name: 'Blade Forge',
  author: 'Blade Core',
  tagline: '构建连接新兴技术与真实业务的全栈产品。',
  githubUrl: 'https://github.com/BladeCore1998',
  email: 'bladecore@foxmail.com',
  collaborationSubject: '[Blade Forge] Collaboration',
  compliance: {
    visible: true,
    text: '晋ICP备2026012907号',
    href: 'https://beian.miit.gov.cn/',
  },
  units: [
    {
      id: 'codec',
      label: '01 / CODEC WORKBENCH',
      title: '编解码工作台',
      description: '在本地完成文本编解码与格式转换。',
      to: '/tools/codec',
    },
    {
      id: 'json-diff',
      label: '02 / JSON DIFF INSPECTOR',
      title: 'JSON 对比检查器',
      description: '按路径查看 JSON 的增删与修改。',
      to: '/tools/json-diff',
    },
    {
      id: 'brief',
      label: '06 / BRIEF DESIGNER',
      title: '通用简报',
      description: '用本地数据编排图文简报，生成并导出独立稿件。',
      to: '/tools/brief',
    },
    ...studios,
  ],
} as const

export type Experiment = typeof siteConfig.units[number]
export const utilities = siteConfig.units.filter((unit) => 'description' in unit)
