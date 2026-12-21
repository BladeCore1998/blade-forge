# Blade Forge

Blade Core 的开发者实验室。首页提供交互式铸剑台和实验入口。视觉实验、编解码、JSON 对比和通用简报均在浏览器内处理用户内容。

[产品说明](./CONTEXT.md) · [代码与测试地图](./CONTEXT-MAP.md) · [协作约定](./AGENTS.md) · [容器部署](./docker/README.md)

## 本地运行

[前端](./front/)使用 Vite、React、TypeScript 和 Three.js，需 Node.js 22.13+ 或 24、pnpm 11。[后端](./backend/)使用 FastAPI，需 Python 3.11 至 3.13 和 uv。默认配置无需创建 `.env`。

在两个终端分别从仓库根目录启动。只体验实验单元时可以只启动前端。

```powershell
Set-Location front
pnpm install --frozen-lockfile
pnpm dev
```

```powershell
Set-Location backend
uv sync --frozen
uv run --frozen uvicorn app.main:app --reload
```

访问[首页](http://127.0.0.1:3000/)或 [API 文档](http://127.0.0.1:8000/docs)。Vite 开发和预览服务器默认将 `/api/` 转发到 `http://127.0.0.1:8000`。

### 可选配置

- 自定义端口或公开资料时，将 [backend/.env.example](./backend/.env.example) 复制为 `backend/.env`，在后端目录运行 `uv run --frozen --env-file .env uvicorn app.main:app --reload`。`SITE_TAGLINE`、`SITE_BIOGRAPHY`、`SITE_EMAIL` 会通过 `/api/v1/site` 公开。
- 后端地址变化时，将 [front/.env.example](./front/.env.example) 复制为 `front/.env`，设置 `API_ORIGIN` 并重启 Vite。例如后端改用 8100 端口时填 `API_ORIGIN=http://127.0.0.1:8100`。
- [站点配置](./front/src/config/site.ts)维护品牌、GitHub、实验入口和备案信息。`compliance.visible` 控制备案显示。

## 验证

| 执行目录 | 命令 | 用途 |
| --- | --- | --- |
| `front/` | `pnpm test` | Vitest 单元与组件测试 |
| `front/` | `pnpm build` | 类型检查并构建到 `front/dist/`，只检查类型可用 `pnpm typecheck` |
| `front/` | `pnpm exec playwright test --workers=1` | 桌面与移动端浏览器测试 |
| `backend/` | `uv run --frozen python -m pytest -q` | API 测试 |
| 仓库根目录 | `python deploy/smoke.py http://127.0.0.1:3000` | 前后端启动后检查页面、脚本和 API |

首次运行浏览器测试时，在 `front/` 执行 `pnpm exec playwright install chromium-headless-shell`。验证构建产物与真实 API 时，先运行 `pnpm build`，再在新的 PowerShell 终端中从 `front/` 执行以下命令。[Playwright](./front/playwright.config.ts) 会启动预览服务器和测试 API，需留出 4173 和 18001 端口。

```powershell
$env:E2E_PRODUCTION = '1'
$env:E2E_API = '1'
pnpm exec playwright test --workers=1
```
