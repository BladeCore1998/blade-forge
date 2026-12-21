# Blade Forge 上下文地图

[主站上下文](./CONTEXT.md)描述访客可见的行为和产品边界。[仓库协作约定](./AGENTS.md)列出维护、验证与外部操作约定。下表按首页展示顺序定位代码。

## 路由与实现

| 页面 | 路由 | 页面及核心逻辑 | 浏览器测试 |
| --- | --- | --- | --- |
| 开发者实验室 | `/`、`/#experiments`、`/#about` | [首页](./front/src/views/HomeView.tsx)、[实验单元卡片](./front/src/components/ExperimentCard.tsx) | [导航](./front/e2e/navigation.spec.ts)、[页面截图](./front/e2e/visual.spec.ts) |
| 粒子星系 | `/tools/galaxy` | [星系绘制](./front/src/lib/studios/galaxy.ts) | [视觉实验](./front/e2e/studios.spec.ts) |
| 极光织机 | `/tools/aurora` | [光带绘制](./front/src/lib/studios/aurora.ts) | [视觉实验](./front/e2e/studios.spec.ts) |
| 万花光绘 | `/tools/kaleidoscope` | [对称笔迹](./front/src/lib/studios/kaleidoscope.ts) | [视觉实验](./front/e2e/studios.spec.ts) |
| 编解码工作台 | `/tools/codec` | [页面](./front/src/views/CodecView.tsx)、[转换与批处理](./front/src/lib/codec.ts) | [基础操作](./front/e2e/tools.spec.ts)、[串联与导入](./front/e2e/workbench.spec.ts) |
| JSON 对比检查器 | `/tools/json-diff` | [页面](./front/src/views/JsonDiffView.tsx)、[比较规则](./front/src/lib/json-diff.ts)、[差异明细](./front/src/components/JsonDiffTree.tsx) | [筛选与分页](./front/e2e/tools.spec.ts)、[匹配与报告](./front/e2e/workbench.spec.ts) |

## 主站与共享界面

- **发现与路由**由[站点配置](./front/src/config/site.ts)和[页面路由](./front/src/app/)衔接。`siteConfig.units` 汇总两个开发工具与 `studios`。首页先渲染 `studios`，再渲染带 `description` 的工具。卡片封面按单元 ID 从 [public/studios](./front/public/studios/) 读取。
- **导航与品牌**由[全局导航](./front/src/components/AppHeader.tsx)、[炉印](./front/src/components/ForgeMark.tsx)、[站点图标](./front/public/favicon.svg)、[单元图标](./front/src/components/UnitMark.tsx)和[共享页脚](./front/src/components/SiteComplianceFooter.tsx)组成。主题变量见[主题样式](./front/src/styles/theme.css)，各单元强调色见[基础样式](./front/src/styles/base.css)。
- **首页场景**由[场景组件](./front/src/components/BladeForgeScene.tsx)按需加载[查看器](./front/src/lib/forge-viewer.ts)，[联动效果](./front/src/lib/forge-effects.ts)服务于内置模型 `front/public/forge.glb`，静态图为 `front/public/forge.png`。交互、低动态和降级路径见[场景测试](./front/e2e/blade-forge-scene.spec.ts)。
- **实验页外框**由 [ToolShell](./front/src/components/ToolShell.tsx)提供标题、返回入口、同类单元跳转、本地处理提示及页脚。主站和外框均不持有各实验的业务数据。

## 实验内部边界

### 视觉实验

路由按 `studios` 生成，按需加载 [视觉实验页](./front/src/app/tools/%5Bstudio%5D/page.tsx)。页面以单元 ID 为 `key` 重新创建视图，避免沿用上一个实验的参数、播放状态或笔迹。

[StudioCanvas](./front/src/components/StudioCanvas.tsx)负责交互、画布生命周期、大图和 PNG 导出。[参数配置](./front/src/lib/studios/settings.ts)定义各实验的手势、滑杆和配色，[绘图基础](./front/src/lib/studios/paint.ts)提供共享绘制能力，各绘图模块负责具体效果。

### 开发工具

[ToolWorkbench](./front/src/components/ToolWorkbench.tsx)提供工作区布局、工具栏、换行和参数折叠。[ToolEditor](./front/src/components/ToolEditor.tsx)负责本地文件读取、编辑和统计，[ToolEditorGroup](./front/src/components/ToolEditorGroup.tsx)同步编辑区高度。[操作反馈](./front/src/lib/tool-actions.ts)按页面实例管理剪贴板与下载反馈。共享样式见 [tools.css](./front/src/styles/tools.css)。

各工具页面独立持有输入、配置、上次有效结果和错误状态。转换及比较规则分别由[编解码测试](./front/src/lib/codec.test.ts)和 [JSON 比较测试](./front/src/lib/json-diff.test.ts)验证。跨组件行为见[工具交互测试](./front/src/views/ToolEnhancements.test.tsx)与[编辑区尺寸测试](./front/e2e/editor-resize.spec.ts)。

## API 与部署

- [首页服务端入口](./front/src/app/page.tsx)通过[资料读取模块](./front/src/lib/site.ts)调用 [FastAPI](./backend/app/main.py)。异常降级和接口契约分别由[资料测试](./front/src/lib/site.test.ts)与[API 测试](./backend/tests/test_api.py)覆盖。
- [部署指南](./docker/README.md)说明如何分开启动[公共网关与基础设施](./docker/docker-compose.common.yml)和[项目应用](./docker/docker-compose.yml)。[容器网关](./docker/nginx.conf)处理同源分流，[宿主机代理示例](./deploy/nginx.conf.example)展示服务器入口。
- [镜像工作流](./.github/workflows/docker-publish.yml)运行两端测试和[联通检查](./deploy/smoke.py)，随后发布前后端的统一版本。

相关架构决策见[实验单元独立性](./docs/adr/0001-independent-experiment-units.md)、[按上下文划分路由](./docs/adr/0002-context-first-routing.md)和[React 与 FastAPI 分离](./docs/adr/0004-react-fastapi.md)。
