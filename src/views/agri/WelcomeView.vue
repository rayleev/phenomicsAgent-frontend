<template>
  <AgriLayout title="欢迎">
    <div class="ag-page">
      <section class="wl-hero">
        <div class="wl-eyebrow">Agricultural Data Service</div>
        <h1>欢迎使用<span>农业数据服务</span></h1>
        <p>
          把试验、小区、气象、土壤、种质与地理影像串成一条研究线索：在影像底图上点击小区查看档案，拖动时间轴观察同一地块随生育期的变化。
        </p>
        <div class="wl-cta">
          <router-link class="wl-btn primary" to="/agri/trials">进入试验管理 →</router-link>
          <router-link class="wl-btn" to="/agri/overview">查看数据总览</router-link>
        </div>
      </section>

      <div class="wl-sec-head">
        <h2>快捷入口</h2>
        <span>按研究环节进入对应数据视图</span>
      </div>
      <section class="wl-grid">
        <router-link v-for="e in entries" :key="e.to" class="wl-entry" :to="e.to">
          <div class="wl-ico">{{ e.icon }}</div>
          <h3>{{ e.title }}</h3>
          <p>{{ e.desc }}</p>
          <div class="wl-go">{{ e.action }} →</div>
        </router-link>
      </section>

      <div class="wl-foot">
        卷叶评分为 RGB 模型预测值；生物量与含水量为基于历史实测训练的模型预测值；气象为再分析数据汇总。
      </div>
    </div>
  </AgriLayout>
</template>

<script setup lang="ts">
import AgriLayout from '../../components/agri/AgriLayout.vue'

const entries = [
  {
    icon: '🧪',
    title: '试验管理与工作台',
    desc: '按项目查看试验，进入影像叠加工作台，点击小区查看全维度档案。',
    action: '进入试验管理',
    to: '/agri/trials',
  },
  {
    icon: '🌤',
    title: '气象与环境',
    desc: '试验期逐日气温、降水与湿度序列，作为抗旱分析的环境背景。',
    action: '查看气象数据',
    to: '/agri/weather',
  },
  {
    icon: '🪨',
    title: '土壤数据',
    desc: '小区土壤类型分类、覆盖土纲与属性指标，支持按土纲逐级查看。',
    action: '查看土壤数据',
    to: '/agri/soil',
  },
  {
    icon: '🗺',
    title: '地理与影像',
    desc: '行政区位、农业生态区与作物种植区划参考图层。',
    action: '查看地理影像',
    to: '/agri/geo',
  },
  {
    icon: '🌱',
    title: '种质资源',
    desc: '国家级种质资源库检索，按作物与名称/编号精确定位。',
    action: '查看种质资源',
    to: '/agri/germplasm',
  },
  {
    icon: '📊',
    title: '数据总览',
    desc: '关键指标、试验清单与土壤构成一屏总览。',
    action: '查看数据总览',
    to: '/agri/overview',
  },
]
</script>

<style scoped>
.wl-hero {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--border-light);
  border-radius: 18px;
  background: linear-gradient(120deg, #f3f6ec 0%, #eef2e3 55%, #e9efe0 100%);
  padding: 40px 44px;
  box-shadow: 0 10px 30px rgba(60, 70, 40, .07);
}
.wl-hero::after {
  content: '';
  position: absolute;
  right: -90px;
  top: -110px;
  width: 380px;
  height: 380px;
  border-radius: 50%;
  background: radial-gradient(circle at 40% 40%, rgba(111, 154, 120, .22), rgba(111, 154, 120, 0) 62%);
}
.wl-eyebrow {
  position: relative;
  z-index: 1;
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 1.4px;
  color: var(--celadon);
  text-transform: uppercase;
  margin-bottom: 12px;
}
.wl-hero h1 {
  position: relative;
  z-index: 1;
  font-family: var(--display);
  font-size: 32px;
  line-height: 1.3;
  font-weight: 700;
  letter-spacing: .3px;
}
.wl-hero h1 span { color: var(--celadon); }
.wl-hero p {
  position: relative;
  z-index: 1;
  margin-top: 12px;
  color: var(--ink-light);
  font-size: 13px;
  line-height: 1.85;
  max-width: 520px;
}
.wl-cta {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 10px;
  margin-top: 22px;
}
.wl-btn {
  display: inline-block;
  border: 1px solid var(--border);
  background: var(--paper);
  color: var(--ink-light);
  border-radius: 9px;
  padding: 10px 18px;
  font-size: 13px;
  text-decoration: none;
}
.wl-btn.primary {
  background: var(--celadon);
  border-color: var(--celadon);
  color: #fff;
  font-weight: 600;
  box-shadow: 0 4px 12px rgba(111, 154, 120, .28);
}
.wl-sec-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-top: 6px;
}
.wl-sec-head h2 { font-family: var(--display); font-size: 16px; font-weight: 700; }
.wl-sec-head span { font-size: 11px; color: var(--faint); }
.wl-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.wl-entry {
  display: block;
  background: #fff;
  border: 1px solid var(--border-light);
  border-radius: 13px;
  padding: 16px 17px;
  text-decoration: none;
  color: inherit;
  transition: .16s;
}
.wl-entry:hover {
  border-color: var(--celadon-dim);
  box-shadow: 0 8px 20px rgba(60, 70, 40, .07);
  transform: translateY(-2px);
}
.wl-ico {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--rice);
  display: grid;
  place-items: center;
  font-size: 17px;
}
.wl-entry h3 { font-family: var(--display); font-size: 14px; margin-top: 11px; }
.wl-entry p { font-size: 11.5px; color: var(--ink-muted); line-height: 1.7; margin-top: 5px; }
.wl-go { font-size: 11px; color: var(--celadon); margin-top: 10px; font-weight: 600; }
.wl-foot { font-size: 10.5px; color: var(--faint); text-align: center; line-height: 1.8; }
@media (max-width: 1000px) {
  .wl-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wl-hero { padding: 28px 24px; }
}
</style>
