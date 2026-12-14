/*
 * 农业数据服务 · 界面原型（Mock）
 * 纯静态渲染，无框架依赖。
 */
'use strict';

(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const fmt = (n) => Number(n).toLocaleString('en-US');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const PAGE_META = {
    overview: '数据总览',
    trials: '试验管理',
    trial: '试验详情',
    weather: '气象与环境',
    soil: '土壤数据',
    geo: '地理与影像',
    germplasm: '种质资源'
  };

  const state = {
    page: 'overview',
    trial: 0,
    trialOpen: true,
    trialQuery: '',
    trialFilter: 'all',
    contextTrial: null,
    layer: 'leafRoll',
    detailDate: 9,
    playTimer: null,
    selectedPlot: 'P07',
    orthoScale: 1,
    orthoX: 0,
    orthoY: 0,
    weatherMonth: 'all',
    geoTab: 'eco',
    soilFilter: 'all',
    germCrop: 'all',
    germQuery: '',
    selectedGerm: null
  };

  /* ══════════════════════ 通用小组件 ══════════════════════ */

  function cropTag(crop) {
    const c = CROP[crop] || { cn: crop, color: '#5c6370', bg: '#efe8da' };
    return `<span class="tag" style="background:${c.bg};color:${c.color}">${c.cn}</span>`;
  }

  function lerpColor(a, b, t) {
    const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
    const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
    const p = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
    return '#' + p.map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  function plotColor(value, traitKey) {
    if (traitKey === 'leafRoll') {
      const t = Math.min(1, Math.max(0, (value - 4) / 5));
      return t < 0.5 ? lerpColor('#e5f0e3', '#d9cfae', t * 2) : lerpColor('#d9cfae', '#d4a373', (t - 0.5) * 2);
    }
    if (traitKey === 'ndvi') {
      const t = Math.min(1, Math.max(0, (value - 0.6) / 0.3));
      return lerpColor('#e9e3c8', '#3f6b34', t);
    }
    if (traitKey === 'water') {
      const t = Math.min(1, Math.max(0, (value - 45) / 30));
      return lerpColor('#e3eef5', '#6f8fb0', t);
    }
    const t = Math.min(1, Math.max(0, (value - 110) / 130));
    return lerpColor('#e5f0e3', '#6fa37a', t);
  }

  function sparkline(values, color) {
    const w = 92, h = 30;
    const min = Math.min(...values), max = Math.max(...values);
    const span = max - min || 1;
    const pts = values.map((v, i) => [4 + i * (w - 8) / (values.length - 1), h - 5 - ((v - min) / span) * (h - 12)]);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
      <path d="${d} L${w - 4} ${h - 2} L4 ${h - 2} Z" fill="${color}" opacity=".12"/>
      <path d="${d}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round"/>
      <circle cx="${pts[pts.length - 1][0].toFixed(1)}" cy="${pts[pts.length - 1][1].toFixed(1)}" r="2.2" fill="${color}"/>
    </svg>`;
  }

  function lineChart(opts) {
    const W = 760, H = opts.height || 240;
    const L = 46, R = 16, T = 14, B = 26;
    const labels = opts.labels;
    const series = opts.series;
    const vals = series.reduce((a, s) => a.concat(s.data), []);
    let min = opts.yMin != null ? opts.yMin : Math.min(...vals);
    let max = opts.yMax != null ? opts.yMax : Math.max(...vals);
    if (opts.yMin == null) min -= (max - min) * 0.12 || 1;
    if (opts.yMax == null) max += (max - min) * 0.12 || 1;
    const iw = W - L - R, ih = H - T - B;
    const x = (i) => L + (labels.length === 1 ? iw / 2 : i * iw / (labels.length - 1));
    const y = (v) => T + ih - ((v - min) / (max - min || 1)) * ih;
    const dec = opts.decimals != null ? opts.decimals : ((max - min) >= 20 ? 0 : 1);

    let g = '';
    for (let i = 0; i <= 4; i++) {
      const v = min + (max - min) * i / 4;
      const yy = y(v);
      g += `<line class="chart-grid" x1="${L}" y1="${yy.toFixed(1)}" x2="${W - R}" y2="${yy.toFixed(1)}"/>`;
      g += `<text class="chart-axis" x="${L - 7}" y="${(yy + 3).toFixed(1)}" text-anchor="end">${v.toFixed(dec)}</text>`;
    }
    const step = Math.max(1, Math.ceil(labels.length / 9));
    labels.forEach((lb, i) => {
      if (i % step === 0 || i === labels.length - 1) {
        g += `<text class="chart-axis" x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(lb)}</text>`;
      }
    });
    if (opts.unit) {
      g += `<text class="chart-tip" x="${L}" y="${T - 2}" text-anchor="start">${esc(opts.unit)}</text>`;
    }

    let paths = '';
    series.forEach((s) => {
      const d = s.data.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
      if (s.area) {
        paths += `<path d="${d} L${x(s.data.length - 1).toFixed(1)} ${T + ih} L${x(0).toFixed(1)} ${T + ih} Z" fill="${s.color}" opacity=".10"/>`;
      }
      paths += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2}"
        ${s.dash ? 'stroke-dasharray="4 4"' : ''} stroke-linecap="round" stroke-linejoin="round"/>`;
      if (s.dots) {
        s.data.forEach((v, i) => {
          paths += `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="2.4" fill="#fff" stroke="${s.color}" stroke-width="1.6"><title>${esc(labels[i])} · ${esc(s.name)} ${v}</title></circle>`;
        });
      }
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${g}${paths}</svg>`;
  }

  function barChart(opts) {
    const W = 760, H = opts.height || 170;
    const L = 46, R = 16, T = 12, B = 24;
    const labels = opts.labels, data = opts.data, color = opts.color;
    const max = Math.max.apply(null, data.concat([1]));
    const iw = W - L - R, ih = H - T - B;
    const bw = Math.max(2, (iw / data.length) * 0.62);
    let g = '';
    const dec = max >= 20 ? 0 : 1;
    for (let i = 0; i <= 3; i++) {
      const v = max * i / 3;
      const yy = T + ih - (v / max) * ih;
      g += `<line class="chart-grid" x1="${L}" y1="${yy.toFixed(1)}" x2="${W - R}" y2="${yy.toFixed(1)}"/>`;
      g += `<text class="chart-axis" x="${L - 7}" y="${(yy + 3).toFixed(1)}" text-anchor="end">${v.toFixed(dec)}</text>`;
    }
    const step = Math.max(1, Math.ceil(labels.length / 9));
    data.forEach((v, i) => {
      const x = L + (i + 0.5) * iw / data.length - bw / 2;
      const h = Math.max(0, (v / max) * ih);
      g += `<rect x="${x.toFixed(1)}" y="${(T + ih - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2"
        fill="${color}" opacity="${v > 0 ? 0.82 : 0.18}"><title>${esc(labels[i])}：${v}</title></rect>`;
      if (i % step === 0 || i === data.length - 1) {
        g += `<text class="chart-axis" x="${(x + bw / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(labels[i])}</text>`;
      }
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`;
  }

  function donut(items) {
    const colors = ['#6fa37a', '#b5d1b5', '#d4a373', '#c9bda3', '#8fa3b8', '#e2dac9'];
    let acc = 0;
    const stops = items.map((it, i) => {
      const start = acc;
      acc += it.pct;
      return `${colors[i % colors.length]} ${start.toFixed(1)}% ${acc.toFixed(1)}%`;
    }).join(', ');
    return { grad: `conic-gradient(${stops})`, colors };
  }

  /* 中国范围示意底图：仅经纬度框架 + 试验基地点位，不做真实地图投影 */
  function schematicMap() {
    const W = 760, H = 230, L = 46, R = 16, T = 14, B = 26;
    const lonMin = 73, lonMax = 136, latMin = 17, latMax = 54;
    const x = (lon) => L + ((lon - lonMin) / (lonMax - lonMin)) * (W - L - R);
    const y = (lat) => T + ((latMax - lat) / (latMax - latMin)) * (H - T - B);
    let g = '';
    for (let lon = 80; lon <= 130; lon += 10) {
      g += `<line class="chart-grid" x1="${x(lon).toFixed(1)}" y1="${T}" x2="${x(lon).toFixed(1)}" y2="${H - B}"/>`;
      g += `<text class="chart-axis" x="${x(lon).toFixed(1)}" y="${H - 9}" text-anchor="middle">${lon}°E</text>`;
    }
    for (let lat = 20; lat <= 50; lat += 10) {
      g += `<line class="chart-grid" x1="${L}" y1="${y(lat).toFixed(1)}" x2="${W - R}" y2="${y(lat).toFixed(1)}"/>`;
      g += `<text class="chart-axis" x="${L - 7}" y="${(y(lat) + 3).toFixed(1)}" text-anchor="end">${lat}°N</text>`;
    }
    const sites = [
      { name: '武汉水稻抗旱试验基地', lon: 114.353, lat: 30.469, color: '#6fa37a' },
      { name: '东北农业大学阿城基地', lon: 126.643, lat: 45.757, color: '#c99a62' }
    ];
    g += `<rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="none" stroke="#e2dac9" rx="6"/>`;
    sites.forEach((s) => {
      const px = x(s.lon), py = y(s.lat);
      const rightHalf = px > W * 0.7;
      const tx = rightHalf ? px - 12 : px + 12;
      g += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5" fill="${s.color}" opacity=".9"/>`;
      g += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="10" fill="${s.color}" opacity=".16"/>`;
      g += `<text x="${tx.toFixed(1)}" y="${(py + 3).toFixed(1)}" font-size="10" fill="#5c6370"
        text-anchor="${rightHalf ? 'end' : 'start'}">${s.name}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`;
  }

  function legend(series) {
    return `<div class="legend">${series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>`;
  }

  /* ══════════════════════ 页面：数据总览 ══════════════════════ */

  function pageOverview() {
    const daily = MOCK.weather.daily;
    const last30 = daily.slice(-30);
    const labels = last30.map((d) => d.date.slice(5));
    const tempSeries = [
      { name: '最高温', color: '#d4a373', data: last30.map((d) => d.t_max) },
      { name: '平均温', color: '#88b893', data: last30.map((d) => d.t_mean), width: 2.4, area: true },
      { name: '最低温', color: '#8fa3b8', data: last30.map((d) => d.t_min), dash: true }
    ];
    const soilItems = [
      { name: '黄褐土', pct: 46 },
      { name: '水稻土', pct: 24 },
      { name: '潮土', pct: 17 },
      { name: '砂姜黑土', pct: 8 },
      { name: '其他', pct: 5 }
    ];
    const dn = donut(soilItems);

    const kpis = [
      { label: '试验 / Trials', value: '3', note: '2 个项目 · 1 个已完成', spark: [1, 1, 2, 2, 2, 3, 3, 3, 3], color: '#88b893' },
      { label: '观测单元 / Plots', value: '51', note: '3 个区组 · 每区组 17 小区', spark: [0, 20, 30, 30, 40, 45, 51, 51, 51], color: '#6f8fb0' },
      { label: '观测记录 / Observations', value: fmt(17850), note: '卷叶评分 · 生物量 · 含水量', spark: [800, 2200, 4800, 7200, 9900, 12300, 14800, 16600, 17850], color: '#c99a62' },
      { label: '种质资源 / Germplasm', value: fmt(214453), note: '6 类作物 · 国家级种质库', spark: [120000, 128000, 142000, 158000, 170000, 186000, 198000, 207000, 214453], color: '#b89a63' }
    ];

    const trialRows = MOCK.trials.map((t, i) => `
      <tr class="clickable" data-trial="${i}">
        <td><b>${esc(t.name)}</b></td>
        <td>${cropTag(t.crop)}</td>
        <td class="num">${t.start} → ${t.end}</td>
        <td>${esc(t.location)}</td>
        <td class="num">${t.plotCount || '—'}</td>
        <td><span class="status ${t.statusType}">${t.status}</span></td>
      </tr>`).join('');

    const zones = MOCK.geo.ecoZones.slice(0, 4).map((z) => `
      <span class="chip celadon" title="${esc(z.desc)}">${esc(z.name)}</span>`).join('');

    return `
    <div class="page">
      <div class="hero">
        <div>
          <h1>农业科研数据总览</h1>
          <p>作物试验、气象、土壤、种质与遥感影像的统一数据视图 · 界面原型</p>
        </div>
        <div class="hero-actions">
          <button class="btn primary" onclick="location.reload()">刷新数据</button>
        </div>
      </div>

      <div class="notice">
        <span class="notice-ico">🌿</span>
        <div><b>这是界面原型，不是线上功能。</b>数据为本地 Mock 抽样，未写入任何数据库，也未改动现有 <span class="mono">src/</span>。</div>
      </div>

      <div class="grid kpi-grid">
        ${kpis.map((k) => `
          <div class="card kpi">
            <div class="kpi-label">${k.label}</div>
            <div class="kpi-value">${k.value}</div>
            <div class="kpi-foot">
              <span class="kpi-note">${k.note}</span>
              <div class="kpi-spark">${sparkline(k.spark, k.color)}</div>
            </div>
          </div>`).join('')}
      </div>

      <div class="grid grid-3">
        <div class="card">
          <div class="card-head">
            <span class="card-title">生长季气温走势</span>
            <span class="card-sub">近 30 天 · 武汉试验基地</span>
            <span class="spacer"></span>
            
          </div>
          ${lineChart({ labels, series: tempSeries, height: 235, yMin: 15, yMax: 42, unit: '°C' })}
          <div style="margin-top:8px">${legend(tempSeries)}</div>
        </div>

        <div class="card">
          <div class="card-head">
            <span class="card-title">土壤类型构成</span>
            <span class="spacer"></span>
            
          </div>
          <div class="donut-row">
            <div class="donut" style="background:${dn.grad}">
              <div class="donut-center"><b>237</b><span>土类 / 亚类</span></div>
            </div>
            <div class="donut-legend">
              ${soilItems.map((it, i) => `
                <div class="row"><i style="background:${dn.colors[i]}"></i>${it.name}<span class="pct">${it.pct}%</span></div>`).join('')}
            </div>
          </div>
          <div style="margin-top:12px;font-size:10.5px;color:var(--ink-faint);line-height:1.6">
            以全国土壤类型分布面积聚合展示；试验地块 P01–P51 中 46 个为黄褐土、5 个为水稻土。
          </div>
        </div>
      </div>

      <div class="grid grid-3">
        <div class="card">
          <div class="card-head">
            <span class="card-title">试验清单</span>
            <span class="card-sub">3 条 · 点击进入观测</span>
            <span class="spacer"></span>
            
          </div>
          <div class="table-wrap">
            <table class="data">
              <thead><tr><th>试验</th><th>作物</th><th>周期</th><th>地点</th><th>小区</th><th>状态</th></tr></thead>
              <tbody>${trialRows}</tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <span class="card-title">生态区覆盖</span>
            <span class="spacer"></span>
            
          </div>
          <div class="chips" style="margin-bottom:10px">${zones}</div>
          <div style="font-size:11.5px;color:var(--ink-muted);line-height:1.7">
            共 7 个农业生态区，主导作物包括水稻、大豆、玉米、小麦、油菜与棉花；试验区位于
            <b style="color:#3f6448">长江中下游区（MLRY）</b>，主导作物水稻 / 油菜 / 小麦。
          </div>
          <div class="stat-row" style="margin-top:12px;grid-template-columns:repeat(2,minmax(0,1fr))">
            <div class="stat"><div class="s-label">行政区节点</div><div class="s-value">3,244</div></div>
            <div class="stat"><div class="s-label">参考图层</div><div class="s-value">67</div></div>
          </div>
        </div>
      </div>

      <div class="foot-note">原型内所有数值均为 Mock / 抽样，禁止作为科研结论使用。</div>
    </div>`;
  }

  /* ══════════════════════ 页面：试验管理 ══════════════════════ */

  function filteredTrials() {
    const q = state.trialQuery.trim().toLowerCase();
    return MOCK.trials
      .map((t, i) => ({ t, i }))
      .filter(({ t }) =>
        (state.trialFilter === 'all' || t.statusType === state.trialFilter) &&
        (!q || (t.name + t.short + t.location + t.desc).toLowerCase().includes(q)));
  }

  function trialListHTML() {
    const items = filteredTrials();
    if (!items.length) {
      return `<div class="empty" style="padding:30px 16px">
        <div class="e-ico">🔍</div>
        <h4>没有匹配的试验</h4>
        <p>试试更换关键词，或切换到「全部」状态。</p>
      </div>`;
    }
    return items.map(({ t, i }) => {
      const open = state.trialOpen && i === state.trial;
      return `
      <div class="trial-card ${open ? 'expanded' : ''}">
        <div class="trial-card-head" data-trial-toggle="${i}">
          <div class="tc-main">
            <div class="tc-title">${esc(t.name)}</div>
            <div class="t-meta">
              ${cropTag(t.crop)}
              <span class="mono">${t.start} → ${t.end}</span>
              <span class="status ${t.statusType}">${t.status}</span>
              <span class="tag">${t.plotCount ? t.plotCount + ' 小区' : '待接入'}</span>
            </div>
          </div>
          <span class="tc-toggle">${open ? '收起 −' : '展开 +'}</span>
        </div>
        ${open ? `
        <div class="trial-body">
          <div class="detail-desc">${esc(t.desc)}</div>
          <div class="meta-grid">
            <div class="meta-cell"><div class="m-label">试验编号</div><div class="m-value mono">${t.short}</div></div>
            <div class="meta-cell"><div class="m-label">试验地点</div><div class="m-value">${esc(t.location)}</div></div>
            <div class="meta-cell"><div class="m-label">起止日期</div><div class="m-value mono">${t.start} → ${t.end}</div></div>
            <div class="meta-cell"><div class="m-label">季节 / 项目</div><div class="m-value">${t.seasons.join(', ')} · ${t.programId}</div></div>
            <div class="meta-cell"><div class="m-label">观测层级</div><div class="m-value">${t.levels.join(' › ')}</div></div>
            <div class="meta-cell"><div class="m-label">观测单元</div><div class="m-value">${t.plotCount || '—'} 个</div></div>
            <div class="meta-cell"><div class="m-label">影像日期</div><div class="m-value">${t.imageDates || '—'} 个</div></div>
            <div class="meta-cell"><div class="m-label">观测记录</div><div class="m-value">${t.obsCount ? fmt(t.obsCount) + ' 条' : '—'}</div></div>
          </div>
          <div class="trial-actions">
            ${t.plotCount
              ? `<button class="btn primary sm" data-open-trial="${i}">进入试验工作台 →</button>`
              : `<span class="tag earth">观测数据待接入</span>`}
            <span class="card-sub">工作台内含影像叠加、小区档案、热力图、性状趋势与时间轴</span>
          </div>
        </div>` : ''}
      </div>`;
    }).join('');
  }

  function pageTrials() {
    const filters = [
      { key: 'all', label: '全部' },
      { key: 'done', label: '观测完成' },
      { key: 'pending', label: '待接入' }
    ];
    return `
    <div class="page">
      <div class="hero">
        <div>
          <h1>试验管理</h1>
          <p>按名称、编号或地点检索试验；点击列表项展开简介与元数据，再进入工作台查看影像、小区与时间轴。</p>
        </div>
        <div class="hero-actions" style="align-items:center">
          <div class="search-box" style="min-width:240px">
            <input id="trial-search" placeholder="搜索试验名称 / 编号 / 地点" value="${esc(state.trialQuery)}" />
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div class="tabs">
            ${filters.map((f) => `<button class="tab ${state.trialFilter === f.key ? 'active' : ''}" data-trial-filter="${f.key}">${f.label}</button>`).join('')}
          </div>
          <span class="spacer"></span>
          <span class="card-sub"><b id="trial-count">${filteredTrials().length}</b> / ${MOCK.trials.length} 个试验</span>
          
        </div>
        <div class="trial-list" id="trial-list">${trialListHTML()}</div>
      </div>

      <div class="foot-note">卷叶评分为 RGB 模型预测，生物量 / 含水量为 2024 年实测训练的模型预测；2025 年无人工实测标签。</div>
    </div>`;
  }

  function updateTrialList() {
    const el = $('#trial-list');
    if (el) el.innerHTML = trialListHTML();
    const cnt = $('#trial-count');
    if (cnt) cnt.textContent = String(filteredTrials().length);
  }

  /* ══════════════════════ 页面：试验详情工作台 ══════════════════════ */

  const LAYERS = [
    { key: 'rgb', name: '真彩色', hint: '模拟正射底图' },
    { key: 'ndvi', name: 'NDVI', hint: '归一化植被指数' },
    { key: 'leafRoll', name: '卷叶评分', hint: 'RGB 模型预测 · 1–9' },
    { key: 'biomass', name: '总生物量', hint: '模型预测 · g/plot' },
    { key: 'water', name: '含水量', hint: '模型预测 · %' }
  ];

  const layerSpec = (key) => LAYERS.find((l) => l.key === key) || LAYERS[0];

  function plotIndex(p) {
    const n = Number(p.code.slice(1));
    return { row: Math.floor((n - 1) / 6), col: (n - 1) % 6 };
  }

  function orthoSVG(layer, idx) {
    const W = 900, H = 520;
    let g = '';
    g += `<defs><linearGradient id="orthoBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#e8edda"/><stop offset="1" stop-color="#d5dfc3"/>
    </linearGradient></defs>`;
    g += `<rect width="${W}" height="${H}" fill="url(#orthoBg)"/>`;
    g += `<rect x="20" y="16" width="${W - 40}" height="${H - 32}" rx="8" fill="#dde5ce" stroke="#c9d3b8"/>`;
    g += `<rect x="20" y="16" width="${W - 40}" height="8" fill="#b9cfd4" opacity=".7"/>`;
    g += `<rect x="20" y="${H - 24}" width="${W - 40}" height="8" fill="#b9cfd4" opacity=".7"/>`;
    for (let row = 0; row < 9; row++) {
      const yy = 40 + row * 50 + 46;
      g += `<line x1="54" y1="${yy}" x2="${W - 40}" y2="${yy + 6}" stroke="#c2cfb1" stroke-width="1.4" opacity=".8"/>`;
    }
    g += `<path d="M${W - 64} 22 L${W - 78} ${H - 22}" stroke="#cfd6c0" stroke-width="7" opacity=".55"/>`;
    for (let row = 0; row < 9; row++) {
      const yy = 40 + row * 50 + 20;
      g += `<text x="40" y="${yy}" text-anchor="middle" font-family="monospace" font-size="9" fill="#8a9480">${row + 1}</text>`;
    }

    /* 真彩色图层用固定的田块色板模拟正射影像，其余图层按当前日期的指标值着色 */
    const palette = ['#7f9d6d', '#86a574', '#78965f', '#8fab79', '#6e8c5b', '#93b07c'];
    MOCK.plots.forEach((p) => {
      const { row, col } = plotIndex(p);
      const x0 = 56 + col * 132 + row * 3;
      const y0 = 40 + row * 50;
      const w = 118, h = 36, shear = 5;
      const pts = `${x0},${y0} ${x0 + w},${y0 + shear} ${x0 + w},${y0 + h + shear} ${x0},${y0 + h}`;
      const fill = layer === 'rgb'
        ? palette[(row * 3 + col * 2) % palette.length]
        : plotColor(p.series[layer][idx], layer);
      const isSel = state.selectedPlot === p.code;
      g += `<polygon class="plot-shape${isSel ? ' sel' : ''}" data-plot="${p.code}" points="${pts}"
        fill="${fill}" stroke="${isSel ? '#1a1a2e' : 'rgba(255,255,255,.55)'}" stroke-width="${isSel ? 2.4 : 0.9}">
        <title>${p.code} · ${p.variety} · ${layerSpec(layer).name}</title></polygon>`;
      if (layer === 'rgb') {
        g += `<line x1="${x0 + 8}" y1="${y0 + 12}" x2="${x0 + w - 8}" y2="${y0 + 15}" stroke="#fff" stroke-width="2.2" opacity=".14"/>`;
        g += `<line x1="${x0 + 8}" y1="${y0 + 23}" x2="${x0 + w - 8}" y2="${y0 + 26}" stroke="#fff" stroke-width="1.6" opacity=".12"/>`;
      }
      g += `<text x="${x0 + w / 2}" y="${y0 + h / 2 + 4}" text-anchor="middle" font-family="monospace"
        font-size="8.5" fill="rgba(20,32,18,.62)" pointer-events="none">${p.code.slice(1)}</text>`;
    });
    return `<svg class="ortho-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="无人机正射影像与小区叠加">${g}</svg>`;
  }

  /* 影像缩放：滚轮 / 按钮缩放，缩放后可拖动平移；仅作用于图片层，标记与控件不动 */
  const ORTHO_MIN = 1, ORTHO_MAX = 5;

  function orthoApply() {
    const el = $('#ortho-svg');
    const wrap = $('.ortho');
    if (!el || !wrap) return;
    el.style.transform = `translate(${state.orthoX}px, ${state.orthoY}px) scale(${state.orthoScale})`;
    wrap.classList.toggle('zoomed', state.orthoScale > 1);
  }

  function orthoClampPan() {
    const wrap = $('.ortho');
    if (!wrap) return;
    const s = state.orthoScale;
    if (s <= 1) { state.orthoX = 0; state.orthoY = 0; return; }
    const w = wrap.clientWidth, h = wrap.clientHeight;
    state.orthoX = Math.min(0, Math.max(w - w * s, state.orthoX));
    state.orthoY = Math.min(0, Math.max(h - h * s, state.orthoY));
  }

  function orthoZoom(factor, cx, cy) {
    const wrap = $('.ortho');
    if (!wrap) return;
    const from = state.orthoScale;
    const to = Math.min(ORTHO_MAX, Math.max(ORTHO_MIN, from * factor));
    if (to === from) return;
    const rect = wrap.getBoundingClientRect();
    /* 以指针位置（默认视口中心）为锚点缩放 */
    const px = cx == null ? rect.width / 2 : cx - rect.left;
    const py = cy == null ? rect.height / 2 : cy - rect.top;
    state.orthoX = px - (px - state.orthoX) * (to / from);
    state.orthoY = py - (py - state.orthoY) * (to / from);
    state.orthoScale = to;
    orthoClampPan();
    orthoApply();
  }

  function orthoReset() {
    state.orthoScale = 1;
    state.orthoX = 0;
    state.orthoY = 0;
    orthoApply();
  }

  function layerLegend(layer, idx) {    if (layer === 'rgb') {
      return `<div class="ortho-legend-note">模拟正射底图 · 接入无人机影像服务后替换为真实切片</div>`;
    }
    const vals = MOCK.plots.map((p) => p.series[layer][idx]);
    const min = Math.min.apply(null, vals);
    const max = Math.max.apply(null, vals);
    const dec = layer === 'ndvi' ? 2 : 1;
    const stops = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => plotColor(min + (max - min) * t, layer)).join(',');
    return `<div class="ortho-legend-bar" style="background:linear-gradient(90deg,${stops})"></div>
      <div class="ortho-legend-row"><span>${min.toFixed(dec)}</span><span>${layerSpec(layer).hint}</span><span>${max.toFixed(dec)}</span></div>`;
  }

  function inspectorHTML(p, idx) {
    if (!p) {
      return `<h4>小区档案</h4><div class="d-sub">点击影像中的任意小区查看</div>`;
    }
    const date = MOCK.trialDates[idx];
    const w = MOCK.weather.daily.find((d) => d.date === date);
    const delta = (key, dec) => {
      if (idx === 0) return `<span class="delta muted">首日</span>`;
      const d = p.series[key][idx] - p.series[key][idx - 1];
      const dir = d > 0 ? 'up' : d < 0 ? 'down' : '';
      const ico = d > 0 ? '▲' : d < 0 ? '▼' : '·';
      return `<span class="delta ${dir}">${ico} ${Math.abs(d).toFixed(dec)}</span>`;
    };
    const sparkKey = state.layer === 'rgb' ? 'leafRoll' : state.layer;
    const sparkMeta = MOCK.traitOptions.find((t) => t.key === sparkKey) || {};
    const sparkName = sparkKey === 'ndvi' ? 'NDVI' : (sparkMeta.name || '卷叶评分');
    return `
      <div class="ins-cols">
        <div>
          <div class="ins-head">
            <div><h4>${p.code}</h4>
              <div class="d-sub">block ${p.block} · 第 ${p.row} 行 / 第 ${p.col} 列 · ${p.areaSqm} m²</div></div>
            <span class="tag celadon">${p.variety}</span>
          </div>
          <div class="ins-sub">${p.varietyAcc} · ${p.soilClass}（${p.soilOrder}）</div>
        </div>
        <div class="ins-ind">
          <div class="ind-row"><span class="ind-name">卷叶评分</span><span class="ind-val">${p.series.leafRoll[idx]}<small>/ 9</small></span>${delta('leafRoll', 1)}</div>
          <div class="ind-row"><span class="ind-name">总生物量</span><span class="ind-val">${p.series.biomass[idx]}<small>g</small></span>${delta('biomass', 1)}</div>
          <div class="ind-row"><span class="ind-name">含水量</span><span class="ind-val">${p.series.water[idx]}<small>%</small></span>${delta('water', 1)}</div>
          <div class="ind-row"><span class="ind-name">NDVI</span><span class="ind-val">${p.series.ndvi[idx]}</span>${delta('ndvi', 2)}</div>
        </div>
        <div class="ins-side">
          <div class="ins-spark"><div class="ins-label">${sparkName} · 全生育期</div>${sparkline(p.series[sparkKey], sparkMeta.color || '#88b893')}</div>
          <div class="ins-weather">
            <div class="ins-label">当日气象 · ${date}</div>
            <div class="ins-w-row">
              <span>均温 <b>${w ? w.t_mean : '—'}°C</b></span>
              <span>降水 <b>${w ? w.precip : '—'} mm</b></span>
              <span>湿度 <b>${w ? w.rh_mean : '—'}%</b></span>
            </div>
          </div>
        </div>
      </div>`;
  }

  function updatePlayBtn() {
    const b = $('#tl-play');
    if (!b) return;
    b.classList.toggle('playing', !!state.playTimer);
    b.textContent = state.playTimer ? '⏸ 暂停' : '▶ 播放';
  }

  function stopPlay() {
    if (state.playTimer) {
      clearInterval(state.playTimer);
      state.playTimer = null;
    }
    updatePlayBtn();
  }

  function togglePlay() {
    if (state.playTimer) { stopPlay(); return; }
    state.playTimer = setInterval(() => {
      state.detailDate = (state.detailDate + 1) % MOCK.trialDates.length;
      updateTrialDynamic();
    }, 900);
    updatePlayBtn();
  }

  function updateTrialDynamic() {
    const idx = state.detailDate;
    const date = MOCK.trialDates[idx];
    const layer = state.layer;
    const svgEl = $('#ortho-svg');
    if (svgEl) svgEl.innerHTML = orthoSVG(layer, idx);
    const leg = $('#ortho-legend');
    if (leg) leg.innerHTML = layerLegend(layer, idx);
    const ins = $('#trial-inspector');
    if (ins) ins.innerHTML = inspectorHTML(MOCK.plots.find((p) => p.code === state.selectedPlot), idx);
    const stamp = $('#ortho-stamp');
    if (stamp) stamp.textContent = date + ' · ' + layerSpec(layer).name;
    const dl = $('#tl-date');
    if (dl) dl.textContent = date;
    const tw = $('#tl-weather');
    const w = MOCK.weather.daily.find((d) => d.date === date);
    if (tw && w) tw.innerHTML = `均温 <b>${w.t_mean}°C</b> · 降水 <b>${w.precip} mm</b> · 湿度 <b>${w.rh_mean}%</b>`;
    const range = $('#tl-range');
    if (range) {
      range.value = String(idx);
      range.style.setProperty('--pct', (idx / (MOCK.trialDates.length - 1) * 100) + '%');
    }
    $$('[data-date-idx]').forEach((el) => el.classList.toggle('active', Number(el.dataset.dateIdx) === idx));
    $$('[data-layer]').forEach((el) => el.classList.toggle('active', el.dataset.layer === layer));
  }

  function pageTrialDetail() {
    const trial = MOCK.trials[state.trial];
    if (!trial.plotCount || !MOCK.plots.length) {
      return `
      <div class="page">
        <div class="ws-head">
          <div>
            <button class="btn sm" data-back>← 返回试验管理</button>
            <h1 class="ws-title">${esc(trial.name)}</h1>
            <div class="ws-meta">${cropTag(trial.crop)}<span class="tag">${trial.short}</span><span class="status ${trial.statusType}">${trial.status}</span></div>
          </div>
        </div>
        <div class="empty">
          <div class="e-ico">🛰</div>
          <h4>该试验暂无观测 / 影像数据</h4>
          <p>待观测数据与无人机影像服务接入后，<br>工作台将自动呈现影像叠加、小区档案与时间轴。</p>
        </div>
      </div>`;
    }

    /* 进入工作台时复位影像缩放 */
    state.orthoScale = 1;
    state.orthoX = 0;
    state.orthoY = 0;

    const idx = state.detailDate;
    const date = MOCK.trialDates[idx];
    const sel = MOCK.plots.find((p) => p.code === state.selectedPlot) || MOCK.plots[0];
    state.selectedPlot = sel.code;

    const layerTabs = LAYERS.map((l) =>
      `<button class="layer-tab ${l.key === state.layer ? 'active' : ''}" data-layer="${l.key}">${l.name}</button>`).join('');
    const dateChips = MOCK.trialDates.map((d, i) =>
      `<button class="date-chip ${i === idx ? 'active' : ''}" data-date-idx="${i}"><span class="dc-dot"></span>${d.slice(5)}</button>`).join('');

    const w = MOCK.weather.daily.find((d) => d.date === date) || {};
    const tlWeather = `均温 <b>${w.t_mean}°C</b> · 降水 <b>${w.precip} mm</b> · 湿度 <b>${w.rh_mean}%</b>`;

    const units = {
      'Leaf rolling score': 'score 1–9',
      'Total biomass': 'g / plot',
      'Plant water content': '%',
      'Plant height': 'cm',
      'SPAD value': 'SPAD',
      'Grain yield': 'g / plot'
    };
    const varRows = MOCK.variables.map((v) => `
      <tr>
        <td>${v.cn}</td>
        <td class="mono">${v.name}</td>
        <td class="mono">${v.ontology}</td>
        <td>${units[v.name] || '—'}</td>
      </tr>`).join('');

    const assets = [
      { name: '无人机正射影像（RGB）', count: '10 个日期', state: 'Mock', tag: 'earth' },
      { name: '多光谱 / NDVI 图层', count: '10 个日期', state: 'Mock', tag: 'earth' },
      { name: '小区边界', count: '51 个多边形', state: '已关联', tag: 'celadon' },
      { name: '小区观测记录', count: '17,850 条', state: '已接入', tag: 'celadon' },
      { name: '性状变量', count: '6 项', state: '已接入', tag: 'celadon' },
      { name: '种质 / 品种', count: '4 个品种', state: '待补字段', tag: 'earth' },
      { name: '气象日值', count: '122 天', state: '已接入', tag: 'celadon' },
      { name: '土壤类型', count: '51 个小区', state: '已接入', tag: 'celadon' }
    ];
    const assetRows = assets.map((a) => `
      <tr>
        <td>${a.name}</td>
        <td class="mono">${a.count}</td>
        <td><span class="tag ${a.tag}">${a.state}</span></td>
      </tr>`).join('');

    const periodDaily = MOCK.weather.daily.filter((d) => d.date >= trial.start && d.date <= trial.end);
    const periodDays = periodDaily.length;
    const periodAvgT = periodDays ? (periodDaily.reduce((a, d) => a + d.t_mean, 0) / periodDays).toFixed(1) : '—';
    const periodRain = periodDays ? periodDaily.reduce((a, d) => a + d.precip, 0).toFixed(0) : '—';
    const soilCounts = MOCK.plots.reduce((m, p) => { m[p.soilClass] = (m[p.soilClass] || 0) + 1; return m; }, {});
    const soilText = Object.keys(soilCounts).map((k) => k + ' ' + soilCounts[k]).join(' · ');
    const varieties = [];
    MOCK.plots.forEach((p) => { if (varieties.indexOf(p.variety) < 0) varieties.push(p.variety); });
    const trialStac = MOCK.geo.stac.filter((s) => s.from <= trial.end && s.to >= trial.start);
    const trialZone = MOCK.geo.ecoZones.find((z) => z.code === trial.ecoZone);

    return `
    <div class="page">
      <div class="ws-head">
        <div>
          <button class="btn sm" data-back>← 返回试验管理</button>
          <h1 class="ws-title">${esc(trial.name)}</h1>
          <div class="ws-meta">
            ${cropTag(trial.crop)}
            <span class="tag">${trial.short}</span>
            <span class="tag">${esc(trial.location)}</span>
            <span class="status ${trial.statusType}">${trial.status}</span>
          </div>
        </div>
        <div class="ws-range mono">${trial.start} → ${trial.end}</div>
      </div>

      <div class="stat-row ws-stats">
        <div class="stat"><div class="s-label">观测单元</div><div class="s-value">${MOCK.plots.length}<small> plot</small></div></div>
        <div class="stat"><div class="s-label">关键影像日</div><div class="s-value">${MOCK.trialDates.length}<small> 天</small></div></div>
        <div class="stat"><div class="s-label">观测记录</div><div class="s-value">${fmt(trial.obsCount)}<small> 条</small></div></div>
        <div class="stat"><div class="s-label">可叠加指标</div><div class="s-value">4<small> 项</small></div></div>
      </div>

      <div class="ws-card">
        <div class="ws-toolbar">
          <div class="ws-toolbar-title">无人机正射影像 · 小区数据叠加</div>
          <div class="tabs layer-tabs">${layerTabs}</div>
          <span class="spacer"></span>
          
          
        </div>
        <div class="ortho-wrap">
          <div class="ortho">
            <div id="ortho-svg">${orthoSVG(state.layer, idx)}</div>
            <div class="ortho-zoom">
              <button type="button" class="oz-btn" data-zoom="in" title="放大" aria-label="放大">＋</button>
              <button type="button" class="oz-btn" data-zoom="out" title="缩小" aria-label="缩小">－</button>
              <button type="button" class="oz-btn" data-zoom="reset" title="复位" aria-label="复位">⟲</button>
            </div>
            <div class="ortho-stamp" id="ortho-stamp">${date} · ${layerSpec(state.layer).name}</div>
            <div class="ortho-compass">N</div>
            <div class="ortho-scale"><span></span>20 m</div>
          </div>
          <div class="ortho-foot">
            <div class="ortho-legend" id="ortho-legend">${layerLegend(state.layer, idx)}</div>
            <div class="ortho-hint">滚轮缩放、拖动平移影像；点击任意小区查看档案；拖动下方时间轴，查看同一地块指标随生育期的变化。</div>
          </div>
        </div>
        <div class="timeline">
          <div class="tl-head">
            <button class="tl-play" id="tl-play">▶ 播放</button>
            <div><span class="tl-label">观测日</span><span class="tl-date mono" id="tl-date">${date}</span></div>
            <div class="tl-weather" id="tl-weather">${tlWeather}</div>
            <span class="spacer"></span>
            <span class="card-sub">${MOCK.trialDates.length} 个关键日期 · 影像与观测同步</span>
          </div>
          <input type="range" id="tl-range" min="0" max="${MOCK.trialDates.length - 1}" step="1"
            value="${idx}" style="--pct:${(idx / (MOCK.trialDates.length - 1) * 100)}%" />
          <div class="date-chips">${dateChips}</div>
        </div>
        <section class="inspector" id="trial-inspector">${inspectorHTML(sel, idx)}</section>
      </div>

      <div class="related-grid">
        <div class="related-card">
          <div class="rel-head"><span class="rel-title">气象</span></div>
          <div class="rel-value">${periodDays}<small> 天</small></div>
          <div class="rel-note">试验期均温 ${periodAvgT}°C · 累计降水 ${periodRain} mm</div>
          <button class="btn sm" data-related="weather">查看气象数据 →</button>
        </div>
        <div class="related-card">
          <div class="rel-head"><span class="rel-title">土壤</span></div>
          <div class="rel-value">${MOCK.plots.length}<small> 小区</small></div>
          <div class="rel-note">${soilText}</div>
          <button class="btn sm" data-related="soil">查看土壤数据 →</button>
        </div>
        <div class="related-card">
          <div class="rel-head"><span class="rel-title">种质资源</span></div>
          <div class="rel-value">${varieties.length}<small> 个品种</small></div>
          <div class="rel-note">${varieties.join(' / ')}</div>
          <button class="btn sm" data-related="germplasm">查看种质资源 →</button>
        </div>
        <div class="related-card">
          <div class="rel-head"><span class="rel-title">地理与影像</span></div>
          <div class="rel-value">${trialStac.length}<small> 项 STAC</small></div>
          <div class="rel-note">${esc(trial.location)}${trialZone ? ' · ' + trialZone.name : ''}</div>
          <button class="btn sm" data-related="geo">查看地理影像 →</button>
        </div>
      </div>

      <div class="grid grid-2">
        <div class="card">
          <div class="card-head"><span class="card-title">指标目录</span><span class="spacer"></span></div>
          <div class="table-wrap">
            <table class="data">
              <thead><tr><th>指标</th><th>变量名</th><th>Ontology</th><th>单位</th></tr></thead>
              <tbody>${varRows}</tbody>
            </table>
          </div>
        </div>
        <div class="card">
          <div class="card-head"><span class="card-title">试验内容资产</span><span class="spacer"></span></div>
          <div class="table-wrap">
            <table class="data">
              <thead><tr><th>内容</th><th>数量</th><th>状态</th></tr></thead>
              <tbody>${assetRows}</tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="foot-note">无人机影像与小区边界为 Mock 占位；品种 / 小区关联需后端在 observation unit 扩展字段中补充。</div>
    </div>`;
  }

  /* 关联数据上下文条：从试验工作台跳转到其他数据页时显示 */
  function contextBanner(extra) {
    if (state.contextTrial == null) return '';
    const t = MOCK.trials[state.contextTrial];
    return `<div class="notice context-bar">
      <span class="notice-ico">🔗</span>
      <div>当前查看 <b>${esc(t.name)}</b> 的关联数据${extra ? ' · ' + extra : ''}</div>
      <span class="spacer"></span>
      <button class="btn sm" data-back-workspace>返回工作台</button>
      <button class="btn sm" data-clear-context>清除关联</button>
    </div>`;
  }

  /* ══════════════════════ 页面：气象与环境 ══════════════════════ */

  function pageWeather() {
    const all = MOCK.weather.daily;
    const months = [
      { key: 'all', label: '全季' },
      { key: '06', label: '6 月' },
      { key: '07', label: '7 月' },
      { key: '08', label: '8 月' },
      { key: '09', label: '9 月' }
    ];
    const ctx = state.contextTrial != null ? MOCK.trials[state.contextTrial] : null;
    let data = state.weatherMonth === 'all' ? all : all.filter((d) => d.date.slice(5, 7) === state.weatherMonth);
    if (ctx) {
      const inTrial = data.filter((d) => d.date >= ctx.start && d.date <= ctx.end);
      if (inTrial.length) data = inTrial;
    }
    const labels = data.map((d) => d.date.slice(5));

    const avgT = data.reduce((a, d) => a + d.t_mean, 0) / (data.length || 1);
    const sumP = data.reduce((a, d) => a + d.precip, 0);
    const hotDays = data.filter((d) => d.t_max >= 35).length;
    const avgRh = data.reduce((a, d) => a + d.rh_mean, 0) / (data.length || 1);
    const maxRain = data.reduce((m, d) => Math.max(m, d.precip), 0);

    const tempSeries = [
      { name: '最高温', color: '#d4a373', data: data.map((d) => d.t_max) },
      { name: '平均温', color: '#88b893', data: data.map((d) => d.t_mean), area: true, width: 2.4 },
      { name: '最低温', color: '#8fa3b8', data: data.map((d) => d.t_min), dash: true }
    ];

    const varGroups = [
      { name: '温度', vars: ['t_max', 't_min', 't_mean', 't_day_mean', 't_night_mean', 'dewpoint'] },
      { name: '土壤水分 / 温度', vars: ['swvl1', 'swvl2', 'swvl3', 'swvl4', 'stl1', 'stl2', 'stl3', 'stl4'] },
      { name: '降水 / 积雪', vars: ['precip', 'precip_rain', 'precip_solid', 'precip_duration', 'snow_thickness', 'snow_lwe', 'tp'] },
      { name: '湿度 / 水汽', vars: ['rh_max', 'rh_min', 'rh_06h', 'rh_09h', 'rh_12h', 'rh_15h', 'rh_18h', 'vapour_pressure'] },
      { name: '辐射 / 蒸散', vars: ['solar_rad', 'et0', 'pev'] },
      { name: '风 / 云', vars: ['wind_speed', 'cloud_cover'] }
    ].map((g) => `<div style="margin-bottom:9px">
        <div style="font-size:10.5px;color:var(--ink-faint);margin-bottom:5px">${g.name}</div>
        <div class="chips">${g.vars.map((v) => `<span class="chip">${v}</span>`).join('')}</div>
      </div>`).join('');

    return `
    <div class="page">
      <div class="hero">
        <div>
          <h1>气象与环境</h1>
          <p>试验基地逐日气象序列与网格再分析变量；降雨、温度来自最近网格点，非本地气象站实测。</p>
        </div>
        <div class="tabs">
          ${months.map((m) => `<button class="tab ${state.weatherMonth === m.key ? 'active' : ''}" data-month="${m.key}">${m.label}</button>`).join('')}
        </div>
      </div>

      ${contextBanner(ctx ? '已按试验期 ' + ctx.start + ' → ' + ctx.end + ' 筛选' : '')}

      <div class="grid grid-3">
        <div class="card">
          <div class="card-head">
            <span class="card-title">逐日气温</span>
            <span class="card-sub">${data.length} 天</span>
            <span class="spacer"></span>
            
          </div>
          ${lineChart({ labels, series: tempSeries, height: 230, yMin: 15, yMax: 42, unit: '°C' })}
          <div style="margin-top:8px">${legend(tempSeries)}</div>
        </div>

        <div class="card">
          <div class="card-head">
            <span class="card-title">气象站</span>
            <span class="spacer"></span>
            
          </div>
          <dl class="kv" style="grid-template-columns:86px 1fr;font-size:11.5px">
            <dt>站点</dt><dd>${esc(MOCK.weather.station.name)}</dd>
            <dt>编号</dt><dd class="mono">${MOCK.weather.station.id.slice(0, 8)}…</dd>
            <dt>位置</dt><dd class="mono">${MOCK.weather.station.lat}°N, ${MOCK.weather.station.lon}°E</dd>
            <dt>海拔</dt><dd>${MOCK.weather.station.elevation} m</dd>
            <dt>来源</dt><dd><span class="tag earth">reanalysis</span></dd>
          </dl>
          <div class="notice" style="margin-top:12px;padding:9px 11px;font-size:10.5px;background:var(--rice);border-color:var(--border)">
            <span class="notice-ico" style="font-size:12px">ℹ</span>
            <div>${esc(MOCK.weather.station.note)}</div>
          </div>
        </div>
      </div>

      <div class="grid grid-3">
        <div class="card">
          <div class="card-head">
            <span class="card-title">逐日降水</span>
            <span class="card-sub">mm / day</span>
            <span class="spacer"></span>
            
          </div>
          ${barChart({ labels, data: data.map((d) => d.precip), height: 168, color: '#c99a62' })}
        </div>

        <div class="card">
          <div class="card-head">
            <span class="card-title">阶段汇总</span>
            <span class="card-sub">${state.weatherMonth === 'all' ? (ctx ? '试验期汇总' : '2025 生长季') : '2025-' + state.weatherMonth}</span>
            <span class="spacer"></span>
            
          </div>
          <div class="stat-row" style="grid-template-columns:repeat(2,minmax(0,1fr))">
            <div class="stat"><div class="s-label">平均气温</div><div class="s-value">${avgT.toFixed(1)}<small> °C</small></div></div>
            <div class="stat"><div class="s-label">累计降水</div><div class="s-value">${sumP.toFixed(0)}<small> mm</small></div></div>
            <div class="stat"><div class="s-label">≥35℃ 天数</div><div class="s-value">${hotDays}<small> 天</small></div></div>
            <div class="stat"><div class="s-label">平均相对湿度</div><div class="s-value">${avgRh.toFixed(0)}<small> %</small></div></div>
          </div>
          <div style="margin-top:10px;font-size:10.5px;color:var(--ink-faint);line-height:1.6">
            最大日降水 ${maxRain.toFixed(1)} mm；annual-summary 单次最多查询 2 个变量，支持 sum / mean / max 等聚合。
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <span class="card-title">网格变量目录</span>
          <span class="card-sub">grid/point-series · window-daily · annual-summary 支持变量</span>
          <span class="spacer"></span>
          
        </div>
        ${varGroups}
      </div>

      <div class="foot-note">气象数据为 ERA5 / Land 再分析汇总，最近网格点约 30.6°N、114.3°E；页面数值为 Mock。</div>
    </div>`;
  }

  /* ══════════════════════ 页面：土壤数据 ══════════════════════ */

  function pageSoil() {
    const ctxTrial = state.contextTrial != null ? MOCK.trials[state.contextTrial] : null;
    const rows = state.soilFilter === 'all'
      ? MOCK.plots
      : MOCK.plots.filter((p) => p.soilOrder === state.soilFilter);

    // 关联试验时，分类树只保留本试验涉及到的土纲
    const trialOrders = [];
    MOCK.plots.forEach((p) => { if (trialOrders.indexOf(p.soilOrder) < 0) trialOrders.push(p.soilOrder); });
    const orderSource = ctxTrial ? MOCK.soil.orders.filter((o) => trialOrders.indexOf(o.name) >= 0) : MOCK.soil.orders;

    const orderList = `
      <div class="soil-order ${state.soilFilter === 'all' ? 'active' : ''}" data-soil-order="all">
        <span>全部土纲</span><span class="cnt">${MOCK.plots.length}</span>
      </div>
      ${orderSource.map((o) => {
        const count = MOCK.plots.filter((p) => p.soilOrder === o.name).length;
        const active = state.soilFilter === o.name;
        return `<div class="soil-order ${active ? 'active' : ''}" data-soil-order="${o.name}">
          <span>${o.name}</span><span class="cnt">${count || ''}</span>
        </div>
        ${active ? `<div class="soil-groups">${o.groups.map((g) => `<span class="chip">${g}</span>`).join('')}</div>` : ''}`;
      }).join('')}`;

    const plotRows = rows.map((p) => `
      <tr>
        <td class="mono"><b>${p.code}</b></td>
        <td class="num">${p.lat}, ${p.lon}</td>
        <td>${p.soilClass}</td>
        <td>${p.soilGroup}</td>
        <td>${p.soilOrder}</td>
        <td><span class="tag celadon">是</span></td>
      </tr>`).join('');

    const dist = MOCK.soil.distribution;
    const propRows = MOCK.soil.properties.map((p) => `
      <tr>
        <td class="mono">${p.code}</td>
        <td>${p.cn}</td>
        <td class="num"><b>${p.value}</b> <span class="muted">${p.unit}</span></td>
        <td>${p.depth}</td>
      </tr>`).join('');

    const paddy = MOCK.plots.filter((p) => p.soilClass === '水稻土').length;
    const clsCounts = {};
    MOCK.plots.forEach((p) => { clsCounts[p.soilClass] = (clsCounts[p.soilClass] || 0) + 1; });

    return `
    <div class="page">
      <div class="hero">
        <div>
          <h1>土壤数据</h1>
          <p>全国土壤分类体系、试验小区土壤类型与网格化土壤属性（SOC、全氮、pH、容重等）。</p>
        </div>
      </div>

      ${contextBanner(state.contextTrial != null ? '本试验土壤：黄褐土 ' + (51 - paddy) + ' 个小区 · 水稻土 ' + paddy + ' 个小区' : '')}

      <div class="stat-row">
        <div class="stat"><div class="s-label">试验小区</div><div class="s-value">51<small> 个</small></div></div>
        <div class="stat"><div class="s-label">覆盖土纲</div><div class="s-value">2<small> 类</small></div></div>
        <div class="stat"><div class="s-label">黄褐土 / 水稻土</div><div class="s-value">${51 - paddy} / ${paddy}</div></div>
        <div class="stat"><div class="s-label">属性指标</div><div class="s-value">${MOCK.soil.properties.length}<small> 项</small></div></div>
      </div>

      <div class="split" style="grid-template-columns:250px minmax(0,1fr)">
        <div class="card" style="padding:14px">
          <div class="card-head" style="margin-bottom:8px">
            <span class="card-title" style="font-size:13px">土壤分类</span>
            <span class="spacer"></span>
            
          </div>
          <div class="soil-tree">${orderList}</div>
          <div style="margin-top:12px;font-size:10px;color:var(--ink-faint);line-height:1.6">
            点击土纲筛选右侧小区；全国共 237 个土类 / 亚类。
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <span class="card-title">试验小区土壤类型</span>
            <span class="card-sub">type-at-plots · ${rows.length} 条</span>
            <span class="spacer"></span>
            
          </div>
          <div class="table-wrap" style="max-height:388px">
            <table class="data">
              <thead><tr><th>小区</th><th>坐标</th><th>亚类</th><th>土属</th><th>土纲</th><th>is_soil</th></tr></thead>
              <tbody>${plotRows || '<tr><td colspan="6" class="muted" style="text-align:center;padding:24px">该土纲下暂无关联地块</td></tr>'}</tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="grid grid-3">
        ${ctxTrial ? `
        <div class="card">
          <div class="card-head">
            <span class="card-title">本试验土类构成</span>
            <span class="card-sub">${MOCK.plots.length} 个小区</span>
            <span class="spacer"></span>
            
          </div>
          ${barChart({ labels: Object.keys(clsCounts), data: Object.keys(clsCounts).map((k) => clsCounts[k]), height: 190, color: '#88b893' })}
          <div style="margin-top:8px;font-size:10.5px;color:var(--ink-faint)">
            ${Object.keys(clsCounts).map((k) => k + ' ' + clsCounts[k] + ' 个小区').join(' · ')}
          </div>
        </div>` : `
        <div class="card">
          <div class="card-head">
            <span class="card-title">土壤类型分布面积</span>
            <span class="card-sub">km² · 前 6 类</span>
            <span class="spacer"></span>
            
          </div>
          ${barChart({ labels: dist.map((d) => d.name), data: dist.map((d) => d.area), height: 190, color: '#88b893' })}
        </div>`}

        <div class="card">
          <div class="card-head">
            <span class="card-title">土壤属性</span>
            <span class="card-sub">试验地块采样点 · 0–15 cm</span>
            <span class="spacer"></span>
            
          </div>
          <div class="table-wrap" style="max-height:230px">
            <table class="data">
              <thead><tr><th>属性编码</th><th>指标</th><th>数值</th><th>深度</th></tr></thead>
              <tbody>${propRows}</tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="foot-note">土壤属性为空间插值网格数据（MultiPolygon），表中值取试验地块中心点所在网格，仅用于原型展示。</div>
    </div>`;
  }

  /* ══════════════════════ 页面：地理与影像 ══════════════════════ */

  function pageGeo() {
    const ctxTrial = state.contextTrial != null ? MOCK.trials[state.contextTrial] : null;
    // 关联试验时只展示该试验所在生态区 / 省份 / 作物区划 / 试验期重叠影像
    const ecoZones = ctxTrial ? MOCK.geo.ecoZones.filter((z) => z.code === ctxTrial.ecoZone) : MOCK.geo.ecoZones;
    const regions = ctxTrial ? MOCK.geo.regions.filter((r) => r.code === ctxTrial.provinceCode) : MOCK.geo.regions;
    const layers = ctxTrial ? MOCK.geo.layers.filter((l) => l.code.startsWith(ctxTrial.crop)) : MOCK.geo.layers;
    const stacItems = ctxTrial
      ? MOCK.geo.stac.filter((s) => s.from <= ctxTrial.end && s.to >= ctxTrial.start)
      : MOCK.geo.stac;
    const ctxZone = ctxTrial ? MOCK.geo.ecoZones.find((z) => z.code === ctxTrial.ecoZone) : null;
    const ctxRegion = ctxTrial ? MOCK.geo.regions.find((r) => r.code === ctxTrial.provinceCode) : null;
    const ctxDates = ctxTrial && ctxTrial.plotCount ? MOCK.trialDates : [];

    const tabs = [
      { key: 'eco', label: '生态区' },
      { key: 'regions', label: '行政区' },
      { key: 'layers', label: '参考图层' },
      { key: 'stac', label: 'STAC 影像' }
    ];
    const tabBar = `<div class="tabs">${tabs.map((t) => `<button class="tab ${state.geoTab === t.key ? 'active' : ''}" data-geo-tab="${t.key}">${t.label}</button>`).join('')}</div>`;

    let content = '';

    if (state.geoTab === 'eco') {
      content = `
        <div class="card">
          <div class="card-head">
            <span class="card-title">农业生态区</span>
            <span class="card-sub">${ctxTrial ? '本试验所在生态区' : ecoZones.length + ' 个区 · 主导作物来自 eco-zones'}</span>
            <span class="spacer"></span>
            
          </div>
          <div class="zone-grid">
            ${ecoZones.map((z) => `
              <div class="zone-card">
                <span class="zone-code">${z.code}</span>
                <div class="zone-name">${z.name}</div>
                <div class="zone-desc">${z.desc}</div>
                <div class="zone-crops">${z.crops.map(cropTag).join('')}</div>
              </div>`).join('')}
          </div>
        </div>`;
    } else if (state.geoTab === 'regions') {
      content = `
        <div class="card">
          <div class="card-head">
            <span class="card-title">行政区</span>
            <span class="card-sub">${ctxTrial ? '试验所在省份' : '省级节点 · includeGeometry=true'}</span>
            <span class="spacer"></span>
            
          </div>
          <div class="table-wrap">
            <table class="data">
              <thead><tr><th>名称</th><th>行政代码</th><th>级别</th><th>中心坐标</th><th>几何</th></tr></thead>
              <tbody>
                ${regions.map((r) => `
                  <tr>
                    <td><b>${r.name}</b></td>
                    <td class="mono">${r.code}</td>
                    <td>level ${r.level}</td>
                    <td class="num">${r.lat.toFixed(3)}, ${r.lon.toFixed(3)}</td>
                    <td><span class="tag blue">MultiPolygon</span></td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:10px;font-size:10.5px;color:var(--ink-faint)">
            ${ctxTrial ? '仅列出本试验所在省份；共 3,244 个行政区节点。' : '共 3,244 个行政区节点；几何按 simplify 参数简化，可用于专题底图叠加。'}
          </div>
        </div>`;
    } else if (state.geoTab === 'layers') {
      content = `
        <div class="card">
          <div class="card-head">
            <span class="card-title">作物种植区划参考图层</span>
            <span class="card-sub">${ctxTrial ? '与本试验作物相关' : '67 个图层'}</span>
            <span class="spacer"></span>
            
          </div>
          <div class="table-wrap">
            <table class="data">
              <thead><tr><th>图层</th><th>类别</th><th>区划名称</th><th>区划代码</th><th>数据年份</th><th>操作</th></tr></thead>
              <tbody>
                ${layers.map((l) => `
                  <tr>
                    <td><b>${l.name}</b><div class="muted mono" style="font-size:10px;margin-top:2px">${l.code}</div></td>
                    <td><span class="tag earth">${l.category}</span></td>
                    <td>${l.region}</td>
                    <td class="mono">${l.regionCode}</td>
                    <td class="num">${l.year}</td>
                    <td><button class="btn sm" disabled title="原型演示">查看要素</button></td>
                  </tr>`).join('') || '<tr><td colspan="6" class="muted" style="text-align:center;padding:24px">本试验作物暂无对应区划图层</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>`;
    } else {
      content = `
        <div class="card">
          <div class="card-head">
            <span class="card-title">STAC 影像条目</span>
            <span class="card-sub">${ctxTrial ? '与试验期重叠的条目' : 'AgERA5 气象网格 + Sentinel-2 L2A'}</span>
            <span class="spacer"></span>
            
          </div>
          <div class="table-wrap">
            <table class="data">
              <thead><tr><th>条目</th><th>集合</th><th>时间范围</th><th>变量 / 波段</th><th>分辨率</th><th>资产</th></tr></thead>
              <tbody>
                ${stacItems.map((s) => `
                  <tr>
                    <td><b class="mono">${s.id}</b></td>
                    <td><span class="tag ${s.collection === 'agera5' ? 'celadon' : 'blue'}">${s.collection}</span></td>
                    <td class="num">${s.from}${s.from === s.to ? '' : ' → ' + s.to}</td>
                    <td class="mono" style="font-size:10.5px">${s.vars}</td>
                    <td class="num">${s.res}</td>
                    <td class="mono muted" style="font-size:10px;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${s.asset}">${s.asset}</td>
                  </tr>`).join('') || '<tr><td colspan="6" class="muted" style="text-align:center;padding:24px">本试验期暂无可关联影像条目</td></tr>'}
              </tbody>
            </table>
          </div>
          <div style="margin-top:10px;font-size:10.5px;color:var(--ink-faint);line-height:1.6">
            AgERA5 为 0.1° 再分析网格（覆盖 18–53.9°N、73.1–135°E）；Sentinel-2 为 10 m 级影像，可按 bbox / 日期范围检索。
          </div>
        </div>`;
    }

    return `
    <div class="page">
      <div class="hero">
        <div>
          <h1>地理与影像</h1>
          <p>生态区、行政区、作物种植区划与 STAC 影像资产；后续可接入 OpenLayers 作为专题地图底图。</p>
        </div>
        ${tabBar}
      </div>
      ${contextBanner(ctxTrial ? '试验基地：' + ctxTrial.location + (ctxZone ? ' · ' + ctxZone.name : '') : '')}

      ${ctxTrial ? `
      <div class="card">
        <div class="card-head">
          <span class="card-title">本试验位置与影像</span>
          <span class="card-sub">${ctxTrial.start} → ${ctxTrial.end}</span>
          <span class="spacer"></span>
          
          
        </div>
        <div class="meta-grid" style="margin-top:0">
          <div class="meta-cell"><div class="m-label">试验基地</div><div class="m-value">${esc(ctxTrial.location)}</div></div>
          <div class="meta-cell"><div class="m-label">农业生态区</div><div class="m-value">${ctxZone ? ctxZone.name + '（' + ctxZone.code + '）' : '—'}</div></div>
          <div class="meta-cell"><div class="m-label">行政区</div><div class="m-value">${ctxRegion ? ctxRegion.name : '—'}</div></div>
          <div class="meta-cell"><div class="m-label">关键影像日</div><div class="m-value">${ctxDates.length ? ctxDates.length + ' 个日期' : '待接入'}</div></div>
        </div>
        ${ctxDates.length ? `<div class="chips" style="margin-top:12px">${ctxDates.map((d) => `<span class="chip celadon">${d}</span>`).join('')}</div>` : ''}
      </div>` : ''}

      ${content}

      <div class="card">
        <div class="card-head">
          <span class="card-title">底图预览（示意）</span>
          <span class="card-sub">中国范围 · 两个试验基地点位</span>
          <span class="spacer"></span>
          
        </div>
        ${schematicMap()}
        <div style="margin-top:6px;font-size:10.5px;color:var(--ink-faint)">
          接入 OpenLayers 后，可将 regions / eco-zones 的 MultiPolygon 与 STAC 影像叠加为真实专题地图；此处仅示意坐标位置。
        </div>
      </div>

      <div class="foot-note">行政区几何为 MultiPolygon 简化结果；STAC 资产地址为 s3:// 路径，前端仅展示元数据。</div>
    </div>`;
  }

  /* ══════════════════════ 页面：种质资源 ══════════════════════ */

  function germRows(rows) {
    return rows.map((r) => `
      <tr class="clickable ${state.selectedGerm === r.acc ? 'selected' : ''}" data-germ="${r.acc}">
        <td><b>${esc(r.name)}</b><div class="mono muted" style="font-size:10px;margin-top:2px">${r.acc}</div></td>
        <td>${cropTag(r.crop)}</td>
        <td class="mono" style="font-size:10.5px">${r.genus} ${r.species}</td>
        <td>${esc(r.institute)}</td>
        <td>${esc(r.origin)}</td>
        <td><span class="tag">${r.status}</span></td>
      </tr>`).join('') || `<tr><td colspan="6" style="text-align:center;padding:28px;color:var(--ink-faint)">没有匹配的种质</td></tr>`;
  }

  function germFilteredRows() {
    const q = state.germQuery.trim().toLowerCase();
    const ctxAcc = state.contextTrial != null ? MOCK.plots.map((p) => p.varietyAcc) : null;
    return MOCK.germplasm.rows.filter((r) =>
      (state.germCrop === 'all' || r.crop === state.germCrop) &&
      (!ctxAcc || ctxAcc.indexOf(r.acc) >= 0) &&
      (!q || (r.name + r.acc + r.institute + r.origin).toLowerCase().includes(q)));
  }

  function germDetail(r) {
    if (!r) {
      return `<h4>种质详情</h4><div class="d-sub">点击左侧任意一行查看</div>
        <p style="font-size:11.5px;color:var(--ink-muted);line-height:1.7">
          展示 germplasm 记录中的分类、来源机构、采集地与永久标识（PUI）。</p>`;
    }
    return `
      <h4>${esc(r.name)}</h4>
      <div class="d-sub">germplasmPUI · ${esc(r.pui)}</div>
      <div style="display:flex;gap:6px;margin-bottom:12px">${cropTag(r.crop)}<span class="tag">${r.status}</span></div>
      <dl class="kv">
        <dt>入库号</dt><dd class="mono">${r.acc}</dd>
        <dt>属 / 种</dt><dd>${r.genus} ${r.species}</dd>
        <dt>来源机构</dt><dd>${esc(r.institute)}</dd>
        <dt>原产地</dt><dd>${esc(r.origin)}</dd>
        <dt>供体</dt><dd>${esc(r.donor)}</dd>
        <dt>采集坐标</dt><dd class="mono">${r.lat.toFixed(3)}, ${r.lon.toFixed(3)}</dd>
      </dl>
      <div style="margin-top:12px;font-size:10px;color:var(--ink-faint);line-height:1.6">
        数据来源：国家农作物种质资源库（Mock 展示，部分字段为示例值）。
      </div>`;
  }

  function pageGermplasm() {
    const crops = [
      { key: 'all', label: '全部' },
      { key: 'rice', label: '水稻' },
      { key: 'soy', label: '大豆' },
      { key: 'rapeseed', label: '油菜' },
      { key: 'maize', label: '玉米' },
      { key: 'wheat', label: '小麦' },
      { key: 'cotton', label: '棉花' }
    ];
    const rows = germFilteredRows();
    const ctxTrial = state.contextTrial != null ? MOCK.trials[state.contextTrial] : null;
    // 当前选中项若被筛掉，回退到首条可见记录，避免详情与列表不一致
    const selected = rows.find((r) => r.acc === state.selectedGerm) || rows[0] || null;
    if (selected) state.selectedGerm = selected.acc;

    return `
    <div class="page">
      <div class="hero">
        <div>
          <h1>种质资源</h1>
          <p>${ctxTrial ? '仅展示本试验所用品种的种质记录。' : '国家级种质库只读检索：作物、属种、来源机构、原产地与永久标识。'}</p>
        </div>
        <div class="hero-actions" style="align-items:center">
          <span class="pill">库存总量 · 214,453</span>
        </div>
      </div>

      ${contextBanner(ctxTrial ? '已按本试验 ' + MOCK.plots.length + ' 个小区的品种筛选，共 ' + rows.length + ' 个品种' : '')}

      <div class="card">
        <div class="card-head">
          <span class="card-title">${ctxTrial ? '本试验品种' : '检索'}</span>
          <span class="spacer"></span>
          
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:12px">
          <div class="search-box" style="flex:1;min-width:220px;max-width:380px">
            <input id="germ-search" placeholder="搜索名称 / 入库号 / 机构 / 原产地" value="${esc(state.germQuery)}" />
          </div>
          ${ctxTrial ? '' : `<div class="tabs">
            ${crops.map((c) => `<button class="tab ${state.germCrop === c.key ? 'active' : ''}" data-crop="${c.key}">${c.label}</button>`).join('')}
          </div>`}
        </div>

        <div class="split" style="grid-template-columns:minmax(0,1fr) 320px">
          <div class="table-wrap">
            <table class="data">
              <thead><tr><th>名称 / 入库号</th><th>作物</th><th>属 / 种</th><th>来源机构</th><th>原产地</th><th>类型</th></tr></thead>
              <tbody id="germ-tbody">${germRows(rows)}</tbody>
            </table>
          </div>
          <div class="drawer" id="germ-detail">${germDetail(selected)}</div>
        </div>
        <div style="margin-top:10px;font-size:10.5px;color:var(--ink-faint)">
          当前展示 <b id="germ-count">${rows.length}</b> / ${MOCK.germplasm.rows.length} 条示例；全库共 214,453 条，支持分页与多字段过滤。
        </div>
      </div>
    </div>`;
  }

  /* ══════════════════════ 交互绑定 ══════════════════════ */

  function resolveRoute() {
    const raw = (location.hash || '').replace(/^#\/?/, '');
    const m = raw.match(/^trial\/(\d+)/);
    if (m) {
      state.page = 'trial';
      state.trial = Math.min(MOCK.trials.length - 1, Math.max(0, Number(m[1])));
      return;
    }
    state.page = PAGE_META[raw] ? raw : 'overview';
  }

  function enterTrialView() {
    state.detailDate = MOCK.trialDates.length - 1;
    state.selectedPlot = 'P07';
    state.layer = 'leafRoll';
  }

  function render() {
    if (state.playTimer) { clearInterval(state.playTimer); state.playTimer = null; }
    const meta = PAGE_META[state.page];
    $('#page-title').textContent = meta;
    $('#crumb').innerHTML = state.page === 'trial'
      ? `农业数据服务 / 试验管理 / <b>试验详情</b>`
      : `农业数据服务 / <b>${meta}</b>`;
    const navKey = state.page === 'trial' ? 'trials' : state.page;
    $$('#nav .menu-item').forEach((el) => {
      el.classList.toggle('active', el.dataset.page === navKey);
    });
    const pages = {
      overview: pageOverview,
      trials: pageTrials,
      trial: pageTrialDetail,
      weather: pageWeather,
      soil: pageSoil,
      geo: pageGeo,
      germplasm: pageGermplasm
    };
    const view = $('#view');
    view.innerHTML = pages[state.page]();
    view.scrollTop = 0;
  }

  function updateGerm() {
    const rows = germFilteredRows();
    const selected = rows.find((r) => r.acc === state.selectedGerm) || rows[0] || null;
    if (selected) state.selectedGerm = selected.acc;
    const tb = $('#germ-tbody');
    if (tb) tb.innerHTML = germRows(rows);
    const cnt = $('#germ-count');
    if (cnt) cnt.textContent = String(rows.length);
    const detail = $('#germ-detail');
    if (detail) detail.innerHTML = germDetail(selected);
  }

  function bind() {
    const view = $('#view');

    /* 影像拖拽状态：区分拖拽与点击，避免平移后误选小区 */
    let orthoDrag = null;
    let orthoMoved = false;

    view.addEventListener('click', (e) => {
      const wasOrthoDrag = orthoMoved;
      orthoMoved = false;

      const zoomEl = e.target.closest('[data-zoom]');
      if (zoomEl) {
        if (zoomEl.dataset.zoom === 'in') orthoZoom(1.4);
        else if (zoomEl.dataset.zoom === 'out') orthoZoom(1 / 1.4);
        else orthoReset();
        return;
      }

      const openEl = e.target.closest('[data-open-trial]');
      if (openEl) {
        location.hash = '#/trial/' + openEl.dataset.openTrial;
        return;
      }

      const backEl = e.target.closest('[data-back]');
      if (backEl) {
        location.hash = '#/trials';
        return;
      }

      const relatedEl = e.target.closest('[data-related]');
      if (relatedEl) {
        state.contextTrial = state.trial;
        if (relatedEl.dataset.related === 'germplasm') {
          state.germCrop = MOCK.trials[state.trial].crop;
          state.germQuery = '';
        }
        location.hash = '#/' + relatedEl.dataset.related;
        return;
      }

      const backWsEl = e.target.closest('[data-back-workspace]');
      if (backWsEl) {
        location.hash = '#/trial/' + (state.contextTrial == null ? state.trial : state.contextTrial);
        return;
      }

      const clearCtxEl = e.target.closest('[data-clear-context]');
      if (clearCtxEl) {
        state.contextTrial = null;
        // 种质页的作物筛选是随关联带入的，清除关联时一并还原
        if (state.page === 'germplasm') state.germCrop = 'all';
        render();
        return;
      }

      const toggleEl = e.target.closest('[data-trial-toggle]');
      if (toggleEl) {
        const idx = Number(toggleEl.dataset.trialToggle);
        if (state.trial === idx && state.trialOpen) {
          state.trialOpen = false;
        } else {
          state.trial = idx;
          state.trialOpen = true;
        }
        render();
        return;
      }

      const trialFilterEl = e.target.closest('[data-trial-filter]');
      if (trialFilterEl) {
        state.trialFilter = trialFilterEl.dataset.trialFilter;
        render();
        return;
      }

      const layerEl = e.target.closest('[data-layer]');
      if (layerEl) {
        state.layer = layerEl.dataset.layer;
        updateTrialDynamic();
        return;
      }

      const dateEl = e.target.closest('[data-date-idx]');
      if (dateEl) {
        stopPlay();
        state.detailDate = Number(dateEl.dataset.dateIdx);
        updateTrialDynamic();
        return;
      }

      const playEl = e.target.closest('#tl-play');
      if (playEl) {
        togglePlay();
        return;
      }

      const trialEl = e.target.closest('[data-trial]');
      if (trialEl) {
        state.trial = Number(trialEl.dataset.trial);
        state.trialOpen = true;
        state.selectedPlot = null;
        location.hash = '#/trials';
        return;
      }

      const plotEl = e.target.closest('[data-plot]');
      if (plotEl) {
        if (wasOrthoDrag) return;
        state.selectedPlot = plotEl.dataset.plot;
        updateTrialDynamic();
        return;
      }

      const monthEl = e.target.closest('[data-month]');
      if (monthEl) {
        state.weatherMonth = monthEl.dataset.month;
        render();
        return;
      }

      const soilEl = e.target.closest('[data-soil-order]');
      if (soilEl) {
        state.soilFilter = soilEl.dataset.soilOrder;
        render();
        return;
      }

      const geoEl = e.target.closest('[data-geo-tab]');
      if (geoEl) {
        state.geoTab = geoEl.dataset.geoTab;
        render();
        return;
      }

      const cropEl = e.target.closest('[data-crop]');
      if (cropEl) {
        state.germCrop = cropEl.dataset.crop;
        render();
        return;
      }

      const germEl = e.target.closest('[data-germ]');
      if (germEl) {
        state.selectedGerm = germEl.dataset.germ;
        $$('#germ-tbody tr[data-germ]').forEach((tr) => tr.classList.toggle('selected', tr.dataset.germ === state.selectedGerm));
        const r = MOCK.germplasm.rows.find((x) => x.acc === state.selectedGerm);
        const detail = $('#germ-detail');
        if (detail) detail.innerHTML = germDetail(r || null);
        return;
      }
    });

    view.addEventListener('input', (e) => {
      if (e.target.id === 'germ-search') {
        state.germQuery = e.target.value;
        updateGerm();
        return;
      }
      if (e.target.id === 'trial-search') {
        state.trialQuery = e.target.value;
        updateTrialList();
        return;
      }
      if (e.target.id === 'tl-range') {
        stopPlay();
        state.detailDate = Number(e.target.value);
        updateTrialDynamic();
      }
    });

    /* 滚轮缩放：指针所在位置为锚点，阻止页面随之滚动 */
    view.addEventListener('wheel', (e) => {
      if (!e.target.closest('.ortho')) return;
      e.preventDefault();
      orthoZoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY);
    }, { passive: false });

    /* 放大后可拖动平移 */
    view.addEventListener('pointerdown', (e) => {
      const wrap = e.target.closest('.ortho');
      if (!wrap || state.orthoScale <= 1 || e.target.closest('[data-zoom]')) return;
      orthoDrag = { x: e.clientX, y: e.clientY, tx: state.orthoX, ty: state.orthoY };
      wrap.classList.add('dragging');
    });
    window.addEventListener('pointermove', (e) => {
      if (!orthoDrag) return;
      const dx = e.clientX - orthoDrag.x;
      const dy = e.clientY - orthoDrag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) orthoMoved = true;
      if (!orthoMoved) return;
      state.orthoX = orthoDrag.tx + dx;
      state.orthoY = orthoDrag.ty + dy;
      orthoClampPan();
      orthoApply();
    });
    window.addEventListener('pointerup', () => {
      if (!orthoDrag) return;
      orthoDrag = null;
      const wrap = $('.ortho');
      if (wrap) wrap.classList.remove('dragging');
    });

    // 侧栏不属于 #view，单独绑定：直接切换主导航时视为离开关联视图
    $$('#nav .menu-item').forEach((item) => {
      item.addEventListener('click', () => {
        if (state.contextTrial == null) return;
        state.contextTrial = null;
        // 点击当前所在页不会触发 hashchange，需要手动刷新以移除关联条
        if (item.getAttribute('href') === location.hash) render();
      });
    });
  }

  function init() {
    resolveRoute();
    if (state.page === 'trial') enterTrialView();
    state.selectedGerm = MOCK.germplasm.rows[0].acc;
    bind();
    render();
  }

  window.addEventListener('hashchange', () => {
    const prev = state.page;
    resolveRoute();
    if (state.page === 'trials') state.selectedPlot = null;
    if (['overview', 'trials', 'trial'].includes(state.page)) state.contextTrial = null;
    if (state.page === 'trial' && prev !== 'trial') enterTrialView();
    render();
  });

  init();
})();
