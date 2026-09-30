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
      <section class="hero" data-hero-layout="editorial-focus" aria-labelledby="hero-title">
        <div class="lab-grid" aria-hidden="true"></div>
        <div class="scan-line" aria-hidden="true"></div>
        <BladeForgeScene />
        <div class="hero-copy">
          <h1 id="hero-title">Blade<br /><span>Forge</span></h1>
          <p class="tagline" data-single-line="desktop">{{ siteConfig.tagline }}</p>
          <div class="hero-actions">
            <a class="primary-action" href="#experiments">进入实验单元 <ArrowDown :size="17" /></a>
          </div>
        </div>
      </section>

      <section id="experiments" class="experiments" data-experiments-layout="showcase" aria-labelledby="experiments-title">
        <div class="section-heading">
          <div>
            <h2 id="experiments-title">实验单元</h2>
          </div>
        </div>
        <div class="unit-grid showcase-grid">
          <ExperimentCard v-for="unit in siteConfig.units" :key="unit.to" v-bind="unit" />
        </div>
      </section>

      <section id="about" class="about" aria-label="关于作者">
        <div class="about-layout">
          <div>
            <p class="author-label">关于作者</p>
            <h2>把新兴技术推向真实系统。</h2>
          </div>
          <div class="about-copy">
            <p>系统架构设计师，计算机专业硕士。聚焦 AI Agent 工程、新兴技术与业务系统，持续构建可验证、可落地的全栈产品。</p>
            <div class="contact-links">
              <a :href="siteConfig.githubUrl" aria-label="GitHub" title="GitHub" target="_blank" rel="noreferrer"><Github :size="19" /></a>
              <a :href="`mailto:${siteConfig.email}`"><Mail :size="15" />{{ siteConfig.email }}</a>
            </div>
          </div>
        </div>
        <SiteComplianceFooter class="footer-tail" />
      </section>
    </main>
  </div>
</template>

<style scoped>
.hero { background: #0b1112; isolation: isolate; min-height: calc(100vh - 64px); overflow: hidden; padding: clamp(74px, 13vh, 164px) clamp(20px, 8vw, 150px) 64px; position: relative; }
.hero::before { border: 1px solid color-mix(in srgb, var(--electric) 13%, transparent); content: ''; inset: 26px clamp(20px, 5vw, 72px); pointer-events: none; position: absolute; z-index: -1; }
.lab-grid { background-image: linear-gradient(color-mix(in srgb, var(--line) 52%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--line) 52%, transparent) 1px, transparent 1px); background-size: 52px 52px; inset: -20%; mask-image: linear-gradient(to right, black, transparent 75%); opacity: .55; position: absolute; transform: perspective(600px) rotateX(59deg) translateY(23%); transform-origin: center; width: 120%; z-index: -2; }
.scan-line { animation: scan 7s linear infinite; background: var(--electric); box-shadow: 0 0 18px color-mix(in srgb, var(--electric) 65%, transparent); height: 1px; left: 0; opacity: .35; position: absolute; top: 30%; width: 100%; }
.hero-copy { max-width: 560px; position: relative; z-index: 2; }
h1 { font-size: clamp(4.6rem, 11vw, 9.8rem); letter-spacing: 0; line-height: .82; margin: 0; text-transform: uppercase; }
h1 span { color: var(--acid); }
.tagline { color: #c8d1cc; font-size: 1.25rem; line-height: 1.7; margin: 32px 0; max-width: 100%; white-space: nowrap; }
.hero-actions, .contact-links { align-items: center; display: flex; flex-wrap: wrap; gap: 16px; }
.primary-action { align-items: center; background: var(--acid); color: #101312; display: inline-flex; font-weight: 750; gap: 8px; min-height: 46px; padding: 0 18px; text-decoration: none; transition: background 180ms ease, transform 180ms ease; }
.primary-action:hover { background: #e2ff78; transform: translateY(-2px); }
.experiments { background: #151a17; padding: clamp(68px, 9vw, 120px) clamp(20px, 8vw, 150px); }
.section-heading, .about-layout { display: grid; gap: 32px; grid-template-columns: 1.3fr 1fr; }
.section-heading { align-items: end; }
.section-intro { color: var(--muted); line-height: 1.7; margin: 0 0 5px; max-width: 32ch; }
.section-heading h2, .about h2 { font-size: clamp(2rem, 4vw, 4.4rem); line-height: 1.04; margin: 0; }
.unit-grid { display: grid; gap: 16px; grid-template-columns: repeat(2, minmax(0, 1fr)); margin-top: 54px; }
.about { background: var(--surface); padding: 40px clamp(20px, 8vw, 42px) 20px; }
.about h2 { font-size: 2rem; line-height: 1.3; }
.author-label { border: 1px solid var(--line); color: var(--electric); display: inline-block; font-family: var(--font-display); font-size: .88rem; font-weight: 650; margin: 0 0 24px; padding: 6px 10px; }
.about-copy { max-width: 560px; }
.about-copy > p { color: var(--muted); font-size: 1.05rem; line-height: 1.9; margin: 0 0 16px; }
.contact-links a { align-items: center; color: var(--ink); display: inline-flex; gap: 5px; text-decoration: none; }
.contact-links a:hover { color: var(--acid); }
.footer-tail { margin-top: 32px; }
@keyframes scan { 0% { transform: translateY(-40vh); } 100% { transform: translateY(100vh); } }
@media (max-width: 760px) {
  .hero { min-height: 720px; padding-top: 52px; }
  .hero::before { inset: 18px; }
  .hero-copy { max-width: 100%; }
  .tagline { font-size: 1.05rem; white-space: normal; }
  .section-heading, .about-layout { grid-template-columns: 1fr; }
  .section-intro { margin-top: 20px; }
  .unit-grid { grid-template-columns: 1fr; }
}
</style>
