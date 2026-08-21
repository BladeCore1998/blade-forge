# Docker 部署

在项目根目录执行：

```bash
docker compose -f docker/compose.yaml up --build -d
```

服务启动后访问 `http://localhost:8000`。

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
