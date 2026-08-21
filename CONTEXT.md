# Blade Forge

## Additional Language

**Current launch scope**:
The initial experiment-unit grid contains the Codec Workbench and JSON Diff Inspector. `md2docx` is a deferred candidate for an in-site, frontend-only rebuild and is not an external-project card in the launch scope.
_Avoid_: Premature external project card, implied availability

**Available experiment unit**:
An experiment unit whose route is ready for visitor use. Every unit shown in the launch grid uses the `Online` status; deferred candidates are not shown as placeholder cards.
_Avoid_: Coming-soon card, implied availability

**Hero actions**:
The immersive lab bench uses `Enter Experiment Units` as its primary action, smoothly scrolling to the immediately following experiment-unit grid. A visually secondary `Meet Blade Core` action moves to the About section.
_Avoid_: External primary action, route jump for on-page discovery

**Three-section home**:
The launch homepage combines an immersive lab bench, an experiment-unit grid, and a collaboration footer. A visitor can understand Blade Core, enter an experiment or project, and find a contact path in one continuous scroll.
_Avoid_: Multi-level portal, resume-style long page

**Compliance information area**:
A configurable area in the collaboration footer reserved for a future filing number and its official link. It remains absent until the real information is supplied.
_Avoid_: Hero notice, hard-coded filing number

**Main-site compliance configuration**:
The Blade Forge main-site configuration owns whether the compliance information area is shown and supplies its filing text and official link. Nginx only serves the static application and does not provide compliance-content configuration.
_Avoid_: Per-tool filing configuration, deployment-server content configuration

**Minimal fixed navigation**:
The main site's persistent navigation: `Blade Forge` on the left; experiment units, About Blade Core, and a GitHub icon on the right. Tool routes provide a clear route back to the main site.
_Avoid_: Multi-level menu, navigation-heavy hero

**Shared tool shell**:
The visual frame shared by all in-site tool routes: a `Back to Blade Forge` navigation action, tool name, and a statement that processing happens locally in the browser. Each tool owns the content and state inside this frame.
_Avoid_: Embedded tool in the home page, shared tool-state store

**Responsive workbench flow**:
On desktop, tool input and output can use a side-by-side layout. On narrow screens, they stack vertically with input before output and stable-height conversion controls, preserving readability for long text and JSON.
_Avoid_: Compressed two-column mobile layout, overflowing controls

**Reduced-motion lab**:
The immersive lab bench uses restrained looping grid, scan-line, and data-flow motion. When a visitor requests reduced motion at the system level, these effects become static without changing access to content or controls.
_Avoid_: Motion-only information, unbounded animation

**Static Nginx deployment**:
Blade Forge is deployed as UTF-8 static frontend assets served by Nginx. The launch architecture has no application backend.
_Avoid_: Required server-side processing, non-UTF-8 project files

**Main-site technology stack**:
Blade Forge is implemented with Vue 3, TypeScript, Vite, and pnpm, producing typed static frontend assets for Nginx.
_Avoid_: Untyped application logic, required application backend

**History-route deployment**:
The main site owns `/`, and its experiment units use stable `/tools/*` history routes, including `/tools/codec` and `/tools/json-diff`. Nginx serves static assets and falls back unknown main-site application routes to `index.html`; future independent contexts claim their own root-level prefix and can be served by a dedicated application or reverse-proxied service.
_Avoid_: Hash-only route, route URLs coupled to deployment details

**Independent service context**:
A future bounded application or service that is not part of the Blade Forge main-site context. It owns a direct root-level prefix such as `/agent`, `/knowledge`, or `/workspace`, rather than living beneath a generic `/services` prefix.
_Avoid_: `/services/<name>` wrapper, main-site feature namespace

**Discoverable independent context**:
An independent service context that is already accessible and relevant to Blade Core's technical direction. Blade Forge may show it as an experiment unit, but owns only its discovery metadata and outbound navigation, never its internal navigation, data, or state.
_Avoid_: Unavailable context card, centrally managed service state

**Independent return link**:
The integration affordance required of a discoverable independent context: it mounts the Blade Forge global top navigation, including a clear route back to the main site. Its visual language, internal navigation, and state model remain independent; a service may use a side navigation for its own workflows.
_Avoid_: Isolated service without global return path, centrally controlled service state

**Global top navigation**:
The shared cross-context navigation bar for Blade Forge and every discoverable independent context. It provides the `Blade Forge` home link, experiment-unit discovery, About Blade Core, and GitHub; it is distinct from an independent service's optional internal side navigation.
_Avoid_: Service-only navigation, duplicate internal workflow navigation

**Public collaboration channels**:
Blade Core's launch contact configuration: GitHub at `https://github.com/BladeCore1998` and email at `bladecore@foxmail.com`. The collaboration action uses this email with the prefilled subject `[Blade Forge] Collaboration`.
_Avoid_: Unverified social accounts, anonymous contact form

**Author profile anchors**:
Blade Core's public professional anchors are System Architecture Designer and Master of Computer Science. They appear as concise identity labels, not a full resume or chronological history.
_Avoid_: Resume timeline, exhaustive credential list

**Focus tags**:
The launch focus tags are AI Agent Engineering, Emerging Technology, and Business Systems. They describe the work Blade Core wants collaborators to recognize and discuss.
_Avoid_: Exhaustive technology-stack list, generic buzzword cloud

**About statement**:
Blade Core's launch introduction: "System Architecture Designer, Master of Computer Science. Focused on AI Agent Engineering, emerging technology, and business systems; continuously building full-stack products that can be validated and brought into real use."
_Avoid_: Generic personal slogan, resume timeline

Blade Forge 的开发者实验室主站。它负责呈现个人技术探索、组织实验单元并提供访问入口，不承载各工具的内部业务语义。

## Language

**开发者实验室**:
站点的核心身份：以正在构建、验证和分享的技术探索为中心，而非传统履历或静态作品陈列。
_Avoid_: 个人简历站, 企业官网

**Blade Core**:
Blade Forge 的作者身份；以其技术判断、构建方向与协作意愿为主语。
_Avoid_: 站点名称

**Blade Forge**:
开发者实验室主站对访客呈现的站点名称。
_Avoid_: 作者身份

**构建方向**:
Blade Core 面向访客的核心表达：构建连接新兴技术与真实业务的全栈产品。
_Avoid_: 泛化技术栈罗列, 纯概念研究

**中文主叙事**:
主站的内容语言策略：界面、说明和叙事默认使用中文；技术名、协议名与代码相关术语保留英文。
_Avoid_: 默认英文叙事, 强制翻译技术术语

**轻量协作入口**:
主站提供的联系机制：以 GitHub、邮箱与预填主题的协作邮件链接让协作者直接联系作者，不建立站内表单或账号体系。
_Avoid_: 站内联系表单, 账号体系

**实验单元**:
站内可被访问和探索的内容入口，包括外部项目链接与本项目内的纯前端工具。
_Avoid_: 功能, 菜单项

**沉浸式实验台**:
开发者实验室的首屏形态，以动态技术视觉承载个人身份、简短定位及进入实验单元的动作入口。
_Avoid_: 传统 Hero, 简历抬头

**明亮工业未来感**:
实验室的视觉语言：炭黑工作台基底，少量酸性绿或电蓝用于运行状态、可交互元素和关键信息，配合网格与数据流动效。
_Avoid_: 赛博霓虹街机感, 黑客终端复古感

**首发实验单元**:
首版站点的内容组合：以两个完成度高、可在浏览器本地运行的微工具验证体验，同时保留 `md2docx` 作为可接入的外部项目案例。
_Avoid_: 仅链接目录, 工具集合站

**编解码工作台**:
首个站内微工具，用于在浏览器本地完成 Base64、URL、Unicode 编解码与 JSON 格式化/压缩，不上传用户输入。
_Avoid_: 在线解密服务, 通用开发工具箱

**双栏实时工作台**:
编解码工作台的交互形态：输入与结果并排呈现，转换类型及方向控制位于中间，复制、清空、交换以图标操作提供。
_Avoid_: 提交式表单, 多卡片工具集合

**有效结果**:
最近一次成功完成转换的输出；当新的输入无效时保留该结果，并在结果区域呈现可诊断的错误信息。
_Avoid_: 空白错误状态, 静默失败

**无痕会话**:
编解码工作台的数据边界：用户输入、有效结果和错误状态只存在于当前页面内存中，刷新页面即清空，首版不保存历史。
_Avoid_: 本地历史记录, 跨会话保留

**实验单元跳转**:
主站从实验单元卡片将访客导航至独立工具路由或外部项目的行为；主站只了解单元的展示信息和目标地址。
_Avoid_: 主页内嵌工具, 全局工具状态

**同行开发者与潜在协作者**:
开发者实验室主站的首要访客。他们需要快速判断作者的技术兴趣、工程品味、实验方向与可共同推进的工作。
_Avoid_: 以招聘筛选为中心的访客, 泛娱乐访客
