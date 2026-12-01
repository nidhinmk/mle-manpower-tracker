  // ==ALIGN-START==
  // Schedule alignment: Harrison's scope in the RKM master schedule against its construction-complete and
  // Pre-Ops milestones, the crew it needs week by week against the crew we have, discrepancies, vendor-led
  // work, and a register of concerns and mitigations kept with the tracker.
  const AL_MARGIN = 3;                       // days of float below which a milestone is "at risk"
  const areaCode = (id) => (String(id).match(/^R-\d+-([0-9A-Z]+)-/i) || [])[1] || '';
  const alDay = (iso) => (iso ? String(iso).slice(0, 10) : '');
  const alDone = (a) => a.pct >= 1 || a.finishActual;
  const alDate = (a) => alDay(a.finish || a.start);
  function alStatus(f) {
    if (f == null) return ['Not stated', 'none'];
    if (f < 0) return ['Late ' + fmt(Math.round(-f * 10) / 10) + ' d', 'behind'];
    if (f <= AL_MARGIN) return ['At risk', 'risk'];
    return ['On track', 'ontrack'];
  }
  const weekStart = (iso) => { const d = new Date(toUTC(iso)); const wd = (d.getUTCDay() + 6) % 7; return addDays(iso, -wd); };

  function alignCompute() {
    if (!schData || !schBase || !schBase.master) return null;
    const dd = schData.dataDate || today();
    const acts = schData.acts;
    const work = acts.filter((a) => a.har && !a.ms);
    const own = work.filter((a) => !a.vend), vend = work.filter((a) => a.vend);
    const open = (a) => !alDone(a);
    const ownOpen = own.filter(open);
    const byArea = new Map();
    for (const a of ownOpen) { const k = areaCode(a.id); if (!byArea.has(k)) byArea.set(k, []); byArea.get(k).push(a); }

    // Milestones still ahead, in areas with open Harrison work (or Harrison's own milestones).
    const seen = new Set(), ms = [];
    for (const m of acts) {
      if (!m.ms || alDone(m) || seen.has(m.id)) continue;
      const date = alDate(m); if (!date || date < dd) continue;
      const area = areaCode(m.id), list = byArea.get(area) || [];
      if (!list.length && !m.har) continue;
      seen.add(m.id);
      const before = list.filter((a) => alDate(a) && alDate(a) <= date);
      const drivers = m.float == null ? [] : before.filter((a) => a.float != null && a.float <= m.float + 1);
      const lastFin = before.reduce((x, a) => (alDate(a) > x ? alDate(a) : x), '');
      const [label, cls] = alStatus(m.float);
      ms.push({ id: m.id, name: m.name, date, float: m.float, area, cwa: m.cwa || '', label, cls, harMs: !!m.har,
        before: before.length, drivers, lastFin, margin: lastFin ? daysBetween(lastFin, date) : null });
    }
    const rank = { behind: 0, risk: 1, none: 2, ontrack: 3 };
    ms.sort((a, b) => rank[a.cls] - rank[b.cls] || (a.cls === 'behind' ? a.float - b.float : 0) || (a.date < b.date ? -1 : 1));

    // Crew needed each day (calendar crews on the schedule's dates) against crew available.
    const D = daily(), last = D.length ? D[D.length - 1] : null;
    const base = last ? last.bog : 0, baseDate = last ? last.date : dd;
    const joiners = clrLoaded ? clrData.people.filter((p) => p.letter && p.orientation && p.orientation > baseDate).map((p) => p.orientation) : [];
    const lastFin = ownOpen.reduce((x, a) => (alDate(a) > x ? alDate(a) : x), dd);
    const from = weekStart(dd > today() ? dd : today());
    let to = addDays(weekStart(lastFin), 6);
    if (to > addDays(from, 7 * 18 - 1)) to = addDays(from, 7 * 18 - 1);
    const crewActs = work.filter((a) => open(a) && a.workers > 0 && a.start && a.finish);
    const weeks = [], cwaNeed = new Map();
    for (let w = from; w <= to; w = addDays(w, 7)) {
      let peak = 0, sum = 0, n = 0, avail = 0;
      const byCwa = new Map();
      for (let i = 0; i < 7; i++) {
        const d = addDays(w, i);
        if (d < dd) continue;
        let need = 0; const dc = new Map();
        for (const a of crewActs) if (alDay(a.start) <= d && d <= alDay(a.finish)) { need += a.workers; const k = a.cwa || 'Other'; dc.set(k, (dc.get(k) || 0) + a.workers); }
        for (const [k, v] of dc) byCwa.set(k, Math.max(byCwa.get(k) || 0, v));
        peak = Math.max(peak, need); sum += need; n++;
        avail = Math.max(avail, base + joiners.filter((o) => o <= d).length);
      }
      if (!n) continue;
      weeks.push({ w, peak: Math.round(peak), avg: Math.round(sum / n), avail, gap: avail - Math.round(peak) });
      for (const [k, v] of byCwa) { if (!cwaNeed.has(k)) cwaNeed.set(k, {}); cwaNeed.get(k)[w] = Math.round(v); }
    }

    // Discrepancies between the schedule, the calendar and our own updates.
    const live = (a) => open(a) && alDate(a) >= dd;
    const calIds = new Set((calBase && calBase.tasks ? calBase.tasks : []).map((t) => normId(t.id)));
    const schIds = new Set(work.map((a) => normId(a.id)));
    const um = new Map(); if (updData) for (const u of updData.acts) um.set(normId(u.id), u);
    const disc = {
      noCrew: own.filter((a) => live(a) && !(a.workers > 0)),
      calOnly: (calBase && calBase.tasks ? calBase.tasks : []).filter((t) => t.finish >= dd && !schIds.has(normId(t.id))),
      lateStart: own.filter((a) => a.pct === 0 && !a.startActual && a.start && alDay(a.start) < dd),
      noIwp: own.filter((a) => live(a) && !a.iwp),
      // RKM's master export writes most actual finishes as plain dates, so this check only applies to the older Elec sheet.
      doneNoActual: schBase.master ? [] : own.filter((a) => a.pct >= 1 && !a.finishActual),
      pctDiff: updData && updData.dataDate >= dd ? own.filter((a) => { const u = um.get(normId(a.id)); return u && Math.abs((u.pct || 0) - (a.pct || 0)) >= 0.1; }).map((a) => ({ a, u: um.get(normId(a.id)) })) : [],
    };
    const tally = { late: ms.filter((m) => m.cls === 'behind').length, risk: ms.filter((m) => m.cls === 'risk').length, ok: ms.filter((m) => m.cls === 'ontrack').length };
    const worst = ms.reduce((x, m) => (m.float != null && m.float < x ? m.float : x), 0);
    const short = weeks.filter((w) => w.gap < 0);
    const maxShort = short.reduce((x, w) => Math.min(x, w.gap), 0);
    return { dd, file: schBase.file || '', ms, tally, worst, weeks, cwaNeed, base, baseDate, joiners: joiners.length, disc,
      vend: vend.filter(open).sort((a, b) => (alDate(a) < alDate(b) ? -1 : 1)),
      counts: { work: own.length, done: own.filter(alDone).length, open: ownOpen.length, neg: ownOpen.filter((a) => a.float != null && a.float < 0).length, vend: vend.length },
      short, maxShort };
  }

  // Register of concerns and mitigations (kept with the tracker; Editors change it, the client reads it).
  const REG_OWNERS = ['Harrison', 'RKM', 'HVC', 'Vendor'];
  const REG_STATUS = ['Open', 'In progress', 'Closed'];
  const canEditReg = () => document.body.classList.contains('planner') && (typeof CLOUD === 'undefined' || !CLOUD || cloudAdmin);
  let regDraft = null;   // rows being edited, not yet saved
  function regRows() { return (alignReg && Array.isArray(alignReg.items) ? alignReg.items : []); }
  function regMsg(text, cls) { const p = $('reg-msg'); p.textContent = text; p.className = 'msg ' + (cls || ''); p.hidden = !text; }
  function renderRegister() {
    const edit = canEditReg();
    const planner = document.body.classList.contains('planner');
    const rows = edit ? (regDraft || (regDraft = JSON.parse(JSON.stringify(regRows())))) : regRows().filter((r) => planner || !r.internal);
    const tb = $('reg-body'); tb.replaceChildren();
    show('reg-actions', edit);
    $('reg-table').classList.toggle('editing', edit);
    rows.forEach((r, i) => {
      const tr = tb.insertRow();
      if (r.internal) tr.classList.add('reg-internal');
      const cell = (k, opts) => {
        const td = tr.insertCell();
        if (!edit) {
          td.textContent = (k === 'risk' ? (r[k] ? r[k] + ' d' : '—') : r[k] || '—');
          if (k === 'status') { td.textContent = ''; const s = document.createElement('span'); s.className = 'pill ' + (r.status === 'Closed' ? 'ontrack' : r.status === 'In progress' ? 'risk' : 'behind'); s.textContent = r.status || 'Open'; td.appendChild(s); }
          return;
        }
        let el;
        if (opts) { el = document.createElement('select'); for (const o of opts) el.appendChild(new Option(o, o)); el.value = r[k] || opts[0]; }
        else if (k === 'risk') { el = document.createElement('input'); el.type = 'number'; el.step = '0.5'; el.min = '0'; el.value = r[k] == null ? '' : r[k]; }
        else { el = document.createElement('textarea'); el.rows = k === 'cause' || k === 'action' ? 4 : 2; el.value = r[k] || ''; }
        el.id = 'reg-' + k + '-' + i; el.setAttribute('aria-label', k + ', row ' + (i + 1));
        el.addEventListener('input', () => { r[k] = k === 'risk' ? (el.value === '' ? null : Number(el.value)) : el.value; show('reg-dirty'); });
        el.addEventListener('change', () => { r[k] = k === 'risk' ? (el.value === '' ? null : Number(el.value)) : el.value; show('reg-dirty'); });
        td.appendChild(el);
      };
      tr.insertCell().textContent = String(i + 1);
      cell('concern'); cell('ms'); cell('risk'); cell('cause'); cell('action'); cell('owner', REG_OWNERS); cell('status', REG_STATUS);
      if (edit) {
        const td = tr.insertCell();
        const lab = document.createElement('label'); lab.className = 'reg-int';
        const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!r.internal; cb.id = 'reg-internal-' + i;
        cb.addEventListener('change', () => { r.internal = cb.checked; tr.classList.toggle('reg-internal', cb.checked); show('reg-dirty'); });
        lab.append(cb, document.createTextNode(' Internal'));
        const del = document.createElement('button'); del.type = 'button'; del.className = 'btn ghost small danger'; del.textContent = 'Remove';
        del.addEventListener('click', () => { regDraft.splice(i, 1); show('reg-dirty'); renderRegister(); });
        td.append(lab, del);
      }
    });
    show('reg-empty', !rows.length);
    setText('reg-count', rows.length ? '· ' + rows.length : '');
    setText('reg-saved', alignReg && alignReg.savedAt ? 'Last saved ' + stamp(alignReg.savedAt) : '');
    for (const th of document.querySelectorAll('#reg-table .reg-edit-col')) th.hidden = !edit;
  }
  async function saveRegister() {
    if (!regDraft) return;
    const items = regDraft.filter((r) => (r.concern || '').trim() || (r.action || '').trim());
    const prev = alignReg;
    alignReg = { items, savedAt: new Date().toISOString() };
    let saved = false;
    try { saved = (!!selfHandle || (typeof CLOUD !== 'undefined' && CLOUD)) && (await writeSnapshot(true)); } catch (e) {}
    if (saved) { regDraft = null; show('reg-dirty', false); regMsg('Register saved.', 'ok'); }
    else { alignReg = prev; regMsg((typeof CLOUD !== 'undefined' && CLOUD ? "The register wasn't saved. " + (cloudLastErr || '') : "The register wasn't saved: link the client copy (Manpower_Tracker.html) in the bar above so it is kept."), 'bad'); }
    renderRegister();
  }

  function alTable(tbId, rows, cols) {
    const tb = $(tbId); tb.replaceChildren();
    for (const r of rows) { const tr = tb.insertRow(); for (const c of cols) { const td = tr.insertCell(); const v = c(r); if (v instanceof Node) td.appendChild(v); else td.textContent = v == null || v === '' ? '—' : String(v); } }
  }
  const alPill = (text, cls) => { const s = document.createElement('span'); s.className = 'pill ' + cls; s.textContent = text; return s; };
  const fl = (v) => (v == null ? '—' : fmt(Math.round(v * 10) / 10));

  function renderAlign() {
    const A = alignCompute();
    show('align', !!A || document.body.classList.contains('view-align'));
    show('al-none', !A); show('al-body', !!A);
    if (!A) return;
    setText('al-asof', 'RKM schedule ' + (A.file ? '"' + A.file + '" · ' : '') + 'data date ' + fullDate(A.dd) + '. Harrison scope = activities with an R-ELEC resource; vendor-led (R-Elec-Vend) listed separately.');
    // Headline tiles
    setText('al-k-late', fmt(A.tally.late)); setText('al-k-late-note', A.tally.late ? 'worst ' + fl(-A.worst) + ' days behind' : 'none behind');
    setText('al-k-risk', fmt(A.tally.risk)); setText('al-k-ok', fmt(A.tally.ok));
    setText('al-k-open', fmt(A.counts.open)); setText('al-k-open-note', fmt(A.counts.done) + ' of ' + fmt(A.counts.work) + ' done · ' + fmt(A.counts.neg) + ' with negative float');
    const pk = A.weeks.reduce((x, w) => (w.peak > x.peak ? w : x), { peak: 0 });
    setText('al-k-peak', fmt(pk.peak)); setText('al-k-peak-note', pk.w ? 'week of ' + shortDate(pk.w) + ' · ' + fmt(pk.avail) + ' available' : '—');
    setText('al-k-short', A.short.length ? sfmt(A.maxShort) : '0');
    setText('al-k-short-note', A.short.length ? A.short.length + ' week' + (A.short.length === 1 ? '' : 's') + ' short of crew' : 'enough crew every week');
    $('al-k-short').classList.toggle('bad-num', A.short.length > 0);
    // Milestones
    const tb = $('al-ms-body'); tb.replaceChildren();
    for (const m of A.ms) {
      const tr = tb.insertRow(); tr.className = 'al-ms-row ' + m.cls;
      const nm = tr.insertCell(); nm.textContent = m.name;
      const sub = document.createElement('div'); sub.className = 'al-sub'; sub.textContent = m.id + (m.harMs ? ' · Harrison milestone' : ''); nm.appendChild(sub);
      tr.insertCell().textContent = shortDate(m.date);
      tr.insertCell().textContent = fl(m.float);
      tr.insertCell().appendChild(alPill(m.label, m.cls));
      tr.insertCell().textContent = m.before ? fmt(m.before) : '—';
      tr.insertCell().textContent = m.lastFin ? shortDate(m.lastFin) : '—';
      const dv = tr.insertCell();
      if (m.drivers.length) {
        const d = document.createElement('details'); const s = document.createElement('summary'); s.textContent = m.drivers.length + ' driving';
        const ul = document.createElement('ul'); ul.className = 'al-drivers';
        for (const a of m.drivers.slice(0, 12)) { const li = document.createElement('li'); li.textContent = a.id + ' · ' + a.name + ' · ' + shortDate(alDate(a)) + ' · float ' + fl(a.float) + ' · ' + Math.round((a.pct || 0) * 100) + '%'; ul.appendChild(li); }
        if (m.drivers.length > 12) { const li = document.createElement('li'); li.textContent = '+ ' + (m.drivers.length - 12) + ' more'; ul.appendChild(li); }
        d.append(s, ul); dv.appendChild(d);
      } else dv.textContent = m.before ? 'not driving' : '—';
    }
    setText('al-ms-count', '· ' + A.ms.length);
    // Manpower
    buildAlignChart($('al-chart'), A, {});
    setText('al-mp-note', 'Needed = daily crew from the manpower calendar on the schedule\'s dates, open Harrison and vendor-support activities (week peak). Available = ' + fmt(A.base) + ' on site (' + shortDate(A.baseDate) + ') plus people booked to start on their orientation date (' + fmt(A.joiners) + ').' + (A.disc.noCrew.length ? ' ' + A.disc.noCrew.length + ' open activities have no crew in the calendar and are not counted.' : ''));
    const head = $('al-cwa-head'); head.replaceChildren(); const hr = head.insertRow();
    const th = (t) => { const c = document.createElement('th'); c.textContent = t; hr.appendChild(c); };
    th('CWA (week peak)'); for (const w of A.weeks) th(shortDate(w.w));
    const cb = $('al-cwa-body'); cb.replaceChildren();
    for (const [k, v] of [...A.cwaNeed.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const tr = cb.insertRow(); tr.insertCell().textContent = k;
      for (const w of A.weeks) tr.insertCell().textContent = v[w.w] ? fmt(v[w.w]) : '';
    }
    const tt = cb.insertRow(); tt.className = 'al-total'; tt.insertCell().textContent = 'All (needed / available)';
    for (const w of A.weeks) { const td = tt.insertCell(); td.textContent = fmt(w.peak) + ' / ' + fmt(w.avail); if (w.gap < 0) td.className = 'bad'; }
    // Discrepancies
    const dl = [
      ['al-d-nocrew', A.disc.noCrew, (a) => [a.id, a.name, a.cwa || '', shortDate(alDate(a)), fl(a.float)]],
      ['al-d-calonly', A.disc.calOnly, (t) => [t.id, t.desc, t.cwa, shortDate(t.finish), fmt(t.crew)]],
      ['al-d-late', A.disc.lateStart, (a) => [a.id, a.name, a.cwa || '', shortDate(alDay(a.start)), fl(a.float)]],
      ['al-d-noiwp', A.disc.noIwp, (a) => [a.id, a.name, a.cwa || '', shortDate(alDate(a)), fl(a.float)]],
      ['al-d-noact', A.disc.doneNoActual, (a) => [a.id, a.name, a.cwa || '', shortDate(alDate(a)), '100%']],
      ['al-d-pct', A.disc.pctDiff, (x) => [x.a.id, x.a.name, x.a.cwa || '', Math.round(x.a.pct * 100) + '% (RKM)', Math.round((x.u.pct || 0) * 100) + '% (daily update)']],
    ];
    for (const [id, list, f] of dl) { setText(id + '-n', fmt(list.length)); alTable(id + '-body', list.slice(0, 200), [0, 1, 2, 3, 4].map((i) => (r) => f(r)[i])); show(id, list.length > 0); }
    // Vendor-led
    alTable('al-vend-body', A.vend, [(a) => a.id, (a) => a.name, (a) => a.subDesc || a.cwa || '', (a) => (a.start ? shortDate(alDay(a.start)) : '—'), (a) => shortDate(alDate(a)), (a) => fl(a.float), (a) => Math.round((a.pct || 0) * 100) + '%']);
    setText('al-vend-n', '· ' + A.vend.length + ' open');
    renderRegister();
  }

  // Weekly bars: crew needed (week peak) with the crew available as a line.
  function buildAlignChart(el, A, opts) {
    const W = opts.width || Math.max(640, el.clientWidth || 900), H = opts.height || 300;
    const m = { t: 24, r: 16, b: 40, l: 44 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
    const max = niceMax(Math.max(10, ...A.weeks.map((w) => Math.max(w.peak, w.avail))) * 1.1);
    const y = (v) => m.t + ih - (v / max) * ih, bw = iw / Math.max(1, A.weeks.length);
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Crew needed each week against crew available">';
    for (let v = 0; v <= max; v += max / 4) s += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--grid)"/><text x="' + (m.l - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + fmt(Math.round(v)) + '</text>';
    A.weeks.forEach((w, i) => {
      const x = m.l + i * bw;
      s += '<rect x="' + (x + bw * 0.18) + '" y="' + y(w.peak) + '" width="' + bw * 0.64 + '" height="' + (m.t + ih - y(w.peak)) + '" fill="' + (w.gap < 0 ? 'var(--bad)' : 'var(--plan-blue)') + '" rx="2"><title>Week of ' + esc(shortDate(w.w)) + ': needs ' + w.peak + ', available ' + w.avail + '</title></rect>';
      s += '<text class="total" x="' + (x + bw / 2) + '" y="' + (y(w.peak) - 5) + '" text-anchor="middle">' + fmt(w.peak) + '</text>';
      s += '<text x="' + (x + bw / 2) + '" y="' + (H - m.b + 16) + '" text-anchor="middle">' + esc(shortDate(w.w)) + '</text>';
    });
    const pts = A.weeks.map((w, i) => (m.l + i * bw + bw / 2) + ',' + y(w.avail)).join(' ');
    s += '<polyline points="' + pts + '" fill="none" stroke="var(--fg)" stroke-width="2" stroke-dasharray="6 4"/>';
    A.weeks.forEach((w, i) => { s += '<circle cx="' + (m.l + i * bw + bw / 2) + '" cy="' + y(w.avail) + '" r="3.5" fill="var(--fg)"/>'; });
    if (A.weeks.length) { const lw = A.weeks[A.weeks.length - 1]; s += '<text class="plan-lbl" x="' + (m.l + (A.weeks.length - 1) * bw + bw / 2) + '" y="' + (y(lw.avail) - 8) + '" text-anchor="end">Available ' + fmt(lw.avail) + '</text>'; }
    s += '<text x="' + m.l + '" y="' + (H - 6) + '">Week starting (Monday)</text></svg>';
    el.innerHTML = s;
  }

  // Report pages (added to the daily PDF when the pane is shown).
  function alignReportPages(date) {
    const A = alignCompute(); if (!A || paneOff('align')) return '';
    const tileA = (label, v, note, cls) => '<div class="rp-tile' + (cls ? ' ' + cls : '') + '"><div class="lbl">' + label + '</div><div class="num">' + v + '</div><div class="note">' + note + '</div></div>';
    let h = '<div class="rp-page2">';
    h += '<div class="rp-head"><div><div class="rp-proj">' + esc(PROJECT) + '</div><h1 class="rp-title">Schedule alignment</h1></div>';
    h += '<div class="rp-meta">Report date: <b>' + esc(fullDate(date)) + '</b><br>RKM schedule data date ' + esc(fullDate(A.dd)) + '<br>Harrison scope: R-ELEC activities · vendor-led listed separately</div></div>';
    h += '<div class="rp-tiles rp-clr">';
    h += tileA('Milestones late', fmt(A.tally.late), A.tally.late ? 'worst ' + fl(-A.worst) + ' days' : 'none', A.tally.late ? 'short' : '');
    h += tileA('At risk (≤ ' + AL_MARGIN + ' d float)', fmt(A.tally.risk), 'still achievable');
    h += tileA('On track', fmt(A.tally.ok), 'more than ' + AL_MARGIN + ' days float');
    h += tileA('Harrison activities open', fmt(A.counts.open), fmt(A.counts.neg) + ' with negative float');
    h += '</div>';
    h += '<div class="rp-sec"><h3>Crew needed each week (bars, red = short of crew) vs crew available (dashed line)</h3><span class="rp-meta">Available: ' + fmt(A.base) + ' on site + ' + fmt(A.joiners) + ' booked to start</span></div>';
    h += '<div class="chart" id="rp-align-chart"></div>';
    const rows = A.ms.slice(0, 14);
    h += '<table class="rp-clr-table"><thead><tr><th>Milestone</th><th>Date</th><th>Float</th><th>Status</th><th>Harrison activities before it</th><th>Last Harrison finish</th><th>Driving</th></tr></thead><tbody>';
    for (const m of rows) h += '<tr><td>' + esc(m.name) + '</td><td>' + esc(shortDate(m.date)) + '</td><td>' + esc(fl(m.float)) + '</td><td><span class="pill ' + m.cls + '">' + esc(m.label) + '</span></td><td>' + (m.before ? fmt(m.before) : '—') + '</td><td>' + (m.lastFin ? esc(shortDate(m.lastFin)) : '—') + '</td><td>' + (m.drivers.length ? fmt(m.drivers.length) : '—') + '</td></tr>';
    h += '</tbody></table>';
    if (A.ms.length > rows.length) h += '<p class="rp-key">The ' + rows.length + ' most critical of ' + A.ms.length + ' milestones. The full list is in the tracker\'s Schedule alignment tab.</p>';
    h += '</div>';
    // Page 2: the register
    const reg = regRows().filter((r) => !r.internal);
    h += '<div class="rp-page2">';
    h += '<div class="rp-head"><div><div class="rp-proj">' + esc(PROJECT) + '</div><h1 class="rp-title">Concerns and mitigations</h1></div>';
    h += '<div class="rp-meta">Report date: <b>' + esc(fullDate(date)) + '</b><br>Concerns, constraints and discrepancies that could affect Harrison\'s milestones</div></div>';
    h += '<table class="rp-clr-table rp-reg"><thead><tr><th>#</th><th>Concern</th><th>Milestone</th><th>Days at risk</th><th>Cause / constraint</th><th>Proposed solution / mitigation</th><th>Owner</th><th>Status</th></tr></thead><tbody>';
    reg.forEach((r, i) => { h += '<tr><td>' + (i + 1) + '</td><td>' + esc(r.concern || '') + '</td><td>' + esc(r.ms || '') + '</td><td>' + (r.risk ? esc(String(r.risk)) : '—') + '</td><td>' + esc(r.cause || '') + '</td><td>' + esc(r.action || '') + '</td><td>' + esc(r.owner || '') + '</td><td>' + esc(r.status || 'Open') + '</td></tr>'; });
    if (!reg.length) h += '<tr><td colspan="8">No concerns recorded.</td></tr>';
    h += '</tbody></table></div>';
    return h;
  }
  // ==ALIGN-END==

