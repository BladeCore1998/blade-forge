export const studios = [
  { id: 'skyline', label: 'DUSK EXPRESS', title: '都市暮轨', to: '/tools/skyline' },
  { id: 'elaina', label: 'WANDERING WITCH', title: '魔女之旅 · 伊蕾娜', to: '/tools/elaina' },
  { id: 'bear', label: 'DESK TEDDY', title: '桌上小熊', to: '/tools/bear' },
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
    ...studios,
    {
      id: 'brief',
      label: 'BRIEF DESIGNER',
      title: '通用简报',
      description: '用本地数据编排图文简报，生成并导出独立稿件。',
      to: '/tools/brief',
    },
    {
      id: 'ask-data',
      label: 'DATA AGENT',
      title: '智能问数',
      description: '选择经营数据源，按业务指标提问，追查变化原因并核对源表、导出分析报告。',
      to: '/tools/ask-data',
    },
    {
      id: 'workflow',
      label: 'WORKFLOW STUDIO',
      title: '工作流配置',
      description: '编排审批与条件分支，切换角色处理审批、消息和待办。',
      to: '/tools/workflow',
    },
    {
      id: 'vocabulary',
      label: 'WORD SPRINT',
      title: '英语单词速记',
      description: '从 5000 个英语单词中按目标和水平选词，精读长难句，练习语法、填空和听写。',
      to: '/tools/vocabulary',
    },
    {
      id: 'kana',
      label: 'KANA LAB',
      title: '日语五十音',
      description: '点读假名和例词，逐笔描写，跟着 Agent 辨析易混音，用听辨和默写巩固记忆。',
      to: '/tools/kana',
    },
  ],
} as const

export type Experiment = typeof siteConfig.units[number]
export const utilities = siteConfig.units.filter((unit) => 'description' in unit)
