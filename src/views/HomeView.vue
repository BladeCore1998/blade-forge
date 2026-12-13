<script setup lang="ts">
import { ArrowDown, Mail } from 'lucide-vue-next'
import AppHeader from '../components/AppHeader.vue'
import BladeForgeScene from '../components/BladeForgeScene.vue'
import ExperimentCard from '../components/ExperimentCard.vue'
import SiteComplianceFooter from '../components/SiteComplianceFooter.vue'
import { siteConfig, studios } from '../config/site'

const utilities = siteConfig.units.filter(unit => 'description' in unit)
const contact = `mailto:${siteConfig.email}?subject=${encodeURIComponent(siteConfig.collaborationSubject)}`
</script>

<template>
  <AppHeader />
  <main>
    <section class="hero" aria-labelledby="hero-title">
      <div class="frame stage">
        <div class="intro">
          <p class="signature">{{ siteConfig.author }} <span>/</span> 开发者实验室</p>
          <h1 id="hero-title">{{ siteConfig.name }}<span>.</span></h1>
          <p class="tagline">{{ siteConfig.tagline }}</p>
          <a href="#experiments" class="primary">进入实验单元 <ArrowDown :size="18" /></a>
        </div>
        <BladeForgeScene />
      </div>
    </section>
    <section id="experiments" class="frame experiments" aria-labelledby="units-title">
      <div class="section-heading">
        <h2 id="units-title">实验单元</h2>
        <span>EXPERIMENTS</span>
        <small>[ {{ String(siteConfig.units.length).padStart(2, '0') }} ]</small>
      </div>
      <div class="unit-grid">
        <ExperimentCard v-for="unit in studios" :key="unit.id" :unit="unit" />
        <ExperimentCard v-for="unit in utilities" :key="unit.id" :unit="unit" />
      </div>
    </section>
    <section id="about" class="about" aria-label="关于作者">
      <div class="frame bio">
        <div>
          <p class="author-label">关于作者</p>
          <h2>{{ siteConfig.author }}</h2>
        </div>
        <p>系统架构设计师，计算机科学硕士。专注于 AI Agent Engineering、新兴技术与商业系统，持续构建能够被验证并投入真实使用的全栈产品。</p>
        <a :href="contact"><Mail :size="17" />{{ siteConfig.email }}</a>
      </div>
    </section>
  </main>
  <SiteComplianceFooter class="frame footer-tail" />
</template>

<style scoped>
h1, h2, p { margin: 0; }
.hero { position: relative; isolation: isolate; border-bottom: 1px solid var(--line); background: #0c0e10; }
.hero::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  background-image: linear-gradient(63deg, #acbfce10 1px, transparent 1px), radial-gradient(#dde9f322 .8px, transparent 1px);
  background-size: 83px 67px, 24px 24px;
  mask-image: linear-gradient(90deg, transparent 25%, black 80%, transparent);
}
.stage { position: relative; height: clamp(394px, 58svh, 658px); display: flex; align-items: center; }
.signature, .author-label { color: var(--acid); font: 600 13px var(--font-mono); text-transform: uppercase; }
.signature { display: flex; align-items: center; gap: 13px; }
.signature::before { content: ""; width: 7px; height: 7px; background: var(--acid); box-shadow: 0 0 12px #c1fa4770; }
.signature span { color: var(--muted); }
h1 { font-size: 96px; line-height: 1.08; margin: 23px 0 18px; }
h1 span { color: var(--acid); }
.tagline { color: #c0c6cb; font-size: 20px; line-height: 1.7; }
.primary {
  display: inline-flex;
  align-items: center;
  gap: 24px;
  margin-top: 38px;
  padding: 0 22px;
  height: 50px;
  background: var(--acid);
  color: #10120d;
  border-radius: 5px;
  font-size: 15px;
  font-weight: 700;
  text-decoration: none;
}
.primary:hover { background: #d7ff8d; }
#experiments, #about { scroll-margin-top: var(--header-height); }
.experiments { padding-block: 44px 68px; }
.section-heading { display: flex; align-items: center; gap: 17px; font: 12px var(--font-mono); color: var(--muted); }
.section-heading h2 { font-size: 27px; color: var(--ink); }
.section-heading span { flex: 1; display: flex; align-items: center; gap: 26px; }
.section-heading span::after { content: ""; flex: 1; height: 1px; background: var(--line); }
.unit-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 20px; margin-top: 25px; }
.unit-grid > * { grid-column: span 3; }
.unit-grid > .visual { grid-column: span 2; }
.about { border-top: 1px solid var(--line); }
.bio { padding-block: 54px; display: grid; grid-template-columns: 1fr 2fr auto; gap: 40px; align-items: center; }
.bio h2 { font-size: 32px; margin-top: 12px; }
.bio > p { color: var(--muted); font-size: 15px; line-height: 2; max-width: 540px; }
.bio a { display: flex; align-items: center; gap: 10px; font: 14px var(--font-mono); color: inherit; text-decoration: none; }
.bio a:hover { color: var(--acid); }
.footer-tail { padding: 24px 0 36px; }
@media (max-width: 1320px) { h1 { font-size: 82px; } }
@media (max-width: 1140px) { h1 { font-size: 72px; } .tagline { font-size: 17px; } }
@media (max-width: 980px) {
  h1 { font-size: 58px; }
  .tagline { font-size: 15px; }
  .bio { grid-template-columns: 1fr 2fr; gap: 24px; }
  .bio a { grid-column: 2; }
}
@media (max-width: 800px) { h1 { font-size: 52px; } }
@media (max-height: 800px) and (min-width: 721px) {
  .stage { height: clamp(274px, 55svh, 440px); }
  .experiments { padding-top: 30px; }
  .primary { margin-top: 22px; }
  h1 { margin-block: 14px; }
}
@media (max-width: 720px) {
  .stage { height: auto; flex-direction: column; align-items: stretch; }
  .intro { margin-top: 36px; }
  .signature { font-size: 11px; gap: 10px; }
  h1 { margin: 16px 0 11px; }
  .primary { margin-top: 21px; height: 43px; padding: 0 17px; font-size: 14px; gap: 16px; }
  .experiments { padding-block: 26px 40px; }
  .section-heading { gap: 10px; font-size: 10px; }
  .section-heading h2 { font-size: 21px; }
  .unit-grid { display: flex; flex-direction: column; gap: 14px; margin-top: 19px; }
  .bio { grid-template-columns: 1fr; gap: 17px; padding-block: 34px; }
  .bio > p { font-size: 14px; }
  .bio a { grid-column: auto; font-size: 13px; }
}
@media (max-width: 374px) { h1 { font-size: 44px; } .tagline { font-size: 13px; } }
@media (max-height: 690px) and (max-width: 720px) {
  .intro { margin-top: 18px; }
  .primary { margin-top: 13px; }
}
</style>
