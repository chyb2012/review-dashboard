/* 投资银行业务法规汇编看板（数据来自 regulations-data.js） */
(function () {
  const RAW = (window.__REG_DATA__ || { items: [], stats: {} });
  const ST = RAW.stats || {};
  const VENUES = {
    csrc: '中国证监会', gov: '中国政府网', sse: '上交所', szse: '深交所', bse: '北交所',
    neeq: '全国股转', sac: '证券业协会', sch: '春晖投行在线',
  };
  const VENUE_ORDER = ['csrc', 'gov', 'sse', 'szse', 'bse', 'neeq', 'sac', 'sch'];
  const STATUS = {
    effective: '现行有效', amended: '已修改', abolished: '已废止',
    published: '已发布', draft: '征求意见稿', unknown: '状态待核实',
  };
  const STATUS_ORDER = ['effective', 'amended', 'published', 'draft', 'abolished', 'unknown'];
  const PAGE = 50;

  const ITEMS = (RAW.items || []).map(function (r) {
    return {
      title: r[0], issuer: r[1], docNo: r[2], date: r[3] || '',
      venue: r[4], cat: r[5], status: r[6], url: r[7], note: r[8],
    };
  });

  const state = { q: '', venue: '', issuer: '', cat: '', status: '', year: '', page: 1 };
  function $(s) { return document.querySelector(s); }
  function esc(t) {
    return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function fmt(n) { return (n || 0).toLocaleString('en-US'); }
  function venueLabel(v) { return VENUES[v] || v || '其他'; }
  function statusClass(s) { return STATUS[s] ? s : 'unknown'; }
  function statusLabel(s) { return STATUS[s] || '状态待核实'; }

  const latestDate = ST.latestDate || (ITEMS.length ? ITEMS[0].date : '');
  $('#stamp').innerHTML = '<b>' + (latestDate || '—') + '</b>最新发布日期<br>生成于 ' +
    (RAW.generatedAt || '—');

  /* ---------- KPI ---------- */
  function kpi() {
    const by = ST.byStatus || {};
    const cards = [
      ['all', '法规总数', ST.total || ITEMS.length, '含底稿与官方渠道'],
      ['ok', '现行有效', by.effective || 0, '未标注失效'],
      ['mod', '已修改', by.amended || 0, '含旧版被替换'],
      ['abo', '已废止', by.abolished || 0, '底稿明确标注'],
      ['drf', '征求意见稿', (by.draft || 0) + (by.published || 0),
        '其中正式制度已发布 ' + fmt(by.published || 0) + ' 条'],
    ];
    $('#kpis').innerHTML = cards.map(function (c) {
      return '<div class="kpi ' + c[0] + '"><div class="k-label">' + c[1] + '</div>' +
        '<div class="k-value">' + fmt(c[2]) + '</div>' +
        '<div class="k-sub" style="font-size:11px;color:#9CA3AF;margin-top:4px">' + c[3] + '</div></div>';
    }).join('');
    $('#kpiNote').textContent = '共 ' + fmt(ST.total || ITEMS.length) + ' 条法规 · ' +
      Object.keys(ST.byVenue || {}).length + ' 个来源 · 每日自动更新';
  }

  /* ---------- 图表 ---------- */
  const charts = {};
  function chart(id) {
    if (!charts[id]) charts[id] = echarts.init(document.getElementById(id));
    return charts[id];
  }
  function drawCharts() {
    const byYear = ST.byYear || {};
    const years = Object.keys(byYear).filter(function (y) { return /^\d{4}$/.test(y); }).sort();
    chart('yearChart').setOption({
      grid: { left: 46, right: 16, top: 16, bottom: 36 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      xAxis: { type: 'category', data: years, axisTick: { show: false }, axisLabel: { fontSize: 10 } },
      yAxis: { type: 'value', splitLine: { lineStyle: { color: '#F1F3F5' } }, axisLabel: { fontSize: 11 } },
      series: [{
        type: 'bar', barMaxWidth: 16, itemStyle: { color: '#9A1831', borderRadius: [3, 3, 0, 0] },
        data: years.map(function (y) { return byYear[y]; }),
      }],
    }, true);

    const byIssuer = ST.byIssuer || {};
    const issuerList = Object.keys(byIssuer).sort(function (a, b) { return byIssuer[b] - byIssuer[a]; });
    const top = issuerList.slice(0, 8);
    const rest = issuerList.slice(8).reduce(function (s, k) { return s + byIssuer[k]; }, 0);
    const pie = top.map(function (name) { return { name: name, value: byIssuer[name] }; });
    if (rest > 0) pie.push({ name: '其他机关', value: rest });
    const colors = ['#9A1831', '#2563EB', '#0891B2', '#7C3AED', '#D97706', '#059669', '#6B7280',
      '#B91C1C', '#4B5563'];
    pie.forEach(function (p, i) { p.itemStyle = { color: colors[i % colors.length] }; });
    chart('venueChart').setOption({
      tooltip: { trigger: 'item', formatter: '{b}<br>{c} 条（{d}%）' },
      legend: { bottom: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
      series: [{
        type: 'pie', radius: ['42%', '66%'], center: ['50%', '44%'],
        label: { formatter: '{b}\n{c}', fontSize: 11 },
        data: pie,
      }],
    }, true);
  }

  /* ---------- 表格 ---------- */
  function rowHtml(x) {
    const flag = (x.note === '827新政' || x.note === '国九条');
    const note = flag ? '<span class="flag">' + esc(x.note) + '</span>'
      : (x.note ? '<span class="note">备注：' + esc(x.note) + '</span>' : '');
    const link = x.url ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.title) + '</a>'
      : esc(x.title);
    return '<tr><td class="num">' + esc(x.date || '—') + '</td>' +
      '<td>' + esc(x.issuer || '—') + '</td>' +
      '<td class="num">' + esc(x.docNo || '—') + '</td>' +
      '<td class="t-title">' + link + note + '</td>' +
      '<td class="cat">' + esc(x.cat || '—') + '</td>' +
      '<td><span class="tag ' + statusClass(x.status) + '">' + statusLabel(x.status) + '</span></td>' +
      '<td><span class="vtag">' + venueLabel(x.venue) + '</span></td></tr>';
  }

  function filterItems() {
    const q = state.q.toLowerCase();
    return ITEMS.filter(function (x) {
      if (state.venue && x.venue !== state.venue) return false;
      if (state.issuer) {
        const iss = (x.issuer || '').trim() || '未标注机关';
        if (iss !== state.issuer) return false;
      }
      if (state.cat && x.cat !== state.cat) return false;
      if (state.status && x.status !== state.status) return false;
      if (state.year && (x.date || '').slice(0, 4) !== state.year) return false;
      if (q) {
        const hay = (x.title + ' ' + x.docNo + ' ' + x.issuer + ' ' + (x.note || '')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  function render() {
    const rows = filterItems();
    const pages = Math.max(1, Math.ceil(rows.length / PAGE));
    if (state.page > pages) state.page = pages;
    const slice = rows.slice((state.page - 1) * PAGE, state.page * PAGE);
    $('#tbody').innerHTML = slice.length ? slice.map(rowHtml).join('')
      : '<tr><td colspan="7" style="text-align:center;color:#9CA3AF;padding:28px">没有符合条件的法规</td></tr>';
    $('#cnt').textContent = fmt(rows.length);
    $('#pageInfo').textContent = '第 ' + state.page + ' / ' + pages + ' 页（每页 ' + PAGE + ' 条）';
    $('#prev').disabled = state.page <= 1;
    $('#next').disabled = state.page >= pages;
  }

  /* ---------- 下拉选项 ---------- */
  function fillSelect(sel, pairs) {
    const el = $(sel);
    const first = el.querySelector('option');
    const placeholder = (first && first.textContent) || '全部';
    el.innerHTML = '<option value="">' + esc(placeholder) + '</option>' +
      pairs.map(function (p) {
        return '<option value="' + esc(p[0]) + '">' + esc(p[1]) + '</option>';
      }).join('');
  }

  function initFilters() {
    const byVenue = ST.byVenue || {};
    const byCat = ST.byCategory || {};
    const byYear = ST.byYear || {};
    fillSelect('#venue', VENUE_ORDER.filter(function (v) { return byVenue[v]; })
      .map(function (v) { return [v, venueLabel(v) + '（' + fmt(byVenue[v]) + '）']; }));
    const byIssuer = ST.byIssuer || {};
    fillSelect('#issuer', Object.keys(byIssuer).sort(function (a, b) { return byIssuer[b] - byIssuer[a]; })
      .map(function (k) { return [k, k + '（' + fmt(byIssuer[k]) + '）']; }));
    fillSelect('#cat', Object.keys(byCat).sort(function (a, b) { return byCat[b] - byCat[a]; })
      .map(function (c) { return [c, c + '（' + fmt(byCat[c]) + '）']; }));
    fillSelect('#status', STATUS_ORDER.filter(function (s) { return (ST.byStatus || {})[s]; })
      .map(function (s) { return [s, statusLabel(s) + '（' + fmt(ST.byStatus[s]) + '）']; }));
    fillSelect('#year', Object.keys(byYear).filter(function (y) { return /^\d{4}$/.test(y); })
      .sort().reverse().map(function (y) { return [y, y + ' 年（' + fmt(byYear[y]) + '）']; }));
  }

  /* ---------- 事件 ---------- */
  $('#q').addEventListener('input', function (e) { state.q = e.target.value.trim(); state.page = 1; render(); });
  $('#venue').addEventListener('change', function (e) { state.venue = e.target.value; state.page = 1; render(); });
  $('#issuer').addEventListener('change', function (e) { state.issuer = e.target.value; state.page = 1; render(); });
  $('#cat').addEventListener('change', function (e) { state.cat = e.target.value; state.page = 1; render(); });
  $('#status').addEventListener('change', function (e) { state.status = e.target.value; state.page = 1; render(); });
  $('#year').addEventListener('change', function (e) { state.year = e.target.value; state.page = 1; render(); });
  $('#prev').addEventListener('click', function () { if (state.page > 1) { state.page--; render(); } });
  $('#next').addEventListener('click', function () { state.page++; render(); });

  kpi();
  drawCharts();
  initFilters();
  render();
  window.addEventListener('resize', function () {
    Object.keys(charts).forEach(function (k) { charts[k].resize(); });
  });
})();
