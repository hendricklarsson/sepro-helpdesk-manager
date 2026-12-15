/* SEPRO Helpdesk Management — core logic (storage, Freshdesk API, matching, SLA, OCR). */
(function () {
  const LS = { key: 'fd_api_key', domain: 'sepro_fd_domain', config: 'fd_config', rules: 'fd_rules', guide: 'ticket_manager_data', contacts: 'fd_contact_cache', history: 'fd_daily_snapshots', migrated: 'sepro_guide_migrated_v1', v6: 'sepro_rules_v9', log: 'sepro_activity_log' };
  const DEFAULT_DOMAIN = 'sepro.freshdesk.com';
  const DEFAULT_CONFIG = {"agents":[],"groups":[]};
  const STARTER_RULES = [];
  const GUIDE_ENTRIES = [];
  const HANDLES = {};
  const TYPES = ['Question', 'Incident', 'Problem', 'Service Request', 'System Updates', 'Spam / Non-actionable'];
  const PRIORITIES = [[1, 'Low'], [2, 'Medium'], [3, 'High'], [4, 'Urgent']];
  const STATUSES = [[2, 'Open'], [3, 'Pending'], [4, 'Resolved'], [5, 'Closed'], [8, 'In Progress']];
  const PRODUCTS = [[44000050738, 'Governance'], [44000050742, 'SAP MM'], [44000050739, 'Staff'], [44000050760, 'Vendor']];

  const jget = (k, d) => { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : d; } catch (e) { return d; } };
  const jset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const clone = o => JSON.parse(JSON.stringify(o));
  const norm = s => (s || '').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019\u201a\u201b\u2039\u203a]/g, "'").replace(/[\u201c\u201d\u201e\u201f\u00ab\u00bb]/g, '"')
    .replace(/[\u2013\u2014]/g, '-').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();

  function withHandles(agents) {
    return agents.map(a => {
      const h = HANDLES[a.id];
      const first = (a.name || '').split(' ')[0];
      return Object.assign({ handle: h ? h[0] : '@' + first.toLowerCase(), short: h ? h[1] : first }, a);
    });
  }

  // ── Storage ──
  function getKey() { try { return (localStorage.getItem(LS.key) || '').trim(); } catch (e) { return ''; } }
  function setKey(k) { if (k) localStorage.setItem(LS.key, k); else localStorage.removeItem(LS.key); }
  // Accepts "sepro.freshdesk.com", "https://sepro.freshdesk.com/", "sepro.freshdesk.com/a/tickets" and returns the bare host.
  function cleanDomain(d) { return String(d || '').trim().replace(/^[a-z]+:\/\//i, '').replace(/[\/?#].*$/, '').toLowerCase(); }
  function getDomain() { let d = ''; try { d = localStorage.getItem(LS.domain) || ''; } catch (e) {} return cleanDomain(d) || DEFAULT_DOMAIN; }
  function setDomain(d) { try { localStorage.setItem(LS.domain, cleanDomain(d) || DEFAULT_DOMAIN); } catch (e) {} }
  function loadConfig() {
    const c = jget(LS.config, null);
    const out = clone(DEFAULT_CONFIG);
    if (c && Array.isArray(c.agents) && c.agents.length) out.agents = c.agents;
    if (c && Array.isArray(c.groups) && c.groups.length) out.groups = c.groups;
    DEFAULT_CONFIG.agents.forEach(d => { if (!out.agents.some(a => d.id ? String(a.id) === String(d.id) : norm(a.name) === norm(d.name))) out.agents.push(clone(d)); });
    out.agents = withHandles(out.agents);
    out.groups.forEach(g => { if (!g.cf_choices) g.cf_choices = (g.subgroups || []).map(s => s.name); });
    return out;
  }
  function saveConfig(c) { jset(LS.config, { agents: c.agents, groups: c.groups }); }
  function resetConfig() { localStorage.removeItem(LS.config); return loadConfig(); }

  function findByName(list, name) {
    const n = norm(name); if (!n) return null;
    return list.find(x => norm(x.name) === n) || list.find(x => norm(x.name).startsWith(n) || n.startsWith(norm(x.name))) || null;
  }
  function guideToRule(e, cfg) {
    const g = findByName(cfg.groups, e.group);
    const a = findByName(cfg.agents, e.agent);
    const pr = PRIORITIES.find(p => norm(p[1]) === norm(e.priority));
    const st = STATUSES.find(p => norm(p[1]) === norm(e.status));
    const pd = PRODUCTS.find(p => norm(p[1]) === norm(e.product));
    const type = TYPES.find(t => norm(t).startsWith(norm(e.type).slice(0, 10))) || e.type || null;
    const sub = g && e.subgroup ? ((g.cf_choices || []).find(c => norm(c) === norm(e.subgroup)) || e.subgroup) : null;
    return { name: e.name, keywords: [], descKeywords: [], requesterMatch: '', matchMode: 'any', enabled: true, note: a ? '' : (e.agent || ''),
      assignment: { group_id: g ? g.id : null, group_name: g ? g.name : null, subgroup_name: sub, subgroup_cf_key: sub && g ? g.cf_key : null, subgroup_cf_value: sub,
        agent_id: a ? a.id : null, agent_name: a ? a.name : null, type, priority: pr ? pr[0] : null, status: st ? st[0] : null, product_id: pd ? pd[0] : null, product_name: pd ? pd[1] : null } };
  }
  function loadRules() {
    let rules = jget(LS.rules, null);
    if (!localStorage.getItem(LS.v6) || !Array.isArray(rules)) {
      const starter = clone(STARTER_RULES), names = new Set(starter.map(r => norm(r.name)));
      const sig = r => JSON.stringify([(r.keywords || []).map(norm).sort(), (r.descKeywords || []).map(norm).sort(), norm(r.requesterMatch || '')]);
      const have = new Set(starter.map(sig)), prev = jget('fd_rules_backup_v6', null) || (Array.isArray(rules) ? rules : []);
      if (!jget('fd_rules_backup_v6', null) && Array.isArray(rules) && rules.length) jset('fd_rules_backup_v6', rules);
      const extra = prev.filter(r => hasConditions(r) && !names.has(norm(r.name))).filter(r => !have.has(sig(r)) && have.add(sig(r)));
      rules = starter.concat(clone(extra));
      localStorage.setItem(LS.v6, '1'); jset(LS.rules, rules);
    }
    return rules.filter(hasConditions);
  }
  function loadGuide() { const g = jget(LS.guide, null); return (g && Array.isArray(g.entries)) ? g.entries : []; }
  function saveGuide(entries) { jset(LS.guide, Object.assign({}, jget(LS.guide, {}), { entries })); }
  function guideText(list) { return list.map((e, i) => (i + 1) + '. ' + e.name + ' — Type: ' + (e.type || '-') + ', Group: ' + (e.group || '-') + ', Agent: ' + (e.agent || '-') + ', Subgroup: ' + (e.subgroup || '-') + ', Priority: ' + (e.priority || '-') + ', Status: ' + (e.status || '-') + ', Product: ' + (e.product || '-')).join('\n'); }
  function saveRules(r) { jset(LS.rules, r); }
  const hasConditions = r => !!((r.keywords && r.keywords.length) || (r.descKeywords && r.descKeywords.length) || (r.requesterMatch && r.requesterMatch.trim()));

  // ── Contact cache (Fix 3): read once, keep in memory, save once per batch ──
  let CC = null, ccSaveT = null; const ccInflight = new Map();
  const ccAll = () => CC || (CC = jget(LS.contacts, {}) || {});
  const ccSave = () => { clearTimeout(ccSaveT); ccSaveT = setTimeout(() => { ccSaveT = null; jset(LS.contacts, CC); }, 300); };
  window.addEventListener('beforeunload', () => { if (ccSaveT) { clearTimeout(ccSaveT); jset(LS.contacts, CC); } });
  const sleepMs = ms => new Promise(r => setTimeout(r, ms));
  async function pool(items, n, fn) { let i = 0; const work = async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } }; await Promise.all(Array.from({ length: Math.min(n, items.length) }, work)); }

  // ── Freshdesk API ──
  let nullOk = true; // Fix 5: set to false if this Freshdesk account rejects "agent_id:null"
  function api() {
    const key = getKey(), domain = getDomain();
    const hdr = { Authorization: 'Basic ' + btoa(key + ':X') };
    async function req(path, opts, tries) {
      tries = tries || 0;
      let r;
      try { r = await fetch('https://' + domain + path, Object.assign({ headers: hdr }, opts || {})); }
      catch (e) { if (tries < 1 && (!opts || !opts.method || opts.method === 'GET')) { await sleepMs(2000); return req(path, opts, tries + 1); } throw e; }
      if ((r.status === 502 || r.status === 503 || r.status === 504) && tries < 2 && (!opts || !opts.method || opts.method === 'GET')) { await sleepMs(3000 * (tries + 1)); return req(path, opts, tries + 1); }
      if (r.status === 429 && tries < 3) { const ra = parseInt(r.headers.get('Retry-After'), 10); await sleepMs(Math.min(60, ra > 0 ? ra : 5 * (tries + 1)) * 1000); return req(path, opts, tries + 1); }
      if (!r.ok) { let t = ''; try { t = await r.text(); } catch (e) {} const err = new Error('HTTP ' + r.status + (t ? ' — ' + t.slice(0, 160) : '')); err.status = r.status; throw err; }
      return r.status === 204 ? null : r.json();
    }
    return {
      domain,
      ticketUrl: id => 'https://' + domain + '/a/tickets/' + id,
      async search(query, max, onPage) {
        const url = p => '/api/v2/search/tickets?query=' + encodeURIComponent('"' + query + '"') + '&page=' + p;
        const first = await req(url(1)), total = first.total ?? null, pages = [first.results || []];
        let n = pages[0].length; onPage && onPage(n, total, 1);
        const want = Math.min(10, Math.ceil(max / 30), total != null ? Math.ceil(total / 30) : 10);
        if (pages[0].length === 30 && want > 1) {
          let stop = false;
          await pool(Array.from({ length: want - 1 }, (_, i) => i + 2), 3, async p => {
            if (stop) return; let d; try { d = await req(url(p)); } catch (e) { stop = true; return; }
            const res = d.results || []; pages[p - 1] = res; n += res.length; onPage && onPage(n, total, p); if (res.length < 30) stop = true;
          });
        }
        const out = []; for (const res of pages) { if (!res) break; out.push(...res); if (res.length < 30) break; }
        return { tickets: out.slice(0, max), total };
      },
      async searchStatus(status, max, onPage, opts) {
        if (opts && opts.unassigned && nullOk) {
          try { return await this.search('status:' + status + ' AND agent_id:null', max, onPage); }
          catch (e) { if (e.status !== 400) throw e; nullOk = false; } // account does not accept the filter: fall back
        }
        return this.search('status:' + status, max, onPage);
      },
      getTicket: id => req('/api/v2/tickets/' + id + '?include=requester'),
      contact(id) {
        const cache = ccAll();
        if (cache[id]) return Promise.resolve(cache[id]);
        if (ccInflight.has(id)) return ccInflight.get(id);
        const p = req('/api/v2/contacts/' + id).then(c => { const info = { name: c.name || 'Requester', email: c.email || '' }; ccAll()[id] = info; ccSave(); return info; })
          .catch(() => ({ name: 'Requester', email: '' })).finally(() => ccInflight.delete(id));
        ccInflight.set(id, p); return p;
      },
      update: (id, payload) => req('/api/v2/tickets/' + id, { method: 'PUT', headers: Object.assign({ 'Content-Type': 'application/json' }, hdr), body: JSON.stringify(payload) }),
      groups: () => req('/api/v2/groups?per_page=100'),
      async agents() { const out = []; for (let p = 1; p <= 5; p++) { const d = await req('/api/v2/agents?per_page=100&page=' + p); out.push(...d); if (d.length < 100) break; } return out; }
    };
  }
  function cachedContact(id) { return ccAll()[id] || null; }
  function clearContacts() { clearTimeout(ccSaveT); ccSaveT = null; CC = {}; localStorage.removeItem(LS.contacts); }

  // ── Matching & payloads ──
  const compiled = new WeakMap(); // rules array -> prepared rules (Fix 8)
  function prepare(rules) {
    let c = compiled.get(rules);
    if (!c) {
      c = rules.map(r => ({ r, on: r.enabled !== false && hasConditions(r), all: r.matchMode === 'all',
        kw: (r.keywords || []).map(norm), dkw: (r.descKeywords || []).map(norm),
        req: r.requesterMatch && r.requesterMatch.trim() ? r.requesterMatch.split(',').map(s => norm(s.replace(/[<>]/g, ''))).filter(Boolean) : null }));
      compiled.set(rules, c);
    }
    return c;
  }
  function matchTicket(t, rules) {
    const subj = norm(t.subject), desc = norm((t.description_text || t.description || '').replace(/<[^>]*>?/gm, ''));
    const rn = norm(t.requester && t.requester.name), re = norm(t.requester && t.requester.email);
    let c = prepare(rules);
    if (c.length !== rules.length || c.some((x, i) => x.r !== rules[i])) { compiled.delete(rules); c = prepare(rules); } // list changed in place
    for (const x of c) {
      if (!x.on) continue;
      const test = (k, hay) => !k.length || (x.all ? k.every(w => hay.includes(w)) : k.some(w => hay.includes(w)));
      const reqOk = !x.req || x.req.some(w => rn.includes(w) || re.includes(w));
      if (test(x.kw, subj) && test(x.dkw, desc) && reqOk) return x.r;
    }
    return null;
  }
  function payloadOf(a) {
    const p = {};
    if (a.group_id) p.group_id = +a.group_id;
    if (a.agent_id) p.responder_id = +a.agent_id;
    if (a.type) p.type = a.type;
    if (a.priority) p.priority = +a.priority;
    if (a.status) p.status = +a.status;
    if (a.product_id) p.product_id = +a.product_id;
    if (a.subgroup_cf_key && a.subgroup_cf_value) p.custom_fields = { [a.subgroup_cf_key]: a.subgroup_cf_value };
    return p;
  }
  function summaryParts(a) {
    if (!a) return [];
    const out = [];
    if (a.group_name) out.push(a.group_name + (a.subgroup_name ? ' › ' + a.subgroup_name : ''));
    if (a.agent_name) out.push(a.agent_name);
    if (a.type) out.push(a.type);
    if (a.priority) out.push((PRIORITIES.find(p => p[0] === +a.priority) || [0, 'P' + a.priority])[1]);
    if (a.status) out.push((STATUSES.find(p => p[0] === +a.status) || [0, 'S' + a.status])[1]);
    if (a.product_name || a.product_id) out.push(a.product_name || a.product_id);
    return out;
  }
  const parseIds = text => [...new Set([...(text || '').matchAll(/\b\d{4,7}\b/g)].map(m => +m[0]))];
  function ruleText(r, i) {
    const a = r.assignment || {};
    return (i + 1) + '. ' + r.name + ' — Type: ' + (a.type || '-') + ', Group: ' + (a.group_name || '-') + ', Agent: ' + (a.agent_name || r.note || '-') + ', Subgroup: ' + (a.subgroup_name || '-') + ', Priority: ' + ((PRIORITIES.find(p => p[0] === +a.priority) || [0, '-'])[1]) + ', Status: ' + ((STATUSES.find(p => p[0] === +a.status) || [0, '-'])[1]) + ', Product: ' + (a.product_name || '-');
  }
  function rulesText(rules) {
    const by = {}; rules.forEach((r, i) => { const g = (r.assignment && r.assignment.group_name) || 'Unassigned'; (by[g] = by[g] || []).push(r); });
    return Object.keys(by).sort().map(g => '── ' + g + ' (' + by[g].length + ') ──\n' + by[g].map((r, i) => '  ' + ruleText(r, i)).join('\n')).join('\n\n');
  }

  // ── SLA ──
  const DAY = 864e5;
  function agentMapOf(tickets, agents) {
    const now = new Date(), map = {};
    agents.forEach(a => { map[a.id] = { agent: a, tickets: [], violated: [] }; });
    tickets.forEach(t => { const m = map[t.responder_id]; if (!m) return; m.tickets.push(t); const due = t.due_by ? new Date(t.due_by) : null; if (t.is_escalated === true || (due && due < now)) m.violated.push(t); });
    return map;
  }
  function statsOf(map) {
    const rows = Object.values(map).map(m => ({ agent: m.agent, total: m.tickets.length, violated: m.violated.length, within: Math.max(0, m.tickets.length - m.violated.length) }));
    rows.sort((a, b) => b.total - a.total || b.within - a.within);
    const tot = rows.reduce((s, r) => ({ total: s.total + r.total, violated: s.violated + r.violated, within: s.within + r.within }), { total: 0, violated: 0, within: 0 });
    tot.pct = tot.total ? +(tot.within / tot.total * 100).toFixed(1) : 0;
    return { rows, tot };
  }
  function overdue(t) {
    const d = t.due_by ? new Date(t.due_by) : new Date(t.created_at), ms = Date.now() - d;
    if (ms > 0) { const days = Math.floor(ms / DAY), h = Math.max(1, Math.floor(ms / 36e5));
      return { late: true, days, label: 'Overdue by ' + (days >= 30 ? (Math.floor(days / 30) === 1 ? 'a month' : Math.floor(days / 30) + ' months') : days >= 1 ? days + ' day' + (days > 1 ? 's' : '') : h + ' hour' + (h > 1 ? 's' : '')) }; }
    const days = Math.floor(-ms / DAY); return { late: false, days: -days, label: days < 1 ? 'Due today' : 'Due in ' + days + ' day' + (days > 1 ? 's' : '') };
  }
  function rel(d) { const n = Math.floor((Date.now() - new Date(d)) / DAY); if (n <= 0) return 'today'; if (n === 1) return 'yesterday'; if (n < 7) return n + ' days ago'; if (n < 30) return Math.floor(n / 7) + ' wk ago'; if (n < 365) return Math.floor(n / 30) + ' mo ago'; return Math.floor(n / 365) + ' yr ago'; }
  const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
  const today = () => { const n = new Date(); return String(n.getDate()).padStart(2, '0') + '/' + String(n.getMonth() + 1).padStart(2, '0') + '/' + n.getFullYear(); };
  const CAP_DEFAULTS = {
    notice: '*Dear all, all ticket categories closed within the SLA target.*\n\nNOTE:\n*For Overall Tickets:* Percentage shown is closed ticket within 5 business days and should be at least *70% to attain the KPI.*\n*For Open Tender:* Percentage shown is closed ticket within 1 business day and should be at *70% to attain the KPI.*\n*For Event Reviewer:* Percentage shown is closed ticket within 1 business day and should be at least *70% to attain the KPI*.\n*For SAP MM:* Percentage shown is closed ticket within 5 business day and should be at least *70% to attain the KPI*.',
    intro: 'Greeting, this dashboard shows the number of tickets handled by each agent, including tickets resolved within the SLA and those that have exceeded the SLA.',
    broadcast: '{greeting}, these agents have overdue ticket which is equal or more than 5 as updated on {date}:\n\n{list}\n\nThank you.',
    msg1: 'These are the 5 longest overdue ticket by {mention}',
    msg1all14: 'these are {count} ticket that are overdue and overdue more than 14 days by {mention}',
    msg2: 'These are ticket that overdue over 14 days (including longest overdue ticket above) by {mention}'
  };
  function captions() { const c = jget('sepro_captions', {}) || {}; const o = Object.assign({}, CAP_DEFAULTS); Object.keys(CAP_DEFAULTS).forEach(k => { if (typeof c[k] === 'string' && c[k].trim()) o[k] = c[k]; }); return o; }
  function saveCaptions(c) { const o = {}; Object.keys(CAP_DEFAULTS).forEach(k => { if (typeof c[k] === 'string' && c[k].trim() && c[k] !== CAP_DEFAULTS[k]) o[k] = c[k]; }); jset('sepro_captions', o); }
  const fillCap = (t, v) => String(t).replace(/\{(\w+)\}/g, (x, k) => v[k] != null ? String(v[k]) : x);
  function agentBreakdown(m) {
    const v = [...m.violated].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    const top5 = v.slice(0, 5), over14 = v.filter(t => overdue(t).days >= 14);
    const top5All14 = top5.length > 0 && top5.every(t => overdue(t).days >= 14);
    const extra14 = over14.some(t => !top5.some(x => x.id === t.id));
    const h = m.agent.handle;
    return { top5, over14: extra14 ? over14 : [],
      title1: top5All14 && !extra14 ? top5.length + ' tickets overdue more than 14 days' : '5 longest overdue tickets',
      msg1: top5All14 && !extra14 ? fillCap(captions().msg1all14, { mention: h, count: top5.length }) : fillCap(captions().msg1, { mention: h, count: top5.length }),
      msg2: fillCap(captions().msg2, { mention: h, count: over14.length }) };
  }
  const MSG = {
    intro: () => captions().intro,
    broadcast(map) { const hi = Object.values(map).filter(m => m.violated.length >= 5).sort((a, b) => b.violated.length - a.violated.length); if (!hi.length) return ''; return fillCap(captions().broadcast, { greeting: greeting(), date: today(), list: hi.map(m => '- ' + m.agent.handle + ' (' + m.violated.length + ' tickets)').join('\n') }); },
    summary(st) { return 'Tickets resolved within SLA / Agent name\n' + '-'.repeat(50) + '\n' + st.rows.map(r => r.agent.name + ': ' + r.within + ' within SLA / ' + r.total + ' total').join('\n') + '\n' + '-'.repeat(50) + '\nTOTAL: ' + st.tot.within + ' within SLA / ' + st.tot.violated + ' violated / ' + st.tot.total + ' total'; },
    sla(cats) { return 'Daily Helpdesk Report & Unresolved Tickets by Agents (' + today() + '):\n\n' + SLA_CATEGORIES.map(c => { const v = cats[c.key] || {}; const arrow = v.dir === 'up' ? '▲' : v.dir === 'down' ? '▼' : ''; return '- ' + c.label + ': ' + (v.pct || '--.--') + '%' + (v.trend ? ' ' + (arrow ? arrow + ' ' : '') + v.trend + '%' : ''); }).join('\n') + '\n'; },
    notice: () => captions().notice
  };
  function history() { return jget(LS.history, {}); }
  function saveSnapshot(st) {
    if (!st.tot.total) return null;
    const d = new Date(), key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const h = history();
    h[key] = { dateKey: key, formattedDate: today(), timestamp: d.getTime(), totalNonViolated: st.tot.within, totalViolated: st.tot.violated, totalTicketsOverall: st.tot.total, slaPct: st.tot.pct, agentStats: st.rows.map(r => ({ id: r.agent.id, name: r.agent.name, nonViolated: r.within, violated: r.violated, total: r.total })) };
    jset(LS.history, h); return key;
  }
  function deleteSnapshot(k) { const h = history(); delete h[k]; jset(LS.history, h); }
  function clearHistory() { localStorage.removeItem(LS.history); }
  function mergeHistory(o) { jset(LS.history, Object.assign(history(), o)); }

  function drawTrend(canvas, hist) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d'), dpr = window.devicePixelRatio || 1, rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    canvas.width = rect.width * dpr; canvas.height = rect.height * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = rect.width, H = rect.height, F = "'Encode Sans', Calibri, sans-serif";
    ctx.clearRect(0, 0, W, H);
    const keys = Object.keys(hist).sort();
    if (!keys.length) { ctx.font = '13px ' + F; ctx.fillStyle = '#7C858B'; ctx.textAlign = 'center'; ctx.fillText('No snapshots yet. A snapshot is saved each time you load the SLA report.', W / 2, H / 2); return; }
    const pl = 40, pr = 16, pt = 24, pb = 30, cw = W - pl - pr, ch = H - pt - pb;
    let max = 10; keys.forEach(k => { max = Math.max(max, hist[k].totalTicketsOverall || 0); });
    ctx.strokeStyle = '#E6E7E8'; ctx.lineWidth = 1; ctx.font = '11px ' + F; ctx.fillStyle = '#7C858B'; ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) { const y = pt + ch - ch * i / 4; ctx.beginPath(); ctx.moveTo(pl, y); ctx.lineTo(pl + cw, y); ctx.stroke(); ctx.fillText(Math.round(max * i / 4), pl - 8, y + 4); }
    const step = cw / keys.length, bw = Math.min(28, step * 0.5), pts = [];
    keys.forEach((k, i) => { const it = hist[k], x = pl + (i + 0.5) * step;
      const nv = it.totalNonViolated / max * ch, v = it.totalViolated / max * ch;
      ctx.fillStyle = '#4494D1'; ctx.fillRect(x - bw / 2, pt + ch - nv, bw / 2 - 1, nv);
      ctx.fillStyle = '#F47A34'; ctx.fillRect(x + 1, pt + ch - v, bw / 2 - 1, v);
      ctx.fillStyle = '#7C858B'; ctx.textAlign = 'center'; ctx.fillText(it.formattedDate ? it.formattedDate.slice(0, 5) : k.slice(5), x, pt + ch + 18);
      pts.push({ x, y: pt + ch - ch * it.slaPct / 100, p: it.slaPct }); });
    const ky = pt + ch - ch * 0.7; ctx.setLineDash([4, 4]); ctx.strokeStyle = '#575F65'; ctx.beginPath(); ctx.moveTo(pl, ky); ctx.lineTo(pl + cw, ky); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#575F65'; ctx.textAlign = 'left'; ctx.fillText('70% KPI', pl + 4, ky - 5);
    ctx.strokeStyle = '#0080C5'; ctx.lineWidth = 2; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
    pts.forEach(p => { ctx.fillStyle = '#0080C5'; ctx.fillRect(p.x - 3, p.y - 3, 6, 6); ctx.font = '700 11px ' + F; ctx.textAlign = 'center'; ctx.fillText(p.p + '%', p.x, p.y - 9); });
  }

  // ── OCR (SLA screenshot) ──
  const SLA_CATEGORIES = [
    { key: 'all', label: 'All Tickets - SLA achieved tickets', short: 'All tickets', anchor: (w, i, a) => /^all$/i.test((w.text || '').trim()) && a[i + 1] && /^ticket/i.test((a[i + 1].text || '').trim()) },
    { key: 'open', label: 'Open Tender - SLA achieved tickets', short: 'Open Tender', anchor: w => /^open$/i.test((w.text || '').trim()) },
    { key: 'event', label: 'Event Reviewer - SLA achieved tickets', short: 'Event Reviewer', anchor: w => /^event$/i.test((w.text || '').trim()) },
    { key: 'sap', label: 'SAP MM - SLA achieved tickets', short: 'SAP MM', anchor: w => /^sap$/i.test((w.text || '').trim()) }
  ];
  const scripts = {};
  function loadScript(src) { return scripts[src] || (scripts[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); })); }
  function normOcr(t) { if (!t) return ''; t = t.trim().replace(/,/g, '').replace(/^[a-zA-Z](?=[a-zA-Z\d.])/, '').replace(/^[AaSs](?=[\d.])/, '4').replace(/^\.(\d)/, '4.$1').replace(/[oO]/g, '0').replace(/[lI|]/g, '1'); return t; }
  function num(text, trend) {
    let m = text.match(/(\d{1,4}[.,]\d{1,2})/); if (m) { const v = parseFloat(m[1].replace(',', '.')); if (v >= 0 && v <= (trend ? 9999 : 100)) return v; }
    m = text.match(/^(\d{1,4})%?$/); if (m) { const v = +m[1], s = m[1]; if (v <= 100) return v; const imp = s.length === 3 ? parseFloat(s[0] + '.' + s.slice(1)) : parseFloat(s.slice(0, 2) + '.' + s.slice(2)); if (imp <= 100) return imp; }
    return null;
  }
  function stitch(words, gap) {
    gap = gap || 300; const out = [];
    for (let i = 0; i < words.length; i++) { const a = normOcr(words[i].text); if (!a) continue; const A = words[i].bbox; out.push({ text: a, bbox: A });
      if (i + 1 < words.length) { const g1 = words[i + 1].bbox.x0 - A.x1; if (g1 < 0 || g1 > gap) continue; const b = normOcr(words[i + 1].text), B = words[i + 1].bbox;
        const AB = { x0: A.x0, y0: Math.min(A.y0, B.y0), x1: B.x1, y1: Math.max(A.y1, B.y1) }; out.push({ text: a + b, bbox: AB });
        if (i + 2 < words.length) { const g2 = words[i + 2].bbox.x0 - B.x1; if (g2 >= 0 && g2 <= gap) { const C = words[i + 2].bbox; out.push({ text: a + b + normOcr(words[i + 2].text), bbox: { x0: A.x0, y0: Math.min(AB.y0, C.y0), x1: C.x1, y1: Math.max(AB.y1, C.y1) } }); } } } }
    return out;
  }
  function tokens(words, trend) { const out = [], seen = new Set(); stitch(words).forEach(c => { const v = num(c.text, trend); if (v === null) return; const k = v.toFixed(2) + '_' + Math.round(c.bbox.x0) + '_' + Math.round(c.bbox.y0); if (seen.has(k)) return; seen.add(k); out.push({ value: v, bbox: c.bbox }); }); return out; }
  function colorAt(ctx, b) {
    const x0 = Math.max(0, Math.floor(b.x0 - 50)), y0 = Math.max(0, Math.floor(b.y0)), w = Math.max(1, Math.ceil(b.x1) + 10 - x0), h = Math.max(1, Math.ceil(b.y1) - y0);
    let d; try { d = ctx.getImageData(x0, y0, w, h).data; } catch (e) { return 'none'; }
    let g = 0, r = 0; for (let i = 0; i < d.length; i += 4) { const R = d[i], G = d[i + 1], B = d[i + 2]; if (d[i + 3] < 100) continue; const mx = Math.max(R, G, B), mn = Math.min(R, G, B); if (mx - mn < 25) continue; if (G === mx && G - R > 15 && G - B > 10) g++; if (R === mx && R - G > 15 && R - B > 10) r++; }
    return !g && !r ? 'none' : g >= r ? 'up' : 'down';
  }
  let ocrWorker = null, ocrProgress = null;
  function getOcrWorker() {
    if (!ocrWorker) ocrWorker = window.Tesseract.createWorker('eng', 1, { logger: m => ocrProgress && ocrProgress(m.status, m.progress || 0) })
      .catch(e => { ocrWorker = null; throw e; });
    return ocrWorker;
  }
  async function readSlaScreenshot(file, onProgress) {
    await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
    let img;
    if (window.createImageBitmap) { try { img = await createImageBitmap(file); } catch (e) { img = null; } }
    if (!img) {
      const url = URL.createObjectURL(file);
      try { img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; }); } finally { setTimeout(() => URL.revokeObjectURL(url), 0); }
    }
    const cv = document.createElement('canvas'), ctx = cv.getContext('2d', { willReadFrequently: true });
    cv.width = Math.round(img.width * 2.5); cv.height = Math.round(img.height * 2.5); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, cv.width, cv.height);
    let r;
    ocrProgress = onProgress;
    try { const w = await getOcrWorker(); r = await w.recognize(cv); }
    catch (e) { if (ocrWorker) { try { (await ocrWorker).terminate(); } catch (x) {} ocrWorker = null; } throw e; }
    finally { ocrProgress = null; }
    if (img.close) img.close();
    const data = r.data; let words = (data.words && data.words.length) ? data.words.slice() : [];
    if (!words.length) (data.lines || []).forEach(l => (l.words || []).forEach(w => words.push(w)));
    words.sort((a, b) => a.bbox.y0 - b.bbox.y0 || a.bbox.x0 - b.bbox.x0);
    const sT = tokens(words, false), tT = tokens(words, true);
    const found = SLA_CATEGORIES.map(c => ({ c, w: words.find((w, i, a) => c.anchor(w, i, a)) })).filter(h => h.w).sort((a, b) => a.w.bbox.x0 - b.w.bbox.x0);
    const cols = toks => { const cs = found.map(() => []); toks.forEach(t => { let bi = -1, bd = Infinity; found.forEach((f, i) => { const ax = f.w.bbox.x0; if (ax <= t.bbox.x1 + 20) { const d = t.bbox.x0 - ax; if (d >= -20 && d < bd) { bd = d; bi = i; } } }); if (bi < 0) return; const an = found[bi].w; if (t.bbox.y0 > an.bbox.y1 - 30 && t.bbox.y0 < an.bbox.y1 + cv.height * 0.55) cs[bi].push(t); }); return cs; };
    const sc = cols(sT), tc = cols(tT), out = {};
    found.forEach((f, i) => { const s = sc[i]; if (!s.length) return; s.sort((a, b) => (b.bbox.y1 - b.bbox.y0) - (a.bbox.y1 - a.bbox.y0)); const main = s[0];
      const tr = tc[i].filter(t => Math.abs(t.value - main.value) > 0.01 || t.bbox.x0 > main.bbox.x1 - 5).sort((a, b) => (b.bbox.y1 - b.bbox.y0) - (a.bbox.y1 - a.bbox.y0))[0];
      out[f.c.key] = { pct: String(main.value), trend: tr ? String(tr.value) : '', dir: tr ? (colorAt(ctx, tr.bbox) === 'down' ? 'down' : 'up') : 'none' }; });
    return { values: out, text: data.text || '' };
  }

  // ── Clipboard & files ──
  async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { window.prompt('Copy this text:', t); return false; } }
  async function copyImage(el) {
    await loadScript((window.__resources && window.__resources.h2c) || 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
    const canvas = await window.html2canvas(el, { scale: 2, backgroundColor: '#ffffff', logging: false, useCORS: true, windowWidth: 1300,
      onclone: doc => { doc.querySelectorAll('[data-no-capture]').forEach(n => n.style.display = 'none'); } });
    const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  }
  function download(name, obj) {
    const b = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    if (window.navigator && window.navigator.msSaveOrOpenBlob) return window.navigator.msSaveOrOpenBlob(b, name);
    const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = name; a.rel = 'noopener'; a.style.display = 'none';
    document.body.appendChild(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 4000);
  }
  function pickFile(accept) {
    return new Promise(res => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = accept || '*'; i.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
      let done = false; const fin = f => { if (done) return; done = true; res(f || null); setTimeout(() => i.remove(), 0); };
      i.addEventListener('change', () => fin(i.files && i.files[0]));
      i.addEventListener('cancel', () => fin(null));
      document.body.appendChild(i); i.click();
    });
  }
  const readText = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = e => res(e.target.result); r.onerror = rej; r.readAsText(f); });

  function backup(cfg, rules, guide) { return { meta: 'auto_assign_backup', version: 3, date: new Date().toISOString(), config: { agents: cfg.agents, groups: cfg.groups }, rules, guide: guide || loadGuide(), history: history() }; }
  function mergeDirectory(cfg, liveGroups, liveAgents) {
    const out = clone(cfg); let added = 0, updated = 0;
    (liveGroups || []).forEach(g => { const ex = out.groups.find(x => String(x.id) === String(g.id)); if (ex) { if (ex.name !== g.name) { ex.name = g.name; updated++; } } else { out.groups.push({ name: g.name, id: g.id, cf_key: null, cf_choices: [], subgroups: [] }); added++; } });
    (liveAgents || []).forEach(a => { const name = a.contact ? a.contact.name : 'Agent ' + a.id; const ex = out.agents.find(x => String(x.id) === String(a.id)); if (ex) { if (ex.name !== name) { ex.name = name; updated++; } } else { out.agents.push({ name, id: a.id }); added++; } });
    out.agents = withHandles(out.agents);
    return { config: out, added, updated };
  }

  window.SEPRO = { LS, DEFAULT_DOMAIN, TYPES, PRIORITIES, STATUSES, PRODUCTS, SLA_CATEGORIES, STARTER_RULES, GUIDE_ENTRIES, loadGuide, saveGuide, guideText, guideToRule, findByName,
    getKey, setKey, getDomain, setDomain, loadConfig, saveConfig, resetConfig, withHandles, loadRules, saveRules, hasConditions,
    api, pool, cachedContact, clearContacts, matchTicket, payloadOf, summaryParts, parseIds, ruleText, rulesText,
    agentMapOf, statsOf, overdue, rel, agentBreakdown, MSG, captions, saveCaptions, CAP_DEFAULTS, history, saveSnapshot, deleteSnapshot, clearHistory, mergeHistory, drawTrend,
    readSlaScreenshot, copyText, copyImage, download, pickFile, readText, backup, mergeDirectory, jget, jset };
})();
