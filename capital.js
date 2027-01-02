/* 上市公司资本运作与处罚看板：按公司×事项聚合（数据来自 capital-data.js） */
(function () {
  const RAW = (window.__CAP_DATA__ || { matters: [], stats: {} });
  const ST = RAW.stats || {};
  const CATS = { REFINANCE: '再融资', MA: '并购重组', CONTROL: '控制权收购', PENALTY: '处罚与监管', INQUIRY: '监管问询' };
  const CAT_ORDER = ['REFINANCE', 'MA', 'CONTROL', 'PENALTY', 'INQUIRY'];
  const COLORS = { REFINANCE: '#2563EB', MA: '#7C3AED', CONTROL: '#D97706', PENALTY: '#B91C1C', INQUIRY: '#0891B2' };
  const BOARDS = ['沪市主板', '科创板', '深市主板', '创业板', '北交所'];
  const PAGE = 50;
  const PDF = 'https://static.cninfo.com.cn/';

  const MATTERS = (RAW.matters || []).map(function (m) {
    return {
      code: m[0], name: m[1], board: m[2], cat: m[3], sub: m[4],
      start: m[5], end: m[6], count: m[7], stage: m[8],
      latest: m[9],
      url: m[10] && m[10].charAt(0) === 'h' ? m[10] : PDF + (m[10] || ''),
      acts: (m[11] || []).map(function (a) {
        const p = a[2] || '';
        return [a[0], a[1], p.charAt(0) === 'h' ? p : PDF + p];
      }),
    };
  });

  const MAX_DATE = MATTERS.length ? MATTERS.reduce(function (a, b) { return a.end > b.end ? a : b; }).end : '';
  const state = { range: '90', cat: '', stage: '', board: '', q: '', page: 1, open: {} };

  function $(s) { return document.querySelector(s); }
  function fmt(n) { return (n || 0).toLocaleString('en-US'); }
  function daysAgo(dateStr, n) {
    const d = new Date((dateStr || '2026-01-01') + 'T00:00:00');
    d.setDate(d.getDate() - n);
    const p = function (x) { return String(x).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function stageClass(s) {
    if (/终止/.test(s)) return 'bad';
    if (/已完成|已发行|已注册|已上市|已回复/.test(s)) return 'done';
    if (/已过会|已问询|已受理/.test(s)) return 'live';
    if (/事先告知|立案|待回复/.test(s)) return 'warn';
    if (/筹划|进行中/.test(s)) return 'plan';
    return '';
  }
  function esc(t) {
    return String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  $('#stamp').innerHTML = '<b>' + (MAX_DATE || '—') + '</b>最新公告披露日<br>生成于 ' + (RAW.generatedAt || '—');

  /* ---------- 筛选 ---------- */
  function cutoff() {
    if (state.range === 'all') return '';
    return daysAgo(MAX_DATE, Number(state.range));
  }

  function filtered() {
    const from = cutoff();
    return MATTERS.filter(function (m) {
      if (from && m.end < from) return false;
      if (state.cat && m.cat !== state.cat) return false;
      if (state.stage && m.stage !== state.stage) return false;
      if (state.board && m.board !== state.board) return false;
      if (state.q) {
        const q = state.q.toLowerCase();
        const hay = (m.code + m.name + m.latest + m.acts.map(function (a) { return a[1]; }).join('')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  function stageOptions() {
    const byStage = ST.byStage || {};
    const sel = $('#stage');
    const keep = state.stage;
    const set = {};
    Object.keys(byStage).forEach(function (k) {
      const parts = k.split('|');
      if (!state.cat || parts[0] === state.cat) set[parts[1]] = 1;
    });
    const list = Object.keys(set);
    sel.innerHTML = '<option value="">全部阶段</option>' +
      list.map(function (s) { return '<option value="' + s + '">' + s + '</option>'; }).join('');
    sel.value = list.indexOf(keep) >= 0 ? keep : '';
    state.stage = sel.value;
  }

  /* ---------- 渲染 ---------- */
  function render() {
    const rows = filtered();
    const pages = Math.max(1, Math.ceil(rows.length / PAGE));
    if (state.page > pages) state.page = pages;
    const slice = rows.slice((state.page - 1) * PAGE, state.page * PAGE);
    const html = [];
    slice.forEach(function (m) {
      const idx = m.code + '|' + m.cat + '|' + m.start;
      const open = !!state.open[idx];
      html.push('<tr class="matter' + (open ? ' open' : '') + '" data-k="' + idx + '">' +
        '<td class="num">' + m.end + '</td><td class="num">' + m.code + '</td>' +
        '<td>' + esc(m.name) + '</td><td>' + m.board + '</td>' +
        '<td><span class="tag ' + m.cat + '">' + CATS[m.cat] + '</span></td>' +
        '<td><span class="stage ' + stageClass(m.stage) + '">' + m.stage + '</span></td>' +
        '<td class="t-name"><a href="' + m.url + '" target="_blank" rel="noopener" title="' + esc(m.latest) + '">' +
        esc(m.latest) + '</a></td>' +
        '<td class="num">' + m.count + '</td><td class="num">' + m.start + '</td></tr>');
      html.push('<tr class="acts' + (open ? '' : ' hidden') + '" data-k="' + idx + '"><td colspan="9">' +
        '<ol class="timeline">' + m.acts.map(function (a) {
          return '<li><span class="d">' + a[0] + '</span><a href="' + a[2] + '" target="_blank" rel="noopener">' +
            esc(a[1]) + '</a></li>';
        }).join('') + '</ol>' +
        (m.count > m.acts.length
          ? '<div class="more">另有 ' + (m.count - m.acts.length) + ' 条公告未展开（保留最早 6 条与最近 ' +
            (m.acts.length - 6) + ' 条）</div>'
          : '') +
        '</td></tr>');
    });
    $('#tbody').innerHTML = html.join('');
    $('#cnt').textContent = fmt(rows.length);
    $('#pageInfo').textContent = '第 ' + state.page + ' / ' + pages + ' 页（每页 ' + PAGE + ' 个事项）';
    $('#prev').disabled = state.page <= 1;
    $('#next').disabled = state.page >= pages;
    $('#listNote').textContent = '共 ' + fmt(ST.matters) + ' 个事项 · ' + fmt(ST.companies) +
      ' 家公司 · ' + fmt(ST.total) + ' 条公告；点击任意一行展开公告时间线';
  }

  /* ---------- 图表 ---------- */
  const charts = {};
  function chart(id) {
    if (!charts[id]) charts[id] = echarts.init(document.getElementById(id));
    return charts[id];
  }
  function drawCharts() {
    const byMonth = ST.byMonth || {};
    const ms = Object.keys(byMonth).sort();
    chart('trendChart').setOption({
      grid: { left: 46, right: 20, top: 34, bottom: 52 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { top: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
      xAxis: { type: 'category', data: ms, axisLabel: { fontSize: 10, rotate: ms.length > 24 ? 45 : 0 }, axisTick: { show: false } },
      yAxis: { type: 'value', splitLine: { lineStyle: { color: '#F1F3F5' } }, axisLabel: { fontSize: 11 } },
      dataZoom: [{ type: 'inside' }, { type: 'slider', height: 14, bottom: 6 }],
      series: CAT_ORDER.map(function (c) {
        return {
          name: CATS[c], type: 'bar', stack: 'total', barMaxWidth: 26,
          itemStyle: { color: COLORS[c] },
          data: ms.map(function (m) { return (byMonth[m] || {})[c] || 0; }),
        };
      }),
    }, true);

    const byCat = ST.byCat || {};
    chart('mixChart').setOption({
      tooltip: { trigger: 'item', formatter: '{b}<br>{c} 个事项（{d}%）' },
      legend: { bottom: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
      series: [{
        type: 'pie', radius: ['46%', '70%'], center: ['50%', '46%'],
        label: { formatter: '{b}\n{d}%', fontSize: 11 },
        data: CAT_ORDER.map(function (c) {
          return { name: CATS[c], value: byCat[c] || 0, itemStyle: { color: COLORS[c] } };
        }),
      }],
    }, true);

    const byBoard = ST.byBoard || {};
    chart('boardChart').setOption({
      grid: { left: 66, right: 24, top: 30, bottom: 16 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { top: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
      xAxis: { type: 'value', splitLine: { lineStyle: { color: '#F1F3F5' } }, axisLabel: { fontSize: 11 } },
      yAxis: { type: 'category', data: BOARDS.slice().reverse(), axisTick: { show: false }, axisLabel: { fontSize: 11 } },
      series: CAT_ORDER.map(function (c) {
        return {
          name: CATS[c], type: 'bar', stack: 'b', barMaxWidth: 22,
          itemStyle: { color: COLORS[c] },
          data: BOARDS.map(function (b) { return (byBoard[b] || {})[c] || 0; }),
        };
      }),
    }, true);

    const arr = (ST.top || []).slice(0, 20).reverse();
    chart('topChart').setOption({
      grid: { left: 132, right: 56, top: 12, bottom: 12 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      xAxis: { type: 'value', splitLine: { lineStyle: { color: '#F1F3F5' } }, axisLabel: { fontSize: 11 } },
      yAxis: {
        type: 'category', data: arr.map(function (x) { return x[0] + ' ' + x[1]; }),
        axisTick: { show: false }, axisLabel: { fontSize: 11 },
      },
      series: [{
        type: 'bar', barMaxWidth: 12, itemStyle: { color: '#0F766E', borderRadius: [0, 3, 3, 0] },
        label: { show: true, position: 'right', fontSize: 11 },
        data: arr.map(function (x) { return x[2]; }),
      }],
    }, true);
  }

  /* ---------- 事件 ---------- */
  $('#rangeSeg').addEventListener('click', function (e) {
    const b = e.target.closest('button');
    if (!b) return;
    state.range = b.dataset.v;
    [...$('#rangeSeg').children].forEach(function (x) { x.classList.toggle('on', x === b); });
    state.page = 1;
    render();
  });
  $('#cat').addEventListener('change', function (e) {
    state.cat = e.target.value; state.page = 1; stageOptions(); render();
  });
  $('#stage').addEventListener('change', function (e) { state.stage = e.target.value; state.page = 1; render(); });
  $('#board').addEventListener('change', function (e) { state.board = e.target.value; state.page = 1; render(); });
  $('#q').addEventListener('input', function (e) { state.q = e.target.value.trim(); state.page = 1; render(); });
  $('#prev').addEventListener('click', function () { if (state.page > 1) { state.page--; render(); } });
  $('#next').addEventListener('click', function () { state.page++; render(); });
  $('#tbody').addEventListener('click', function (e) {
    const tr = e.target.closest('tr.matter');
    if (!tr) return;
    const k = tr.dataset.k;
    state.open[k] = !state.open[k];
    tr.classList.toggle('open', state.open[k]);
    const acts = document.querySelector('tr.acts[data-k="' + k.replace(/"/g, '') + '"]');
    if (acts) acts.classList.toggle('hidden', !state.open[k]);
  });

  stageOptions();
  render();
  drawCharts();
  window.addEventListener('resize', function () {
    Object.keys(charts).forEach(function (k) { charts[k].resize(); });
  });
})();
