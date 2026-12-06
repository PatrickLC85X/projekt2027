

const KEY = 'projekt2027_v3';
let state = JSON.parse(localStorage.getItem(KEY) || 'null') || { logs:[], weights:{}, freeDays:{}, dayStatus:{}, customTargets:{}, customWeights:{}, rewards:{}, book:{totalPages:240,startWords:13750}, lastBackup:Date.now() };
let tab = 'today', useYesterday = false, selMonth = '', selYear = '2027', selYearCat = 'all', rewMonth = '';
function save() { state.lastOpen = Date.now(); localStorage.setItem(KEY, JSON.stringify(state)); render(); }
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
    h += miss.length ? miss.map(x => `<span class="badge b-warn" style="margin:2px">${adv.mode === 'live' ? fkDot(x.c) + ' ' : ''}${x.c.icon} ${x.c.name} ${x.n}/${x.e}</span>`).join('') : '<span class="badge b-ok">Alles im Plan 👍</span>';
  }
  if (Date.now() - state.lastBackup > 14 * 86400000) h += `<div style="font-size:.78rem;color:var(--warn);margin-top:6px">💾 Letztes Backup älter als 14 Tage – siehe Tab „Ziele".</div>`;
  return h + '</div>';
}

/* Buch */
function setBook(k, v) { const n = parseInt(v); if (n >= 0) state.book[k] = n; save(); }
/* Ziele */
function resetMonth() { delete state.customTargets[selMonth]; delete state.customWeights[selMonth]; delete state.customDur[selMonth]; delete state.customBudget[selMonth]; if (state.customWeekly) delete state.customWeekly[selMonth]; if (state.customKMins) delete state.customKMins[selMonth]; save(); }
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
  let h = reiseBanner(ym, true) + `<div class="card">${monthSel(ym, 'setSel')}<div style="font-size:.82rem;color:var(--muted);margin-top:8px">${monthStats(ym).pct} % erledigt · ${hrs.toFixed(1)} Std. (✍️ ${wminOf(ym)} Std. Schreiben/Korrektur) · ${g.sickDays} Krankheitstage · Frei ${Object.keys(state.offDays).filter(k => k.startsWith(ym)).length}/2 · Urlaub ${Object.keys(state.freeDays).filter(k => k.startsWith(ym) && state.freeDays[k]).length} · Ziel ${g.targetWeight} kg${weightOf(ym) ? ` · aktuell ${weightOf(ym).toFixed(1)} kg` : ''}</div></div><div class="card">`;
  for (const c of CATS) {
    const n = cnt(ym, c.id), t = g.eff[c.id], p = t ? Math.min(100, n / t * 100) : 0;
    h += `<div class="bar-row"><span class="bar-label">${c.icon} ${c.name}</span><div class="bar-track"><div class="bar-val" style="width:${p}%;${n >= t && t ? 'background:var(--accent)' : ''}"></div></div><span>${fmt(n)}/${t}</span></div>`;
  }
  h += `</div>${weightMonthCard(ym)}<div class="card"><b>Kalender</b><div style="font-size:.74rem;color:var(--muted);margin:2px 0 8px">Tippe einen Tag an, um die Art zu wählen (Urlaub/Frei auch im Voraus, Krank nur heute/gestern, Vergangenes gesperrt)</div><div class="cal">` + ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(x => `<div style="text-align:center;font-size:.7rem;color:var(--muted)">${x}</div>`).join('');
  const off = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  for (let i = 0; i < off; i++) h += '<div></div>';
  for (let d = 1; d <= g.daysInMonth; d++) {
    const ds = `${ym}-${pad(d)}`, dow = new Date(y, m - 1, d).getDay();
    const ty = dayType(ds), cls = ['cd', ty === 'wd' ? '' : ty, state.logs.some(l => l.date === ds) ? 'has' : '', ds === today ? 'today' : ''].join(' ');
    h += `<div class="${cls}" onclick="dayModal('${ds}')" title="${esc(dayLabel(ds))}">${d}</div>`;
  }
  return h + '</div><div class="leg"><span><i class="cd we"></i>Wochenende</span><span><i class="cd hol"></i>Feiertag</span><span><i class="cd vac"></i>Urlaub</span><span><i class="cd off"></i>Frei</span><span><i class="cd sick"></i>Krank</span></div></div>';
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
  h += `<div style="font-size:.82rem;color:var(--muted);margin-top:6px">Gesamt ${hrs.toFixed(0)} Std. in ${selYear}</div></div><div class="card"><b>⚖️ Gewicht</b>${weightYearChart(months)}<div style="margin-top:8px">`;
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
/* Frist für freie Änderung der Ziele: normal bis zum 3., Dezember 2026 einmalig bis zum 10. */
const goalDay = ym => ym === '2026-12' ? 10 : 3;
const canEditGoals = ym => { const t = getBerlinDate(); return ym > t.ym || (ym === t.ym && Number(t.ds.slice(8)) <= goalDay(ym)); };
const rw = (ym, k) => (state.rew[ym] || {})[k] || { text: '', got: false };
function claim(ym, k) { state.rew[ym] = state.rew[ym] || {}; state.rew[ym][k] = { ...rw(ym, k), got: !rw(ym, k).got }; save(); }
function unlocked(ym, k) {
  if (k === 'total') return monthStats(ym).all;
  const g = getEffectiveTargets(ym, state);
  if (k === 'weight') { const w = weightOf(ym); return !!w && w <= g.targetWeight; }
  return g.eff[k] > 0 && cnt(ym, k) >= g.eff[k] && !wkRedFor(ym, k);
}

/* Wörter-Verknüpfung */
function bookWords() { const b = state.book; return b.startWords + state.logs.reduce((s, l) => s + (l.w || 0), 0) + Object.values(b.entries).reduce((s, v) => s + v, 0); }
function closeModal() { $('#modal').classList.remove('open'); }
/* Serien */
function streaks() {
  const t = getBerlinDate().ds; let run = 0, best = 0;
  for (const d = new Date('2026-12-01T12:00:00'), e = new Date(t + 'T12:00:00'); d <= e; d.setDate(d.getDate() + 1)) {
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
    ${bookForecast()}${writeStats()}<div class="card"><b>Letzte Schreibtage</b><div style="font-size:.76rem;color:var(--muted);margin-bottom:6px">Wörter trägst du beim Schreiben-Eintrag auf „Heute" ein.</div>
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
  [state.weights, state.freeDays, state.dayStatus, state.offDays, state.book.entries].forEach(o => Object.keys(o).forEach(k => k.startsWith(T) && delete o[k]));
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
  CATS = state.cats.filter(c => active(c, ym) && !c.grp);
  const { eff, targetWeight: tw } = getEffectiveTargets(ym, state), ms = monthStats(ym), w = weightOf(ym), [y, m] = ym.split('-').map(Number), dim = new Date(y, m, 0).getDate();
  const cats = CATS.map(c => {
    const L = state.logs.filter(l => l.date.startsWith(ym) && (l.cat === c.id || (c.group && c.members.includes(l.cat)))), n = cnt(ym, c.id), t = eff[c.id]; let rec = '';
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
  state.reports[ym] = { reise: reiseStage(ym), over: ovEntries(ym).map(e => ({ n: e.name, l: e.l })).filter(x => x.l), pct: ms.pct, all: ms.all, cats, w, tw, rew, words: state.logs.filter(l => l.date.startsWith(ym)).reduce((s, l) => s + (l.w || 0), 0), streak: streaks().best, pts: Math.round(monthPts(ym)), hrs: cats.reduce((s, x) => s + x.hrs, 0) };
}
function checkReports() {
  const cut = getBerlinDate(-1).ym; let ch = false;
  allMonths().forEach(ym => { if (ym >= '2026-12' && ym < cut && !state.reports[ym]) { makeReport(ym); returnRewards(ym); ch = true; } });
  if (ch) localStorage.setItem(KEY, JSON.stringify(state));
}
function vHistBase() {
  const ks = Object.keys(state.reports).sort().reverse();
  if (!ks.length) return '<div class="card">Noch keine Monatsberichte. Der Dezember-Bericht erscheint am 2. Januar.</div>';
  return ks.map(k => {
    const r = state.reports[k], miss = r.cats.filter(x => x.rec);
    return `<details class="card" ${histOpen === k ? 'open' : ''}><summary><b>${lbl(k)}</b> · ${r.pct} % ${r.all ? '✅' : '❌'}</summary>
      <div style="font-size:.82rem;margin:8px 0">⏱ ${r.hrs.toFixed(0)} Std. · ⭐ ${r.pts || 0} Punkte · ✍️ ${r.words} Wörter · 🔥 Rekord-Serie ${r.streak}${r.reise ? ' · 🚀 Stufe ' + r.reise + ' ' + RN[r.reise - 1] : ''}${(r.over || []).length ? ' · ' + r.over.map(x => OV[x.l].i + ' ' + x.n).join(', ') : ''}<br>⚖️ ${r.w ? r.w.toFixed(1) + ' kg' : 'kein Gewicht'} / Ziel ${r.tw}${r.w && r.w > r.tw ? ` – ${(r.w - r.tw).toFixed(1)} kg drüber: Ernährung oder Zielgewicht prüfen.` : ''}</div>
      ${r.cats.map(x => `<div class="bar-row" style="margin:6px 0 0"><span class="bar-label">${x.icon} ${x.name}</span><div class="bar-track"><div class="bar-val" style="width:${x.t ? Math.min(100, x.n / x.t * 100) : 0}%"></div></div><span>${fmt(x.n)}/${x.t}</span></div>`).join('')}
      ${miss.length ? `<div style="margin-top:10px"><b>Verfehlt – Empfehlung</b>${miss.map(x => `<div class="mot">${x.icon} <b>${x.name}</b> (${fmt(x.n)}/${x.t}): ${x.rec}</div>`).join('')}</div>` : '<div class="mot">🎉 Alle Ziele erreicht!</div>'}
      ${r.rew.length ? `<div style="margin-top:10px"><b>Belohnungen</b>${r.rew.map(x => `<div class="mot">${x.ok ? (rw(k, x.k).got ? '✅' : '🎁') : '🔒'} ${esc(x.text)}</div>`).join('')}</div>` : ''}${aiBlock('month', k)}</details>`;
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
  ['zero', 'kcal'].forEach(id => { if (!state.cats.some(c => c.id === id)) { const d = DEFCATS.find(c => c.id === id); if (d) state.cats.push({ ...d }); } });
  state.adj = state.adj || {}; state.fokusTh = state.fokusTh || [1, 1.25, 1.6]; if (!state.mig7) { state.mig7 = 1; Object.keys(state.customDur || {}).forEach(ym => { if (state.customDur[ym]) delete state.customDur[ym].book; }); } state.planW = state.planW || {}; state.planSeen = state.planSeen || {}; state.fkLog = state.fkLog || {};
  { const bk = state.cats.find(c => c.id === 'bike'); if (bk && bk.name === 'Fahrrad') bk.name = 'Fahrrad / Spazieren';
    ['dumb', 'band'].forEach(id => { const c = state.cats.find(x => x.id === id); if (c) c.grp = 'kraft'; });
    ['heather', 'kraft'].forEach(id => { if (!state.cats.some(c => c.id === id)) { const d = DEFCATS.find(c => c.id === id); if (d) state.cats.push(JSON.parse(JSON.stringify(d))); } });
    if (!state.mig6) {
      state.mig6 = 1; state.wish = state.wish || []; state.prio = state.prio || {}; state.rew = state.rew || {}; const mem = ['dumb', 'band', 'heather'];
      Object.keys(state.customTargets).forEach(ym => mem.forEach(id => delete state.customTargets[ym][id]));
      Object.keys(state.rew).forEach(ym => ['dumb', 'band'].forEach(id => { const o = state.rew[ym][id]; if (o && o.text) state.wish.push({ id: 'w' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), text: o.text, size: o.size || 's' }); delete state.rew[ym][id]; }));
      Object.keys(state.prio).forEach(ym => { const p = state.prio[ym], m = x => mem.includes(x) ? 'kraft' : x; p.mine = (p.mine || ['', '']).map(m); p.app = [...new Set((p.app || []).map(m))]; if (p.mine[0] && p.mine[0] === p.mine[1]) p.mine[1] = ''; p.appInfo = (p.appInfo || []).filter(x => !mem.includes(x.id)); });
    } }
  state.customDur = state.customDur || {}; state.customBudget = state.customBudget || {}; state.customWeekly = state.customWeekly || {}; state.customKMins = state.customKMins || {}; state.overShown = state.overShown || {}; state.reise = state.reise || {}; state.reiseShown = state.reiseShown || {};
  { const mg = state.cats.find(c => c.id === 'manga'); if (mg && mg.kind === 'pc') { mg.kind = 'min'; delete mg.pcMin; } }
  state.offDays = state.offDays || {}; state.ai = Object.assign({ day: {}, week: {}, month: {}, year: {} }, state.ai || {}); state.aiSkip = state.aiSkip || {};
  state.prio = state.prio || {}; state.lastQ = state.lastQ || {}; state.wish = state.wish || [];
  state.budget = Object.assign({ wdN: 120, wdM: 60, weN: 240, weM: 120 }, state.budget || {});
  state.logs.forEach(l => {
    if (l.m === undefined) { const c = state.cats.find(x => x.id === l.cat); l.m = !c ? 0 : c.kind === 'pc' ? (c.pcMin || 0) : (getMonthConfig(l.date.slice(0, 7), state).d[l.cat] || 30); }
  });
}
function cnt(ym, cat) {
  const c = state.cats.find(x => x.id === cat); if (!c) return 0;
  if (c.group) { const kp = kraftParts(ym), raw = kp.parts.reduce((q, p) => q + p.done, 0); return kp.parts.some(p => p.done < p.min - 1e-9) && raw >= kp.T ? Math.max(0, kp.T - 1) : Math.round(raw * 100) / 100; }
  const L = state.logs.filter(l => l.cat === cat && l.date.startsWith(ym));
  if (c.kind === 'pc') return L.length;
  const d = getMonthConfig(ym, state).d[cat] || 30;
  return Math.round(L.reduce((s, l) => s + (l.m || 0), 0) / d * 100) / 100;
}
const minsOn = ds => state.logs.reduce((s, l) => l.date === ds ? s + (l.m || 0) : s, 0);
const minsOf = ym => state.logs.reduce((s, l) => l.date.startsWith(ym) ? s + (l.m || 0) : s, 0);
const wminOf = ym => (state.logs.reduce((s, l) => l.date.startsWith(ym) && (state.cats.find(c => c.id === l.cat) || {}).wtime ? s + (l.m || 0) : s, 0) / 60).toFixed(1);
const getBudget = ym => ({ ...state.budget, ...(state.customBudget[ym] || {}) });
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
  return { pct: t ? Math.round(d / t * 100) : 0, all: all && t > 0 && !wkAnyRed(ym), eff };
}
function loadInfo(ym) {
  const g = getEffectiveTargets(ym, state), cfg = getMonthConfig(ym, state), B = getBudget(ym), [y, m] = ym.split('-').map(Number); let need = 0, cap = 0;
  for (const c of state.cats) if (active(c, ym)) need += g.eff[c.id] * (c.kind === 'pc' ? (c.pcMin || 0) : (cfg.d[c.id] || 0));
  for (let d = 1; d <= g.daysInMonth; d++) { const s = `${ym}-${pad(d)}`; if (isSick(s) || isOff(s)) continue; cap += isWE(s) ? B.weN : B.wdN; }
  const col = need > cap ? 'var(--bad)' : need > cap * 0.85 ? 'var(--mid)' : 'var(--good)';
  return `<div style="font-size:.82rem;margin:6px 0;color:${col}"><b>⏱ Bedarf ${(need / 60).toFixed(0)} Std.</b> · Kapazität ${(cap / 60).toFixed(0)} Std. (ohne Film)${need > cap ? ' – der Plan passt nicht in deine Zeit!' : ''}</div>`;
}

/* Heute */
function renderHeader() {
  const a = activeDate(), [y, m, d] = a.ds.split('-');
  $('#hdrDate').textContent = `${useYesterday ? 'Gestern' : 'Heute'} · ${d}.${m}.${y} · ${dayLabel(a.ds)}`;
  $('#dayToggle').textContent = useYesterday ? 'Gestern' : 'Heute';
  $('#dayToggle').classList.toggle('active', useYesterday);
  { const ty = dayType(a.ds), fb = $('#freeBtn'); fb.textContent = ({ sick: '🤒 Krank', off: '😴 Frei', vac: '🏖️ Urlaub' })[ty] || '📅 Tag'; fb.classList.toggle('active', ['sick', 'off', 'vac'].includes(ty)); }
  const e = getEffectiveTargets(a.ym, state), lw = lastWeight(), s = streaks();
  $('#sprintBanner').innerHTML = `⏱ Heute <b>${minsOn(a.ds)}</b> Min. · ${(isSick(a.ds) || isOff(a.ds)) ? 'keine Pflicht, Serie bleibt' : `Serie ab ${dayMin(a.ds)} · Richtwert ${dayNorm(a.ds)}`} · 🔥 Serie <b>${s.cur}</b> (Rekord ${s.best})<br>⚖️ Zielgewicht ${e.targetWeight} kg` +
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
  const ym = selMonth, cfg = getMonthConfig(ym, state), ed = goalMode(ym) !== 'locked', dis = ed ? '' : 'disabled', B = getBudget(ym), cur = getBerlinDate().ym;
  const ri = (k, ph) => rewInput(ym, k, ph);
  const bi = (k, l) => `<div class="row" style="margin-bottom:4px"><span>${l}</span><span style="width:30%"><input type="number" min="0" ${dis} value="${B[k]}" onchange="setB('${k}',this.value)"></span></div>`;
  const opt = (arr, d) => arr.map(x => `<option ${x === d ? 'selected' : ''}>${x}</option>`).join('');
  return `<datalist id="durs">${[10, 15, 20, 25, 30, 45, 60, 90, 120, 180, 240, 300, 360].map(x => `<option value="${x}">`).join('')}</datalist>
    <div class="card">${monthSel(ym, 'setSel')}<div style="font-size:.76rem;color:var(--muted);margin:8px 0">${goalsHint(ym)}</div>${extraCard(ym)}${loadInfo(ym)}
    ${prioCard(ym)}<b>⏱ Zeitbudget (Min. pro Tag)</b><div style="height:6px"></div>${bi('wdN', 'Werktag normal')}${bi('wdM', 'Werktag Minimum (Serie)')}${bi('weN', 'Wochenende normal')}${bi('weM', 'Wochenende Minimum (Serie)')}
    <div class="row" style="margin-top:12px"><b>⚖️ Zielgewicht (kg)</b><span style="width:35%"><input type="number" step="0.1" ${dis} value="${cfg.w}" onchange="setMW(this.value)"></span></div>${ri('weight', 'Belohnung Zielgewicht')}
    <div style="font-size:.74rem;color:var(--muted);margin-bottom:6px">Pro Kategorie: Anzahl · Minuten pro Einheit</div>
    ${CATS.map(c => `<div class="row" style="margin-bottom:4px"><span>${c.icon} ${esc(c.name)}</span><span style="display:flex;gap:6px;width:50%"><input type="number" min="0" ${dis} value="${cfg.t[c.id]}" onchange="setT('${c.id}',this.value)">${c.kind === 'min' && !c.group ? `<input type="number" list="durs" min="1" ${dis} value="${cfg.d[c.id]}" onchange="setD('${c.id}',this.value)">` : `<span style="width:100%;font-size:.72rem;color:var(--muted);align-self:center">${c.group ? 'Punkte à 10 Min.' : c.day ? 'Tage' : 'Stück'}</span>`}</span></div>${ri(c.id, 'Belohnung ' + esc(c.name))}${c.group ? kraftDurRow(ym) : ''}`).join('')}
    <b>🏆 Gesamtbelohnung (alles geschafft)</b><div style="height:6px"></div>${ri('total', 'Große Belohnung')}
    ${goalMode(ym) === 'full' ? '<button class="btn btn-sec" onclick="resetMonth()">Auf Plan zurücksetzen</button>' : ''}</div>
    ${wishCard()}
    ${weekGoalsCard()}${overInfoCard()}${fokusCard()}
    ${aiSettingsCard()}
    <div class="card"><b>🧩 Kategorien</b><div style="font-size:.74rem;color:var(--muted);margin:4px 0 8px">Neue Kategorien starten im Folgemonat, archivierte laufen bis Monatsende. Alte Einträge bleiben erhalten.</div>
    ${state.cats.filter(c => !c.to || c.to >= cur).map(c => `<div class="row" style="margin-bottom:6px"><span>${c.icon} ${esc(c.name)}${c.from > cur ? ' <span class="badge b-warn">ab ' + lbl(c.from) + '</span>' : ''}${c.to ? ' <span class="badge b-warn">endet ' + lbl(c.to) + '</span>' : ''}</span>${c.to ? `<button class="btn btn-sec" style="width:110px" onclick="unarch('${c.id}')">Behalten</button>` : `<button class="btn btn-sec" style="width:110px" onclick="archCat('${c.id}')">Archivieren</button>`}</div>`).join('')}
    <div style="margin-top:10px"><b>Neue Kategorie</b></div>
    <div class="row" style="margin-top:6px"><input id="ncName" placeholder="Name"><input id="ncIcon" placeholder="Icon" style="width:70px"></div>
    <div class="row"><select id="ncKind"><option value="min">Minuten-Einheit</option><option value="pc">Stück (z. B. Kapitel)</option></select><select id="ncCount">${opt([1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30], 10)}</select></div>
    <div class="row"><select id="ncMin">${opt([0, 10, 15, 20, 30, 45, 60], 30)}</select><span style="font-size:.74rem;color:var(--muted);width:100%">Minuten pro Einheit/Stück · Anzahl pro Monat</span></div>
    <button class="btn" onclick="addCat()">Kategorie hinzufügen</button></div>
    <div class="card"><b>💾 Backup</b><div style="font-size:.78rem;color:var(--muted);margin:4px 0 8px">Zuletzt: ${new Date(state.lastBackup).toLocaleDateString('de-DE')}</div>
    <button class="btn" onclick="shareBackup()">Backup teilen / speichern</button><div style="height:8px"></div><button class="btn btn-sec" onclick="exportData()">Als Datei herunterladen</button><div style="height:8px"></div><input type="file" accept=".json" onchange="importData(this)"></div>`;
}


/* ===== Runde 2: Punkte, Ränge, Prios, Tagesvorschlag, Schreibstatistik, Sprüche ===== */
const PTS_MIN = 5, MS = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365];
const TITLES = ['Rookie', 'Starter', 'Challenger', 'Kämpfer', 'Veteran', 'Elite', 'Champion', 'Titan', 'Legende', 'Meister', 'Großmeister', 'Held der Road to Glory'];
const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII'];
const isFilm = c => c.kind === 'pc' && !(c.pcMin > 0);
const isWrite = c => !!c.wtime;
const persist = () => localStorage.setItem(KEY, JSON.stringify(state));
const dBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
const addDays = (ds, n) => { const d = new Date(ds + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const prevYm = ym => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`; };

/* ---- Ränge: Schwellen aus deinem Basisplan (ca. 1 Stufe pro Woche bei 100 %) ---- */
function planPtsMonth(ym) {
  const b = PLAN[ym] || PLAN['2027-12']; let p = 0;
  for (const c of DEFCATS) {
    if (c.from && c.from > ym) continue; if (c.day) { p += (b.t[c.id] ?? c.defCount ?? 0) * 6; continue; } if (isFilm(c)) continue;
    const t = b.t[c.id] ?? c.defCount ?? 0, d = c.kind === 'pc' ? c.pcMin : (baseDur(c.id, ym) ?? c.defMin ?? 30);
    p += t * d / PTS_MIN * (isWrite(c) ? 2 : 1);
  }
  return p * 1.08 + 60;
}
function buildLv() {
  const T = [0], N = TITLES.length * ROM.length; let cum = 0; const d = new Date('2026-12-01T12:00:00');
  while (T.length < N) {
    const ym = d.toISOString().slice(0, 7), dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    cum += planPtsMonth(ym) / dim * 7 * 0.9; T.push(Math.round(cum)); d.setDate(d.getDate() + 7);
  }
  return T;
}
const LV_T = buildLv();
const levelOf = p => { let i = 0; while (i + 1 < LV_T.length && p >= LV_T[i + 1]) i++; return i; };
const lvName = i => `${TITLES[Math.floor(i / ROM.length)]} ${ROM[i % ROM.length]}`;

/* ---- Prios ---- */
const isPrio = (ym, c) => { if (isWrite(c)) return true; const p = state.prio[ym]; const id = c.grp || c.id; return !!p && (p.mine.includes(id) || p.app.includes(id)); };
function lastPrio(id, before) {
  let r = '';
  for (const ym of Object.keys(state.prio)) { const p = state.prio[ym]; if (ym < before && (p.mine.includes(id) || p.app.includes(id)) && ym > r) r = ym; }
  return r;
}
function ensureApp(ym) {
  const p = state.prio[ym] = state.prio[ym] || { mine: ['', ''], app: [], appInfo: [], frozen: false };
  if (p.frozen) return p;
  const cur = getBerlinDate(), pv = prevYm(ym);
  if (ym > cur.ym) return p;
  let app = [], info = [];
  if (pv >= '2026-12') {
    const g = getEffectiveTargets(pv, state), cfg = getMonthConfig(pv, state);
    const cand = state.cats.filter(c => active(c, pv) && active(c, ym) && !isWrite(c) && !isFilm(c) && !p.mine.includes(c.id) && g.eff[c.id] > 0).map(c => {
      const n = cnt(pv, c.id), t = g.eff[c.id];
      return { id: c.id, pct: Math.round(n / t * 10000) / 10000, miss: t - n, unit: c.kind === 'pc' ? c.pcMin : cfg.d[c.id], last: lastPrio(c.id, ym) };
    });
    cand.sort((a, b) => a.pct - b.pct || b.miss - a.miss || b.unit - a.unit || (a.last < b.last ? -1 : a.last > b.last ? 1 : 0));
    app = cand.slice(0, 2).map(x => x.id); info = cand.slice(0, 2).map(x => ({ id: x.id, pct: Math.round(x.pct * 100) }));
  }
  p.app = app; p.appInfo = info;
  if (cur.ds >= ym + '-02' || ym < cur.ym) { p.frozen = true; persist(); }
  return p;
}
function setPrio(ym, i, v) {
  if (!canEditGoals(ym)) return;
  const p = state.prio[ym] = state.prio[ym] || { mine: ['', ''], app: [], appInfo: [], frozen: false };
  p.mine[i] = v || ''; save();
}
function prioCard(ym) {
  const cur = getBerlinDate().ym; if (ym <= cur) ensureApp(ym);
  const p = state.prio[ym] || { mine: ['', ''], app: [], appInfo: [] }, ed = canEditGoals(ym);
  const el = state.cats.filter(c => active(c, ym) && !isWrite(c) && !isFilm(c)), nm = id => { const c = state.cats.find(x => x.id === id); return c ? c.icon + ' ' + esc(c.name) : id; };
  const sel = i => `<select ${ed ? '' : 'disabled'} onchange="setPrio('${ym}',${i},this.value)" style="margin-bottom:6px"><option value="">– Prio ${i + 1} wählen –</option>${el.map(c => `<option value="${c.id}" ${p.mine[i] === c.id ? 'selected' : ''} ${(p.app.includes(c.id) || p.mine[1 - i] === c.id) ? 'disabled' : ''}>${c.icon} ${esc(c.name)}</option>`).join('')}</select>`;
  const appTxt = ym > cur ? 'wählt die App am 1. des Monats' : p.app.length ? p.appInfo.map(x => `${nm(x.id)} (Vormonat ${x.pct} %)`).join(' · ') : (prevYm(ym) < '2026-12' ? 'keine – im ersten Monat gibt es keinen Vormonat' : 'keine passende Kategorie');
  return `<div class="card" style="background:var(--soft)"><b>⭐ Prios (zählen doppelt)</b><div style="font-size:.74rem;color:var(--muted);margin:4px 0 8px">Schreiben und Korrektur sind immer Prio. Dazu wählst du 2 (bis zum 3.), die App wählt 2 nach deinem schwächsten Vormonat.</div>${sel(0)}${sel(1)}<div style="font-size:.8rem;margin-top:4px">🤖 App-Prios: ${appTxt}</div></div>`;
}

/* ---- Punkte ---- */
function logPts(l) {
  const c = state.cats.find(x => x.id === l.cat); if (!c) return 0; if (c.day) return 6; if (isFilm(c)) return 0;
  return (l.m || 0) / PTS_MIN * (isPrio(l.date.slice(0, 7), c) ? 2 : 1);
}
const ptsOn = ds => state.logs.reduce((s, l) => l.date === ds ? s + logPts(l) : s, 0) + (state.weights[ds] ? 2 : 0);
const monthPts = ym => state.logs.reduce((s, l) => l.date.startsWith(ym) ? s + logPts(l) : s, 0) + Object.keys(state.weights).filter(d => d.startsWith(ym)).length * 2 + wkPtsMonth(ym) + ovPtsMonth(ym);
const totalPts = () => state.logs.reduce((s, l) => s + logPts(l), 0) + Object.keys(state.weights).length * 2 + wkPtsTotal() + ovPtsTotal();

/* ---- Sprüche, Toast, Konfetti ---- */
const themeOf = c => !c ? 'general' : c.id.startsWith('w_') ? 'write' : ({ bike: 'bike', row: 'row', dumb: 'dumb', band: 'band', corr: 'corr', book: 'book', manga: 'manga', movie: 'movie', clean: 'clean' })[c.id] || 'general';
function pickQ(th) {
  const a = Q[th] || Q.general, k = 'q_' + th; let i = Math.floor(Math.random() * a.length);
  if (a.length > 1 && i === state.lastQ[k]) i = (i + 1) % a.length;
  state.lastQ[k] = i; return a[i];
}
let toastT;
function toast(t) {
  let e = $('#toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.className = 'toast'; document.body.appendChild(e); }
  e.textContent = t; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 3800);
}
function confetti(big) {
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let cv = $('#fx'); if (!cv) { cv = document.createElement('canvas'); cv.id = 'fx'; document.body.appendChild(cv); }
  const W = cv.width = innerWidth, H = cv.height = innerHeight, x = cv.getContext('2d'), cols = ['#fbbf24', '#2563eb', '#10b981', '#ef4444', '#a855f7', '#f97316'];
  const P = Array.from({ length: big ? 170 : 90 }, () => ({ x: Math.random() * W, y: -20 - Math.random() * H * .5, vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 4, s: 5 + Math.random() * 6, c: cols[Math.random() * cols.length | 0], r: Math.random() * 6 }));
  const t0 = performance.now();
  (function f(t) {
    x.clearRect(0, 0, W, H);
    P.forEach(p => { p.x += p.vx; p.y += p.vy; p.r += .15; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .6); x.restore(); });
    if (t - t0 < 2600) requestAnimationFrame(f); else x.clearRect(0, 0, W, H);
  })(t0);
}
function showFx(lines, conf) {
  $('#modalContent').innerHTML = `<div style="text-align:center">${lines.map(l => `<div style="font-size:1.1rem;font-weight:800;margin:8px 0 2px">${esc(l.h)}</div><div class="quote">${esc(l.q)}</div>`).join('')}<button class="btn" onclick="closeModal()">Weiter</button></div>`;
  $('#modal').classList.add('open');
  if (conf) confetti(conf > 1);
}
function openQuote() {
  const now = Date.now(), last = state.lastOpen || 0; state.lastOpen = now;
  if (now - last <= 3600000) { persist(); return; }
  const a = getBerlinDate(); ensureApp(a.ym);
  const cs = state.cats.filter(c => active(c, a.ym)).map(c => ({ c, ...catStatus(a.ym, a.ds, c) })).filter(x => ['impossible', 'critical', 'behind'].includes(x.lvl)).sort((x, y) => ORD.indexOf(x.lvl) - ORD.indexOf(y.lvl));
  const s = streaks().cur; let h, q;
  if (cs.length) { h = `${cs[0].c.icon} ${cs[0].c.name} wartet auf dich`; q = pickQ(themeOf(cs[0].c)); }
  else if (s >= 3) { h = `🔥 ${s} Tage in Folge`; q = pickQ('streak'); }
  else { h = '💬 Dein Impuls für heute'; q = pickQ('general'); }
  persist(); showFx([{ h, q }], 0);
}
function initFx() {
  document.addEventListener('visibilitychange', () => { if (document.hidden) { state.lastOpen = Date.now(); persist(); } else openQuote(); });
}

/* ---- Eintragen mit Effekten ---- */
function doLog(cat, m, w) {
  const c = state.cats.find(x => x.id === cat); if (!(m >= 0) || (m === 0 && c.kind !== 'pc')) return;
  if (c.day && state.logs.some(l => l.date === activeDate().ds && l.cat === cat)) { toast('Für diesen Tag schon eingetragen ✔'); return; }
  if (w === undefined) { const e = $('#mw'); w = e ? parseInt(e.value) || 0 : 0; }
  const ds = activeDate().ds, ym = ds.slice(0, 7); ensureApp(ym);
  const gc = c.grp ? state.cats.find(x => x.id === c.grp) : c, gid = gc.id; const p0 = totalPts(), l0 = levelOf(p0), n0 = cnt(ym, gid), all0 = monthStats(ym).all, s0 = streaks().cur;
  state.logs.push({ id: Date.now() + Math.random(), date: ds, cat, m, w }); closeModal();
  const p1 = totalPts(), l1 = levelOf(p1), t = getEffectiveTargets(ym, state).eff[gid], ev = [], rwt = k => rw(ym, k).text ? ' 🎁 ' + rw(ym, k).text : '';
  let conf = 0;
  if (t > 0 && n0 < t && cnt(ym, gid) >= t) { ev.push({ h: `🎉 ${gc.name}: Monatsziel erreicht!`, q: pickQ('done') + rwt(gid) }); conf = 1; }
  if (!all0 && monthStats(ym).all) { ev.push({ h: '🏆 ALLE Monatsziele geschafft!', q: pickQ('total') + rwt('total') }); conf = 2; }
  if (l1 > l0) { ev.push({ h: `🏅 Neuer Rang: ${lvName(l1)}`, q: pickQ('rank') }); conf = 2; }
  const s1 = streaks().cur; if (s1 > s0 && MS.includes(s1)) { ev.push({ h: `🔥 ${s1} Tage in Folge!`, q: pickQ('streak') }); conf = Math.max(conf, 1); }
  const tmsg = (p1 - p0 > 0 ? `+${Math.round(p1 - p0)} Punkte · ` : '') + pickQ(themeOf(c));
  save();
  if (ev.length) showFx(ev, conf); else toast(tmsg);
}
function setW(v) {
  const n = parseFloat(String(v).replace(',', '.')); const { ds } = activeDate();
  if (n > 0) { const had = !!state.weights[ds]; state.weights[ds] = n; save(); if (!had) toast('+2 Punkte · ' + pickQ('weight')); } else { delete state.weights[ds]; save(); }
}

/* ---- Tagesvorschlag ---- */
const lDays = () => new Set(state.logs.filter(l => l.m > 0 && l.date >= '2026-12-01').map(l => l.date)).size;
function catType(c) {
  if (c.id === 'w_we') return 'we'; if (c.id === 'w_day' || c.id === 'w_short') return 'wd'; if (c.id === 'corr') return 'any'; if (c.dtype) return c.dtype;
  if (lDays() >= 10) {
    const L = state.logs.filter(l => l.cat === c.id && l.date >= '2026-12-01');
    if (L.length >= 6) { const we = L.filter(l => isWE(l.date)).length / L.length; if (we > .75) return 'we'; if (we < .15) return 'wd'; }
  }
  return 'any';
}
function dayPlan(ds) {
  if (isSick(ds) || isOff(ds)) return { plan: [], extra: [], sum: 0, norm: 0, min: 0, off: true };
  const ym = ds.slice(0, 7), cfg = getMonthConfig(ym, state), g = getEffectiveTargets(ym, state), dn = Number(ds.slice(8)), days = [], items = [];
  for (let d = 1; d <= g.daysInMonth; d++) { const s = `${ym}-${pad(d)}`; if (isSick(s) || isOff(s)) continue; days.push({ d, s, we: isWE(s), cap: dayNorm(s) }); }
  for (const { c, t, unit } of planEntries(ym, cfg, g)) {
    const ty = catType(c);
    let el = days.filter(x => ty === 'any' || (ty === 'we' ? x.we : !x.we));
    if (!el.some(x => x.s === ds)) { if (el.some(x => x.d >= dn) || ['w_short', 'w_day', 'w_we'].includes(c.id)) continue; el = days; }
    if (!el.some(x => x.s === ds)) continue;
    const capAll = el.reduce((s, x) => s + x.cap, 0), capTo = el.filter(x => x.d <= dn).reduce((s, x) => s + x.cap, 0); if (!capAll) continue;
    const before = state.logs.filter(l => l.cat === c.id && l.date.startsWith(ym) && l.date < ds).reduce((s, l) => s + (l.m || 0), 0);
    const total = t * unit, deficit = Math.min(total, total * capTo / capAll) - before;
    if (deficit < unit * .5) continue;
    const mu = maxUnits(c, ds, unit), units = Math.max(1, Math.min(Math.round(deficit / unit), Math.max(1, Math.floor(mu + 1e-9))));
    const kp = c.grp ? kraftParts(ym) : null, pp = kp ? kp.parts.find(x => x.c.id === c.id) : null;
    items.push({ c, unit, units, min: units * unit, ratio: deficit / total, prio: isPrio(ym, c) ? 1 : 0, mn: pp && pp.done < pp.min ? 1 : 0 });
  }
  items.sort((a, b) => (!!b.c.write - !!a.c.write) || (isWrite(b.c) - isWrite(a.c)) || (b.prio - a.prio) || ((b.mn || 0) - (a.mn || 0)) || (b.ratio - a.ratio));
  const norm = dayNorm(ds), plan = [], extra = []; let rest = norm, sum = 0;
  for (const it of items) {
    const u = !plan.length ? Math.max(1, Math.min(it.units, Math.floor(norm / it.unit))) : Math.min(it.units, Math.floor(rest / it.unit));
    if (u >= 1) { plan.push({ ...it, units: u, min: u * it.unit }); rest -= u * it.unit; sum += u * it.unit; if (u < it.units) extra.push({ ...it, units: it.units - u, min: (it.units - u) * it.unit }); }
    else extra.push(it);
  }
  return { plan, extra, sum, norm, min: dayMin(ds) };
}
function avgMins() {
  const t = getBerlinDate().ds, w = [], e = [];
  for (let i = 1; i <= 28; i++) { const ds = addDays(t, -i); if (ds < '2026-12-01' || isSick(ds) || isOff(ds)) continue; (isWE(ds) ? e : w).push(minsOn(ds)); }
  const av = a => a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : null; return { wd: av(w), we: av(e) };
}
const hm = m => `${Math.floor(m / 60)}:${pad(Math.round(m % 60))} Std.`;
function planCard(a) {
  if (Number(a.ds.slice(8)) < 10) return `<div class="card"><b>📅 Tagesvorschlag</b><div style="font-size:.8rem;color:var(--muted);margin-top:4px">Kommt ab dem 10. des Monats. Bis dahin sammelt die App deinen Stand.</div></div>`;
  const P = dayPlan(a.ds), have = minsOn(a.ds), dd = lDays();
  if (P.off) return `<div class="card"><b>${isOff(a.ds) ? '😴 Freier Tag' : '🤒 Gute Besserung'}</b><div style="font-size:.8rem;color:var(--muted);margin-top:4px">Kein Plan und keine Pflicht heute – deine Serie bleibt erhalten. Wenn du trotzdem etwas machst, zählt es normal.</div></div>`;
  const row = it => {
    const td = state.logs.filter(l => l.date === a.ds && l.cat === it.c.id).reduce((s, l) => s + (l.m || 0), 0), ok = td >= it.min;
    return `<div class="mot">${ok ? '✅' : '▫️'} ${it.c.icon} <b>${esc(it.c.name)}</b>${isPrio(a.ym, it.c) ? ' ⭐' : ''}: ${it.c.kind === 'pc' ? it.units + '×' : it.min + ' Min.'} <span style="color:var(--muted)">(${td}/${it.min} Min.)</span></div>`;
  };
  let learn = '';
  if (dd < 10) learn = `Lernphase: Tag ${dd}/10 – bis dahin gelten deine Vorgaben.`;
  else { const v = avgMins(); learn = `Dein Schnitt (28 Tage): Werktag ${v.wd ?? '–'} Min. · Wochenende ${v.we ?? '–'} Min.`; if (v.wd !== null && v.wd < dayMin(a.ds) && !isWE(a.ds)) learn += ' – unter deinem Serien-Minimum.'; }
  const serie = have >= P.min ? `✅ Serie heute gesichert (${have}/${P.min} Min.)` : `🔥 Serie: noch ${P.min - have} Min. bis zum Minimum (${have}/${P.min})`;
  return `<div class="card"><b>📅 Tagesvorschlag${P.plan.length ? ' · ' + hm(P.sum) : ''}</b><div style="font-size:.78rem;color:var(--muted);margin:2px 0 4px">${serie}</div>
    ${P.plan.length ? P.plan.map(row).join('') : '<div class="mot">Heute steht nichts Festes an – mach mindestens das Serien-Minimum mit dem, worauf du Lust hast.</div>'}
    ${P.extra.length ? `<details><summary style="font-size:.8rem;color:var(--muted)">Wenn noch Zeit ist</summary>${P.extra.map(row).join('')}</details>` : ''}
    <div style="font-size:.74rem;color:var(--muted);margin-top:6px">${learn}</div></div>`;
}

/* ---- Rang-Karten ---- */
function rankCard() {
  const p = totalPts(), i = levelOf(p), cu = LV_T[i], nx = LV_T[i + 1], a = activeDate(), ws = writeStreak();
  const pc = nx ? Math.min(100, (p - cu) / (nx - cu) * 100) : 100;
  return `<div class="card"><div class="row" style="margin:0"><b>🏅 ${lvName(i)}</b><span style="font-size:.8rem;color:var(--muted)">${Math.round(p)} Punkte</span></div>
    <div class="prog-bg" style="margin-top:8px"><div class="prog-fill" style="width:${pc}%"></div></div>
    <div style="font-size:.78rem;color:var(--muted)">${nx ? `Noch ${Math.ceil(nx - p)} bis ${lvName(i + 1)}` : 'Höchster Rang erreicht!'} · heute +${Math.round(ptsOn(a.ds))} · ✍️ Schreibserie ${ws.cur}</div></div>`;
}
function rankDetail() {
  const p = totalPts(), i = levelOf(p), nx = [1, 2, 3].map(k => i + k).filter(k => k < LV_T.length), months = allMonths().filter(k => k.startsWith(selYear));
  return `<div class="card"><b>🏅 Rang: ${lvName(i)}</b> <span style="font-size:.8rem;color:var(--muted)">· ${Math.round(p)} Punkte</span>
    <div style="font-size:.78rem;color:var(--muted);margin:6px 0">1 Punkt pro ${PTS_MIN} Min. · Prio (⭐) doppelt · Schreiben/Korrektur immer doppelt · Film zählt nicht · Wiegen +2</div>
    ${nx.length ? `<div style="font-size:.82rem">Als Nächstes: ${nx.map(k => `${lvName(k)} (ab ${LV_T[k]})`).join(' · ')}</div>` : ''}
    <div style="font-size:.78rem;color:var(--muted);margin-top:6px">Punkte ${selYear}: ${months.map(ym => `${lbl(ym).slice(0, 3)} ${Math.round(monthPts(ym))}`).join(' · ')}</div></div>`;
}

/* ---- Schreibstatistik ---- */
function writeStreak() {
  const t = getBerlinDate().ds; let run = 0, best = 0;
  for (let ds = '2026-12-01'; ds <= t; ds = addDays(ds, 1)) {
    if (state.dayStatus[ds] === 'sick') continue;
    const w = state.logs.some(l => l.date === ds && l.m > 0 && (state.cats.find(c => c.id === l.cat) || {}).wtime);
    if (w) run++; else if (!(state.freeDays[ds] || ds === t)) run = 0;
    best = Math.max(best, run);
  }
  return { cur: run, best };
}
const weekStart = ds => { const d = new Date(ds + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
function writeStats() {
  const wk = {}; state.logs.forEach(l => { const c = state.cats.find(x => x.id === l.cat), k = weekStart(l.date); wk[k] = wk[k] || { m: 0, w: 0 }; if (c && c.wtime) wk[k].m += l.m || 0; wk[k].w += l.w || 0; });
  const ks = Object.keys(wk).sort().slice(-6).reverse(), t = getBerlinDate().ds, b = state.book, goal = b.totalPages * b.wpp, left = goal - bookWords(), ws = writeStreak();
  const wl = state.logs.filter(l => l.w), first = wl.map(l => l.date).sort()[0], span = first ? Math.min(28, Math.max(7, dBetween(first, t) + 1)) : 0;
  const words = wl.filter(l => l.date >= addDays(t, -27)).reduce((s, l) => s + l.w, 0), rate = span ? words / span : 0;
  let fc = 'Noch keine Prognose – trage Wörter bei Schreib-Einheiten ein.';
  if (left <= 0) fc = '🎉 Das Buch hat sein Wortziel erreicht!';
  else if (rate > 0) { const e = addDays(t, Math.ceil(left / rate)); fc = `Bei diesem Tempo (${Math.round(rate)} Wörter/Tag) ist das Wortziel am <b>${e.split('-').reverse().join('.')}</b> erreicht.`; }
  return `<div class="card"><b>✍️ Schreibstatistik</b><div style="font-size:.82rem;margin:6px 0">🔥 Schreibserie ${ws.cur} Tage (Rekord ${ws.best}) · Schreib-/Korrekturzeit gesamt: ${(state.logs.reduce((s, l) => s + (((state.cats.find(c => c.id === l.cat) || {}).wtime) ? l.m || 0 : 0), 0) / 60).toFixed(1)} Std.</div>
    ${ks.map(k => `<div class="row" style="font-size:.8rem;margin:2px 0"><span>Woche ab ${k.slice(8)}.${k.slice(5, 7)}.</span><span>${(wk[k].m / 60).toFixed(1)} Std. · ${wk[k].w.toLocaleString('de-DE')} Wörter</span></div>`).join('') || '<div style="font-size:.8rem;color:var(--muted)">Noch keine Daten.</div>'}
    <div style="font-size:.8rem;margin-top:8px">📈 ${fc}</div></div>`;
}

/* ---- Heute ---- */
function vToday() {
  const a = activeDate(), { eff } = getEffectiveTargets(a.ym, state), cfg = getMonthConfig(a.ym, state);
  const lower = () => motivHtml(a) + rankCard() + coachHtml(a);
  let h = todayReise(a) + reportBanner() + backupCard() + planRemind() + aiCard() + adjCard() + remindCard() + planCard(a) + `<div class="card"><div class="row" style="margin:0"><b>⚖️ Gewicht (kg)</b><span style="width:42%"><input type="number" step="0.1" inputmode="decimal" placeholder="z. B. 102.4" value="${state.weights[a.ds] || ''}" onchange="setW(this.value)"></span></div></div><div class="grid">`;
  for (const c of CATS) {
    if (c.group) { h += kraftCard(a); continue; }
    const n = cnt(a.ym, c.id), t = eff[c.id], tl = state.logs.filter(l => l.date === a.ds && l.cat === c.id), mins = tl.reduce((s, l) => s + (l.m || 0), 0);
    const done = t > 0 && n >= t, p = t ? Math.min(100, n / t * 100) : 0;
    const sub = c.kind === 'pc' ? (c.pcMin ? `${c.pcMin} Min.` : c.day ? 'Tag erfüllt · 6 Punkte' : '1 Stück') : `${cfg.d[c.id]} Min. pro Einheit`;
    h += `<div class="task-card ${done ? 'done' : ''}${fkCls(c)}" style="border-left:5px solid ${fkColor(c)}${fkVars(c)}">${fkScene(c)}<div class="task-top"><span class="task-icon">${c.icon}</span><button class="minus-btn" onclick="remLog('${c.id}')">−</button></div>
      <div class="task-title">${esc(c.name)}${isPrio(a.ym, c) ? ' ⭐' : ''}</div><div class="task-sub">${sub}${tl.length ? ` · heute ${c.kind === 'pc' ? tl.length + '×' : mins + ' Min.'}` : ''}</div>
      <div class="prog-bg"><div class="prog-fill" style="width:${p}%"></div></div>${wkBar(c, a)}
      <div class="task-foot"><span>${fmt(n)}/${t} ${fkBadge(c)}</span><button class="add-btn" onclick="addLog('${c.id}')">+</button></div></div>`;
  }
  return h + '</div>' + lower();
}

function render() {
  if (!selMonth) selMonth = activeDate().ym;
  const cm = getBerlinDate().ym; ensureApp(cm); if (selMonth <= cm) ensureApp(selMonth);
  checkReports(); CATS = state.cats.filter(c => active(c, tab === 'today' ? activeDate().ym : selMonth) && !c.grp); renderHeader(); navDot();
  $('#app').innerHTML = { today: vToday, book: vBook, goals: vGoals, month: vMonth, year: () => etappenKarte() + rankDetail() + vYear() + planYearCard(), rewards: vRewards, hist: vHist }[tab]();
}



/* ===== Runde 3: Etappenkarte, Wunschliste, Belohnungsfrist, Erinnerung ===== */
const SZ = { s: 'Klein', m: 'Mittel', l: 'Groß' };
const canEditRew = ym => { const t = getBerlinDate(); return ym > t.ym || (ym === t.ym && Number(t.ds.slice(8)) <= 10); };
const rid = () => 'w' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);

function goTab(t, idx, ym) {
  if (ym) selMonth = ym; tab = t;
  document.querySelectorAll('nav button').forEach((b, i) => b.classList.toggle('active', i === idx));
  render(); if (typeof scrollTo === 'function') scrollTo(0, 0);
}

/* ---- Belohnungen: Frist bis zum 10. ---- */
function setRew(ym, k, text) {
  if (!canEditRew(ym)) return; text = String(text || '').trim();
  const o = rw(ym, k); state.rew[ym] = state.rew[ym] || {};
  if (!text && o.text) state.wish.push({ id: rid(), text: o.text, size: o.size || (k === 'total' ? 'l' : 's') });
  state.rew[ym][k] = { ...o, text, size: text === o.text ? o.size : undefined, ret: false }; save();
}
function useWish(ym, k, wid) {
  if (!canEditRew(ym)) return; const i = state.wish.findIndex(w => w.id === wid); if (i < 0) return;
  const w = state.wish.splice(i, 1)[0], o = rw(ym, k); state.rew[ym] = state.rew[ym] || {};
  if (o.text) state.wish.push({ id: rid(), text: o.text, size: o.size || 'm' });
  state.rew[ym][k] = { ...o, text: w.text, size: w.size, ret: false }; save();
}
function rewInput(ym, k, ph) {
  const o = rw(ym, k), ed = canEditRew(ym), order = k === 'total' ? { l: 0, m: 1, s: 2 } : { s: 0, m: 1, l: 2 };
  const list = (!o.text && ed) ? [...state.wish].sort((a, b) => order[a.size] - order[b.size]).slice(0, 6) : [];
  const chips = list.length ? `<div class="chips">${list.map(w => `<button class="chip" onclick="useWish('${ym}','${k}','${w.id}')">${esc(w.text)} <small>${w.size.toUpperCase()}</small></button>`).join('')}</div>` : '';
  return `<input placeholder="🎁 ${ph}" value="${esc(o.text)}" ${ed ? '' : 'disabled'} onchange="setRew('${ym}','${k}',this.value)" style="margin-bottom:${chips ? 6 : 12}px">${chips}`;
}
function goalsHint(ym) {
  const g = canEditGoals(ym), r = canEditRew(ym);
  return `${g ? `Ziele, Dauer, Zeitbudget und Prios sind bis zum ${goalDay(ym)}. änderbar.` : `🔒 Ziele gesperrt (nach dem ${goalDay(ym)}.).`} ${r ? 'Belohnungen kannst du bis zum 10. eintragen.' : '🔒 Belohnungen gesperrt (nach dem 10.).'}`;
}

/* ---- Wunschliste ---- */
function addWish() {
  const t = $('#wsText').value.trim(); if (!t) return;
  state.wish.push({ id: rid(), text: t, size: $('#wsSize').value || 'm' }); save();
}
function delWish(id) { state.wish = state.wish.filter(w => w.id !== id); save(); }
function wishCard() {
  const by = { l: [], m: [], s: [] }; state.wish.forEach(w => (by[w.size] || by.m).push(w));
  return `<div class="card"><b>🎁 Wunschliste</b><div style="font-size:.74rem;color:var(--muted);margin:4px 0 8px">Sammle das ganze Jahr Ideen. Unter einem leeren Belohnungsfeld tippst du eine Idee an, dann wandert sie ins Feld. Nicht verdiente Belohnungen kommen am Monatsende hierher zurück. Klein passt zu einer Kategorie, Groß zur Gesamtbelohnung.</div>
    <div class="row"><input id="wsText" placeholder="z. B. Scream 7 Blu-ray"><select id="wsSize" style="width:110px"><option value="s">Klein</option><option value="m">Mittel</option><option value="l">Groß</option></select></div>
    <button class="btn" onclick="addWish()">Zur Wunschliste hinzufügen</button><div style="height:8px"></div><button class="btn btn-sec" onclick="aiIdeas()">🤖 10 Belohnungsideen von der KI</button>
    <div style="margin-top:10px">${state.wish.length ? ['l', 'm', 's'].filter(z => by[z].length).map(z => `<div style="font-size:.74rem;color:var(--muted);margin:8px 0 2px">${SZ[z]}</div>${by[z].map(w => `<div class="row" style="margin-bottom:4px;font-size:.86rem"><span>${esc(w.text)}</span><button class="minus-btn" onclick="delWish('${w.id}')">✕</button></div>`).join('')}`).join('') : '<div style="font-size:.8rem;color:var(--muted)">Noch leer – trag deine erste Idee ein.</div>'}</div></div>`;
}
function returnRewards(ym) {
  const r = state.rew[ym]; if (!r) return;
  for (const k of Object.keys(r)) { const o = r[k]; if (o && o.text && !o.ret && !unlocked(ym, k)) { state.wish.push({ id: rid(), text: o.text, size: o.size || (k === 'total' ? 'l' : 's') }); o.ret = true; } }
}

/* ---- Erinnerung ---- */
function rewKeys(ym) { const g = getEffectiveTargets(ym, state); return [...state.cats.filter(c => active(c, ym) && g.eff[c.id] > 0).map(c => c.id), 'weight', 'total']; }
const rewMissing = ym => rewKeys(ym).filter(k => !rw(ym, k).text);
function remindInfo() {
  const t = getBerlinDate(), d = Number(t.ds.slice(8)), out = [];
  if (d <= 10) { const m = rewMissing(t.ym); if (m.length) out.push({ ym: t.ym, miss: m.length, tot: rewKeys(t.ym).length, left: 11 - d, urgent: d >= 10 ? 2 : d >= 8 ? 1 : 0 }); }
  if (d >= 25) { const nm = nextYm(), m = rewMissing(nm); if (m.length) out.push({ ym: nm, miss: m.length, tot: rewKeys(nm).length, prep: true, urgent: 0 }); }
  return out;
}
function remindCard() {
  return remindInfo().map(r => `<div class="card rem rem${r.urgent}" onclick="goTab('goals',2,'${r.ym}')"><b>🎁 Belohnungen für ${lbl(r.ym)}: ${r.miss} von ${r.tot} fehlen</b>
    <div style="font-size:.8rem;margin-top:3px">${r.prep ? 'Du kannst schon vorbereiten – eintragen geht bis zum 10. des Monats.' : r.left <= 1 ? 'Heute ist der letzte Tag!' : `Noch ${r.left} Tage (bis zum 10.).`} Tippen zum Eintragen.</div></div>`).join('');
}
function navDot() { const b = document.querySelectorAll('nav button')[2]; if (b) b.classList.toggle('dotted', remindInfo().length > 0); }

/* ---- Etappenkarte ---- */
function etappenKarte() {
  const ms = allMonths().filter(k => k >= '2026-12'), cur = getBerlinDate(), cols = 6, dx = 56, x0 = 32, dy = 74, y0 = 40, rows = Math.ceil(ms.length / cols);
  const pos = ms.map((ym, i) => { const r = Math.floor(i / cols), c = i % cols; return { ym, r, x: x0 + (r % 2 ? cols - 1 - c : c) * dx, y: y0 + r * dy }; });
  const W = x0 * 2 + (cols - 1) * dx, H = y0 + (rows - 1) * dy + 44; let done = 0;
  const road = pos.map(p => `${p.x},${p.y}`).join(' ');
  const st = pos.map(p => {
    let cls; const s = monthStats(p.ym);
    if (p.ym > cur.ym) cls = 'fut'; else if (s.all) { cls = 'done'; done++; } else if (p.ym === cur.ym) cls = 'cur'; else cls = s.pct >= 80 ? 'near' : 'miss';
    const [y, m] = p.ym.split('-');
    return `<g class="st st-${cls}" onclick="goTab('month',3,'${p.ym}')">${p.ym === cur.ym ? `<text x="${p.x}" y="${p.y - 23}" class="stm" text-anchor="middle">▼</text>` : ''}<circle cx="${p.x}" cy="${p.y}" r="18"/><text x="${p.x}" y="${p.y - 1}" text-anchor="middle" class="st1">${MN[Number(m) - 1].slice(0, 3)}</text><text x="${p.x}" y="${p.y + 9}" text-anchor="middle" class="st2">${y.slice(2)}</text></g>`;
  }).join('');
  const last = pos[pos.length - 1], tx = last.x + (last.r % 2 ? -1 : 1) * dx * .9;
  const dTo = ds => dBetween(cur.ds, ds), yEnd = Math.min(Math.max(Number(cur.year), 2026), 2029);
  const info = cur.ds < '2026-12-01' ? `Start in <b>${dTo('2026-12-01')}</b> Tagen (1. Dezember)` : `Noch <b>${Math.max(0, dTo(yEnd + '-12-31'))}</b> Tage bis Ende ${yEnd} · bis zum großen Ziel (31.12.2029): <b>${Math.max(0, dTo('2029-12-31'))}</b>`;
  return `<div class="card"><div class="row" style="margin-bottom:2px"><b>🗺️ Etappenkarte</b><span style="font-size:.8rem;color:var(--muted)">${done} von ${ms.length} Etappen</span></div>
    <div style="font-size:.8rem;margin-bottom:6px">${info}</div>
    <svg class="map" viewBox="0 0 ${W} ${H}" role="img" aria-label="Straße mit ${ms.length} Monats-Etappen"><polyline class="road" points="${road}"/><polyline class="dash" points="${road}"/>${st}<text x="${tx}" y="${last.y + 9}" font-size="26" text-anchor="middle">🏆</text></svg>
    <div style="font-size:.72rem;color:var(--muted);margin-top:4px">🟡 alle Ziele geschafft · 🟠 ab 80 % · 🔴 darunter · 🔵 aktueller Monat. Tippen öffnet den Monat.</div></div>`;
}



/* ===== Update 4: Tagesarten, Zielregeln, KI-Auswertung, Backup teilen ===== */

/* ---- Feiertage Baden-Württemberg ---- */
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  return `${y}-${pad(mo)}-${pad(da)}`;
}
const HOL_CACHE = {};
function holidays(y) {
  if (HOL_CACHE[y]) return HOL_CACHE[y];
  const e = easter(y), h = {};
  h[`${y}-01-01`] = 'Neujahr'; h[`${y}-01-06`] = 'Heilige Drei Könige'; h[addDays(e, -2)] = 'Karfreitag'; h[addDays(e, 1)] = 'Ostermontag';
  h[`${y}-05-01`] = 'Tag der Arbeit'; h[addDays(e, 39)] = 'Christi Himmelfahrt'; h[addDays(e, 50)] = 'Pfingstmontag'; h[addDays(e, 60)] = 'Fronleichnam';
  h[`${y}-10-03`] = 'Tag der Deutschen Einheit'; h[`${y}-11-01`] = 'Allerheiligen'; h[`${y}-12-25`] = '1. Weihnachtstag'; h[`${y}-12-26`] = '2. Weihnachtstag';
  return (HOL_CACHE[y] = h);
}
const holName = ds => holidays(Number(ds.slice(0, 4)))[ds] || '';

/* ---- Tagesarten: Werktag, Wochenende, Feiertag, Urlaub, Frei, Krank ---- */
const isSick = ds => state.dayStatus[ds] === 'sick';
const isOff = ds => !!state.offDays[ds];
const isWE = ds => { const g = new Date(ds + 'T12:00:00').getDay(); return g === 0 || g === 6 || !!holName(ds) || !!state.freeDays[ds]; };
function dayType(ds) {
  if (isSick(ds)) return 'sick'; if (isOff(ds)) return 'off'; if (state.freeDays[ds]) return 'vac'; if (holName(ds)) return 'hol';
  const g = new Date(ds + 'T12:00:00').getDay(); return g === 0 || g === 6 ? 'we' : 'wd';
}
function dayLabel(ds) {
  const t = dayType(ds);
  return ({ sick: '🤒 Krank', off: '😴 Frei', vac: '🏖️ Urlaub', hol: '🎌 ' + holName(ds), we: 'Wochenende', wd: 'Werktag' })[t];
}
function dayModal(ds) {
  ds = ds || activeDate().ds;
  const t = getBerlinDate().ds, y = getBerlinDate(-1).ds, cur = dayType(ds);
  if (ds < y) { toast('Vergangene Tage sind gesperrt.'); return; }
  const fut = ds > t, ym = ds.slice(0, 7), g = new Date(ds + 'T12:00:00').getDay(), natural = g === 0 || g === 6 || !!holName(ds);
  const offUsed = Object.keys(state.offDays).filter(k => k.startsWith(ym) && k !== ds).length;
  const opts = [
    ['norm', '📅 Normal', natural ? (holName(ds) ? 'Feiertag: ' + holName(ds) : 'Wochenende') : 'Werktag', true, ['wd', 'we', 'hol'].includes(cur)],
    ['vac', '🏖️ Urlaub', natural ? 'Hat als Wochenende/Feiertag schon mehr Zeit' : 'Mehr Zeit wie am Wochenende · Serie braucht das Wochenend-Minimum', !natural, cur === 'vac'],
    ['off', '😴 Frei', `Tag ohne Pflicht, Serie bleibt erhalten · ${offUsed} von 2 in diesem Monat belegt`, offUsed < 2, cur === 'off'],
    ['sick', '🤒 Krank', fut ? 'Nur für heute und gestern möglich' : 'Monatsziele werden anteilig gekürzt', !fut, cur === 'sick']
  ];
  const [yy, mm, dd] = ds.split('-');
  $('#modalContent').innerHTML = `<b>${dd}.${mm}.${yy} · ${dayLabel(ds)}</b><div style="font-size:.76rem;color:var(--muted);margin:4px 0 10px">Wähle die Art des Tages.</div>` +
    opts.map(o => `<button class="btn ${o[4] ? '' : 'btn-sec'}" style="margin-bottom:6px;text-align:left;${o[3] ? '' : 'opacity:.45'}" ${o[3] ? `onclick="setDayType('${ds}','${o[0]}')"` : 'disabled'}>${o[1]}<br><small style="font-weight:400">${o[2]}</small></button>`).join('') +
    `<button class="btn btn-sec" onclick="closeModal()">Abbrechen</button>`;
  $('#modal').classList.add('open');
}
function setDayType(ds, k) {
  const t = getBerlinDate().ds, y = getBerlinDate(-1).ds; if (ds < y) return;
  if (k === 'sick' && ds > t) return;
  if (k === 'off') { const ym = ds.slice(0, 7), n = Object.keys(state.offDays).filter(x => x.startsWith(ym) && x !== ds).length; if (n >= 2) { closeModal(); toast('Du hast diesen Monat schon 2 Frei-Tage.'); return; } }
  delete state.freeDays[ds]; delete state.offDays[ds]; if (isSick(ds)) delete state.dayStatus[ds];
  if (k === 'vac') state.freeDays[ds] = true; if (k === 'off') state.offDays[ds] = true; if (k === 'sick') state.dayStatus[ds] = 'sick';
  closeModal(); save();
}

function streaks() {
  const t = getBerlinDate().ds; let run = 0, best = 0;
  for (let ds = '2026-12-01'; ds <= t; ds = addDays(ds, 1)) {
    if (isSick(ds) || isOff(ds)) continue;
    if (dayHit(ds)) run++; else if (ds !== t) run = 0;
    best = Math.max(best, run);
  }
  return { cur: run, best };
}
function writeStreak() {
  const t = getBerlinDate().ds; let run = 0, best = 0;
  for (let ds = '2026-12-01'; ds <= t; ds = addDays(ds, 1)) {
    if (isSick(ds) || isOff(ds)) continue;
    const w = state.logs.some(l => l.date === ds && l.m > 0 && (state.cats.find(c => c.id === l.cat) || {}).wtime);
    if (w) run++; else if (ds !== t) run = 0;
    best = Math.max(best, run);
  }
  return { cur: run, best };
}
function capLeft(ym, ds) {
  const [y, m] = ym.split('-').map(Number), n = new Date(y, m, 0).getDate(); let r = 0, days = 0;
  for (let d = Number(ds.slice(8)); d <= n; d++) {
    const s = `${ym}-${pad(d)}`; if (isSick(s) || isOff(s)) continue;
    days++; r += isWE(s) ? 2 : 1;
  }
  return { days, cap: r };
}
/* ---- Zielregeln: nach dem 3. nur noch erhöhen ---- */
function goalMode(ym) { const t = getBerlinDate(); if (ym < t.ym) return 'locked'; return canEditGoals(ym) ? 'full' : 'up'; }
function blocked() { toast('Nach dem ' + goalDay(selMonth) + '. kannst du nur noch erhöhen (Zielgewicht: nur senken).'); save(); }
function setT(cat, v) {
  const ym = selMonth, mode = goalMode(ym); if (mode === 'locked') return; const n = parseInt(v); if (!(n >= 0)) return;
  if (mode === 'up' && n < getMonthConfig(ym, state).t[cat]) return blocked();
  state.customTargets[ym] = state.customTargets[ym] || {}; state.customTargets[ym][cat] = n; save();
}
function setD(cat, v) {
  const ym = selMonth, mode = goalMode(ym); if (mode === 'locked') return; const n = parseInt(v); if (!(n > 0)) return;
  if (mode === 'up' && n < getMonthConfig(ym, state).d[cat]) return blocked();
  state.customDur[ym] = state.customDur[ym] || {}; state.customDur[ym][cat] = n; save();
}
function setB(k, v) {
  const ym = selMonth, mode = goalMode(ym); if (mode === 'locked') return; const n = parseInt(v); if (!(n >= 0)) return;
  if (mode === 'up' && n < getBudget(ym)[k]) return blocked();
  state.customBudget[ym] = { ...(state.customBudget[ym] || {}), [k]: n }; save();
}
function setMW(v) {
  const ym = selMonth, mode = goalMode(ym); if (mode === 'locked') return; const n = parseFloat(String(v).replace(',', '.')); if (!(n > 0)) return;
  if (mode === 'up' && n > Math.max(getMonthConfig(ym, state).w, planBase(ym))) return blocked();
  state.customWeights[ym] = n; save();
}
function goalsHint(ym) {
  const m = goalMode(ym), r = canEditRew(ym);
  return `${m === 'full' ? `Ziele, Dauer, Zeitbudget und Prios sind bis zum ${goalDay(ym)}. frei änderbar.` : m === 'up' ? `Nach dem ${goalDay(ym)}. kannst du Ziele, Dauer und Zeitbudget nur noch erhöhen. Das Zielgewicht darfst du nur senken oder bis zum Plan-Wert zurücksetzen.` : '🔒 Dieser Monat ist abgeschlossen.'} ${r ? 'Belohnungen kannst du bis zum 10. eintragen.' : '🔒 Belohnungen gesperrt (nach dem 10.).'}`;
}

/* ---- Mehr Zeit durch Urlaubstage: Vorschlag ---- */
function shiftFor(n) { return n >= 10 ? 4 : n >= 8 ? 3 : n >= 5 ? 2 : n >= 2 ? 1 : 0; }
function extraSuggestion(ym) {
  const cfg = getMonthConfig(ym, state), g = getEffectiveTargets(ym, state); let days = 0;
  for (let d = 1; d <= g.daysInMonth; d++) {
    const s = `${ym}-${pad(d)}`; if (!state.freeDays[s] || isSick(s) || isOff(s)) continue;
    const w = new Date(s + 'T12:00:00').getDay(); if (w === 0 || w === 6 || holName(s)) continue; days++;
  }
  const k0 = shiftFor(days); if (!k0) return null;
  const we = state.cats.find(c => c.id === 'w_we' && active(c, ym)), wd = state.cats.find(c => c.id === 'w_day' && active(c, ym)); if (!we) return null;
  const k = wd ? Math.min(k0, cfg.t.w_day || 0) : k0, ch = [{ id: we.id, name: we.name, icon: we.icon, from: cfg.t.w_we, to: cfg.t.w_we + k0 }];
  if (wd && k > 0) ch.push({ id: wd.id, name: wd.name, icon: wd.icon, from: cfg.t.w_day, to: cfg.t.w_day - k });
  if (ch.every(x => x.from === x.to)) return null;
  return { days, k: k0, ch };
}
function extraCard(ym) {
  if (ym < getBerlinDate().ym) return ''; const s = extraSuggestion(ym); if (!s) return '';
  return `<div class="card" style="background:var(--freebg)"><b>⏱ Mehr Zeit erkannt</b><div style="font-size:.8rem;margin:4px 0 6px">Du hast ${s.days} Urlaubstag${s.days > 1 ? 'e' : ''} an Werktagen. Die zählen wie Wochenende. Vorschlag: ${s.ch.map(x => `${x.icon} ${esc(x.name)} ${x.from}→${x.to}`).join(' · ')}</div><button class="btn" onclick="applyExtra('${ym}')">Vorschlag übernehmen</button></div>`;
}
function applyExtra(ym) {
  const s = extraSuggestion(ym); if (!s) return; state.customTargets[ym] = state.customTargets[ym] || {};
  s.ch.forEach(x => { state.customTargets[ym][x.id] = x.to; }); save(); toast('Ziele erhöht – viel Erfolg im Urlaub! 🏖️');
}

/* ---- Backup teilen ---- */
function backupFile() {
  state.lastBackup = Date.now(); localStorage.setItem(KEY, JSON.stringify(state));
  return new File([JSON.stringify(state)], `road-to-glory-backup-${getBerlinDate().ds}.json`, { type: 'application/json' });
}
function exportData() {
  const f = backupFile(), a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); render();
}
async function shareBackup() {
  const f = backupFile();
  try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'Road to Glory Backup' }); render(); return; } }
  catch (e) { if (e && e.name === 'AbortError') { render(); return; } }
  exportData(); toast('Teilen nicht möglich – die Datei wurde heruntergeladen.');
}

/* ---- KI-Auswertung (OpenRouter) – Schlüssel getrennt vom Backup ---- */
const AIK = 'rtg_ai';
const AI_DEF = { key: '', model: 'deepseek/deepseek-v4.1-flash', favs: ['deepseek/deepseek-v4.1-flash', 'deepseek/deepseek-v3.2'], sendWeight: false, budget: { s: 20, m: 60, l: 200 } };
function aiCfg() {
  let o = {}; try { o = JSON.parse(localStorage.getItem(AIK) || '{}'); } catch (e) { o = {}; }
  return { ...AI_DEF, ...o, budget: { ...AI_DEF.budget, ...(o.budget || {}) } };
}
const aiSave = c => localStorage.setItem(AIK, JSON.stringify(c));
let aiBusy = false, ideaList = [], ideaSel = new Set();
const mdLite = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
const aiLabel = (k, id) => k === 'year' ? id : k === 'day' ? `${id.slice(8)}.${id.slice(5, 7)}.` : k === 'week' ? `Woche ab ${id.slice(8)}.${id.slice(5, 7)}.` : lbl(id);
const AI_TITLE = { week: 'Wochenbericht', month: 'Monatsbericht', year: 'Jahresbericht' };
const AI_SYS = 'Du bist der persönliche Coach in der App "Road to Glory". Der Nutzer trackt Training, Schreiben (sein Hauptziel), Lesen, Ordnung und Gewicht und arbeitet mit Monatszielen. Schreibe auf Deutsch in der Du-Form, motivierend aber ehrlich und konkret. Nutze NUR die gelieferten Daten und erfinde nichts. Gib keine Diät-, Ernährungs- oder Medizinratschläge. Verwende keine Markdown-Überschriften, höchstens **fett** für Schlüsselbegriffe und einzelne Emojis. Halte dich an die gewünschte Länge.';

function aiErr(s, j) { const m = (j && j.error && j.error.message) || ''; return s === 401 ? 'Schlüssel ungültig oder abgelaufen.' : s === 402 ? 'OpenRouter-Guthaben aufgebraucht oder Limit erreicht.' : s === 429 ? 'Zu viele Anfragen – bitte kurz warten.' : `Fehler ${s}${m ? ': ' + m : ''}`; }
async function aiCall(system, user, maxTok) {
  const c = aiCfg(); if (!c.key) throw new Error('Kein Schlüssel hinterlegt (Ziele → KI-Auswertung).');
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 60000);
  try {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', signal: ctl.signal, headers: { 'Authorization': 'Bearer ' + c.key, 'Content-Type': 'application/json', 'X-Title': 'Road to Glory' }, body: JSON.stringify({ model: c.model, max_tokens: maxTok || 700, temperature: 0.6, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(aiErr(r.status, j));
    const t = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    if (!t) throw new Error('Leere Antwort vom Modell – versuche ein anderes Modell.');
    { const u = aiCfg(), us = u.usage || { calls: 0, p: 0, c: 0 }; us.calls++; us.p += Number(j.usage && j.usage.prompt_tokens) || 0; us.c += Number(j.usage && j.usage.completion_tokens) || 0; u.usage = us; aiSave(u); }
    return { text: String(t).trim(), model: c.model, tok: j.usage ? `${j.usage.prompt_tokens || '?'}→${j.usage.completion_tokens || '?'}` : '' };
  } catch (e) { if (e && e.name === 'AbortError') throw new Error('Zeitüberschreitung – bitte später nochmal.'); throw e; }
  finally { clearTimeout(to); }
}

/* Einstellungen */
function aiSetKey() { const v = ($('#aiKey').value || '').trim(); if (!v) return; const c = aiCfg(); c.key = v; aiSave(c); toast('Schlüssel gespeichert (nur auf diesem Gerät).'); render(); }
function aiDelKey() { const c = aiCfg(); c.key = ''; aiSave(c); toast('Schlüssel gelöscht.'); render(); }
function aiPickModel(v) { const c = aiCfg(); c.model = v; aiSave(c); render(); }
function aiUseModel() {
  const v = ($('#aiModel').value || '').trim(); if (!v) return; const c = aiCfg(); c.model = v;
  if (!c.favs.includes(v)) c.favs = [...c.favs, v].slice(-8); aiSave(c); toast('Modell gesetzt: ' + v); render();
}
function aiDelFav() { const c = aiCfg(); c.favs = c.favs.filter(x => x !== c.model); if (!c.favs.length) c.favs = [...AI_DEF.favs]; c.model = c.favs[0]; aiSave(c); render(); }
function aiToggleWeight(on) { const c = aiCfg(); c.sendWeight = !!on; aiSave(c); }
function aiBudget(k, v) { const n = parseInt(v); if (!(n >= 0)) return; const c = aiCfg(); c.budget[k] = n; aiSave(c); }
async function aiTest() {
  if (aiBusy) return; aiBusy = true; toast('⏳ Teste Verbindung …');
  try { const r = await aiCall('Antworte nur mit dem Wort OK.', 'Test', 20); toast('✅ Verbindung steht · ' + r.model); } catch (e) { toast('⚠️ ' + e.message); }
  aiBusy = false;
}
function aiSettingsCard() {
  const c = aiCfg(), fav = c.favs.includes(c.model) ? c.favs : [c.model, ...c.favs];
  return `<div class="card"><b>🤖 KI-Auswertung</b><div style="font-size:.74rem;color:var(--muted);margin:4px 0 8px">Nutzt deinen eigenen OpenRouter-Schlüssel. Er wird nur auf diesem Gerät gespeichert und nicht ins Backup geschrieben. Die KI läuft nur, wenn du auf „Erstellen" tippst.</div>
    <div class="row"><input id="aiKey" type="password" autocomplete="off" placeholder="${c.key ? '•••••• gespeichert – zum Ersetzen neu eingeben' : 'OpenRouter-Schlüssel (sk-or-…)'}"><button class="btn" style="width:100px" onclick="aiSetKey()">Speichern</button></div>
    ${c.key ? '<button class="btn btn-sec" style="margin-bottom:10px" onclick="aiDelKey()">Schlüssel löschen</button>' : ''}
    <div style="font-size:.78rem;margin:6px 0 4px">Modell</div>
    <select onchange="aiPickModel(this.value)" style="margin-bottom:6px">${fav.map(m => `<option ${m === c.model ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>
    <div class="row"><input id="aiModel" placeholder="Anderes Modell, z. B. anbieter/modellname" value=""><button class="btn" style="width:100px" onclick="aiUseModel()">Nehmen</button></div>
    <button class="btn btn-sec" style="margin-bottom:10px" onclick="aiDelFav()">Aktuelles Modell aus Favoriten entfernen</button>
    <label style="display:flex;gap:8px;align-items:center;font-size:.8rem;margin-bottom:8px"><input type="checkbox" style="width:auto" ${c.sendWeight ? 'checked' : ''} onchange="aiToggleWeight(this.checked)">Gewicht in Berichten mitsenden</label>
    <div style="font-size:.78rem;margin:6px 0 4px">Budget für Belohnungsideen (€)</div>
    <div class="row"><input type="number" value="${c.budget.s}" onchange="aiBudget('s',this.value)"><input type="number" value="${c.budget.m}" onchange="aiBudget('m',this.value)"><input type="number" value="${c.budget.l}" onchange="aiBudget('l',this.value)"></div>
    <div style="font-size:.7rem;color:var(--muted);margin:-4px 0 8px">klein · mittel · groß</div>
    <div style="font-size:.74rem;color:var(--muted);margin-bottom:8px">Bisher: ${(c.usage || {}).calls || 0} Anfragen · ${(c.usage || {}).p || 0} Tokens gesendet · ${(c.usage || {}).c || 0} erhalten (die Kosten siehst du bei OpenRouter)</div><button class="btn btn-sec" onclick="aiTest()">Verbindung testen</button></div>`;
}

/* Daten für die Berichte */
const lines = a => a.filter(Boolean).join('\n');
function dayData(ds) {
  const ym = ds.slice(0, 7), g = getEffectiveTargets(ym, state), P = dayPlan(ds), cf = aiCfg(), act = state.cats.filter(c => active(c, ym));
  const done = act.map(c => { const L = state.logs.filter(l => l.date === ds && l.cat === c.id); return L.length ? `${c.name}${isPrio(ym, c) ? ' (Prio)' : ''}: ${L.length}× ${L.reduce((s, l) => s + (l.m || 0), 0)} Min.${L.some(l => l.w) ? ' · ' + L.reduce((s, l) => s + (l.w || 0), 0) + ' Wörter' : ''}` : null; }).filter(Boolean);
  const month = act.filter(c => g.eff[c.id] > 0).map(c => `${c.name}: ${fmt(cnt(ym, c.id))}/${g.eff[c.id]}`), nx = addDays(ds, 1);
  return lines([`Datum: ${ds} (${dayLabel(ds)})`, `Minuten gesamt: ${minsOn(ds)} (Serie-Minimum ${dayMin(ds)}, Richtwert ${dayNorm(ds)}) – Serie ${dayHit(ds) ? 'gehalten' : 'NICHT erreicht'}`,
    `Aktuelle Serie: ${streaks().cur} Tage · Schreibserie: ${writeStreak().cur} · Rang: ${lvName(levelOf(totalPts()))} · Punkte an dem Tag: ${Math.round(ptsOn(ds))}`,
    `Tagesvorschlag war: ${P.plan.map(x => x.c.name + ' ' + x.min + ' Min.').join(', ') || 'nichts Festes'}`, `Erledigt: ${done.join('; ') || 'nichts eingetragen'}`,
    `Monatsstand (${lbl(ym)}): ${month.join('; ')}`, `Verbleibende Tage im Monat nach diesem Tag: ${nx.slice(0, 7) === ym ? capLeft(ym, nx).days : 0}`,
    cf.sendWeight && state.weights[ds] ? `Gewicht: ${state.weights[ds]} kg (Ziel ${g.targetWeight})` : '']);
}
function weekData(ws) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i)), ym = days[6].slice(0, 7), act = state.cats.filter(c => active(c, ym)), g = getEffectiveTargets(ym, state), cf = aiCfg();
  const per = act.filter(c => !c.group).map(c => { const L = state.logs.filter(l => l.cat === c.id && l.date >= ws && l.date <= days[6]); return `${c.name}: ${L.length}× / ${L.reduce((s, l) => s + (l.m || 0), 0)} Min.`; });
  const wl = state.logs.filter(l => l.date >= ws && l.date <= days[6]), wmin = wl.reduce((s, l) => s + (((state.cats.find(c => c.id === l.cat) || {}).wtime) ? l.m || 0 : 0), 0), words = wl.reduce((s, l) => s + (l.w || 0), 0);
  const pr = state.prio[ym] ? [...state.prio[ym].mine, ...state.prio[ym].app].filter(Boolean).map(id => (state.cats.find(c => c.id === id) || {}).name).filter(Boolean) : [];
  return lines([`Woche ab Montag ${ws}`, 'Tage: ' + days.map(d => `${d.slice(8)}.${d.slice(5, 7)} ${dayLabel(d).replace(/[^\wäöüÄÖÜß. ]/g, '').trim()} ${minsOn(d)} Min.${dayHit(d) ? ' ✓' : ''}`).join(' | '),
    'Diese Woche je Kategorie: ' + per.join('; '), wkLine(ws), `Schreiben/Korrektur: ${(wmin / 60).toFixed(1)} Std., ${words} Wörter`, `Prios: ${pr.join(', ') || 'keine'}`,
    `Punkte der Woche: ${Math.round(days.reduce((s, d) => s + ptsOn(d), 0))} · Serie aktuell: ${streaks().cur} · Rang: ${lvName(levelOf(totalPts()))}`,
    `Monatsstand (${lbl(ym)}): ` + act.filter(c => g.eff[c.id] > 0).map(c => `${c.name} ${fmt(cnt(ym, c.id))}/${g.eff[c.id]}`).join('; '),
    cf.sendWeight && lastWeight() ? `Letztes Gewicht: ${lastWeight()} kg (Ziel ${g.targetWeight})` : '']);
}
function monthData(ym) {
  const r = state.reports[ym], cf = aiCfg();
  return lines([`Monat: ${lbl(ym)} · Gesamterfüllung ${r.pct} %${r.all ? ' (alle Ziele geschafft)' : ''}`, `Zeit gesamt ${r.hrs.toFixed(0)} Std. · Wörter ${r.words} · Punkte ${r.pts || 0} · beste Serie ${r.streak}`,
    'Kategorien: ' + r.cats.map(x => `${x.name} ${fmt(x.n)}/${x.t}${x.rec ? ' [Regel-Hinweis: ' + x.rec + ']' : ''}`).join('; '),
    cf.sendWeight && r.w ? `Gewicht ${r.w.toFixed(1)} kg, Ziel ${r.tw}` : '', 'Belohnungen: ' + (r.rew.map(x => (x.ok ? 'verdient: ' : 'nicht verdient: ') + x.text).join('; ') || 'keine')]);
}
function buildPrompt(k, id) {
  if (k === 'day') return { user: `${dayData(id)}\n\nAufgabe: Schreibe den Tagesbericht für diesen Tag (max. 110 Wörter): 1) kurze ehrliche Einordnung, 2) was gut lief oder zu kurz kam, 3) ein konkreter Tipp für heute.`, max: 450 };
  if (k === 'week') return { user: `${weekData(id)}\n\nAufgabe: Schreibe den Wochenbericht (max. 170 Wörter): Highlights, Lücken und ein konkreter Plan für die kommende Woche mit Tagen und Kategorien.`, max: 600 };
  return { user: `${monthData(id)}\n\nAufgabe: Schreibe den Monatsbericht (max. 230 Wörter): Einordnung, 2–3 Ursachen aus den Daten, drei konkrete Empfehlungen für den nächsten Monat inklusive Zielzahlen (z. B. "Rudern von 8 auf 6") und ein kurzer Zuspruch.`, max: 800 };
}

/* Offene Berichte, Ja-Klick */
function aiPending() {
  const c = aiCfg(), t = getBerlinDate(), out = []; if (!c.key) return out;
  const y = getBerlinDate(-1).ds;
  if (y >= '2026-12-01' && !state.ai.day[y] && !state.aiSkip['d' + y] && !isSick(y) && !isOff(y) && state.logs.some(l => l.date === y)) out.push({ k: 'day', id: y });
  const dow = new Date(t.ds + 'T12:00:00').getDay(), sinceMon = (dow + 6) % 7;
  if (sinceMon <= 2) {
    const ws = addDays(weekStart(t.ds), -7);
    if (ws >= '2026-11-30' && !state.ai.week[ws] && !state.aiSkip['w' + ws] && state.logs.some(l => l.date >= ws && l.date <= addDays(ws, 6))) out.push({ k: 'week', id: ws });
  }
  const d = Number(t.ds.slice(8)), pm = prevYm(t.ym);
  if (d >= 2 && d <= 10 && state.reports[pm] && !state.ai.month[pm] && !state.aiSkip['m' + pm]) out.push({ k: 'month', id: pm });
  return out;
}
async function aiRun(list) {
  if (aiBusy) return; aiBusy = true; render(); let last = null, err = '';
  for (const it of list) {
    try { const p = buildPrompt(it.k, it.id), r = await aiCall(AI_SYS, p.user, p.max); state.ai[it.k][it.id] = { text: r.text, model: r.model, tok: r.tok, ts: Date.now() }; last = it; }
    catch (e) { err = e.message; break; }
  }
  aiBusy = false; save();
  if (err) toast('⚠️ ' + err); else if (last) aiShow(last.k, last.id);
}
function aiSkipItem(k, id) { state.aiSkip[(k === 'day' ? 'd' : k === 'week' ? 'w' : 'm') + id] = 1; save(); }
function aiHintOff() { state.aiHintDone = 1; save(); }
function aiShow(k, id) {
  const r = state.ai[k][id]; if (!r) return;
  $('#modalContent').innerHTML = `<b>🤖 ${AI_TITLE[k]} · ${aiLabel(k, id)}</b><div class="aitext">${mdLite(r.text)}</div><div style="font-size:.7rem;color:var(--muted);margin:8px 0">${esc(r.model)}${r.tok ? ' · Tokens ' + esc(r.tok) : ''}</div><button class="btn" onclick="closeModal()">Schließen</button>`;
  $('#modal').classList.add('open');
}
function aiCard() {
  const c = aiCfg();
  if (aiBusy) return '<div class="card">⏳ Die KI erstellt gerade deinen Bericht …</div>';
  if (!c.key) return state.aiHintDone ? '' : `<div class="card"><b>🤖 KI-Berichte</b><div style="font-size:.8rem;margin:4px 0 8px">Mit deinem OpenRouter-Schlüssel erstellt die App auf Wunsch Tages-, Wochen- und Monatsberichte. Schlüssel eintragen unter Ziele → KI-Auswertung.</div><div class="row"><button class="btn" onclick="goTab('goals',2)">Zu den Einstellungen</button><button class="btn btn-sec" onclick="aiHintOff()">Nicht mehr zeigen</button></div></div>`;
  const p = aiPending(); if (!p.length) return '';
  const list = JSON.stringify(p).replace(/"/g, '&quot;');
  return `<div class="card"><div class="row" style="margin-bottom:6px"><b>🤖 KI-Berichte bereit</b>${p.length > 1 ? `<button class="btn" style="width:auto;padding:6px 12px" onclick="aiRun(${list})">Alle erstellen</button>` : ''}</div>
    ${p.map(it => `<div class="row" style="margin-bottom:6px"><span style="font-size:.86rem">${AI_TITLE[it.k]} · ${aiLabel(it.k, it.id)}</span><span style="display:flex;gap:6px"><button class="btn" style="width:auto;padding:6px 12px" onclick="aiRun([{k:'${it.k}',id:'${it.id}'}])">Erstellen</button><button class="minus-btn" title="Nicht anbieten" onclick="aiSkipItem('${it.k}','${it.id}')">✕</button></span></div>`).join('')}</div>`;
}
function aiHist() {
  const items = []; ['day', 'week', 'month'].forEach(k => Object.keys(state.ai[k]).forEach(id => items.push({ k, id, ts: state.ai[k][id].ts || 0 })));
  items.sort((a, b) => b.ts - a.ts); if (!items.length) return '';
  return `<div class="card"><b>🤖 KI-Berichte</b>${items.slice(0, 40).map(it => `<details style="margin-top:8px"><summary style="font-size:.86rem">${AI_TITLE[it.k]} · ${aiLabel(it.k, it.id)}</summary><div class="aitext">${mdLite(state.ai[it.k][it.id].text)}</div><div style="font-size:.7rem;color:var(--muted)">${esc(state.ai[it.k][it.id].model)}</div></details>`).join('')}</div>`;
}
function vHist() { return aiHist() + vHistBase(); }

/* Belohnungsideen */
function ideasPrompt() {
  const cf = aiCfg(), rewards = [];
  Object.keys(state.rew).sort().slice(-6).forEach(ym => Object.keys(state.rew[ym]).forEach(k => { const o = state.rew[ym][k]; if (o && o.text) rewards.push(`${o.text} (${SZ[o.size || 'm'] || 'Mittel'})`); }));
  const wish = state.wish.map(w => `${w.text} (${SZ[w.size] || 'Mittel'})`), cats = state.cats.map(c => c.name).join(', ');
  return { user: `Kategorien des Nutzers: ${cats}.\nBisherige Belohnungen: ${rewards.join('; ') || 'keine'}\nWunschliste: ${wish.join('; ') || 'leer'}\nBudget: klein bis ${cf.budget.s} €, mittel bis ${cf.budget.m} €, groß bis ${cf.budget.l} €.\n\nAufgabe: Schlage genau 10 neue Belohnungsideen vor, die zum Geschmack passen, den die bisherigen Belohnungen zeigen, und sich nicht mit vorhandenen doppeln. Mische Sammlerstücke (z. B. Filme, Bücher, Manga), Erlebnisse, Essen/Genuss und Hobby-Zubehör. Antworte AUSSCHLIESSLICH mit einem JSON-Array im Format [{"text":"…","size":"s"|"m"|"l"}], kurze Texte (max. 8 Wörter), keine Erklärungen.`, max: 900 };
}
function parseIdeas(t) {
  const m = /\[[\s\S]*\]/.exec(String(t)); if (!m) return []; let a; try { a = JSON.parse(m[0]); } catch (e) { return []; } if (!Array.isArray(a)) return [];
  const have = new Set(state.wish.map(w => w.text.toLowerCase()));
  return a.filter(x => x && typeof x.text === 'string' && x.text.trim()).map(x => ({ text: x.text.trim().slice(0, 80), size: ['s', 'm', 'l'].includes(x.size) ? x.size : 'm' })).filter(x => !have.has(x.text.toLowerCase())).slice(0, 10);
}
async function aiIdeas() {
  if (!aiCfg().key) { toast('Erst den Schlüssel unter Ziele → KI-Auswertung eintragen.'); return; } if (aiBusy) return;
  aiBusy = true; toast('⏳ Ideen werden gesucht …');
  try {
    const p = ideasPrompt(), r = await aiCall(AI_SYS, p.user, p.max); ideaList = parseIdeas(r.text); ideaSel = new Set(ideaList.map((_, i) => i)); aiBusy = false;
    if (!ideaList.length) { toast('Keine verwertbare Antwort – nochmal versuchen oder anderes Modell wählen.'); return; } showIdeas();
  } catch (e) { aiBusy = false; toast('⚠️ ' + e.message); }
}
function showIdeas() {
  $('#modalContent').innerHTML = `<b>🎁 Ideen für deine Wunschliste</b><div style="font-size:.76rem;color:var(--muted);margin:4px 0 10px">Tippe an, was du übernehmen möchtest.</div>${ideaList.map((x, i) => `<div class="row idea" onclick="toggleIdea(${i})"><span>${ideaSel.has(i) ? '☑️' : '⬜'} ${esc(x.text)}</span><small>${SZ[x.size]}</small></div>`).join('')}<button class="btn" style="margin-top:8px" onclick="addIdeas()">Ausgewählte übernehmen (${ideaSel.size})</button><div style="height:8px"></div><button class="btn btn-sec" onclick="closeModal()">Schließen</button>`;
  $('#modal').classList.add('open');
}
function toggleIdea(i) { if (ideaSel.has(i)) ideaSel.delete(i); else ideaSel.add(i); showIdeas(); }
function addIdeas() { const n = ideaSel.size; ideaList.forEach((x, i) => { if (ideaSel.has(i)) state.wish.push({ id: rid(), text: x.text, size: x.size }); }); closeModal(); save(); toast(`${n} Ideen übernommen.`); }


/* ===== Update 5: Gewicht-Graphen, Historie, Folgemonat-Anpassung, Jahresbericht ===== */
function lineChart(o) {
  const W = 340, H = 170, L = 34, R = 10, T = 10, B = 22, ys = o.pts.map(p => p.y).concat((o.tg || []).map(p => p.y));
  if (!o.pts.length) return '<div style="font-size:.8rem;color:var(--muted);margin:8px 0">Noch keine Gewichtseinträge.</div>';
  let lo = Math.floor(Math.min(...ys) - 0.5), hi = Math.ceil(Math.max(...ys) + 0.5); if (hi - lo < 2) hi = lo + 2;
  const X = x => L + (x - o.xmin) / Math.max(1, o.xmax - o.xmin) * (W - L - R), Y = y => T + (hi - y) / (hi - lo) * (H - T - B);
  let s = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="${o.label}">`;
  for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4; s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--border)" stroke-width="1"/><text x="${L - 4}" y="${Y(v) + 3}" font-size="9" text-anchor="end" fill="var(--muted)">${v.toFixed(1).replace('.0', '')}</text>`; }
  (o.xl || []).forEach(t => { s += `<text x="${X(t.x)}" y="${H - 6}" font-size="9" text-anchor="middle" fill="var(--muted)">${t.t}</text>`; });
  if (o.tg && o.tg.length) s += `<polyline fill="none" stroke="var(--accent)" stroke-width="1.5" stroke-dasharray="4 3" points="${o.tg.map(p => `${X(p.x)},${Y(p.y)}`).join(' ')}"/>`;
  if (o.tr && o.tr.length > 1) s += `<polyline fill="none" stroke="#f59e0b" stroke-width="2" stroke-linejoin="round" points="${o.tr.map(p => `${X(p.x)},${Y(p.y)}`).join(' ')}"/>`;
  if (o.pts.length > 1) s += `<polyline fill="none" stroke="var(--primary)" stroke-width="2" stroke-linejoin="round" points="${o.pts.map(p => `${X(p.x)},${Y(p.y)}`).join(' ')}"/>`;
  s += o.pts.map(p => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="3" fill="var(--primary)"><title>${p.l}: ${p.y} kg</title></circle>`).join('');
  return s + '</svg><div style="font-size:.7rem;color:var(--muted)">━ Gewicht &nbsp; ┅ Zielgewicht' + (o.tr ? ' &nbsp; <span style="color:#f59e0b">━</span> 7-Tage-Schnitt' : '') + '</div>';
}
function weightMonthCard(ym) {
  const dim = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0).getDate(), tw = getMonthConfig(ym, state).w;
  const ks = Object.keys(state.weights).filter(d => d.startsWith(ym)).sort();
  const pts = ks.map(d => ({ x: Number(d.slice(8)), y: state.weights[d], l: d.slice(8) + '.' + d.slice(5, 7) + '.' }));
  const xl = [1, 8, 15, 22, dim].map(x => ({ x, t: x })), rows = ks.map((d, i) => {
    const w = state.weights[d], df = i ? w - state.weights[ks[i - 1]] : null;
    return `<tr><td>${d.slice(8)}.${d.slice(5, 7)}.</td><td>${Number(w).toFixed(1)} kg</td><td style="color:${df === null ? 'var(--muted)' : df > 0 ? 'var(--bad)' : 'var(--good)'}">${df === null ? '–' : (df > 0 ? '+' : '') + df.toFixed(1)}</td><td>${(w - tw > 0 ? '+' : '') + (w - tw).toFixed(1)}</td></tr>`;
  }).join('');
  return `<div class="card"><b>⚖️ Gewichtsverlauf</b>${lineChart({ pts, tg: [{ x: 1, y: tw }, { x: dim, y: tw }], xmin: 1, xmax: dim, xl, tr: wTrend(ks).map(t => ({ x: Number(t.d.slice(8)), y: t.y })), label: 'Gewichtsverlauf ' + ym })}
    ${ks.length ? `<table class="wt"><tr><th>Tag</th><th>Gewicht</th><th>zum Vortag</th><th>zum Ziel</th></tr>${rows}</table>` : ''}</div>`;
}
function weightYearChart(months) {
  const pts = [], tg = []; months.forEach((ym, i) => { const w = weightOf(ym); tg.push({ x: i + 1, y: getMonthConfig(ym, state).w }); if (w) pts.push({ x: i + 1, y: w, l: lbl(ym) }); });
  return lineChart({ pts, tg, xmin: 1, xmax: Math.max(2, months.length), xl: months.map((ym, i) => ({ x: i + 1, t: MN[Number(ym.slice(5)) - 1].slice(0, 1) })), label: 'Gewicht pro Monat' });
}

/* ---- Folgemonat anpassen (ab dem 25.) ---- */
function adjState(nx) { state.adj = state.adj || {}; return (state.adj[nx] = state.adj[nx] || { done: {}, ai: {}, asked: 0 }); }
function adjCands() {
  const t = getBerlinDate(); if (Number(t.ds.slice(8)) < 25) return null;
  const ym = t.ym, nx = nextYm(), A = adjState(nx), cN = getMonthConfig(nx, state), g = getEffectiveTargets(ym, state), out = [];
  for (const c of state.cats) {
    if (!active(c, ym) || !active(c, nx)) continue; const tg = g.eff[c.id]; if (!(tg > 0)) continue;
    const n = Math.floor(cnt(ym, c.id)); if (!(n > tg)) continue;
    const cur = cN.t[c.id], over = n - tg; let to = cur + over, why = `Du hast ${n} statt ${tg} geschafft.`;
    const o = A.ai[c.id]; if (o && o.to > cur) { to = o.to; why = o.why || why; }
    out.push({ k: c.id, name: c.name, icon: c.icon, n, t: tg, cur, to, why, over });
  }
  const lw = lastWeight(), wN = cN.w;
  if (lw && lw <= wN) { let to = Math.round((lw - 1) * 10) / 10, why = `Du wiegst schon ${lw.toFixed(1)} kg, das Ziel für ${lbl(nx)} ist ${wN}.`; const o = A.ai.weight; if (o && o.to < wN) { to = o.to; why = o.why || why; } if (to < wN) out.push({ k: 'weight', name: 'Zielgewicht', icon: '⚖️', cur: wN, to, why, w: lw }); }
  return { nx, items: out.filter(x => A.done[x.k] === undefined), A };
}
function adjApply(k) {
  const r = adjCands(); if (!r) return; const it = r.items.find(x => x.k === k); if (!it) return;
  if (k === 'weight') state.customWeights[r.nx] = it.to; else { state.customTargets[r.nx] = state.customTargets[r.nx] || {}; state.customTargets[r.nx][k] = it.to; }
  r.A.done[k] = it.to; save(); toast(`${it.name}: ${it.cur} → ${it.to} für ${lbl(r.nx)} übernommen.`);
}
function adjDismiss(k) { const r = adjCands(); if (!r) return; r.A.done[k] = -1; save(); }
async function adjAI() {
  const r = adjCands(); if (!r || aiBusy) return; const cf = aiCfg(); if (!cf.key) { toast('Erst den Schlüssel unter Ziele → KI-Auswertung eintragen.'); return; }
  const its = r.items.filter(x => x.k !== 'weight' || cf.sendWeight); if (!its.length) return;
  const lines = its.map(x => x.k === 'weight' ? `id=weight: aktuelles Gewicht ${x.w} kg, geplantes Ziel ${x.cur} kg` : `id=${x.k} (${x.name}): Monatsziel ${x.t}, geschafft ${x.n}, geplantes Ziel nächster Monat ${x.cur}`).join('\n');
  const user = `Der Monat ${lbl(getBerlinDate().ym)} geht zu Ende. Bei diesen Punkten hat der Nutzer sein Ziel übertroffen:\n${lines}\n\nAufgabe: Schlage für ${lbl(r.nx)} neue Ziele vor. Regeln: Nur Erhöhungen über dem geplanten Ziel (ganze Zahlen); beim Gewicht nur ein niedrigeres Ziel (höchstens 1,5 kg unter dem aktuellen Gewicht). Wähle je Punkt sinnvoll zwischen halber und voller Überleistung. Antworte AUSSCHLIESSLICH mit einem JSON-Array im Format [{"id":"…","to":Zahl,"why":"max. 14 Wörter"}].`;
  aiBusy = true; render();
  try {
    const res = await aiCall(AI_SYS, user, 700), m = /\[[\s\S]*\]/.exec(res.text); let a = []; try { a = JSON.parse(m ? m[0] : '[]'); } catch (e) { a = []; }
    let n = 0; if (Array.isArray(a)) a.forEach(x => {
      const it = its.find(i => i.k === (x && x.id)), to = Number(x && x.to); if (!it || !Number.isFinite(to)) return;
      if (it.k === 'weight' ? (to < it.cur && to >= it.cur - 5) : (Number.isInteger(to) && to > it.cur && to <= it.cur * 2 + 5)) { r.A.ai[it.k] = { to: it.k === 'weight' ? Math.round(to * 10) / 10 : to, why: String(x.why || '').slice(0, 120) }; n++; }
    });
    r.A.asked = 1; aiBusy = false; save(); toast(n ? `KI-Vorschläge für ${n} Punkte erhalten.` : 'Keine verwertbare KI-Antwort – die Standard-Vorschläge bleiben.');
  } catch (e) { aiBusy = false; render(); toast('⚠️ ' + e.message); }
}
function adjCard() {
  const r = adjCands(); if (!r || !r.items.length) return '';
  const cf = aiCfg();
  return `<div class="card"><b>📈 Folgemonat anpassen · ${lbl(r.nx)}</b><div style="font-size:.76rem;color:var(--muted);margin:3px 0 8px">Hier hast du dein Ziel übertroffen. Jeder Vorschlag lässt sich einzeln übernehmen.</div>
    ${r.items.map(x => `<div class="mot" style="display:flex;gap:8px;align-items:center;justify-content:space-between"><span>${x.icon} <b>${esc(x.name)}</b> ${x.cur} → <b>${x.to}</b><br><small style="color:var(--muted)">${esc(x.why)}</small></span><span style="display:flex;gap:6px"><button class="btn" style="width:auto;padding:6px 10px" onclick="adjApply('${x.k}')">Ja</button><button class="minus-btn" onclick="adjDismiss('${x.k}')">✕</button></span></div>`).join('')}
    ${cf.key && !r.A.asked && !aiBusy ? '<button class="btn btn-sec" style="margin-top:6px" onclick="adjAI()">🤖 KI-Vorschläge holen</button>' : ''}</div>`;
}

/* ---- KI: Jahresbericht, kein Tagesbericht mehr ---- */
function yearData(y) {
  const ks = Object.keys(state.reports).filter(k => k.startsWith(y)).sort(), cf = aiCfg(), cats = {};
  ks.forEach(k => state.reports[k].cats.forEach(c => { const o = cats[c.name] = cats[c.name] || { n: 0, t: 0 }; o.n += c.n; o.t += c.t; }));
  const ws = Object.keys(state.weights).filter(d => d.startsWith(y)).sort();
  return lines([`Jahr ${y}: ${ks.length} Monatsberichte`, ...ks.map(k => { const r = state.reports[k]; return `${lbl(k)}: ${r.pct} %, ${r.hrs.toFixed(0)} Std., ${r.words} Wörter, ${r.pts || 0} Punkte, beste Serie ${r.streak}, ${r.all ? 'alle Ziele geschafft' : 'nicht alle Ziele'}`; }),
    'Summe je Kategorie (geschafft/Ziel): ' + Object.keys(cats).map(n => `${n} ${fmt(cats[n].n)}/${cats[n].t}`).join('; '), `Rang: ${lvName(levelOf(totalPts()))}`,
    cf.sendWeight && ws.length ? `Gewicht: Start ${state.weights[ws[0]]} kg, Ende ${state.weights[ws[ws.length - 1]]} kg, niedrigster ${Math.min(...ws.map(d => state.weights[d]))} kg` : '']);
}
function buildPrompt(k, id) {
  if (k === 'week') return { user: `${weekData(id)}\n\nAufgabe: Schreibe den Wochenbericht (max. 170 Wörter): Highlights, Lücken und ein konkreter Plan für die kommende Woche mit Tagen und Kategorien.`, max: 600 };
  if (k === 'year') return { user: `${yearData(id)}\n\nAufgabe: Schreibe den Jahresbericht (max. 320 Wörter): Gesamtbilanz, stärkste und schwächste Bereiche, Entwicklung über die Monate, drei konkrete Ziele für das nächste Jahr und ein kurzer Zuspruch.`, max: 1000 };
  return { user: `${monthData(id)}\n\nAufgabe: Schreibe den Monatsbericht (max. 230 Wörter): Einordnung, 2–3 Ursachen aus den Daten, drei konkrete Empfehlungen für den nächsten Monat inklusive Zielzahlen (z. B. "Rudern von 8 auf 6") und ein kurzer Zuspruch.`, max: 800 };
}
function aiPending() {
  const c = aiCfg(), t = getBerlinDate(), out = []; if (!c.key) return out;
  const dow = new Date(t.ds + 'T12:00:00').getDay(), sinceMon = (dow + 6) % 7;
  if (sinceMon <= 2) { const ws = addDays(weekStart(t.ds), -7); if (ws >= '2026-11-30' && !state.ai.week[ws] && !state.aiSkip['w' + ws] && state.logs.some(l => l.date >= ws && l.date <= addDays(ws, 6))) out.push({ k: 'week', id: ws }); }
  const d = Number(t.ds.slice(8)), pm = prevYm(t.ym);
  if (d >= 2 && d <= 10 && state.reports[pm] && !state.ai.month[pm] && !state.aiSkip['m' + pm]) out.push({ k: 'month', id: pm });
  const py = String(Number(t.year) - 1);
  if (t.ds.slice(5, 7) === '01' && d >= 2 && d <= 10 && Object.keys(state.reports).some(k => k.startsWith(py)) && !state.ai.year[py] && !state.aiSkip['y' + py]) out.push({ k: 'year', id: py });
  return out;
}
function aiSkipItem(k, id) { state.aiSkip[({ week: 'w', month: 'm', year: 'y' })[k] + id] = 1; save(); }

/* ---- Historie: Jahresberichte, Monatsberichte, Wochenübersicht ---- */
function aiBlock(k, id) { const r = state.ai[k] && state.ai[k][id]; return r ? `<div style="margin-top:10px"><b>🤖 KI-Auswertung</b><div class="aitext">${mdLite(r.text)}</div><div style="font-size:.7rem;color:var(--muted)">${esc(r.model)}</div></div>` : ''; }
function vHist() {
  const ys = Object.keys(state.ai.year).sort().reverse(), ws = Object.keys(state.ai.week).sort().reverse();
  const yr = ys.length ? ys.map(y => `<details style="margin-top:8px"><summary style="font-size:.9rem"><b>Jahr ${y}</b></summary>${aiBlock('year', y)}</details>`).join('') : '<div style="font-size:.8rem;color:var(--muted);margin-top:6px">Der erste Jahresbericht (2026) erscheint Anfang Januar 2027, sobald du ihn bestätigst.</div>';
  const wk = ws.length ? ws.map(id => `<details style="margin-top:8px"><summary style="font-size:.86rem">Woche ${id.slice(8)}.${id.slice(5, 7)}. – ${addDays(id, 6).slice(8)}.${addDays(id, 6).slice(5, 7)}.</summary>${aiBlock('week', id)}</details>`).join('') : '<div style="font-size:.8rem;color:var(--muted);margin-top:6px">Noch keine Wochenübersicht. Sie wird montags angeboten.</div>';
  return `<div class="card"><b>🏆 Jahresberichte</b>${yr}</div><div class="sec">📅 Monatsberichte</div>${vHistBase()}<div class="card"><b>🗓️ Wochenübersichten</b>${wk}</div>`;
}


/* ===== Update 6: Kraft-Gruppe, Fokus mit Tempo, Maxima, Prognose-Karten ===== */
/* Maximum pro Tag (nur für die Rechnung "noch möglich?", Eintragen geht immer mehr) */
const DMAX = {
  bike: { u: 4 }, row: { m: 20 }, dumb: { m: 10 }, band: { m: 10 }, heather: { m: 20 }, kraft: { u: 4 },
  w_short: { m: 30 }, w_day: { m: 60 }, w_we: { m: 180, f: 0.85 }, corr: { m: 30 }, book: { m: 15 }, manga: { m: 15 }, movie: { u: 1 }, clean: { u: 1 }, zero: { u: 1 }, kcal: { u: 1 }
};
function unitOf(c, cfg) { return c.kind === 'pc' ? (c.pcMin > 0 ? c.pcMin : 1) : (cfg.d[c.id] || 30); }
function maxUnits(c, s, unit) {
  const m = DMAX[c.id]; if (!m) return Infinity;
  if (m.u !== undefined) return m.u;
  if (m.f !== undefined) return m.f; /* Bruchteil eines Blocks pro Tag, unabhängig von der Blockdauer */
  return Math.max(1, m.m / unit);
}
const kraftMembers = c => c.members.map(id => state.cats.find(x => x.id === id)).filter(Boolean);
function kraftParts(ym) {
  const k = state.cats.find(c => c.group); if (!k) return null;
  const g = getEffectiveTargets(ym, state), cfg = getMonthConfig(ym, state), T = g.eff[k.id], f = cfg.t[k.id] ? T / cfg.t[k.id] : 1;
  return { k, T, parts: kraftMembers(k).map(m => ({ c: m, min: ((state.customKMins || {})[ym] || {})[m.id] ?? Math.floor(k.mins[m.id] * f + 1e-9), nom: k.mins[m.id], done: state.logs.filter(l => l.cat === m.id && l.date.startsWith(ym)).reduce((s, l) => s + (l.m || 0), 0) / 10 })) };
}
function planEntries(ym, cfg, g) {
  const out = [];
  for (const c of state.cats) {
    if (!active(c, ym) || c.grp) continue;
    if (c.group) {
      const T = g.eff[c.id]; if (!T) continue; const S = Object.values(c.mins).reduce((a, b) => a + b, 0);
      for (const m of kraftMembers(c)) { const unit = cfg.d[m.id] || m.defMin || 10; out.push({ c: m, t: c.mins[m.id] * T / S * 10 / unit, unit }); }
      continue;
    }
    if (isFilm(c)) continue; const t = g.eff[c.id]; if (!t) continue;
    out.push({ c, t, unit: c.kind === 'pc' ? c.pcMin : (cfg.d[c.id] || 30) });
  }
  return out;
}

/* ---- Fokus: Tempo = Restmuss in % geteilt durch Restzeit in % ---- */
const FK = { done: '🟩', s2: '🟢', s3: '🟡', s4: '🟡', s5: '🟠', s6: '🟠', s7: '🔴', s8: '🔴', s9: '🟣', x: '✖️', none: '⚪' };
const FKC = { done: '#00e640', s2: '#3cc846', s3: '#fad71e', s4: '#ffaa14', s5: '#ff7d14', s6: '#fa501e', s7: '#e12328', s8: '#be0a23', s9: '#5b0f8c', x: '#450a0a', none: 'transparent' };
const FKN = { done: 'Erreicht', s2: 'Weit vorn', s3: 'Im Plan', s4: 'Leicht knapp', s5: 'Knapp', s6: 'Eng', s7: 'Kritisch', s8: 'Sehr kritisch', s9: 'Letzte Chance', x: 'Nicht mehr möglich' };
const FK_TEMPO = [0.85, 1.0, 1.1, 1.2, 1.3, 1.45, 1.6, 2.0], FK_AU = [0.30, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95, 1.0], FK_COL = [12.5, 25, 37.5, 50, 62.5, 75, 87.5, 100];
const fkOk = t => Array.isArray(t) && t.length === 8 && t.every((v, i) => v > 0 && (i === 0 || v > t[i - 1]));
const fkCol = () => (fkOk(state.fokusCol) ? state.fokusCol : FK_COL);
/* feste Umrechnung auf 0-100 (jede der 8 Stufen = 12,5 Punkte, dazwischen linear) */
const fkPts = (v, th) => { if (!(v > 0)) return 0; let lo = 0; for (let i = 0; i < 8; i++) { if (v <= th[i] + 1e-9) return Math.min(100, (i + (v - lo) / (th[i] - lo)) * 12.5); lo = th[i]; } return 99; };
const fkScore = (tempo, au) => Math.max(fkPts(tempo, FK_TEMPO), fkPts(au, FK_AU));
const fkIdx = (v, th) => { for (let i = 0; i < 8; i++) if (v <= th[i] + 1e-9) return i; return 7; };
const fkStage = i => 's' + (i + 2), fkRank = l => (l === 'done' || l === 'none') ? -1 : l === 'x' ? 99 : parseInt(l.slice(1), 10);
function fokus(c, ym, today) {
  const cur = getBerlinDate(); ym = ym || cur.ym; today = today || cur.ds;
  const g = getEffectiveTargets(ym, state), cfg = getMonthConfig(ym, state), T = g.eff[c.id];
  if (!(T > 0)) return { lvl: 'none' };
  const n = cnt(ym, c.id), open = Math.max(0, T - n), unit = unitOf(c, cfg), ty = c.group ? 'any' : catType(c);
  if (ym > cur.ym) today = ym + '-01';
  const usable = []; for (let d = 1; d <= g.daysInMonth; d++) { const s = `${ym}-${pad(d)}`; if (!isSick(s) && !isOff(s)) usable.push(s); }
  const el = s => ty === 'any' || (ty === 'we' ? isWE(s) : !isWE(s));
  const Dtot = usable.filter(el).length, remAll = usable.filter(s => s >= today), Rel = remAll.filter(el).length;
  const todayL = id => state.logs.filter(l => l.date === today && l.cat === id), todayMin = id => todayL(id).reduce((q, l) => q + (l.m || 0), 0);
  const capDays = ['w_day', 'w_we'].includes(c.id) ? remAll.filter(el) : remAll;
  const capOf = (cc, u, tu) => capDays.reduce((q, x) => { const mu = maxUnits(cc, x, u); return q + (x === today ? Math.max(0, mu - tu) : mu); }, 0);
  const tdU = c.group ? kraftMembers(c).reduce((q, m) => q + todayMin(m.id), 0) / 10 : (c.kind === 'pc' ? todayL(c.id).length : todayMin(c.id) / unit);
  const timeShare = Dtot > 0 ? Rel / Dtot : 0, tempoOf = (o, tt) => (tt > 0 && o > 0) ? (timeShare > 0 ? (o / tt) / timeShare : 99) : 0;
  const cap0 = capOf(c, unit, tdU), auOf = (o, cp) => o <= 0 ? 0 : (cp > 1e-9 ? o / cp : 99);
  let tempo = tempoOf(open, T), imp = open > cap0 + 1e-9, au = auOf(open, cap0), need = [];
  if (c.group) {
    for (const p of kraftParts(ym).parts) {
      const o = Math.max(0, p.min - p.done); if (o <= 0) continue;
      need.push({ name: p.c.name, open: Math.round(o * 10) / 10 }); tempo = Math.max(tempo, tempoOf(o, p.min));
      const perDay = DMAX[p.c.id].m / 10, tp = todayMin(p.c.id) / 10, capPts = remAll.reduce((q, x) => q + (x === today ? Math.max(0, perDay - tp) : perDay), 0);
      if (o > capPts + 1e-9) imp = true; au = Math.max(au, auOf(o, capPts));
    }
  }
  if (open <= 0 && !need.length) return { lvl: 'done', tempo: 0, open: 0, Rel };
  if (open <= 0) open = 0;
  let lvl, score = 100;
  if (imp || (ym < cur.ym)) lvl = 'x'; else { score = fkScore(tempo, au); if (ym === cur.ym && today === cur.ds) { const we = wkEntries(ym).find(e => e.id === c.id), wsc = we ? wkScore(we, today) : null; if (wsc != null) score = Math.max(score, wsc); } lvl = fkStage(fkIdx(score, fkCol())); }
  return { lvl, tempo, au, score, open, Rel, need };
}
const fkColor = c => FKC[fokus(c).lvl] || 'transparent';
const fkDot = c => FK[fokus(c).lvl] || '';
const fkBadge = c => { const f = fokus(c); return f.lvl === 'none' || f.lvl === 'done' ? ovBadge(c) : `<span class="fkb" title="Tempo ${f.tempo.toFixed(2)} · Auslastung ${Math.round(f.au * 100)} %">${FK[f.lvl]}${f.lvl === 'x' ? '' : ' ' + Math.round(f.score)}</span>`; };
function catStatus(ym, ds, c) {
  const f = fokus(c, ym, ds), rt = esc(rw(ym, c.id).text) || 'noch keine Belohnung festgelegt';
  let hint;
  if (f.lvl === 'none') return { lvl: 'none', tempo: 0, txt: `${c.icon} ${c.name}: kein Ziel diesen Monat.` };
  if (f.lvl === 'done') hint = 'Ziel erreicht – ' + (rw(ym, c.id).got ? 'Belohnung eingelöst.' : 'Belohnung wartet!');
  else if (f.lvl === 'x') hint = 'rechnerisch nicht mehr erreichbar – hol trotzdem so viel wie möglich raus.';
  else hint = `noch ${fmt(Math.round(f.open * 10) / 10)}×${durTxt(ym, c)} in ${f.Rel} Tagen · Fokus-Wert ${Math.round(f.score)} (Tempo ${f.tempo.toFixed(3)} · Auslastung ${Math.round(f.au * 100)} %)${f.need && f.need.length ? ' · Minimum fehlt: ' + f.need.map(x => `${x.name} ${x.open}`).join(', ') : ''}`;
  return { lvl: f.lvl, tempo: f.tempo || 0, score: f.score || 0, rank: fkRank(f.lvl), txt: `${c.icon} ${c.name}: ${hint} 🎁 ${rt}` };
}
function fkSnap(L, ds) {
  const o = {}; L.forEach(x => { if (x.lvl !== 'none') o[x.c.id] = x.lvl; });
  state.fkLog = state.fkLog || {}; if (JSON.stringify(state.fkLog[ds]) !== JSON.stringify(o)) { state.fkLog[ds] = o; persist(); }
}
function motivHtml(a) {
  const L = CATS.map(c => ({ c, ...catStatus(a.ym, a.ds, c) }));
  if (a.ds === getBerlinDate().ds) fkSnap(L, a.ds);
  const rank = x => x.lvl === 'x' ? 1 : (x.lvl === 'done' || x.lvl === 'none') ? 2 : 0;
  L.sort((x, y) => rank(x) - rank(y) || y.score - x.score || y.tempo - x.tempo);
  const urg = L.filter(x => ['s4', 's5', 's6', 's7', 's8', 's9'].includes(x.lvl)).slice(0, 3), xs = L.filter(x => x.lvl === 'x'), ms = monthStats(a.ym);
  return `<div class="card"><b>🔥 Fokus</b><div style="font-size:.72rem;color:var(--muted);margin:2px 0 4px">Sortiert nach Fokus-Wert 0–100 (schlechtere von Tempo und Auslastung). 🟩 erreicht · 🟢 vorn · 🟡 im Plan · 🟠 knapp · 🔴 kritisch · 🟣 letzte Chance · ✖️ nicht mehr möglich</div>
    ${urg.length ? urg.map(x => `<div class="mot">${FK[x.lvl]} ${x.txt}</div>`).join('') : '<div class="mot">🟢 Alles im Plan – weiter so!</div>'}
    ${xs.length ? `<div class="mot" style="color:var(--muted)">${xs.map(x => `✖️ ${x.c.icon} ${esc(x.c.name)}`).join(' · ')} – nicht mehr erreichbar</div>` : ''}
    <details style="margin-top:6px"><summary style="font-size:.8rem;color:var(--muted)">Alle Kategorien</summary>${L.map(x => `<div class="mot">${FK[x.lvl]} ${x.txt}</div>`).join('')}</details>
    <div class="mot">🏆 Gesamtziel (${ms.pct} % aller Einheiten): 🎁 ${esc(rw(a.ym, 'total').text) || 'noch keine Belohnung festgelegt'}</div></div>`;
}
function setFokusCol(i, v) {
  const n = parseFloat(String(v).replace(',', '.')); if (!(n > 0)) { render(); return; } const t = [...fkCol()]; t[i] = Math.min(100, n);
  if (!fkOk(t)) { toast('Die Werte müssen aufsteigend sein (max. 100).'); render(); return; } state.fokusCol = t; save();
}
function fokusCard() {
  const t = fkCol(), nm = ['s2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'];
  const dot = k => `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${FKC[k]};margin-right:6px;vertical-align:-1px"></span>`;
  return `<div class="card"><b>🎯 Fokus-Farben</b><div style="font-size:.74rem;color:var(--muted);margin:4px 0 8px">Der <b>Fokus-Wert (0–100)</b> ist der höhere Wert aus <b>Tempo</b> (Restmuss in % ÷ Restzeit in %) und <b>Auslastung</b> (offen ÷ noch mögliche Einheiten bei den Tages-Maxima). Die Umrechnung ist fest. Hier legst du fest, bis zu welchem Fokus-Wert welche Farbe gilt. ✖️ = rechnerisch nicht mehr möglich.</div>
    <div class="row" style="margin-bottom:4px"><span>${dot('done')}Erreicht</span><span style="width:34%;color:var(--muted)">Ziel geschafft</span></div>
    ${nm.map((k, i) => `<div class="row" style="margin-bottom:4px"><span>${dot(k)}${FKN[k]} bis</span><span style="width:34%"><input type="number" step="2.5" min="1" max="100" value="${t[i]}" onchange="setFokusCol(${i},this.value)"></span></div>`).join('')}
    <div style="font-size:.76rem;color:var(--muted);margin:4px 0 8px">Tempo-Anker: 0,85 / 1,0 / 1,1 / 1,2 / 1,3 / 1,45 / 1,6 / 2,0 · Auslastung-Anker: 30 / 45 / 55 / 65 / 75 / 85 / 95 / 100 %</div><button class="btn btn-sec" onclick="state.fokusCol=null;save()">Auf Vorschlag zurücksetzen</button></div>`;
}

/* ---- Kraft & Heather auf "Heute" ---- */
function kraftCard(a) {
  const kp = kraftParts(a.ym), c = kp.k, n = cnt(a.ym, c.id), t = kp.T, p = t ? Math.min(100, n / t * 100) : 0, done = t > 0 && n >= t;
  const row = x => { const td = state.logs.filter(l => l.date === a.ds && l.cat === x.c.id).reduce((s, l) => s + (l.m || 0), 0), ok = x.done >= x.min;
    return `<div class="row" style="margin:6px 0;font-size:.85rem"><span>${ok ? '✅' : '▫️'} ${x.c.icon} <b>${esc(x.c.name)}</b> ${fmt(Math.round(x.done * 10) / 10)}/${x.min} Pkt. <span style="color:var(--muted)">(heute ${td} Min.)</span></span><span style="display:flex;gap:6px"><button class="minus-btn" onclick="remLog('${x.c.id}')">−</button><button class="add-btn" style="width:auto;padding:4px 14px" onclick="addLog('${x.c.id}')">+</button></span></div>`; };
  return `<div class="task-card ${done ? 'done' : ''}${fkCls(c)}" style="grid-column:1/-1;border-left:5px solid ${fkColor(c)}${fkVars(c)}">${fkScene(c)}<div class="task-top"><span class="task-icon">${c.icon}</span></div>
    <div class="task-title">${esc(c.name)}${isPrio(a.ym, c) ? ' ⭐' : ''}</div><div class="task-sub">1 Punkt = 10 Min. · jeder Teil hat ein Minimum</div>
    <div class="prog-bg"><div class="prog-fill" style="width:${p}%"></div></div><div class="task-foot"><span>${fmt(n)}/${t} ${fkBadge(c)}</span></div>${wkBar(c, a)}${kp.parts.map(row).join('')}</div>`;
}

/* ---- Backup-Erinnerung, Gewichts-Trend, Fertig-Datum ---- */
function backupCard() {
  const d = Math.floor((Date.now() - state.lastBackup) / 86400000); if (d < 7) return '';
  return `<div class="card rem rem1"><b>💾 Letztes Backup vor ${d} Tagen</b><div style="font-size:.8rem;margin:3px 0 8px">Deine Daten liegen nur auf diesem Handy. Sichere sie kurz.</div><button class="btn" onclick="shareBackup()">Jetzt Backup teilen / speichern</button></div>`;
}
function wTrend(ks) {
  return ks.map(d => { const lo = addDays(d, -6), v = Object.keys(state.weights).filter(x => x >= lo && x <= d).map(x => state.weights[x]); return { d, y: Math.round(v.reduce((a, b) => a + b, 0) / v.length * 100) / 100 }; });
}
function bookForecast() {
  const b = state.book, goal = b.totalPages * b.wpp, have = bookWords(), rem = goal - have, cur = getBerlinDate(), WPH = 250;
  if (rem <= 0) return '<div class="card"><b>📅 Fertig-Datum</b><div style="font-size:.85rem;margin-top:6px">🎉 Das Wortziel ist erreicht!</div></div>';
  const fmtD = ds => ds.slice(8) + '.' + ds.slice(5, 7) + '.' + ds.slice(0, 4);
  const wCats = state.cats.filter(c => c.id.startsWith('w_')), mk = allMonths().filter(m => m >= cur.ym); let left = rem, plan = null;
  for (const ym of mk) {
    const cfg = getMonthConfig(ym, state), g = getEffectiveTargets(ym, state); let min = wCats.filter(c => active(c, ym)).reduce((s, c) => s + g.eff[c.id] * (cfg.d[c.id] || 0), 0);
    if (ym === cur.ym) min = Math.max(0, min - state.logs.filter(l => l.date.startsWith(ym) && wCats.some(c => c.id === l.cat)).reduce((s, l) => s + (l.m || 0), 0));
    const words = min * WPH / 60; if (words <= 0) continue;
    if (left <= words) { const frac = left / words, st = ym === cur.ym ? cur.ds : ym + '-01', dim = g.daysInMonth, span = ym === cur.ym ? Math.max(1, dim - Number(cur.ds.slice(8)) + 1) : dim; plan = fmtD(addDays(st, Math.min(span - 1, Math.round(frac * span)))); break; } left -= words;
  }
  const from = addDays(cur.ds, -28), wl = state.logs.filter(l => l.date >= from && l.date < cur.ds && l.cat.startsWith('w_'));
  const perDay = wl.reduce((s, l) => s + (l.w > 0 ? l.w : (l.m || 0) * WPH / 60), 0) / 28;
  const pace = perDay > 0 ? (rem / perDay > 1500 ? 'nach 2029' : fmtD(addDays(cur.ds, Math.ceil(rem / perDay)))) : null;
  return `<div class="card"><b>📅 Fertig-Datum</b><div style="font-size:.84rem;margin:6px 0">Noch ${Math.round(rem).toLocaleString('de-DE')} Wörter bis zum Ziel.</div>
    <div class="mot">🎯 <b>Wenn du deine Monatsziele schaffst:</b> ${plan || 'nach 2029'}</div><div class="mot">🏃 <b>Bei deinem Tempo der letzten 28 Tage:</b> ${pace || 'noch zu wenig Daten'}${pace ? ` <span style="color:var(--muted)">(≈ ${Math.round(perDay)} Wörter/Tag)</span>` : ''}</div>
    <div style="font-size:.72rem;color:var(--muted)">Rechnung: 250 Wörter pro Stunde Schreiben, Korrektur zählt nicht. Der Fortschritt oben zählt nur Wörter, die du beim Eintragen angibst.</div></div>`;
}

/* ---- Folgemonat: 25 % des Überschusses, kaufmännisch gerundet ---- */
function adjCands() {
  const t = getBerlinDate(); if (Number(t.ds.slice(8)) < 25) return null;
  const ym = t.ym, nx = nextYm(), A = adjState(nx), cN = getMonthConfig(nx, state), g = getEffectiveTargets(ym, state), out = [];
  for (const c of state.cats) {
    if (!active(c, ym) || !active(c, nx) || c.grp) continue; const tg = g.eff[c.id]; if (!(tg > 0)) continue;
    const n = Math.floor(cnt(ym, c.id)); if (!(n > tg)) continue;
    const cur = cN.t[c.id], over = n - tg, add = Math.floor(over * 0.25 + 0.5); if (add < 1) continue;
    let to = cur + add, why = `Du hast ${n} statt ${tg} geschafft. 25 % vom Überschuss (${over}) sind +${add}.`;
    const o = A.ai[c.id]; if (o && o.to > cur && Math.abs(o.to - to) <= 1) { to = o.to; why = o.why || why; }
    out.push({ k: c.id, name: c.name, icon: c.icon, n, t: tg, cur, to, why, over, rule: cur + add });
  }
  const lw = lastWeight(), wN = cN.w;
  if (lw && lw <= wN) { let to = Math.round((lw - 1) * 10) / 10, why = `Du wiegst schon ${lw.toFixed(1)} kg, das Ziel für ${lbl(nx)} ist ${wN}.`; const o = A.ai.weight; if (o && o.to < wN) { to = o.to; why = o.why || why; } if (to < wN) out.push({ k: 'weight', name: 'Zielgewicht', icon: '⚖️', cur: wN, to, why, w: lw }); }
  return { nx, items: out.filter(x => A.done[x.k] === undefined), A };
}
function fkDays(ym, id) { const L = Object.keys(state.fkLog || {}).filter(d => d.startsWith(ym)); if (L.length < 5) return null; return { n: L.length, bad: L.filter(d => ['o', 'r', 's6', 's7', 's8', 's9'].includes(state.fkLog[d][id])).length, good: L.filter(d => ['g', 's2', 's3', 'done'].includes(state.fkLog[d][id])).length }; }
async function adjAI() {
  const r = adjCands(); if (!r || aiBusy) return; const cf = aiCfg(); if (!cf.key) { toast('Erst den Schlüssel unter Ziele → KI-Auswertung eintragen.'); return; }
  const its = r.items.filter(x => x.k !== 'weight' || cf.sendWeight); if (!its.length) return; const ym = getBerlinDate().ym;
  const lines2 = its.map(x => { if (x.k === 'weight') return `id=weight: aktuelles Gewicht ${x.w} kg, geplantes Ziel ${x.cur} kg`; const f = fkDays(ym, x.k); return `id=${x.k} (${x.name}): Monatsziel ${x.t}, geschafft ${x.n}, geplantes Ziel nächster Monat ${x.cur}, Regelvorschlag ${x.rule}${f ? `, an ${f.bad} von ${f.n} Tagen im Rückstand (Orange/Rot/Violett)` : ''}`; }).join('\n');
  const user = `Der Monat ${lbl(ym)} geht zu Ende. Bei diesen Punkten hat der Nutzer sein Ziel übertroffen:\n${lines2}\n\nAufgabe: Prüfe den Regelvorschlag (25 % des Überschusses, gerundet) für ${lbl(r.nx)}. Du darfst ihn bestätigen oder um höchstens 1 verändern und musst kurz begründen. Beim Gewicht nur ein niedrigeres Ziel (höchstens 1,5 kg unter dem aktuellen Gewicht). Antworte AUSSCHLIESSLICH mit einem JSON-Array im Format [{"id":"…","to":Zahl,"why":"max. 14 Wörter"}].`;
  aiBusy = true; render();
  try {
    const res = await aiCall(AI_SYS, user, 700), m = /\[[\s\S]*\]/.exec(res.text); let a = []; try { a = JSON.parse(m ? m[0] : '[]'); } catch (e) { a = []; }
    let n = 0; if (Array.isArray(a)) a.forEach(x => {
      const it = its.find(i => i.k === (x && x.id)), to = Number(x && x.to); if (!it || !Number.isFinite(to)) return;
      if (it.k === 'weight' ? (to < it.cur && to >= it.cur - 5) : (Number.isInteger(to) && to > it.cur && Math.abs(to - it.rule) <= 1)) { r.A.ai[it.k] = { to: it.k === 'weight' ? Math.round(to * 10) / 10 : to, why: String(x.why || '').slice(0, 120) }; n++; }
    });
    r.A.asked = 1; aiBusy = false; save(); toast(n ? `KI-Prüfung für ${n} Punkte erhalten.` : 'Keine verwertbare KI-Antwort – die Regel-Vorschläge bleiben.');
  } catch (e) { aiBusy = false; render(); toast('⚠️ ' + e.message); }
}
function kraftDurRow(ym) {
  const k = state.cats.find(c => c.group); if (!k) return ''; const cfg = getMonthConfig(ym, state), dis = goalMode(ym) === 'locked' ? 'disabled' : '', kp = kraftParts(ym);
  return `<div style="font-size:.74rem;color:var(--muted);margin:2px 0 4px">Mindestpunkte je Teil im Monat (1 Punkt = 10 Min.)</div>${kp.parts.map(p => `<div class="row" style="margin-bottom:4px"><span>${p.c.icon} ${esc(p.c.name)}</span><span style="display:flex;gap:6px;align-items:center;width:46%"><input type="number" min="0" ${dis} value="${p.min}" onchange="setKMin('${p.c.id}',this.value)"><span style="font-size:.72rem;color:var(--muted);white-space:nowrap">Pkt. = ${p.min * 10} Min.</span></span></div>`).join('')}${kp.parts.reduce((q, p) => q + p.min, 0) > kp.T ? `<div style="font-size:.74rem;color:var(--bad);margin-bottom:4px">⚠️ Die Minima (${kp.parts.reduce((q, p) => q + p.min, 0)}) sind größer als das Ziel (${kp.T}).</div>` : ''}
    <div style="font-size:.74rem;color:var(--muted);margin-bottom:4px">Standard-Minuten je Eintrag</div>${kraftMembers(k).map(m => `<div class="row" style="margin-bottom:4px"><span>${m.icon} ${esc(m.name)}</span><span style="width:30%"><input type="number" list="durs" ${dis} value="${cfg.d[m.id]}" onchange="setD('${m.id}',this.value)"></span></div>`).join('')}<div style="height:8px"></div>`;
}


/* ===== Update 7: Jahresplan Zielgewicht bearbeiten ===== */
const planBase = ym => (state.planW && state.planW[ym] !== undefined) ? state.planW[ym] : (PLAN[ym] || PLAN['2027-12']).w;
const canEditPlan = y => getBerlinDate().ds <= `${y}-01-15`;
function setPlanW(ym, v) {
  const y = ym.slice(0, 4), n = parseFloat(String(v).replace(',', '.')); if (!canEditPlan(y) || !(n > 30 && n < 400)) { render(); return; }
  state.planW = state.planW || {}; state.planW[ym] = Math.round(n * 10) / 10; state.planSeen = state.planSeen || {}; state.planSeen[y] = 1; save();
}
function planSeenOk(y) { state.planSeen = state.planSeen || {}; state.planSeen[y] = 1; save(); }
function planYearCard() {
  const y = selYear, ed = canEditPlan(y), ms = allMonths().filter(k => k.startsWith(y));
  return `<div class="card"><b>🎯 Jahresplan Zielgewicht ${y}</b><div style="font-size:.74rem;color:var(--muted);margin:4px 0 8px">${ed ? `Das Zielgewicht je Monat legst du bis zum 15.01.${y} fest. Danach ist der Jahresplan gesperrt. Dein Monatsziel unter „Ziele“ kannst du weiter anpassen.` : `🔒 Gesperrt seit dem 16.01.${y}.`}</div>
    ${ms.map(ym => `<div class="row" style="margin-bottom:4px"><span>${lbl(ym)}</span><span style="width:30%"><input type="number" step="0.1" ${ed ? '' : 'disabled'} value="${planBase(ym)}" onchange="setPlanW('${ym}',this.value)"></span></div>`).join('')}
    ${ed && Number(y) > 2026 && !(state.planSeen || {})[y] ? `<button class="btn btn-sec" style="margin-top:6px" onclick="planSeenOk('${y}')">Plan so lassen</button>` : ''}</div>`;
}
function planRemind() {
  const t = getBerlinDate(), y = t.ds.slice(0, 4); if (t.ds < `${y}-01-01` || t.ds > `${y}-01-15` || y < '2027') return '';
  if ((state.planSeen || {})[y]) return '';
  const left = 16 - Number(t.ds.slice(8));
  return `<div class="card rem rem${left <= 2 ? 2 : left <= 5 ? 1 : 0}" onclick="goTab('year',4)"><b>🎯 Jahresplan ${y} festlegen</b><div style="font-size:.8rem;margin-top:3px">Zielgewicht je Monat – noch ${left} Tag${left > 1 ? 'e' : ''} (bis 15.01.). Tippen zum Eintragen.</div></div>`;
}


/* ===== Update 8: Jahresgraph Gewicht mit 52 Wochen ===== */
function isoWeeks(y) {
  const d = new Date(`${y}-01-04T12:00:00`); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const out = [];
  for (;;) { const s = d.toISOString().slice(0, 10); if (addDays(s, 3).slice(0, 4) !== String(y)) break; out.push(s); d.setDate(d.getDate() + 7); }
  return out;
}
function smoothPath(pts, X, Y) {
  const n = pts.length; if (n < 2) return ''; const d = [], m = [];
  for (let k = 0; k < n - 1; k++) d.push((pts[k + 1].y - pts[k].y) / (pts[k + 1].x - pts[k].x || 1));
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (let k = 1; k < n - 1; k++) m[k] = d[k - 1] * d[k] <= 0 ? 0 : (d[k - 1] + d[k]) / 2;
  for (let k = 0; k < n - 1; k++) { if (d[k] === 0) { m[k] = 0; m[k + 1] = 0; continue; } const a = m[k] / d[k], b = m[k + 1] / d[k], s = a * a + b * b; if (s > 9) { const t = 3 / Math.sqrt(s); m[k] = t * a * d[k]; m[k + 1] = t * b * d[k]; } }
  let p = `M${X(pts[0].x)},${Y(pts[0].y)}`;
  for (let k = 0; k < n - 1; k++) { const h = pts[k + 1].x - pts[k].x; p += ` C${X(pts[k].x + h / 3)},${Y(pts[k].y + m[k] * h / 3)} ${X(pts[k + 1].x - h / 3)},${Y(pts[k + 1].y - m[k + 1] * h / 3)} ${X(pts[k + 1].x)},${Y(pts[k + 1].y)}`; }
  return p;
}
function weightYearChart() {
  const y = selYear, wk = isoWeeks(y), N = wk.length, W = 340, H = 200, L = 34, R = 10, T = 10, B = 22;
  const idxOf = ds => { let r = 0; wk.forEach((s, i) => { if (s <= ds) r = i; }); return r; };
  const avg = wk.map((s, i) => { const e = addDays(s, 6), v = Object.keys(state.weights).filter(d => d >= s && d <= e).map(d => state.weights[d]); return v.length ? { x: i, y: Math.round(v.reduce((a, b) => a + b, 0) / v.length * 100) / 100, l: `KW ${i + 1}` } : null; }).filter(Boolean);
  const plan = [], adj = [], prev = prevYm(`${y}-01`);
  if (prev >= '2026-12') { plan.push({ x: 0, y: planBase(prev) }); adj.push({ x: 0, y: getMonthConfig(prev, state).w }); }
  for (let m = 1; m <= 12; m++) {
    const ym = `${y}-${pad(m)}`; if (ym < '2026-12') continue; const last = `${ym}-${pad(new Date(Number(y), m, 0).getDate())}`, i = idxOf(last);
    if (plan.length && plan[plan.length - 1].x === i) { plan[plan.length - 1].y = planBase(ym); adj[adj.length - 1].y = getMonthConfig(ym, state).w; } else { plan.push({ x: i, y: planBase(ym) }); adj.push({ x: i, y: getMonthConfig(ym, state).w }); }
  }
  const ys = [...avg, ...plan, ...adj].map(p => p.y);
  if (!ys.length) return '<div style="font-size:.8rem;color:var(--muted);margin:8px 0">Noch keine Daten für dieses Jahr.</div>';
  let lo = Math.floor(Math.min(...ys) - 0.5), hi = Math.ceil(Math.max(...ys) + 0.5); if (hi - lo < 2) hi = lo + 2;
  const X = x => L + x / Math.max(1, N - 1) * (W - L - R), Y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  let s = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Gewicht pro Woche ${y}">`;
  for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4; s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--border)"/><text x="${L - 4}" y="${Y(v) + 3}" font-size="9" text-anchor="end" fill="var(--muted)">${v.toFixed(1).replace('.0', '')}</text>`; }
  for (let m = 1; m <= 12; m++) s += `<text x="${X(idxOf(`${y}-${pad(m)}-01`))}" y="${H - 6}" font-size="9" fill="var(--muted)">${MN[m - 1].slice(0, 1)}</text>`;
  const line = (pts, col, dash) => pts.length > 1 ? `<path d="${smoothPath(pts, X, Y)}" fill="none" stroke="${col}" stroke-width="2" ${dash ? 'stroke-dasharray="5 3"' : ''}/>` : pts.map(p => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="3" fill="${col}"/>`).join('');
  s += line(plan, 'var(--text)', false) + line(adj, '#ef4444', false);
  if (avg.length > 1) s += `<polyline fill="none" stroke="var(--primary)" stroke-width="2" stroke-linejoin="round" points="${avg.map(p => `${X(p.x)},${Y(p.y)}`).join(' ')}"/>`;
  s += avg.map(p => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="2.5" fill="var(--primary)"><title>${p.l}: ${p.y} kg</title></circle>`).join('');
  return s + `</svg><div style="font-size:.72rem;color:var(--muted)"><span style="color:var(--text)">━</span> Jahresplan &nbsp; <span style="color:#ef4444">━</span> angepasstes Ziel &nbsp; <span style="color:var(--primary)">━</span> Gewicht (Wochenschnitt, ${N} Wochen)</div>`;
}


/* ===== Update 11: Wochenminimum (Mo-So), Karten, Punkte ===== */
const WK_START = '2026-12-07', WK_EFFECT = '2027-01';
const WK_DEF = { bike: 4, row: 1, kraft: 2, write: 180, book: 2, manga: 2, movie: 1, clean: 2, zero: 2, kcal: 3 };
const WK_WRITE = ['w_short', 'w_day', 'w_we', 'corr'];
function wkEntries(ym) {
  const out = [];
  if (state.cats.some(c => WK_WRITE.includes(c.id) && active(c, ym))) out.push({ id: 'write', name: 'Schreiben (Summe)', icon: '✍️', kind: 'mins' });
  for (const c of state.cats) { if (!active(c, ym) || c.grp || WK_WRITE.includes(c.id)) continue; out.push({ id: c.id, name: c.name, icon: c.icon, kind: c.group ? 'group' : c.kind, c }); }
  return out;
}
const wkMin = (ym, id) => { const v = (state.customWeekly || {})[ym] && state.customWeekly[ym][id]; return v !== undefined ? v : (WK_DEF[id] || 0); };
function wkCount(e, from, to, ym) {
  const L = state.logs.filter(l => l.date >= from && l.date <= to);
  if (e.id === 'write') return L.reduce((s, l) => s + (WK_WRITE.includes(l.cat) ? (l.m || 0) : 0), 0);
  if (e.kind === 'group') return L.reduce((s, l) => s + (e.c.members.includes(l.cat) ? (l.m || 0) : 0), 0) / 10;
  const X = L.filter(l => l.cat === e.id);
  if (e.kind === 'pc') return X.length;
  const d = getMonthConfig(ym, state).d[e.id] || 30; return X.reduce((s, l) => s + (l.m || 0), 0) / d;
}
const wkUsable = ws => Array.from({ length: 7 }, (_, k) => addDays(ws, k)).filter(d => !isSick(d) && !isOff(d));
function wkInfo(ws, e) {
  const ym = ws.slice(0, 7), min = wkMin(ym, e.id), we = addDays(ws, 6), us = wkUsable(ws).length;
  const n = Math.round(wkCount(e, ws, we, ym) * 100) / 100;
  return { ws, ym, min, n, usable: us, waived: !(min > 0) || us < 3, ended: we < getBerlinDate().ds, met: n >= min - 1e-9 };
}
function wkMisses(ym, e) {
  const out = []; if (ym < '2026-12') return out;
  for (let ds = ym + '-01'; ds.startsWith(ym); ds = addDays(ds, 1)) { if (weekStart(ds) !== ds || ds < WK_START) continue; const i = wkInfo(ds, e); if (i.ended && !i.waived && !i.met) out.push(ds); }
  return out;
}
const wkRed = (ym, id) => { if (ym < WK_EFFECT) return false; const e = wkEntries(ym).find(x => x.id === id); return !!e && wkMisses(ym, e).length >= 2; };
const wkRedFor = (ym, k) => ym >= WK_EFFECT && (wkRed(ym, k) || (WK_WRITE.includes(k) && wkRed(ym, 'write')));
const wkAnyRed = ym => ym >= WK_EFFECT && wkEntries(ym).some(e => wkMisses(ym, e).length >= 2);
function wkPtsMonth(ym) {
  if (ym < '2026-12') return 0; let p = 0; const ents = wkEntries(ym);
  for (let ds = ym + '-01'; ds.startsWith(ym); ds = addDays(ds, 1)) {
    if (weekStart(ds) !== ds || ds < WK_START) continue; let ap = 0, met = 0;
    for (const e of ents) { const i = wkInfo(ds, e); if (!i.ended || i.waived) continue; ap++; if (i.met) met++; }
    p += met * 5 + (ap > 0 && met === ap ? 10 : 0);
  }
  if (ym >= WK_EFFECT) p -= 20 * ents.filter(e => wkMisses(ym, e).length >= 2).length;
  return p;
}
const wkPtsTotal = () => { const cur = getBerlinDate().ym; return allMonths().filter(k => k <= cur).reduce((s, k) => s + wkPtsMonth(k), 0); };
function wkDayCap(e, ds, ym) {
  const f = k => DMAX[k].m * (DMAX[k].f || 1);
  if (e.id === 'write') return (isWE(ds) ? f('w_we') : f('w_day')) + DMAX.w_short.m + DMAX.corr.m;
  if (e.kind === 'group') return DMAX.kraft.u;
  return maxUnits(e.c, ds, e.kind === 'pc' ? (e.c.pcMin || 1) : (getMonthConfig(ym, state).d[e.id] || 30));
}
function wkScore(e, today) {
  const ws = weekStart(today); if (ws < WK_START) return null; const ym = ws.slice(0, 7), i = wkInfo(ws, e); if (i.waived) return null;
  const open = Math.max(0, i.min - i.n); if (open <= 0) return 0;
  const rem = []; for (let k = 0; k < 7; k++) { const d = addDays(ws, k); if (d >= today && !isSick(d) && !isOff(d)) rem.push(d); }
  if (!rem.length) return 99;
  const tN = wkCount(e, today, today, ym), cap = rem.reduce((q, d) => q + (d === today ? Math.max(0, wkDayCap(e, d, ym) - tN) : wkDayCap(e, d, ym)), 0);
  const au = cap > 1e-9 ? open / cap : 99; /* nur Auslastung: Wochenminima sind grobkörnig, Tempo wäre unfair */
  return Math.min(99, fkPts(au, FK_AU));
}
const wkTxt = (e, i, ym) => e.id === 'write' ? `${Math.round(i.n)}/${i.min} Min.` : `${fmt(Math.round(i.n * 10) / 10)}/${fmt(i.min)}${e.kind === 'group' ? ' Pkt.' : e.kind === 'min' ? ' à ' + (getMonthConfig(ym, state).d[e.id] || 30) + ' Min.' : '×'}`;
function weekCard(a) {
  if (a.ds < WK_START) return `<div class="card"><b>📅 Wochenwertung</b><div style="font-size:.8rem;color:var(--muted);margin-top:4px">Startet am Montag, 7. Dezember. Dann gilt für jede Kategorie ein Mindestwert pro Kalenderwoche (Mo–So).</div></div>`;
  const ws = weekStart(a.ds), ym = ws.slice(0, 7), ents = wkEntries(ym).filter(e => wkMin(ym, e.id) > 0), eff = ym >= WK_EFFECT, us = wkUsable(ws).length, f = d => d.slice(8) + '.' + d.slice(5, 7) + '.';
  if (!ents.length) return '';
  const rows = ents.map(e => {
    const i = wkInfo(ws, e), ms = wkMisses(ym, e), card = ms.length >= 2 ? '🟥' : ms.length === 1 ? '🟨' : '';
    let st; if (i.waived) st = '➖'; else if (i.met) st = '✅'; else { const sc = wkScore(e, a.ds); st = FK[fkStage(fkIdx(sc == null ? 0 : sc, fkCol()))]; }
    return `<div class="row" style="margin:3px 0;font-size:.85rem"><span>${st} ${e.icon} ${esc(e.name)}</span><span>${wkTxt(e, i, ym)} ${card}</span></div>`;
  }).join('');
  return `<div class="card"><b>📅 Diese Woche (${f(ws)}–${f(addDays(ws, 6))})</b>${rows}
    <div style="font-size:.72rem;color:var(--muted);margin-top:6px">${us < 3 ? 'Diese Woche hat weniger als 3 nutzbare Tage – kein Wochenminimum. ' : ''}🟨 = 1× verfehlt, 🟥 = 2× verfehlt (diesen Monat). ${eff ? 'Rot: Monatsziel der Kategorie verfehlt, Belohnung gesperrt.' : 'Im Dezember nur Anzeige, ohne Folgen. Ab Januar zählt es.'}</div></div>`;
}
const weekIdsOf = ym => { const out = []; for (let ds = ym + '-01'; ds.startsWith(ym); ds = addDays(ds, 1)) if (weekStart(ds) === ds && ds >= WK_START) out.push(ds); return out; };
function setWkMin(id, v) {
  const ym = selMonth, mode = goalMode(ym); if (mode === 'locked') return; const n = parseFloat(String(v).replace(',', '.')); if (!(n >= 0)) { render(); return; }
  if (mode === 'up' && n < wkMin(ym, id)) return blocked();
  state.customWeekly = state.customWeekly || {}; state.customWeekly[ym] = state.customWeekly[ym] || {}; state.customWeekly[ym][id] = n; save();
}
function weekGoalsCard() {
  const ym = selMonth; if (ym < '2026-12') return ''; const dis = goalMode(ym) === 'locked' ? 'disabled' : '', cfg = getMonthConfig(ym, state), g = getEffectiveTargets(ym, state), nw = weekIdsOf(ym).length;
  const rows = wkEntries(ym).map(e => {
    const v = wkMin(ym, e.id), unit = e.id === 'write' ? 'Min.' : e.kind === 'group' ? 'Pkt.' : e.kind === 'min' ? `× à ${cfg.d[e.id] || 30} Min.` : '×';
    const tgt = e.id === 'write' ? WK_WRITE.reduce((s, k) => s + (g.eff[k] || 0) * (cfg.d[k] || 0), 0) : (g.eff[e.id] || 0), over = v * nw > tgt + 1e-9 && v > 0;
    return `<div class="row" style="margin-bottom:4px"><span>${e.icon} ${esc(e.name)}${over ? ' <span title="Wochenminimum × Wochen ist größer als das Monatsziel">⚠️</span>' : ''}</span><span style="display:flex;gap:6px;align-items:center;width:46%"><input type="number" step="${e.id === 'write' ? 30 : 1}" min="0" ${dis} value="${v}" onchange="setWkMin('${e.id}',this.value)"><span style="font-size:.72rem;color:var(--muted);white-space:nowrap">${unit}</span></span></div>`;
  }).join('');
  return `<div class="card"><b>📅 Wochenminimum</b><div style="font-size:.74rem;color:var(--muted);margin:4px 0 8px">Mindestens so viel pro Kalenderwoche (Mo–So). 0 = kein Minimum. 1× verfehlt = 🟨, 2× = 🟥 (Monatsziel verfehlt, Belohnung gesperrt; ab Januar 2027, im Dezember nur Anzeige). ⚠️ = Minimum × ${nw} Wochen ist mehr als das Monatsziel.</div>${rows}</div>`;
}
function setKMin(id, v) {
  const ym = selMonth, mode = goalMode(ym); if (mode === 'locked') return; const n = parseInt(v); if (!(n >= 0)) { render(); return; }
  const kp = kraftParts(ym), cur = kp.parts.find(p => p.c.id === id); if (mode === 'up' && cur && n < cur.min) return blocked();
  state.customKMins = state.customKMins || {}; state.customKMins[ym] = state.customKMins[ym] || {}; state.customKMins[ym][id] = n; save();
}
function wkLine(ws) {
  const ym = ws.slice(0, 7); if (ws < WK_START) return '';
  const p = wkEntries(ym).filter(e => wkMin(ym, e.id) > 0).map(e => { const i = wkInfo(ws, e); return i.waived ? '' : `${e.name} ${wkTxt(e, i, ym)} ${i.met ? '✓' : '✗'}`; }).filter(Boolean);
  const k = wkEntries(ym).map(e => ({ n: e.name, m: wkMisses(ym, e).length })).filter(x => x.m > 0).map(x => `${x.n}: ${x.m >= 2 ? 'Rote' : 'Gelbe'} Karte`);
  return `Wochenminima: ${p.join('; ') || '–'}${k.length ? ' · Karten ' + ym + ': ' + k.join(', ') : ''}`;
}


/* ===== Update 12: Monatsreise, Fokus-Szenen, Etappenkarte mit Symbolen ===== */
(function () { if (typeof ART !== 'undefined') return; try { const s = document.createElement('script'); s.src = 'art.js?v=17'; s.onload = () => { try { render(); } catch (e) {} }; document.head.appendChild(s); } catch (e) {} })();
(function () {
  try {
    const st = document.createElement('style');
    st.textContent = `
.task-card.fks{position:relative;overflow:hidden;isolation:isolate}
.fks-bg{position:absolute;inset:-8%;background-size:cover;background-position:center;z-index:-3;animation:fkdrift 16s ease-in-out infinite alternate;will-change:transform}
.fks-sh{position:absolute;inset:0;z-index:-2;background:linear-gradient(180deg,rgba(0,0,0,.12),rgba(0,0,0,.66))}
.fks-gl{position:absolute;inset:0;border-radius:inherit;z-index:-1;pointer-events:none;box-shadow:inset 0 0 22px var(--fkc),inset 0 0 0 1px var(--fkc);animation:fkp var(--fkd) ease-in-out infinite alternate}
.task-card.fks .task-title,.task-card.fks .task-sub,.task-card.fks .task-foot,.task-card.fks .task-foot span,.task-card.fks .row,.task-card.fks .row span{color:#fff!important;text-shadow:0 1px 4px rgba(0,0,0,.9)}
.task-card.fks .fkb{background:rgba(0,0,0,.45);color:#fff}
.rb{position:relative;overflow:hidden;isolation:isolate;padding:0!important;min-height:140px;color:#fff;border:2px solid var(--rc)!important;box-shadow:0 0 16px -2px var(--rc)}
.rb-bg{position:absolute;inset:-8%;background-size:cover;z-index:-3;animation:rbdrift 24s ease-in-out infinite alternate;will-change:transform}
.rb-sh{position:absolute;inset:0;z-index:-2;background:linear-gradient(90deg,rgba(0,0,0,.62),rgba(0,0,0,.18) 70%,rgba(0,0,0,.3))}
.rb-c{padding:12px 14px;text-shadow:0 1px 5px rgba(0,0,0,.9)}
.rb-s{font-size:.72rem;opacity:.9}.rb-t{font-weight:800;font-size:1.2rem;margin-top:2px}.rb-d2{font-size:.8rem;opacity:.95}.rb-s2{font-size:.78rem;margin-top:6px}
.rb-bar{position:relative;height:14px;margin:18px 6px 6px;border-radius:7px;background:rgba(255,255,255,.2)}
.rb-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:7px;background:var(--rc);box-shadow:0 0 10px var(--rc)}
.rb-d{position:absolute;top:2px;width:10px;height:10px;border-radius:50%;background:#fff;transform:translateX(-50%)}
.rb-r{position:absolute;top:-17px;font-size:1.25rem;transform:translateX(-50%) rotate(45deg);filter:drop-shadow(0 0 6px #fff)}
#celeb{position:fixed;inset:0;z-index:9999;background:#000;animation:clin .5s ease-out;overflow:hidden}
#celeb .cl-bg{position:absolute;inset:-6%;background-size:cover;background-position:center;animation:clzoom 7s ease-out forwards}
#celeb .cl-t{position:absolute;left:0;right:0;bottom:0;padding:70px 20px 40px;text-align:center;color:#fff;background:linear-gradient(0deg,rgba(0,0,0,.85),rgba(0,0,0,0));text-shadow:0 2px 8px #000}
#celeb .cl-s{font-size:.9rem;letter-spacing:.12em;text-transform:uppercase;opacity:.9}#celeb .cl-n{font-size:2rem;font-weight:800;margin:4px 0}#celeb .cl-d{font-size:1rem}#celeb .cl-h{font-size:.72rem;opacity:.7;margin-top:14px}
@keyframes fkdrift{from{transform:scale(1.08) translate(-2%,-2%)}to{transform:scale(1.08) translate(2%,2%)}}
@keyframes rbdrift{from{transform:scale(1.1) translate(-2%,-3%)}to{transform:scale(1.1) translate(2%,3%)}}
@keyframes fkp{from{opacity:.3}to{opacity:1}}
@keyframes clin{from{opacity:0}to{opacity:1}}@keyframes clzoom{from{transform:scale(1.25)}to{transform:scale(1)}}
@media (prefers-reduced-motion:reduce){.fks-bg,.fks-gl,.rb-bg,#celeb .cl-bg{animation:none}}`;
    document.head.appendChild(st);
  } catch (e) {}
})();
const RT = [0, 10, 20, 30, 40, 55, 70, 80, 90, 100];
const RN = ['Erde', 'Erde und Mond', 'Unsere Sonne', 'Sonnensystem', 'Sternhaufen', 'Milchstraße', 'Lokale Gruppe', 'Galaxienhaufen', 'Kosmisches Netz', 'Beobachtbares Universum'];
const RD = ['Unser Zuhause – die Reise beginnt', 'Der erste Schritt ins All', 'Plasma und Sonneneruptionen', 'Acht Planeten und der Asteroidengürtel', 'Nebel und funkelnde Nachbarsterne', 'Unsere Galaxie – du bist hier', 'Die Andromeda-Galaxie kommt näher', 'Hunderte Galaxien mit Gravitationslinsen', 'Leuchtende Fäden aus Materie', 'Die Strahlung des Urknalls – geschafft!'];
const RC = ['#3b8cff', '#b9c4e0', '#ff8c28', '#78c8e6', '#ff5abe', '#7896ff', '#b478ff', '#78beff', '#ffaa50', '#ff78dc'];
const RP = [58, 58, 40, 45, 35, 55, 45, 50, 55, 45];
const reiseOf = pct => { let n = 0; RT.forEach((t, i) => { if (pct >= t) n = i; }); return n + 1; };
function reiseStage(ym) { if (ym > getBerlinDate().ym) return 0; return reiseOf(monthStats(ym).pct); }
function celebrate(n) {
  if (typeof ART === 'undefined' || document.getElementById('celeb')) return;
  const d = document.createElement('div'); d.id = 'celeb'; d.onclick = () => d.remove();
  d.innerHTML = `<div class="cl-bg" style="background-image:url(${ART['r' + n]})"></div><div class="cl-t"><div class="cl-s">Stufe ${n} von 10 erreicht</div><div class="cl-n">${RN[n - 1]}</div><div class="cl-d">${RD[n - 1]}</div><div class="cl-h">Tippen zum Schließen</div></div>`;
  document.body.appendChild(d); try { navigator.vibrate && navigator.vibrate([60, 40, 120]); } catch (e) {} setTimeout(() => { if (d.parentNode) d.remove(); }, 6500);
}
function reiseTrack(ym) {
  if (ym !== getBerlinDate().ym) return; const n = reiseOf(monthStats(ym).pct); state.reise = state.reise || {}; state.reiseShown = state.reiseShown || {}; let ch = false;
  if (state.reise[ym] !== n) { state.reise[ym] = n; ch = true; }
  const sh = state.reiseShown[ym];
  if (sh === undefined) { state.reiseShown[ym] = n; ch = true; } else if (n > sh) { state.reiseShown[ym] = n; ch = true; if (n > 1) setTimeout(() => celebrate(n), 400); } else if (n < sh) { state.reiseShown[ym] = n; ch = true; }
  if (ch) persist();
}
function reiseBanner(ym, compact) {
  const pct = monthStats(ym).pct, n = reiseOf(pct), has = typeof ART !== 'undefined', col = RC[n - 1], pp = Math.min(100, pct);
  const nx = n < 10 ? `nächste Stufe ${RN[n]} bei ${RT[n]} %` : 'Höchste Stufe erreicht!';
  const dots = RT.map(t => `<span class="rb-d" style="left:${t}%;${t <= pct ? '' : 'opacity:.45'}"></span>`).join('');
  return `<div class="card rb" style="--rc:${col}${has ? '' : ';background:linear-gradient(135deg,#0a1030,#1a2a60)'}" ${compact ? '' : `onclick="goTab('month',3,'${ym}')"`}>${has ? `<div class="rb-bg" style="background-image:url(${ART['r' + n]});background-position:50% ${RP[n - 1]}%"></div>` : ''}<div class="rb-sh"></div>
    <div class="rb-c"><div class="rb-s">🚀 Monatsreise ${lbl(ym)}</div><div class="rb-t">Stufe ${n} · ${RN[n - 1]}</div><div class="rb-d2">${RD[n - 1]}</div><div class="rb-s2">Gesamtstand ${pct} % · ${nx}</div>
    <div class="rb-bar"><i style="width:${pp}%"></i>${dots}<span class="rb-r" style="left:${pp}%">🚀</span></div></div></div>`;
}
const todayReise = a => { reiseTrack(a.ym); overTrack(a.ym); return reiseBanner(a.ym) + overWriteCard(a); };
/* Fokus-Szenen auf den Kategorie-Karten */
const FKI = l => l === 'done' ? 1 : l === 'x' ? 10 : /^s\d$/.test(l) ? parseInt(l.slice(1), 10) : 0;
const fkDur = l => ({ s4: '5s', s5: '4s', s6: '2.6s', s7: '1.8s', s8: '1.2s', s9: '.8s' })[l] || '0s';
const fkCls = c => { if (typeof ART === 'undefined') return ''; const o = ovLvlOf(c); if (o) return ' fks fks-o' + o; return FKI(fokus(c).lvl) ? ' fks' : ''; };
const fkVars = c => { const o = ovLvlOf(c); if (o) return `;--fkc:${OV[o].c};--fkd:${['', '1.6s', '1.2s', '1s', '.9s'][o]}`; const l = fokus(c).lvl; return `;--fkc:${FKC[l] || 'transparent'};--fkd:${fkDur(l)}`; };
function fkScene(c) {
  if (typeof ART === 'undefined') return ''; const ov = ovLvlOf(c);
  if (ov) return `<div class="fks-bg" style="background-image:url(${ART['o' + ov]})"></div><div class="fks-sh" style="background:linear-gradient(180deg,rgba(0,0,0,.3),rgba(0,0,0,.68))"></div>${ov >= 3 ? '<div class="fks-spin"></div>' : ''}<div class="fks-gl"></div>`;
  const l = fokus(c).lvl, i = FKI(l); if (!i) return '';
  return `<div class="fks-bg" style="background-image:url(${ART['f' + i]})"></div><div class="fks-sh"></div><div class="fks-gl"${fkDur(l) === '0s' ? ' style="animation:none;opacity:.7"' : ''}></div>`;
}
/* Etappenkarte mit dem erreichten Symbol je Monat */
function etappenKarte() {
  const ms = allMonths().filter(k => k >= '2026-12'), cur = getBerlinDate(), cols = 6, dx = 56, x0 = 32, dy = 74, y0 = 40, rows = Math.ceil(ms.length / cols), has = typeof ART !== 'undefined';
  const pos = ms.map((ym, i) => { const r = Math.floor(i / cols), c = i % cols; return { ym, r, x: x0 + (r % 2 ? cols - 1 - c : c) * dx, y: y0 + r * dy }; });
  const W = x0 * 2 + (cols - 1) * dx, H = y0 + (rows - 1) * dy + 44; let done = 0;
  const road = pos.map(p => `${p.x},${p.y}`).join(' '), RCOL = { done: '#facc15', cur: '#3b82f6', near: '#fb923c', miss: '#ef4444' };
  const st = pos.map((p, i) => {
    let cls; const s = monthStats(p.ym);
    if (p.ym > cur.ym) cls = 'fut'; else if (s.all) { cls = 'done'; done++; } else if (p.ym === cur.ym) cls = 'cur'; else cls = s.pct >= 80 ? 'near' : 'miss';
    const [y, m] = p.ym.split('-'), n = reiseStage(p.ym), mn = MN[Number(m) - 1].slice(0, 3), mark = p.ym === cur.ym ? `<text x="${p.x}" y="${p.y - 25}" class="stm" text-anchor="middle">▼</text>` : '';
    if (has && cls !== 'fut' && n) {
      return `<g class="st st-${cls}" onclick="goTab('month',3,'${p.ym}')">${mark}<defs><clipPath id="ec${i}"><circle cx="${p.x}" cy="${p.y}" r="19"/></clipPath></defs><image href="${ART['i' + n]}" x="${p.x - 19}" y="${p.y - 19}" width="38" height="38" clip-path="url(#ec${i})" preserveAspectRatio="xMidYMid slice"/><circle cx="${p.x}" cy="${p.y}" r="19" style="fill:none;stroke:${RCOL[cls]};stroke-width:${cls === 'done' ? 4 : 3}px"/><text x="${p.x}" y="${p.y + 31}" text-anchor="middle" style="font-size:9px;fill:var(--muted)">${mn} ${y.slice(2)}</text></g>`;
    }
    return `<g class="st st-${cls}" onclick="goTab('month',3,'${p.ym}')">${mark}<circle cx="${p.x}" cy="${p.y}" r="18"/><text x="${p.x}" y="${p.y - 1}" text-anchor="middle" class="st1">${mn}</text><text x="${p.x}" y="${p.y + 9}" text-anchor="middle" class="st2">${y.slice(2)}</text></g>`;
  }).join('');
  const last = pos[pos.length - 1], tx = last.x + (last.r % 2 ? -1 : 1) * dx * .9;
  const dTo = ds => dBetween(cur.ds, ds), yEnd = Math.min(Math.max(Number(cur.year), 2026), 2029);
  const info = cur.ds < '2026-12-01' ? `Start in <b>${dTo('2026-12-01')}</b> Tagen (1. Dezember)` : `Noch <b>${Math.max(0, dTo(yEnd + '-12-31'))}</b> Tage bis Ende ${yEnd} · bis zum großen Ziel (31.12.2029): <b>${Math.max(0, dTo('2029-12-31'))}</b>`;
  return `<div class="card"><div class="row" style="margin-bottom:2px"><b>🗺️ Etappenkarte</b><span style="font-size:.8rem;color:var(--muted)">${done} von ${ms.length} Etappen</span></div>
    <div style="font-size:.8rem;margin-bottom:6px">${info}</div>
    <svg class="map" viewBox="0 0 ${W} ${H}" role="img" aria-label="Straße mit ${ms.length} Monats-Etappen"><polyline class="road" points="${road}"/><polyline class="dash" points="${road}"/>${st}<text x="${tx}" y="${last.y + 9}" font-size="26" text-anchor="middle">🏆</text></svg>
    <div style="font-size:.72rem;color:var(--muted);margin-top:4px">Das Symbol zeigt die höchste Stufe der Monatsreise. Goldener Rand: alle Ziele geschafft · orange: ab 80 % · rot: darunter · blau: aktueller Monat. Tippen öffnet den Monat.</div></div>`;
}


/* ===== Update 13: Übererfüllung (Feuer, Blitz, Supernova, Galaxie) ===== */
(function () {
  try {
    const st = document.createElement('style');
    st.textContent = `
.fks-spin{position:absolute;inset:-60%;z-index:-2;background:conic-gradient(from 0deg,rgba(255,255,255,0),rgba(255,255,255,.3),rgba(255,255,255,0) 25%,rgba(255,255,255,.22) 50%,rgba(255,255,255,0) 75%);animation:fkspin 10s linear infinite;mix-blend-mode:screen;pointer-events:none}
.fks-o1 .fks-bg{animation:ovflick 1.3s ease-in-out infinite alternate}
.fks-o2 .fks-bg{animation:ovflash 3s steps(1) infinite}
.fks-o3 .fks-bg,.fks-o4 .fks-bg{animation:ovpulse 3.2s ease-in-out infinite alternate}
.fks-o1,.fks-o2,.fks-o3,.fks-o4{border-color:var(--fkc)!important;box-shadow:0 0 14px -2px var(--fkc)}
@keyframes fkspin{to{transform:rotate(360deg)}}
@keyframes ovflick{from{transform:scale(1.08) translateY(3%)}to{transform:scale(1.16) translateY(-3%)}}
@keyframes ovflash{0%,90%{filter:none}92%{filter:brightness(2.4)}94%{filter:none}96%{filter:brightness(1.9)}98%,100%{filter:none}}
@keyframes ovpulse{from{transform:scale(1.06)}to{transform:scale(1.2)}}
@media (prefers-reduced-motion:reduce){.fks-spin,.fks-o1 .fks-bg,.fks-o2 .fks-bg,.fks-o3 .fks-bg,.fks-o4 .fks-bg{animation:none}}`;
    document.head.appendChild(st);
  } catch (e) {}
})();
const OV = [null, { n: 'Feuer', i: '🔥', p: 120, b: 10, c: '#ff7a1a' }, { n: 'Blitz', i: '⚡', p: 140, b: 25, c: '#4aa8ff' }, { n: 'Supernova', i: '🌟', p: 160, b: 50, c: '#d24bff' }, { n: 'Galaxie', i: '🌀', p: 180, b: 75, c: '#ff78dc' }];
/* Stufe aus Menge n und Monatsziel T: Schwelle = Ziel × Prozent, aufgerundet */
const ovThr = (T, k) => Math.ceil(T * OV[k].p / 100 - 1e-9);
const ovLvlN = (n, T) => { if (!(T > 0)) return 0; let l = 0; for (let k = 1; k <= 4; k++) if (n >= ovThr(T, k) - 1e-9) l = k; return l; };
function ovEntries(ym) {
  const g = getEffectiveTargets(ym, state), cfg = getMonthConfig(ym, state), out = [];
  for (const c of state.cats) {
    if (!active(c, ym) || c.grp || WK_WRITE.includes(c.id)) continue;
    const T = g.eff[c.id]; if (!(T > 0)) continue; const n = cnt(ym, c.id); out.push({ id: c.id, name: c.name, icon: c.icon, n, T, ratio: n / T, l: ovLvlN(n, T) });
  }
  const wc = WK_WRITE.filter(k => state.cats.some(c => c.id === k && active(c, ym))), tm = wc.reduce((s, k) => s + (g.eff[k] || 0) * (cfg.d[k] || 0), 0);
  if (tm > 0) { const dn = state.logs.reduce((s, l) => l.date.startsWith(ym) && wc.includes(l.cat) ? s + (l.m || 0) : s, 0); out.push({ id: 'write', name: 'Schreiben gesamt', icon: '✍️', n: dn, T: tm, ratio: dn / tm, l: ovLvlN(dn, tm) }); }
  return out;
}
function ovLvlOf(c, ym) {
  ym = ym || activeDate().ym; const T = getEffectiveTargets(ym, state).eff[c.id];
  if (!(T > 0) || WK_WRITE.includes(c.id)) return 0; return ovLvlN(cnt(ym, c.id), T);
}
function ovPtsMonth(ym) {
  if (ym < '2026-12' || ym > getBerlinDate().ym) return 0; let p = 0;
  for (const e of ovEntries(ym)) { const l = e.l; for (let k = 1; k <= l; k++) p += OV[k].b; } return p;
}
const ovPtsTotal = () => { const cur = getBerlinDate().ym; return allMonths().filter(k => k <= cur).reduce((s, k) => s + ovPtsMonth(k), 0); };
const ovBadge = c => { const l = ovLvlOf(c); return l ? `<span class="fkb" style="background:${OV[l].c};color:#fff">${OV[l].i} ${OV[l].n}</span>` : ''; };
function celebrateOver(l, e, tries) {
  if (typeof ART === 'undefined') return;
  if (document.getElementById('celeb')) { if ((tries || 0) < 2) setTimeout(() => celebrateOver(l, e, (tries || 0) + 1), 6800); return; }
  const bonus = OV.slice(1, l + 1).reduce((s, o) => s + o.b, 0), d = document.createElement('div'); d.id = 'celeb'; d.onclick = () => d.remove();
  d.innerHTML = `<div class="cl-bg" style="background-image:url(${ART['o' + l]})"></div><div class="cl-t"><div class="cl-s">${esc(e.name)} · ${Math.round(e.ratio * 100)} % des Monatsziels</div><div class="cl-n">${OV[l].i} ${OV[l].n}!</div><div class="cl-d">Übererfüllung ab ${OV[l].p} % (${ovThr(e.T, l)} von Ziel ${e.T}) · Bonus +${OV[l].b} Punkte (insgesamt +${bonus})</div><div class="cl-h">Tippen zum Schließen</div></div>`;
  document.body.appendChild(d); try { navigator.vibrate && navigator.vibrate([80, 40, 80, 40, 160]); } catch (x) {} setTimeout(() => { if (d.parentNode) d.remove(); }, 6500);
}
function overTrack(ym) {
  if (ym !== getBerlinDate().ym) return; state.overShown = state.overShown || {}; let ch = false, best = null;
  for (const e of ovEntries(ym)) {
    const l = e.l, k = ym + '|' + e.id, sh = state.overShown[k];
    if (sh === undefined) { state.overShown[k] = l; ch = true; } else if (l > sh) { state.overShown[k] = l; ch = true; if (!best || l > best.l) best = { l, e }; } else if (l < sh) { state.overShown[k] = l; ch = true; }
  }
  if (ch) persist(); if (best) setTimeout(() => celebrateOver(best.l, best.e), 900);
}
function overWriteCard(a) {
  if (typeof ART === 'undefined') return ''; const e = ovEntries(a.ym).find(x => x.id === 'write'), l = e ? e.l : 0; if (!l) return '';
  return `<div class="card rb" style="--rc:${OV[l].c}"><div class="rb-bg" style="background-image:url(${ART['o' + l]});background-position:50% 45%"></div><div class="rb-sh"></div><div class="rb-c"><div class="rb-s">✍️ Schreiben gesamt</div><div class="rb-t">${OV[l].i} ${OV[l].n}</div><div class="rb-s2">${Math.round(e.ratio * 100)} % des Monatsziels · Bonus +${OV.slice(1, l + 1).reduce((s, o) => s + o.b, 0)} Punkte</div></div></div>`;
}
function overInfoCard() {
  const ym = selMonth, es = ym <= getBerlinDate().ym ? ovEntries(ym).filter(e => e.l > 0) : [];
  return `<div class="card"><b>🔥 Übererfüllung</b><div style="font-size:.78rem;color:var(--muted);margin:4px 0 6px">Wer sein Monatsziel übertrifft, bekommt Stufen und Bonuspunkte (einmal pro Kategorie und Monat). Die Schwelle ist Monatsziel × Prozent, aufgerundet (z. B. Ziel 8: Feuer ab 10). Gilt für alle Kategorien. Schreiben zählt als Summe, Kraft & Heather als Gruppe.</div>
    ${[1, 2, 3, 4].map(k => `<div class="row" style="margin:3px 0;font-size:.85rem"><span>${OV[k].i} <b>${OV[k].n}</b> ab ${OV[k].p} %</span><span>+${OV[k].b} Punkte</span></div>`).join('')}
    ${es.length ? `<div style="font-size:.78rem;margin-top:6px">Dieser Monat: ${es.map(e => `${e.icon} ${esc(e.name)} ${OV[e.l].i}`).join(' · ')}</div>` : ''}</div>`;
}


/* ===== Update 14: Wochenminimum als Balken in der Kategorie-Karte ===== */
(function () { try { const st = document.createElement('style'); st.textContent = `.wkb{margin-top:6px;font-size:.7rem}.wkb-t{display:flex;justify-content:space-between;gap:6px;opacity:.95}.wkb-bg{height:5px;border-radius:3px;background:rgba(128,128,128,.35);margin-top:2px;overflow:hidden}.wkb-f{height:100%;border-radius:3px;background:#a78bfa}.wkb-f.ok{background:#22c55e}.task-card.fks .wkb{color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.9)}`; document.head.appendChild(st); } catch (e) {} })();
function wkBar(c, a) {
  const ws = weekStart(a.ds); if (ws < WK_START) return ''; const ym = ws.slice(0, 7), id = WK_WRITE.includes(c.id) ? 'write' : c.id;
  const e = wkEntries(ym).find(x => x.id === id); if (!e || !(wkMin(ym, id) > 0)) return '';
  const i = wkInfo(ws, e); if (i.waived) return '';
  const p = Math.min(100, i.n / i.min * 100), ms = wkMisses(ym, e).length, card = ms >= 2 ? '🟥' : ms === 1 ? '🟨' : '';
  return `<div class="wkb"><div class="wkb-t"><span>📅 Woche ${wkTxt(e, i, ym)}${id === 'write' ? ' (alle Schreiben)' : ''}</span><span>${i.met ? '✅' : ''}${card}</span></div><div class="wkb-bg"><div class="wkb-f${i.met ? ' ok' : ''}" style="width:${p}%"></div></div></div>`;
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
render();
initFx();
openQuote();
