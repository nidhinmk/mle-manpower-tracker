  // ==CLOUD-START== (cloud build only: Cloud/make_cloud.js inserts this before Start)
  // On claude.ai the data lives in the artifact's shared database, one document per part,
  // instead of CSV files and the copy saved inside the HTML. Uploads use an ordinary file chooser.
  const CLOUD_DOCS = ['counts', 'cwa', 'clearance', 'schedule', 'calendar', 'update', 'settings', 'alignment'];
  const CLOUD_ADMIN_DOCS = { schedule: true, calendar: true, settings: true, alignment: true }; // Editors only (matches the db rules)
  const CLOUD_LABEL = { counts: 'daily counts', cwa: 'CWA actuals', clearance: 'clearance sheet', schedule: 'schedule', calendar: 'calendar', update: 'daily update', settings: 'planner settings', alignment: 'concerns register' };
  const CLOUD_MAX = 250000; // a stored document must stay under 256 KiB
  let cloudDb = null, cloudUser = null, cloudUid = null, cloudWrite = false, cloudAdmin = false, cloudLastErr = '';
  const cloudLoaded = {}, cloudJSON = {}, cloudMeta = {}, cloudQueue = {};
  const cloneData = (d) => JSON.parse(JSON.stringify(d || {}));

  // The master schedule is stored packed (one array per activity, repeated texts stored once) to stay under 256 KiB.
  const SCH_F = ['id', 'name', 'iwp', 'pct', 'dur', 'start', 'finish', 'float', 'area', 'cwa', 'sub', 'subDesc', 'flags'];
  const SCH_DICT = { area: 1, cwa: 1, sub: 1, subDesc: 1 };
  const SCH_BITS = ['startActual', 'finishActual', 'key', 'har', 'vend', 'ms', 'added'];
  function schPack(s) {
    if (!s || !s.master) return s;
    const dict = {}; for (const k in SCH_DICT) dict[k] = [];
    const rows = s.acts.map((a) => SCH_F.map((k) => {
      if (k === 'flags') return SCH_BITS.reduce((m, b, i) => m | (a[b] ? 1 << i : 0), 0);
      const v = a[k];
      if (SCH_DICT[k]) { if (v == null || v === '') return -1; let i = dict[k].indexOf(v); if (i < 0) { i = dict[k].length; dict[k].push(v); } return i; }
      return v == null ? null : v;
    }));
    return { packed: 1, dataDate: s.dataDate, master: true, file: s.file || '', fields: SCH_F, dict, rows };
  }
  function schUnpack(p) {
    if (!p || !p.packed) return p;
    const acts = p.rows.map((r) => {
      const a = {};
      p.fields.forEach((k, i) => {
        const v = r[i];
        if (k === 'flags') { SCH_BITS.forEach((b, j) => { if (v & (1 << j)) a[b] = true; }); return; }
        if (SCH_DICT[k]) { if (v >= 0) a[k] = p.dict[k][v]; return; }
        if (v != null) a[k] = v;
      });
      if (a.har == null) a.har = false;
      a.pct = a.pct || 0;
      return a;
    });
    return { dataDate: p.dataDate, acts, master: true, file: p.file };
  }

  function cloudPayload(k) {
    switch (k) {
      case 'counts': return { entries };
      case 'cwa': return { cwaEntries };
      case 'clearance': return { clr: clrLoaded ? clrData : null, clrReadAt, clrHistory };
      case 'schedule': return { sch: schPack(schBase), schReadAt };
      case 'calendar': return { cal: calBase, calReadAt };
      case 'update': return { upd: updData, updReadAt, schHistory };
      case 'settings': return { planChanges, hiddenPanes, schOverrides, schShowClient };
      case 'alignment': return { alignReg };
    }
    return {};
  }
  function cloudApply(k, d) {
    switch (k) {
      case 'counts': entries = d.entries && typeof d.entries === 'object' ? d.entries : {}; break;
      case 'cwa': cwaEntries = d.cwaEntries && typeof d.cwaEntries === 'object' ? d.cwaEntries : {}; cwaLive = true; break;
      case 'clearance':
        if (d.clr && Array.isArray(d.clr.people)) { clrData = d.clr; clrLoaded = true; }
        clrReadAt = d.clrReadAt || ''; clrHistory = Array.isArray(d.clrHistory) ? d.clrHistory : []; break;
      case 'schedule': { const s = schUnpack(d.sch); schBase = s && Array.isArray(s.acts) ? s : null; schReadAt = d.schReadAt || ''; break; }
      case 'calendar': calBase = d.cal && Array.isArray(d.cal.dates) ? d.cal : null; calReadAt = d.calReadAt || ''; break;
      case 'update':
        updData = d.upd && Array.isArray(d.upd.acts) ? d.upd : null; updReadAt = d.updReadAt || '';
        schHistory = d.schHistory && typeof d.schHistory === 'object' ? d.schHistory : {}; break;
      case 'settings':
        planChanges = Array.isArray(d.planChanges) ? d.planChanges : [];
        hiddenPanes = d.hiddenPanes && typeof d.hiddenPanes === 'object' ? d.hiddenPanes : {};
        schOverrides = d.schOverrides && typeof d.schOverrides === 'object' ? d.schOverrides : {};
        schShowClient = !!d.schShowClient; break;
      case 'alignment': alignReg = d.alignReg && Array.isArray(d.alignReg.items) ? d.alignReg : { items: [] }; regDraft = null; break;
    }
  }

  // Messages
  function cloudNote(text, cls) { const p = $('cloud-note'); if (!p) return; p.textContent = text; p.className = 'cloud-note' + (cls ? ' ' + cls : ''); p.hidden = !text; }
  function cloudMsg(text, cls) { const p = $('cloud-msg'); if (!p) return; p.textContent = text; p.className = 'msg ' + (cls || ''); p.hidden = !text; }
  function cloudErrText(e) {
    const code = e && e.code;
    if (code === 'too_big') return 'That file is too large to keep online (over 250 KB once read). Tell the planner.';
    if (code === 'offline') return "The tracker's data hasn't loaded yet. Wait until it has, then try again.";
    if (code === 'invalid_argument' || code === 'no_access') return "You can't change this with your access. Ask the planner for edit access.";
    if (code === 'quota_exceeded') return "The tracker's online storage is full. Tell the planner.";
    if (code === 'revoked') return 'Your access to this tracker changed. Reload the page.';
    if (code === 'unavailable' || code === 'resource_exhausted') return "The tracker couldn't reach claude.ai just now. Try again in a minute.";
    return "That couldn't be saved online" + (e && e.message ? ': ' + e.message : '.');
  }

  // Writes: one at a time per document; remembers what was written so nothing is sent twice.
  function cloudSet(k, payload) {
    const json = JSON.stringify(payload);
    if (!cloudDb) return Promise.reject({ code: 'offline' });
    if (CLOUD_ADMIN_DOCS[k] && !cloudAdmin) return Promise.reject({ code: 'no_access' });
    if (json.length > CLOUD_MAX) return Promise.reject({ code: 'too_big' });
    const run = async () => {
      const body = JSON.parse(json);
      body.savedAt = new Date().toISOString(); body.savedBy = cloudUid || '';
      await cloudDb.doc('tracker/' + k).set(body);
      cloudJSON[k] = json;
      cloudMeta[k] = { savedAt: body.savedAt, savedBy: body.savedBy };
      cloudShowLast();
    };
    const p = (cloudQueue[k] || Promise.resolve()).catch(() => {}).then(run);
    cloudQueue[k] = p;
    return p;
  }
  // Called wherever the local tracker would update its saved copy: sends each part that changed here.
  async function cloudPush() {
    if (!cloudDb) { cloudLastErr = cloudErrText({ code: 'offline' }); cloudMsg(cloudLastErr, 'bad'); throw { code: 'offline' }; }
    for (const k of CLOUD_DOCS) {
      if (!cloudLoaded[k]) continue;                 // never overwrite a part that hasn't loaded yet
      if (CLOUD_ADMIN_DOCS[k] && !cloudAdmin) continue; // Contributors don't write Editor-only parts
      const json = JSON.stringify(cloudPayload(k));
      if (json === cloudJSON[k]) continue;
      try { await cloudSet(k, JSON.parse(json)); }
      catch (e) { cloudLastErr = cloudErrText(e); cloudMsg(cloudLastErr, 'bad'); throw e; }
    }
    cloudLastErr = '';
    return true;
  }

  // The daily counts: read fresh and written straight to the database (saveChange stays as it is).
  readFile = async () => {
    if (!cloudDb) throw { code: 'offline' };
    const s = await cloudDb.doc('tracker/counts').get();
    const d = s.exists ? cloneData(s.data()) : {};
    return { ok: true, map: d.entries && typeof d.entries === 'object' ? d.entries : {}, skipped: 0 };
  };
  writeFile = async (map) => { await cloudSet('counts', { entries: map }); };
  ensurePermission = async () => !!cloudDb && cloudWrite;
  connectForSave = async () => false; // never open a file chooser for the counts
  saveFailText = (e) => "That wasn't saved. " + cloudErrText(e && e.message === 'permission' ? { code: 'no_access' } : e);
  selfMsg = (text, cls) => cloudMsg(text, cls);

  // CWA actuals: saveCwa reads and writes through this handle.
  cwaPermission = async () => !!cloudDb && cloudWrite;
  const cloudCwaHandle = {
    name: 'saved online',
    getFile: async () => {
      if (!cloudDb) throw { code: 'offline' };
      const s = await cloudDb.doc('tracker/cwa').get();
      const d = s.exists ? cloneData(s.data()) : {};
      return new File([cwaToCSV(d.cwaEntries || {})], 'cwa_actuals.csv', { type: 'text/csv' });
    },
    queryPermission: async () => 'granted', requestPermission: async () => 'granted',
    createWritable: async () => {
      let buf = '';
      return { write: async (t) => { buf += t; }, close: async () => { await cloudSet('cwa', { cwaEntries: buf.trim() ? cwaFromCSV(buf) : {} }); }, abort: async () => {} };
    },
  };

  // Uploads: an ordinary file chooser stands in for the local file picker.
  const cloudFileHandle = (f) => ({ name: f.name, kind: 'file', getFile: async () => f, queryPermission: async () => 'granted', requestPermission: async () => 'granted', createWritable: async () => { throw new Error('This file is read only.'); } });
  window.showOpenFilePicker = (opts) => new Promise((resolve, reject) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    const acc = [];
    for (const t of (opts && opts.types) || []) for (const exts of Object.values(t.accept || {})) acc.push(...exts);
    if (acc.length) inp.accept = acc.join(',');
    inp.hidden = true;
    document.body.appendChild(inp);
    const abort = () => { const e = new Error('cancelled'); e.name = 'AbortError'; return e; };
    inp.addEventListener('change', () => { const f = inp.files && inp.files[0]; inp.remove(); if (f) resolve([cloudFileHandle(f)]); else reject(abort()); });
    inp.addEventListener('cancel', () => { inp.remove(); reject(abort()); });
    inp.click();
  });
  idbGet = async () => null;
  idbSet = async () => {};

  // The bars in the planner view
  const cloudLastFile = () => { const h = clrHistory.length ? clrHistory[clrHistory.length - 1] : null; return h && h.file ? h.file : ''; };
  updateFileBar = () => {
    $('f-save').disabled = !cloudWrite;
    show('msg-willask', false); show('client-load', false);
  };
  updateSelfBar = () => {};
  updateCwaBar = () => {};
  updateTsBar = () => {
    setText('ts-name', tsHandle ? tsHandle.name : 'none uploaded this visit');
    setText('ts-status', tsConnected ? '· read ' + stamp(tsReadAt) + (tsReview.length ? ' · ' + tsReview.length + ' cells to check below' : '') : '· upload Manpower Attendance.xlsx to fill the counts automatically');
    show('ts-allow', false); show('ts-refresh', false); show('ts-connect', cloudWrite);
    $('tsbar').classList.remove('attention');
    renderReview();
  };
  updateClrBar = () => {
    setText('clr-name', clrHandle ? clrHandle.name : (cloudLastFile() || 'none yet'));
    setText('clr-status', clrLoaded ? '· read ' + stamp(clrReadAt) + (clrData.review.length ? ' · ' + clrData.review.length + ' cells to check' : '') : '· upload the latest MLE clearance update');
    show('clr-allow', false); show('clr-refresh', false); show('clr-connect', cloudWrite);
    $('clrbar').classList.remove('attention');
  };
  updateSchBar = () => {
    setText('sch-name', schHandle ? schHandle.name : (schBase ? 'RKM schedule' : 'none yet'));
    setText('sch-status', schBase ? '· read ' + stamp(schReadAt) + (schBase.dataDate ? ' · data date ' + shortDate(schBase.dataDate) : '') : '· upload the RKM schedule');
    show('sch-allow', false); show('sch-refresh', false); show('sch-connect', cloudAdmin);
    $('schbar').classList.remove('attention');
  };
  updateUpdBar = () => {
    setText('upd-name', updHandle ? updHandle.name : (updData ? updData.file : 'none yet'));
    setText('upd-status', updData ? '· read ' + stamp(updReadAt) : '· upload the daily update for the day');
    const inp = $('upd-asof'); inp.value = updData ? updData.asOf : ''; inp.disabled = !updData || !cloudWrite;
    show('upd-allow', false); show('upd-refresh', false); show('upd-connect', cloudWrite);
    $('updbar').classList.remove('attention');
  };
  updateCalBar = () => {
    setText('cal-name', calHandle ? calHandle.name : (calBase ? 'taskwise manpower calendar' : 'none yet'));
    setText('cal-status', calBase ? '· read ' + stamp(calReadAt) : '· upload the taskwise manpower calendar');
    show('cal-allow', false); show('cal-refresh', false); show('cal-connect', cloudAdmin);
    $('calbar').classList.remove('attention');
  };
  function cloudBars() { updateFileBar(); updateTsBar(); updateClrBar(); updateSchBar(); updateUpdBar(); updateCalBar(); }

  let cloudLastShown = 0;
  async function cloudShowLast() {
    let best = null;
    for (const k of CLOUD_DOCS) { const m = cloudMeta[k]; if (m && m.savedAt && (!best || m.savedAt > best.savedAt)) best = Object.assign({ k }, m); }
    if (!best) { setText('cloud-last', '· nothing saved yet'); return; }
    const mine = ++cloudLastShown;
    let who = '';
    if (best.savedBy && best.savedBy === cloudUid) who = 'you';
    else if (best.savedBy && cloudUser) { try { const ps = await cloudUser.profiles([best.savedBy]); who = (ps && ps[best.savedBy] && ps[best.savedBy].name) || ''; } catch (e) {} }
    if (mine !== cloudLastShown) return;
    setText('cloud-last', '· last change: ' + CLOUD_LABEL[best.k] + (who ? ' by ' + who : '') + ', ' + stamp(best.savedAt));
  }

  // Redraw once after a burst of live updates.
  let cloudTimer = 0, cloudCountsChanged = false;
  function cloudRefresh() {
    clearTimeout(cloudTimer);
    cloudTimer = setTimeout(() => {
      cloudBars();
      if (cloudCountsChanged && !$('entry').contains(document.activeElement)) fillForm($('f-date').value);
      cloudCountsChanged = false;
      render();
      cloudShowLast();
    }, 60);
  }

  // Files offered to the viewer
  async function cloudSave(filename, data) {
    let dl = null;
    try { dl = await window.claude.use('downloads'); } catch (e) {}
    if (!dl) { cloudMsg("Files can't be saved from this view. Open the tracker on claude.ai in a browser.", 'bad'); return false; }
    try { await dl.save({ filename, data }); return true; }
    catch (e) {
      if (e && e.code === 'declined') return false;
      cloudMsg("Couldn't save " + filename + (e && e.message ? ': ' + e.message : '.'), 'bad');
      return false;
    }
  }
  $('cloud-exp-counts').addEventListener('click', () => cloudSave('manpower_data.csv', toCSV(sortedEntries(entries), CSV_COLS)));
  $('cloud-exp-cwa').addEventListener('click', () => cloudSave('cwa_actuals.csv', cwaToCSV(cwaEntries)));

  // PDF report: the viewer can't print, so the report pages are drawn and saved as a PDF file.
  const loadScript = (src) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('could not load the PDF tools')); document.head.appendChild(s); });
  async function cloudPdf(date) {
    const btn = $('print-report');
    btn.disabled = true; const label = btn.textContent; btn.textContent = 'Making the PDF…';
    const R = $('report');
    try {
      // html-to-image draws with the browser's own rendering, so the report looks the same as on screen.
      if (!window.htmlToImage) await loadScript('https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js');
      if (!window.jspdf) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      R.classList.add('rp-capture');
      const rp = R.querySelector('.rp');
      const kids = [...rp.children];
      const later = kids.filter((c) => c.classList.contains('rp-page2'));
      const pages = [kids.filter((c) => !later.includes(c))].concat(later.map((c) => [c]));
      const pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      for (let i = 0; i < pages.length; i++) {
        for (const c of kids) c.style.display = pages[i].includes(c) ? '' : 'none';
        const canvas = await window.htmlToImage.toCanvas(rp, { pixelRatio: 2, backgroundColor: '#ffffff', cacheBust: false, skipFonts: true });
        let w = 277, h = canvas.height * w / canvas.width;
        if (h > 190) { w = w * 190 / h; h = 190; }
        if (i) pdf.addPage();
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 10, 10, w, h);
      }
      for (const c of kids) c.style.display = '';
      const ok = await cloudSave('Manpower_Report_' + date + '.pdf', pdf.output('blob'));
      if (ok) cloudMsg('Saved Manpower_Report_' + date + '.pdf.', 'ok');
    } catch (e) {
      cloudNote("Couldn't make the PDF: " + (e && e.message ? e.message : 'unknown error') + '. Try again.', 'bad');
    } finally {
      R.classList.remove('rp-capture');
      btn.disabled = false; btn.textContent = label;
    }
  }

  async function cloudInit() {
    cloudNote('Loading the latest numbers…');
    let db = null, user = null;
    const use = (n) => (window.claude && typeof window.claude.use === 'function' ? window.claude.use(n) : Promise.resolve(null));
    try { [db, user] = await Promise.all([use('db'), use('user')]); } catch (e) {}
    cloudUser = user;
    if (!db) {
      document.body.classList.add('cloud-readonly');
      if (document.body.classList.contains('planner')) setMode(false);
      cloudNote("The tracker's numbers can't be shown here. Open it on claude.ai while signed in.", 'bad');
      return;
    }
    cloudDb = db;
    if (user) {
      try { cloudUid = await user.id(); } catch (e) {}
      try { const w = await user.can('data.write'); cloudWrite = w == null ? true : !!w; } catch (e) { cloudWrite = true; }
      try { cloudAdmin = !!(await user.canEdit()); } catch (e) {}
    } else { cloudWrite = true; cloudAdmin = true; } // not told: let a refused save decide
    document.body.classList.toggle('cloud-readonly', !cloudWrite);
    document.body.classList.toggle('cloud-noadmin', !cloudAdmin);
    if (!cloudWrite && document.body.classList.contains('planner')) setMode(false);
    if (cloudWrite) { connected = true; cwaHandle = cloudCwaHandle; }
    cloudBars();
    const pending = new Set(CLOUD_DOCS);
    const timer = setTimeout(() => { if (pending.size) cloudNote("Some of the tracker's data can't be reached yet, so what's shown may be out of date.", 'warn'); }, 10000);
    for (const k of CLOUD_DOCS) {
      db.doc('tracker/' + k).onSnapshot((snap) => {
        if (snap.exists) {
          const d = cloneData(snap.data());
          cloudMeta[k] = { savedAt: d.savedAt || '', savedBy: d.savedBy || '' };
          delete d.savedAt; delete d.savedBy;
          if (k === 'counts') { if (!cloudLoaded.counts) selectedDay = null; cloudCountsChanged = true; }
          cloudApply(k, d);
        }
        cloudJSON[k] = JSON.stringify(cloudPayload(k));
        if (!snap.metadata.fromCache) {
          cloudLoaded[k] = true;
          if (pending.delete(k) && !pending.size) { clearTimeout(timer); cloudNote(''); }
        }
        cloudRefresh();
      }, (err) => {
        pending.delete(k);
        cloudNote("Couldn't load the " + CLOUD_LABEL[k] + '. ' + cloudErrText(err), 'bad');
      });
    }
  }
  // ==CLOUD-END==

