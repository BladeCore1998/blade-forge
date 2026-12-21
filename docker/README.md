# Blade Forge 容器部署

从仓库根目录执行以下命令。首次使用将 [.env.example](./.env.example) 复制为 `docker/.env`，已有配置时保留原文件。默认入口为 `http://127.0.0.1:8000`。旧版单容器或本地 API 仍占用该端口时，先切换 `GATEWAY_PORT` 并同步调整上游代理。

| 配置 | 职责 |
| --- | --- |
| [docker-compose.common.yml](./docker-compose.common.yml) | 创建 `blade-forge-common` 网络，启动 Nginx 网关和按需选择的公共服务 |
| [docker-compose.yml](./docker-compose.yml) | 运行项目的 `front` 和 `api`，复用公共网络，两个镜像使用相同版本 |
| [docker-compose.build.yml](./docker-compose.build.yml) | 本地构建覆盖文件，构建上下文分别是 `front/` 和 `backend/` |

## 启动公共服务

```sh
docker compose -f docker/docker-compose.common.yml up -d --wait
```

[网关](./nginx.conf)将 `/api/` 请求转发给 FastAPI，其余请求交给 Next.js。只有网关发布宿主机端口。网关独立检查 `/gateway-health`，应用启动前业务路径暂时返回 502。宿主机已有 Nginx 时参考[代理示例](../deploy/nginx.conf.example)。若需要从其他机器直接访问，可按需修改 `GATEWAY_BIND_IP`，并配置防火墙。

MySQL、Redis、RustFS 为可选服务，独立使用 `mysql`、`redis`、`rustfs` 三个 profile 和持久卷。当前 API 不依赖这些服务。启用前在 `docker/.env` 设置对应的非空凭据，不要使用示例值或复用其他项目的数据卷。示例仅启动网关和 Redis。

```sh
docker compose -f docker/docker-compose.common.yml --profile redis up -d --wait
```

## 方式一，使用 GHCR 镜像

[发布工作流](../.github/workflows/docker-publish.yml)在 GitHub 仓库的 `main` 分支收到前后端、容器配置、联通检查或工作流变更时触发。推送 `v*` 标签和手动触发也可构建。默认平台为 `linux/amd64`，手动执行可同时选 `linux/arm64`。

工作流先构建测试镜像，在 runner 上通过两套 Compose 启动网关与应用，检查真实页面和接口。通过后使用内置 `GITHUB_TOKEN` 发布到 `ghcr.io/<小写仓库所有者>/<小写仓库名>/front` 和 `.../backend`。仓库需启用 Actions 并允许工作流写入 Packages。推送到普通 SSH Git 服务器不会触发该工作流。

两端发布成功后，从运行摘要复制 `IMAGE_PREFIX` 和 `IMAGE_TAG` 到 `docker/.env`。版本使用上海时区的 14 位时间戳，同时提供 `sha-<短提交号>` 和适用的版本标签。私有镜像需要先用有包读取权限的账号执行 `docker login ghcr.io`。部署机只需保留 `docker/` 目录和可选的 `deploy/` 检查脚本。

```sh
docker compose -f docker/docker-compose.yml up -d --pull always --wait
python deploy/smoke.py
```

更换版本或回滚时，修改 `IMAGE_TAG` 后重复以上命令。应用更新不需要重启公共服务。工作流不会登录部署服务器。

## 方式二，本地源码构建

保留 `IMAGE_TAG=local` 和示例镜像前缀。此方式不需要登录 GHCR，也不会推送镜像。需要自定义 npm 源时，在 `docker/.env` 配置 `NPM_REGISTRY`。

```sh
docker compose -f docker/docker-compose.yml -f docker/docker-compose.build.yml up -d --build --pull never --wait
python deploy/smoke.py
```

若入口端口有变，显式传入地址，例如 `python deploy/smoke.py http://127.0.0.1:8080`。该脚本验证存活、就绪、站点信息、首页邮箱和五个工具路由。

## 停止

先停止应用，再按需停止公共服务。下列命令保留数据卷。

```sh
docker compose -f docker/docker-compose.yml down
docker compose -f docker/docker-compose.common.yml --profile "*" down
```
