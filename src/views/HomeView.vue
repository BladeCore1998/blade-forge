<script setup lang="ts">
import { ArrowDown, Github, Mail } from 'lucide-vue-next'
import AppHeader from '../components/AppHeader.vue'
import BladeForgeScene from '../components/BladeForgeScene.vue'
import ExperimentCard from '../components/ExperimentCard.vue'
import SiteComplianceFooter from '../components/SiteComplianceFooter.vue'
import { siteConfig } from '../config/site'

</script>

<template>
  <div>
    <AppHeader />
    <main>
      <section class="hero" aria-labelledby="hero-title">
        <div class="lab-grid" aria-hidden="true"></div>
        <div class="scan-line" aria-hidden="true"></div>
        <BladeForgeScene />
        <div class="hero-copy">
          <h1 id="hero-title">Blade<br /><span>Forge</span></h1>
          <p class="tagline">{{ siteConfig.tagline }}</p>
          <div class="hero-actions">
            <a class="primary-action" href="#experiments">进入实验单元 <ArrowDown :size="17" /></a>
          </div>
        </div>
        <div class="signal-board" aria-label="运行状态"><span></span> LAB SYSTEM / ONLINE</div>
      </section>

      <section id="experiments" class="experiments" aria-labelledby="experiments-title">
        <div class="section-heading">
          <div><h2 id="experiments-title">实验单元</h2></div>
        </div>
        <div class="unit-grid">
          <ExperimentCard v-for="unit in siteConfig.units" :key="unit.to" v-bind="unit" />
        </div>
      </section>

      <footer id="about" class="about">
        <div class="about-layout">
          <div>
            <p class="author-label">关于作者</p>
            <h2>把新兴技术推向真实系统。</h2>
          </div>
          <div class="about-copy">
            <p>系统架构设计师，计算机专业硕士。聚焦 AI Agent 工程、新兴技术与业务系统，持续构建可验证、可落地的全栈产品。</p>
            <div class="contact-links"><a :href="siteConfig.githubUrl" aria-label="GitHub" title="GitHub" target="_blank" rel="noreferrer"><Github :size="19" /></a><a :href="`mailto:${siteConfig.email}`"><Mail :size="15" />{{ siteConfig.email }}</a></div>
          </div>
        </div>
        <SiteComplianceFooter class="footer-tail" />
      </footer>
    </main>
  </div>
</template>

<style scoped>
.hero { isolation: isolate; min-height: calc(100vh - 64px); overflow: hidden; padding: clamp(48px, 9vw, 150px) clamp(20px, 8vw, 150px) 56px; position: relative; }
.hero::before { background: linear-gradient(90deg, var(--surface) 10%, color-mix(in srgb, var(--surface) 78%, transparent) 54%, var(--surface) 100%); content: ''; inset: 0; position: absolute; z-index: -1; }
.lab-grid { background-image: linear-gradient(color-mix(in srgb, var(--line) 52%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--line) 52%, transparent) 1px, transparent 1px); background-size: 52px 52px; inset: -20%; mask-image: linear-gradient(to right, black, transparent 75%); opacity: .55; position: absolute; transform: perspective(600px) rotateX(59deg) translateY(23%); transform-origin: center; width: 120%; z-index: -2; }
.scan-line { animation: scan 7s linear infinite; background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--electric) 35%, transparent), transparent); height: 1px; left: 0; position: absolute; top: 30%; width: 100%; }
.hero-copy { max-width: 730px; position: relative; }
h1 { font-size: clamp(4.6rem, 12vw, 10.5rem); letter-spacing: 0; line-height: .79; margin: 0; text-transform: uppercase; }
h1 span { color: var(--acid); }
.tagline { font-size: clamp(1.05rem, 2.2vw, 1.45rem); line-height: 1.7; margin: 32px 0; max-width: 30ch; }
.hero-actions, .contact-links { align-items: center; display: flex; flex-wrap: wrap; gap: 16px; }
.primary-action { align-items: center; display: inline-flex; gap: 8px; min-height: 44px; text-decoration: none; }
.primary-action { background: var(--acid); color: #101312; font-weight: 750; padding: 0 18px; }
.signal-board { bottom: 34px; color: var(--muted); font-family: Consolas, monospace; font-size: .7rem; position: absolute; right: clamp(20px, 8vw, 150px); }
.signal-board span { background: var(--acid); border-radius: 50%; box-shadow: 0 0 15px var(--acid); display: inline-block; height: 7px; margin-right: 8px; width: 7px; }
.experiments { padding: clamp(68px, 9vw, 120px) clamp(20px, 8vw, 150px); }
.experiments { background: #151a17; }
.section-heading, .about-layout { display: grid; gap: 32px; grid-template-columns: 1.3fr 1fr; }
.section-heading h2, .about h2 { font-size: clamp(2rem, 4vw, 4.4rem); line-height: 1.04; margin: 0; }
.unit-grid { display: grid; gap: 16px; grid-template-columns: repeat(2, minmax(0, 1fr)); margin-top: 54px; }
.about { background: var(--surface); min-height: 440px; padding: clamp(68px, 9vw, 120px) clamp(20px, 8vw, 42px); }
.author-label { border: 1px solid var(--line); color: var(--electric); display: inline-block; font-family: var(--font-display); font-size: .88rem; font-weight: 650; margin: 0 0 24px; padding: 6px 10px; }
.about-copy { max-width: 560px; }
.about-copy > p { color: var(--muted); font-size: 1.05rem; line-height: 1.9; margin-top: 36px; }
.contact-links a { align-items: center; color: var(--ink); display: inline-flex; gap: 5px; text-decoration: none; }
.contact-links a:hover { color: var(--acid); }
.footer-tail { margin-top: clamp(68px, 9vw, 120px); }
@keyframes scan { 0% { transform: translateY(-40vh); } 100% { transform: translateY(100vh); } }
@media (max-width: 760px) { .hero { min-height: 720px; } .section-heading, .about-layout { grid-template-columns: 1fr; } .unit-grid { grid-template-columns: 1fr; } .signal-board { left: 20px; right: auto; } }
</style>
