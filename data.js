const CATS = [
  { id: 'bike', name: 'Fahrrad', icon: '🚴', unit: '30-60 Min.', hrs: 0.75, media: false },
  { id: 'row', name: 'Rudern', icon: '🚣', unit: '10-30 Min.', hrs: 0.35, media: false },
  { id: 'dumb', name: 'Hanteln', icon: '🏋️', unit: '10-30 Min.', hrs: 0.35, media: false },
  { id: 'band', name: 'Bänder', icon: '🎗️', unit: '10-30 Min.', hrs: 0.35, media: false },
  { id: 'w_short', name: 'Schreiben (Kurz)', icon: '✍️', unit: '15-30 Min.', hrs: 0.4, write: true },
  { id: 'w_day', name: 'Schreiben (Tag)', icon: '📝', unit: '1-2 Std.', hrs: 1.5, write: true },
  { id: 'w_we', name: 'Schreiben (WE)', icon: '📖', unit: '3-6 Std.', hrs: 4.5, write: true },
  { id: 'book', name: 'Buch lesen', icon: '📚', unit: '10 Min./Seiten', hrs: 0.25, media: true },
  { id: 'manga', name: 'Manga lesen', icon: '💬', unit: 'Kapitel/Band', hrs: 0.3, media: true },
  { id: 'movie', name: 'Film Sammlung', icon: '🎬', unit: '1 Film', hrs: 2.0, media: true },
  { id: 'clean', name: 'Aufräumen', icon: '💿', unit: '20 Min. Platte', hrs: 0.33, media: false }
];
const PLAN = {
  '2026-11': { label: 'Nov 2026 (Test)', w: 103, t: { bike:1, row:1, dumb:1, band:1, w_short:1, w_day:0, w_we:0, book:1, manga:1, movie:1, clean:1 } },
  '2026-12': { label: 'Dez 2026', w: 102, t: { bike:10, row:7, dumb:9, band:9, w_short:4, w_day:18, w_we:6, book:10, manga:10, movie:5, clean:9 } },
  '2027-01': { label: 'Jan 2027', w: 101, t: { bike:11, row:8, dumb:9, band:9, w_short:4, w_day:18, w_we:6, book:12, manga:12, movie:6, clean:9 } },
  '2027-02': { label: 'Feb 2027', w: 100, t: { bike:12, row:9, dumb:12, band:12, w_short:4, w_day:18, w_we:6, book:15, manga:15, movie:6, clean:12 } },
  '2027-03': { label: 'Mär 2027', w: 99, t: { bike:13, row:5, dumb:13, band:13, w_short:4, w_day:18, w_we:6, book:15, manga:20, movie:6, clean:13 } },
  '2027-04': { label: 'Apr 2027', w: 98, t: { bike:14, row:6, dumb:13, band:13, w_short:4, w_day:18, w_we:6, book:20, manga:25, movie:6, clean:13 } },
  '2027-05': { label: 'Mai 2027', w: 97, t: { bike:15, row:7, dumb:17, band:17, w_short:4, w_day:18, w_we:6, book:20, manga:30, movie:7, clean:17 } },
  '2027-06': { label: 'Jun 2027', w: 96, t: { bike:10, row:8, dumb:13, band:13, w_short:4, w_day:18, w_we:6, book:25, manga:35, movie:7, clean:17 } },
  '2027-07': { label: 'Jul 2027', w: 95, t: { bike:12, row:9, dumb:13, band:13, w_short:4, w_day:18, w_we:6, book:25, manga:35, movie:7, clean:17 } },
  '2027-08': { label: 'Aug 2027', w: 94, t: { bike:14, row:5, dumb:13, band:13, w_short:4, w_day:18, w_we:6, book:25, manga:35, movie:8, clean:17 } },
  '2027-09': { label: 'Sep 2027', w: 93, t: { bike:15, row:6, dumb:13, band:13, w_short:4, w_day:18, w_we:6, book:25, manga:35, movie:8, clean:17 } },
  '2027-10': { label: 'Okt 2027', w: 92, t: { bike:10, row:7, dumb:13, band:13, w_short:4, w_day:18, w_we:6, book:25, manga:35, movie:8, clean:17 } },
  '2027-11': { label: 'Nov 2027', w: 91, t: { bike:13, row:8, dumb:13, band:13, w_short:4, w_day:18, w_we:6, book:25, manga:35, movie:8, clean:17 } },
  '2027-12': { label: 'Dez 2027', w: 90, t: { bike:15, row:9, dumb:13, band:13, w_short:4, w_day:18, w_we:6, book:25, manga:35, movie:8, clean:17 } }
};
function getMonthConfig(ym, ct, cw) {
  const b = PLAN[ym] || { label: ym, w: 90, t: { ...PLAN['2027-12'].t } };
  return { label: b.label, w: cw?.[ym] !== undefined ? cw[ym] : b.w, t: { ...b.t, ...(ct?.[ym] || {}) } };
}
function getEffectiveTargets(ym, st) {
  const cfg = getMonthConfig(ym, st.customTargets, st.customWeights);
  const [y, m] = ym.split('-').map(Number);
  const days = new Date(y, m, 0).getDate();
  const sick = Object.entries(st.dayStatus || {}).filter(([d, s]) => d.startsWith(ym) && s === 'sick').length;
  const f = Math.max(0, (days - sick) / days);
  const eff = {};
  for (const c of CATS) eff[c.id] = Math.floor((cfg.t[c.id] || 0) * f);
  return { eff, sickDays: sick, daysInMonth: days, targetWeight: cfg.w };
}
function calcDailyTarget(ym, ds, st) {
  const { eff, daysInMonth } = getEffectiveTargets(ym, st);
  const logs = (st.logs || []).filter(l => l.date.startsWith(ym));
  let open = 0;
  for (const c of CATS) open += Math.max(0, eff[c.id] - logs.filter(l => l.cat === c.id).length);
  const dn = Number(ds.split('-')[2]), [y, m] = ym.split('-').map(Number);
  let rem = 0;
  for (let d = dn; d <= daysInMonth; d++) {
    const s = `${ym}-${String(d).padStart(2,'0')}`;
    if (st.dayStatus?.[s] === 'sick') continue;
    const dow = new Date(y, m - 1, d).getDay();
    rem += (dow === 0 || dow === 6 || st.freeDays?.[s]) ? 2 : 1;
  }
  if (rem <= 0) return open;
  const curDow = new Date(ds + 'T12:00:00').getDay();
  const isFree = curDow === 0 || curDow === 6 || st.freeDays?.[ds];
  return Math.max(open > 0 ? 1 : 0, Math.ceil((open / rem) * (isFree ? 2 : 1)));
}
function getCoachAdvice(ym, today, st) {
  const [y, m, d] = today.split('-').map(Number);
  const cur = `${y}-${String(m).padStart(2,'0')}`;
  if (ym === '2026-11') return { mode: 'test', text: 'Testphase aktiv – sammle erste Klicks. Ab 10. Dez startet die echte Analyse.' };
  if (ym === '2026-12' && cur === '2026-12' && d <= 10) return { mode: 'collect', text: `Datensammlung (Tag ${d}/10) – zieh durch, ab 11. Dez folgt die Auswertung.` };
  const pd = new Date(y, m - 2, 1);
  const pym = `${pd.getFullYear()}-${String(pd.getMonth()+1).padStart(2,'0')}`;
  if (ym === cur && d <= 10 && PLAN[pym]) return { mode: 'prev', evalYm: pym, text: `Vormonats-Check (${pym}): Prüfe deine Ziele anhand des letzten Monats.` };
  return { mode: 'live', evalYm: ym, text: 'Laufende Monats-Analyse: Vergleicht deinen Stand mit dem Kalendertag.' };
}
