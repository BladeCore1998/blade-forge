# Blade Forge 代码地图

[站点配置](./front/src/config/site.ts)中的 `siteConfig.units` 是路由清单。[Vite 配置](./front/vite.config.ts)在开发时匹配这些路径，构建时为每个路径生成 `index.html`。[前端入口](./front/src/main.tsx)按路径加载页面。

| 页面 | 路由 | 页面及核心逻辑 | 浏览器测试 |
| --- | --- | --- | --- |
| 开发者实验室 | `/`、`/#experiments`、`/#about` | [资料加载](./front/src/views/HomePage.tsx)、[首页](./front/src/views/HomeView.tsx)、[实验单元卡片](./front/src/components/ExperimentCard.tsx) | [导航](./front/e2e/navigation.spec.ts)、[页面截图](./front/e2e/visual.spec.ts) |
| 粒子星系 | `/tools/galaxy` | [星系绘制](./front/src/lib/studios/galaxy.ts) | [视觉实验](./front/e2e/studios.spec.ts) |
| 极光织机 | `/tools/aurora` | [光带绘制](./front/src/lib/studios/aurora.ts) | [视觉实验](./front/e2e/studios.spec.ts) |
| 万花光绘 | `/tools/kaleidoscope` | [对称笔迹](./front/src/lib/studios/kaleidoscope.ts) | [视觉实验](./front/e2e/studios.spec.ts) |
| 编解码工作台 | `/tools/codec` | [页面](./front/src/views/CodecView.tsx)、[转换与批处理](./front/src/lib/codec.ts) | [基础操作](./front/e2e/tools.spec.ts)、[串联与导入](./front/e2e/workbench.spec.ts) |
| JSON 对比检查器 | `/tools/json-diff` | [页面](./front/src/views/JsonDiffView.tsx)、[比较规则](./front/src/lib/json-diff.ts)、[差异明细](./front/src/components/JsonDiffTree.tsx) | [筛选与分页](./front/e2e/tools.spec.ts)、[匹配与报告](./front/e2e/workbench.spec.ts) |
| 通用简报 | `/tools/brief` | [页面](./front/src/views/BriefView.tsx)、[数据集与维度管理](./front/src/components/BriefLibrary.tsx)、[字段配置](./front/src/components/BriefDataset.tsx)、[组件属性](./front/src/components/BriefInspector.tsx)、[数据解析](./front/src/lib/brief-data.ts)、[统计与生成](./front/src/lib/brief.ts)、[排版预览](./front/src/components/BriefPaper.tsx)、[Word 导出](./front/src/lib/brief-word.ts) | [字段配置、筛选联动与导出](./front/e2e/brief.spec.ts) |

## 增改单元

- 视觉实验注册到 `studios`，共用 [StudioView](./front/src/views/StudioView.tsx) 和 [StudioCanvas](./front/src/components/StudioCanvas.tsx)。手势、滑杆和配色见[参数配置](./front/src/lib/studios/settings.ts)。
- 工具在 `units` 中提供 `description`，并在前端入口的 `tools` 中注册视图。编解码与 JSON 对比共用 [ToolWorkbench](./front/src/components/ToolWorkbench.tsx)、[文件编辑器](./front/src/components/ToolEditor.tsx)和[高度同步](./front/src/components/ToolEditorGroup.tsx)。
- 首页先展示视觉实验，再展示工具。[ToolShell](./front/src/components/ToolShell.tsx)按类别循环跳转。检查编号、[封面](./front/public/studios/)（`<id>.webp`）、[图标](./front/src/components/UnitMark.tsx)和[强调色](./front/src/styles/base.css)。

## 共享功能与测试

- [页头](./front/src/components/AppHeader.tsx)负责导航和主题切换。Vite 将[主题恢复脚本](./front/src/lib/theme.ts)注入页面头部。参见[主题样式](./front/src/styles/theme.css)、[页头测试](./front/src/components/AppHeader.test.tsx)和[备案测试](./front/e2e/compliance.spec.ts)。
- [铸剑台](./front/src/components/BladeForgeScene.tsx)按需加载[查看器](./front/src/lib/forge-viewer.ts)和[联动效果](./front/src/lib/forge-effects.ts)。[场景测试](./front/e2e/blade-forge-scene.spec.ts)覆盖交互和降级。
- [首页资料](./front/src/lib/site.ts)与 [FastAPI](./backend/app/main.py)的默认文案应保持一致。参见[降级测试](./front/src/lib/site.test.ts)和[接口测试](./backend/tests/test_api.py)。
- [简报 SQL 数据源](./backend/app/brief_demo.py)从[书店模拟交易](./backend/app/sql/brief_demo.sql)取数。参见[接口测试](./backend/tests/test_brief_sql.py)、[浏览器联调](./front/e2e/brief-sql.spec.ts)与[试用说明](./docs/brief.md)。
- 工具规则见[编解码测试](./front/src/lib/codec.test.ts)、[对比测试](./front/src/lib/json-diff.test.ts)和[简报测试](./front/src/lib/brief.test.ts)。跨组件行为见[交互测试](./front/src/views/ToolEnhancements.test.tsx)与[编辑区尺寸测试](./front/e2e/editor-resize.spec.ts)。
