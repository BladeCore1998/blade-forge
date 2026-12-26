# Blade Forge 领域记录

Blade Forge 是 Blade Core 的开发者实验室。主站负责作者信息、实验发现与导航。各单元可直接访问和刷新，独立管理输入、参数、结果和错误。文件、文本、模型和画布仅在浏览器内处理，不上传、不保存历史。刷新或切换单元会开启新会话。

## 首页与导航

- 首页 `/` 先展示内置资料，再从同源接口 `/api/v1/site` 更新定位、作者简介和邮箱。请求超时、失败或资料无效时保留内置内容。实验页不依赖该接口。
- `/#experiments` 只展示可用单元，视觉实验在前，工具在后。同类单元按展示顺序循环跳转。
- `/#about` 提供作者介绍和邮件联系入口。各页共用导航和备案页脚。图标按钮提供可访问名称、悬停提示和键盘焦点。
- 默认使用暗色主题。浏览器只记住主题偏好，禁用存储时切换仅对当前页面生效。切换主题保留输入和操作状态，不改变画布与导出配色。

单元路径由[站点配置](./front/src/config/site.ts)中的 `units` 定义。[入口](./front/src/main.tsx)按路径加载页面，[Vite](./front/vite.config.ts)为各路径生成独立页面。增改单元时同步核对编号、[封面](./front/public/studios/)、[图标](./front/src/components/UnitMark.tsx)、[强调色](./front/src/styles/base.css)和[同类导航](./front/src/components/ToolShell.tsx)。

## 铸剑台

首页按需加载 Three.js 查看器。轻点台面或剑身可触发联动，拖动只旋转视角，场景下方提供等效按钮。暂停或启用减少动态效果后只保留短暂发光。WebGL 2 不可用或内置模型加载失败时展示静态图。

放大视图可临时打开资源内嵌、未压缩的本地 GLB。联动仅用于内置模型。更换模型或离开首页时释放相应资源。

## 视觉实验

粒子星系和极光织机支持拖动、方向键调整及播放控制，开启减少动态效果时默认暂停。万花光绘支持绘制对称笔迹、撤销一笔和清空画布。实验均可调整配色、随机生成、重置、查看大图和导出 2000 × 1200 PNG。画布不可见时暂停连续绘制。

## 编解码与 JSON 对比

两种工具支持粘贴或导入 UTF-8 文本，桌面双栏同步调整高度，窄屏上下排列。重置参数保留输入。输入或规则无效时标明上次有效结果，禁止复制、下载或交换过期结果。

**编解码工作台**提供 Base64、Base64URL、完整 URL、URL 参数、Unicode 转义、HTML 转义、十六进制、二进制、JSON 字符串和 JSON 格式十种模式。JSON 支持压缩和按两空格、四空格或 Tab 缩进。

- 串联转换按顺序执行两步。交换输入与结果时倒转步骤顺序并切换各步方向。逐行模式保留空行，失败时标出行号和相关步骤。若单条记录变为空值或多行，结果仍可复制和下载，逐行交换会停用。
- 清空输入或更换转换类型会移除旧结果。

**JSON 对比检查器**独立校验两侧输入，支持分别格式化、复制和清空。两侧有效后自动比较，按结构路径区分新增、删除和修改。

- 默认按对象自有字段和数组位置比较。可指定对象数组的唯一匹配字段，值须为字符串或数字，缺失或重复时提示所在侧与位置。普通值数组仍按位置比较。
- 可忽略指定字段、字符串首尾空白或大小写，并设置非负数值容差。启用自定义规则后，零差异表示在当前规则下相同。
- 分类筛选可与路径或值搜索组合使用。差异每页最多 50 项，可跨页定位、复制路径、展开长值。完整报告包含全部差异，筛选报告覆盖所有命中页并重新统计，使用自定义规则时一并记录规则。
- 两侧清空后移除旧对比。

## 通用简报

在 `/tools/brief` 中，数据集提供记录，模板定义筛选和排版，稿件保存生成时的结果。三者只在本页会话中有效。

- 数据集可来自内置示例、预设 SQL、JSON 对象数组、CSV 或制表符分隔的表格。每份限 1 至 10,000 条，字段名非空，各行字段一致。每列须统一为非空文本或有限数字。字段可设别名、指定为维度或指标，也可忽略。
- 维度用于筛选和分组。同一维度可多选，不同维度的条件须同时满足。组件可绑定独立数据集，开启同步后按维度编码匹配模板筛选。筛选后最多支持 40 组。
- 合计、平均值、最大值、最小值和计数基于筛选后的原始记录。没有指标时按记录计数。总体平均值按记录计算，数值最多显示四位小数。
- 模板支持标题、正文、摘要、图片、图表和表格。相邻半栏可并排，窄屏折为单列。图片限 PNG、JPEG 和 WebP，单张不超过 5 MB。正文和标题用 `{{范围}}`、`{{结果}}`、`{{最高组}}` 等变量，替换一次，最高值并列时取首组。
- 生成后可单独改稿。修改模板或数据集不会改变已有稿件。Word 按组件顺序单栏输出，文字与表格可编辑，图片和图表内嵌为 PNG。打印保留分栏，使用 A4 版式，可通过浏览器保存为 PDF。

### 简报示例库

[后端](./backend/app/brief_demo.py)每次用[虚构书店交易](./backend/app/sql/brief_demo.sql)建立独立的内存 SQLite 库，只读执行预设查询。浏览器只发送 `GET /api/v1/brief/sql/{report}`，不提交 SQL、连接串、导入数据或稿件。应用后的快照在本地筛选和导出。重新查询失败时不能应用旧结果，取消编辑仍保留已应用的快照。

| 查询 | 分组 | 一季度核对值 |
| --- | --- | --- |
| [订单汇总 orders](./backend/app/sql/orders.sql) | 月份、渠道、区域，共 8 行 | 9 笔已付订单，101 册，5,038.50 元。线上、华东合计 2,540 元 |
| [品类销售 categories](./backend/app/sql/categories.sql) | 品类、月份、渠道、区域，共 11 行 | 科技 2,210 元，文学 1,528.50 元，少儿 1,300 元 |

两条查询均排除取消订单。「记录数」统计查询返回的行数，已付订单笔数取「订单量」的合计。后端离线时仍可使用内置示例和本地导入。

## 运行与连接

前端使用 Node.js 22.13+ 或 24 和 pnpm 11，后端使用 Python 3.11 至 3.13 和 uv。分别在两个终端中运行，默认无需创建 `.env`。

| 目录 | 安装 | 启动 |
| --- | --- | --- |
| [front](./front/) | `pnpm install --frozen-lockfile` | `pnpm dev` |
| [backend](./backend/) | `uv sync --frozen` | `uv run --frozen uvicorn app.main:app --reload` |

[本地首页](http://127.0.0.1:3000/)通过同源 `/api/` 调用 [FastAPI](./backend/app/main.py)。开发和预览时，[前端配置](./front/.env.example)中的 `API_ORIGIN` 默认指向 `http://127.0.0.1:8000`。修改端口后同步更新 `front/.env` 并重启 Vite。后端的 `SITE_TAGLINE`、`SITE_BIOGRAPHY` 和 `SITE_EMAIL` 会公开展示。

### 外部服务

本地运行时按[后端示例](./backend/.env.example)填写 `backend/.env`。在 `backend/` 下运行 `uv run --frozen --env-file .env uvicorn app.main:app --reload` 加载配置。连接信息只供后端使用。三个服务均可独立检查，不参与首页、简报示例或站点就绪判断。

| 服务 | 开启检查的地址 | 只读检查 |
| --- | --- | --- |
| Redis | `REDIS_HOST`，端口默认 6379 | 使用指定用户和库号执行 `PING` |
| MySQL | `MYSQL_HOST`，端口默认 3306 | 用业务账号连接 `MYSQL_DATABASE` 并执行 `SELECT 1` |
| RustFS | `RUSTFS_ENDPOINT`，含协议的 S3 API 根地址 | 使用访问密钥签名。有 `RUSTFS_BUCKET` 时检查该桶，否则列举桶，不输出桶名 |

在 `backend/` 运行 `uv run --frozen --env-file .env python -m app.check_services`。地址为空的服务会跳过。至少检查一项且所有已配置服务均通过时退出码为 0。未配置任何地址或有失败时退出码非零。

### 容器部署

从仓库根目录操作。按[容器示例](./docker/.env.example)填写 `docker/.env`。[网关](./docker/nginx.conf)默认监听 `127.0.0.1:8000`，把 `/api/` 转发给后端，其余请求交给前端。

1. 运行 `docker compose -f docker/docker-compose.common.yml up -d --wait` 创建公共网络并启动网关。连接外部服务时直接填写地址。使用自带服务时在 `up` 前加对应的 `--profile redis`、`--profile mysql` 或 `--profile rustfs`，设置凭据，并在后端配置中分别使用 `redis`、`mysql`、`http://rustfs:9000`。
2. 使用已发布镜像时设置 `IMAGE_TAG`，运行 `docker compose -f docker/docker-compose.yml up -d --pull always --wait`。本地构建保留 `IMAGE_TAG=local`，运行 `docker compose -f docker/docker-compose.yml -f docker/docker-compose.build.yml up -d --build --pull never --wait`。
3. 运行 `docker compose -f docker/docker-compose.yml exec -T api python -m app.check_services` 检查容器实际加载的连接配置。更新配置后先重新执行第 2 步。
4. 停止时先运行 `docker compose -f docker/docker-compose.yml down`，再按需运行 `docker compose -f docker/docker-compose.common.yml --profile "*" down`，保留数据卷。

## 验证

| 目录 | 命令 | 范围 |
| --- | --- | --- |
| `backend/` | `uv run --frozen python -m pytest -q` | API、示例库和服务配置，无需外部地址 |
| `front/` | `pnpm test`、`pnpm build` | 单元与组件测试、类型检查和生产构建 |
| `front/` | `pnpm exec playwright test --workers=1` | 桌面和移动端。设置 `E2E_API=1` 启动真实 API，设置 `E2E_PRODUCTION=1` 使用构建产物 |
| 根目录 | `python deploy/smoke.py http://127.0.0.1:3000` | 通过前端入口检查页面、脚本、API 和 404。使用默认容器网关时省略地址 |

首次运行浏览器测试前在 `front/` 执行 `pnpm exec playwright install chromium-headless-shell`。本地联调测试会使用 4173 和 18001 端口。
