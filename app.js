

const KEY = 'projekt2027_v3';
let state = JSON.parse(localStorage.getItem(KEY) || 'null') || { logs:[], weights:{}, freeDays:{}, dayStatus:{}, customTargets:{}, customWeights:{}, rewards:{}, book:{totalPages:240,startWords:13750}, lastBackup:Date.now() };
let tab = 'today', useYesterday = false, selMonth = '', selYear = '2027', selYearCat = 'all', rewMonth = '';
function save() { localStorage.setItem(KEY, JSON.stringify(state)); render(); }
function getBerlinDate(offsetDays = 0) {
  const now = new Date(Date.now() + offsetDays * 86400000);
  const p = Object.fromEntries(new Intl.DateTimeFormat('sv-SE', { timeZone:'Europe/Berlin', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit' }).formatToParts(now).map(x => [x.type, x.value]));
  return { ds:`${p.year}-${p.month}-${p.day}`, ym:`${p.year}-${p.month}`, hour:Number(p.hour), year:p.year };
}
function activeDate() { return getBerlinDate(useYesterday ? -1 : 0); }
function toggleDayMode() { useYesterday = !useYesterday; render(); }
function toggleFreeDay() { const { ds } = activeDate(); state.freeDays[ds] = !state.freeDays[ds]; save(); }
function setTab(t, el) { tab = t; document.querySelectorAll('nav button').forEach(b => b.classList.remove('active')); el.classList.add('active'); render(); }


/* ===== Ergänzte Logik ===== */
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');
fix();

function remLog(cat) {
  const { ds } = activeDate();
  for (let i = state.logs.length - 1; i >= 0; i--) if (state.logs[i].date === ds && state.logs[i].cat === cat) { state.logs.splice(i, 1); break; }
  save();
}
function setW(v) { const n = parseFloat(String(v).replace(',', '.')); const { ds } = activeDate(); if (n > 0) state.weights[ds] = n; else delete state.weights[ds]; save(); }
function weightOf(ym) { const k = Object.keys(state.weights).filter(d => d.startsWith(ym)).sort(); return k.length ? state.weights[k[k.length - 1]] : null; }
function lastWeight() { const k = Object.keys(state.weights).sort(); return k.length ? state.weights[k[k.length - 1]] : null; }
function setSel(v) { selMonth = v; render(); }

function coachHtml(a) {
  const adv = getCoachAdvice(a.ym, a.ds, state);
  let h = `<div class="card"><b>🧠 Coach</b><div style="font-size:.85rem;margin:4px 0 6px">${adv.text}</div>`;
  if (adv.evalYm) {
    const { eff, daysInMonth } = getEffectiveTargets(adv.evalYm, state);
    const day = adv.mode === 'prev' ? daysInMonth : Number(a.ds.slice(8));
    const miss = CATS.map(c => ({ c, n: cnt(adv.evalYm, c.id), e: Math.ceil(eff[c.id] * day / daysInMonth) })).filter(x => x.n < x.e);
    h += miss.length ? miss.map(x => `<span class="badge b-warn" style="margin:2px">${x.c.icon} ${x.c.name} ${x.n}/${x.e}</span>`).join('') : '<span class="badge b-ok">Alles im Plan 👍</span>';
  }
  if (Date.now() - state.lastBackup > 14 * 86400000) h += `<div style="font-size:.78rem;color:#92400e;margin-top:6px">💾 Letztes Backup älter als 14 Tage – siehe Tab „Ziele".</div>`;
  return h + '</div>';
}

/* Buch */
function setBook(k, v) { const n = parseInt(v); if (n >= 0) state.book[k] = n; save(); }
/* Ziele */
function resetMonth() { delete state.customTargets[selMonth]; delete state.customWeights[selMonth]; delete state.customDur[selMonth]; delete state.customBudget[selMonth]; save(); }
function exportData() {
  state.lastBackup = Date.now(); localStorage.setItem(KEY, JSON.stringify(state));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' }));
  a.download = 'projekt2027-backup.json'; a.click(); render();
}
function importData(inp) {
  const f = inp.files[0]; if (!f) return;
  f.text().then(t => { try { state = Object.assign(state, JSON.parse(t)); fix(); save(); } catch (e) { alert('Datei ungültig'); } });
}
/* Monat */
function vMonth() {
  const ym = selMonth, [y, m] = ym.split('-').map(Number), g = getEffectiveTargets(ym, state), today = getBerlinDate().ds;
  const hrs = minsOf(ym) / 60;
  let h = `<div class="card">${monthSel(ym, 'setSel')}<div style="font-size:.82rem;color:var(--muted);margin-top:8px">${monthStats(ym).pct} % erledigt · ${hrs.toFixed(1)} Std. (✍️ ${wminOf(ym)} Std. Schreiben/Korrektur) · ${g.sickDays} Krankheitstage · Ziel ${g.targetWeight} kg${weightOf(ym) ? ` · aktuell ${weightOf(ym).toFixed(1)} kg` : ''}</div></div><div class="card">`;
  for (const c of CATS) {
    const n = cnt(ym, c.id), t = g.eff[c.id], p = t ? Math.min(100, n / t * 100) : 0;
    h += `<div class="bar-row"><span class="bar-label">${c.icon} ${c.name}</span><div class="bar-track"><div class="bar-val" style="width:${p}%;${n >= t && t ? 'background:var(--accent)' : ''}"></div></div><span>${fmt(n)}/${t}</span></div>`;
  }
  h += `</div><div class="card"><b>Kalender</b><div style="font-size:.74rem;color:var(--muted);margin:2px 0 8px">Tippen: normal → frei (gelb) → krank (rot) · nur heute/gestern</div><div class="cal">` + ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(x => `<div style="text-align:center;font-size:.7rem;color:var(--muted)">${x}</div>`).join('');
  const off = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  for (let i = 0; i < off; i++) h += '<div></div>';
  for (let d = 1; d <= g.daysInMonth; d++) {
    const ds = `${ym}-${pad(d)}`, dow = new Date(y, m - 1, d).getDay();
    const cls = ['cd', state.dayStatus[ds] === 'sick' ? 'sick' : state.freeDays[ds] ? 'free' : (dow === 0 || dow === 6 ? 'we' : ''), state.logs.some(l => l.date === ds) ? 'has' : '', ds === today ? 'today' : ''].join(' ');
    h += `<div class="${cls}" onclick="cycleDay('${ds}')">${d}</div>`;
  }
  return h + '</div></div>';
}

/* Jahr */
function setYear(v) { selYear = v; render(); }
function setYC(v) { selYearCat = v; render(); }
function vYear() {
  const months = allMonths().filter(k => k.startsWith(selYear));
  let h = `<div class="card"><div class="row"><select onchange="setYear(this.value)">${['2026', '2027', '2028', '2029'].map(y => `<option ${y === selYear ? 'selected' : ''}>${y}</option>`).join('')}</select>
    <select onchange="setYC(this.value)"><option value="all">Alle Kategorien</option>${CATS.map(c => `<option value="${c.id}" ${c.id === selYearCat ? 'selected' : ''}>${c.name}</option>`).join('')}</select></div>`;
  let hrs = 0;
  for (const ym of months) {
    let p, label;
    if (selYearCat === 'all') { p = monthStats(ym).pct; label = p + ' %'; }
    else { const n = cnt(ym, selYearCat), t = getEffectiveTargets(ym, state).eff[selYearCat]; p = t ? Math.min(100, n / t * 100) : 0; label = `${fmt(n)}/${t}`; }
    h += `<div class="bar-row"><span class="bar-label" style="width:75px">${lbl(ym)}</span><div class="bar-track"><div class="bar-val" style="width:${p}%"></div></div><span style="width:48px;text-align:right">${label}</span></div>`;
  }
  months.forEach(ym => hrs += minsOf(ym) / 60);
  h += `<div style="font-size:.82rem;color:var(--muted);margin-top:6px">Gesamt ${hrs.toFixed(0)} Std. in ${selYear}</div></div><div class="card"><b>⚖️ Gewicht</b><div style="margin-top:8px">`;
  for (const ym of months) {
    const w = weightOf(ym), tw = getEffectiveTargets(ym, state).targetWeight;
    h += `<div class="row" style="margin-bottom:4px;font-size:.82rem"><span>${lbl(ym)}</span><span>${w ? w.toFixed(1) + ' kg' : '–'} / Ziel ${tw}</span>${w ? `<span class="badge ${w <= tw ? 'b-ok' : 'b-warn'}">${w <= tw ? 'erreicht' : '+' + (w - tw).toFixed(1)}</span>` : ''}</div>`;
  }
  return h + '</div></div>';
}

/* Belohnung */

/* ===== Erweiterung v2 ===== */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LV = { impossible: '🔴', critical: '🟠', behind: '🟡', ok: '🟢', done: '✅', none: '⚪' };
const ORD = ['impossible', 'critical', 'behind', 'ok', 'done', 'none'];
let histOpen = '';
fix();
const canEditGoals = ym => { const t = getBerlinDate(); return ym > t.ym || (ym === t.ym && Number(t.ds.slice(8)) <= 3); };
const rw = (ym, k) => (state.rew[ym] || {})[k] || { text: '', got: false };
function setRew(ym, k, text) { state.rew[ym] = state.rew[ym] || {}; state.rew[ym][k] = { ...rw(ym, k), text }; save(); }
function claim(ym, k) { state.rew[ym] = state.rew[ym] || {}; state.rew[ym][k] = { ...rw(ym, k), got: !rw(ym, k).got }; save(); }
function unlocked(ym, k) {
  if (k === 'total') return monthStats(ym).all;
  const g = getEffectiveTargets(ym, state);
  if (k === 'weight') { const w = weightOf(ym); return !!w && w <= g.targetWeight; }
  return g.eff[k] > 0 && cnt(ym, k) >= g.eff[k];
}

/* Wörter-Verknüpfung */
function bookWords() { const b = state.book; return b.startWords + state.logs.reduce((s, l) => s + (l.w || 0), 0) + Object.values(b.entries).reduce((s, v) => s + v, 0); }
function closeModal() { $('#modal').classList.remove('open'); }
/* Serien */
function streaks() {
  const t = getBerlinDate().ds; let run = 0, best = 0;
  for (const d = new Date('2026-11-01T12:00:00'), e = new Date(t + 'T12:00:00'); d <= e; d.setDate(d.getDate() + 1)) {
    const ds = d.toISOString().slice(0, 10);
    if (state.dayStatus[ds] === 'sick') continue;
    if (dayHit(ds)) run++; else if (!(state.freeDays[ds] || ds === t)) run = 0;
    best = Math.max(best, run);
  }
  return { cur: run, best };
}

/* Motivation */
function capLeft(ym, ds) {
  const [y, m] = ym.split('-').map(Number), n = new Date(y, m, 0).getDate(); let r = 0, days = 0;
  for (let d = Number(ds.slice(8)); d <= n; d++) {
    const s = `${ym}-${pad(d)}`; if (state.dayStatus[s] === 'sick') continue;
    days++; const w = new Date(y, m - 1, d).getDay(); r += (w === 0 || w === 6 || state.freeDays[s]) ? 2 : 1;
  }
  return { days, cap: r };
}
function catStatus(ym, ds, c) {
  const { eff, daysInMonth } = getEffectiveTargets(ym, state), t = eff[c.id], n = cnt(ym, c.id), open = Math.max(0, t - n), { days, cap } = capLeft(ym, ds);
  const rt = esc(rw(ym, c.id).text) || 'noch keine Belohnung festgelegt'; let lvl, hint;
  if (t === 0) { lvl = 'none'; hint = 'kein Ziel diesen Monat.'; }
  else if (open === 0) { lvl = 'done'; hint = 'Ziel erreicht – ' + (rw(ym, c.id).got ? 'Belohnung eingelöst.' : 'Belohnung wartet!'); }
  else if (open > cap) { lvl = 'impossible'; hint = 'rechnerisch nicht mehr erreichbar – hol trotzdem so viel wie möglich raus.'; }
  else if (cap - open <= 1) { lvl = 'critical'; hint = 'jede Gelegenheit zählt – heute unbedingt!'; }
  else if (n < Math.ceil(t * (Number(ds.slice(8)) - 1) / daysInMonth)) { lvl = 'behind'; hint = `du hinkst hinterher. Heute ${c.name} machen, dann bist du wieder in Zielreichweite.`; }
  else { lvl = 'ok'; hint = 'im Plan.'; }
  const txt = (lvl === 'done' || lvl === 'none') ? `${c.icon} ${c.name}: ${hint}` : `${c.icon} ${c.name}: noch ${fmt(open)}×${durTxt(ym, c)} in ${days} Tagen – ${hint}`;
  return { lvl, txt: `${txt} 🎁 ${rt}` };
}
function motivHtml(a) {
  const L = CATS.map(c => ({ c, ...catStatus(a.ym, a.ds, c) })).sort((x, y) => ORD.indexOf(x.lvl) - ORD.indexOf(y.lvl));
  const urg = L.filter(x => ['impossible', 'critical', 'behind'].includes(x.lvl)).slice(0, 3), ms = monthStats(a.ym);
  return `<div class="card"><b>🔥 Fokus</b>${urg.length ? urg.map(x => `<div class="mot">${LV[x.lvl]} ${x.txt}</div>`).join('') : '<div class="mot">🟢 Alles im Plan – weiter so!</div>'}
    <details style="margin-top:6px"><summary style="font-size:.8rem;color:var(--muted)">Alle Kategorien</summary>${L.map(x => `<div class="mot">${LV[x.lvl]} ${x.txt}</div>`).join('')}</details>
    <div class="mot">🏆 Gesamtziel (${ms.pct} % aller Einheiten): 🎁 ${esc(rw(a.ym, 'total').text) || 'noch keine Belohnung festgelegt'}</div></div>`;
}
function reportBanner() {
  const un = Object.keys(state.reports).sort().filter(k => !state.seen[k]).pop(); if (!un) return '';
  return `<div class="card"><b>📋 Monatsbilanz ${lbl(un)}: ${state.reports[un].pct} %</b><button class="btn" style="margin-top:8px" onclick="openHist('${un}')">Bericht ansehen</button></div>`;
}
function openHist(k) { state.seen[k] = 1; histOpen = k; tab = 'hist'; document.querySelectorAll('nav button').forEach((b, i) => b.classList.toggle('active', i === 6)); save(); }

/* Buch */
function vBook() {
  const b = state.book, w = bookWords(), goal = b.totalPages * b.wpp, p = Math.min(100, w / goal * 100), by = {};
  state.logs.forEach(l => { if (l.w) by[l.date] = (by[l.date] || 0) + l.w; });
  const last = Object.keys(by).sort().slice(-7).reverse();
  return `<div class="card"><b>📖 Buchprojekt</b>
    <div style="font-size:1.6rem;font-weight:800;margin:6px 0">${w.toLocaleString('de-DE')} <span style="font-size:.85rem;color:var(--muted)">/ ${goal.toLocaleString('de-DE')} Wörter</span></div>
    <div class="prog-bg" style="height:10px"><div class="prog-fill" style="width:${p}%"></div></div>
    <div style="font-size:.8rem;color:var(--muted)">≈ ${(w / b.wpp).toFixed(1)} von ${b.totalPages} Seiten · ${p.toFixed(1)} %</div></div>
    <div class="card"><b>Letzte Schreibtage</b><div style="font-size:.76rem;color:var(--muted);margin-bottom:6px">Wörter trägst du beim Schreiben-Eintrag auf „Heute" ein.</div>
    ${last.map(d => `<div class="row" style="font-size:.82rem;margin:2px 0"><span>${d.split('-').reverse().join('.')}</span><b>${by[d]}</b></div>`).join('') || '<div style="font-size:.82rem;color:var(--muted)">Noch keine Wörter erfasst.</div>'}</div>
    <div class="card"><b>Einstellungen</b>
    <div class="row" style="margin-top:8px"><span>Seiten gesamt</span><span style="width:40%"><input type="number" value="${b.totalPages}" onchange="setBook('totalPages',this.value)"></span></div>
    <div class="row"><span>Wörter pro Seite</span><span style="width:40%"><input type="number" value="${b.wpp}" onchange="setBook('wpp',this.value)"></span></div>
    <div class="row"><span>Startwörter</span><span style="width:40%"><input type="number" value="${b.startWords}" onchange="setBook('startWords',this.value)"></span></div></div>`;
}

/* Ziele + Belohnungen eintragen */
function setT(cat, v) { if (!canEditGoals(selMonth)) return; state.customTargets[selMonth] = state.customTargets[selMonth] || {}; const n = parseInt(v); if (n >= 0) state.customTargets[selMonth][cat] = n; save(); }
function setMW(v) { if (!canEditGoals(selMonth)) return; const n = parseFloat(String(v).replace(',', '.')); if (n > 0) state.customWeights[selMonth] = n; save(); }
function clearTest() {
  if (!confirm('Alle Einträge von November 2026 wirklich löschen?')) return;
  const T = '2026-11'; state.logs = state.logs.filter(l => !l.date.startsWith(T));
  [state.weights, state.freeDays, state.dayStatus, state.book.entries].forEach(o => Object.keys(o).forEach(k => k.startsWith(T) && delete o[k]));
  delete state.rew[T]; delete state.reports[T]; save();
}
/* Kalender: nur heute/gestern */
function cycleDay(ds) {
  if (ds !== getBerlinDate().ds && ds !== getBerlinDate(-1).ds) return;
  if (state.dayStatus[ds] === 'sick') delete state.dayStatus[ds];
  else if (state.freeDays[ds]) { delete state.freeDays[ds]; state.dayStatus[ds] = 'sick'; }
  else state.freeDays[ds] = true;
  save();
}

/* Belohnungen-Übersicht */
function vRewards() {
  const ym = selMonth, ks = [...CATS.map(c => ({ k: c.id, n: c.icon + ' ' + c.name })), { k: 'weight', n: '⚖️ Zielgewicht' }, { k: 'total', n: '🏆 Gesamtziel (alles 100 %)' }];
  return `<div class="card">${monthSel(ym, 'setSel')}</div>` + ks.map(x => {
    const r = rw(ym, x.k), u = unlocked(ym, x.k);
    return `<div class="card"><div class="row" style="margin:0"><b>${x.n}</b><span class="badge ${u ? 'b-ok' : 'b-warn'}">${r.got ? 'eingelöst ✓' : u ? 'freigeschaltet' : 'gesperrt'}</span></div>
      <div style="font-size:.88rem;margin:6px 0">🎁 ${esc(r.text) || '<i style="color:var(--muted)">nichts hinterlegt – im Tab „Ziele" eintragen</i>'}</div>
      ${u && r.text ? `<button class="btn ${r.got ? 'btn-sec' : ''}" onclick="claim('${ym}','${x.k}')">${r.got ? 'Rückgängig' : 'Jetzt einlösen'}</button>` : ''}</div>`;
  }).join('');
}

/* Monatsberichte */
function makeReport(ym) {
  CATS = state.cats.filter(c => active(c, ym));
  const { eff, targetWeight: tw } = getEffectiveTargets(ym, state), ms = monthStats(ym), w = weightOf(ym), [y, m] = ym.split('-').map(Number), dim = new Date(y, m, 0).getDate();
  const cats = CATS.map(c => {
    const L = state.logs.filter(l => l.date.startsWith(ym) && l.cat === c.id), n = cnt(ym, c.id), t = eff[c.id]; let rec = '';
    if (t > 0 && n < t) {
      const we = L.filter(l => { const g = new Date(l.date + 'T12:00:00').getDay(); return g === 0 || g === 6; }).length, early = L.filter(l => Number(l.date.slice(8)) <= Math.ceil(dim / 2)).length;
      if (n === 0) rec = 'kein einziges Mal erledigt – plane feste Tage ein oder prüfe, ob das Ziel realistisch ist.';
      else if (L.length >= 1 && we / L.length > 0.6) rec = 'fast nur am Wochenende erledigt – plane feste Werktage ein.';
      else if (L.length >= 1 && early / L.length < 0.35) rec = 'zu spät im Monat gestartet – plane schon in der ersten Hälfte mehr ein.';
      else if (n / t < 0.7) rec = `Ziel war zu hoch – setze es auf ca. ${Math.max(1, Math.round(n * 1.2))}.`;
      else rec = 'knapp verfehlt – gleiche Zahl nochmal, aber Rückstand schon zur Monatsmitte ausgleichen.';
    }
    return { name: c.name, icon: c.icon, n, t, rec, hrs: L.reduce((s, l) => s + (l.m || 0), 0) / 60 };
  });
  const rew = ['total', 'weight', ...CATS.map(c => c.id)].map(k => ({ k, text: rw(ym, k).text, ok: unlocked(ym, k) })).filter(r => r.text);
  state.reports[ym] = { pct: ms.pct, all: ms.all, cats, w, tw, rew, words: state.logs.filter(l => l.date.startsWith(ym)).reduce((s, l) => s + (l.w || 0), 0), streak: streaks().best, hrs: cats.reduce((s, x) => s + x.hrs, 0) };
}
function checkReports() {
  const cut = getBerlinDate(-1).ym; let ch = false;
  allMonths().forEach(ym => { if (ym >= '2026-12' && ym < cut && !state.reports[ym]) { makeReport(ym); ch = true; } });
  if (ch) localStorage.setItem(KEY, JSON.stringify(state));
}
function vHist() {
  const ks = Object.keys(state.reports).sort().reverse();
  if (!ks.length) return '<div class="card">Noch keine Monatsberichte. Der Dezember-Bericht erscheint am 2. Januar.</div>';
  return ks.map(k => {
    const r = state.reports[k], miss = r.cats.filter(x => x.rec);
    return `<details class="card" ${histOpen === k ? 'open' : ''}><summary><b>${lbl(k)}</b> · ${r.pct} % ${r.all ? '✅' : '❌'}</summary>
      <div style="font-size:.82rem;margin:8px 0">⏱ ${r.hrs.toFixed(0)} Std. · ✍️ ${r.words} Wörter · 🔥 Rekord-Serie ${r.streak}<br>⚖️ ${r.w ? r.w.toFixed(1) + ' kg' : 'kein Gewicht'} / Ziel ${r.tw}${r.w && r.w > r.tw ? ` – ${(r.w - r.tw).toFixed(1)} kg drüber: Ernährung oder Zielgewicht prüfen.` : ''}</div>
      ${r.cats.map(x => `<div class="bar-row" style="margin:6px 0 0"><span class="bar-label">${x.icon} ${x.name}</span><div class="bar-track"><div class="bar-val" style="width:${x.t ? Math.min(100, x.n / x.t * 100) : 0}%"></div></div><span>${fmt(x.n)}/${x.t}</span></div>`).join('')}
      ${miss.length ? `<div style="margin-top:10px"><b>Verfehlt – Empfehlung</b>${miss.map(x => `<div class="mot">${x.icon} <b>${x.name}</b> (${fmt(x.n)}/${x.t}): ${x.rec}</div>`).join('')}</div>` : '<div class="mot">🎉 Alle Ziele erreicht!</div>'}
      ${r.rew.length ? `<div style="margin-top:10px"><b>Belohnungen</b>${r.rew.map(x => `<div class="mot">${x.ok ? (rw(k, x.k).got ? '✅' : '🎁') : '🔒'} ${esc(x.text)}</div>`).join('')}</div>` : ''}</details>`;
  }).join('');
}


/* ===== Runde 1 ===== */
const fmt = n => Number.isInteger(n) ? n : n.toFixed(1);
const nextYm = () => { const [y, m] = getBerlinDate().ym.split('-').map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`; };
function fix() {
  state.logs = state.logs || []; state.weights = state.weights || {}; state.freeDays = state.freeDays || {};
  state.dayStatus = state.dayStatus || {}; state.customTargets = state.customTargets || {};
  state.customWeights = state.customWeights || {}; state.rew = state.rew || {}; state.reports = state.reports || {}; state.seen = state.seen || {};
  state.book = Object.assign({ totalPages: 240, startWords: 13750, wpp: 250, entries: {} }, state.book || {});
  state.book.entries = state.book.entries || {};
  state.lastBackup = state.lastBackup || Date.now();
  if (!state.cats) state.cats = DEFCATS.map(c => ({ ...c }));
  state.customDur = state.customDur || {}; state.customBudget = state.customBudget || {};
  state.budget = Object.assign({ wdN: 120, wdM: 60, weN: 240, weM: 120 }, state.budget || {});
  state.logs.forEach(l => {
    if (l.m === undefined) { const c = state.cats.find(x => x.id === l.cat); l.m = !c ? 0 : c.kind === 'pc' ? (c.pcMin || 0) : (getMonthConfig(l.date.slice(0, 7), state).d[l.cat] || 30); }
  });
}
function cnt(ym, cat) {
  const c = state.cats.find(x => x.id === cat); if (!c) return 0;
  const L = state.logs.filter(l => l.cat === cat && l.date.startsWith(ym));
  if (c.kind === 'pc') return L.length;
  const d = getMonthConfig(ym, state).d[cat] || 30;
  return Math.round(L.reduce((s, l) => s + (l.m || 0), 0) / d * 100) / 100;
}
const minsOn = ds => state.logs.reduce((s, l) => l.date === ds ? s + (l.m || 0) : s, 0);
const minsOf = ym => state.logs.reduce((s, l) => l.date.startsWith(ym) ? s + (l.m || 0) : s, 0);
const wminOf = ym => (state.logs.reduce((s, l) => l.date.startsWith(ym) && (state.cats.find(c => c.id === l.cat) || {}).wtime ? s + (l.m || 0) : s, 0) / 60).toFixed(1);
const getBudget = ym => ({ ...state.budget, ...(state.customBudget[ym] || {}) });
const isWE = ds => { const g = new Date(ds + 'T12:00:00').getDay(); return g === 0 || g === 6 || !!state.freeDays[ds]; };
const dayMin = ds => { const b = getBudget(ds.slice(0, 7)); return isWE(ds) ? b.weM : b.wdM; };
const dayNorm = ds => { const b = getBudget(ds.slice(0, 7)); return isWE(ds) ? b.weN : b.wdN; };
function dayHit(ds) { return minsOn(ds) >= dayMin(ds); }
function durTxt(ym, c) { return c.kind === 'min' ? ` à ${getMonthConfig(ym, state).d[c.id]} Min.` : ''; }
function monthSel(v, fn) {
  return `<select onchange="${fn}(this.value)">` + allMonths().map(k => `<option value="${k}" ${k === v ? 'selected' : ''}>${lbl(k)}</option>`).join('') + '</select>';
}
function monthStats(ym) {
  const { eff } = getEffectiveTargets(ym, state); let t = 0, d = 0, all = true;
  for (const c of state.cats) { const n = cnt(ym, c.id); t += eff[c.id]; d += Math.min(n, eff[c.id]); if (n < eff[c.id]) all = false; }
  return { pct: t ? Math.round(d / t * 100) : 0, all: all && t > 0, eff };
}
function loadInfo(ym) {
  const g = getEffectiveTargets(ym, state), cfg = getMonthConfig(ym, state), B = getBudget(ym), [y, m] = ym.split('-').map(Number); let need = 0, cap = 0;
  for (const c of state.cats) if (active(c, ym)) need += g.eff[c.id] * (c.kind === 'pc' ? (c.pcMin || 0) : (cfg.d[c.id] || 0));
  for (let d = 1; d <= g.daysInMonth; d++) { const s = `${ym}-${pad(d)}`; if (state.dayStatus[s] === 'sick') continue; const w = new Date(y, m - 1, d).getDay(); cap += (w === 0 || w === 6 || state.freeDays[s]) ? B.weN : B.wdN; }
  const col = need > cap ? '#b91c1c' : need > cap * 0.85 ? '#b45309' : '#166534';
  return `<div style="font-size:.82rem;margin:6px 0;color:${col}"><b>⏱ Bedarf ${(need / 60).toFixed(0)} Std.</b> · Kapazität ${(cap / 60).toFixed(0)} Std. (ohne Film)${need > cap ? ' – der Plan passt nicht in deine Zeit!' : ''}</div>`;
}

/* Heute */
function renderHeader() {
  const a = activeDate(), [y, m, d] = a.ds.split('-');
  $('#hdrDate').textContent = `${useYesterday ? 'Gestern' : 'Heute'} · ${d}.${m}.${y}`;
  $('#dayToggle').textContent = useYesterday ? 'Gestern' : 'Heute';
  $('#dayToggle').classList.toggle('active', useYesterday);
  $('#freeBtn').classList.toggle('active', !!state.freeDays[a.ds]);
  const e = getEffectiveTargets(a.ym, state), lw = lastWeight(), s = streaks();
  $('#sprintBanner').innerHTML = `⏱ Heute <b>${minsOn(a.ds)}</b> Min. · Serie ab ${dayMin(a.ds)} · Richtwert ${dayNorm(a.ds)} · 🔥 Serie <b>${s.cur}</b> (Rekord ${s.best})<br>⚖️ Zielgewicht ${e.targetWeight} kg` +
    (lw ? ` · aktuell ${lw.toFixed(1)} kg (${lw - e.targetWeight > 0 ? '+' : ''}${(lw - e.targetWeight).toFixed(1)})` : '');
}
function addLog(cat) {
  const c = state.cats.find(x => x.id === cat);
  if (c.kind === 'pc') return doLog(cat, c.pcMin || 0, 0);
  const d = getMonthConfig(activeDate().ym, state).d[cat] || 30, ch = [...new Set([d, 10, 15, 20, 30, 45, 60, 90])].sort((x, y) => x - y);
  $('#modalContent').innerHTML = `<b>${c.icon} ${esc(c.name)} – wie lange?</b>${c.write ? '<input id="mw" type="number" inputmode="numeric" placeholder="Wörter (optional)" style="margin-top:10px">' : ''}
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0">${ch.map(m => `<button class="btn ${m === d ? '' : 'btn-sec'}" onclick="doLog('${cat}',${m})">${m} Min.</button>`).join('')}</div>
    <div class="row"><input id="mc" type="number" inputmode="numeric" placeholder="Andere Minuten"><button class="btn" style="width:80px" onclick="doLog('${cat}',parseInt($('#mc').value)||0)">OK</button></div>
    <button class="btn btn-sec" onclick="closeModal()">Abbrechen</button>`;
  $('#modal').classList.add('open');
}
function doLog(cat, m, w) {
  const c = state.cats.find(x => x.id === cat); if (!(m >= 0) || (m === 0 && c.kind !== 'pc')) return;
  if (w === undefined) { const e = $('#mw'); w = e ? parseInt(e.value) || 0 : 0; }
  state.logs.push({ id: Date.now() + Math.random(), date: activeDate().ds, cat, m, w }); closeModal(); save();
}
function vToday() {
  const a = activeDate(), { eff } = getEffectiveTargets(a.ym, state), cfg = getMonthConfig(a.ym, state);
  let h = reportBanner() + coachHtml(a) + motivHtml(a) + `<div class="card"><div class="row" style="margin:0"><b>⚖️ Gewicht (kg)</b><span style="width:42%"><input type="number" step="0.1" inputmode="decimal" placeholder="z. B. 102.4" value="${state.weights[a.ds] || ''}" onchange="setW(this.value)"></span></div></div><div class="grid">`;
  for (const c of CATS) {
    const n = cnt(a.ym, c.id), t = eff[c.id], tl = state.logs.filter(l => l.date === a.ds && l.cat === c.id), mins = tl.reduce((s, l) => s + (l.m || 0), 0);
    const done = t > 0 && n >= t, p = t ? Math.min(100, n / t * 100) : 0;
    const sub = c.kind === 'pc' ? (c.pcMin ? `1 Stück · ${c.pcMin} Min.` : '1 Stück') : `${cfg.d[c.id]} Min. pro Einheit`;
    h += `<div class="task-card ${done ? 'done' : ''}"><div class="task-top"><span class="task-icon">${c.icon}</span><button class="minus-btn" onclick="remLog('${c.id}')">−</button></div>
      <div class="task-title">${esc(c.name)}</div><div class="task-sub">${sub}${tl.length ? ` · heute ${c.kind === 'pc' ? tl.length + '×' : mins + ' Min.'}` : ''}</div>
      <div class="prog-bg"><div class="prog-fill" style="width:${p}%"></div></div>
      <div class="task-foot"><span>${fmt(n)}/${t}</span><button class="add-btn" onclick="addLog('${c.id}')">+</button></div></div>`;
  }
  return h + '</div>';
}

/* Ziele */
const canEd = () => canEditGoals(selMonth);
function setD(cat, v) { if (!canEd()) return; const n = parseInt(v); if (n > 0) { state.customDur[selMonth] = state.customDur[selMonth] || {}; state.customDur[selMonth][cat] = n; } save(); }
function setB(k, v) { if (!canEd()) return; const n = parseInt(v); if (n >= 0) state.customBudget[selMonth] = { ...(state.customBudget[selMonth] || {}), [k]: n }; save(); }
function addCat() {
  const n = $('#ncName').value.trim(); if (!n) return; const k = $('#ncKind').value, mn = parseInt($('#ncMin').value) || 0;
  state.cats.push({ id: 'c' + Date.now(), name: n, icon: $('#ncIcon').value.trim() || '⭐', kind: k, defCount: parseInt($('#ncCount').value) || 1, defMin: mn || 30, pcMin: k === 'pc' ? mn : undefined, from: nextYm() }); save();
}
function archCat(id) { const c = state.cats.find(x => x.id === id), cur = getBerlinDate().ym; if (c.from > cur) state.cats = state.cats.filter(x => x.id !== id); else c.to = cur; save(); }
function unarch(id) { delete state.cats.find(x => x.id === id).to; save(); }
function vGoals() {
  const ym = selMonth, cfg = getMonthConfig(ym, state), ed = canEd(), dis = ed ? '' : 'disabled', B = getBudget(ym), cur = getBerlinDate().ym;
  const ri = (k, ph) => `<input placeholder="🎁 ${ph}" value="${esc(rw(ym, k).text)}" onchange="setRew('${ym}','${k}',this.value)" style="margin-bottom:12px">`;
  const bi = (k, l) => `<div class="row" style="margin-bottom:4px"><span>${l}</span><span style="width:30%"><input type="number" min="0" ${dis} value="${B[k]}" onchange="setB('${k}',this.value)"></span></div>`;
  const opt = (arr, d) => arr.map(x => `<option ${x === d ? 'selected' : ''}>${x}</option>`).join('');
  return `<datalist id="durs">${[10, 15, 20, 25, 30, 45, 60, 90, 120, 180, 240, 300, 360].map(x => `<option value="${x}">`).join('')}</datalist>
    <div class="card">${monthSel(ym, 'setSel')}<div style="font-size:.76rem;color:var(--muted);margin:8px 0">${ed ? 'Ziele, Dauer und Zeitbudget sind bis zum 3. des Monats änderbar.' : '🔒 Gesperrt (nach dem 3. oder vergangener Monat). Belohnungen kannst du weiter ändern.'}</div>${loadInfo(ym)}
    <b>⏱ Zeitbudget (Min. pro Tag)</b><div style="height:6px"></div>${bi('wdN', 'Werktag normal')}${bi('wdM', 'Werktag Minimum (Serie)')}${bi('weN', 'Wochenende normal')}${bi('weM', 'Wochenende Minimum (Serie)')}
    <div class="row" style="margin-top:12px"><b>⚖️ Zielgewicht (kg)</b><span style="width:35%"><input type="number" step="0.1" ${dis} value="${cfg.w}" onchange="setMW(this.value)"></span></div>${ri('weight', 'Belohnung Zielgewicht')}
    <div style="font-size:.74rem;color:var(--muted);margin-bottom:6px">Pro Kategorie: Anzahl · Minuten pro Einheit</div>
    ${CATS.map(c => `<div class="row" style="margin-bottom:4px"><span>${c.icon} ${esc(c.name)}</span><span style="display:flex;gap:6px;width:50%"><input type="number" min="0" ${dis} value="${cfg.t[c.id]}" onchange="setT('${c.id}',this.value)">${c.kind === 'min' ? `<input type="number" list="durs" min="1" ${dis} value="${cfg.d[c.id]}" onchange="setD('${c.id}',this.value)">` : `<span style="width:100%;font-size:.72rem;color:var(--muted);align-self:center">Stück</span>`}</span></div>${ri(c.id, 'Belohnung ' + esc(c.name))}`).join('')}
    <b>🏆 Gesamtbelohnung (alles geschafft)</b><div style="height:6px"></div>${ri('total', 'Große Belohnung')}
    ${ed ? '<button class="btn btn-sec" onclick="resetMonth()">Auf Plan zurücksetzen</button>' : ''}</div>
    <div class="card"><b>🧩 Kategorien</b><div style="font-size:.74rem;color:var(--muted);margin:4px 0 8px">Neue Kategorien starten im Folgemonat, archivierte laufen bis Monatsende. Alte Einträge bleiben erhalten.</div>
    ${state.cats.filter(c => !c.to || c.to >= cur).map(c => `<div class="row" style="margin-bottom:6px"><span>${c.icon} ${esc(c.name)}${c.from > cur ? ' <span class="badge b-warn">ab ' + lbl(c.from) + '</span>' : ''}${c.to ? ' <span class="badge b-warn">endet ' + lbl(c.to) + '</span>' : ''}</span>${c.to ? `<button class="btn btn-sec" style="width:110px" onclick="unarch('${c.id}')">Behalten</button>` : `<button class="btn btn-sec" style="width:110px" onclick="archCat('${c.id}')">Archivieren</button>`}</div>`).join('')}
    <div style="margin-top:10px"><b>Neue Kategorie</b></div>
    <div class="row" style="margin-top:6px"><input id="ncName" placeholder="Name"><input id="ncIcon" placeholder="Icon" style="width:70px"></div>
    <div class="row"><select id="ncKind"><option value="min">Minuten-Einheit</option><option value="pc">Stück (z. B. Kapitel)</option></select><select id="ncCount">${opt([1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30], 10)}</select></div>
    <div class="row"><select id="ncMin">${opt([0, 10, 15, 20, 30, 45, 60], 30)}</select><span style="font-size:.74rem;color:var(--muted);width:100%">Minuten pro Einheit/Stück · Anzahl pro Monat</span></div>
    <button class="btn" onclick="addCat()">Kategorie hinzufügen</button></div>
    <div class="card"><b>💾 Backup</b><div style="font-size:.78rem;color:var(--muted);margin:4px 0 8px">Zuletzt: ${new Date(state.lastBackup).toLocaleDateString('de-DE')}</div>
    <button class="btn" onclick="exportData()">Exportieren</button><div style="height:8px"></div><input type="file" accept=".json" onchange="importData(this)"></div>
    <div class="card"><b>🧹 Testdaten</b><div style="font-size:.78rem;color:var(--muted);margin:4px 0 8px">Löscht alle Einträge aus Nov 2026 (Testmonat).</div><button class="btn btn-sec" onclick="clearTest()">Testdaten löschen</button></div>`;
}

function render() {
  if (!selMonth) selMonth = activeDate().ym;
  checkReports(); CATS = state.cats.filter(c => active(c, tab === 'today' ? activeDate().ym : selMonth)); renderHeader();
  $('#app').innerHTML = { today: vToday, book: vBook, goals: vGoals, month: vMonth, year: vYear, rewards: vRewards, hist: vHist }[tab]();
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
render();
