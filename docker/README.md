# Blade Forge 容器部署

从仓库根目录运行命令。首次部署时将 [.env.example](./.env.example) 复制为 `docker/.env`。三份 Compose 配置共用此文件，直接运行前后端时见[本地运行](../README.md#本地运行)。

| 配置 | 职责 |
| --- | --- |
| [docker-compose.common.yml](./docker-compose.common.yml) | 创建 `blade-forge-common` 网络，启动 Nginx 网关和按需选择的公共服务 |
| [docker-compose.yml](./docker-compose.yml) | 运行项目的 `front` 和 `api`，复用公共网络，两个镜像使用相同版本 |
| [docker-compose.build.yml](./docker-compose.build.yml) | 本地构建覆盖文件，构建上下文分别是 `front/` 和 `backend/` |

## 启动网关

默认入口为 `http://127.0.0.1:8000`。若端口已占用，修改 `GATEWAY_PORT` 并同步调整[宿主机代理](../deploy/nginx.conf.example)和联通检查地址。

```sh
docker compose -f docker/docker-compose.common.yml up -d --wait
```

[网关](./nginx.conf)将 `/api/` 转发到 FastAPI，其余请求交给[前端 Nginx](../front/nginx.conf)提供静态文件。`/gateway-health` 仅检查网关，应用就绪前业务请求可能返回 502。

MySQL、Redis 和 RustFS 默认关闭。需要时按配置示例设置对应凭据，并在启动网关时指定相应的 profile，例如 `docker compose -f docker/docker-compose.common.yml --profile redis up -d --wait`。各服务使用独立持久卷。

## 启动应用

### 使用 GHCR 镜像

[发布工作流](../.github/workflows/docker-publish.yml)在相关变更推送到 `main`、推送 `v*` 标签或手动触发时运行。两端测试、网关联通检查和浏览器导航测试通过后，工作流向 GHCR 发布镜像。仓库需要允许 Actions 写入 Packages。

将成功运行摘要中的 `IMAGE_TAG` 填入 `docker/.env`，使用其他仓库时同步修改 `IMAGE_PREFIX`。私有镜像需先用有包读取权限的账号执行 `docker login ghcr.io`。

```sh
docker compose -f docker/docker-compose.yml up -d --pull always --wait
```

升级或回滚时修改 `IMAGE_TAG`，重复上述命令即可。无需重启网关。

### 从本地源码构建

保留 `IMAGE_TAG=local`，需要更换 npm 源时设置 `NPM_REGISTRY`。

```sh
docker compose -f docker/docker-compose.yml -f docker/docker-compose.build.yml up -d --build --pull never --wait
```

## 联通检查

两种启动方式均可运行 `python deploy/smoke.py`。[检查脚本](../deploy/smoke.py)验证存活、就绪、公开资料、首页、实验页、入口脚本和未知路径的 404 响应。自定义端口时传入完整地址，例如 `python deploy/smoke.py http://127.0.0.1:8080`。

## 停止

先停止应用，再按需停止公共服务。下列命令保留数据卷。

```sh
docker compose -f docker/docker-compose.yml down
docker compose -f docker/docker-compose.common.yml --profile "*" down
```
