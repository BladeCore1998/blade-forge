# Blade Forge

Blade Core 的开发者实验室。网站包含铸剑台、粒子星系、极光织机、万花光绘、编解码工作台和 JSON 对比检查器。实验内容只在浏览器本地处理，不上传用户输入、文件、模型或画布。

| 目录 | 用途 |
| --- | --- |
| [front](./front/) | Next.js App Router、React、TypeScript、Three.js，使用 pnpm 管理依赖 |
| [backend](./backend/) | FastAPI 和 Uvicorn，使用 uv 管理依赖 |
| [docker](./docker/README.md) | 公共网关、可选基础设施和项目应用分开部署 |
| [deploy](./deploy/) | 宿主机代理示例与联通检查 |
| [GitHub Actions](./.github/workflows/docker-publish.yml) | 构建、验证并发布前后端镜像到 GHCR |

## 本地运行

使用 Node.js 22.13+ 或 24、pnpm 11、Python 3.11 至 3.13 及 uv。两个终端分别从仓库根目录启动。

```powershell
cd backend
uv sync --frozen
uv run --frozen uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

```powershell
cd front
pnpm install --frozen-lockfile
pnpm dev --hostname 127.0.0.1
```

访问 [首页](http://127.0.0.1:3000/) 或 [API 文档](http://127.0.0.1:8000/docs)。本地由 Next.js 转发同源的 `/api/v1/*`。自定义 API 地址时，在启动前端前设置 `API_ORIGIN`，例如 `http://127.0.0.1:8100`。本地生产模式的转发地址随构建生成，需在构建和启动时保持一致。

## 配置与边界

- `GET /api/v1/site` 提供公开的定位文案、作者简介和协作邮箱。启动 API 前可通过 `SITE_TAGLINE`、`SITE_BIOGRAPHY`、`SITE_EMAIL` 覆盖。首页服务端读取这些信息，超时或服务不可用时采用[内置文案](./front/src/lib/site.ts)。
- `GET /api/v1/health` 检查进程存活，`GET /api/v1/ready` 同时校验公开配置。服务不需要数据库。
- [站点配置](./front/src/config/site.ts)维护品牌、GitHub、实验单元、默认邮箱和备案信息。`compliance.visible` 控制所有页面的备案显示。

## 验证

在 `backend` 运行 `uv run --frozen python -m pytest -q`。在 `front` 执行以下命令。

```powershell
pnpm test
pnpm typecheck
pnpm build
pnpm exec playwright install chromium-headless-shell
pnpm exec playwright test --workers=1
```

完整联调可在构建后使用以下 PowerShell 命令，测试会自行启动生产前端和带测试邮箱的 API。请先释放 4173 和 8000 端口。

```powershell
$env:E2E_PRODUCTION = '1'
$env:E2E_API = '1'
pnpm exec playwright test --workers=1
```

## Docker 与 GHCR

首次部署复制 [docker/.env.example](./docker/.env.example) 为 `docker/.env`。使用 GHCR 时将工作流成功摘要中的 `IMAGE_PREFIX` 和 `IMAGE_TAG` 填入该文件。从根目录执行以下命令。

```sh
docker compose -f docker/docker-compose.common.yml up -d --wait
docker compose -f docker/docker-compose.yml up -d --pull always --wait
python deploy/smoke.py
```

默认入口为 [127.0.0.1:8000](http://127.0.0.1:8000/)。首次发布前可直接从源码构建，详见[部署说明](./docker/README.md)。产品行为见[主站上下文](./CONTEXT.md)，代码入口见[上下文地图](./CONTEXT-MAP.md)。
