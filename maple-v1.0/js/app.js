/* ===================== 配置 ===================== */
const CFG = {
  // 实验流程状态机：一只动物同一时刻只暴露"下一步"
  steps: [
    { key: 'surgery',  name: '造模手术',     offsetH: 0,  color: '#7C5CFC' },
    { key: 'score24',  name: '24h 神经评分', offsetH: 24, color: '#2D6CDF' },
    { key: 'score48',  name: '48h 神经评分', offsetH: 48, color: '#2D6CDF' },
    { key: 'score72',  name: '72h 神经评分', offsetH: 72, color: '#2D6CDF' },
    { key: 'endpoint', name: '终点取材',     offsetH: 96, color: '#E8590C' }
  ],
  species: ['大鼠', '小鼠', '兔', '豚鼠'],
  strain: {
    '大鼠': ['SD', 'Wistar', 'F344'],
    '小鼠': ['C57BL/6', 'BALB/c', 'ICR', 'KM', 'nude'],
    '兔': ['新西兰白兔', '日本大耳白兔'],
    '豚鼠': ['Hartley']
  },
  sex: ['雄', '雌'],
  group: ['假手术组', '模型组', '低剂量组', '中剂量组', '高剂量组', '阳性对照组'],
  source: ['维通利华', '斯贝福', '集萃药康', '自繁', '其他'],
  anesthesia: ['异氟烷', '戊巴比妥钠', '水合氯醛', '氯胺酮/赛拉嗪'],
  suture: ['2632A4', '2636A4', 'L3800', '自制'],
  endpointMethod: ['TTC 染色', '灌注取脑', '处死取材'],
  deathReason: ['麻醉死亡', '术中出血', '蛛网膜下腔出血', '术后衰竭', '未知'],
  excludeReason: ['造模失败', '评分不达标', '感染', '体重不符', '其他']
};

const NEURO = [
  { v: 0, label: '0 分 — 无神经功能缺损', short: '无缺损' },
  { v: 1, label: '1 分 — 前爪不能完全伸展', short: '轻度' },
  { v: 2, label: '2 分 — 向对侧转圈', short: '中度' },
  { v: 3, label: '3 分 — 向对侧倾倒', short: '重度' },
  { v: 4, label: '4 分 — 不能自发行走/意识障碍', short: '极重度' }
];

const STATUS = {
  pending:   { label: '待造模', color: '#6B7280', bg: '#F1F3F5' },
  active:    { label: '实验中', color: '#1971C2', bg: '#E7F1FF' },
  completed: { label: '已完成', color: '#2F9E44', bg: '#E6F4EA' },
  dead:      { label: '死亡',   color: '#E03131', bg: '#FDECEC' },
  excluded:  { label: '已排除', color: '#E8590C', bg: '#FFF4E2' }
};

/* ===================== 状态机 / 任务 ===================== */
function nextStep(a) {
  if (['dead', 'excluded', 'completed'].includes(a.status)) return null;
  for (const s of CFG.steps) if (!(a.records && a.records[s.key] && a.records[s.key].done)) return s;
  return null;
}
function stepDue(a, step) {
  if (step.key === 'surgery') return a.createdAt;
  if (!a.modelTime) return null;
  return a.modelTime + step.offsetH * 36e5;
}
function taskStatus(due) {
  if (due == null) return 'upcoming';
  const t0 = new Date(); t0.setHours(0, 0, 0, 0);
  const today = t0.getTime(), tmr = today + 864e5;
  if (due < today) return 'overdue';
  if (due < tmr) return 'today';
  return 'upcoming';
}
function buildTasks() {
  const tasks = [];
  for (const a of Store.all()) {
    const step = nextStep(a); if (!step) continue;
    const due = stepDue(a, step);
    tasks.push({ animal: a, step, due, status: taskStatus(due) });
  }
  const order = { overdue: 0, today: 1, upcoming: 2 };
  tasks.sort((x, y) => (order[x.status] - order[y.status]) || ((x.due || Infinity) - (y.due || Infinity)));
  return tasks;
}
function recordStep(a, key, rec) {
  Store.setRecord(a.id, key, rec);
  if (key === 'surgery') Store.update(a.id, { modelTime: rec.time, status: 'active' });
  if (key === 'endpoint') Store.update(a.id, { status: 'completed' });
}

/* ===================== 通用片段 ===================== */
function strainOpts(species) {
  if (species && CFG.strain[species]) return CFG.strain[species];
  return Object.values(CFG.strain).reduce((a, b) => a.concat(b), []);
}
function emptyState(i, t, d) { return `<div class="empty"><div class="empty-ico">${i}</div><div class="empty-title">${esc(t)}</div><div class="empty-desc">${esc(d || '')}</div></div>`; }
function emptyInline(t) { return `<div class="empty-inline">${esc(t)}</div>`; }
function val(id) { const e = document.getElementById(id); return e ? e.value.trim() : ''; }
function numv(id) { const v = val(id); return v === '' ? null : Number(v); }

/* ===================== 视图：首页 ===================== */
function renderHome() {
  const tasks = buildTasks();
  const overdue = tasks.filter(t => t.status === 'overdue');
  const today = tasks.filter(t => t.status === 'today');
  const all = Store.all();
  const inReg = all.filter(a => a.status !== 'excluded').length;
  const active = all.filter(a => a.status === 'active').length;
  const todays = [...overdue, ...today];
  return `
   <div class="hero">
     <div class="hero-date">${fmtFull(Date.now())}</div>
     <div class="hero-title">实验进行中 · 共 ${active} 只</div>
     <div class="hero-stats">
       <div><b>${inReg}</b><span>在册</span></div>
       <div><b>${today.length}</b><span>今日到期</span></div>
       <div><b>${overdue.length}</b><span>已逾期</span></div>
     </div>
   </div>
   <section class="block">
     <div class="block-head"><h3>今日待办</h3><a data-nav="#/tasks">全部 ›</a></div>
     ${todays.length ? todays.slice(0, 6).map(taskCard).join('') : `<div class="card">${emptyInline('今日暂无待办任务 🎉')}</div>`}
   </section>
   <section class="block">
     <div class="block-head"><h3>快捷操作</h3></div>
     <div class="quick">
       <button class="quick-btn" data-action="new-animal"><span>＋</span>新建档案</button>
       <button class="quick-btn" data-action="batch-animal"><span>⊞</span>批量建档</button>
     </div>
   </section>`;
}
function taskCard(t) {
  return `<div class="task ${t.status}" data-nav="#/animal/${t.animal.id}">
    <div class="task-bar"></div>
    <div class="task-main">
      <div class="task-title">${esc(t.animal.code || '未编号')} · ${esc(t.step.name)}</div>
      <div class="task-sub">${esc(t.animal.group || '未分组')} · ${relTime(t.due)}</div>
    </div>
    <div class="task-cta">处理 ›</div>
  </div>`;
}

/* ===================== 视图：任务 ===================== */
function renderTasks() {
  const tasks = buildTasks();
  if (!tasks.length) return emptyState('🎉', '暂无待处理任务', '所有动物的当前流程都已完成');
  const groups = [
    { key: 'overdue', name: '已逾期', items: tasks.filter(t => t.status === 'overdue') },
    { key: 'today', name: '今日到期', items: tasks.filter(t => t.status === 'today') },
    { key: 'upcoming', name: '即将到期', items: tasks.filter(t => t.status === 'upcoming') }
  ];
  return groups.map(g => g.items.length ? `
    <section class="block">
      <div class="block-head"><h3><span class="dot ${g.key}"></span>${g.name}</h3><span class="count">${g.items.length}</span></div>
      ${g.items.map(taskCard).join('')}
    </section>` : '').join('');
}

/* ===================== 视图：动物列表 ===================== */
let animalQuery = '';
let selected = new Set();
function matchQuery(a) {
  if (!animalQuery) return true;
  const q = animalQuery.toLowerCase();
  return (a.code || '').toLowerCase().includes(q) || (a.group || '').toLowerCase().includes(q) || (a.strain || '').toLowerCase().includes(q);
}
function renderAnimals() {
  let list = Store.all().filter(matchQuery).sort((a, b) => b.createdAt - a.createdAt);
  const head = `
   <div class="toolbar"><div class="search"><input id="animalSearch" placeholder="搜索编号 / 组别 / 品系" value="${esc(animalQuery)}"></div></div>
   <div class="seg">
     <button class="btn primary sm" data-action="new-animal">＋ 新建</button>
     <button class="btn ghost sm" data-action="batch-animal">批量建档</button>
     ${list.length ? `<button class="btn ghost sm" data-action="toggle-select-all">全选</button>` : ''}
   </div>`;
  const body = list.length
    ? `<div class="cards">${list.map(animalCard).join('')}</div>`
    : emptyState('🐭', '还没有动物档案', '点击"新建"或"批量建档"开始');
  const bar = selected.size ? `<div class="selbar">
    <span>已选 ${selected.size} 项</span>
    <div class="selbar-actions">
      <button class="btn ghost sm" data-action="batch-group">批量分组</button>
      <button class="btn danger sm" data-action="batch-delete">删除</button>
      <button class="btn ghost sm" data-action="clear-sel">取消</button>
    </div></div>` : '';
  return head + body + bar;
}
function animalCard(a) {
  const st = STATUS[a.status] || STATUS.pending;
  const step = nextStep(a);
  const sel = selected.has(a.id);
  return `<div class="acard ${sel ? 'sel' : ''}">
    <label class="acheck" data-action="sel" data-id="${a.id}"><input type="checkbox" ${sel ? 'checked' : ''}></label>
    <div class="acard-main" data-nav="#/animal/${a.id}">
      <div class="acard-top"><span class="acode">${esc(a.code || '未编号')}</span>
        <span class="badge" style="color:${st.color};background:${st.bg}">${st.label}</span></div>
      <div class="acard-meta">${esc(a.species || '—')}${a.strain ? ' · ' + esc(a.strain) : ''} · ${esc(a.sex || '—')} · ${esc(a.group || '未分组')}</div>
      <div class="acard-foot">${step ? `<span class="nextstep">下一步：${esc(step.name)}</span>` : `<span class="nextstep done">流程结束</span>`}</div>
    </div>
  </div>`;
}
function bindAnimals() {
  const s = document.getElementById('animalSearch');
  if (s) s.oninput = () => { animalQuery = s.value; const p = s.selectionStart; render(); const n = document.getElementById('animalSearch'); if (n) { n.focus(); n.setSelectionRange(p, p); } };
}

/* ===================== 视图：动物详情 ===================== */
function renderDetail(id) {
  const a = Store.get(id);
  if (!a) return emptyState('❓', '未找到该档案', '可能已被删除');
  const st = STATUS[a.status] || STATUS.pending;
  const cur = nextStep(a);
  const rows = [
    ['物种', a.species], ['品系', a.strain], ['性别', a.sex], ['组别', a.group],
    ['来源', a.source], ['体重', a.weight ? a.weight + ' g' : ''],
    ['出生日期', a.birthDate], ['造模时间', a.modelTime ? fmtDateTime(a.modelTime) : '']
  ];
  const info = rows.map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v ? esc(v) : '—'}</b></div>`).join('');
  const extra = a.status === 'dead' ? deathInfo(a) : (a.status === 'excluded' ? excludeInfo(a) : '');
  const timeline = CFG.steps.map(s => stepRow(a, s, cur)).join('');
  const canMark = a.status === 'active' || a.status === 'pending';
  return `
   <div class="detail-head">
     <div class="dh-top"><span class="dcode">${esc(a.code || '未编号')}</span>
       <span class="badge" style="color:${st.color};background:${st.bg}">${st.label}</span></div>
     ${a.notes ? `<div class="dh-notes">${esc(a.notes)}</div>` : ''}
     <div class="dh-actions">
       <button class="btn ghost sm" data-action="edit-animal" data-id="${a.id}">编辑信息</button>
       ${canMark ? `<button class="btn warn sm" data-action="death" data-id="${a.id}">标记死亡</button>
       <button class="btn warn sm" data-action="exclude" data-id="${a.id}">排除</button>` : ''}
       <button class="btn danger sm" data-action="del-animal" data-id="${a.id}">删除</button>
     </div>
   </div>
   <section class="block"><div class="block-head"><h3>基本信息</h3></div><div class="kvgrid">${info}</div></section>
   ${extra}
   <section class="block"><div class="block-head"><h3>实验流程</h3></div><div class="timeline">${timeline}</div></section>`;
}
function stepRow(a, s, cur) {
  const rec = a.records && a.records[s.key];
  const done = rec && rec.done;
  const isCur = cur && cur.key === s.key;
  const cls = done ? 'done' : (isCur ? 'current' : 'locked');
  let detail = '';
  if (done) detail = `<div class="tl-detail">${stepSummary(s.key, rec)}</div>`;
  else if (isCur) { const due = stepDue(a, s); detail = `<div class="tl-detail muted">计划：${due ? fmtDateTime(due) : '尽快'}（${relTime(due)}）</div>`; }
  const btn = done ? `<button class="btn ghost xs" data-action="step" data-key="${s.key}" data-id="${a.id}">查看/修改</button>`
    : (isCur ? `<button class="btn primary xs" data-action="step" data-key="${s.key}" data-id="${a.id}">记录</button>` : '');
  return `<div class="tl ${cls}" style="--c:${s.color}">
    <div class="tl-dot">${done ? '✓' : ''}</div>
    <div class="tl-body"><div class="tl-top"><b>${esc(s.name)}</b>${btn}</div>${detail}</div>
  </div>`;
}
function stepSummary(key, r) {
  if (key === 'surgery') return `${fmtDateTime(r.time)} · 麻醉:${esc(r.anesthesia || '—')} · ${esc(r.side || '—')}侧 · 线栓:${esc(r.suture || '—')}${r.occlusionMin ? ' · 缺血' + r.occlusionMin + 'min' : ''}${r.operator ? ' · ' + esc(r.operator) : ''}`;
  if (key === 'endpoint') return `${fmtDateTime(r.time)} · ${esc(r.method || '—')}${r.infarct != null ? ' · 梗死' + r.infarct + '%' : ''}`;
  const sc = NEURO[r.score] ? NEURO[r.score].short : '';
  return `${fmtDateTime(r.time)} · 评分 ${esc(String(r.score))}（${esc(sc)}）${r.weight ? ' · ' + r.weight + 'g' : ''}`;
}
function deathInfo(a) { return `<section class="block"><div class="callout danger"><b>已死亡</b> · ${fmtDateTime(a.deathTime)}${a.deathReason ? ' · ' + esc(a.deathReason) : ''}${a.deathNotes ? '<br>' + esc(a.deathNotes) : ''}</div></section>`; }
function excludeInfo(a) { return `<section class="block"><div class="callout warn"><b>已排除</b>${a.excludeReason ? ' · ' + esc(a.excludeReason) : ''}${a.excludeNotes ? '<br>' + esc(a.excludeNotes) : ''}</div></section>`; }

/* ===================== 视图：数据 ===================== */
function renderData() {
  const all = Store.all();
  const inReg = all.filter(a => a.status !== 'excluded').length;
  const active = all.filter(a => a.status === 'active').length;
  const completed = all.filter(a => a.status === 'completed').length;
  const dead = all.filter(a => a.status === 'dead').length;
  const tasks = buildTasks();
  const overdue = tasks.filter(t => t.status === 'overdue').length;
  const metrics = [
    { label: '在册动物', value: inReg, color: '#2D6CDF' },
    { label: '实验中', value: active, color: '#1971C2' },
    { label: '已完成', value: completed, color: '#2F9E44' },
    { label: '死亡', value: dead, color: '#E03131' },
    { label: '待处理', value: tasks.length, color: '#7C5CFC' },
    { label: '逾期', value: overdue, color: '#E8590C' }
  ];
  const gc = groupCounts();
  const palette = ['#2D6CDF', '#2F9E44', '#E8590C', '#7C5CFC', '#1098AD', '#E03131', '#F08C00', '#868E96'];
  gc.forEach((d, i) => d.color = palette[i % palette.length]);
  const sa = scoreAverages();
  return `
   <div class="metrics">${metrics.map(m => `<div class="metric"><b style="color:${m.color}">${m.value}</b><span>${m.label}</span></div>`).join('')}</div>
   <section class="block"><div class="block-head"><h3>组别分布</h3></div>
     <div class="card chart-card">${gc.length ? Charts.donut(gc) + legend(gc) : emptyInline('暂无数据')}</div></section>
   <section class="block"><div class="block-head"><h3>神经功能评分趋势（均分）</h3></div>
     <div class="card chart-card">${sa.some(s => s.n) ? Charts.bars(sa, { max: 4, suffix: '分' }) : emptyInline('暂无评分数据')}</div></section>
   <section class="block"><div class="block-head"><h3>数据管理</h3></div>
     <div class="datagrid">
       <button class="btn ghost" data-action="export-data">导出 JSON</button>
       <button class="btn ghost" data-action="import-data">导入 JSON</button>
       <button class="btn ghost" data-action="demo-data">载入示例</button>
       <button class="btn danger" data-action="clear-data">清空数据</button>
     </div></section>`;
}
function groupCounts() {
  const m = {};
  Store.all().filter(a => a.status !== 'excluded').forEach(a => { const g = a.group || '未分组'; m[g] = (m[g] || 0) + 1; });
  return Object.entries(m).map(([k, v]) => ({ label: k, value: v }));
}
function scoreAverages() {
  return ['score24', 'score48', 'score72'].map(k => {
    const vals = Store.all().map(a => a.records[k]).filter(r => r && r.done && r.score != null).map(r => Number(r.score));
    const avg = vals.length ? vals.reduce((s, x) => s + x, 0) / vals.length : 0;
    return { label: k.replace('score', '') + 'h', value: +avg.toFixed(2), n: vals.length };
  });
}
function legend(d) { return `<div class="legend">${d.map(x => `<span><i style="background:${x.color}"></i>${esc(x.label)} ${x.value}</span>`).join('')}</div>`; }

/* ===================== 表单字段构造 ===================== */
function field(label, control, req) { return `<div class="field"><span class="field-label">${esc(label)}${req ? ' <i>*</i>' : ''}</span>${control}</div>`; }
function fieldText(id, label, v, ph, req) { return field(label, `<input class="input" id="${id}" value="${esc(v || '')}" placeholder="${esc(ph || '请输入')}">`, req); }
function fieldNum(id, label, v, ph) { return field(label, `<input class="input" type="number" inputmode="decimal" id="${id}" value="${v == null ? '' : esc(String(v))}" placeholder="${esc(ph || '请输入')}">`); }
function fieldArea(id, label, v) { return field(label, `<textarea class="input area" id="${id}" placeholder="选填">${esc(v || '')}</textarea>`); }
function fieldCombo(id, label, opts, v, req) { return field(label, combo(id, opts, '请选择或输入', v), req); }
function fieldDT(id, label, ts) { return field(label, `<input class="input" type="datetime-local" id="${id}" value="${toLocalInput(ts)}">`); }
function fieldDate(id, label, v) { return field(label, `<input class="input" type="date" id="${id}" value="${esc(v || '')}">`); }
function fieldScore(id, label, v) {
  const opts = NEURO.map(n => `<option value="${n.v}" ${String(v) === String(n.v) ? 'selected' : ''}>${esc(n.label)}</option>`).join('');
  return field(label, `<select class="input" id="${id}"><option value="" ${v == null ? 'selected' : ''} disabled>请选择评分</option>${opts}</select>`, true);
}
function bindSpeciesStrain(spId, strId) {
  const sp = document.getElementById(spId); if (!sp) return;
  sp.addEventListener('input', () => {
    const c = document.getElementById(strId).closest('.combo');
    c.querySelector('.combo-panel').innerHTML = comboOpts(strainOpts(sp.value));
  });
}

/* ===================== 表单：建档 ===================== */
function openAnimalForm(a) {
  const v = a || {};
  const body = `<div class="form">
    ${fieldText('f_code', '编号', v.code, '如 SD-001', true)}
    ${fieldCombo('f_species', '物种', CFG.species, v.species)}
    ${fieldCombo('f_strain', '品系', strainOpts(v.species), v.strain)}
    ${fieldCombo('f_sex', '性别', CFG.sex, v.sex)}
    ${fieldCombo('f_group', '组别', CFG.group, v.group)}
    ${fieldCombo('f_source', '来源', CFG.source, v.source)}
    ${fieldNum('f_weight', '体重(g)', v.weight, '如 250')}
    ${fieldDate('f_birth', '出生日期', v.birthDate)}
    ${fieldArea('f_notes', '备注', v.notes)}
  </div>`;
  Modal.open({
    title: a ? '编辑档案' : '新建档案', body, okText: '保存',
    onMount() { bindSpeciesStrain('f_species', 'f_strain'); },
    onOk() {
      const code = val('f_code'); if (!code) { Toast('请填写编号'); return false; }
      const dup = Store.all().some(x => x.code === code && (!a || x.id !== a.id));
      if (dup) { Toast('编号已存在'); return false; }
      const data = { code, species: val('f_species'), strain: val('f_strain'), sex: val('f_sex'), group: val('f_group'), source: val('f_source'), weight: numv('f_weight'), birthDate: val('f_birth'), notes: val('f_notes') };
      if (a) Store.update(a.id, data); else Store.add(data);
      Modal.close(); render(); Toast('已保存');
    }
  });
}

/* ===================== 表单：批量建档 ===================== */
function batchCodes() {
  const prefix = val('b_prefix'), start = parseInt(val('b_start') || '1', 10), count = parseInt(val('b_count') || '0', 10), pad = parseInt(val('b_pad') || '0', 10);
  if (!(count > 0) || count > 500) return [];
  const list = [];
  for (let i = 0; i < count; i++) list.push(prefix + String(start + i).padStart(pad, '0'));
  return list;
}
function updateBatchPreview() {
  const list = batchCodes(), el = document.getElementById('b_preview'); if (!el) return;
  if (!list.length) { el.innerHTML = '<span class="muted">请设置编号规则</span>'; return; }
  el.innerHTML = list.slice(0, 8).map(c => `<span class="pchip">${esc(c)}</span>`).join('') + (list.length > 8 ? `<span class="muted">…共 ${list.length} 个</span>` : '');
}
function openBatchForm() {
  const body = `<div class="form">
    <div class="form-section">共同属性</div>
    ${fieldCombo('b_species', '物种', CFG.species)}
    ${fieldCombo('b_strain', '品系', strainOpts())}
    ${fieldCombo('b_sex', '性别', CFG.sex)}
    ${fieldCombo('b_group', '组别', CFG.group)}
    ${fieldCombo('b_source', '来源', CFG.source)}
    ${fieldDate('b_birth', '出生日期')}
    <div class="form-section">编号规则</div>
    <div class="row3">
      ${fieldText('b_prefix', '前缀', 'SD-', '前缀')}
      ${fieldNum('b_start', '起始号', 1)}
      ${fieldNum('b_count', '数量', 10)}
    </div>
    ${field('编号补零位数', `<input class="input" type="number" id="b_pad" value="3">`)}
    <div class="form-section">预览</div>
    <div class="preview" id="b_preview"></div>
  </div>`;
  Modal.open({
    title: '批量建档', body, okText: '生成',
    onMount() {
      bindSpeciesStrain('b_species', 'b_strain');
      ['b_prefix', 'b_start', 'b_count', 'b_pad'].forEach(id => { const e = document.getElementById(id); if (e) e.addEventListener('input', updateBatchPreview); });
      updateBatchPreview();
    },
    onOk() {
      const list = batchCodes();
      if (!list.length) { Toast('请设置有效的数量(1-500)'); return false; }
      const exist = new Set(Store.all().map(a => a.code));
      const dup = list.filter(c => exist.has(c));
      if (dup.length) { Toast(`存在重复编号：${dup.slice(0, 3).join('、')}…`); return false; }
      const common = { species: val('b_species'), strain: val('b_strain'), sex: val('b_sex'), group: val('b_group'), source: val('b_source'), birthDate: val('b_birth') };
      list.forEach(code => Store.add(Object.assign({ code }, common)));
      Modal.close(); render(); Toast(`已生成 ${list.length} 份档案`);
    }
  });
}

/* ===================== 表单：流程步骤 ===================== */
function openStepForm(a, key) {
  const r = (a.records && a.records[key]) || {};
  let body;
  if (key === 'surgery') {
    body = `<div class="form">
      ${fieldDT('s_time', '造模时间', r.time || Date.now())}
      ${fieldCombo('s_anes', '麻醉方式', CFG.anesthesia, r.anesthesia)}
      ${fieldCombo('s_side', '缺血侧', ['左', '右'], r.side)}
      ${fieldCombo('s_suture', '线栓型号', CFG.suture, r.suture)}
      ${fieldNum('s_occ', '缺血时长(min)', r.occlusionMin, '如 90')}
      ${fieldText('s_op', '术者', r.operator, '请输入术者姓名')}
      ${fieldArea('s_notes', '备注', r.notes)}
    </div>`;
  } else if (key === 'endpoint') {
    body = `<div class="form">
      ${fieldDT('e_time', '取材时间', r.time || Date.now())}
      ${fieldCombo('e_method', '取材方式', CFG.endpointMethod, r.method)}
      ${fieldNum('e_inf', '梗死体积(%)', r.infarct, '如 28.5')}
      ${fieldArea('e_notes', '备注', r.notes)}
    </div>`;
  } else {
    body = `<div class="form">
      ${fieldDT('c_time', '评分时间', r.time || Date.now())}
      ${fieldScore('c_score', '神经功能评分（Zea Longa）', r.score)}
      ${fieldNum('c_weight', '体重(g)', r.weight, '可选')}
      ${fieldArea('c_notes', '备注', r.notes)}
    </div>`;
  }
  Modal.open({
    title: stepName(key), body, okText: '保存',
    onOk() {
      let rec;
      if (key === 'surgery') {
        const t = fromLocalInput(val('s_time')); if (!t) { Toast('请填写造模时间'); return false; }
        rec = { time: t, anesthesia: val('s_anes'), side: val('s_side'), suture: val('s_suture'), occlusionMin: numv('s_occ'), operator: val('s_op'), notes: val('s_notes') };
      } else if (key === 'endpoint') {
        const t = fromLocalInput(val('e_time')); if (!t) { Toast('请填写取材时间'); return false; }
        rec = { time: t, method: val('e_method'), infarct: numv('e_inf'), notes: val('e_notes') };
      } else {
        const t = fromLocalInput(val('c_time')); const sc = val('c_score');
        if (sc === '') { Toast('请选择神经功能评分'); return false; }
        rec = { time: t, score: Number(sc), weight: numv('c_weight'), notes: val('c_notes') };
      }
      recordStep(a, key, rec); Modal.close(); render(); Toast('已保存');
    }
  });
}
function stepName(key) { const s = CFG.steps.find(x => x.key === key); return s ? s.name : key; }

/* ===================== 表单：死亡 / 排除 / 批量分组 ===================== */
function openDeath(a) {
  Modal.open({
    title: '标记死亡', okText: '确认', danger: true,
    body: `<div class="form">${fieldDT('d_time', '死亡时间', Date.now())}${fieldCombo('d_reason', '原因', CFG.deathReason)}${fieldArea('d_notes', '备注')}</div>`,
    onOk() { Store.update(a.id, { status: 'dead', deathTime: fromLocalInput(val('d_time')), deathReason: val('d_reason'), deathNotes: val('d_notes') }); Modal.close(); render(); Toast('已标记死亡'); }
  });
}
function openExclude(a) {
  Modal.open({
    title: '排除动物', okText: '确认', danger: true,
    body: `<div class="form">${fieldCombo('x_reason', '排除原因', CFG.excludeReason)}${fieldArea('x_notes', '备注')}</div>`,
    onOk() { Store.update(a.id, { status: 'excluded', excludeReason: val('x_reason'), excludeNotes: val('x_notes') }); Modal.close(); render(); Toast('已排除'); }
  });
}
function openBatchGroup() {
  Modal.open({
    title: '批量分组', okText: '应用',
    body: `<div class="form">${fieldCombo('bg_group', '设为组别', CFG.group)}</div>`,
    onOk() { const g = val('bg_group'); if (!g) { Toast('请选择组别'); return false; } selected.forEach(id => Store.update(id, { group: g })); selected.clear(); Modal.close(); render(); Toast('已更新'); }
  });
}

/* ===================== 数据导入导出 / 示例 ===================== */
function exportData() {
  const blob = new Blob([Store.export()], { type: 'application/json' });
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = `animal-data-${Date.now()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000); Toast('已导出');
}
function importData() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = () => {
    const f = inp.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => { try { Store.import(rd.result); render(); Toast('导入成功'); } catch (e) { Toast('导入失败：' + e.message); } };
    rd.readAsText(f);
  };
  inp.click();
}
function seedDemo() {
  const now = Date.now();
  for (let i = 1; i <= 4; i++) Store.add({ code: 'SD-' + String(i).padStart(3, '0'), species: '大鼠', strain: 'SD', sex: '雄', group: i <= 2 ? '模型组' : '假手术组', source: '维通利华', weight: 260 });
  for (let i = 5; i <= 8; i++) {
    const a = Store.add({ code: 'SD-' + String(i).padStart(3, '0'), species: '大鼠', strain: 'SD', sex: '雄', group: '给药组', source: '维通利华', weight: 255 });
    const mt = now - 30 * 36e5;
    Store.setRecord(a.id, 'surgery', { time: mt, anesthesia: '异氟烷', side: '右', suture: '2632A4', occlusionMin: 90, operator: '张三' });
    Store.update(a.id, { modelTime: mt, status: 'active' });
    Store.setRecord(a.id, 'score24', { time: mt + 24 * 36e5, score: 1 + (i % 3), weight: 248 });
  }
  render(); Toast('已载入示例数据');
}

/* ===================== 动作分发 ===================== */
function handleAction(action, data) {
  switch (action) {
    case 'new-animal': openAnimalForm(); break;
    case 'batch-animal': openBatchForm(); break;
    case 'edit-animal': openAnimalForm(Store.get(data.id)); break;
    case 'step': openStepForm(Store.get(data.id), data.key); break;
    case 'death': openDeath(Store.get(data.id)); break;
    case 'exclude': openExclude(Store.get(data.id)); break;
    case 'del-animal': Modal.confirm({ title: '删除档案', message: '确定删除该动物档案？此操作不可撤销。', danger: true, onOk() { Store.remove(data.id); go('#/animals'); Toast('已删除'); } }); break;
    case 'sel': selected.has(data.id) ? selected.delete(data.id) : selected.add(data.id); render(); break;
    case 'toggle-select-all': toggleSelectAll(); break;
    case 'clear-sel': selected.clear(); render(); break;
    case 'batch-delete': Modal.confirm({ title: '批量删除', message: `确定删除选中的 ${selected.size} 份档案？`, danger: true, onOk() { Store.removeMany([...selected]); selected.clear(); render(); Toast('已删除'); } }); break;
    case 'batch-group': openBatchGroup(); break;
    case 'export-data': exportData(); break;
    case 'import-data': importData(); break;
    case 'demo-data': seedDemo(); break;
    case 'clear-data': Modal.confirm({ title: '清空数据', message: '将删除全部档案，确定继续？', danger: true, onOk() { Store.clear(); selected.clear(); render(); Toast('已清空'); } }); break;
  }
}
function toggleSelectAll() {
  const ids = Store.all().filter(matchQuery).map(a => a.id);
  const allSel = ids.length && ids.every(id => selected.has(id));
  if (allSel) ids.forEach(id => selected.delete(id)); else ids.forEach(id => selected.add(id));
  render();
}

/* ===================== 路由 / 渲染 ===================== */
function setAppbar(route) {
  const titles = { home: '首页', animals: '动物档案', tasks: '任务', data: '数据', animal: '动物详情' };
  document.getElementById('appTitle').textContent = titles[route] || '';
  document.getElementById('btnBack').hidden = route !== 'animal';
  document.querySelectorAll('.tabbar a').forEach(t =>
    t.classList.toggle('active', t.dataset.tab === route || (route === 'animal' && t.dataset.tab === 'animals')));
}
function render() {
  const hash = location.hash || '#/home';
  const parts = hash.split('/'); const route = parts[1] || 'home'; const id = parts[2];
  if (route !== 'animals') selected.clear();
  setAppbar(route);
  const view = document.getElementById('view');
  let html = '';
  if (route === 'home') html = renderHome();
  else if (route === 'animals') html = renderAnimals();
  else if (route === 'animal') html = renderDetail(id);
  else if (route === 'tasks') html = renderTasks();
  else if (route === 'data') html = renderData();
  else html = renderHome();
  view.innerHTML = html;
  window.scrollTo(0, 0);
  if (route === 'animals') bindAnimals();
}
function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

/* 全局点击分发 */
document.addEventListener('click', e => {
  const nav = e.target.closest('[data-nav]'); if (nav) { go(nav.dataset.nav); return; }
  const act = e.target.closest('[data-action]'); if (act) handleAction(act.dataset.action, act.dataset);
});

window.addEventListener('hashchange', render);
document.getElementById('btnBack').addEventListener('click', () => { history.length > 1 ? history.back() : go('#/animals'); });

/* 启动 */
if (!location.hash) location.hash = '#/home';
render();