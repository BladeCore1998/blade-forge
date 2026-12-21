# 仓库协作约定

## 项目概述

Blade Forge 是 Blade Core 的开发者实验室主站。项目分为 `front/` 下的 Next.js、React、TypeScript 前端和 `backend/` 下的 FastAPI 服务。两端分别使用 pnpm 和 uv 管理依赖。产品行为见 [CONTEXT.md](./CONTEXT.md)，页面、模块与测试入口见 [CONTEXT-MAP.md](./CONTEXT-MAP.md)。

- 主站负责作者信息、首页铸剑台、实验单元发现、跨页面导航和备案展示。
- 站内单元使用 `/tools/*` 页面路由。当前有三个视觉实验（粒子星系、极光织机、万花光绘）和两个开发工具（编解码工作台、JSON 对比检查器）。
- 每个单元独立维护会话。用户文本、文件、模型和画布内容只在浏览器本地处理，不上传、不保存历史，也不通过主站跨单元传递。

## 维护指引

- **入口与路由**。单元元数据集中在 `front/src/config/site.ts`，路由由 `front/src/app/` 文件系统定义。增改单元时核对首页排序、编号、同类跳转、`front/public/studios/<id>.webp` 封面、`UnitMark.tsx` 图标与强调色。首页只展示可用入口。
- **共享界面**。实验页使用 `ToolShell.tsx`。沿用深色钛金主题、炉印标志和单元强调色。图标按钮提供可访问名称与悬停提示，保留键盘焦点和窄屏操作。
- **首页场景**。Three.js 查看器由首页按需加载。保留 WebGL 不可用时的静态图和减少动态效果时的交互反馈。更换本地模型或卸载页面时释放相应资源。
- **视觉实验**。通过 `studios` 注册入口，沿用 `front/src/app/tools/[studio]/page.tsx` 与 `StudioCanvas.tsx`。参数、配色和绘图算法位于 `front/src/lib/studios/`。切换实验时重建会话，画布不可见时暂停连续绘制。
- **开发工具**。复用 `ToolWorkbench.tsx`、`ToolEditor.tsx` 和 `ToolEditorGroup.tsx` 的布局、文件读取和编辑区同步能力。转换和比较逻辑分别位于 `front/src/lib/codec.ts` 与 `front/src/lib/json-diff.ts`。输入无效时标明上次有效结果，避免将旧结果作为当前结果复制、交换或下载。
- **后端与部署**。公开信息和健康检查位于 `backend/app/main.py`。保留首页在服务离线时的降级路径。公共网关与应用分别由 `docker/docker-compose.common.yml` 和 `docker/docker-compose.yml` 编排，变更后核对构建覆盖文件和 GHCR 工作流。

## 本地开发与验证

按改动范围选择检查。界面变更关注桌面和移动端，路由变更检查直接访问、刷新和返回实验单元。仅修改文档时可核对链接、路径和 `git diff --check`。

前端命令在 `front/` 下执行，后端命令在 `backend/` 下执行。联通检查在根目录执行。

| 命令 | 用途 |
| --- | --- |
| `pnpm dev` | 启动本地开发服务器 |
| `pnpm test` | 运行 Vitest 单元与组件测试 |
| `pnpm build` | 执行类型检查并构建 Next.js 应用 |
| `pnpm exec playwright test --workers=1` | 串行运行桌面和移动端浏览器测试 |
| `uv run --frozen python -m pytest -q` | 运行后端测试 |
| `python deploy/smoke.py http://127.0.0.1:3000` | 验证本地前后端联通 |

## 提交与外部操作

- 未获得用户在当前任务中的明确授权时，AI 不得执行 `git commit`、`git push`、创建或更新 PR/MR，也不得创建标签、发布版本或向任何外部服务提交信息。
- 用户要求修改文件、运行测试或构建，不等同于授权 Git 提交、推送或外部发布。
- 获得授权后，AI 仅可执行用户明确指定范围内的提交或外部操作；提交信息应使用中文，除非用户另有要求。

## 文档与编码

- 源码、配置和文档文件统一使用 UTF-8 编码。
- 面向项目协作的文档默认使用中文；技术名称、协议名称、代码标识符、路由和命令可保留英文。
- 根目录 `CONTEXT.md`、`CONTEXT-MAP.md`、各工具目录下的 `CONTEXT.md`，以及后续新增的项目上下文与协作文档，均应以中文编写。
- 修改既有英文上下文文档时，应在本次修改涉及的内容中使用中文；除非用户明确要求，不要为了翻译而进行与任务无关的大范围改写。
