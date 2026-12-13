# Blade Forge 上下文地图

[主站上下文](./CONTEXT.md)描述访客可见的行为和产品边界。[仓库协作约定](./AGENTS.md)列出维护、验证与外部操作约定。下表按首页展示顺序定位代码。

## 路由与实现

| 页面 | 路由 | 页面及核心逻辑 | 浏览器测试 |
| --- | --- | --- | --- |
| 开发者实验室 | `/`、`/#experiments`、`/#about` | [首页](./src/views/HomeView.vue)、[实验单元卡片](./src/components/ExperimentCard.vue) | [导航](./e2e/navigation.spec.ts)、[页面截图](./e2e/visual.spec.ts) |
| 粒子星系 | `/tools/galaxy` | [星系绘制](./src/lib/studios/galaxy.ts) | [视觉实验](./e2e/studios.spec.ts) |
| 极光织机 | `/tools/aurora` | [光带绘制](./src/lib/studios/aurora.ts) | [视觉实验](./e2e/studios.spec.ts) |
| 万花光绘 | `/tools/kaleidoscope` | [对称笔迹](./src/lib/studios/kaleidoscope.ts) | [视觉实验](./e2e/studios.spec.ts) |
| 编解码工作台 | `/tools/codec` | [页面](./src/views/CodecView.vue)、[转换与批处理](./src/lib/codec.ts) | [基础操作](./e2e/tools.spec.ts)、[串联与导入](./e2e/workbench.spec.ts) |
| JSON 对比检查器 | `/tools/json-diff` | [页面](./src/views/JsonDiffView.vue)、[比较规则](./src/lib/json-diff.ts)、[差异明细](./src/components/JsonDiffTree.vue) | [筛选与分页](./e2e/tools.spec.ts)、[匹配与报告](./e2e/workbench.spec.ts) |

[编解码工具文档](./tools/codec/CONTEXT.md)和 [JSON 工具文档](./tools/json-diff/CONTEXT.md)保留了早期交互约定。串联转换、按字段匹配数组和筛选报告等现行行为见[主站上下文](./CONTEXT.md)及上表中的实现和测试。

## 主站与共享界面

- **发现与路由**由[站点配置](./src/config/site.ts)和[路由表](./src/router/index.ts)衔接。`siteConfig.units` 汇总两个开发工具与 `studios`。首页先渲染 `studios`，再渲染带 `description` 的工具。卡片封面按单元 ID 从 [public/studios](./public/studios/) 读取。
- **导航与品牌**由[全局导航](./src/components/AppHeader.vue)、[炉印](./src/components/ForgeMark.vue)、[站点图标](./public/favicon.svg)、[单元图标](./src/components/UnitMark.vue)和[共享页脚](./src/components/SiteComplianceFooter.vue)组成。主题变量见[主题样式](./src/styles/theme.css)，各单元强调色见[基础样式](./src/styles/base.css)。
- **首页场景**由[场景组件](./src/components/BladeForgeScene.vue)按需加载[查看器](./src/lib/forge-viewer.ts)，[联动效果](./src/lib/forge-effects.ts)服务于内置模型 `public/forge.glb`，静态图为 `public/forge.png`。交互、低动态和降级路径见[场景测试](./e2e/blade-forge-scene.spec.ts)。
- **实验页外框**由 [ToolShell](./src/components/ToolShell.vue)提供标题、返回入口、同类单元跳转、本地处理提示及页脚。主站和外框均不持有各实验的业务数据。

## 实验内部边界

### 视觉实验

路由按 `studios` 生成，按需加载 [StudioView](./src/views/StudioView.vue)。页面以单元 ID 为 `key` 重新创建视图，避免沿用上一个实验的参数、播放状态或笔迹。

[StudioCanvas](./src/components/StudioCanvas.vue)负责交互、画布生命周期、大图和 PNG 导出。[参数配置](./src/lib/studios/settings.ts)定义各实验的手势、滑杆和配色，[绘图基础](./src/lib/studios/paint.ts)提供共享绘制能力，各绘图模块负责具体效果。

### 开发工具

[ToolWorkbench](./src/components/ToolWorkbench.vue)提供工作区布局、工具栏、换行和参数折叠。[ToolEditor](./src/components/ToolEditor.vue)负责本地文件读取、编辑和统计，[ToolEditorGroup](./src/components/ToolEditorGroup.vue)同步编辑区高度。[操作反馈](./src/lib/tool-actions.ts)按页面实例管理剪贴板与下载反馈。共享样式见 [tools.css](./src/styles/tools.css)。

各工具页面独立持有输入、配置、上次有效结果和错误状态。转换及比较规则分别由[编解码测试](./src/lib/codec.test.ts)和 [JSON 比较测试](./src/lib/json-diff.test.ts)验证。跨组件行为见[工具交互测试](./src/views/ToolEnhancements.test.ts)与[编辑区尺寸测试](./e2e/editor-resize.spec.ts)。

## 部署与独立服务

[主站 Nginx 示例](./nginx/blade-forge.conf)展示 `/agent/`、`/knowledge/` 等独立前缀如何优先于 SPA 回退分流。这些是未来服务示例，当前五个实验都由主站提供。[容器 Nginx 配置](./docker/nginx.conf)负责静态文件、缓存和 History 路由回退。

独立服务可访问且与主站相关时，主站可展示其发现信息和根级入口。服务挂载全局导航以便返回主站，自行管理视觉、内部导航、数据和会话。

相关架构决策见[实验单元独立性](./docs/adr/0001-independent-experiment-units.md)、[按上下文划分路由](./docs/adr/0002-context-first-routing.md)和[静态前端技术栈](./docs/adr/0003-vue-typescript-static-stack.md)。
