/*
 * Mock 数据：字段结构参照 agri-brapi-server（10.33.105.152:8080）真实响应抽样，
 * 仅用于前端界面原型评审，不连接线上接口、不写入任何数据库。
 */
'use strict';

/* 确定性随机数：保证每次打开页面数据一致 */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROP = {
  rice:     { cn: '水稻', color: '#88b893', bg: '#e5f0e3' },
  soy:      { cn: '大豆', color: '#c99a62', bg: '#f0e0c8' },
  rapeseed: { cn: '油菜', color: '#d0a83c', bg: '#f7ecd2' },
  maize:    { cn: '玉米', color: '#c98b4b', bg: '#f4e4cf' },
  wheat:    { cn: '小麦', color: '#b89a63', bg: '#f1e8d6' },
  cotton:   { cn: '棉花', color: '#8f9bab', bg: '#e8ecf1' }
};

const MOCK = {
  host: '10.33.105.152:8080',
  server: {
    name: 'agri-brapi-server',
    version: '2.1',
    description: 'Read-only BrAPI v2.1 gateway over the agri_research PostgreSQL database',
    endpoints: 57
  },

  programs: [
    {
      id: '70119db1', name: '2025年水稻抗旱试验', crop: 'rice',
      objective: '2025年水稻抗旱多模态监测试验'
    },
    {
      id: '7d0d731b', name: '2026大豆高产栽培措施优化实验', crop: 'soy',
      objective: '不同栽培措施对大豆产量及农艺性状的影响'
    }
  ],

  trials: [
    {
      id: '42f22e1b-9b41-4398-9684-53dfd32ca765', short: '42f22e1b',
      name: '2025年水稻抗旱试验', crop: 'rice', programId: '70119db1',
      desc: '2025年水稻抗旱多模态监测试验。影像数据（RGB/多光谱）为2025年无人机实测；卷叶评分为基于已训练RGB卷叶评分模型对2025年影像的自动预测（2025年无人工实测标签）；生物量与含水量为基于2024年人工实测数据训练的机器学习模型对2025年数据的预测结果；气象数据为2025年再分析数据汇总（最近网格点约30.6°N, 114.3°E）。',
      start: '2025-06-17', end: '2025-09-08',
      location: '武汉水稻抗旱试验基地', locationId: '87b1d8e8',
      ecoZone: 'MLRY', provinceCode: '420000',
      seasons: ['2025'], levels: ['block', 'plot'],
      plotCount: 51, imageDates: 51, obsCount: 17850,
      status: '观测完成', statusType: 'done'
    },
    {
      id: '6065052f-155a-4177-a314-3372d8357895', short: '6065052f',
      name: '2026东农274高产栽培措施优化实验', crop: 'soy', programId: '7d0d731b',
      desc: '不同栽培措施下对大豆（东农274）产量及农艺性状的影响，设置密度与施肥水平双因素试验，覆盖完整生育期。',
      start: '2026-05-22', end: '2026-10-21',
      location: '东北农业大学阿城基地', locationId: '2cef7f66',
      ecoZone: 'NE', provinceCode: '230000',
      seasons: ['2026'], levels: ['block', 'plot'],
      plotCount: 0, imageDates: 0, obsCount: 0,
      status: '观测数据待接入', statusType: 'pending'
    },
    {
      id: '0907a123-6f0e-4a51-9c31-8f2b0c7d9e11', short: '0907a123',
      name: '2026龙垦324高产栽培措施优化实验', crop: 'soy', programId: '7d0d731b',
      desc: '以龙垦324为材料，比较不同播期与密度组合对产量构成因素的效应。',
      start: '2026-05-22', end: '2026-10-21',
      location: '东北农业大学阿城基地', locationId: '2cef7f66',
      ecoZone: 'NE', provinceCode: '230000',
      seasons: ['2026'], levels: ['block', 'plot'],
      plotCount: 0, imageDates: 0, obsCount: 0,
      status: '观测数据待接入', statusType: 'pending'
    }
  ],

  /* 三个性状的观测趋势（图上 10 个观测日） */
  traitOptions: [
    {
      key: 'leafRoll', name: '卷叶评分', unit: 'score 1–9', color: '#88b893',
      note: 'RGB 卷叶评分模型预测 · 非人工实测',
      dates: ['06-17', '06-24', '07-01', '07-08', '07-15', '07-22', '07-29', '08-05', '08-19', '09-08'],
      mean: [2.4, 2.9, 3.6, 4.3, 5.1, 5.9, 6.6, 7.1, 7.5, 7.8],
      min:  [1.6, 2.1, 2.7, 3.3, 4.0, 4.8, 5.5, 6.2, 6.7, 7.0],
      max:  [3.4, 3.8, 4.6, 5.3, 6.2, 7.0, 7.6, 8.1, 8.4, 8.7]
    },
    {
      key: 'biomass', name: '总生物量', unit: 'g / plot', color: '#c99a62',
      note: '基于 2024 年实测训练的模型预测',
      dates: ['06-17', '06-24', '07-01', '07-08', '07-15', '07-22', '07-29', '08-05', '08-19', '09-08'],
      mean: [30, 52, 78, 103, 128, 150, 168, 182, 198, 212],
      min:  [22, 41, 64, 88, 110, 130, 148, 160, 176, 188],
      max:  [39, 63, 92, 118, 146, 170, 187, 201, 218, 233]
    },
    {
      key: 'water', name: '植株含水量', unit: '%', color: '#6f8fb0',
      note: '基于 2024 年实测训练的模型预测',
      dates: ['06-17', '06-24', '07-01', '07-08', '07-15', '07-22', '07-29', '08-05', '08-19', '09-08'],
      mean: [72.1, 70.8, 69.2, 67.0, 64.3, 61.4, 58.2, 55.3, 52.1, 49.4],
      min:  [68.6, 67.2, 65.4, 63.1, 60.2, 57.0, 54.0, 51.2, 48.0, 45.2],
      max:  [75.4, 74.0, 72.6, 70.3, 67.6, 64.8, 61.5, 58.6, 55.4, 52.7]
    }
  ],

  variables: [
    { name: 'Leaf rolling score', cn: '卷叶评分', ontology: 'CO_320', crop: 'rice' },
    { name: 'Total biomass', cn: '总生物量', ontology: 'CO_320', crop: 'rice' },
    { name: 'Plant water content', cn: '植株含水量', ontology: 'CO_320', crop: 'rice' },
    { name: 'Plant height', cn: '株高', ontology: 'CO_320', crop: 'rice' },
    { name: 'SPAD value', cn: 'SPAD 值', ontology: 'CO_320', crop: 'rice' },
    { name: 'Grain yield', cn: '产量', ontology: 'CO_320', crop: 'rice' }
  ]
};

/* 工作台时间轴的 10 个关键观测日（对应无人机航拍日期） */
MOCK.trialDates = ['2025-06-17', '2025-06-24', '2025-07-01', '2025-07-08', '2025-07-15', '2025-07-22', '2025-07-29', '2025-08-05', '2025-08-19', '2025-09-08'];


/* ── 51 个观测单元（plot） ── */
(function buildPlots() {
  const rand = mulberry32(51);
  const plots = [];
  const varieties = [
    { name: '中嘉早17', acc: '00001241' },
    { name: '龙粳31', acc: '00003877' },
    { name: '黄华占', acc: '00004512' },
    { name: '粤禾丝苗', acc: '00009831' }
  ];
  // 生长曲线（0→1），每个日期对应一个采样点
  const curve = [0.24, 0.37, 0.5, 0.62, 0.72, 0.8, 0.87, 0.92, 0.97, 1];
  for (let i = 0; i < 51; i++) {
    const row = Math.floor(i / 6);
    const col = i % 6;
    const code = 'P' + String(i + 1).padStart(2, '0');
    const leafRoll = +(4.1 + (i % 11) * 0.40 + rand() * 0.9).toFixed(1);
    const biomass = +(118 + (i % 13) * 7.2 + rand() * 18).toFixed(1);
    const water = +(46 + (i % 9) * 2.1 + rand() * 4).toFixed(1);
    const isPaddy = i % 11 === 5;
    const variety = varieties[i % varieties.length];
    const noise = () => (rand() - 0.5) * 2;
    const series = {
      leafRoll: curve.map((t, d) => +(leafRoll * (0.32 + 0.68 * t) + (d ? noise() * 0.18 : 0)).toFixed(1)),
      biomass: curve.map((t, d) => +(biomass * (0.14 + 0.86 * t) + (d ? noise() * 1.6 : 0)).toFixed(1)),
      water: curve.map((t) => +(water + (72 - water) * (1 - t)).toFixed(1)),
      ndvi: curve.map((t, d) => +(0.28 + 0.5 * t + (i % 5) * 0.008 + (d ? noise() * 0.012 : 0)).toFixed(2))
    };
    plots.push({
      code,
      lat: +(30.46939 - row * 0.000062 + (col % 2) * 0.000004).toFixed(6),
      lon: +(114.35271 + col * 0.000086).toFixed(6),
      block: row < 3 ? '1' : row < 6 ? '2' : '3',
      row: row + 1,
      col: col + 1,
      areaSqm: 20.97,
      variety: variety.name,
      varietyAcc: variety.acc,
      leafRoll,
      biomass,
      water,
      series,
      soilClass: isPaddy ? '水稻土' : '黄褐土',
      soilOrder: isPaddy ? '人为土' : '淋溶土',
      soilGroup: isPaddy ? '水稻土' : '黄褐土',
      soilValue: isPaddy ? 15 : 9
    });
  }
  MOCK.plots = plots;
})();

/* ── 气象：2025-06-01 ~ 2025-09-30 逐日（再分析数据模拟） ── */
(function buildWeather() {
  const rand = mulberry32(99);
  const start = Date.UTC(2025, 5, 1);
  const daily = [];
  const pad = (n) => String(n).padStart(2, '0');
  for (let i = 0; i < 122; i++) {
    const d = new Date(start + i * 86400000);
    const date = d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
    const phase = Math.sin(Math.PI * Math.min(1, (i + 25) / 150));
    const tMean = 25.2 + 7.6 * phase + (rand() - 0.5) * 1.6;
    const rainEvent = rand() < 0.16;
    const precip = rainEvent ? +(2 + rand() * 40).toFixed(1) : +(rand() * 0.6).toFixed(1);
    const rh = Math.min(96, 62 + precip * 0.5 + (rand() - 0.5) * 10);
    daily.push({
      date,
      t_max: +(tMean + 3.9 + rand() * 1.5).toFixed(1),
      t_min: +(tMean - 3.7 - rand() * 1.3).toFixed(1),
      t_mean: +tMean.toFixed(1),
      precip,
      rh_mean: +rh.toFixed(0),
      solar_rad: +(14 + 9 * phase + (rand() - 0.5) * 4).toFixed(1),
      et0: +(3.2 + 3.4 * phase + (rand() - 0.5) * 0.8).toFixed(1),
      wind_speed: +(1.4 + rand() * 3.4).toFixed(1)
    });
  }
  MOCK.weather = {
    station: {
      id: 'b2689af2-6161-40fe-a7a5-f7caa4549f10',
      name: '武汉水稻抗旱试验基地气象站',
      siteId: '87b1d8e8-ec80-4808-b237-2148abeec05e',
      lat: 30.469195, lon: 114.352954, elevation: 23,
      sourceType: 'reanalysis',
      note: '再分析数据（ERA5 / Land），最近网格点约 30.6°N, 114.3°E，非本地气象站实测'
    },
    daily
  };
})();

/* ── 土壤 ── */
MOCK.soil = {
  orders: [
    { name: '人为土', code: 'GJ_01', groups: ['水稻土', '灌淤土', '菜园土'] },
    { name: '初育土', code: 'GJ_03', groups: ['黄绵土', '红粘土', '新积土'] },
    { name: '半水成土', code: 'GJ_04', groups: ['潮土', '砂姜黑土', '黑钙土'] },
    { name: '半淋溶土', code: 'GJ_05', groups: ['褐土', '灰褐土', '黄褐土'] },
    { name: '淋溶土', code: 'GJ_06', groups: ['黄褐土', '棕壤', '暗棕壤', '棕色针叶林土'] },
    { name: '水成土', code: 'GJ_07', groups: ['沼泽土', '泥炭土'] },
    { name: '盐碱土', code: 'GJ_08', groups: ['盐土', '碱土'] }
  ],
  legend: [
    { value: 5, code: '23110105', name: '黄褐土', group: '黄褐土', order: '淋溶土' },
    { value: 9, code: '23110131', name: '黄褐土', group: '黄褐土', order: '淋溶土' },
    { value: 15, code: '23120101', name: '水稻土', group: '水稻土', order: '人为土' },
    { value: 21, code: '23140101', name: '潮土', group: '潮土', order: '半水成土' },
    { value: 26, code: '23140203', name: '砂姜黑土', group: '砂姜黑土', order: '半水成土' },
    { value: 31, code: '23130101', name: '褐土', group: '褐土', order: '半淋溶土' }
  ],
  properties: [
    { code: 'soil_organic_carbon', cn: '土壤有机碳', value: 13.9, unit: 'g/kg', depth: '0–15 cm' },
    { code: 'total_nitrogen', cn: '全氮', value: 1.32, unit: 'g/kg', depth: '0–15 cm' },
    { code: 'available_phosphorus', cn: '有效磷', value: 12.4, unit: 'mg/kg', depth: '0–15 cm' },
    { code: 'available_potassium', cn: '速效钾', value: 98.0, unit: 'mg/kg', depth: '0–15 cm' },
    { code: 'ph', cn: 'pH', value: 6.8, unit: '—', depth: '0–15 cm' },
    { code: 'bulk_density', cn: '容重', value: 1.28, unit: 'g/cm³', depth: '0–15 cm' },
    { code: 'cec', cn: '阳离子交换量', value: 18.6, unit: 'cmol(+)/kg', depth: '0–15 cm' },
    { code: 'soil_moisture', cn: '土壤含水量', value: 22.5, unit: '%', depth: '0–10 cm' }
  ],
  distribution: [
    { name: '黄褐土', area: 128400 },
    { name: '水稻土', area: 96400 },
    { name: '潮土', area: 72100 },
    { name: '砂姜黑土', area: 38800 },
    { name: '褐土', area: 27500 },
    { name: '棕壤', area: 19300 }
  ]
};

/* ── 地理 ── */
MOCK.geo = {
  ecoZones: [
    { code: 'MLRY', name: '长江中下游区', crops: ['rice', 'rapeseed', 'wheat'], desc: '包含上海、江苏、浙江、安徽、江西、湖北、湖南等省份，水热条件优越，稻油轮作典型区。' },
    { code: 'NCP', name: '黄淮海区', crops: ['wheat', 'maize', 'cotton'], desc: '包含北京、天津、河北、山东、河南，冬小麦—夏玉米一年两熟为主。' },
    { code: 'NE', name: '东北区', crops: ['rice', 'maize', 'soy'], desc: '包含辽宁、吉林、黑龙江及内蒙古东部，一年一熟，黑土带核心区。' },
    { code: 'SW', name: '西南区', crops: ['rice', 'maize', 'rapeseed'], desc: '包含四川、重庆、云南、贵州，山地立体气候，多熟制并存。' },
    { code: 'NW', name: '西北区', crops: ['wheat', 'maize', 'cotton'], desc: '包含陕西、甘肃、宁夏、新疆，灌溉农业为主，光热资源丰富。' },
    { code: 'SC', name: '华南区', crops: ['rice', 'maize', 'rapeseed'], desc: '包含广东、广西、海南、福建，热带亚热带，一年多熟。' },
    { code: 'QTP', name: '青藏区', crops: ['wheat'], desc: '青藏高原高寒农业区，以青稞、小麦为主。' }
  ],
  regions: [
    { code: '110000', name: '北京市', level: 1, lat: 40.187, lon: 116.419, geometry: true },
    { code: '120000', name: '天津市', level: 1, lat: 39.282, lon: 117.344, geometry: true },
    { code: '130000', name: '河北省', level: 1, lat: 39.547, lon: 116.150, geometry: true },
    { code: '230000', name: '黑龙江省', level: 1, lat: 47.862, lon: 127.762, geometry: true },
    { code: '320000', name: '江苏省', level: 1, lat: 32.985, lon: 119.455, geometry: true },
    { code: '330000', name: '浙江省', level: 1, lat: 29.183, lon: 120.093, geometry: true },
    { code: '420000', name: '湖北省', level: 1, lat: 30.975, lon: 112.270, geometry: true },
    { code: '440000', name: '广东省', level: 1, lat: 23.341, lon: 113.422, geometry: true },
    { code: '510000', name: '四川省', level: 1, lat: 30.617, lon: 102.693, geometry: true },
    { code: '530000', name: '云南省', level: 1, lat: 25.045, lon: 101.490, geometry: true }
  ],
  layers: [
    { code: 'maize_zoning', name: '玉米种植区划', category: 'crop_zoning', region: '西南山地丘陵玉米区', regionCode: 'III', year: 1992 },
    { code: 'maize_zoning', name: '玉米种植区划', category: 'crop_zoning', region: '青藏高原玉米区', regionCode: 'VI', year: 1992 },
    { code: 'rice_zoning', name: '水稻种植区划', category: 'crop_zoning', region: '长江中下游单双季稻区', regionCode: 'II', year: 1987 },
    { code: 'soybean_zoning', name: '大豆种植区划', category: 'crop_zoning', region: '东北春大豆区', regionCode: 'I', year: 1993 },
    { code: 'wheat_zoning', name: '小麦种植区划', category: 'crop_zoning', region: '黄淮海冬麦区', regionCode: 'II', year: 1990 },
    { code: 'rapeseed_zoning', name: '油菜种植区划', category: 'crop_zoning', region: '长江上游油菜区', regionCode: 'IV', year: 1995 }
  ],
  stac: [
    { id: 'agera5-2025', collection: 'agera5', from: '2025-01-01', to: '2026-01-01', vars: 't_max, t_mean, t_min', res: '0.1°', asset: 's3://agri-grid/agera5/2025.zarr' },
    { id: 'agera5-2024', collection: 'agera5', from: '2024-01-01', to: '2025-01-01', vars: 't_max, t_mean, t_min', res: '0.1°', asset: 's3://agri-grid/agera5/2024.zarr' },
    { id: 'agera5-2023', collection: 'agera5', from: '2023-01-01', to: '2024-01-01', vars: 't_max, t_mean, t_min', res: '0.1°', asset: 's3://agri-grid/agera5/2023.zarr' },
    { id: 'agera5-2022', collection: 'agera5', from: '2022-01-01', to: '2023-01-01', vars: 't_max, t_mean, t_min', res: '0.1°', asset: 's3://agri-grid/agera5/2022.zarr' },
    { id: 's2-l2a-20250714', collection: 'sentinel-2-l2a', from: '2025-07-14', to: '2025-07-14', vars: 'B02, B03, B04, B08', res: '10 m', asset: 's3://agri-grid/s2/2025/07/14.tif' },
    { id: 's2-l2a-20250719', collection: 'sentinel-2-l2a', from: '2025-07-19', to: '2025-07-19', vars: 'B02, B03, B04, B08', res: '10 m', asset: 's3://agri-grid/s2/2025/07/19.tif' },
    { id: 's2-l2a-20250729', collection: 'sentinel-2-l2a', from: '2025-07-29', to: '2025-07-29', vars: 'B02, B03, B04, B08', res: '10 m', asset: 's3://agri-grid/s2/2025/07/29.tif' },
    { id: 's2-l2a-20250808', collection: 'sentinel-2-l2a', from: '2025-08-08', to: '2025-08-08', vars: 'B02, B03, B04, B08', res: '10 m', asset: 's3://agri-grid/s2/2025/08/08.tif' }
  ]
};

/* ── 种质资源 ── */
MOCK.germplasm = {
  total: 214453,
  rows: [
    { name: '汤溪小种', acc: '00000029', crop: 'rapeseed', genus: 'Brassica', species: 'napus', institute: '浙江省农科院', origin: '浙江金华', status: '地方品种', pui: 'CHN001:00000029:Brassica', donor: '国家农作物种质资源长期库', lat: 29.100, lon: 119.633 },
    { name: '中嘉早17', acc: '00001241', crop: 'rice', genus: 'Oryza', species: 'sativa', institute: '中国水稻研究所', origin: '浙江杭州', status: '育成品种', pui: 'CHN001:00001241:Oryza', donor: '中国水稻研究所', lat: 30.274, lon: 120.155 },
    { name: '龙粳31', acc: '00003877', crop: 'rice', genus: 'Oryza', species: 'sativa', institute: '黑龙江省农科院', origin: '黑龙江佳木斯', status: '育成品种', pui: 'CHN001:00003877:Oryza', donor: '黑龙江省农科院', lat: 46.799, lon: 130.318 },
    { name: '黄华占', acc: '00004512', crop: 'rice', genus: 'Oryza', species: 'sativa', institute: '广东省农科院水稻研究所', origin: '广东广州', status: '育成品种', pui: 'CHN001:00004512:Oryza', donor: '广东省农科院水稻研究所', lat: 23.129, lon: 113.264 },
    { name: '粤禾丝苗', acc: '00009831', crop: 'rice', genus: 'Oryza', species: 'sativa', institute: '广东省农科院水稻研究所', origin: '广东广州', status: '育成品种', pui: 'CHN001:00009831:Oryza', donor: '广东省农科院水稻研究所', lat: 23.129, lon: 113.264 },
    { name: '东农274', acc: '00020715', crop: 'soy', genus: 'Glycine', species: 'max', institute: '东北农业大学', origin: '黑龙江哈尔滨', status: '育成品种', pui: 'CHN001:00020715:Glycine', donor: '东北农业大学', lat: 45.742, lon: 126.726 },
    { name: '中黄13', acc: '00015902', crop: 'soy', genus: 'Glycine', species: 'max', institute: '中国农科院作科所', origin: '北京', status: '育成品种', pui: 'CHN001:00015902:Glycine', donor: '中国农科院作科所', lat: 39.987, lon: 116.280 },
    { name: '郑单958', acc: '00030118', crop: 'maize', genus: 'Zea', species: 'mays', institute: '河南省农科院', origin: '河南郑州', status: '育成品种', pui: 'CHN001:00030118:Zea', donor: '河南省农科院', lat: 34.746, lon: 113.625 },
    { name: '宁麦13', acc: '00028403', crop: 'wheat', genus: 'Triticum', species: 'aestivum', institute: '江苏省农科院', origin: '江苏南京', status: '育成品种', pui: 'CHN001:00028403:Triticum', donor: '江苏省农科院', lat: 32.060, lon: 118.797 },
    { name: '扬麦16', acc: '00028477', crop: 'wheat', genus: 'Triticum', species: 'aestivum', institute: '江苏里下河农科所', origin: '江苏扬州', status: '育成品种', pui: 'CHN001:00028477:Triticum', donor: '江苏里下河农科所', lat: 32.394, lon: 119.412 },
    { name: '中棉所49', acc: '00033190', crop: 'cotton', genus: 'Gossypium', species: 'hirsutum', institute: '中国农科院棉花所', origin: '河南安阳', status: '育成品种', pui: 'CHN001:00033190:Gossypium', donor: '中国农科院棉花所', lat: 36.099, lon: 114.393 },
    { name: '华油杂62', acc: '00025611', crop: 'rapeseed', genus: 'Brassica', species: 'napus', institute: '华中农业大学', origin: '湖北武汉', status: '育成品种', pui: 'CHN001:00025611:Brassica', donor: '华中农业大学', lat: 30.478, lon: 114.356 }
  ]
};
