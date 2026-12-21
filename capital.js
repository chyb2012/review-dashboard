/* 上市公司资本运作与处罚看板（静态站：数据来自 capital-data.js） */
(function () {
  const RAW = (window.__CAP_DATA__ || { items: [], stats: {} });
  const ST = RAW.stats || {};
  const CATS = { REFINANCE: '再融资', MA: '并购重组', CONTROL: '控制权收购', PENALTY: '处罚与监管' };
  const CAT_ORDER = ['REFINANCE', 'MA', 'CONTROL', 'PENALTY'];
  const COLORS = { REFINANCE: '#2563EB', MA: '#7C3AED', CONTROL: '#D97706', PENALTY: '#B91C1C' };
  const BOARDS = ['沪市主板', '科创板', '深市主板', '创业板', '北交所'];
  const PAGE = 50;

  function boardOf(code) {
    if (/^6[89]/.test(code)) return '科创板';
    if (code.charAt(0) === '6') return '沪市主板';
    if (/^30/.test(code)) return '创业板';
    if (/^00/.test(code)) return '深市主板';
    return '北交所';
  }

  const ITEMS = (RAW.items || []).map(function (r) {
    const u = r[8] || '';
    return {
      id: r[0], date: r[1], code: r[2], name: r[3], market: r[4],
      cat: r[5], sub: r[6], title: r[7],
      url: u.charAt(0) === 'h' ? u : 'https://static.cninfo.com.cn/' + u,
      group: r[9] || 1, board: boardOf(r[2]),
    };
  });
  ITEMS.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });

  const MAX_DATE = ITEMS.length ? ITEMS[0].date : '';
  const state = { cat: '', sub: '', board: '', q: '', from: '', to: '', page: 1 };

  function $(s) { return document.querySelector(s); }
  function fmt(n) { return (n || 0).toLocaleString('en-US'); }
  function daysAgo(dateStr, n) {
    const d = new Date((dateStr || '2026-01-01') + 'T00:00:00');
    d.setDate(d.getDate() - n);
    const p = function (x) { return String(x).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  $('#stamp').innerHTML = '<b>' + (MAX_DATE || '—') + '</b>最新公告披露日<br>生成于 ' +
    (RAW.generatedAt || '—');

  /* ---------- KPI ---------- */
  function kpi() {
    const byCat = ST.byCat || {};
    const byMonth = ST.byMonth || {};
    const from = daysAgo(MAX_DATE, 30);
    let recent = 0;
    Object.keys(byMonth).forEach(function (m) {
      if (m + '-31' >= from) {
        Object.keys(byMonth[m]).forEach(function (c) { recent += byMonth[m][c]; });
      }
    });
    const cls = { REFINANCE: 'refin', MA: 'ma', CONTROL: 'control', PENALTY: 'penalty' };
    const cells = CAT_ORDER.map(function (c) {
      return '<div class="kpi ' + cls[c] + '"><div class="k-label">' + CATS[c] + '公告</div>' +
        '<div class="k-value">' + fmt(byCat[c] || 0) + '</div>' +
        '<div class="k-sub">' + Math.round((byCat[c] || 0) / (ST.total || 1) * 1000) / 10 + '% 占比</div></div>';
    });
    cells.push('<div class="kpi comp"><div class="k-label">涉及上市公司</div><div class="k-value">' +
      fmt(ST.companies) + '</div><div class="k-sub">沪深北 A 股</div></div>');
    cells.push('<div class="kpi recent"><div class="k-label">近30日公告</div><div class="k-value">' +
      fmt(recent) + '</div><div class="k-sub">截至 ' + (MAX_DATE || '—') + '</div></div>');
    $('#kpis').innerHTML = cells.join('');
    $('#kpiNote').textContent = '共 ' + fmt(ST.total) + ' 条公告 · ' + fmt(ST.groups) +
      ' 个公司×类别组合 · 同一公告只归一类（处罚 > 控制权 > 并购 > 再融资）';
  }

  /* ---------- 图表 ---------- */
  const charts = {};
  function chart(id) {
    if (!charts[id]) charts[id] = echarts.init(document.getElementById(id));
    return charts[id];
  }

  function drawTrend() {
    const byMonth = ST.byMonth || {};
    const ms = Object.keys(byMonth).sort();
    const series = CAT_ORDER.map(function (c) {
      return {
        name: CATS[c], type: 'bar', stack: 'total', barMaxWidth: 26,
        itemStyle: { color: COLORS[c] },
        data: ms.map(function (m) { return (byMonth[m] || {})[c] || 0; }),
      };
    });
    chart('trendChart').setOption({
      grid: { left: 46, right: 20, top: 34, bottom: 52 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { top: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
      xAxis: { type: 'category', data: ms, axisLabel: { fontSize: 10, rotate: ms.length > 24 ? 45 : 0 }, axisTick: { show: false } },
      yAxis: { type: 'value', splitLine: { lineStyle: { color: '#F1F3F5' } }, axisLabel: { fontSize: 11 } },
      dataZoom: [{ type: 'inside' }, { type: 'slider', height: 14, bottom: 6 }],
      series: series,
    }, true);
  }

  function drawMix() {
    const byCat = ST.byCat || {};
    chart('mixChart').setOption({
      tooltip: { trigger: 'item', formatter: '{b}<br>{c} 条（{d}%）' },
      legend: { bottom: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
      series: [{
        type: 'pie', radius: ['46%', '70%'], center: ['50%', '46%'],
        label: { formatter: '{b}\n{d}%', fontSize: 11 },
        data: CAT_ORDER.map(function (c) {
          return { name: CATS[c], value: byCat[c] || 0, itemStyle: { color: COLORS[c] } };
        }),
      }],
    }, true);
  }

  function drawBoard() {
    const byBoard = ST.byBoard || {};
    const series = CAT_ORDER.map(function (c) {
      return {
        name: CATS[c], type: 'bar', stack: 'b', barMaxWidth: 22,
        itemStyle: { color: COLORS[c] },
        data: BOARDS.map(function (b) { return (byBoard[b] || {})[c] || 0; }),
      };
    });
    chart('boardChart').setOption({
      grid: { left: 66, right: 24, top: 30, bottom: 16 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { top: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
      xAxis: { type: 'value', splitLine: { lineStyle: { color: '#F1F3F5' } }, axisLabel: { fontSize: 11 } },
      yAxis: { type: 'category', data: BOARDS.slice().reverse(), axisTick: { show: false }, axisLabel: { fontSize: 11 } },
      series: series,
    }, true);
  }

  function drawPenalty() {
    const bySub = ST.bySub || {};
    const arr = Object.keys(bySub).filter(function (k) { return k.indexOf('PENALTY|') === 0; })
      .map(function (k) { return { n: k.split('|')[1], v: bySub[k] }; })
      .sort(function (a, b) { return a.v - b.v; });
    chart('penChart').setOption({
      grid: { left: 96, right: 56, top: 12, bottom: 12 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      xAxis: { type: 'value', splitLine: { lineStyle: { color: '#F1F3F5' } }, axisLabel: { fontSize: 11 } },
      yAxis: { type: 'category', data: arr.map(function (x) { return x.n; }), axisTick: { show: false }, axisLabel: { fontSize: 11 } },
      series: [{
        type: 'bar', barMaxWidth: 18, itemStyle: { color: '#B91C1C', borderRadius: [0, 3, 3, 0] },
        label: { show: true, position: 'right', fontSize: 11 },
        data: arr.map(function (x) { return x.v; }),
      }],
    }, true);
  }

  function drawTop() {
    const arr = (ST.top || []).slice(0, 20).reverse();
    chart('topChart').setOption({
      grid: { left: 132, right: 56, top: 12, bottom: 12 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      xAxis: { type: 'value', splitLine: { lineStyle: { color: '#F1F3F5' } }, axisLabel: { fontSize: 11 } },
      yAxis: {
        type: 'category',
        data: arr.map(function (x) { return x[0] + ' ' + x[1]; }),
        axisTick: { show: false }, axisLabel: { fontSize: 11 },
      },
      series: [{
        type: 'bar', barMaxWidth: 12, itemStyle: { color: '#0F766E', borderRadius: [0, 3, 3, 0] },
        label: { show: true, position: 'right', fontSize: 11 },
        data: arr.map(function (x) { return x[2]; }),
      }],
    }, true);
  }

  /* ---------- 明细表 ---------- */
  function subOptions() {
    const bySub = ST.bySub || {};
    const sel = $('#sub');
    const keep = state.sub;
    const list = Object.keys(bySub).filter(function (k) { return !state.cat || k.indexOf(state.cat + '|') === 0; })
      .map(function (k) { return k.split('|')[1]; });
    const uniq = Array.from(new Set(list)).sort();
    sel.innerHTML = '<option value="">全部细类</option>' +
      uniq.map(function (s) { return '<option value="' + s + '">' + s + '</option>'; }).join('');
    sel.value = uniq.indexOf(keep) >= 0 ? keep : '';
    state.sub = sel.value;
  }

  function filtered() {
    return ITEMS.filter(function (x) {
      if (state.cat && x.cat !== state.cat) return false;
      if (state.sub && x.sub !== state.sub) return false;
      if (state.board && x.board !== state.board) return false;
      if (state.from && x.date < state.from) return false;
      if (state.to && x.date > state.to) return false;
      if (state.q) {
        const q = state.q.toLowerCase();
        if ((x.code + x.name + x.title).toLowerCase().indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  function render() {
    const rows = filtered();
    const pages = Math.max(1, Math.ceil(rows.length / PAGE));
    if (state.page > pages) state.page = pages;
    const start = (state.page - 1) * PAGE;
    const slice = rows.slice(start, start + PAGE);
    $('#cnt').textContent = fmt(rows.length);
    $('#tbody').innerHTML = slice.map(function (x) {
      const more = x.group > 1 ? ' <span class="subtag">（同类共 ' + x.group + ' 条）</span>' : '';
      return '<tr><td class="num">' + x.date + '</td><td class="num">' + x.code + '</td>' +
        '<td>' + x.name + '</td><td>' + x.board + '</td>' +
        '<td><span class="tag ' + x.cat + '">' + CATS[x.cat] + '</span></td>' +
        '<td class="subtag">' + x.sub + '</td>' +
        '<td class="t-name"><a href="' + x.url + '" target="_blank" rel="noopener">' + x.title + '</a>' + more + '</td></tr>';
    }).join('');
    $('#pageInfo').textContent = '第 ' + state.page + ' / ' + pages + ' 页（每页 ' + PAGE + ' 条）';
    $('#prev').disabled = state.page <= 1;
    $('#next').disabled = state.page >= pages;
  }

  function applyRange() {
    const v = $('#range').value;
    const custom = v === 'custom';
    $('#from').classList.toggle('hidden', !custom);
    $('#to').classList.toggle('hidden', !custom);
    if (custom) {
      state.from = $('#from').value || '';
      state.to = $('#to').value || '';
    } else if (v === 'all') {
      state.from = '';
      state.to = '';
    } else {
      state.from = daysAgo(MAX_DATE, v === '3m' ? 90 : 365);
      state.to = '';
    }
    state.page = 1;
    render();
  }

  $('#q').addEventListener('input', function (e) { state.q = e.target.value.trim(); state.page = 1; render(); });
  $('#cat').addEventListener('change', function (e) { state.cat = e.target.value; state.page = 1; subOptions(); render(); });
  $('#sub').addEventListener('change', function (e) { state.sub = e.target.value; state.page = 1; render(); });
  $('#board').addEventListener('change', function (e) { state.board = e.target.value; state.page = 1; render(); });
  $('#range').addEventListener('change', applyRange);
  $('#from').addEventListener('change', applyRange);
  $('#to').addEventListener('change', applyRange);
  $('#prev').addEventListener('click', function () { if (state.page > 1) { state.page--; render(); } });
  $('#next').addEventListener('click', function () { state.page++; render(); });

  kpi();
  drawTrend(); drawMix(); drawBoard(); drawPenalty(); drawTop();
  subOptions();
  applyRange();
  window.addEventListener('resize', function () {
    Object.keys(charts).forEach(function (k) { charts[k].resize(); });
  });
})();
