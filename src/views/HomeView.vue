<script setup lang="ts">
import { ArrowDown, ArrowUpRight, Mail } from 'lucide-vue-next'
import AppHeader from '../components/AppHeader.vue'
import ExperimentCard from '../components/ExperimentCard.vue'
import { siteConfig } from '../config/site'

const collaborationHref = `mailto:${siteConfig.email}?subject=${encodeURIComponent(siteConfig.collaborationSubject)}`
</script>

<template>
  <div>
    <AppHeader />
    <main>
      <section class="hero" aria-labelledby="hero-title">
        <div class="lab-grid" aria-hidden="true"></div>
        <div class="scan-line" aria-hidden="true"></div>
        <div class="lab-object lab-object--panel" aria-hidden="true"></div>
        <div class="lab-object lab-object--core" aria-hidden="true"></div>
        <div class="hero-copy">
          <p class="eyebrow">DEVELOPER LABORATORY / 01</p>
          <h1 id="hero-title">Blade<br /><span>Forge</span></h1>
          <p class="tagline">{{ siteConfig.tagline }}</p>
          <div class="hero-actions">
            <a class="primary-action" href="#experiments">进入实验单元 <ArrowDown :size="17" /></a>
            <a class="secondary-action" href="#about">认识 Blade Core <ArrowUpRight :size="16" /></a>
          </div>
        </div>
        <div class="signal-board" aria-label="运行状态"><span></span> LAB SYSTEM / ONLINE</div>
      </section>

      <section id="experiments" class="experiments" aria-labelledby="experiments-title">
        <div class="section-heading">
          <div><p class="eyebrow">EXPERIMENT UNITS / 02</p><h2 id="experiments-title">可直接进入的实验单元</h2></div>
          <p>从浏览器本地开始，不等待服务端，也不留下输入历史。</p>
        </div>
        <div class="unit-grid">
          <ExperimentCard v-for="unit in siteConfig.units" :key="unit.to" v-bind="unit" />
        </div>
      </section>

      <footer id="about" class="about">
        <div><p class="eyebrow">BLADE CORE / 03</p><h2>把新兴技术推向真实系统。</h2></div>
        <div class="about-copy">
          <p>系统架构设计师，计算机硕士。聚焦 AI Agent 工程、新兴技术与业务系统，持续构建可验证、可落地的全栈产品。</p>
          <div class="tags"><span>AI Agent 工程</span><span>新兴技术</span><span>业务系统</span></div>
          <div class="contact-links"><a :href="siteConfig.githubUrl" target="_blank" rel="noreferrer">GitHub <ArrowUpRight :size="15" /></a><a :href="`mailto:${siteConfig.email}`">{{ siteConfig.email }}</a><a :href="collaborationHref"><Mail :size="15" /> 发起协作</a></div>
          <a v-if="siteConfig.compliance.visible" class="compliance" :href="siteConfig.compliance.href">{{ siteConfig.compliance.text }}</a>
        </div>
      </footer>
    </main>
  </div>
</template>

<style scoped>
.hero { isolation: isolate; min-height: calc(100vh - 64px); overflow: hidden; padding: clamp(48px, 9vw, 150px) clamp(20px, 8vw, 150px) 56px; position: relative; }
.hero::before { background: linear-gradient(90deg, var(--surface) 10%, color-mix(in srgb, var(--surface) 78%, transparent) 54%, var(--surface) 100%); content: ''; inset: 0; position: absolute; z-index: -1; }
.lab-grid { background-image: linear-gradient(color-mix(in srgb, var(--line) 52%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--line) 52%, transparent) 1px, transparent 1px); background-size: 52px 52px; inset: -20%; mask-image: linear-gradient(to right, black, transparent 75%); opacity: .55; position: absolute; transform: perspective(600px) rotateX(59deg) translateY(23%); transform-origin: center; width: 120%; z-index: -2; }
.scan-line { animation: scan 7s linear infinite; background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--electric) 35%, transparent), transparent); height: 1px; left: 0; position: absolute; top: 30%; width: 100%; }
.lab-object { border: 1px solid color-mix(in srgb, var(--electric) 50%, transparent); position: absolute; z-index: -1; }
.lab-object--panel { background: linear-gradient(145deg, color-mix(in srgb, var(--electric) 12%, transparent), transparent 56%), repeating-linear-gradient(0deg, transparent 0 17px, color-mix(in srgb, var(--electric) 28%, transparent) 18px); box-shadow: 0 0 80px color-mix(in srgb, var(--electric) 14%, transparent); height: min(57vw, 580px); right: -9%; top: 10%; transform: skewY(-9deg) rotate(7deg); width: min(58vw, 760px); }
.lab-object--core { background: radial-gradient(circle, var(--acid) 0 2%, color-mix(in srgb, var(--acid) 20%, transparent) 3% 12%, transparent 31%); border-radius: 50%; bottom: 9%; height: 300px; right: 14%; width: 300px; }
.hero-copy { max-width: 730px; position: relative; }
.eyebrow { color: var(--acid); font-family: Consolas, monospace; font-size: .72rem; letter-spacing: .1em; margin: 0 0 16px; }
h1 { font-size: clamp(4.6rem, 12vw, 10.5rem); letter-spacing: 0; line-height: .79; margin: 0; text-transform: uppercase; }
h1 span { color: var(--acid); }
.tagline { font-size: clamp(1.05rem, 2.2vw, 1.45rem); line-height: 1.7; margin: 32px 0; max-width: 30ch; }
.hero-actions, .contact-links { align-items: center; display: flex; flex-wrap: wrap; gap: 16px; }
.primary-action, .secondary-action { align-items: center; display: inline-flex; gap: 8px; min-height: 44px; text-decoration: none; }
.primary-action { background: var(--acid); color: #101312; font-weight: 750; padding: 0 18px; }
.secondary-action { color: var(--ink); padding: 0 4px; }
.signal-board { bottom: 34px; color: var(--muted); font-family: Consolas, monospace; font-size: .7rem; position: absolute; right: clamp(20px, 8vw, 150px); }
.signal-board span { background: var(--acid); border-radius: 50%; box-shadow: 0 0 15px var(--acid); display: inline-block; height: 7px; margin-right: 8px; width: 7px; }
.experiments, .about { padding: clamp(68px, 9vw, 120px) clamp(20px, 8vw, 150px); }
.experiments { background: #151a17; }
.section-heading, .about { display: grid; gap: 32px; grid-template-columns: 1.3fr 1fr; }
.section-heading h2, .about h2 { font-size: clamp(2rem, 4vw, 4.4rem); line-height: 1.04; margin: 0; }
.section-heading > p { color: var(--muted); line-height: 1.8; margin: 42px 0 0; max-width: 31ch; }
.unit-grid { display: grid; gap: 16px; grid-template-columns: repeat(2, minmax(0, 1fr)); margin-top: 54px; }
.about { background: var(--surface); min-height: 440px; }
.about-copy { max-width: 560px; }
.about-copy > p { color: var(--muted); font-size: 1.05rem; line-height: 1.9; margin-top: 36px; }
.tags { display: flex; flex-wrap: wrap; gap: 8px; margin: 30px 0; }
.tags span { border: 1px solid var(--line); color: var(--electric); font-size: .78rem; padding: 7px 9px; }
.contact-links a, .compliance { align-items: center; color: var(--ink); display: inline-flex; gap: 5px; text-decoration: none; }
.contact-links a:hover, .compliance:hover { color: var(--acid); }
.compliance { color: var(--muted); font-size: .75rem; margin-top: 28px; }
@keyframes scan { 0% { transform: translateY(-40vh); } 100% { transform: translateY(100vh); } }
@media (max-width: 760px) { .hero { min-height: 720px; } .lab-object--panel { opacity: .5; right: -45%; width: 130vw; } .section-heading, .about { grid-template-columns: 1fr; } .section-heading > p { margin-top: 0; } .unit-grid { grid-template-columns: 1fr; } .signal-board { left: 20px; right: auto; } }
</style>
