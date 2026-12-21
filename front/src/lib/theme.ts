export const themeStorageKey = 'blade-forge:theme'

// 在首屏绘制前恢复偏好。禁用本地存储时沿用 HTML 中的暗黑主题。
export const themeScript = `
  try {
    if (localStorage.getItem('${themeStorageKey}') === 'light') {
      document.documentElement.dataset.theme = 'light'
    }
  } catch {}
`
