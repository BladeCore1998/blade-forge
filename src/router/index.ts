import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import CodecView from '../views/CodecView.vue'
import JsonDiffView from '../views/JsonDiffView.vue'

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: HomeView },
    { path: '/tools/codec', component: CodecView },
    { path: '/tools/json-diff', component: JsonDiffView },
  ],
})
