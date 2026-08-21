# Blade Forge

Blade Forge 是 Blade Core 的开发者实验室主站。首发版本提供两个完全在浏览器本地处理输入的实验单元：编解码工作台与 JSON 对比检查器。

## 技术栈

- Vue 3 + TypeScript + Vite
- pnpm
- Vue Router history 路由
- Nginx 静态部署

## 本地运行

环境要求：Node.js 22+、pnpm 11+。

```bash
pnpm install
pnpm dev
```

默认访问地址为 `http://localhost:5173`。

## 验证与构建

```bash
pnpm test
pnpm test:e2e
pnpm build
```

首次运行端到端测试时，需要安装 Playwright Chromium：

```bash
pnpm exec playwright install chromium-headless-shell
```

## 部署

构建静态文件：

```bash
pnpm build
```

将 `dist/` 部署至 Nginx 静态目录。示例配置见 [nginx/blade-forge.conf](./nginx/blade-forge.conf)。

`/` 与 `/tools/*` 由 Blade Forge SPA 的 `index.html` 回退处理。未来独立上下文，例如 `/agent/` 与 `/knowledge/`，必须在主站的 SPA 回退规则之前匹配，并交给独立静态应用或反向代理上游。

## 主站配置

主站身份、实验单元、GitHub、邮箱和合规信息都集中在 `src/config/site.ts`。

备案信息由 `compliance` 配置控制：设置 `visible: true` 并提供备案文本与官方链接后，主页页尾会显示合规信息区；未配置时不会显示任何占位内容。
