(() => {
  const $ = (s) => document.querySelector(s);
  const LAB = { market: {}, type: {}, status: {}, stage: {}, gran: { day: '日', week: '周', month: '月', year: '年' } };
  const MARKET_ORDER = ['SSE', 'SZSE', 'BSE', 'NEEQ'];
  const TYPE_ORDER = ['IPO', 'REFINANCE', 'MA', 'NEEQ_LISTING'];
  const STATUS_ORDER = ['ACCEPTED', 'REVIEWING', 'PASSED', 'PENDING_REG', 'REGISTERED', 'TERMINATED'];
  const STATUS_COLOR = { ACCEPTED: '#3A6EA5', REVIEWING: '#0F766E', PASSED: '#5B4BE0', PENDING_REG: '#B07A2A', REGISTERED: '#2E7D32', TERMINATED: '#A3402C' };
  const STAGE_COLORS = {
    '已受理': '#93C5FD', '已问询': '#60A5FA', '已回复': '#3B82F6', '上市委会议': '#A78BFA',
    '补充审核': '#C4B5FD', '中止及财报更新': '#FBBF24', '提交注册': '#F97316',
    '注册结果': '#34D399', '审核结果': '#10B981', '已发行': '#14B8A6',
    '已启动发行': '#F59E0B', '已上市': '#0D9488',
    '终止': '#F87171', '其他': '#CBD5E1',
  };
  const BOARD_COLORS = {
    '上交所主板': '#1D4ED8', '上交所科创板': '#8B5CF6', '深交所主板': '#0EA5E9',
    '深交所创业板': '#F59E0B', '北交所': '#10B981', '新三板': '#94A3B8',
  };
  const BOARD_FULL = {
    'SSE|主板': '上交所主板', 'SSE|科创板': '上交所科创板',
    'SZSE|主板': '深交所主板', 'SZSE|创业板': '深交所创业板',
    'BSE|北交所': '北交所', 'NEEQ|新三板': '新三板',
  };
  const boardFull = (market, board) => BOARD_FULL[`${market}|${board}`] || board || '';
  const FLOW_DEFS = {
    accepted: { name: '新增受理', color: '#3B82F6' },
    passed: { name: '上市委会议通过', color: '#8B5CF6' },
    submit: { name: '提交注册', color: '#F59E0B' },
    registered: { name: '取得批文', color: '#10B981' },
    reviewing: { name: '期末在审', color: '#0EA5E9' },
    pendingReg: { name: '期末待注册', color: '#D97706' },
    terminated: { name: '终止审核', color: '#EF4444' },
  };
  let lastStats = null;
  let effRange = '1m';
  let effMarkets = [];
  const state = { gran: 'month', range: '1y', markets: [], types: [], sponsor: '', flow: 'all', reviewResult: '', changeDays: 14 };
  const tbl = {
    frm: '', to: '', q: '', markets: [], boards: [], types: [], stages: [], region: [],
    sponsor: '', page: 1, pageSize: 20, total: 0,
  };
  const charts = {};
  const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const num = (v) => (v == null ? 0 : Number(v)).toLocaleString('zh-CN');
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const qmark = (tip) => (tip ? `<span class="q" data-tip="${esc(tip)}">?</span>` : '');

  const H2_TIPS = {
    '审核状态走势': '按日/周/月/年统计区间内受理、过会、提交注册、注册与终止数量；期末在审、期末待注册为时点值。数据来自沪深北交易所审核项目页，历史存量含 iFinD 补充。',
    '审核状态分布': '选定期间内有状态或日期变动的项目，按当前状态与市场汇总；点击色块可查看项目。',
    '板块构成': '期间过会与期末在审项目按交易所 × 板块拆分；新三板为推荐挂牌。',
    '保荐机构过会项目排行榜': '区间内上市委审议通过的项目按保荐机构统计；联合保荐每家各计一次；仅统计有保荐机构的项目。',
    '过会项目行业分布': '区间内过会项目按证监会行业大类统计；排除推荐挂牌企业；行业未披露的项目不参与排名。',
    '审核阶段 × 板块全景（IPO）': '全部 IPO 按当前审核阶段统计，不受顶部时间筛选影响；点击数字可查看项目。',
    '板块月度热力': '近 12 个月各板块上市委会议通过、注册生效数量。',
    'IPO 过会与注册效率': '仅 IPO；受理→过会、过会→注册为自然日，未扣除中止期间；使用独立统计区间，不随顶部筛选变化。',
    '上市委审议': '区间内上会 IPO 项目按审议结果分类；通过率 = 通过家数 / 上会家数；已进入注册环节视为通过。',
    '新股发行动态': '区间内启动发行的 IPO；募资为招股说明书预计募集资金，不是实际募资额。',
    '行政处罚与监管措施': '证监会及派出机构、沪深北交易所、股转系统公开的行政处罚、监管措施与纪律处分。',
    '项目明细': '全类型项目，按更新日期倒序；空白日期表示尚未披露；点击行查看详情与证据链。',
    '近期动态': '按受理、过会、提交注册、注册、终止、发行日期汇总最近 N 天的关键节点变动；同一项目同日多项变动合并；数据来自交易所审核项目页与 iFinD 补充。',
    '中介机构竞争格局': '区间内有变动的项目按保荐机构、律师事务所或会计师事务所汇总；过会率=过会/上会；市占率=该机构过会数/全部过会数；联合保荐每家各计一次。',
    '问询与回复': '区间内收到问询的项目；回复天数=回复日期-问询日期（自然日）；平均轮次仅基于有轮次数据的项目，不代表全部。',
  };

  function injectH2Tips() {
    document.querySelectorAll('.paper-head h2').forEach((h2) => {
      const key = h2.textContent.trim();
      const tip = H2_TIPS[key];
      if (tip && !h2.querySelector('.q')) h2.insertAdjacentHTML('beforeend', qmark(tip));
    });
  }

  function bindTips() {
    if (document.body.dataset.tipBound) return;
    document.body.dataset.tipBound = '1';
    const tip = document.createElement('div');
    tip.className = 'q-tip';
    document.body.appendChild(tip);
    document.addEventListener('mouseover', (e) => {
      const q = e.target.closest('.q[data-tip]');
      if (!q) return;
      tip.textContent = q.dataset.tip;
      tip.classList.add('on');
    });
    document.addEventListener('mousemove', (e) => {
      if (!tip.classList.contains('on')) return;
      const pad = 14;
      let x = e.clientX + pad;
      let y = e.clientY + pad;
      const w = tip.offsetWidth;
      const h = tip.offsetHeight;
      if (x + w > window.innerWidth - 8) x = e.clientX - w - pad;
      if (y + h > window.innerHeight - 8) y = e.clientY - h - pad;
      tip.style.left = `${x}px`;
      tip.style.top = `${y}px`;
    });
    document.addEventListener('mouseout', (e) => {
      if (e.target.closest('.q[data-tip]')) tip.classList.remove('on');
    });
  }
  const label = (kind, key) => (LAB[kind] || {})[key] || key || '—';
  const flowKey = () => (state.flow.startsWith('stage:') ? state.flow.slice(6) : state.flow);
  const flowInfo = () => (state.flow.startsWith('stage:')
    ? { name: state.flow.slice(6), color: STAGE_COLORS[state.flow.slice(6)] || '#CBD5E1' }
    : (FLOW_DEFS[state.flow] || FLOW_DEFS.accepted));
  const flowValue = (row, key) => (key.startsWith('stage:')
    ? ((row.stages || {})[key.slice(6)] || 0)
    : (row[key] || 0));

  function stagePill(stage, raw) {
    const c = STAGE_COLORS[stage] || '#CBD5E1';
    const text = stage === '注册结果' ? '已注册' : (stage || '其他');
    return `<span class="pill" title="${esc(raw || '')}" style="color:${c};background:${c}1f;border-color:${c}55">${esc(text)}</span>`;
  }

  const STATIC = { on: false, items: [], meta: null, extras: null, profileIds: null, docIds: null, docs: null };
  const PEN_SOURCES = [['ALL', '全部来源'], ['CSRC', '证监会'], ['LOCAL', '派出机构'],
    ['SSE', '上交所'], ['SZSE', '深交所'], ['BSE', '北交所'], ['NEEQ', '股转']];
  const penState = { source: 'ALL', cat: '', q: '', page: 1, pageSize: 20, items: [] };
  const slug = (id) => String(id == null ? '' : id).replace(/[^0-9A-Za-z_-]/g, '_');

  async function staticApi(path, params) {
    const p = params || {};
    if (path === '/api/meta') return STATIC.meta;
    if (path === '/api/stats') return StatEngine.compute(STATIC.items, p);
    if (path === '/api/sponsors') return StatEngine.sponsors(STATIC.items, p);
    if (path === '/api/projects') return StatEngine.query(STATIC.items, p);
    if (path === '/api/board-projects') return StatEngine.boardProjects(STATIC.items, p);
    if (path === '/api/chart-projects') return StatEngine.chartProjects(STATIC.items, p);
    if (path === '/api/review-meetings') return StatEngine.reviewMeetings(STATIC.items, p);
    if (path === '/api/issue-dynamics') return StatEngine.issueDynamics(STATIC.items, p);
    if (path === '/api/changes') return StatEngine.recentChanges(STATIC.items, p);
    if (path === '/api/agencies') return StatEngine.agencies(STATIC.items, p);
    if (path === '/api/inquiry-stats') return StatEngine.inquiryStats(STATIC.items, p);
    const prof = path.match(/^\/api\/projects\/(.+)\/profile$/);
    if (prof) {
      const id = decodeURIComponent(prof[1]);
      const r = await fetch(`data/profiles/${slug(id)}.json`, { cache: 'no-store' });
      if (!r.ok) return { available: false, reason: '该项目的申报文件尚未收录' };
      return r.json();
    }
    const docs = path.match(/^\/api\/projects\/(.+)\/documents$/);
    if (docs) {
      const id = decodeURIComponent(docs[1]);
      if (!STATIC.docs) {
        STATIC.docs = await fetch('data/project_docs.json', { cache: 'no-store' })
          .then((x) => (x.ok ? x.json() : { items: {} }))
          .then((d) => d.items || {})
          .catch(() => ({}));
      }
      const items = STATIC.docs[id] || [];
      return { total: items.length, items };
    }
    const one = path.match(/^\/api\/projects\/(.+)$/);
    if (one) {
      const id = decodeURIComponent(one[1]);
      const hit = STATIC.items.find((x) => x.id === id);
      if (!hit) throw new Error('项目不存在');
      if (!STATIC.extras) {
        STATIC.extras = await fetch('data/extras.json', { cache: 'no-store' })
          .then((x) => (x.ok ? x.json() : {}))
          .catch(() => ({}));
      }
      return { ...hit, extra: STATIC.extras[id] || {} };
    }
    throw new Error('静态站点不支持该接口');
  }

  async function boot() {
    STATIC.on = document.body.dataset.static === '1';
    if (!STATIC.on) return;
    const [proj, meta, profIds, docIds] = await Promise.all([
      fetch('data/projects.json', { cache: 'no-store' }).then((x) => x.json()),
      fetch('data/meta.json', { cache: 'no-store' }).then((x) => x.json()),
      fetch('data/profiles.json', { cache: 'no-store' }).then((x) => x.json()).catch(() => []),
      fetch('data/profile_docs.json', { cache: 'no-store' }).then((x) => x.json()).catch(() => []),
    ]);
    STATIC.items = proj.items || [];
    STATIC.meta = meta;
    STATIC.profileIds = new Set(profIds || []);
    STATIC.docIds = new Set(docIds || []);
  }

  const fullName = (p) => {
    const n = (p && p.name) || '';
    const s = ((p && p.short_name) || '').trim();
    return s && n && n !== s ? `${n}（${s}）` : n;
  };

  async function api(path, params, opts) {
    if (STATIC.on) return staticApi(path, params);
    const url = new URL(path, location.origin);
    Object.entries(params || {}).forEach(([k, v]) => { if (v !== '' && v != null) url.searchParams.set(k, v); });
    const res = await fetch(url, opts);
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.ok === false) throw new Error(json.detail || `请求失败 ${res.status}`);
    return json.data;
  }

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2400);
  }

  function rangeDates() {
    const end = new Date();
    if (state.range === 'all') return { frm: '', to: '' };
    if (state.range === 'custom') {
      return { frm: $('#fromDate').value || '', to: $('#toDate').value || '' };
    }
    const days = { '1m': 30, '3m': 91, '1y': 365 }[state.range] || 365;
    const start = new Date(end.getTime() - days * 86400000);
    return { frm: fmt(start), to: fmt(end) };
  }

  function effBounds() {
    const end = new Date();
    if (effRange === 'all') return { effFrm: '2000-01-01', effTo: fmt(end) };
    if (effRange === 'custom') {
      const f = $('#effFrom').value;
      const t = $('#effTo').value;
      if (f && t) return { effFrm: f, effTo: t };
      return { effFrm: fmt(new Date(end.getTime() - 30 * 86400000)), effTo: fmt(end) };
    }
    const days = { '1m': 30, '3m': 91, '1y': 365 }[effRange] || 30;
    return { effFrm: fmt(new Date(end.getTime() - days * 86400000)), effTo: fmt(end) };
  }

  function filters() {
    const r = rangeDates();
    const p = { frm: r.frm, to: r.to, markets: state.markets.join(','), types: state.types.join(',') };
    if (state.sponsor) p.sponsor = state.sponsor;
    return p;
  }

  function tblParams() {
    return {
      frm: tbl.frm, to: tbl.to, markets: tbl.markets.join(','), types: tbl.types.join(','),
      board: tbl.boards.join(','), stage: tbl.stages.join(','), sponsor: tbl.sponsor, q: tbl.q,
      region: tbl.region.join(','),
    };
  }

  /* ---------- 多选下拉 ---------- */
  const MS = {};
  function optionHtml(m, o) {
    return `<label class="ms-opt"><input type="checkbox" value="${esc(o.v)}"${m.set.has(o.v) ? ' checked' : ''}><span>${esc(o.t)}</span></label>`;
  }

  function listHtml(m) {
    const kw = (m.keyword || '').trim().toLowerCase();
    const opts = kw
      ? m.options.filter((o) => String(o.t).toLowerCase().includes(kw) || String(o.v).toLowerCase().includes(kw))
      : m.options;
    if (!opts.length) return '<div class="ms-empty">无匹配选项</div>';
    return opts.map((o) => optionHtml(m, o)).join('');
  }

  function renderMulti(key) {
    const m = MS[key];
    const picked = [...m.set];
    const text = picked.length === 0 ? m.placeholder
      : (picked.length === 1 ? (m.options.find((o) => o.v === picked[0]) || {}).t || picked[0] : `已选 ${picked.length} 项`);
    const title = picked.map((v) => (m.options.find((o) => o.v === v) || {}).t || v).join('、');
    m.el.innerHTML = `<button type="button" class="ms-btn${picked.length ? ' active' : ''}" title="${esc(title)}"><span>${esc(text)}</span><i>▼</i></button>
      <div class="ms-pop">
        <input class="ms-search" placeholder="搜索选项" value="${esc(m.keyword || '')}">
        <label class="ms-opt all"><input type="checkbox" data-all${picked.length === 0 ? ' checked' : ''}><span>${esc(m.placeholder)}</span></label>
        <div class="ms-list">${listHtml(m)}</div>
      </div>`;
  }

  function initMulti(key, sel, placeholder, options) {
    MS[key] = { el: $(sel), placeholder, options, set: new Set(), keyword: '' };
    renderMulti(key);
  }

  function bindMulti() {
    if (!Object.keys(MS).length || document.body.dataset.msBound) return;
    document.body.dataset.msBound = '1';
    Object.keys(MS).forEach((key) => {
      const m = MS[key];
      m.el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (e.target.closest('.ms-btn')) {
          const wasOpen = m.el.classList.contains('open');
          Object.values(MS).forEach((x) => x.el.classList.remove('open'));
          if (!wasOpen) {
            m.el.classList.add('open');
            const s = m.el.querySelector('.ms-search');
            if (s) s.focus();
          }
          return;
        }
        const lab = e.target.closest('.ms-opt');
        if (!lab) return;
        if (lab.classList.contains('all')) {
          m.set.clear();
        } else {
          const v = lab.querySelector('input').value;
          if (m.set.has(v)) m.set.delete(v); else m.set.add(v);
        }
        tbl[key] = [...m.set];
        renderMulti(key);
        m.el.classList.add('open');
        const s = m.el.querySelector('.ms-search');
        if (s && m.keyword) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
        tbl.page = 1;
        loadTable();
      });
      m.el.addEventListener('input', (e) => {
        if (!e.target.classList.contains('ms-search')) return;
        m.keyword = e.target.value;
        const list = m.el.querySelector('.ms-list');
        if (list) list.innerHTML = listHtml(m);
      });
    });
    document.addEventListener('click', (e) => {
      Object.values(MS).forEach((m) => { if (!m.el.contains(e.target)) m.el.classList.remove('open'); });
    });
  }

  /* ---------- meta / chips ---------- */
  async function loadMeta() {
    const m = await api('/api/meta');
    m.markets.forEach((x) => LAB.market[x.key] = x.label);
    m.types.forEach((x) => LAB.type[x.key] = x.label);
    m.statuses.forEach((x) => LAB.status[x.key] = x.label);
    const stageCounts = m.stageCounts || {};
    const stages = m.stages.filter((x) => (stageCounts[x.key] || 0) > 0);
    stages.forEach((x) => LAB.stage[x.key] = x.label);

    $('#marketChips').innerHTML = `<button class="chip all on" data-market="">全部</button>` +
      m.markets.map((x) => `<button class="chip" data-market="${x.key}">${esc(x.label)}</button>`).join('');
    $('#effMarketChips').innerHTML = `<button class="chip all on" data-market="">全部</button>` +
      m.markets.map((x) => `<button class="chip" data-market="${x.key}">${esc(x.label)}</button>`).join('');
    $('#typeChips').innerHTML = `<button class="chip all on" data-type="">全部</button>` +
      m.types.map((x) => `<button class="chip" data-type="${x.key}">${esc(x.label)}</button>`).join('');
    const prevSel = (k) => (MS[k] ? [...MS[k].set] : []);
    initMulti('markets', '#msMarket', '全部市场', m.markets.map((x) => ({ v: x.key, t: x.label })));
    initMulti('boards', '#msBoard', '全部板块',
      ['主板', '科创板', '创业板', '北交所', '新三板'].map((b) => ({ v: b, t: b })));
    const typeCount = {};
    (STATIC.items || []).forEach((p) => {
      const k = p.ref_type || label('type', p.type);
      if (k) typeCount[k] = (typeCount[k] || 0) + 1;
    });
    const typeOpts = Object.keys(typeCount).length
      ? Object.keys(typeCount).sort((a, b) => typeCount[b] - typeCount[a] || a.localeCompare(b)).map((t) => ({ v: t, t }))
      : m.types.map((x) => ({ v: x.label, t: x.label }));
    initMulti('types', '#msType', '全部类型', typeOpts);
    initMulti('stages', '#msStage', '全部阶段', stages.map((x) => ({ v: x.key, t: x.label })));
    initMulti('region', '#msRegion', '全部注册地', (m.regions || []).map((r) => ({ v: r, t: r })));
    ['markets', 'boards', 'types', 'stages', 'region'].forEach((k) => {
      prevSel(k).forEach((v) => MS[k].set.add(v));
      renderMulti(k);
    });
    $('#sponsorList').innerHTML = (m.sponsors || []).slice(0, 400).map((s) => `<option value="${esc(s)}">`).join('');

    $('#syncChips').innerHTML = (m.sync || []).filter((s) => s.source !== 'csrc_eid').map((s) => {
      const name = { sse: '上交所', szse: '深交所', bse: '北交所', neeq: '股转', ipo_issue: '发行上市', penalties: '处罚信息' }[s.source] || s.source;
      return `<span class="s${s.ok ? '' : ' bad'}">${name} ${s.records ? `<b>${num(s.records)}</b> 条更新` : '无变化'} · ${esc((s.finished_at || '').slice(5, 16))}</span>`;
    }).join('') + `<span class="s">入库 <b>${num(m.total)}</b> 项</span>`;

    const d = new Date();
    $('#today').textContent = `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 · 数据截至 ${m.range && m.range.to ? m.range.to : '—'}`;
    bindMulti();
    return m;
  }

  /* ---------- main ---------- */
  let loadSeq = 0;

  async function load() {
    const seq = ++loadSeq;
    const p = filters(false);
    try {
      const [stats, passedTotal] = await Promise.all([
        api('/api/stats', { ...p, ...effBounds(), effMarkets: effMarkets.join(','), gran: state.gran }),
        api('/api/projects', { ...p, pageSize: 1 }),
      ]);
      if (seq !== loadSeq) return;
      lastStats = stats;
      renderKpi(stats);
      renderMain(stats);
      renderStatusChart(stats);
      renderBoardMix(stats);
      renderHeatmap(stats);
      renderEfficiency(stats);
      renderSponsorBoard();
      renderIndustryBoard(stats);
      renderStageMatrix(stats);
      loadReviewMeetings();
      loadIssueDynamics();
      loadChanges();
      loadAgencies();
      loadInquiry();
      state.total = passedTotal.total;
    } catch (e) { toast(e.message); }
  }

  function renderKpi(s) {
    const k = s.kpi;
    const items = [
      ['c1', '新增受理', k.accepted, '区间内首次受理', '区间内受理日期落在统计区间内的项目数；不含区间外受理的项目。'],
      ['c2', '期末在审', k.reviewing, '含受理、问询、回复、中止', '截至区间末已受理、尚未过会、注册或终止的项目；为时点口径。'],
      ['c3', '期间过会', k.passed, '上市委审议通过', '区间内上市委会议审议通过的项目数；按过会日期统计。'],
      ['c4', '期末待注册', k.pendingReg, '过会未注册', '截至区间末已过会、尚未注册生效或终止的项目；为时点口径。'],
      ['c5', '期间注册', k.registered, '注册生效', '区间内注册生效的项目数；终止注册、不予注册不计入。'],
      ['c6', '期间终止', k.terminated, '终止 / 不予注册', '区间内终止审核或不予注册的项目数；按终止日期统计。'],
    ];
    $('#kpis').innerHTML = items.map(([c, t, v, n, tip]) =>
      `<div class="kpi ${c}"><div class="k">${t}${qmark(tip)}</div><div class="v">${num(v)}</div><div class="n">${n}</div></div>`).join('');
    const note = state.flow === 'all' ? '柱：受理 / 过会 / 取得批文（堆叠）' : `当前：${flowInfo().name}`;
    $('#legendNote').textContent = `${note} · ${s.from} — ${s.to} · ${num(s.projectCount)} 个有变动项目`;
  }

  const axisCommon = {
    axisLine: { lineStyle: { color: '#D8D3C7' } },
    axisTick: { show: false },
    axisLabel: { color: '#6C736B', fontSize: 11 },
    splitLine: { lineStyle: { color: '#F0EDE5' } },
  };

  function renderMain(s) {
    const labels = s.series.map((x) => x.label);
    const all = state.flow === 'all';
    const keys = all ? ['accepted', 'passed', 'registered'] : [state.flow];
    const info = flowInfo();
    const labelStyle = {
      show: false, position: 'top', distance: 4, fontSize: 10, color: '#4B5563',
      formatter: (p) => (p.value ? num(p.value) : ''),
    };
    const series = all
      ? keys.map((key, i) => ({
          name: FLOW_DEFS[key].name, type: 'bar', stack: 'flow', barMaxWidth: 24,
          itemStyle: { color: FLOW_DEFS[key].color, borderRadius: i === keys.length - 1 ? [3, 3, 0, 0] : 0 },
          emphasis: { focus: 'series' }, label: { ...labelStyle }, cursor: 'pointer',
          data: s.series.map((x) => x[key] || 0),
        }))
      : [{
          name: info.name, type: 'line', smooth: true, symbol: 'circle', symbolSize: 5,
          lineStyle: { color: info.color, width: 2.5 },
          itemStyle: { color: info.color },
          areaStyle: { color: info.color, opacity: 0.08 },
          label: { ...labelStyle },
          cursor: 'pointer',
          data: s.series.map((x) => flowValue(x, state.flow)),
        }];
    const opt = {
      animationDuration: 500,
      grid: { left: 46, right: 18, top: all ? 46 : 24, bottom: labels.length > 30 ? 46 : 24 },
      tooltip: {
        trigger: 'item', textStyle: { fontSize: 12 }, confine: true,
        formatter: (p) => {
          const key = all ? keys[p.seriesIndex] : state.flow;
          const name = FLOW_DEFS[key] ? FLOW_DEFS[key].name : (key.startsWith('stage:') ? key.slice(6) : key);
          const row = s.series[p.dataIndex] || {};
          return `${esc(row.label || '')}<br><b>${esc(name)}</b>：${num(p.value)} 项`;
        },
      },
      legend: all ? { top: 0, left: 0, itemWidth: 9, itemHeight: 8, textStyle: { color: '#6B7280', fontSize: 11 }, data: keys.map((k) => FLOW_DEFS[k].name) } : { show: false },
      xAxis: { type: 'category', data: labels, ...axisCommon, axisLabel: { ...axisCommon.axisLabel, hideOverlap: true, interval: labels.length > 24 ? 'auto' : 0 } },
      yAxis: { type: 'value', ...axisCommon },
      dataZoom: labels.length > 30 ? [{ type: 'inside' }, { type: 'slider', height: 14, bottom: 8, borderColor: '#E5E7EB', fillerColor: 'rgba(154,24,49,.08)', handleSize: 12 }] : [],
      series,
    };
    charts.main.setOption(opt, true);
  }

  function renderEfficiency(s) {
    const tbody = $('#effTable tbody');
    if (!tbody) return;
    const rows = s.efficiency || [];
    const f = (v) => (v == null ? '—' : Number(v).toFixed(1));
    const cell = (x, n, basis, text) => (n > 0
      ? `<td class="num eff-link" data-basis="${basis}" data-market="${esc(x.market)}" data-board="${esc(boardFull(x.market, x.board))}" title="点击查看项目明细">${text}</td>`
      : `<td class="num">${text}</td>`);
    tbody.innerHTML = rows.length ? rows.map((x) => `<tr>
        <td>${esc(label('market', x.market))}</td>
        <td>${esc(x.board || '—')}</td>
        ${cell(x, x.passN, 'passed', num(x.passN))}<td class="num">${f(x.passP25)}</td><td class="num">${f(x.passMed)}</td><td class="num">${f(x.passP75)}</td><td class="num">${f(x.passAvg)}</td>
        ${cell(x, x.regN, 'registered', num(x.regN))}<td class="num">${f(x.regP25)}</td><td class="num">${f(x.regMed)}</td><td class="num">${f(x.regP75)}</td><td class="num">${f(x.regAvg)}</td>
      </tr>`).join('') : '<tr><td colspan="12" class="empty">该期间无完成过会或注册的 IPO 项目</td></tr>';
    $('#effMeta').textContent = `独立区间：${s.effFrom || s.from} — ${s.effTo || s.to} · 仅 IPO · 按交易所 × 板块`;
  }

  async function loadPenalties() {
    try {
      let items = [];
      if (STATIC.on) {
        const r = await fetch('data/penalties.json', { cache: 'no-store' });
        items = r.ok ? ((await r.json()).items || []) : [];
      } else {
        const d = await api('/api/penalties', { page: 1, pageSize: 50000 });
        items = d.items || [];
      }
      penState.items = items;
      const cats = [...new Set(items.map((x) => x.category).filter(Boolean))];
      $('#penCat').innerHTML = '<option value="">全部类别</option>' +
        cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
      penState.page = 1;
      renderPenalties();
    } catch (e) {
      $('#penMeta').textContent = `处罚数据加载失败：${e.message}`;
    }
  }

  function penFiltered() {
    const q = penState.q.trim().toLowerCase();
    return penState.items.filter((x) => {
      if (penState.source === 'CSRC' && !(x.source === 'CSRC' && x.agency === '中国证监会')) return false;
      if (penState.source === 'LOCAL' && !(x.source === 'CSRC' && x.agency !== '中国证监会')) return false;
      if (['SSE', 'SZSE', 'BSE', 'NEEQ'].includes(penState.source) && x.source !== penState.source) return false;
      if (penState.cat && x.category !== penState.cat) return false;
      if (q && ![x.title, x.agency, x.subject, x.doc_no].some((v) => (v || '').toLowerCase().includes(q))) return false;
      return true;
    });
  }

  function renderPenalties() {
    const rows = penFiltered();
    const pages = Math.max(1, Math.ceil(rows.length / penState.pageSize));
    if (penState.page > pages) penState.page = pages;
    const start = (penState.page - 1) * penState.pageSize;
    const pageRows = rows.slice(start, start + penState.pageSize);
    $('#penTable tbody').innerHTML = pageRows.length ? pageRows.map((x) => `<tr>
        <td class="n">${esc(x.publish_date || '—')}</td>
        <td class="n">${esc(x.agency || '—')}</td>
        <td><span class="pen-tag">${esc(x.category || '—')}</span></td>
        <td class="pen-title">${x.url
    ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title || '（无标题）')}</a>`
    : esc(x.title || '—')}</td>
        <td class="n">${esc(x.doc_no || '—')}</td>
        <td class="n">${esc(x.subject || '—')}</td>
        <td class="num">${x.url ? `<a class="pen-link" href="${esc(x.url)}" target="_blank" rel="noopener">查看</a>` : '—'}</td>
      </tr>`).join('') : '<tr><td colspan="7" class="empty">当前条件下没有处罚记录</td></tr>';
    $('#penMeta').textContent = `共 ${num(penState.items.length)} 条 · 当前筛选 ${num(rows.length)} 条`
      + `${rows.length ? ` · 显示第 ${start + 1}–${Math.min(start + penState.pageSize, rows.length)} 条` : ''}`
      + ' · 来源：证监会及派出机构、沪深北交易所、股转公司';
    $('#penPage').textContent = `第 ${penState.page} / ${pages} 页`;
    $('#penPrev').disabled = penState.page <= 1;
    $('#penNext').disabled = penState.page >= pages;
  }

  function renderStatusChart(s) {
    const rows = s.statusBoard || [];
    const box = $('#statusChart');
    const legend = $('#statusLegend');
    if (!rows.length) {
      box.innerHTML = '<div class="mix-empty">当前筛选条件下暂无项目</div>';
      legend.innerHTML = '';
      return;
    }
    const all = ['已受理', '已问询', '已回复', '上市委会议', '补充审核', '中止及财报更新',
      '提交注册', '已发行', '其他'];
    const stages = all.filter((st) => rows.some((r) => (r.stages || {})[st]));
    const maxTotal = Math.max(1, ...rows.map((r) => stages.reduce((a, k) => a + ((r.stages || {})[k] || 0), 0)));
    box.innerHTML = rows.map((r) => {
      const st = r.stages || {};
      const total = stages.reduce((a, k) => a + (st[k] || 0), 0);
      if (!total) return '';
      const segs = stages.map((k) => {
        const v = st[k] || 0;
        if (!v) return '';
        const pct = v / total * 100;
        return `<span class="mix-seg" style="width:${pct.toFixed(3)}%;background:${STAGE_COLORS[k] || '#CBD5E1'}"`
          + ` data-market="${r.market}" data-stage="${esc(k)}" data-pct="${pct.toFixed(1)}"`
          + ` data-label="${esc(`${label('market', r.market)} · ${k}`)}" data-value="${v}"></span>`;
      }).join('');
      return `<div class="mix-row"><span class="mix-name">${esc(label('market', r.market))}</span>`
        + `<div class="mix-track" style="width:${(total / maxTotal * 100).toFixed(2)}%;justify-self:start">${segs}</div>`
        + `<span class="mix-total">${num(total)}</span></div>`;
    }).join('');
    legend.innerHTML = stages.map((k) => `<span class="ld"><i style="background:${STAGE_COLORS[k] || '#CBD5E1'}"></i>${esc(k)}</span>`).join('');
  }

  function renderBoardMix(s) {
    const block = (title, mix, basis) => {
      const items = (mix || []).filter((x) => x.value > 0);
      const total = items.reduce((a, b) => a + b.value, 0);
      if (!total) {
        return `<div class="mix-block"><div class="mix-head"><span>${title}</span><b>0<em>项</em></b></div>`
          + '<div class="mix-empty">该区间暂无相关项目</div></div>';
      }
      const color = (k) => BOARD_COLORS[k] || '#94A3B8';
      const segs = items.map((x) => {
        const pct = x.value / total * 100;
        return `<span class="mix-seg" style="width:${pct.toFixed(3)}%;background:${color(x.key)}"`
          + ` data-basis="${basis}" data-board="${esc(x.key)}" data-label="${esc(x.key)}"`
          + ` data-value="${x.value}" data-pct="${pct.toFixed(1)}"></span>`;
      }).join('');
      const chips = items.map((x) => {
        const pct = x.value / total * 100;
        return `<span class="mix-chip" data-basis="${basis}" data-board="${esc(x.key)}">`
          + `<i style="background:${color(x.key)}"></i>${esc(x.key)}<b>${num(x.value)}</b><em>${pct.toFixed(0)}%</em></span>`;
      }).join('');
      return `<div class="mix-block">
        <div class="mix-head"><span>${title}</span><b>${num(total)}<em>项</em></b></div>
        <div class="mix-bar">${segs}</div>
        <div class="mix-chips">${chips}</div>
      </div>`;
    };
    $('#boardMix').innerHTML = block('期间过会', s.passBoardMix, 'pass')
      + block('期末在审', s.reviewBoardMix, 'review');
  }

  function showMixTip(seg) {
    const t = $('#mixTip');
    if (!t) return;
    const pct = seg.dataset.pct ? ` · ${seg.dataset.pct}%` : '';
    t.innerHTML = `<b>${esc(seg.dataset.label)}</b> ${num(seg.dataset.value)} 项${pct}`;
    t.classList.add('on');
  }

  function moveMixTip(e) {
    const t = $('#mixTip');
    if (!t || !t.classList.contains('on')) return;
    const w = t.offsetWidth;
    t.style.left = `${Math.max(8, Math.min(e.clientX + 14, window.innerWidth - w - 8))}px`;
    t.style.top = `${Math.max(8, e.clientY - 36)}px`;
  }

  function hideMixTip() {
    const t = $('#mixTip');
    if (t) t.classList.remove('on');
  }

  function drawHeatChart(el, months, boards, matrix, max, color) {
    if (!el) return;
    const data = [];
    boards.forEach((b, yi) => months.forEach((m, xi) => {
      data.push({ value: [xi, yi, matrix[b][xi]], board: b, month: m });
    }));
    el.setOption({
      animationDuration: 450,
      grid: { left: 72, right: 8, top: 6, bottom: 22 },
      tooltip: { textStyle: { fontSize: 12 }, formatter: (p) => `${p.data.month}<br><b>${p.data.board}</b>：${num(p.data.value[2])} 项` },
      xAxis: {
        type: 'category', data: months.map((m) => m.slice(2)), splitArea: { show: false }, ...axisCommon,
        axisLabel: { ...axisCommon.axisLabel, interval: 1, fontSize: 9 },
      },
      yAxis: {
        type: 'category', data: boards, splitArea: { show: false }, ...axisCommon,
        axisLabel: { ...axisCommon.axisLabel, fontSize: 10 },
      },
      visualMap: { show: false, min: 0, max, inRange: { color: ['#F8FAFC', color + '66', color] } },
      series: [{
        type: 'heatmap', data, cursor: 'pointer',
        itemStyle: { borderColor: '#fff', borderWidth: 1.5 },
        emphasis: { itemStyle: { borderColor: '#9A1831', borderWidth: 1 } },
      }],
    }, true);
  }

  function renderHeatmap(s) {
    const h = s.heat;
    if (!h || !charts.heatPass || !charts.heatReg) return;
    let max = 1;
    h.boards.forEach((b) => h.months.forEach((_m, i) => {
      max = Math.max(max, h.passed[b][i], h.registered[b][i]);
    }));
    drawHeatChart(charts.heatPass, h.months, h.boards, h.passed, max, '#8B5CF6');
    drawHeatChart(charts.heatReg, h.months, h.boards, h.registered, max, '#10B981');
  }

  async function renderSponsorBoard() {
    let d;
    try { d = await api('/api/sponsors', { ...filters(false), pageSize: 500 }); } catch (e) { return; }
    const rows = d.items.filter((r) => r.passed > 0);
    if (!rows.length) { $('#sponsorBoard').innerHTML = '<div class="sb-empty">选定期间内暂无过会项目</div>'; return; }
    const max = Math.max(...rows.map((r) => r.passed), 1);
    $('#sponsorBoard').innerHTML = rows.map((r, i) => `
      <div class="sb-row" data-sponsor="${esc(r.sponsor)}">
        <span class="rk">${String(i + 1).padStart(2, '0')}</span>
        <span class="nm" title="${esc(r.sponsor)}">${esc(r.sponsor)}</span>
        <span class="num"><b>${num(r.passed)}</b></span>
        <span class="bar"><i style="width:${Math.max(4, r.passed / max * 100)}%"></i></span>
      </div>`).join('');
  }

  function renderIndustryBoard(s) {
    const box = $('#industryBoard');
    if (!box) return;
    const all = s.industryBoard || [];
    const rows = all.filter((r) => r.industry !== '未披露');
    $('#industryMissing').textContent = '行业分布统计不含推荐挂牌企业';
    if (!rows.length) {
      box.innerHTML = '<div class="sb-empty">选定期间内暂无过会项目</div>';
      return;
    }
    const max = Math.max(...rows.map((r) => r.count), 1);
    box.innerHTML = rows.map((r, i) => `
      <div class="sb-row" data-industry="${esc(r.industry)}">
        <span class="rk">${String(i + 1).padStart(2, '0')}</span>
        <span class="nm" title="${esc(r.industry)}">${esc(r.industry)}</span>
        <span class="num"><b>${num(r.count)}</b></span>
        <span class="bar"><i style="width:${Math.max(4, r.count / max * 100)}%"></i></span>
      </div>`).join('');
  }

  /* ---------- stage × board matrix ---------- */
  const MATRIX_STAGE_LABEL = { 注册结果: '注册生效', 已发行: '已发行 / 上市' };

  function renderStageMatrix(s) {
    const tbody = $('#stageMatrix tbody');
    if (!tbody) return;
    const d = s.stageBoard || { boards: [], rows: [] };
    const boards = d.boards || [];
    const totals = boards.map((b) => d.rows.reduce((n, r) => n + (r.counts[b] || 0), 0));
    const grand = totals.reduce((a, b) => a + b, 0);
    tbody.innerHTML = d.rows.map((r) => `<tr>
        <td>${esc(MATRIX_STAGE_LABEL[r.stage] || r.stage)}</td>
        ${boards.map((b) => `<td class="num mx-cell" data-stage="${esc(r.stage)}" data-board="${esc(b)}"
          title="点击查看项目">${r.counts[b] ? num(r.counts[b]) : '—'}</td>`).join('')}
        <td class="num"><b>${num(r.total)}</b></td>
      </tr>`).join('') + `<tr class="mx-total"><td>合计</td>
        ${totals.map((v) => `<td class="num">${num(v)}</td>`).join('')}
        <td class="num">${num(grand)}</td></tr>`;
  }

  /* ---------- listing committee ---------- */
  function reviewResultOf(p) {
    const raw = `${p.review_result || ''}|${p.status_raw || ''}`;
    if (raw.includes('暂缓')) return '暂缓';
    if (raw.includes('取消')) return '取消';
    if (raw.includes('未通过') || raw.includes('不通过')) return '未通过';
    if (raw.includes('通过')) return '通过';
    if (p.register_date || ['提交注册', '注册结果', '已发行', '已启动发行', '已上市'].includes(p.stage || '')) return '通过';
    return '其他';
  }

  let reviewItems = [];

  async function loadReviewMeetings() {
    if (!$('#reviewTable')) return;
    try {
      const d = await api('/api/review-meetings', filters());
      reviewItems = d.items || [];
      const k = d.kpi || {};
      const rate = k.total ? `${(k.passed / k.total * 100).toFixed(1)}%` : '—';
      $('#reviewKpis').innerHTML = [
        ['上会家数', k.total], ['审议通过', k.passed], ['未通过', k.rejected],
        ['暂缓', k.deferred], ['取消', k.cancelled], ['通过率', rate],
      ].map(([t, v]) => `<span class="rv-kpi"><em>${t}</em><b>${typeof v === 'number' ? num(v) : v}</b></span>`).join('');
      renderReviewTable();
    } catch (e) { /* 忽略局部失败 */ }
  }

  function renderReviewTable() {
    const box = $('#reviewTable tbody');
    if (!box) return;
    const rows = reviewItems.filter((p) => !state.reviewResult || reviewResultOf(p) === state.reviewResult);
    $('#reviewMeta').textContent = `共 ${num(rows.length)} 家 · 点击行查看项目`;
    box.innerHTML = rows.length ? rows.map((p) => `<tr data-id="${esc(p.id)}">
        <td class="nm" title="${esc(fullName(p))}">${esc(fullName(p))}</td>
        <td class="n">${esc(label('market', p.market))} · ${esc(p.board || '—')}</td>
        <td><span class="rv-res rv-${esc(reviewResultOf(p))}">${esc(reviewResultOf(p))}</span></td>
        <td class="n">${esc(p.meeting_date || '—')}</td>
        <td class="n">${esc((p.sponsor_list || []).join('、') || p.sponsor_short || '—')}</td>
        <td class="n">${esc(p.meeting_no || '—')}</td>
        <td class="n" title="${esc(p.committee || '')}">${esc(p.committee || '—')}</td>
      </tr>`).join('') : '<tr><td colspan="7" class="empty">当前期间没有上市委审议记录</td></tr>';
  }

  /* ---------- issuance ---------- */
  async function loadIssueDynamics() {
    if (!$('#issueTable')) return;
    try {
      const d = await api('/api/issue-dynamics', filters());
      const avg = d.avgPrice == null ? '—' : `${Number(d.avgPrice).toFixed(2)} 元`;
      const fund = d.fundSum == null ? '—' : `${num(Math.round(d.fundSum / 10000))} 亿元`;
      $('#issueKpis').innerHTML = [
        ['期间发行', num(d.total)], ['已上市', num(d.listed)],
        ['平均发行价', avg], ['预计募资合计', fund],
      ].map(([t, v]) => `<span class="rv-kpi"><em>${t}</em><b>${v}</b></span>`).join('');
      const rows = d.items || [];
      $('#issueMeta').textContent = `共 ${num(d.total)} 家 · 募资口径为招股预计募资${d.fundN ? `（${num(d.fundN)} 家有数据）` : ''}`;
      $('#issueTable tbody').innerHTML = rows.length ? rows.map((p) => `<tr data-id="${esc(p.id)}">
          <td class="nm" title="${esc(fullName(p))}">${esc(fullName(p))}</td>
          <td class="n">${esc(label('market', p.market))} · ${esc(p.board || '—')}</td>
          <td class="num">${p.issue_price != null ? `${p.issue_price} 元` : '—'}</td>
          <td class="num">${p.fund ? `${(p.fund / 10000).toFixed(2)} 亿` : '—'}</td>
          <td class="n">${esc(p.issue_date || '—')}</td>
          <td class="n">${esc(p.list_date || '—')}</td>
          <td class="n">${esc((p.sponsor_list || []).join('、') || p.sponsor_short || '—')}</td>
          <td>${p.list_date ? '已上市' : '发行中'}</td>
        </tr>`).join('') : '<tr><td colspan="8" class="empty">当前期间没有发行记录</td></tr>';
    } catch (e) { /* 忽略局部失败 */ }
  }

  /* ---------- recent changes ---------- */
  async function loadChanges() {
    if (!$('#changeTable')) return;
    try {
      const d = await api('/api/changes', { days: state.changeDays });
      const c = d.counts || {};
      $('#changeKpis').innerHTML = [
        [`近 ${d.days} 天变动`, num(d.total)],
        ['受理', num(c['受理'] || 0)], ['过会', num(c['过会'] || 0)],
        ['注册', num(c['注册'] || 0)], ['终止', num(c['终止'] || 0)],
      ].map(([t, v]) => `<span class="rv-kpi"><em>${t}</em><b>${v}</b></span>`).join('');
      $('#changeTable tbody').innerHTML = (d.items || []).length
        ? d.items.map((x) => `<tr data-id="${esc(x.id)}">
            <td class="n">${esc(x.date)}</td>
            <td class="nm">${esc(fullName(x))}</td>
            <td class="n">${esc(label('market', x.market))} · ${esc(x.board || '—')}</td>
            <td>${esc(label('type', x.type))}</td>
            <td>${x.kinds.map((k) => `<span class="chg chg-${esc(k)}">${esc(k)}</span>`).join('')}</td>
          </tr>`).join('')
        : `<tr><td colspan="5" class="empty">近 ${d.days} 天没有关键节点变动</td></tr>`;
    } catch (e) { /* 忽略局部失败 */ }
  }

  /* ---------- intermediaries & inquiry ---------- */
  let agencyKind = 'sponsor';

  async function loadAgencies() {
    if (!$('#agencyTable')) return;
    try {
      const d = await api('/api/agencies', { ...filters(), kind: agencyKind });
      const rows = (d.items || []).slice(0, 20);
      $('#agencyMeta').textContent = `期间过会 ${num(d.totalPassed)} 家 · 按过会数排序 · 前 20`;
      $('#agencyTable tbody').innerHTML = rows.length ? rows.map((x, i) => `<tr data-name="${esc(x.name)}">
          <td class="num">${i + 1}</td>
          <td class="nm" title="${esc(x.name)}">${esc(x.name)}</td>
          <td class="num">${num(x.total)}</td>
          <td class="num">${num(x.meeting)}</td>
          <td class="num">${num(x.passed)}</td>
          <td class="num">${num(x.registered)}</td>
          <td class="num">${num(x.reviewing)}</td>
          <td class="num">${x.passRate == null ? '—' : `${x.passRate.toFixed(1)}%`}</td>
          <td class="num">${x.share == null ? '—' : `${x.share.toFixed(1)}%`}</td>
        </tr>`).join('') : '<tr><td colspan="9" class="empty">该期间暂无数据</td></tr>';
    } catch (e) { /* 忽略局部失败 */ }
  }

  async function loadInquiry() {
    if (!$('#inquiryTable')) return;
    try {
      const d = await api('/api/inquiry-stats', filters());
      const s = d.summary || {};
      const f = (v) => (v == null ? '—' : Number(v).toFixed(1));
      $('#inquiryKpis').innerHTML = [
        ['问询家数', num(s.total || 0)], ['已回复', num(s.replied || 0)],
        ['平均回复天数', f(s.avgDays)], ['中位回复天数', f(s.medDays)],
        ['平均轮次', f(s.avgRounds)],
      ].map(([t, v]) => `<span class="rv-kpi"><em>${t}</em><b>${v}</b></span>`).join('');
      $('#inquiryMeta').textContent = `平均轮次基于 ${num(s.roundN || 0)} 家有轮次数据的项目`;
      $('#inquiryTable tbody').innerHTML = (d.boards || []).map((x) => `<tr>
          <td>${esc(label('market', x.market))} · ${esc(x.board || '—')}</td>
          <td class="num">${num(x.total)}</td>
          <td class="num">${num(x.replied)}</td>
          <td class="num">${f(x.avgDays)}</td>
          <td class="num">${f(x.medDays)}</td>
          <td class="num">${f(x.avgRounds)}</td>
        </tr>`).join('') || '<tr><td colspan="6" class="empty">该期间无问询记录</td></tr>';
    } catch (e) { /* 忽略局部失败 */ }
  }

  /* ---------- table ---------- */
  let tableSeq = 0;
  async function loadTable() {
    const seq = ++tableSeq;
    try {
      const d = await api('/api/projects', { ...tblParams(), page: tbl.page, pageSize: tbl.pageSize, sort: '-update_date' });
      if (seq !== tableSeq) return;
      const rows = d.items;
      $('#projectTable tbody').innerHTML = rows.length ? rows.map((p) => `
        <tr data-id="${esc(p.id)}">
          <td class="nm" title="${esc(fullName(p))}">${esc(fullName(p) || '—')}${p.pass_date_estimated && p.status === 'PASSED' ? ' <span style="color:#B07A2A">*</span>' : ''}</td>
          <td class="n">${esc(label('market', p.market))} · ${esc(p.board || '—')}</td>
          <td class="n">${esc(p.region || '—')}</td>
          <td title="${esc(p.ref_type || label('type', p.type))}">${esc(p.ref_type || label('type', p.type))}</td>
          <td class="num">${p.fund ? (p.fund / 10000).toFixed(2) : '—'}</td>
          <td>${stagePill(p.stage, p.status_raw)}</td>
          <td class="n">${esc((p.sponsor_list || []).join('、') || p.sponsor_short || '—')}</td>
          <td class="n">${esc(p.accept_date || '—')}</td>
          <td class="n">${esc(p.inquiry_date || '—')}</td>
          <td class="n">${esc(p.reply_date || '—')}</td>
          <td class="n">${esc(p.meeting_date || '—')}</td>
          <td class="n">${esc(p.submit_date || '—')}</td>
          <td class="n">${esc(p.register_date || '—')}</td>
          <td class="n">${esc(p.update_date || '—')}</td>
        </tr>`).join('') : `<tr><td colspan="14" class="empty">当前条件下没有项目</td></tr>`;
      $('#tableMeta').textContent = `共 ${num(d.total)} 项 · 按更新日期倒序`;
      const pages = Math.max(1, Math.ceil(d.total / tbl.pageSize));
      $('#pageInfo').textContent = `第 ${d.page} / ${pages} 页`;
      $('#prevPage').disabled = d.page <= 1;
      $('#nextPage').disabled = d.page >= pages;
      $('#prevPage').dataset.pages = pages;
      tbl.total = d.total;
    } catch (e) { toast(e.message); }
  }

  /* ---------- drawer ---------- */
  const EXTRA_LABELS = [
    ['保荐代表人', null], ['预计募集资金', ' 万元'], ['预计发行股数', ' 万股'],
    ['注册资本', ' 万元'], ['审核结果', null], ['会议届次', ' 次'],
    ['主营业务', null], ['审核意见', null], ['主要申报文件', null], ['问询回复轮次', ' 轮'],
  ];

  async function openDetail(id) {
    const p = await api(`/api/projects/${encodeURIComponent(id)}`);
    const ex = p.extra || {};
    const exItems = EXTRA_LABELS
      .map(([k, unit]) => [k, ex[k] ? `${ex[k]}${unit || ''}` : ''])
      .filter(([, v]) => v);
    const items = [
      ['市场 / 板块', `${label('market', p.market)} · ${p.board || '—'}`],
      ['项目类型', label('type', p.type)],
      ...(p.type === 'REFINANCE' && ex['再融资类型'] ? [['再融资类型', ex['再融资类型']]] : []),
      ['审核阶段', p.stage || '—'],
      ['原始状态', p.status_raw || '—'],
      ['证券代码', p.code || '—'],
      ['保荐 / 主办机构', (p.sponsor_list || []).join('、') || p.sponsor_short || p.sponsor || '—'],
      ['律师事务所', p.law_firm || '—'],
      ['会计师事务所', p.account_firm || '—'],
      ['所属地区', p.region || '—'],
      ['所属行业', p.industry || '—'],
      ['受理日期', p.accept_date || '—'],
      ['问询日期', p.inquiry_date || '—'],
      ['回复日期', p.reply_date || '—'],
      ['上会日期', p.meeting_date || '—'],
      ['提交注册', p.submit_date || '—'],
      ['过会日期', p.pass_date ? p.pass_date + (p.pass_date_estimated ? '（推算）' : '') : '—'],
      ['注册日期', p.register_date || '—'],
      ...(p.issue_date ? [['发行日期', p.issue_date], ['发行价', p.issue_price != null ? `${p.issue_price} 元` : '—']] : []),
      ...(p.list_date ? [['上市日期', p.list_date]] : []),
      ['终止日期', p.terminate_date || '—'],
      ...exItems,
    ];
    const evs = (p.events || []).map((e) => {
      const from = e.from_status ? label('status', e.from_status) : '';
      const to = label('status', e.to_status) || e.to_status;
      return `<div class="ev"><b>${esc(e.date)}</b> · ${from ? esc(from) + ' → ' : ''}${esc(to)}</div>`;
    }).join('');
    $('#drawerBody').innerHTML = `
      <div class="d-hero">
        <div class="eyebrow">${esc(label('market', p.market))} / ${esc(label('type', p.type))}</div>
        <h3>${esc(fullName(p))}</h3>
        <div class="meta">
          <span class="pill st-${p.status}">${esc(label('status', p.status))}</span>
          <span class="hint">最后更新 ${esc(p.update_date || '—')}</span>
        </div>
      </div>
      <div class="d-tabs" id="dTabs">
        <button class="on" data-tab="overview">概览</button>
        <button data-tab="evidence">证据链</button>
      </div>
      <div id="dOverview">
        <div class="d-grid">${items.map(([k, v]) => `<div class="item"><div class="k">${k}</div><div class="v">${esc(v)}</div></div>`).join('')}</div>
        <div class="d-sec">状态轨迹</div>
        ${evs ? `<div class="tl">${evs}</div>` : `<div class="empty" style="padding:8px 0">暂无状态变更记录，当前状态为首次采集结果</div>`}
      </div>
      <div id="dEvidence" class="hidden">
        <div class="d-sec">字段来源</div>
        <div id="provTable" class="prov-table"></div>
        <div class="d-sec">关键节点与原文</div>
        <div id="evNodes" class="ev-nodes"></div>
        <div class="d-sec">全部披露文件</div>
        <div id="docList" class="doc-list"><div class="hint">加载中…</div></div>
        <div class="d-sec">来源</div>
        <div class="v" style="font-size:12px;word-break:break-all">${p.source_url ? `<a href="${esc(p.source_url)}" target="_blank" rel="noopener" style="color:#5B4BE0">${esc(p.source_url)}</a>` : '未提供公开链接'}</div>
      </div>`;
    $('#drawer').classList.add('open'); $('#overlay').classList.add('on');
    renderProvenance(p);
    loadDocuments(id).then((docs) => renderEvidenceNodes(p, docs || []));
    $('#dTabs').querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        $('#dTabs').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        $('#dOverview').classList.toggle('hidden', b.dataset.tab !== 'overview');
        $('#dEvidence').classList.toggle('hidden', b.dataset.tab !== 'evidence');
      };
    });
  }

  function renderProvenance(p) {
    const box = $('#provTable');
    if (!box) return;
    const SRC = {
      SSE: '上交所审核项目页', SZSE: '深交所审核项目页', BSE: '北交所审核项目页',
      NEEQ: '股转系统', IFIND: 'iFinD 历史数据',
    };
    const prov = p.provenance || {};
    const base = SRC[prov.base] || '交易所公开信息';
    const rows = [
      ['发行人、板块、注册地', base],
      ['审核状态与关键日期', base],
      ['保荐 / 律所 / 会计师', base],
      ['募集资金、会议届次、审议委员、审核结果', prov.extra ? 'iFinD 补充' : '—'],
      ['所属行业', prov.industry === 'IFIND' ? 'iFinD' : `${base}（部分由东方财富 F10 补全）`],
    ];
    box.innerHTML = rows.map(([k, v]) => `<div class="prov-row"><span>${k}</span><b>${esc(v)}</b></div>`).join('')
      + '<div class="legend-note">冲突规则：交易所为唯一事实值，iFinD 仅补缺；估算日期以“推算”标注。</div>';
  }

  function docKind(title) {
    const t = title || '';
    if (t.includes('招股说明书')) return 'prospectus';
    if (t.includes('问询') && t.includes('回复')) return 'reply';
    if (t.includes('问询')) return 'inquiry';
    if (t.includes('上市委') || t.includes('审议')) return 'meeting';
    if (t.includes('终止')) return 'terminate';
    if (t.includes('注册') && (t.includes('批复') || t.includes('决定') || t.includes('结果'))) return 'register';
    if (t.includes('保荐书')) return 'sponsor';
    if (t.includes('审计报告') || t.includes('财务报告')) return 'audit';
    if (t.includes('法律意见')) return 'legal';
    return 'other';
  }

  const NODE_DEFS = [
    ['受理', 'accept_date', ['prospectus', 'sponsor']],
    ['问询', 'inquiry_date', ['inquiry']],
    ['回复', 'reply_date', ['reply']],
    ['上市委会议', 'meeting_date', ['meeting']],
    ['提交注册', 'submit_date', ['register']],
    ['过会', 'pass_date', ['meeting']],
    ['注册', 'register_date', ['register']],
    ['终止', 'terminate_date', ['terminate']],
  ];

  function renderEvidenceNodes(p, docs) {
    const box = $('#evNodes');
    if (!box) return;
    const kinds = (docs || []).map((d) => ({ ...d, kind: docKind(d.title) }));
    const rows = NODE_DEFS.map(([text, field, ks]) => {
      const date = p[field];
      if (!date) return '';
      const doc = kinds.find((d) => ks.includes(d.kind));
      return `<div class="evn"><span class="evn-k">${text}</span><b>${esc(date)}</b>
        ${doc ? `<a href="${esc(doc.url)}" target="_blank" rel="noopener">原文 · ${esc((doc.title || '').slice(0, 22))}</a>` : '<em>暂无可对应原文</em>'}</div>`;
    }).filter(Boolean);
    box.innerHTML = rows.length ? rows.join('') : '<div class="hint">暂无关键节点</div>';
  }

  const BASIS_DATE_LABEL = {
    accepted: '受理', passed: '过会', submit: '提交注册', registered: '注册', terminated: '终止',
  };
  const BASIS_FIELD = {
    accepted: 'accept_date', passed: 'pass_date', submit: 'submit_date',
    registered: 'register_date', terminated: 'terminate_date',
  };

  function monthBounds(month) {
    const [y, m] = month.split('-').map(Number);
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return [`${month}-01`, `${month}-${String(last).padStart(2, '0')}`];
  }

  async function openProjectsModal(opts) {
    const f = filters(false);
    const frm = opts.frm != null ? opts.frm : f.frm;
    const to = opts.to != null ? opts.to : f.to;
    const params = { ...f, basis: opts.basis, board: opts.board || '', stage: opts.stage || '', frm, to };
    if (opts.sponsor) params.sponsor = opts.sponsor;
    if (opts.industry) params.industry = opts.industry;
    if (opts.nowStage) params.nowStage = opts.nowStage;
    if (opts.law) params.law = opts.law;
    if (opts.account) params.account = opts.account;
    if (opts.markets != null) params.markets = opts.markets;
    if (opts.types != null) params.types = opts.types;
    $('#boardTitle').textContent = opts.title;
    $('#boardSub').textContent = '加载中…';
    $('#boardBody').innerHTML = '';
    $('#boardModal').classList.add('on');
    $('#overlay').classList.add('on');
    try {
      const d = await api('/api/chart-projects', params);
      const range = BASIS_FIELD[opts.basis] ? `${frm} 至 ${to}` : `截至 ${to}`;
      $('#boardSub').textContent = `${num(d.total)} 个项目 · ${range}`;
      if (!d.items.length) {
        $('#boardBody').innerHTML = '<div class="empty-state">当前条件下没有项目</div>';
        return;
      }
      const field = BASIS_FIELD[opts.basis] || 'update_date';
      const dateCol = BASIS_DATE_LABEL[opts.basis] || '更新';
      $('#boardBody').innerHTML = `<table class="data-table board-table"><thead><tr>
        <th>发行人</th><th>市场 / 板块</th><th>类型</th><th>审核阶段</th><th>保荐机构</th>
        <th class="num">受理</th><th class="num">${dateCol}</th><th class="num">注册</th>
      </tr></thead><tbody>${d.items.map((x) => `<tr data-id="${esc(x.id)}">
        <td class="name" title="${esc(fullName(x))}">${esc(fullName(x) || '—')}</td>
        <td class="n">${esc(label('market', x.market))} · ${esc(x.board || '—')}</td>
        <td>${esc(label('type', x.type))}</td>
        <td>${stagePill(x.stage, x.status_raw)}</td>
        <td>${esc((x.sponsor_list || []).join('、') || x.sponsor_short || '—')}</td>
        <td class="num">${esc(x.accept_date || '—')}</td>
        <td class="num">${esc(x[field] || '—')}</td>
        <td class="num">${esc(x.register_date || '—')}</td>
      </tr>`).join('')}</tbody></table>`;
    } catch (e) {
      $('#boardSub').textContent = e.message;
    }
  }

  function openBoardModal(basis, board) {
    openProjectsModal({
      title: `${basis === 'pass' ? '期间过会' : '期末在审'} · ${board}`,
      basis: basis === 'pass' ? 'passed' : 'reviewing',
      board,
    });
  }

  function _fileSize(bytes) {
    if (!bytes) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB';
    return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB';
  }

  async function loadDocuments(id) {
    const el = $('#docList');
    try {
      const d = await api(`/api/projects/${encodeURIComponent(id)}/documents`);
      if (!d.items || !d.items.length) {
        el.innerHTML = `<div class="hint" style="padding:8px 0">暂未获取到披露文件。</div>`;
        return [];
      }
      el.innerHTML = `<div class="doc-meta">共 ${d.total} 份文件 · 按日期倒序</div>
        <ul class="doc-ul">${d.items.map((f) => `
          <li class="doc-li">
            <a href="${esc(f.url)}" target="_blank" rel="noopener" class="doc-link">
              <span class="doc-title">${esc(f.title)}</span>
              <span class="doc-meta-sm">${esc(f.date)}${f.size ? ' · ' + _fileSize(f.size) : ''}${f.source ? ' · ' + esc(f.source) : ''}</span>
            </a>
          </li>`).join('')}</ul>`;
      return d.items;
    } catch (e) {
      el.innerHTML = `<div class="hint" style="padding:8px 0">加载失败：${esc(e.message)}</div>`;
      return [];
    }
  }

  function openProfileModal() {
    const d = profileState.data;
    if (!d || !d.available) return;
    $('#profileTitle').textContent = profileState.name;
    $('#profileSource').textContent = `${d.document} · 共 ${d.pages} 页`;
    $('#profileTabs').innerHTML = d.sections.map((sec, i) =>
      `<button class="ptab${i === 0 ? ' on' : ''}${secCount(sec) ? '' : ' empty'}" data-i="${i}">
        <span>${esc(sec.title)}</span>${secCount(sec) ? `<em class="cnt">${secCount(sec)}</em>` : ''}
      </button>`).join('');
    $('#profileTabs').querySelectorAll('.ptab').forEach((b) => {
      b.onclick = () => {
        $('#profileTabs').querySelectorAll('.ptab').forEach((x) => x.classList.toggle('on', x === b));
        renderProfileSection(d.sections[Number(b.dataset.i)]);
      };
    });
    const first = Math.max(0, d.sections.findIndex((s) => secCount(s) > 0));
    $('#profileTabs').querySelectorAll('.ptab').forEach((x, i) => x.classList.toggle('on', i === first));
    renderProfileSection(d.sections[first]);
    $('#profileModal').classList.add('on');
    $('#overlay').classList.add('on');
  }

  function secCount(sec) {
    if (!sec) return 0;
    if (sec.rows) return sec.rows.length;
    if (sec.groups) return sec.groups.length;
    if (sec.facts) return sec.facts.length;
    if (sec.summary) return 1;
    return 0;
  }

  function dataTable(columns, rows) {
    const nums = columns.map((_, i) => i > 0);
    const head = columns.map((c, i) => `<th${i > 0 ? ' class="num"' : ''}>${esc(c)}</th>`).join('');
    const body = rows.map((r) => `<tr>${r.map((v, i) => {
      const isNum = i > 0 && /^[-+]?\d[\d,]*(\.\d+)?%?$/.test(String(v));
      return `<td class="${isNum ? 'num' : (i === 0 ? 'name' : '')}">${esc(v == null || v === '' ? '—' : v)}</td>`;
    }).join('')}</tr>`).join('');
    return `<div class="table-wrap"><table class="data-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  }

  function renderProfileSection(sec) {
    const el = $('#profileContent');
    if (!sec) return;
    const src = sec.doc
      ? `${sec.doc}${sec.pages && sec.pages.length ? ` 第 ${sec.pages.join('、')} 页` : ''}（巨潮资讯）`
      : (sec.pages && sec.pages.length ? `申报文件第 ${sec.pages.join('、')} 页` : '未检索到对应章节');
    let body = '';
    if (sec.unit && sec.columns && sec.rows) {
      body += `<div style="font-size:12px;color:#64748b;margin:6px 0 4px">单位：${esc(sec.unit)}</div>`;
    }
    if (sec.columns && sec.rows) {
      body += dataTable(sec.columns, sec.rows);
    }
    if (sec.groups && sec.groups.length) {
      body += sec.groups.map((g, i) => {
        const title = g.product && !g.product.startsWith('（') ? g.product : `产品组 ${i + 1}`;
        return `<div class="group-block">
        <div class="group-title">${esc(title)}</div>
        ${dataTable(sec.columns, g.rows)}</div>`;
      }).join('');
    }
    if (sec.facts && sec.facts.length) {
      body += `<div class="facts">${sec.facts.map(([k, v]) => `<div class="fact"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>`;
    }
    if (sec.summary) {
      body += `<div class="summary-card">${esc(sec.summary)}</div>`;
    }
    if (!body) {
      body = `<div class="empty-state"><b>该申报文件未单独披露本部分内容</b>可能未在文件中设置该章节，或为摘要版本。</div>`;
    }
    el.innerHTML = `<div class="prof-head"><h3>${esc(sec.title)}</h3><span class="src">${esc(src)}</span></div>${body}`;
  }

  function closeDrawer() { $('#drawer').classList.remove('open'); $('#overlay').classList.remove('on'); }

  function csvCell(v) {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function exportCsvStatic(p) {
    const rows = StatEngine.filterRows(STATIC.items, { ...p, page: 1, pageSize: 5000 });
    const head = ['发行人', '市场', '板块', '注册地', '类型', '募资(亿元)', '审核状态', '状态阶段',
      '保荐机构', '律师事务所', '会计师事务所', '所属行业', '受理日期',
      '问询日期', '回复日期', '上会日期', '提交注册', '过会日期', '注册日期',
      '发行日期', '发行价', '上市日期', '终止日期', '更新日期'];
    const lines = [head.join(',')];
    rows.forEach((x) => {
      lines.push([fullName(x), label('market', x.market), x.board, x.region, label('type', x.type),
        x.fund ? (x.fund / 10000).toFixed(2) : '', label('status', x.status), x.stage || '',
        x.sponsor_short, x.law_firm, x.account_firm, x.industry, x.accept_date, x.inquiry_date,
        x.reply_date, x.meeting_date, x.submit_date, x.pass_date, x.register_date,
        x.issue_date, x.issue_price, x.list_date,
        x.terminate_date, x.update_date].map(csvCell).join(','));
    });
    const blob = new Blob([`\ufeff${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'review_projects.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ---------- events ---------- */
  function bind() {
    const setView = (v) => {
      $('#reviewHeader').classList.toggle('hidden', v !== 'review');
      $('#filters').classList.toggle('hidden', v !== 'review');
      $('main').classList.toggle('hidden', v !== 'review');
      $('#coachingView').classList.toggle('hidden', v !== 'coaching');
      $('#bondView').classList.toggle('hidden', v !== 'bond');
      [...$('#viewTabs').children].forEach((b) => b.classList.toggle('on', b.dataset.view === v));
      if (v === 'coaching') {
        const f = $('#coachingFrame');
        if (!f.getAttribute('src')) f.setAttribute('src', f.dataset.src);
      }
      if (v === 'bond') {
        const f = $('#bondFrame');
        if (!f.getAttribute('src')) f.setAttribute('src', f.dataset.src);
      }
    };
    $('#viewTabs').addEventListener('click', (e) => {
      const b = e.target.closest('.view-tab'); if (!b) return;
      setView(b.dataset.view);
    });
    $('#granSeg').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      state.gran = b.dataset.v;
      [...$('#granSeg').children].forEach((x) => x.classList.toggle('on', x === b));
      load();
    });
    $('#flowSel').addEventListener('change', (e) => {
      state.flow = e.target.value;
      if (!lastStats) return;
      renderMain(lastStats);
      const note = state.flow === 'all' ? '柱：受理 / 过会 / 取得批文（堆叠）' : `当前：${flowInfo().name}`;
      $('#legendNote').textContent = `${note} · ${lastStats.from} — ${lastStats.to} · ${num(lastStats.projectCount)} 个有变动项目`;
    });
    $('#rangeSeg').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      state.range = b.dataset.v;
      [...$('#rangeSeg').children].forEach((x) => x.classList.toggle('on', x === b));
      $('#customDates').classList.toggle('hidden', state.range !== 'custom');
      if (state.range !== 'custom') { state.page = 1; load(); }
      else if ($('#fromDate').value && $('#toDate').value) { state.page = 1; load(); }
    });
    ['#fromDate', '#toDate'].forEach((id) => $(id).addEventListener('change', () => { if (state.range === 'custom') { state.page = 1; load(); } }));
    $('#marketChips').addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      const v = b.dataset.market;
      if (!v) state.markets = [];
      else state.markets = state.markets.includes(v) ? state.markets.filter((x) => x !== v) : [...state.markets, v];
      [...$('#marketChips').children].forEach((x) => x.classList.toggle('on', !x.dataset.market ? !state.markets.length : state.markets.includes(x.dataset.market)));
      state.page = 1; load();
    });
    $('#effMarketChips').addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      const v = b.dataset.market;
      if (!v) effMarkets = [];
      else effMarkets = effMarkets.includes(v) ? effMarkets.filter((x) => x !== v) : [...effMarkets, v];
      [...$('#effMarketChips').children].forEach((x) => {
        x.classList.toggle('on', !x.dataset.market ? !effMarkets.length : effMarkets.includes(x.dataset.market));
      });
      load();
    });
    $('#typeChips').addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      const v = b.dataset.type;
      if (!v) state.types = [];
      else state.types = state.types.includes(v) ? state.types.filter((x) => x !== v) : [...state.types, v];
      [...$('#typeChips').children].forEach((x) => x.classList.toggle('on', !x.dataset.type ? !state.types.length : state.types.includes(x.dataset.type)));
      state.page = 1; load();
    });
    const tblReload = () => { tbl.page = 1; loadTable(); };
    let tblQTimer;
    $('#tblQ').addEventListener('input', (e) => {
      clearTimeout(tblQTimer);
      tblQTimer = setTimeout(() => { tbl.q = e.target.value.trim(); tblReload(); }, 400);
    });
    let tblSpTimer;
    $('#tblSponsor').addEventListener('input', (e) => {
      clearTimeout(tblSpTimer);
      tblSpTimer = setTimeout(() => { tbl.sponsor = e.target.value.trim(); tblReload(); }, 400);
    });
    $('#effTable').addEventListener('click', (e) => {
      const td = e.target.closest('td[data-basis]');
      if (!td) return;
      const b = effBounds();
      const pass = td.dataset.basis === 'passed';
      openProjectsModal({
        title: `${td.dataset.board} · ${pass ? '期间过会' : '期间注册'} · ${b.effFrm} 至 ${b.effTo}`,
        basis: td.dataset.basis, board: td.dataset.board, frm: b.effFrm, to: b.effTo,
        markets: td.dataset.market, types: 'IPO',
      }).catch((x) => toast(x.message));
    });
    $('#penSourceChips').innerHTML = PEN_SOURCES.map(([v, t]) =>
      `<button class="chip${v === 'ALL' ? ' all on' : ''}" data-src="${v}">${t}</button>`).join('');
    $('#penSourceChips').addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      penState.source = b.dataset.src;
      [...$('#penSourceChips').children].forEach((x) => x.classList.toggle('on', x === b));
      penState.page = 1;
      renderPenalties();
    });
    $('#penCat').addEventListener('change', (e) => {
      penState.cat = e.target.value;
      penState.page = 1;
      renderPenalties();
    });
    let penTimer;
    $('#penQ').addEventListener('input', (e) => {
      clearTimeout(penTimer);
      penTimer = setTimeout(() => {
        penState.q = e.target.value;
        penState.page = 1;
        renderPenalties();
      }, 300);
    });
    $('#penPrev').addEventListener('click', () => {
      if (penState.page > 1) { penState.page -= 1; renderPenalties(); }
    });
    $('#penNext').addEventListener('click', () => {
      penState.page += 1;
      renderPenalties();
    });
    $('#effSeg').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-r]');
      if (!b) return;
      effRange = b.dataset.r;
      Array.from($('#effSeg').children).forEach((x) => x.classList.toggle('on', x === b));
      const custom = effRange === 'custom';
      ['#effFrom', '#effSep', '#effTo'].forEach((s) => $(s).classList.toggle('hidden', !custom));
      if (custom) {
        if (!$('#effFrom').value || !$('#effTo').value) {
          const bd = effBounds();
          $('#effFrom').value = fmt(new Date(new Date().getTime() - 30 * 86400000));
          $('#effTo').value = bd.effTo;
        }
        $('#effFrom').focus();
      }
      load();
    });
    ['#effFrom', '#effTo'].forEach((s) => {
      $(s).addEventListener('change', () => { effRange = 'custom'; load(); });
    });
    bindMulti();
    [['#tblFrom', 'frm'], ['#tblTo', 'to']].forEach(([sel, key]) => {
      $(sel).addEventListener('change', (e) => { tbl[key] = e.target.value; tblReload(); });
    });
    $('#tblReset').addEventListener('click', () => {
      Object.assign(tbl, { frm: '', to: '', q: '', sponsor: '', page: 1 });
      tbl.markets = []; tbl.boards = []; tbl.types = []; tbl.stages = []; tbl.region = [];
      ['#tblQ', '#tblSponsor', '#tblFrom', '#tblTo'].forEach((s) => { $(s).value = ''; });
      Object.keys(MS).forEach((k) => { MS[k].set.clear(); MS[k].keyword = ''; renderMulti(k); });
      loadTable();
    });
    $('#pageSizeSel').addEventListener('change', (e) => { tbl.pageSize = Number(e.target.value); tblReload(); });
    let sponsorTimer;
    $('#sponsorInput').addEventListener('input', (e) => {
      clearTimeout(sponsorTimer);
      sponsorTimer = setTimeout(() => { state.sponsor = e.target.value.trim(); state.page = 1; load(); }, 500);
    });
    $('#sponsorBoard').addEventListener('click', (e) => {
      const row = e.target.closest('.sb-row'); if (!row) return;
      const s = row.dataset.sponsor;
      openProjectsModal({ title: `${s} · 过会项目`, basis: 'passed', sponsor: s })
        .catch((x) => toast(x.message));
    });
    $('#industryBoard').addEventListener('click', (e) => {
      const row = e.target.closest('.sb-row'); if (!row) return;
      const ind = row.dataset.industry;
      openProjectsModal({ title: `${ind} · 过会项目`, basis: 'passed', industry: ind })
        .catch((x) => toast(x.message));
    });
    $('#stageMatrix').addEventListener('click', (e) => {
      const td = e.target.closest('td.mx-cell'); if (!td) return;
      const stage = td.dataset.stage;
      openProjectsModal({ title: `${td.dataset.board} · ${stage}`, basis: 'now', stage, nowStage: stage, board: td.dataset.board })
        .catch((x) => toast(x.message));
    });
    $('#reviewTable').addEventListener('click', (e) => {
      const tr = e.target.closest('tr[data-id]');
      if (tr) openDetail(tr.dataset.id).catch((x) => toast(x.message));
    });
    $('#issueTable').addEventListener('click', (e) => {
      const tr = e.target.closest('tr[data-id]');
      if (tr) openDetail(tr.dataset.id).catch((x) => toast(x.message));
    });
    $('#reviewResultChips').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-rv]'); if (!b) return;
      state.reviewResult = b.dataset.rv;
      $('#reviewResultChips').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      renderReviewTable();
    });
    $('#changeRangeChips').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-d]'); if (!b) return;
      state.changeDays = Number(b.dataset.d);
      $('#changeRangeChips').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      loadChanges();
    });
    $('#changeTable').addEventListener('click', (e) => {
      const tr = e.target.closest('tr[data-id]');
      if (tr) openDetail(tr.dataset.id).catch((x) => toast(x.message));
    });
    $('#agencyKindChips').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-k]'); if (!b) return;
      agencyKind = b.dataset.k;
      $('#agencyKindChips').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      loadAgencies();
    });
    $('#agencyTable').addEventListener('click', (e) => {
      const tr = e.target.closest('tr[data-name]');
      if (!tr) return;
      const name = tr.dataset.name;
      const kindName = { sponsor: '保荐机构', law: '律师事务所', account: '会计师事务所' }[agencyKind];
      const opts = { title: `${name} · 过会项目`, basis: 'passed' };
      if (agencyKind === 'sponsor') opts.sponsor = name;
      if (agencyKind === 'law') opts.law = name;
      if (agencyKind === 'account') opts.account = name;
      openProjectsModal(opts).catch((x) => toast(`${kindName}项目加载失败：${x.message}`));
    });
    ['#statusChart', '#boardMix'].forEach((sel) => {
      const box = $(sel);
      if (!box) return;
      box.addEventListener('mouseover', (e) => {
        const seg = e.target.closest('.mix-seg');
        if (seg) showMixTip(seg);
      });
      box.addEventListener('mousemove', moveMixTip);
      box.addEventListener('mouseleave', hideMixTip);
    });
    $('#statusChart').addEventListener('click', (e) => {
      const seg = e.target.closest('.mix-seg[data-stage]');
      if (!seg) return;
      openProjectsModal({
        title: `${label('market', seg.dataset.market)} · ${seg.dataset.stage}`,
        basis: 'stage', stage: seg.dataset.stage, markets: seg.dataset.market,
      });
    });
    $('#boardMix').addEventListener('click', (e) => {
      const node = e.target.closest('[data-board]');
      if (node) openBoardModal(node.dataset.basis, node.dataset.board);
    });
    $('#projectTable').addEventListener('click', (e) => {
      const tr = e.target.closest('tr[data-id]'); if (tr) openDetail(tr.dataset.id).catch((x) => toast(x.message));
    });
    $('#profileClose').addEventListener('click', () => { $('#profileModal').classList.remove('on'); if (!$('#drawer').classList.contains('open')) $('#overlay').classList.remove('on'); });
    $('#boardClose').addEventListener('click', () => { $('#boardModal').classList.remove('on'); if (!$('#drawer').classList.contains('open')) $('#overlay').classList.remove('on'); });
    $('#boardBody').addEventListener('click', (e) => {
      const tr = e.target.closest('tr[data-id]');
      if (!tr) return;
      $('#boardModal').classList.remove('on');
      openDetail(tr.dataset.id).catch((x) => toast(x.message));
    });
    $('#drawerClose').addEventListener('click', closeDrawer);
    $('#overlay').addEventListener('click', () => { closeDrawer(); $('#profileModal').classList.remove('on'); $('#boardModal').classList.remove('on'); $('#overlay').classList.remove('on'); });
    $('#prevPage').addEventListener('click', () => { if (tbl.page > 1) { tbl.page--; loadTable(); } });
    $('#nextPage').addEventListener('click', () => {
      const pages = Number($('#prevPage').dataset.pages || 1);
      if (tbl.page < pages) { tbl.page++; loadTable(); }
    });
    const jumpToPage = () => {
      const pages = Number($('#prevPage').dataset.pages || 1);
      const n = Math.max(1, Math.min(pages, Number($('#jumpPage').value) || 1));
      $('#jumpPage').value = n; tbl.page = n; loadTable();
    };
    $('#jumpBtn').addEventListener('click', jumpToPage);
    $('#jumpPage').addEventListener('keydown', (e) => { if (e.key === 'Enter') jumpToPage(); });
    $('#exportBtn').addEventListener('click', () => {
      const p = tblParams();
      if (STATIC.on) { exportCsvStatic(p); return; }
      const u = new URL('/api/export', location.origin);
      Object.entries(p).forEach(([k, v]) => { if (v) u.searchParams.set(k, v); });
      location.href = u.toString();
    });
    window.addEventListener('resize', () => Object.values(charts).forEach((c) => c.resize()));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { closeDrawer(); $('#profileModal').classList.remove('on'); $('#boardModal').classList.remove('on'); $('#overlay').classList.remove('on'); }
    });
  }

  async function init() {
    charts.main = echarts.init($('#mainChart'));
    bindTips();
    injectH2Tips();
    let labelSeries = -1;
    const toggleMainLabels = (idx) => {
      if (idx === labelSeries) return;
      labelSeries = idx;
      const opt = charts.main.getOption();
      const count = (opt.series || []).length;
      const n = ((opt.xAxis && opt.xAxis[0] && opt.xAxis[0].data) || []).length;
      const show = idx >= 0 && n <= 40;
      charts.main.setOption({
        series: Array.from({ length: count }, (_v, i) => ({ label: { show: show && i === idx } })),
      });
    };
    charts.main.on('mouseover', (p) => {
      if (p && p.componentType === 'series') toggleMainLabels(p.seriesIndex);
    });
    charts.main.on('globalout', () => toggleMainLabels(-1));
    charts.heatPass = echarts.init($('#heatPassChart'));
    charts.heatReg = echarts.init($('#heatRegChart'));
    charts.main.on('click', (p) => {
      if (!lastStats || !p || p.componentType !== 'series') return;
      // 必须与 renderMain 的 series 顺序一致，否则点击“取得批文”会打开“提交注册”清单
      const keys = state.flow === 'all' ? ['accepted', 'passed', 'registered'] : [state.flow];
      const key = keys[p.seriesIndex];
      const b = lastStats.series[p.dataIndex];
      if (!b || !key) return;
      const names = {
        accepted: '新增受理', passed: '上市委会议通过', submit: '提交注册',
        registered: '取得批文', reviewing: '期末在审', pendingReg: '期末待注册', terminated: '终止审核',
      };
      if (key.startsWith('stage:')) {
        openProjectsModal({ title: `期末 · ${key.slice(6)} · ${b.label}`, basis: 'stage', stage: key.slice(6), frm: b.start, to: b.end });
      } else {
        openProjectsModal({ title: `${names[key] || key} · ${b.label}`, basis: key, frm: b.start, to: b.end });
      }
    });
    charts.heatPass.on('click', (p) => {
      if (!p.data || !p.data.month) return;
      const [frm, to] = monthBounds(p.data.month);
      openProjectsModal({
        title: `上市委会议通过 · ${p.data.board} · ${p.data.month}`,
        basis: 'passed', board: p.data.board, frm, to,
      });
    });
    charts.heatReg.on('click', (p) => {
      if (!p.data || !p.data.month) return;
      const [frm, to] = monthBounds(p.data.month);
      openProjectsModal({
        title: `取得批文 · ${p.data.board} · ${p.data.month}`,
        basis: 'registered', board: p.data.board, frm, to,
      });
    });
    bind();
    try { await boot(); await loadMeta(); await load(); await loadTable(); loadPenalties(); } catch (e) { toast(e.message); }
  }

  init();
})();
