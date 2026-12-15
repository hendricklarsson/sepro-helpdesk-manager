(function () {
  const LS_KEY = 'sla_daily_trend_entries_v1', SEED_FLAG = 'sla_daily_trend_seeded_v1', KPI = 70, PAGE = 10;
  const CATS = [
    { key: 'overall', ocr: 'all', label: 'All Tickets', color: '#0080C5', dash: [] },
    { key: 'openTender', ocr: 'open', label: 'Open Tender', color: '#38B449', dash: [6, 3] },
    { key: 'eventReviewer', ocr: 'event', label: 'Event Reviewer', color: '#F47A34', dash: [2, 2] },
    { key: 'sapMM', ocr: 'sap', label: 'SAP MM', color: '#902A90', dash: [8, 3, 2, 3] }
  ];
  const MONTH_COLORS = ['#0080C5', '#F47A34', '#38B449', '#902A90', '#ED2127', '#A8BF1F', '#00679E', '#B85718', '#1F7A2E', '#575F65', '#29ABE2', '#B3181D'];
  const SEED = [["2026-01-02",80.77,87.5,0,66.67],["2026-01-05",77.61,88,47.22,62.5],["2026-01-06",80.97,85.53,45.95,66.67],["2026-01-07",87.38,91.82,78.3,75],["2026-01-08",88.37,93.33,82.71,57.14],["2026-01-09",89.8,94.57,82.84,59.38],["2026-01-12",91.55,95.95,83.09,59.46],["2026-01-13",90.15,93.82,77.99,55.56],["2026-01-14",88.89,94.52,71.15,55.56],["2026-01-15",89.75,95.05,75.08,54.55],["2026-01-16",89.92,95.15,75.08,54.67],["2026-01-19",90.65,95.48,77.91,57.5],["2026-01-20",90.5,95.76,79.29,60.47],["2026-01-21",77.6,94.59,82.93,61.11],["2026-01-22",78.48,94.95,84.97,63.92],["2026-01-23",79.45,95.19,86.22,65.71],["2026-01-26",79.52,94.17,86.22,65.71],["2026-01-27",81.15,94.86,86.91,66.67],["2026-01-28",82.51,95.17,88.58,69.42],["2026-01-29",83.2,95.37,88.81,69.29],["2026-01-30",84.14,95.75,89.11,70.45],["2026-02-02",84.96,95.98,89.79,70.68],["2026-02-03",85.59,96.12,90.75,71.94],["2026-02-04",85.37,95.27,90.89,73.29],["2026-02-05",85.58,95.32,90.98,73.65],["2026-02-06",85.79,95.46,90.2,73.51],["2026-02-09",85.87,94.65,90.48,73.86],["2026-02-10",86.32,94.91,91.09,75.16],["2026-02-11",86.39,93.99,91.53,75.76],["2026-02-12",86.58,94.06,91.65,76.33],["2026-02-13",86.95,94.3,91.65,77.4],["2026-02-16",87.26,94.42,92.04,77.22],["2026-02-17",87.27,94.43,92.04,77.22],["2026-02-18",87.29,94.44,92.04,77.22],["2026-02-19",85.78,91.78,92.04,77.05],["2026-02-20",86.08,91.95,92.4,77.05],["2026-02-23",86.4,92.03,92.66,77.78],["2026-02-24",86.66,92.22,92.67,78.46],["2026-02-25",86.58,91.62,92.96,78.89],["2026-02-26",86.7,91.7,92.96,79.21],["2026-02-27",86.79,91.74,92.96,79.41],["2026-03-02",86.21,91.91,87.23,79.71],["2026-03-03",86.25,91.62,87.62,80],["2026-03-04",86.63,91.88,88.15,80.47],["2026-03-05",86.15,91,88.33,80.91],["2026-03-06",86.47,91.24,88.5,81.33],["2026-03-09",86.74,91.41,88.77,81.58],["2026-03-10",86.45,90.74,88.9,81.74],["2026-03-11",86.25,90.48,88.96,81.62],["2026-03-12",86.54,90.81,88.96,81.93],["2026-03-13",86.51,90.86,88.04,82.16],["2026-03-16",86.62,91.06,88.04,81.97],["2026-03-17",86.76,91.15,88.2,82.4],["2026-03-18",87.07,91.41,88.67,82.56],["2026-03-19",87.13,91.54,88.69,82.24],["2026-03-20",87.14,91.55,88.69,82.24],["2026-03-23",87.15,91.55,88.69,82.24],["2026-03-24",87.27,91.67,88.69,81.82],["2026-03-25",86.4,90.32,88.69,81.39],["2026-03-26",86.56,90.47,88.69,81.39],["2026-03-27",86.67,90.57,88.69,81.45],["2026-03-30",85.43,88.48,88.69,80.94],["2026-03-31",85.49,88.54,88.69,80.71],["2026-04-01",85.63,88.7,88.69,80.99],["2026-04-02",84.16,87.68,81.99,80.97],["2026-04-03",84.17,87.69,81.99,80.97],["2026-04-06",84.39,87.97,81.94,81.1],["2026-04-07",84.43,87.96,81.52,80],["2026-04-08",84.42,87.87,81.53,79.15],["2026-04-09",82.66,85.21,80.82,78.46],["2026-04-10",82.8,85.3,81.15,78.46],["2026-04-13",82.87,85.38,81.15,78.46],["2026-04-14",82.8,85.39,80.07,78.02],["2026-04-15",83.13,85.61,80.78,77.88],["2026-04-16",83.29,85.76,80.78,77.88],["2026-04-17",83.4,85.87,80.62,77.94],["2026-04-20",83.45,86,80.19,77.94],["2026-04-21",83.38,86.24,78.58,77.18],["2026-04-22",83.63,86.5,78.88,75.75],["2026-04-23",83.62,86.37,79.16,76.01],["2026-04-24",83.75,86.45,79.28,76.01],["2026-04-27",83.97,86.61,79.5,75.85],["2026-04-28",84.14,86.76,79.76,75.92],["2026-04-29",84.3,86.89,79.92,75.98],["2026-04-30",84.28,86.91,80.07,76.23],["2026-05-01",84.28,86.91,80.07,76.23],["2026-05-04",84.36,86.93,80.2,76.23],["2026-05-05",84.49,87.03,80.46,76.35],["2026-05-06",84.48,87.12,80.54,76.26],["2026-05-07",84.58,87.24,80.68,76.26],["2026-05-08",84.69,87.31,80.75,76.26],["2026-05-11",84.92,87.53,81.06,75.69],["2026-05-12",85.17,87.78,81.24,75.69],["2026-05-13",85.24,87.89,81.58,75.62],["2026-05-14",85.41,88.04,81.85,75.74],["2026-05-15",85.54,88.17,81.95,75.74],["2026-05-18",85.66,88.31,82.15,73.92],["2026-05-19",85.75,88.43,82.32,73.93],["2026-05-20",85.82,88.51,82.4,72.35],["2026-05-21",85.88,88.55,82.56,71.78],["2026-05-22",85.95,88.64,82.64,71.83],["2026-05-25",86.06,88.71,82.86,71.27],["2026-05-26",86.11,88.75,83,70.49],["2026-05-27",86.11,88.76,83,70.49],["2026-05-28",86.17,88.79,83.08,70.49],["2026-05-29",86.19,88.79,83.14,70.49],["2026-06-01",86.19,88.79,83.14,70.49],["2026-06-02",86.2,88.79,83.14,70.49],["2026-06-03",86.2,88.8,83.14,70.49],["2026-06-04",86.2,88.8,83.14,70.55],["2026-06-05",86.26,88.88,83.27,70.61],["2026-06-08",86.35,88.99,83.43,68.79],["2026-06-09",86.42,89.07,83.61,68.85],["2026-06-10",86.52,89.17,83.82,68.85],["2026-06-11",86.62,89.26,84.04,68.85],["2026-06-12",86.72,89.33,84.18,68.85],["2026-06-15",86.82,89.43,84.27,68.92],["2026-06-16",86.93,89.56,84.43,67.81],["2026-06-17",86.93,89.56,84.43,67.81],["2026-06-18",86.95,89.61,84.6,65.76],["2026-06-19",86.99,89.66,84.69,64.26],["2026-06-22",87.07,89.73,84.77,64.26],["2026-06-23",87.16,89.82,84.88,64.26],["2026-06-24",87.23,89.9,84.97,63.89],["2026-06-25",87.32,89.96,85.17,64.03],["2026-06-26",87.38,90.01,85.25,64.03],["2026-06-29",87.53,90.17,85.44,63.67],["2026-06-30",87.5,90.1,85.45,63.67],["2026-07-01",87.47,90,85.57,63.67],["2026-07-02",87.42,89.88,85.68,63.55],["2026-07-03",87.36,89.77,85.77,63.55],["2026-07-06",87.48,89.87,85.92,63.55],["2026-07-07",87.54,89.94,86.06,63.43],["2026-07-08",87.59,90.03,86.16,63.43],["2026-07-09",87.64,90.07,86.22,63.43],["2026-07-10",87.69,90.13,86.23,63.5],["2026-07-13",87.79,90.27,86.35,62.11],["2026-07-14",87.84,90.32,86.43,62],["2026-07-15",87.89,90.41,86.57,59.48],["2026-07-16",87.97,90.49,86.61,59.48],["2026-07-17",88.03,90.58,86.72,59.48],["2026-07-20",88.14,90.69,86.86,59.48],["2026-07-21",88.22,90.76,87,59.48],["2026-07-22",88.22,90.76,87,59.48],["2026-07-23",88.26,90.8,87.05,59.55],["2026-07-24",88.32,90.85,87.14,59.55],["2026-07-27",88.38,90.89,87.18,59.55],["2026-07-28",88.43,90.93,87.27,59.25],["2026-07-29",88.45,91,87.3,58.39],["2026-07-30",88.46,91.01,87.39,57.78],["2026-07-31",88.49,91.05,87.46,57.78],["2026-08-03",88.51,91.09,87.5,57.17],["2026-08-04",88.58,91.16,87.62,57.26],["2026-08-05",88.6,91.16,87.68,57.4],["2026-08-06",88.62,91.17,87.68,57.4],["2026-08-07",88.59,91.11,87.73,57.67],["2026-08-10",88.64,91.15,87.85,57.7],["2026-08-11",88.67,91.17,87.94,57.64],["2026-08-12",88.72,91.2,88,57.37],["2026-08-13",88.74,91.22,88.04,57.37],["2026-08-14",88.76,91.24,88.05,57.37],["2026-08-17",88.76,91.27,87.96,56.62],["2026-08-18",88.76,91.23,88.05,56.53],["2026-08-19",88.78,91.24,88.1,56.62],["2026-08-20",88.83,91.27,88.16,57.03],["2026-08-21",88.84,91.29,88.16,57.12],["2026-08-24",88.84,91.29,88.16,57.12],["2026-08-25",88.89,91.33,88.3,56.65],["2026-08-26",88.88,91.35,88.14,56.91],["2026-08-27",88.87,91.38,87.93,56.8],["2026-08-28",88.91,91.42,87.96,56.8],["2026-08-31",88.94,91.44,87.98,56.74],["2026-09-01",89.01,91.5,88.1,56.72],["2026-09-02",89.08,91.58,88.19,56.78],["2026-09-03",89.15,91.64,88.28,56.78],["2026-09-04",89.18,91.66,88.31,56.78],["2026-09-07",89.21,91.68,88.41,57.02],["2026-09-08",89.24,91.7,88.44,57.02],["2026-09-09",89.28,91.73,88.55,57.02],["2026-09-10",89.12,91.76,88.6,57.06],["2026-09-11",89.16,91.8,88.63,57],["2026-09-14",89.19,91.85,88.67,56.94],["2026-09-15",89.21,91.88,88.71,57.06],["2026-09-16",89.21,91.88,88.71,57.06],["2026-09-17",89.23,91.88,88.77,57.06],["2026-09-18",89.27,91.91,88.82,57.04],["2026-09-21",89.33,91.97,88.89,57.41],["2026-09-22",89.39,92.02,88.97,57.53],["2026-09-23",89.41,92.06,89.03,57],["2026-09-24",89.44,92.09,89.06,57.12],["2026-09-25",89.44,92.1,89.05,57.04],["2026-09-28",89.51,92.16,89.17,56.85],["2026-09-29",89.53,92.18,89.21,56.75],["2026-09-30",89.56,92.19,89.25,56.93],["2026-10-01",89.57,92.2,89.29,56.87],["2026-10-02",89.58,92.22,89.32,56.87],["2026-10-05",89.62,92.25,89.38,57.18],["2026-10-06",89.63,92.26,89.42,57.07],["2026-10-07",89.65,92.28,89.45,56.99],["2026-10-08",89.67,92.29,89.47,57.26],["2026-10-09",89.7,92.31,89.53,57.32],["2026-10-12",89.73,92.34,89.59,57.45],["2026-10-13",89.75,92.35,89.61,57.5],["2026-10-14",89.75,92.36,89.63,57.18],["2026-10-15",89.81,92.42,89.67,57.11]];
  const F = "'Encode Sans', Calibri, sans-serif";
  const num = v => { const n = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace('%', '').trim()); return isNaN(n) ? null : n; };
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const D = s => new Date(s + 'T00:00:00');
  const FMT = new Map(); // one formatter per option set (Fix 11)
  const dfmt = (d, o) => { const k = JSON.stringify(o); let f = FMT.get(k); if (!f) FMT.set(k, f = new Intl.DateTimeFormat('en-GB', o)); return f.format(d); };
  const fmt = s => dfmt(D(s), { day: '2-digit', month: 'short', year: 'numeric' });
  const fmtShort = s => dfmt(D(s), { day: '2-digit', month: 'short' });
  const fmtDay = s => dfmt(D(s), { weekday: 'long' });
  const fmtFull = s => dfmt(D(s), { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  const monthLabel = (m, o) => dfmt(D(m + '-01'), o || { month: 'long', year: 'numeric' });
  function load() {
    try {
      let raw = localStorage.getItem(LS_KEY);
      if (!raw && !localStorage.getItem(SEED_FLAG)) {
        const arr = SEED.map(r => ({ date: r[0], overall: r[1], openTender: r[2], eventReviewer: r[3], sapMM: r[4] }));
        localStorage.setItem(LS_KEY, JSON.stringify(arr)); localStorage.setItem(SEED_FLAG, '1'); raw = JSON.stringify(arr);
      }
      const a = JSON.parse(raw || '[]'); return Array.isArray(a) ? a.filter(e => e && e.date) : [];
    } catch (e) { return []; }
  }
  function save(list) { try { localStorage.setItem(LS_KEY, JSON.stringify(list)); localStorage.setItem(SEED_FLAG, '1'); } catch (e) {} }
  const sorted = (list, desc) => list.slice().sort((a, b) => desc ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date));
  function upsert(list, entry, oldDate) { const out = list.filter(e => e.date !== entry.date && (!oldDate || e.date !== oldDate)); out.push(entry); save(out); return out; }
  function remove(list, date) { const out = list.filter(e => e.date !== date); save(out); return out; }
  function clean(e) { if (!e || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return null; const o = { date: e.date }; for (const c of CATS) { const v = num(e[c.key]); if (v === null) return null; o[c.key] = v; } return o; }
  function merge(list, imported) { if (!Array.isArray(imported)) throw new Error('The file is not a list of SLA entries.'); const m = {}; list.forEach(e => m[e.date] = e); let n = 0; imported.forEach(e => { const c = clean(e); if (c) { m[c.date] = c; n++; } }); const out = Object.values(m); save(out); return { list: out, n }; }
  const months = list => [...new Set(list.map(e => e.date.slice(0, 7)))].sort().reverse();
  function summary(list) {
    const all = sorted(list); if (!all.length) return 'No SLA data saved yet.';
    const last = all[all.length - 1], prev = all.length > 1 ? all[all.length - 2] : null;
    const lines = ['📈 SLA Trend as of ' + fmt(last.date) + ' (KPI target: 70%):'];
    CATS.forEach(c => { const v = last[c.key]; let d = '';
      if (prev) { const x = v - prev[c.key]; d = Math.abs(x) <= 0.005 ? ' (no change from previous day)' : ' (' + (x > 0 ? '▲' : '▼') + ' ' + Math.abs(x).toFixed(2) + '% ' + (x > 0 ? 'higher' : 'lower') + ' than previous day)'; }
      lines.push((v >= KPI ? '✅' : '⚠️') + ' ' + c.label + ': ' + v.toFixed(2) + '%' + d); });
    return lines.join('\n');
  }
  function setup(canvas) {
    const r = canvas.getBoundingClientRect(); if (!r.width) return null;
    const dpr = window.devicePixelRatio || 1; canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, r.width, r.height);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, r.width, r.height); return { ctx, W: r.width, H: r.height };
  }
  function axes(ctx, g, yMin, yMax) {
    ctx.font = '11px ' + F; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    const span = yMax - yMin, stepV = span <= 30 ? 5 : 10;
    for (let v = yMin; v <= yMax + 0.001; v += stepV) { const y = g.y(v); ctx.strokeStyle = '#E6E7E8'; ctx.lineWidth = 1; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(g.pl, y); ctx.lineTo(g.pl + g.cw, y); ctx.stroke(); ctx.fillStyle = '#7C858B'; ctx.fillText(v + '%', g.pl - 6, y); }
    if (KPI >= yMin && KPI <= yMax) { const y = g.y(KPI); ctx.strokeStyle = '#575F65'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(g.pl, y); ctx.lineTo(g.pl + g.cw, y); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = '#575F65'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.font = '600 11px ' + F; ctx.fillText('KPI 70%', g.pl + 4, y - 3); }
  }
  function line(ctx, pts, color, dash, w) { ctx.strokeStyle = color; ctx.lineWidth = w || 1.75; ctx.setLineDash(dash || []); ctx.lineJoin = 'round'; ctx.beginPath(); let on = false; pts.forEach(p => { if (p == null) return; if (!on) { ctx.moveTo(p[0], p[1]); on = true; } else ctx.lineTo(p[0], p[1]); }); ctx.stroke(); ctx.setLineDash([]); }
  function drawHover(ctx, rows, h, g) {
    if (h == null || !rows[h]) return; const hx = g.x(h); ctx.strokeStyle = '#3A4146'; ctx.lineWidth = 1; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(hx, g.pt); ctx.lineTo(hx, g.pt + g.ch); ctx.stroke();
    CATS.forEach(c => { ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = c.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hx, g.y(rows[h][c.key]), 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
  }
  function drawDaily(canvas, rows, o) {
    o = o || {};
    const key = o.baseKey;
    if (key != null && canvas._base && canvas._base.key === key) {
      const r = canvas.getBoundingClientRect(), b = canvas._base;
      if (r.width === b.w && r.height === b.h) {
        const ctx = canvas.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(b.img, 0, 0);
        ctx.setTransform(b.dpr, 0, 0, b.dpr, 0, 0); drawHover(ctx, rows, o.hover, b.g); return b.out;
      }
    }
    const out = drawBase(canvas, rows, o);
    if (out && out.g) {
      const r = canvas.getBoundingClientRect(), img = canvas._base && canvas._base.img || document.createElement('canvas');
      img.width = canvas.width; img.height = canvas.height; const ic = img.getContext('2d'); ic.clearRect(0, 0, img.width, img.height); ic.drawImage(canvas, 0, 0);
      canvas._base = { key, img, w: r.width, h: r.height, dpr: window.devicePixelRatio || 1, g: out.g, out: out.ret };
      const ctx = canvas.getContext('2d'); drawHover(ctx, rows, o.hover, out.g); return out.ret;
    }
    canvas._base = null; return out ? out.ret : null;
  }
  function drawBase(canvas, rows, o) {
    const S = setup(canvas); if (!S) return null; const { ctx, W, H } = S;
    if (!rows.length) { ctx.font = '13px ' + F; ctx.fillStyle = '#7C858B'; ctx.textAlign = 'center'; ctx.fillText('No entries in this range.', W / 2, H / 2); return { ret: null }; }
    let yMin = 0, yMax = 100;
    if (o.zoom) { const v = rows.flatMap(e => CATS.map(c => e[c.key])).concat([KPI]); yMin = Math.max(0, Math.floor((Math.min(...v) - 5) / 5) * 5); yMax = Math.min(100, Math.ceil((Math.max(...v) + 5) / 5) * 5); }
    const pl = 44, pr = 14, pt = 14, pb = 34, cw = W - pl - pr, ch = H - pt - pb, n = rows.length;
    const x = i => pl + (n === 1 ? cw / 2 : cw * i / (n - 1)), y = v => pt + ch - ch * (v - yMin) / (yMax - yMin), g = { pl, cw, y };
    axes(ctx, g, yMin, yMax);
    if (o.months) { ctx.font = '10px ' + F; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      for (let i = 1; i < n; i++) if (rows[i].date.slice(0, 7) !== rows[i - 1].date.slice(0, 7)) { const xx = (x(i) + x(i - 1)) / 2; ctx.strokeStyle = '#B4BBC0'; ctx.lineWidth = 1; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(xx, pt); ctx.lineTo(xx, pt + ch); ctx.stroke(); ctx.setLineDash([]);
        const yr = rows[i].date.slice(0, 4) !== rows[i - 1].date.slice(0, 4); ctx.fillStyle = '#575F65'; ctx.fillText(dfmt(D(rows[i].date), yr ? { month: 'short', year: '2-digit' } : { month: 'short' }), xx + 3, pt + 2); } }
    ctx.font = '11px ' + F; ctx.fillStyle = '#7C858B'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(cw / 64))));
    for (let i = 0; i < n; i += every) ctx.fillText(fmtShort(rows[i].date), x(i), pt + ch + 8);
    const dot = n > 60 ? 0 : n > 30 ? 1.5 : 2.5;
    CATS.forEach(c => { const pts = rows.map((e, i) => [x(i), y(e[c.key])]); line(ctx, pts, c.color, [], 1.75); if (dot) { ctx.fillStyle = c.color; pts.forEach(p => { ctx.beginPath(); ctx.arc(p[0], p[1], dot, 0, Math.PI * 2); ctx.fill(); }); } });
    return { ret: { pl, cw, n, W }, g: { x, y, pt, ch } };
  }
  function drawMonthly(canvas, list, cats, mons) {
    const S = setup(canvas); if (!S) return; const { ctx, W, H } = S;
    const pl = 44, pr = 14, pt = 14, pb = 40, cw = W - pl - pr, ch = H - pt - pb;
    const x = d => pl + cw * (d - 1) / 30, y = v => pt + ch - ch * v / 100, g = { pl, cw, y };
    axes(ctx, g, 0, 100);
    ctx.font = '11px ' + F; ctx.fillStyle = '#7C858B'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let d = 1; d <= 31; d += (cw < 500 ? 5 : 2)) ctx.fillText(d, x(d), pt + ch + 6);
    ctx.fillText('Day of month', pl + cw / 2, pt + ch + 22);
    const series = [];
    mons.slice().sort().forEach((m, mi) => { const by = {}; list.filter(e => e.date.slice(0, 7) === m).forEach(e => by[D(e.date).getDate()] = e); const color = MONTH_COLORS[mi % MONTH_COLORS.length];
      CATS.filter(c => cats.includes(c.key)).forEach(c => { const pts = []; for (let d = 1; d <= 31; d++) if (by[d]) pts.push([x(d), y(by[d][c.key])]); line(ctx, pts, color, c.dash, 1.75); ctx.fillStyle = color; pts.forEach(p => { ctx.beginPath(); ctx.arc(p[0], p[1], 1.75, 0, Math.PI * 2); ctx.fill(); }); series.push({ color, label: monthLabel(m, { month: 'short', year: '2-digit' }) + ' · ' + c.label }); }); });
    if (!series.length) { ctx.font = '13px ' + F; ctx.fillStyle = '#7C858B'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Pick at least one month and one category.', W / 2, H / 2); }
  }
  window.SDT = { KPI, PAGE, CATS, MONTH_COLORS, num, today, fmt, fmtDay, fmtFull, monthLabel, load, save, sorted, upsert, remove, merge, months, summary, drawDaily, drawMonthly };
})();
