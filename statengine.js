/* 静态模式下的统计引擎：与 app/stats.py 保持一致的计算口径 */
(() => {
  const STAGE_ORDER = ['已受理', '已问询', '已回复', '上市委会议', '补充审核',
    '中止及财报更新', '提交注册', '注册结果', '审核结果', '已启动发行', '已上市', '终止', '其他'];
  const ISSUED_STAGES = ['注册结果', '已发行', '已上市', '已启动发行', '审核结果'];
  const REGISTERED_STAGES = new Set(['注册结果', '审核结果', '已发行', '已启动发行', '已上市']);
  const IN_REVIEW_STAGES = new Set(['已受理', '已问询', '已回复', '补充审核', '中止及财报更新']);
  // 阶段已越过“待注册”且更新日期早于统计时点的项目，不再计入期末待注册/在审
  const finalReached = (x, t) => {
    const done = REGISTERED_STAGES.has(x.st) || x.st === '终止'
      || x.sta === 'REGISTERED' || x.sta === 'TERMINATED';
    return !!(done && x.up && x.up < t);
  };
  const isCurrent = (end) => {
    const t = new Date(); t.setHours(0, 0, 0, 0);
    return end >= t;
  };
  const ACTIVE_STAGES = new Set(['已受理', '已问询', '已回复', '上市委会议', '补充审核', '中止及财报更新']);
  const MARKET_ORDER = ['SSE', 'SZSE', 'BSE', 'NEEQ'];
  const TYPE_ORDER = ['IPO', 'REFINANCE', 'MA', 'NEEQ_LISTING'];
  const STATUS_ORDER = ['ACCEPTED', 'REVIEWING', 'PASSED', 'PENDING_REG', 'REGISTERED', 'TERMINATED'];
  const SPONSOR_CANON = {
    '华泰联合证券': '华泰联合', '中信建投证券': '中信建投', '国信': '国信证券',
    '银河证券': '中国银河证券', '申万宏源证券承销保荐': '申万宏源承销保荐',
    '国联民生证券承销保荐': '国联民生承销保荐', '长江保荐': '长江承销',
    '长江证券承销保荐': '长江承销', '东方投行': '东方承销保荐',
    '中国国际金融': '中金公司', '国泰海通证券': '国泰海通',
    '国泰君安证券': '国泰君安', '东方证券承销保荐': '东方承销保荐',
    '中天国富证券': '中天国富', '恒泰长财': '恒泰长财证券',
    '东亚前海': '东亚前海证券', '东方花旗': '东方花旗证券',
    '瑞信方正': '瑞信方正证券', '中银证券': '中银国际证券',
    '湘财证券股份': '湘财证券', '国联民生': '国联民生承销保荐',
    '国联民生保荐': '国联民生承销保荐', '国联证券': '国联民生承销保荐',
    '方正证券承销保荐': '方正承销保荐',
    '第一创业证券承销保荐': '第一创业承销保荐',
    '一创投行': '第一创业承销保荐', '长江承销保荐': '长江承销',
  };
  const HEAT_GROUPS = [
    ['SSE', '主板', '上交所主板'], ['SSE', '科创板', '上交所科创板'],
    ['SZSE', '主板', '深交所主板'], ['SZSE', '创业板', '深交所创业板'], ['BSE', '北交所', '北交所'],
  ];
  const BOARD_ORDER = HEAT_GROUPS.map((g) => g[2]).concat(['新三板']);
  const BOARD_MAP = {};
  HEAT_GROUPS.forEach(([m, b, l]) => { BOARD_MAP[`${m}|${b}`] = l; });
  BOARD_MAP['NEEQ|新三板'] = '新三板';

  const pad = (n) => String(n).padStart(2, '0');
  const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const toDate = (s) => {
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const [y, m, d] = s.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d));
  };
  const iso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
  const split = (v) => (v || '').split(',').filter(Boolean);

  function canonSponsor(name) {
    const k = (name || '').trim();
    return SPONSOR_CANON[k] || k;
  }

  function boardLabel(p) {
    return BOARD_MAP[`${p.market}|${p.board}`] || p.board || '其他';
  }

  function normalizeRange(frm, to) {
    if (!frm && !to) return [toDate('2000-01-01'), toDate(todayISO())];
    const end = toDate(to) || toDate(todayISO());
    const start = toDate(frm) || addDays(end, -365);
    return start > end ? [end, start] : [start, end];
  }

  function buckets(gran, start, end) {
    const out = [];
    if (gran === 'day') {
      let cur = start;
      while (cur <= end && out.length < 800) {
        out.push([cur, addDays(cur, 1), iso(cur)]);
        cur = addDays(cur, 1);
      }
    } else if (gran === 'week') {
      const wd = (start.getUTCDay() + 6) % 7;
      let cur = addDays(start, -wd);
      while (cur <= end && out.length < 800) {
        const nxt = addDays(cur, 7);
        const last = addDays(nxt, -1);
        const lab = cur.getUTCFullYear() === last.getUTCFullYear()
          ? `${pad(cur.getUTCMonth() + 1)}-${pad(cur.getUTCDate())}~${pad(last.getUTCMonth() + 1)}-${pad(last.getUTCDate())}`
          : `${cur.getUTCFullYear()}-${pad(cur.getUTCMonth() + 1)}-${pad(cur.getUTCDate())}~${pad(last.getUTCMonth() + 1)}-${pad(last.getUTCDate())}`;
        out.push([cur, nxt, lab]);
        cur = nxt;
      }
    } else if (gran === 'year') {
      let cur = new Date(Date.UTC(start.getUTCFullYear(), 0, 1));
      while (cur <= end && out.length < 800) {
        const nxt = new Date(Date.UTC(cur.getUTCFullYear() + 1, 0, 1));
        out.push([cur, nxt, String(cur.getUTCFullYear())]);
        cur = nxt;
      }
    } else {
      let cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
      while (cur <= end && out.length < 800) {
        const nxt = new Date(Date.UTC(cur.getUTCFullYear() + (cur.getUTCMonth() === 11 ? 1 : 0), (cur.getUTCMonth() + 1) % 12, 1));
        out.push([cur, nxt, `${cur.getUTCFullYear()}-${pad(cur.getUTCMonth() + 1)}`]);
        cur = nxt;
      }
    }
    return out;
  }

  const inRange = (value, start, end) => {
    const d = toDate(value);
    return !!d && start <= d && d <= end;
  };

  function select(items, markets, types, sponsor) {
    let rows = items;
    if (markets.length) rows = rows.filter((p) => markets.includes(p.market));
    if (types.length) rows = rows.filter((p) => types.includes(p.type));
    if (sponsor) {
      const s = canonSponsor(sponsor);
      rows = rows.filter((p) => (p.sponsor_list || []).includes(s)
        || p.sponsor_short === s || p.sponsor === sponsor);
    }
    return rows;
  }

  function recentMonths(n) {
    const now = new Date();
    const base = now.getFullYear() * 12 + now.getMonth();
    const out = [];
    for (let i = n - 1; i >= 0; i -= 1) {
      const t = base - i;
      out.push(`${Math.floor(t / 12)}-${pad((t % 12) + 1)}`);
    }
    return out;
  }

  function heatData(rows) {
    const months = recentMonths(12);
    const index = {};
    months.forEach((m, i) => { index[m] = i; });
    const boards = HEAT_GROUPS.map((g) => g[2]);
    const groupOf = {};
    HEAT_GROUPS.forEach(([m, b, l]) => { groupOf[`${m}|${b}`] = l; });
    const out = { months, boards, passed: {}, registered: {} };
    boards.forEach((b) => { out.passed[b] = months.map(() => 0); out.registered[b] = months.map(() => 0); });
    rows.forEach((p) => {
      const lab = groupOf[`${p.market}|${p.board}`];
      if (!lab) return;
      [['passed', 'pass_date'], ['registered', 'register_date']].forEach(([key, field]) => {
        const d = p[field];
        if (!d) return;
        const mi = index[d.slice(0, 7)];
        if (mi !== undefined) out[key][lab][mi] += 1;
      });
    });
    return out;
  }

  function stageAt(stage, a, pa, rg, te, t, issue, listing, su, raw) {
    if (te && te < t) {
      const regTerm = /终止注册|撤销注册/.test(raw || '');
      return ['注册结果', '审核结果'].includes(stage) && regTerm ? stage : '终止';
    }
    if (listing && listing < t) return '已上市';
    if (issue && issue < t) return '已启动发行';
    if (rg && rg < t) {
      if (stage === '注册结果' || stage === '审核结果') return stage;
      if (stage === '已发行' || stage === '已上市') return '已上市';
      if (stage === '已启动发行') return '已启动发行';
      // 注册日期是“取得批文”的唯一依据：即使阶段字段滞后，也不能再显示为提交注册
      return '注册结果';
    }
    if (pa && pa < t) {
      if (ISSUED_STAGES.includes(stage)) return stage === '已发行' ? '已上市' : stage;
      if (su && su < t) return '提交注册';
      if (['提交注册', '补充审核', '中止及财报更新', '上市委会议'].includes(stage)) return stage;
      return '上市委会议';
    }
    if (a && a < t) return ACTIVE_STAGES.has(stage) ? stage : (stage || '其他');
    return null;
  }

  function compute(items, params) {
    const p = params || {};
    const gran = ['day', 'week', 'month', 'year'].includes(p.gran) ? p.gran : 'month';
    const markets = split(p.markets);
    const types = split(p.types);
    const [start, end] = normalizeRange(p.frm, p.to);
    const rows = select(items, markets, types, p.sponsor);
    const parsed = rows.map((x) => ({
      p: x, a: toDate(x.accept_date), inq: toDate(x.inquiry_date), rep: toDate(x.reply_date),
      pa: toDate(x.pass_date), su: toDate(x.submit_date), rg: toDate(x.register_date),
      te: toDate(x.terminate_date), st: x.stage || '其他', sr: x.status_raw || '',
      sta: x.status || '', up: toDate(x.update_date),
      isd: toDate(x.issue_date), lsd: toDate(x.list_date),
      legacy: String(x.id || '').startsWith('IFIND:'),
    }));
    const tEnd = addDays(end, 1);
    const current = isCurrent(end);
    const series = buckets(gran, start, end).map(([bStart, bEnd, label]) => {
      let accepted = 0; let passed = 0; let submitted = 0; let registered = 0;
      let terminated = 0; let reviewing = 0; let pending = 0;
      const stages = {};
      STAGE_ORDER.forEach((k) => { stages[k] = 0; });
      parsed.forEach((x) => {
        const base = x.a || x.inq || x.rep;
        if (x.a && x.a >= bStart && x.a < bEnd) accepted += 1;
        if (x.pa && x.pa >= bStart && x.pa < bEnd) passed += 1;
        if (x.su && x.su >= bStart && x.su < bEnd) submitted += 1;
        if (x.rg && x.rg >= bStart && x.rg < bEnd) registered += 1;
        if (x.te && x.te >= bStart && x.te < bEnd) terminated += 1;
        if (base && !x.legacy && base < bEnd && !(x.pa && x.pa < bEnd) && !(x.rg && x.rg < bEnd) && !(x.te && x.te < bEnd) && !finalReached(x, bEnd)) reviewing += 1;
        if (x.pa && !x.legacy && x.pa < bEnd && !(x.rg && x.rg < bEnd) && !(x.te && x.te < bEnd) && !finalReached(x, bEnd)) pending += 1;
        const at = x.legacy ? null : stageAt(x.st, x.a, x.pa, x.rg, x.te, bEnd, x.isd, x.lsd, x.su, x.sr);
        if (at) stages[at] = (stages[at] || 0) + 1;
      });
      return {
        label, start: iso(bStart), end: iso(addDays(bEnd, -1)),
        accepted, passed, submit: submitted, registered, terminated,
        reviewing, pendingReg: pending, stages,
      };
    });
    const sel = parsed.filter((x) => [x.a, x.pa, x.su, x.rg, x.te].some((d) => d && d >= start && d <= end));
    const reviewingNow = (x) => {
      if (current && !IN_REVIEW_STAGES.has(x.st)) return false;
      const base = x.a || x.inq || x.rep;
      return !!(base && !x.legacy && base < tEnd && !(x.pa && x.pa < tEnd) && !(x.rg && x.rg < tEnd) && !(x.te && x.te < tEnd) && !finalReached(x, tEnd));
    };
    const kpi = {
      accepted: parsed.filter((x) => x.a && x.a >= start && x.a <= end).length,
      passed: parsed.filter((x) => x.pa && x.pa >= start && x.pa <= end).length,
      submit: parsed.filter((x) => x.su && x.su >= start && x.su <= end).length,
      registered: parsed.filter((x) => x.rg && x.rg >= start && x.rg <= end).length,
      terminated: parsed.filter((x) => x.te && x.te >= start && x.te <= end).length,
      reviewing: parsed.filter(reviewingNow).length,
      pendingReg: parsed.filter((x) => !x.legacy && x.pa && x.pa < tEnd && !(x.rg && x.rg < tEnd) && !(x.te && x.te < tEnd) && !finalReached(x, tEnd)).length,
      total: sel.length,
    };
    const marketMix = {}; const typeMix = {}; const statusMix = {};
    sel.forEach((x) => {
      marketMix[x.p.market] = (marketMix[x.p.market] || 0) + 1;
      typeMix[x.p.type] = (typeMix[x.p.type] || 0) + 1;
      statusMix[x.p.status] = (statusMix[x.p.status] || 0) + 1;
    });
    const passBoard = {}; const reviewBoard = {}; const industryMix = {}; let neeqExcluded = 0;
    parsed.forEach((x) => {
      if (x.pa && x.pa >= start && x.pa <= end) {
        const k = boardLabel(x.p); passBoard[k] = (passBoard[k] || 0) + 1;
        if (x.p.type === 'NEEQ_LISTING') {
          neeqExcluded += 1;
        } else {
          const ind = String(x.p.industry || '').trim() || '未披露';
          industryMix[ind] = (industryMix[ind] || 0) + 1;
        }
      }
      if (reviewingNow(x)) {
        const k = boardLabel(x.p); reviewBoard[k] = (reviewBoard[k] || 0) + 1;
      }
    });
    const industryBoard = Object.keys(industryMix)
      .filter((k) => k !== '未披露')
      .map((k) => ({ industry: k, count: industryMix[k] }))
      .sort((a, b) => (b.count - a.count) || a.industry.localeCompare(b.industry, 'zh'))
      .slice(0, 20);
    const mix = (src, order) => order.filter((k) => src[k]).map((k) => ({ key: k, value: src[k] }));
    const boardStats = {};
    parsed.forEach((x) => {
      if (x.legacy) return;
      const at = stageAt(x.st, x.a, x.pa, x.rg, x.te, tEnd, x.isd, x.lsd, x.su, x.sr);
      if (!at) return;
      const m = x.p.market;
      boardStats[m] = boardStats[m] || {};
      boardStats[m][at] = (boardStats[m][at] || 0) + 1;
    });
    /* 过会与注册效率：仅 IPO，按交易所 × 板块（独立市场与时间区间） */
    const BOARD_SEQ = ['主板', '科创板', '创业板', '北交所'];
    const dayDiff = (a, b) => Math.round((b - a) / 86400000);
    const avgOf = (v) => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : null);
    const medOf = (v) => {
      if (!v.length) return null;
      const s = [...v].sort((a, b) => a - b);
      const m = Math.floor(s.length / 2);
      return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
    };
    const pctOf = (v, q) => {
      if (!v.length) return null;
      const s = [...v].sort((a, b) => a - b);
      const k = (s.length - 1) * q;
      const f = Math.floor(k);
      const c = Math.min(f + 1, s.length - 1);
      return s[f] + (s[c] - s[f]) * (k - f);
    };
    const effStart = p.effFrm ? (toDate(p.effFrm) || start) : start;
    const effEnd = p.effTo ? (toDate(p.effTo) || end) : end;
    const effBase = select(items, split(p.effMarkets), [], p.sponsor).filter((x) => x.type === 'IPO');
    const eff = {};
    effBase.forEach((x) => {
      const pa = toDate(x.pass_date);
      const a = toDate(x.accept_date);
      const rg = toDate(x.register_date);
      const bl = x.board || '—';
      const key = `${x.market}|${bl}`;
      const g = eff[key] || (eff[key] = { market: x.market, board: bl, passN: 0, passDays: [], regN: 0, regDays: [] });
      if (pa && pa >= effStart && pa <= effEnd) {
        g.passN += 1;
        if (a && pa >= a) g.passDays.push(dayDiff(a, pa));
      }
      if (rg && rg >= effStart && rg <= effEnd) {
        g.regN += 1;
        if (pa && rg >= pa) g.regDays.push(dayDiff(pa, rg));
      }
    });
    const efficiency = Object.keys(eff).map((k) => {
      const g = eff[k];
      return {
        market: g.market, board: g.board,
        passN: g.passN, passAvg: avgOf(g.passDays), passMed: medOf(g.passDays),
        passP25: pctOf(g.passDays, 0.25), passP75: pctOf(g.passDays, 0.75),
        regN: g.regN, regAvg: avgOf(g.regDays), regMed: medOf(g.regDays),
        regP25: pctOf(g.regDays, 0.25), regP75: pctOf(g.regDays, 0.75),
      };
    }).sort((a, b) => MARKET_ORDER.indexOf(a.market) - MARKET_ORDER.indexOf(b.market)
      || BOARD_SEQ.indexOf(a.board) - BOARD_SEQ.indexOf(b.board));
    /* 阶段 × 板块矩阵：仅 IPO，按当前审核阶段（不随时间筛选变化） */
    const MATRIX_STAGES = ['已受理', '已问询', '已回复', '上市委会议', '提交注册',
      '注册结果', '中止及财报更新', '终止', '已发行'];
    const matrixBoards = BOARD_ORDER.slice(0, 5);
    const matrix = {};
    MATRIX_STAGES.forEach((s) => {
      matrix[s] = {};
      matrixBoards.forEach((b) => { matrix[s][b] = 0; });
    });
    const matrixNow = addDays(toDate(todayISO()), 1);
    items.forEach((x) => {
      if (x.type !== 'IPO') return;
      let st = stageAt(x.stage || '其他', toDate(x.accept_date), toDate(x.pass_date),
        toDate(x.register_date), toDate(x.terminate_date), matrixNow,
        toDate(x.issue_date), toDate(x.list_date), toDate(x.submit_date), x.status_raw);
      if (!st) st = x.stage || '其他';
      if (st === '已启动发行' || st === '已上市') st = '已发行';
      if (!matrix[st]) return;
      const b = boardLabel(x);
      if (matrix[st][b] != null) matrix[st][b] += 1;
    });
    const stageBoard = {
      boards: matrixBoards,
      rows: MATRIX_STAGES.map((s) => ({
        stage: s, counts: matrix[s],
        total: matrixBoards.reduce((n, b) => n + matrix[s][b], 0),
      })),
    };
    return {
      from: iso(start), to: iso(end), gran,
      effFrom: iso(effStart), effTo: iso(effEnd),
      series, kpi, heat: heatData(rows),
      stageBoard,
      statusBoard: MARKET_ORDER.filter((m) => boardStats[m])
        .map((m) => ({ market: m, stages: boardStats[m] })),
      passBoardMix: mix(passBoard, BOARD_ORDER),
      industryBoard,
      industryMissing: industryMix['未披露'] || 0,
      industryMissingTotal: items.filter((x) => !String(x.industry || '').trim()).length,
      neeqExcluded,
      reviewBoardMix: mix(reviewBoard, BOARD_ORDER),
      marketMix: mix(marketMix, MARKET_ORDER),
      typeMix: mix(typeMix, TYPE_ORDER),
      statusMix: mix(statusMix, STATUS_ORDER),
      efficiency,
      projectCount: sel.length,
    };
  }

  function sponsors(items, params) {
    const p = params || {};
    const [start, end] = normalizeRange(p.frm, p.to);
    const rows = select(items, split(p.markets), split(p.types), null);
    const agg = {};
    rows.forEach((x) => {
      if (!['accept_date', 'pass_date', 'register_date', 'terminate_date', 'update_date']
        .some((k) => inRange(x[k], start, end))) return;
      let names = (x.sponsor_list && x.sponsor_list.length)
        ? x.sponsor_list : [x.sponsor_short || '未披露'];
      names = [...new Set(names.map((n) => canonSponsor(n)).filter(Boolean))];
      if (!names.length) names = ['未披露'];
      names.forEach((key) => {
        const s = agg[key] || { sponsor: key, total: 0, accepted: 0, passed: 0, registered: 0, terminated: 0, ipo: 0, joint: 0 };
        s.total += 1;
        s.ipo += x.type === 'IPO' ? 1 : 0;
        s.accepted += inRange(x.accept_date, start, end) ? 1 : 0;
        s.passed += inRange(x.pass_date, start, end) ? 1 : 0;
        s.registered += inRange(x.register_date, start, end) ? 1 : 0;
        s.terminated += inRange(x.terminate_date, start, end) ? 1 : 0;
        if (names.length > 1) s.joint += 1;
        agg[key] = s;
      });
    });
    const out = Object.values(agg).filter((x) => x.passed > 0 && x.sponsor !== '未披露');
    out.sort((a, b) => (b.passed - a.passed) || (b.total - a.total) || a.sponsor.localeCompare(b.sponsor, 'zh'));
    const pageSize = Math.max(1, Number(p.pageSize || 30));
    const page = Math.max(1, Number(p.page || 1));
    return { total: out.length, items: out.slice((page - 1) * pageSize, page * pageSize) };
  }

  function boardProjects(items, params) {
    const p = params || {};
    const [start, end] = normalizeRange(p.frm, p.to);
    const rows = select(items, split(p.markets), split(p.types), p.sponsor);
    const tEnd = addDays(end, 1);
    const out = rows.filter((x) => {
      if (boardLabel(x) !== p.board) return false;
      if (p.basis === 'pass') return inRange(x.pass_date, start, end);
      const base = toDate(x.accept_date) || toDate(x.inquiry_date) || toDate(x.reply_date);
      const pa = toDate(x.pass_date);
      const rg = toDate(x.register_date);
      const te = toDate(x.terminate_date);
      return !!(base && base < tEnd && !(pa && pa < tEnd) && !(rg && rg < tEnd) && !(te && te < tEnd));
    });
    const key = p.basis === 'pass' ? 'pass_date' : 'update_date';
    out.sort((a, b) => ((b[key] || '') > (a[key] || '') ? 1 : -1));
    return { total: out.length, items: out.slice(0, 300) };
  }

  function chartProjects(items, params) {
    const p = params || {};
    const [start, end] = normalizeRange(p.frm, p.to);
    let rows = select(items, split(p.markets), split(p.types), p.sponsor);
    if (p.board) rows = rows.filter((x) => boardLabel(x) === p.board);
    if (p.law) rows = rows.filter((x) => (x.law_firm || '') === p.law);
    if (p.account) rows = rows.filter((x) => (x.account_firm || '') === p.account);
    if (p.industry) {
      rows = rows.filter((x) => x.type !== 'NEEQ_LISTING'
        && String(x.industry || '').trim() === p.industry);
    }
    if (p.nowStage) {
      const want = p.nowStage;
      rows = rows.filter((x) => x.type === 'IPO' && (want === '已发行'
        ? ['已发行', '已启动发行', '已上市'].includes(x.stage || '其他')
        : (x.stage || '其他') === want));
    }
    const tEnd = addDays(end, 1);
    const fields = {
      accepted: 'accept_date', passed: 'pass_date', submit: 'submit_date',
      registered: 'register_date', terminated: 'terminate_date',
    };
    const field = fields[p.basis];
    let out;
    let sortKey;
    if (p.nowStage) {
      out = rows;
      sortKey = 'update_date';
    } else if (field) {
      out = rows.filter((x) => inRange(x[field], start, end));
      sortKey = field;
    } else {
      out = rows.filter((x) => {
        const a = toDate(x.accept_date);
        const inq = toDate(x.inquiry_date);
        const rep = toDate(x.reply_date);
        const pa = toDate(x.pass_date);
        const rg = toDate(x.register_date);
        const te = toDate(x.terminate_date);
        const legacy = String(x.id || '').startsWith('IFIND:');
        if (p.basis === 'reviewing') {
          const base = a || inq || rep;
          const up = toDate(x.update_date);
          const done = REGISTERED_STAGES.has(x.stage || '其他') || (x.stage || '') === '终止'
            || x.status === 'REGISTERED' || x.status === 'TERMINATED';
          const stageOk = !isCurrent(end) || IN_REVIEW_STAGES.has(x.stage || '其他');
          return !!(stageOk && !legacy && base && base < tEnd && !(pa && pa < tEnd) && !(rg && rg < tEnd) && !(te && te < tEnd)
            && !(done && up && up < tEnd));
        }
        if (p.basis === 'pendingReg') {
          const up = toDate(x.update_date);
          const done = REGISTERED_STAGES.has(x.stage || '其他') || (x.stage || '') === '终止'
            || x.status === 'REGISTERED' || x.status === 'TERMINATED';
          return !!(pa && !legacy && pa < tEnd && !(rg && rg < tEnd) && !(te && te < tEnd)
            && !(done && up && up < tEnd));
        }
        if (p.basis === 'stage') {
          return !legacy
            && stageAt(x.stage || '其他', a, pa, rg, te, tEnd,
              toDate(x.issue_date), toDate(x.list_date), toDate(x.submit_date), x.status_raw) === p.stage;
        }
        return false;
      });
      sortKey = 'update_date';
    }
    out.sort((a, b) => ((b[sortKey] || '') > (a[sortKey] || '') ? 1 : -1));
    return { total: out.length, items: out.slice(0, 300) };
  }

  const STAGE_DATE = {
    '已受理': 'accept_date', '已问询': 'inquiry_date', '已回复': 'reply_date',
    '上市委会议': 'meeting_date', '提交注册': 'submit_date', '注册结果': 'register_date',
    '终止': 'terminate_date', '已启动发行': 'issue_date', '已上市': 'list_date',
  };

  const TYPE_LABELS = { IPO: 'IPO', REFINANCE: '再融资', MA: '并购重组', NEEQ_LISTING: '推荐挂牌' };

  function filterRows(items, params) {
    const p = params || {};
    const [start, end] = normalizeRange(p.frm, p.to);
    let rows = select(items, split(p.markets), [], p.sponsor);
    const typeLabels = split(p.types);
    if (typeLabels.length) {
      rows = rows.filter((x) => typeLabels.includes(x.ref_type || TYPE_LABELS[x.type] || x.type));
    }
    const anyDate = (x) => ['accept_date', 'pass_date', 'register_date', 'terminate_date', 'update_date']
      .some((k) => inRange(x[k], start, end));
    const stages = split(p.stage);
    if (stages.length) {
      rows = rows.filter((x) => stages.some((s) => {
        const field = STAGE_DATE[s];
        if (!field) return (x.stage || '') === s && anyDate(x);
        return inRange(field === 'meeting_date' ? (x.meeting_date || x.pass_date) : x[field], start, end);
      }));
    } else {
      rows = rows.filter(anyDate);
    }
    const boards = split(p.board);
    if (boards.length) rows = rows.filter((x) => boards.includes(x.board || ''));
    const regions = split(p.region);
    if (regions.length) rows = rows.filter((x) => regions.includes(x.region || ''));
    if (p.status) rows = rows.filter((x) => x.status === p.status);
    if (p.q) {
      const ql = p.q.toLowerCase();
      rows = rows.filter((x) => [x.name, x.short_name, x.code]
        .some((v) => (v || '').toLowerCase().includes(ql)));
    }
    const sort = p.sort || '-update_date';
    const field = sort.replace(/^-/, '');
    const dir = sort.startsWith('-') ? -1 : 1;
    const num = (v) => (v == null || v === '' ? null : Number(v));
    const SORT_GET = {
      name: (x) => x.name || x.short_name || '',
      board: (x) => `${x.board || ''} ${x.market || ''}`,
      region: (x) => x.region || '',
      ref_type: (x) => x.ref_type || TYPE_LABELS[x.type] || x.type || '',
      fund: (x) => (Number(x.fund) > 0 ? Number(x.fund) : null),
      pe_ratio: (x) => num(x.pe_ratio),
      stage: (x) => x.stage || '',
      sponsor: (x) => x.sponsor_short || x.sponsor || '',
      accept_date: (x) => x.accept_date || '',
      inquiry_date: (x) => x.inquiry_date || '',
      reply_date: (x) => x.reply_date || '',
      meeting_date: (x) => x.meeting_date || '',
      submit_date: (x) => x.submit_date || '',
      register_date: (x) => x.register_date || '',
      update_date: (x) => x.update_date || '',
    };
    const get = SORT_GET[field];
    if (get) {
      const empty = (v) => v == null || v === '' || (typeof v === 'number' && !Number.isFinite(v));
      const textKeys = ['name', 'board', 'region', 'ref_type', 'stage', 'sponsor'];
      rows = rows.slice().sort((a, b) => {
        const av = get(a);
        const bv = get(b);
        if (empty(av) || empty(bv)) return empty(av) === empty(bv) ? 0 : (empty(av) ? 1 : -1);
        let c;
        if (field === 'fund' || field === 'pe_ratio') c = av - bv;
        else if (textKeys.includes(field)) c = String(av).localeCompare(String(bv), 'zh');
        else c = av > bv ? 1 : (av < bv ? -1 : 0);
        return c * dir;
      });
    }
    return rows;
  }

  function reviewResult(x) {
    const raw = `${x.review_result || ''}|${x.status_raw || ''}`;
    if (raw.includes('暂缓')) return '暂缓';
    if (raw.includes('取消')) return '取消';
    if (raw.includes('未通过') || raw.includes('不通过')) return '未通过';
    if (raw.includes('通过')) return '通过';
    if (x.register_date || ['提交注册', '注册结果', '已发行', '已启动发行', '已上市'].includes(x.stage || '')) return '通过';
    return '其他';
  }

  function reviewMeetings(items, params) {
    const p = params || {};
    const [start, end] = normalizeRange(p.frm, p.to);
    const rows = select(items, split(p.markets), [], null)
      .filter((x) => x.type === 'IPO' && inRange(x.meeting_date, start, end));
    rows.sort((a, b) => ((b.meeting_date || '') > (a.meeting_date || '') ? 1 : -1));
    const kpi = { total: rows.length, passed: 0, rejected: 0, deferred: 0, cancelled: 0, other: 0 };
    const map = { 通过: 'passed', 未通过: 'rejected', 暂缓: 'deferred', 取消: 'cancelled', 其他: 'other' };
    rows.forEach((x) => { kpi[map[reviewResult(x)]] += 1; });
    return { total: rows.length, kpi, items: rows.slice(0, 300) };
  }

  function issueDynamics(items, params) {
    const p = params || {};
    const [start, end] = normalizeRange(p.frm, p.to);
    const rows = select(items, split(p.markets), [], null)
      .filter((x) => x.type === 'IPO' && x.issue_date && inRange(x.issue_date, start, end));
    rows.sort((a, b) => ((b.issue_date || '') > (a.issue_date || '') ? 1 : -1));
    const prices = rows.map((x) => Number(x.issue_price)).filter((v) => Number.isFinite(v));
    const funds = rows.map((x) => Number(x.fund)).filter((v) => Number.isFinite(v) && v > 0);
    return {
      total: rows.length,
      listed: rows.filter((x) => x.list_date).length,
      avgPrice: prices.length ? prices.reduce((s, v) => s + v, 0) / prices.length : null,
      fundSum: funds.length ? funds.reduce((s, v) => s + v, 0) : null,
      fundN: funds.length,
      items: rows.slice(0, 300),
    };
  }

  function recentChanges(items, params) {
    const p = params || {};
    const days = Math.max(1, Math.min(90, Number(p.days || 14)));
    const end = toDate(todayISO());
    const start = addDays(end, -(days - 1));
    const defs = [
      ['accept_date', '受理'], ['pass_date', '过会'], ['submit_date', '提交注册'],
      ['register_date', '注册'], ['terminate_date', '终止'], ['issue_date', '发行'],
    ];
    const merged = {};
    select(items, split(p.markets), [], null).forEach((x) => {
      defs.forEach(([field, kind]) => {
        const d = toDate(x[field]);
        if (!d || d < start || d > end) return;
        const key = `${x.id}|${x[field]}`;
        const hit = merged[key];
        if (hit) {
          if (!hit.kinds.includes(kind)) hit.kinds.push(kind);
        } else {
          merged[key] = {
            id: x.id, name: x.name, short_name: x.short_name, market: x.market,
            board: x.board, type: x.type, stage: x.stage, date: x[field], kinds: [kind],
          };
        }
      });
    });
    const rows = Object.values(merged)
      .sort((a, b) => ((b.date || '') > (a.date || '') ? 1 : -1));
    const counts = {};
    rows.forEach((x) => x.kinds.forEach((k) => { counts[k] = (counts[k] || 0) + 1; }));
    return { days, total: rows.length, counts, items: rows.slice(0, 300) };
  }

  function agencies(items, params) {
    const p = params || {};
    const kind = p.kind || 'sponsor';
    const [start, end] = normalizeRange(p.frm, p.to);
    const rows = select(items, split(p.markets), [], null);
    const agg = {};
    let totalPassed = 0;
    rows.forEach((x) => {
      if (!['accept_date', 'pass_date', 'register_date', 'terminate_date', 'update_date']
        .some((k) => inRange(x[k], start, end))) return;
      let names;
      if (kind === 'sponsor') {
        names = (x.sponsor_list && x.sponsor_list.length) ? x.sponsor_list : [x.sponsor_short || '未披露'];
      } else {
        const raw = kind === 'law' ? x.law_firm : x.account_firm;
        names = String(raw || '').split(/[、,，;；]/).map((s) => s.trim()).filter(Boolean);
      }
      names = [...new Set(names)];
      if (!names.length) names = ['未披露'];
      const passedHit = inRange(x.pass_date, start, end);
      const meetHit = inRange(x.meeting_date || x.pass_date, start, end);
      const regHit = inRange(x.register_date, start, end);
      const termHit = inRange(x.terminate_date, start, end);
      const reviewing = !!(x.stage
        && ['已受理', '已问询', '已回复', '上市委会议', '补充审核', '中止及财报更新'].includes(x.stage)
        && !x.register_date && !x.terminate_date);
      if (passedHit) totalPassed += 1;
      names.forEach((name) => {
        const a = agg[name] || { name, total: 0, meeting: 0, passed: 0, registered: 0, terminated: 0, reviewing: 0 };
        a.total += 1;
        a.meeting += meetHit ? 1 : 0;
        a.passed += passedHit ? 1 : 0;
        a.registered += regHit ? 1 : 0;
        a.terminated += termHit ? 1 : 0;
        a.reviewing += reviewing ? 1 : 0;
        agg[name] = a;
      });
    });
    const out = Object.values(agg).filter((x) => x.name !== '未披露');
    out.forEach((a) => {
      a.passRate = a.meeting ? (a.passed / a.meeting) * 100 : null;
      a.share = totalPassed ? (a.passed / totalPassed) * 100 : null;
    });
    out.sort((a, b) => (b.passed - a.passed) || (b.total - a.total) || a.name.localeCompare(b.name, 'zh'));
    return { kind, totalPassed, items: out.slice(0, 50) };
  }

  function inquiryStats(items, params) {
    const p = params || {};
    const [start, end] = normalizeRange(p.frm, p.to);
    const rows = select(items, split(p.markets), [], null)
      .filter((x) => inRange(x.inquiry_date, start, end));
    const groups = {};
    const slot = (key, label, market, board) => {
      if (!groups[key]) groups[key] = { key, label, market, board, total: 0, replied: 0, days: [], rounds: [] };
      return groups[key];
    };
    rows.forEach((x) => {
      const a = toDate(x.inquiry_date);
      const b = toDate(x.reply_date);
      const gap = (a && b && b >= a) ? Math.round((b - a) / 86400000) : null;
      [slot('ALL', '全部', '', ''), slot(`${x.market}|${x.board}`, '', x.market, x.board)].forEach((g) => {
        g.total += 1;
        if (gap != null) { g.replied += 1; g.days.push(gap); }
        if (x.inquiry_rounds) g.rounds.push(x.inquiry_rounds);
      });
    });
    const medOf = (v) => {
      if (!v.length) return null;
      const s = [...v].sort((a, b) => a - b);
      const m = Math.floor(s.length / 2);
      return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
    };
    const out = Object.values(groups).map((g) => ({
      key: g.key, label: g.label, market: g.market, board: g.board,
      total: g.total, replied: g.replied,
      avgDays: g.days.length ? g.days.reduce((s, v) => s + v, 0) / g.days.length : null,
      medDays: medOf(g.days),
      avgRounds: g.rounds.length ? g.rounds.reduce((s, v) => s + v, 0) / g.rounds.length : null,
      roundN: g.rounds.length,
    }));
    const summary = out.find((x) => x.key === 'ALL') || null;
    const boards = out.filter((x) => x.key !== 'ALL')
      .sort((a, b) => b.total - a.total).slice(0, 12);
    return { total: summary ? summary.total : 0, summary, boards };
  }

  function query(items, params) {
    const p = params || {};
    const rows = filterRows(items, p);
    const total = rows.length;
    const pageSize = Math.max(1, Math.min(200, Number(p.pageSize || 20)));
    const page = Math.max(1, Number(p.page || 1));
    return { total, page, pageSize, items: rows.slice((page - 1) * pageSize, page * pageSize) };
  }

  window.StatEngine = { compute, sponsors, query, filterRows, boardProjects, chartProjects,
    reviewMeetings, issueDynamics, recentChanges, agencies, inquiryStats,
    boardLabel, canonSponsor, STAGE_ORDER };
})();
