import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import CodecView from '../views/CodecView.vue'
import JsonDiffView from '../views/JsonDiffView.vue'
import { studios } from '../config/site'

export default createRouter({
  history: createWebHistory(),
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    if (to.hash === '#experiments' || to.hash === '#about') return { el: to.hash }
    if (to.path !== from.path) return { top: 0, behavior: 'instant' }
  },
  routes: [
    { path: '/', component: HomeView },
    { path: '/tools/codec', component: CodecView },
    { path: '/tools/json-diff', component: JsonDiffView },
    ...studios.map(unit => ({
      path: unit.to,
      component: () => import('../views/StudioView.vue'),
      props: { unit },
    })),
  ],
})
