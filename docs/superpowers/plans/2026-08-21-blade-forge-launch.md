# Blade Forge 首发 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建可由 Nginx 静态托管的 Blade Forge 主站，以及可本地运行的编解码工作台与 JSON 对比检查器。

**Architecture:** 一个 Vue 3 history-mode SPA 拥有 `/` 与 `/tools/*`；所有工具算法位于与 UI 分离的 TypeScript 模块。主站配置集中管理品牌、协作信息、备案信息和实验单元发现信息；共享顶栏负责跨上下文导航，未来根级服务由 Nginx 在 SPA 回退前单独分流。

**Tech Stack:** Vue 3、TypeScript、Vite、Vue Router、Vitest、Vue Test Utils、Playwright、Lucide Vue、pnpm、Nginx。

---

## 文件结构

| 路径 | 职责 |
| --- | --- |
| `package.json`、`pnpm-workspace.yaml`、`vite.config.ts`、`tsconfig*.json` | Vue/Vite/TypeScript 与测试命令配置。 |
| `src/config/site.ts` | 主站身份、导航、联系渠道、备案信息与可发现实验单元的唯一配置源。 |
| `src/lib/codec.ts` | Base64、URL、Unicode 转义与 JSON 格式化/压缩的无 UI 转换逻辑。 |
| `src/lib/json-diff.ts` | JSON 解析、按索引递归比较及差异摘要的无 UI 逻辑。 |
| `src/lib/*.test.ts` | 两个纯逻辑模块的 Vitest 单元测试。 |
| `src/router/index.ts` | `/`、`/tools/codec`、`/tools/json-diff` history 路由。 |
| `src/components/AppHeader.vue` | 主站和站内工具共享的固定全局顶部导航。 |
| `src/components/ToolShell.vue` | 工具标题、本地处理声明和响应式工作区外壳。 |
| `src/components/ExperimentCard.vue` | 首页实验单元卡片。 |
| `src/views/HomeView.vue` | 沉浸式首屏、实验单元网格、About、协作页尾。 |
| `src/views/CodecView.vue` | 编解码工作台的输入、操作和错误/有效结果交互。 |
| `src/views/JsonDiffView.vue` | JSON 双输入、差异摘要与结构化差异树。 |
| `src/components/JsonDiffTree.vue` | 单个结构化 JSON 差异节点及递归子节点显示。 |
| `src/styles/base.css`、`src/styles/theme.css` | 字体、色彩令牌、响应式布局和减少动态效果规则。 |
| `public/lab-core.png` | 首屏使用的抽象实验室数据层位图素材。 |
| `nginx/blade-forge.conf` | 主站 SPA 回退及未来独立上下文优先匹配示例。 |
| `e2e/*.spec.ts` | history 路由、主站导航和关键工具流程的浏览器测试。 |

### Task 1: 初始化 UTF-8 Vue 工程与测试基线

**Files:**
- Create: `.gitignore`
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `vite.config.ts`
- Create: `tsconfig.json`
- Create: `tsconfig.app.json`
- Create: `tsconfig.node.json`
- Create: `index.html`
- Create: `src/main.ts`
- Create: `src/App.vue`
- Create: `src/env.d.ts`

- [ ] **Step 1: 初始化 Git 仓库并提交已确认的设计基线**

Run:

```bash
git init
git add AGENTS.md CONTEXT.md CONTEXT-MAP.md docs tools
git commit -m "docs: add Blade Forge design baseline"
```

Expected: `Initialized empty Git repository`，随后产生包含仓库约定、上下文、ADR、设计规格和实施计划的首个文档提交；`git status --short` 无输出。

- [ ] **Step 2: 创建 pnpm/Vite 配置与应用入口**

写入以下关键配置；所有文件使用 UTF-8：

```json
// package.json
{
  "name": "blade-forge",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vue-tsc -b && vite build",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test"
  },
  "dependencies": {
    "@lucide/vue-next": "^0.468.0",
    "vue": "^3.5.13",
    "vue-router": "^4.5.0"
  },
  "devDependencies": {
    "@playwright/test": "^1.50.0",
    "@types/node": "^22.10.2",
    "@vitejs/plugin-vue": "^5.2.1",
    "@vue/test-utils": "^2.4.6",
    "jsdom": "^25.0.1",
    "typescript": "~5.7.2",
    "vite": "^6.0.5",
    "vitest": "^2.1.8",
    "vue-tsc": "^2.2.0"
  }
}
```

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  test: { environment: 'jsdom', globals: true },
})
```

```ts
// src/main.ts
import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './styles/base.css'
import './styles/theme.css'

createApp(App).use(router).mount('#app')
```

```vue
<!-- src/App.vue -->
<template><RouterView /></template>
```

- [ ] **Step 3: 安装依赖并确认空应用能构建**

Run: `pnpm install; pnpm build`

Expected: 依赖安装成功，`dist/` 创建且构建命令以退出码 `0` 完成。

- [ ] **Step 4: 提交工程基线**

Run:

```bash
git add .gitignore package.json pnpm-workspace.yaml vite.config.ts tsconfig*.json index.html src
git commit -m "chore: initialize Blade Forge Vue app"
```

### Task 2: 建立主站配置、history 路由与路由测试

**Files:**
- Create: `src/config/site.ts`
- Create: `src/router/index.ts`
- Create: `src/router/index.test.ts`
- Create: `src/views/HomeView.vue`
- Create: `src/views/CodecView.vue`
- Create: `src/views/JsonDiffView.vue`

- [ ] **Step 1: 先写路由失败测试**

```ts
// src/router/index.test.ts
import { describe, expect, it } from 'vitest'
import router from './index'

describe('Blade Forge routes', () => {
  it.each(['/', '/tools/codec', '/tools/json-diff'])('resolves %s', (path) => {
    expect(router.resolve(path).matched).not.toHaveLength(0)
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm test src/router/index.test.ts`

Expected: FAIL，原因是 `./index` 尚未创建。

- [ ] **Step 3: 实现站点配置和 history 路由**

```ts
// src/config/site.ts
export const siteConfig = {
  name: 'Blade Forge',
  author: 'Blade Core',
  tagline: '构建连接新兴技术与真实业务的全栈产品。',
  githubUrl: 'https://github.com/BladeCore1998',
  email: 'bladecore@foxmail.com',
  collaborationSubject: '[Blade Forge] Collaboration',
  compliance: { visible: false, text: '', href: '' },
  units: [
    { title: '编解码工作台', description: '本地完成常用文本编码、解码与格式转换。', to: '/tools/codec', status: '在线可用' },
    { title: 'JSON 对比检查器', description: '以结构化差异定位 JSON 的新增、删除与修改。', to: '/tools/json-diff', status: '在线可用' },
  ],
} as const
```

```ts
// src/router/index.ts
import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import CodecView from '../views/CodecView.vue'
import JsonDiffView from '../views/JsonDiffView.vue'

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: HomeView },
    { path: '/tools/codec', component: CodecView },
    { path: '/tools/json-diff', component: JsonDiffView },
  ],
})
```

- [ ] **Step 4: 运行测试确认通过**

Run: `pnpm test src/router/index.test.ts`

Expected: PASS，三个路径均能解析。

- [ ] **Step 5: 提交路由与配置**

Run: `git add src/config src/router src/views && git commit -m "feat: add site configuration and routes"`

### Task 3: TDD 实现编解码核心模块

**Files:**
- Create: `src/lib/codec.ts`
- Create: `src/lib/codec.test.ts`

- [ ] **Step 1: 写入转换与错误契约测试**

```ts
import { describe, expect, it } from 'vitest'
import { convertCodec } from './codec'

describe('convertCodec', () => {
  it('encodes and decodes UTF-8 Base64', () => {
    expect(convertCodec('base64', 'encode', '你好')).toEqual({ ok: true, value: '5L2g5aW9' })
    expect(convertCodec('base64', 'decode', '5L2g5aW9')).toEqual({ ok: true, value: '你好' })
  })
  it('reports invalid Base64', () => expect(convertCodec('base64', 'decode', '%%%').ok).toBe(false))
  it('converts URL components and rejects malformed escapes', () => {
    expect(convertCodec('url', 'encode', 'a b')).toEqual({ ok: true, value: 'a%20b' })
    expect(convertCodec('url', 'decode', '%E0%A4%A').ok).toBe(false)
  })
  it('converts Unicode escape sequences', () => {
    expect(convertCodec('unicode', 'encode', '你好')).toEqual({ ok: true, value: '\\u4f60\\u597d' })
    expect(convertCodec('unicode', 'decode', '\\u4f60\\u597d')).toEqual({ ok: true, value: '你好' })
  })
  it('formats and minifies JSON', () => {
    expect(convertCodec('json', 'format', '{"a":1}')).toEqual({ ok: true, value: '{\n  "a": 1\n}' })
    expect(convertCodec('json', 'minify', '{\n "a": 1\n}')).toEqual({ ok: true, value: '{"a":1}' })
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm test src/lib/codec.test.ts`

Expected: FAIL，原因是 `./codec` 尚未创建。

- [ ] **Step 3: 实现最小可用转换器**

```ts
export type CodecMode = 'base64' | 'url' | 'unicode' | 'json'
export type CodecDirection = 'encode' | 'decode' | 'format' | 'minify'
export type CodecResult = { ok: true; value: string } | { ok: false; error: string }

const toBase64 = (value: string) => btoa(String.fromCharCode(...new TextEncoder().encode(value)))
const fromBase64 = (value: string) => new TextDecoder().decode(Uint8Array.from(atob(value), (c) => c.charCodeAt(0)))
const escapeUnicode = (value: string) => value.replace(/[^\x20-\x7e]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`)
const unescapeUnicode = (value: string) => value.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)))

export function convertCodec(mode: CodecMode, direction: CodecDirection, value: string): CodecResult {
  try {
    if (mode === 'base64') return { ok: true, value: direction === 'encode' ? toBase64(value) : fromBase64(value) }
    if (mode === 'url') return { ok: true, value: direction === 'encode' ? encodeURIComponent(value) : decodeURIComponent(value) }
    if (mode === 'unicode') return { ok: true, value: direction === 'encode' ? escapeUnicode(value) : unescapeUnicode(value) }
    const parsed = JSON.parse(value)
    return { ok: true, value: JSON.stringify(parsed, null, direction === 'format' ? 2 : undefined) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : '转换失败' }
  }
}
```

- [ ] **Step 4: 收紧 Base64 校验并运行完整模块测试**

在 `fromBase64` 前加入 Base64 长度与字符正则校验，拒绝 `%%%` 等浏览器可能宽松处理的输入；然后运行：`pnpm test src/lib/codec.test.ts`

Expected: PASS，所有五项转换和无效输入断言通过。

- [ ] **Step 5: 提交编解码核心**

Run: `git add src/lib/codec.ts src/lib/codec.test.ts && git commit -m "feat: add local codec conversion core"`

### Task 4: TDD 实现 JSON 差异核心模块

**Files:**
- Create: `src/lib/json-diff.ts`
- Create: `src/lib/json-diff.test.ts`

- [ ] **Step 1: 写入解析与按索引差异测试**

```ts
import { describe, expect, it } from 'vitest'
import { compareJsonDocuments, parseJsonDocument } from './json-diff'

describe('JSON diff', () => {
  it('reports parse errors independently', () => {
    expect(parseJsonDocument('{').ok).toBe(false)
    expect(parseJsonDocument('{"ok":true}')).toEqual({ ok: true, value: { ok: true } })
  })
  it('classifies added, removed, and changed object fields', () => {
    const result = compareJsonDocuments({ a: 1, old: true }, { a: 2, next: true })
    expect(result.summary).toEqual({ added: 1, removed: 1, modified: 1 })
  })
  it('compares arrays by index', () => {
    const result = compareJsonDocuments(['a', 'b'], ['a', 'c', 'd'])
    expect(result.differences.map((item) => item.path)).toEqual(['[1]', '[2]'])
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm test src/lib/json-diff.test.ts`

Expected: FAIL，原因是 `./json-diff` 尚未创建。

- [ ] **Step 3: 实现数据模型、解析器和递归比较**

```ts
export type DiffKind = 'added' | 'removed' | 'modified'
export type JsonDiff = { path: string; kind: DiffKind; left?: unknown; right?: unknown }
export type DiffSummary = Record<DiffKind, number>
export type ParsedJson = { ok: true; value: unknown } | { ok: false; error: string }

export function parseJsonDocument(input: string): ParsedJson {
  try { return { ok: true, value: JSON.parse(input) } }
  catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'JSON 解析失败' } }
}

export function compareJsonDocuments(left: unknown, right: unknown) {
  const differences: JsonDiff[] = []
  const visit = (a: unknown, b: unknown, path: string) => {
    if (Object.is(a, b)) return
    if (Array.isArray(a) && Array.isArray(b)) {
      for (let index = 0; index < Math.max(a.length, b.length); index += 1) visit(a[index], b[index], `${path}[${index}]`)
      return
    }
    if (isRecord(a) && isRecord(b)) {
      for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) visit(a[key], b[key], path ? `${path}.${key}` : key)
      return
    }
    differences.push({ path, kind: a === undefined ? 'added' : b === undefined ? 'removed' : 'modified', left: a, right: b })
  }
  visit(left, right, '')
  const summary = differences.reduce<DiffSummary>((total, item) => ({ ...total, [item.kind]: total[item.kind] + 1 }), { added: 0, removed: 0, modified: 0 })
  return { differences, summary }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
```

- [ ] **Step 4: 运行测试确认通过**

Run: `pnpm test src/lib/json-diff.test.ts`

Expected: PASS，解析、对象三类差异和数组按索引差异均通过。

- [ ] **Step 5: 提交 JSON diff 核心**

Run: `git add src/lib/json-diff.ts src/lib/json-diff.test.ts && git commit -m "feat: add JSON difference core"`

### Task 5: 构建全局导航、工具外壳与设计令牌

**Files:**
- Create: `src/components/AppHeader.vue`
- Create: `src/components/ToolShell.vue`
- Create: `src/styles/base.css`
- Create: `src/styles/theme.css`
- Create: `src/components/AppHeader.test.ts`

- [ ] **Step 1: 写入全局导航链接测试**

```ts
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AppHeader from './AppHeader.vue'

it('renders home, experiment, about, and GitHub navigation', () => {
  const wrapper = mount(AppHeader)
  expect(wrapper.text()).toContain('Blade Forge')
  expect(wrapper.text()).toContain('实验单元')
  expect(wrapper.text()).toContain('关于 Blade Core')
  expect(wrapper.find('a[href="https://github.com/BladeCore1998"]').exists()).toBe(true)
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm test src/components/AppHeader.test.ts`

Expected: FAIL，原因是组件尚未创建。

- [ ] **Step 3: 实现组件和主题令牌**

`AppHeader.vue` 使用 `RouterLink` 指向 `/`，使用锚点 `/#experiments`、`/#about`，并用 `Github` 图标。`ToolShell.vue` 接收 `title` prop，渲染 `AppHeader`、工具标题、“所有处理仅在本地浏览器完成”和默认插槽。

```css
/* src/styles/theme.css */
:root {
  --surface: #101312;
  --surface-raised: #181d1a;
  --ink: #edf3ee;
  --muted: #9aa59c;
  --line: #304038;
  --acid: #c9f84a;
  --electric: #49c7ff;
  --danger: #ff7b72;
  --radius: 8px;
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; scroll-behavior: auto !important; transition-duration: 0.01ms !important; }
}
```

- [ ] **Step 4: 运行组件测试与构建**

Run: `pnpm test src/components/AppHeader.test.ts; pnpm build`

Expected: PASS，且构建成功。

- [ ] **Step 5: 提交共享外壳**

Run: `git add src/components src/styles && git commit -m "feat: add global navigation and tool shell"`

### Task 6: 生成首屏视觉资产并实现主站

**Files:**
- Create: `public/lab-core.png`
- Create: `src/components/ExperimentCard.vue`
- Create: `src/views/HomeView.vue`
- Create: `src/views/HomeView.test.ts`

- [ ] **Step 1: 生成可检查的首屏位图素材**

使用 imagegen 技能生成 `public/lab-core.png`：1600x900、炭黑工业实验台、真实可辨识的半透明显示器/电路板/数据光迹、酸性绿与电蓝细节、无文字、无 logo、避免霓虹街机场景。生成后检查资产尺寸与透明度/对比度，确保可作为首屏背景而不是模糊装饰。

- [ ] **Step 2: 写入主页内容测试**

```ts
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import HomeView from './HomeView.vue'

it('shows only the two available launch units and collaboration channels', () => {
  const wrapper = mount(HomeView, { global: { stubs: ['RouterLink'] } })
  expect(wrapper.text()).toContain('编解码工作台')
  expect(wrapper.text()).toContain('JSON 对比检查器')
  expect(wrapper.text()).not.toContain('md2docx')
  expect(wrapper.text()).toContain('bladecore@foxmail.com')
})
```

- [ ] **Step 3: 运行测试确认失败**

Run: `pnpm test src/views/HomeView.test.ts`

Expected: FAIL，主页仍是空壳或缺少实验单元内容。

- [ ] **Step 4: 实现沉浸式首页与页尾**

`HomeView.vue` 从 `siteConfig` 渲染首屏、`id="experiments"` 网格和 `id="about"` 协作页尾。首屏背景结合 `lab-core.png` 与 CSS 网格/扫描线，不使用文字型装饰按钮；卡片以 `RouterLink` 进入配置路由。备案区仅在 `siteConfig.compliance.visible` 为真时渲染。协作链接使用：

```ts
const collaborationHref = `mailto:${siteConfig.email}?subject=${encodeURIComponent(siteConfig.collaborationSubject)}`
```

- [ ] **Step 5: 运行主页测试与构建**

Run: `pnpm test src/views/HomeView.test.ts; pnpm build`

Expected: PASS，且首页构建成功。

- [ ] **Step 6: 提交主站体验**

Run: `git add public/lab-core.png src/components/ExperimentCard.vue src/views/HomeView.vue src/views/HomeView.test.ts && git commit -m "feat: build Blade Forge home experience"`

### Task 7: 接入编解码工作台页面

**Files:**
- Modify: `src/views/CodecView.vue`
- Create: `src/views/CodecView.test.ts`

- [ ] **Step 1: 写入“保留最近有效结果”组件测试**

```ts
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CodecView from './CodecView.vue'

it('keeps the last valid result when the next input is invalid', async () => {
  const wrapper = mount(CodecView)
  await wrapper.get('textarea[aria-label="输入内容"]').setValue('你好')
  expect(wrapper.get('textarea[aria-label="转换结果"]').element.value).toBe('5L2g5aW9')
  await wrapper.get('textarea[aria-label="输入内容"]').setValue('%%%')
  await wrapper.get('select[aria-label="转换类型"]').setValue('base64')
  await wrapper.get('select[aria-label="转换方向"]').setValue('decode')
  expect(wrapper.get('textarea[aria-label="转换结果"]').element.value).toBe('5L2g5aW9')
  expect(wrapper.text()).toContain('错误')
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm test src/views/CodecView.test.ts`

Expected: FAIL，控件、实时计算或错误状态尚未实现。

- [ ] **Step 3: 实现双栏实时交互**

在 `CodecView.vue` 使用 `ref` 管理 `mode`、`direction`、`input`、`lastValidResult` 与 `error`。用 `watch([mode, direction, input], convert)` 调用 `convertCodec`：成功时更新 `lastValidResult` 并清除错误；失败时只更新 `error`。提供带 `title` 和 `aria-label` 的 `Copy`、`Trash2`、`ArrowLeftRight` 图标按钮，分别复制、清空和交换当前输入与最后有效结果。JSON 模式仅显示 `format`/`minify`，其它模式仅显示 `encode`/`decode`。

- [ ] **Step 4: 运行页面与逻辑测试**

Run: `pnpm test src/lib/codec.test.ts src/views/CodecView.test.ts`

Expected: PASS，转换契约和保留有效结果行为均通过。

- [ ] **Step 5: 提交编解码工作台**

Run: `git add src/views/CodecView.vue src/views/CodecView.test.ts && git commit -m "feat: add codec workbench interface"`

### Task 8: 接入 JSON 对比检查器页面与结构化树

**Files:**
- Create: `src/components/JsonDiffTree.vue`
- Modify: `src/views/JsonDiffView.vue`
- Create: `src/views/JsonDiffView.test.ts`

- [ ] **Step 1: 写入独立校验与摘要跳转测试**

```ts
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import JsonDiffView from './JsonDiffView.vue'

it('shows the invalid side error and summary after valid input', async () => {
  const wrapper = mount(JsonDiffView)
  const inputs = wrapper.findAll('textarea')
  await inputs[0].setValue('{"a":1}')
  await inputs[1].setValue('{"a":2,"b":true}')
  expect(wrapper.text()).toContain('新增 1')
  expect(wrapper.text()).toContain('修改 1')
  await inputs[0].setValue('{')
  expect(wrapper.text()).toContain('左侧 JSON')
  expect(wrapper.text()).toContain('新增 1')
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm test src/views/JsonDiffView.test.ts`

Expected: FAIL，独立错误与摘要保留行为尚未存在。

- [ ] **Step 3: 实现对比页面与递归差异树**

`JsonDiffView.vue` 对左右 `ref` 分别调用 `parseJsonDocument`；仅在都成功时调用 `compareJsonDocuments` 并写入 `lastValidComparison`。摘要按钮显示 `新增 {count}`、`删除 {count}`、`修改 {count}`，调用 `document.getElementById('diff-' + first.path)?.scrollIntoView({ block: 'center' })`。`JsonDiffTree.vue` 接收 `difference`，以 `:id="'diff-' + difference.path"` 标识节点，显示路径、变化类别、左右格式化值，并递归渲染子项。

- [ ] **Step 4: 运行页面与逻辑测试**

Run: `pnpm test src/lib/json-diff.test.ts src/views/JsonDiffView.test.ts`

Expected: PASS，独立错误、按索引比较和摘要保留行为全部通过。

- [ ] **Step 5: 提交 JSON 对比检查器**

Run: `git add src/components/JsonDiffTree.vue src/views/JsonDiffView.vue src/views/JsonDiffView.test.ts && git commit -m "feat: add JSON diff inspector interface"`

### Task 9: 添加浏览器验收测试与 Nginx 部署配置

**Files:**
- Create: `playwright.config.ts`
- Create: `e2e/navigation.spec.ts`
- Create: `e2e/tools.spec.ts`
- Create: `nginx/blade-forge.conf`

- [ ] **Step 1: 写入 history 路由和工具流程浏览器测试**

```ts
// e2e/navigation.spec.ts
import { expect, test } from '@playwright/test'

test('direct history routes render their tools', async ({ page }) => {
  await page.goto('/tools/codec')
  await expect(page.getByRole('heading', { name: '编解码工作台' })).toBeVisible()
  await page.goto('/tools/json-diff')
  await expect(page.getByRole('heading', { name: 'JSON 对比检查器' })).toBeVisible()
})
```

```ts
// e2e/tools.spec.ts
import { expect, test } from '@playwright/test'

test('codec tool converts Base64 locally', async ({ page }) => {
  await page.goto('/tools/codec')
  await page.getByLabel('输入内容').fill('你好')
  await expect(page.getByLabel('转换结果')).toHaveValue('5L2g5aW9')
})
```

- [ ] **Step 2: 配置 Playwright 开发服务器并运行端到端测试**

```ts
// playwright.config.ts
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://127.0.0.1:4173' },
  webServer: { command: 'pnpm dev --host 127.0.0.1 --port 4173', port: 4173, reuseExistingServer: true },
})
```

Run: `pnpm test:e2e`

Expected: PASS；直达两个工具 history 路由均显示对应标题，编解码页面能产生 Base64 结果。

- [ ] **Step 3: 写入 Nginx 路径优先级配置**

```nginx
server {
  listen 80;
  server_name _;
  root /var/www/blade-forge;
  index index.html;

  location ^~ /agent/ {
    proxy_pass http://agent_upstream/;
  }

  location ^~ /knowledge/ {
    proxy_pass http://knowledge_upstream/;
  }

  location / {
    try_files $uri $uri/ /index.html;
  }
}
```

- [ ] **Step 4: 运行浏览器测试与生产构建**

Run: `pnpm test:e2e; pnpm build`

Expected: PASS，直达工具路由正常、Base64 工作流正常、`dist/` 更新。

- [ ] **Step 5: 提交验收与部署配置**

Run: `git add playwright.config.ts e2e nginx && git commit -m "test: cover routes and document Nginx deployment"`

### Task 10: 全量验证、视觉检查和交付说明

**Files:**
- Modify: `README.md`

- [ ] **Step 1: 编写中文运行与部署说明**

`README.md` 说明项目目的、环境要求、`pnpm install`、`pnpm dev`、`pnpm test`、`pnpm test:e2e`、`pnpm build`，并链接 `nginx/blade-forge.conf`。明确备案信息修改位置为 `src/config/site.ts` 的 `compliance`，以及未来独立上下文必须在 Nginx 的主站回退前匹配。

- [ ] **Step 2: 执行全量验证**

Run:

```bash
pnpm test
pnpm test:e2e
pnpm build
```

Expected: 三条命令均以退出码 `0` 完成。

- [ ] **Step 3: 进行桌面与移动端视觉检查**

使用 Playwright 生成 `/`、`/tools/codec` 与 `/tools/json-diff` 的 1440x900 和 390x844 截图。检查：导航固定可用、首屏资产清晰、下一屏露出实验单元、卡片文字未截断、移动端输入在结果前、差异树不横向溢出、`prefers-reduced-motion` 下页面无持续动画。

- [ ] **Step 4: 提交文档和最终交付**

Run: `git add README.md && git commit -m "docs: add Blade Forge usage guide"`

Expected: `git status --short` 无输出；报告本地启动地址、测试结果和 Nginx 部署入口。

## 计划自检

- **规格覆盖**：Task 2 覆盖主站配置与 history 路由；Task 5-6 覆盖全局导航、沉浸式主站、协作区、备案配置和减少动态效果；Task 3、7 覆盖编解码工作台；Task 4、8 覆盖 JSON 对比检查器；Task 9 覆盖 history 路由验收与 Nginx 根级独立上下文分流；Task 10 覆盖全量测试与响应式视觉检查。
- **范围控制**：计划未引入后端、账户、持久化、`md2docx`、外部项目卡片、字符集转码、JSON 数组 ID 推断或“即将推出”占位。
- **占位扫描**：本计划不包含 `TODO`、`TBD` 或“之后实现”等未落实执行项；未来独立服务仅在 Nginx 示例中出现，不进入首发应用代码。
- **类型一致性**：Codec 模块统一使用 `CodecMode`、`CodecDirection`、`CodecResult`；JSON diff 模块统一使用 `DiffKind`、`JsonDiff`、`DiffSummary` 与 `ParsedJson`；页面组件按这些导出的命名消费逻辑。
