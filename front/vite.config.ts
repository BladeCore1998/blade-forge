import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite'
import { siteConfig } from './src/config/site'
import { themeScript } from './src/lib/theme'

// 只为已注册单元提供页面，避免把未知地址或 API 错误改写成成功的 HTML。
function pages(): Plugin {
  const paths = new Set<string>(siteConfig.units.map(unit => unit.to))
  function routePage(file: (path: string) => string): Connect.NextHandleFunction {
    return (req, _res, next) => {
      const path = req.url?.split('?')[0].replace(/\/$/, '')
      if (path && paths.has(path)) req.url = file(path)
      next()
    }
  }
  return {
    name: 'blade-forge-pages',
    enforce: 'post',
    transformIndexHtml() {
      return [{ tag: 'script', children: themeScript, injectTo: 'head-prepend' }]
    },
    configureServer(server) {
      server.middlewares.use(routePage(() => '/index.html'))
    },
    configurePreviewServer(server) {
      server.middlewares.use(routePage(path => path + '/index.html'))
    },
    generateBundle(_, bundle) {
      const page = bundle['index.html']
      if (page?.type !== 'asset') throw new Error('缺少首页构建产物')
      for (const path of paths) {
        this.emitFile({ type: 'asset', fileName: path.slice(1) + '/index.html', source: page.source })
      }
    },
  }
}

export default defineConfig(({ mode }) => {
  const { API_ORIGIN } = loadEnv(mode, process.cwd(), 'API_')
  const proxy = { '/api/': API_ORIGIN || 'http://127.0.0.1:8000' }
  return {
    appType: 'mpa',
    plugins: [react(), pages()],
    // 避免开发环境首次导出时重新优化依赖并刷新当前简报会话。
    optimizeDeps: { include: ['docx'] },
    server: { host: '127.0.0.1', port: 3000, strictPort: true, proxy },
    preview: { host: '127.0.0.1', port: 3000, strictPort: true, proxy },
  }
})
