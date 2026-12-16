/* SEPRO Helpdesk Manager — demo mode for live testing.
 *
 * Open the site with ?demo=1 to use it. In demo mode:
 *  - every localStorage read/write goes to a separate "sepro_demo:" namespace, so real keys, rules and
 *    history saved in this browser are never read, changed or deleted;
 *  - the first visit fills every section with made-up data (staff, groups, rules, SLA history, daily movement);
 *  - calls to demo.freshdesk.com are answered here in the browser by a fake Freshdesk with ~140 tickets,
 *    so Load, Apply, Bulk Update, Search and the SLA report all work without a real API key.
 * All names, emails and tickets are fictional. Delete this file and its <script> tag to remove demo mode.
 */
(function () {
  const params = new URLSearchParams(location.search);
  const ON = params.has('demo') && params.get('demo') !== '0';
  const NS = 'sepro_demo:', DEMO_HOST = 'demo.freshdesk.com', SEED_FLAG = 'seeded_v1';

  // A thin strip at the very top of the page, in the normal flow, so it never covers the app on any screen size.
  function strip(bg, fg, parts) {
    const bar = document.createElement('div');
    bar.setAttribute('data-no-capture', ''); bar.setAttribute('role', 'note');
    bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px 16px;align-items:center;justify-content:center;padding:7px 16px;background:' + bg + ';color:' + fg + ';font:13px/1.35 "Encode Sans",Calibri,sans-serif;text-align:center';
    parts.forEach(x => bar.append(x));
    document.body.prepend(bar);
  }
  function link(label, color, fn) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
    b.style.cssText = 'background:none;border:0;padding:4px 0;color:' + color + ';font:700 13px/1.35 "Encode Sans",Calibri,sans-serif;cursor:pointer;text-decoration:underline';
    b.onclick = fn; return b;
  }
  const text = html => { const t = document.createElement('span'); t.innerHTML = html; return t; };

  // ── Entry link when demo mode is off: only for people who have not connected Freshdesk yet ──
  if (!ON) {
    document.addEventListener('DOMContentLoaded', () => {
      let hasKey = false; try { hasKey = !!(localStorage.getItem('fd_api_key') || '').trim(); } catch (e) {}
      if (hasKey) return;
      strip('#E6F2F9', '#3A4146', [text('Just looking? Try every section with made-up data. Your settings are not touched.'),
        link('Try demo data', '#0080C5', () => { const u = new URL(location.href); u.searchParams.set('demo', '1'); location.href = u.href; })]);
    });
    return;
  }

  // ── 1. Isolate storage ──
  const P = Storage.prototype, real = { get: P.getItem, set: P.setItem, del: P.removeItem };
  const isLS = s => { try { return s === window.localStorage; } catch (e) { return false; } };
  P.getItem = function (k) { return real.get.call(this, isLS(this) ? NS + k : k); };
  P.setItem = function (k, v) { return real.set.call(this, isLS(this) ? NS + k : k, v); };
  P.removeItem = function (k) { return real.del.call(this, isLS(this) ? NS + k : k); };
  const ls = { get: k => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)) };
  const lsJson = (k, d) => { try { const v = JSON.parse(ls.get(k)); return v == null ? d : v; } catch (e) { return d; } };

  function resetDemo() {
    const drop = [];
    for (let i = 0; i < localStorage.length; i++) { const k = Storage.prototype.key.call(localStorage, i); if (k && k.startsWith(NS)) drop.push(k); }
    drop.forEach(k => real.del.call(localStorage, k));
    location.reload();
  }

  // ── 2. Made-up directory ──
  let seed = 20261216;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const pick = a => a[Math.floor(rnd() * a.length)];
  const pad = n => String(n).padStart(2, '0');
  const keyOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const DAY = 864e5, now = Date.now();
  const iso = ms => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');

  const AGENTS = [
    { id: 9200001, name: 'Aisyah Rahman', short: 'Aisyah' }, { id: 9200002, name: 'Daniel Wong', short: 'Daniel' },
    { id: 9200003, name: 'Farah Ismail', short: 'Farah' }, { id: 9200004, name: 'Kevin Lim', short: 'Kevin' },
    { id: 9200005, name: 'Nurul Hassan', short: 'Nurul' }, { id: 9200006, name: 'Jason Tan', short: 'Jason' },
    { id: 9200007, name: 'Siti Abdullah', short: 'Siti' }, { id: 9200008, name: 'Marcus Lee', short: 'Marcus' }
  ];
  const VCF = 'cf_vendor_category';
  const GROUPS = [
    { id: 9100001, name: 'Vendor Support', cf_key: VCF, cf_choices: ['Registration', 'Bidding', 'Payment'], subgroups: [{ name: 'Registration' }, { name: 'Bidding' }, { name: 'Payment' }] },
    { id: 9100002, name: 'Open Tender', cf_key: null, cf_choices: [], subgroups: [] },
    { id: 9100003, name: 'Event Reviewer', cf_key: null, cf_choices: [], subgroups: [] },
    { id: 9100004, name: 'SAP MM', cf_key: null, cf_choices: [], subgroups: [] },
    { id: 9100005, name: 'Staff Support', cf_key: null, cf_choices: [], subgroups: [] }
  ];
  const G = n => GROUPS.find(g => g.name === n), A = n => AGENTS.find(a => a.short === n);
  const PROD = { Governance: 44000050738, 'SAP MM': 44000050742, Staff: 44000050739, Vendor: 44000050760 };
  const asg = o => {
    const g = o.group && G(o.group), a = o.agent && A(o.agent);
    return { group_id: g ? g.id : null, group_name: g ? g.name : null, subgroup_name: o.sub || null, subgroup_cf_key: o.sub && g ? g.cf_key : null, subgroup_cf_value: o.sub || null,
      agent_id: a ? a.id : null, agent_name: a ? a.name : null, type: o.type || null, priority: o.priority || null, status: o.status || null,
      product_id: o.product ? PROD[o.product] : null, product_name: o.product || null, tags: o.tags || [] };
  };
  const rule = (name, kw, o, extra) => Object.assign({ name, keywords: kw, descKeywords: [], requesterMatch: '', matchMode: 'any', enabled: true, note: '', assignment: asg(o) }, extra || {});

  const RULES = [
    rule('System Notifications', [], { type: 'Spam / Non-actionable', status: 5 }, { requesterMatch: 'noreply@, no-reply@' }),
    rule('Vendor Registration', ['vendor registration', 'register as vendor', 'new vendor'], { group: 'Vendor Support', sub: 'Registration', agent: 'Aisyah', type: 'Service Request', priority: 2, product: 'Vendor' }),
    rule('Tender Bid Submission', ['bid submission', 'tender'], { group: 'Open Tender', agent: 'Daniel', type: 'Incident', priority: 3, product: 'Vendor' }),
    rule('Event Reviewer Access', ['event reviewer', 'evaluation access'], { group: 'Event Reviewer', agent: 'Farah', type: 'Service Request', priority: 2, product: 'Governance' }),
    rule('SAP Purchase Order', ['purchase order', 'po number', 'goods receipt'], { group: 'SAP MM', agent: 'Jason', type: 'Question', priority: 2, product: 'SAP MM' }),
    rule('Password Reset', ['password', 'locked out', 'cannot log in'], { group: 'Staff Support', agent: 'Kevin', type: 'Question', priority: 1, product: 'Staff' }),
    rule('Vendor Payment Status', [], { group: 'Vendor Support', sub: 'Payment', agent: 'Nurul', type: 'Question', priority: 2, product: 'Vendor' }, { descKeywords: ['payment', 'invoice'] }),
    rule('Bidding Clarification (off)', ['clarification'], { group: 'Vendor Support', sub: 'Bidding', agent: 'Siti', type: 'Question' }, { enabled: false })
  ];
  const MANUAL = [
    { name: 'Escalate to SAP team', on: true, dot: '#902A90', assignment: asg({ group: 'SAP MM', agent: 'Jason', priority: 3, tags: ['escalated'] }) },
    { name: 'Waiting on vendor', on: true, dot: '#F47A34', assignment: asg({ status: 3, tags: ['awaiting-vendor'] }) },
    { name: 'Mark as spam', on: true, dot: '#ED2127', assignment: asg({ type: 'Spam / Non-actionable', status: 5 }) },
    { name: 'Hand over to Marcus', on: false, dot: '#29ABE2', assignment: asg({ group: 'Staff Support', agent: 'Marcus' }) }
  ];
  const GUIDE = [
    { name: 'Vendor bank details change', type: 'Service Request', group: 'Vendor Support', agent: 'Nurul Hassan', subgroup: 'Payment', priority: 'High', status: 'Open', product: 'Vendor' },
    { name: 'Tender document download issue', type: 'Incident', group: 'Open Tender', agent: 'Daniel Wong', subgroup: '', priority: 'Medium', status: 'Open', product: 'Vendor' },
    { name: 'Reviewer conflict of interest form', type: 'Question', group: 'Event Reviewer', agent: 'Farah Ismail', subgroup: '', priority: 'Low', status: 'Pending', product: 'Governance' },
    { name: 'SAP vendor master update', type: 'Service Request', group: 'SAP MM', agent: 'Jason Tan', subgroup: '', priority: 'Medium', status: 'In Progress', product: 'SAP MM' },
    { name: 'New staff portal access', type: 'Service Request', group: 'Staff Support', agent: 'Kevin Lim', subgroup: '', priority: 'Low', status: 'Open', product: 'Staff' }
  ];

  // ── 3. Made-up tickets ──
  const COMPANIES = ['Borneo Steel Works', 'Kuching Marine Supply', 'Rajang Engineering', 'Miri Electrical Trading', 'Bintulu Civil Works', 'Sibu Logistics', 'Lanang Tech Solutions', 'Batang Ai Construction'];
  const PEOPLE = ['Ahmad Zaki', 'Chong Mei Ling', 'Rosli Bakar', 'Priya Nair', 'Lau Kok Wei', 'Zainab Osman', 'Henry Ting', 'Melissa Jong', 'Rahim Jamil', 'Grace Wee', 'Hafiz Mahmud', 'Tan Siew Lan'];
  const CONTACTS = {};
  PEOPLE.forEach((p, i) => { const c = COMPANIES[i % COMPANIES.length]; CONTACTS[9300001 + i] = { id: 9300001 + i, name: p + ' (' + c + ')', email: p.toLowerCase().replace(/[^a-z]+/g, '.') + '@' + c.toLowerCase().replace(/[^a-z]+/g, '') + '.example.com' }; });
  CONTACTS[9300090] = { id: 9300090, name: 'Tender Portal', email: 'noreply@tenderportal.example.com' };
  CONTACTS[9300091] = { id: 9300091, name: 'SAP Workflow', email: 'no-reply@sap-workflow.example.com' };
  CONTACTS[9300092] = { id: 9300092, name: 'Staff Member', email: 'staff.member@example.com' };
  const PEOPLE_IDS = Object.keys(CONTACTS).map(Number).filter(i => i < 9300090);

  // [subject, description, requester kind] — kinds: v vendor, n notification, s staff
  const TOPICS = [
    ['Vendor registration pending approval', 'We submitted our vendor registration two weeks ago and the status still shows pending. Please advise.', 'v'],
    ['How to register as vendor for new category', 'We would like to add the electrical supplies category to our company profile.', 'v'],
    ['New vendor account not activated', 'The activation email never arrived. Kindly resend.', 'v'],
    ['Unable to complete bid submission', 'The portal shows an error at the final step of the bid submission. Screenshot attached.', 'v'],
    ['Tender closing date clarification', 'Could you confirm whether the tender closing time is 12:00 pm or 4:00 pm?', 'v'],
    ['Event reviewer cannot open evaluation', 'I was assigned as an event reviewer but the evaluation page is blank.', 's'],
    ['Request evaluation access for panel member', 'Please grant evaluation access to our new panel member for this event.', 's'],
    ['Purchase order not received', 'We have not received the purchase order for the delivery made last month.', 'v'],
    ['Wrong PO number on goods receipt', 'The goods receipt references the wrong PO number. Please correct.', 'v'],
    ['Password expired on staff portal', 'My password expired and the reset link does not work.', 's'],
    ['Locked out after several attempts', 'I am locked out of my account after entering the wrong password.', 's'],
    ['Follow up on outstanding amount', 'We are following up on the payment for invoice INV-20431 which is now overdue.', 'v'],
    ['Query on remittance', 'Please share the remittance advice for our last invoice. The payment has not reached us.', 'v'],
    ['[Automated] Tender reminder digest', 'This is an automated message. Do not reply.', 'n'],
    ['[Automated] Workflow approval pending', 'This is an automated message from SAP workflow.', 'n'],
    ['Change of company address', 'We have moved office. Please update our company address in the system.', 'v'],
    ['Cannot upload supporting documents', 'The upload button does nothing when I attach a PDF larger than 5 MB.', 'v'],
    ['Bidding clarification for item 7', 'The specification for item 7 seems to conflict with the drawings. Please clarify.', 'v'],
    ['Request for training session', 'Our team would like a short session on using the e-procurement portal.', 'v'],
    ['Certificate renewal reminder not received', 'Our registration certificate expires soon but we did not get a reminder.', 'v']
  ];
  const TYPES = ['Question', 'Incident', 'Problem', 'Service Request'];
  const STAFF = AGENTS.map(a => a.id);
  // Some agents carry more overdue work so the SLA report and broadcast have something to show.
  const LOAD = { 9200001: 14, 9200002: 22, 9200003: 9, 9200004: 6, 9200005: 18, 9200006: 12, 9200007: 7, 9200008: 4 };

  function makeTickets() {
    const out = []; let id = 48100;
    const mk = (topic, o) => {
      const reqId = topic[2] === 'n' ? (topic[0].includes('Workflow') ? 9300091 : 9300090) : topic[2] === 's' ? 9300092 : pick(PEOPLE_IDS);
      const created = o.created, g = o.group_id ? GROUPS.find(x => x.id === o.group_id) : null;
      const t = { id: id++, subject: topic[0], description_text: topic[1], description: '<div><p>Dear SEPRO Helpdesk,</p><p>' + topic[1] + '</p><p>Thank you.</p></div>',
        status: o.status, priority: o.priority || pick([1, 2, 2, 3]), type: o.type || null, source: 1, requester_id: reqId, responder_id: o.responder_id || null,
        group_id: o.group_id || null, product_id: o.product_id || null, tags: [], is_escalated: !!o.escalated,
        custom_fields: g && g.cf_key && o.sub ? { [g.cf_key]: o.sub } : {},
        created_at: iso(created), updated_at: iso(Math.min(now, created + DAY)), due_by: iso(o.due), fr_due_by: iso(created + DAY) };
      out.push(t);
    };
    // Unassigned queue: what the Auto-Assigner picks up. Most match a rule, some don't.
    TOPICS.forEach((tp, i) => { const c = now - (i % 5 + 1) * 36e5 - i * 6e5; mk(tp, { status: 2, created: c, due: c + 3 * DAY }); });
    for (let i = 0; i < 8; i++) { const tp = TOPICS[(i * 7 + 3) % TOPICS.length], c = now - (i + 2) * 2 * 36e5; mk(tp, { status: pick([2, 2, 3]), created: c, due: c + 5 * DAY }); }
    // Assigned, active tickets for the SLA report: a mix of on-time and overdue (some by weeks).
    Object.keys(LOAD).forEach(aid => {
      const n = LOAD[aid], over = Math.round(n * (aid === '9200002' || aid === '9200005' ? 0.55 : 0.3));
      for (let i = 0; i < n; i++) {
        const tp = pick(TOPICS.filter(x => x[2] !== 'n')), late = i < over;
        const heavy = aid === '9200002' || aid === '9200005';
        const age = late ? (heavy && i < 9 ? 16 + i * 5 : i === 0 ? 18 + Math.floor(rnd() * 10) : 4 + Math.floor(rnd() * 9)) : Math.floor(rnd() * 4);
        const c = now - age * DAY - Math.floor(rnd() * 8) * 36e5, due = late ? c + (age > 14 ? 3 : 2) * DAY : now + (1 + Math.floor(rnd() * 5)) * DAY;
        const g = pick(GROUPS);
        mk(tp, { status: pick([2, 2, 3, 8]), responder_id: +aid, group_id: g.id, sub: g.cf_key ? pick(g.cf_choices) : null, type: pick(TYPES), product_id: pick(Object.values(PROD)), created: c, due, escalated: late && rnd() < 0.15 });
      }
    });
    // A few resolved/closed ones so searches by status return something.
    for (let i = 0; i < 10; i++) { const c = now - (5 + i * 3) * DAY; mk(TOPICS[i * 2 % TOPICS.length], { status: i % 2 ? 4 : 5, responder_id: pick(STAFF), group_id: pick(GROUPS).id, type: pick(TYPES), created: c, due: c + 3 * DAY }); }
    return out;
  }

  // ── 4. Seed every section once ──
  function seedAll() {
    ls.set('fd_api_key', 'demo-key');
    ls.set('sepro_fd_domain', DEMO_HOST);
    ls.set('fd_config', {
      agents: AGENTS.map((a, i) => ({ id: a.id, name: a.name, short: a.short, handle: '@' + a.short.toLowerCase(), daily: i < 6, order: i })).concat([{ name: 'Rina Gani', short: 'Rina', handle: '@rina', daily: true, order: 6 }]),
      groups: GROUPS
    });
    ls.set('fd_rules', RULES); ls.set('sepro_rules_v9', '1'); ls.set('sepro_guide_migrated_v1', '1');
    ls.set('sepro_manual_rules', MANUAL);
    ls.set('ticket_manager_data', { entries: GUIDE });
    ls.set('sepro_dm_unified_v1', '1'); ls.set('sepro_dm_unified_v2', '1');
    ls.set('demo_tickets', makeTickets());

    // SLA snapshots (Daily trend under SLA Reporter): last 20 weekdays.
    const hist = {}; let pct = 71;
    for (let back = 30; back >= 1; back--) {
      const d = new Date(now - back * DAY); if (d.getDay() === 0 || d.getDay() === 6) continue;
      pct = Math.max(58, Math.min(92, pct + (rnd() - 0.42) * 4)); const total = 80 + Math.floor(rnd() * 25), within = Math.round(total * pct / 100), k = keyOf(d);
      hist[k] = { dateKey: k, formattedDate: pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(), timestamp: d.getTime(), totalNonViolated: within, totalViolated: total - within, totalTicketsOverall: total, slaPct: +(within / total * 100).toFixed(1),
        agentStats: AGENTS.map(a => { const n = Math.round(LOAD[a.id] * (0.8 + rnd() * 0.4)), v = Math.round(n * (1 - pct / 100) * (0.6 + rnd() * 0.8)); return { id: a.id, name: a.name, nonViolated: Math.max(0, n - v), violated: Math.min(n, v), total: n }; }) };
    }
    ls.set('fd_daily_snapshots', hist);

    // SLA daily trend (Daily trend chart / table): let the built-in history seed, then extend it to yesterday.
    if (window.SDT) {
      const list = window.SDT.load(), last = window.SDT.sorted(list).pop();
      const v = last ? [last.overall, last.openTender, last.eventReviewer, last.sapMM] : [88, 91, 88, 60];
      const start = last ? new Date(last.date + 'T00:00:00').getTime() + DAY : now - 60 * DAY;
      for (let t = start; t < now - DAY / 2; t += DAY) {
        const d = new Date(t); if (d.getDay() === 0 || d.getDay() === 6) continue;
        for (let i = 0; i < 4; i++) v[i] = +Math.max(50, Math.min(99, v[i] + (rnd() - 0.48) * (i === 3 ? 1.6 : 0.6))).toFixed(2);
        list.push({ date: keyOf(d), overall: v[0], openTender: v[1], eventReviewer: v[2], sapMM: v[3] });
      }
      window.SDT.save(list);
    }

    // Daily Movement: today's board plus the last 8 weekdays of saved reports.
    const team = ['Aisyah', 'Daniel', 'Farah', 'Kevin', 'Nurul', 'Jason', 'Rina'], ev = ['Office', 'WFH', 'Leave', 'SickLeave', 'Extra'];
    const title = { Office: '🏢 In the office 🏗', WFH: '🏡 WFH 🏡', Leave: '🌈 On Leave 🏝️', SickLeave: '🤒 Sick Leave 😷', Training: '🎓 Training' };
    const day = () => { const s = {}; team.forEach(n => { const r = rnd(); s[n] = r < 0.6 ? 'Office' : r < 0.8 ? 'WFH' : r < 0.9 ? 'Leave' : r < 0.95 ? 'SickLeave' : 'Training'; }); return s; };
    const report = (d, s) => 'Daily Movement\n' + ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()] + ' (' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ')\n\n' +
      ['Office', 'WFH', 'Leave', 'SickLeave', 'Training'].map(e => title[e] + '\n' + (team.filter(n => s[n] === e).map(n => '- ' + n).join('\n') || '-')).join('\n\n');
    const dmh = {};
    for (let back = 12; back >= 0; back--) {
      const d = new Date(now - back * DAY); if (back && (d.getDay() === 0 || d.getDay() === 6)) continue;
      const s = day(), k = keyOf(d);
      dmh[k] = { date: k, displayDate: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()] + ' (' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ')', timestamp: d.toISOString(), reportText: report(d, s), memberStatus: s, memberTimeVars: {} };
    }
    ls.set('team_tracker_daily_history', dmh);
    ls.set('team_tracker_config', { team, builtin_events: ev, custom_events: ['Training'], event_colors: { Training: '#BFD630' }, member_status: day(), member_time: {} });

    ls.set(SEED_FLAG, String(now));
  }

  // ── 5. Fake Freshdesk API ──
  const TICKETS = () => lsJson('demo_tickets', []);
  const saveTickets = list => ls.set('demo_tickets', list);
  const json = (body, status) => new Response(status === 204 ? null : JSON.stringify(body), { status: status || 200, headers: { 'Content-Type': 'application/json' } });
  const delay = () => new Promise(r => setTimeout(r, 120 + Math.random() * 280));

  function matches(t, q) {
    const sts = [...q.matchAll(/status:(\d+)/g)].map(m => +m[1]);
    if (sts.length && !sts.includes(t.status)) return false;
    if (/agent_id:null/.test(q) && t.responder_id) return false;
    let m;
    if ((m = q.match(/agent_id:(\d+)/)) && t.responder_id !== +m[1]) return false;
    if ((m = q.match(/group_id:(\d+)/)) && t.group_id !== +m[1]) return false;
    if ((m = q.match(/priority:(\d)/)) && t.priority !== +m[1]) return false;
    if ((m = q.match(/product_id:(\d+)/)) && t.product_id !== +m[1]) return false;
    if ((m = q.match(/type:'([^']+)'/)) && t.type !== m[1]) return false;
    if ((m = q.match(/created_at:>'([\d-]+)'/)) && t.created_at.slice(0, 10) <= m[1]) return false;
    return true;
  }
  const brief = t => { const o = Object.assign({}, t); delete o.description; delete o.description_text; return o; };

  async function fakeFreshdesk(url, init) {
    await delay();
    const method = ((init && init.method) || 'GET').toUpperCase(), path = url.pathname;
    let m;
    if (path === '/api/v2/search/tickets') {
      const q = (url.searchParams.get('query') || '').replace(/^"|"$/g, ''), page = +url.searchParams.get('page') || 1;
      const all = TICKETS().filter(t => matches(t, q)).sort((a, b) => b.id - a.id);
      return json({ total: all.length, results: all.slice((page - 1) * 30, page * 30).map(brief) });
    }
    if ((m = path.match(/^\/api\/v2\/tickets\/(\d+)$/))) {
      const list = TICKETS(), t = list.find(x => x.id === +m[1]);
      if (!t) return json({ description: 'Validation failed', errors: [{ message: 'Ticket not found' }] }, 404);
      if (method === 'PUT') {
        const body = JSON.parse((init && init.body) || '{}');
        Object.keys(body).forEach(k => { if (k === 'custom_fields') t.custom_fields = Object.assign({}, t.custom_fields, body.custom_fields); else t[k] = body[k]; });
        t.updated_at = iso(Date.now()); saveTickets(list);
        return json(t);
      }
      return json(Object.assign({}, t, url.searchParams.get('include') === 'requester' ? { requester: CONTACTS[t.requester_id] } : {}));
    }
    if ((m = path.match(/^\/api\/v2\/contacts\/(\d+)$/))) return CONTACTS[+m[1]] ? json(CONTACTS[+m[1]]) : json({ description: 'Not found' }, 404);
    if (path === '/api/v2/groups') return json(GROUPS.map(g => ({ id: g.id, name: g.name, description: 'Demo group' })));
    if (path === '/api/v2/agents') return json(+url.searchParams.get('page') > 1 ? [] : AGENTS.map(a => ({ id: a.id, available: true, contact: { name: a.name, email: a.short.toLowerCase() + '@sepro-demo.example.com' } })));
    return json({ description: 'Demo mode does not fake ' + method + ' ' + path }, 404);
  }

  const realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    let url; try { url = new URL(typeof input === 'string' ? input : input.url, location.href); } catch (e) { return realFetch(input, init); }
    if (url.hostname === DEMO_HOST) return fakeFreshdesk(url, init);
    return realFetch(input, init);
  };

  if (!ls.get(SEED_FLAG)) seedAll();

  // Ticket links point at the fake Freshdesk: explain instead of opening a page that does not exist.
  document.addEventListener('click', e => {
    const a = e.target && e.target.closest && e.target.closest('a[href]');
    if (a && a.hostname === DEMO_HOST) { e.preventDefault(); e.stopPropagation(); alert('This is a demo ticket, so there is no Freshdesk page for it. With a real API key this link opens the ticket in Freshdesk.'); }
  }, true);

  // ── 6. Banner ──
  document.addEventListener('DOMContentLoaded', () => {
    strip('#3A4146', '#FFFFFF', [text('<b>Demo mode</b> · made-up data, nothing is sent to Freshdesk'),
      link('Reset demo data', '#BFD630', () => { if (confirm('Put all demo data back to the start? Only demo data is affected.')) resetDemo(); }),
      link('Exit demo', '#BFD630', () => { const u = new URL(location.href); u.searchParams.delete('demo'); location.href = u.pathname + u.search + u.hash; })]);
  });
})();
