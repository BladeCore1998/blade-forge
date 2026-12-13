# Docker 部署

在项目根目录执行：

```bash
docker compose -f docker/compose.yaml up --build -d
```

服务启动后访问 `http://localhost:8000`。

构建默认使用 npm 官方源。若构建机访问该源时出现 `ECONNRESET`，可通过 `NPM_REGISTRY` 指定可访问且受信任的镜像源。安装固定版本的 pnpm 和下载项目依赖都会使用该源。

```bash
NPM_REGISTRY=https://registry.npmmirror.com docker compose -f docker/compose.yaml up --build -d
```

直接使用 `docker build` 时可添加 `--build-arg NPM_REGISTRY=https://registry.npmmirror.com`。

停止并删除容器：

```bash
docker compose -f docker/compose.yaml down
```

也可以只构建镜像：

```bash
docker build -f docker/Dockerfile -t blade-forge:local .
docker run --rm -p 8000:8000 --name blade-forge blade-forge:local
```

容器使用 Nginx 托管 Vite 生成的静态文件，并已配置 `/` 与 `/tools/*` 的 history 路由回退。未来部署独立服务时，应由外层网关或宿主机 Nginx 优先匹配其根级上下文，例如 `/agent/`，再将其余请求交由 Blade Forge 容器处理。
