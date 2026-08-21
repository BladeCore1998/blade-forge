export const siteConfig = {
  name: 'Blade Forge',
  author: 'Blade Core',
  tagline: '构建连接新兴技术与真实业务的全栈产品。',
  githubUrl: 'https://github.com/BladeCore1998',
  email: 'bladecore@foxmail.com',
  collaborationSubject: '[Blade Forge] Collaboration',
  compliance: {
    visible: false,
    text: '',
    href: '',
  },
  units: [
    {
      title: '编解码工作台',
      description: '本地完成常用文本编码、解码与格式转换。',
      to: '/tools/codec',
      status: '在线可用',
    },
    {
      title: 'JSON 对比检查器',
      description: '以结构化差异定位 JSON 的新增、删除与修改。',
      to: '/tools/json-diff',
      status: '在线可用',
    },
  ],
} as const
