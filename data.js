const PLAN = {
  '2026-12': { label: 'Dez 2026', w: 102, t: { bike:10, row:7, dumb:0, band:0, heather:0, kraft:12, w_short:4, w_day:18, w_we:6, book:10, manga:10, movie:5, clean:9, zero:8, kcal:14 } },
  '2027-01': { label: 'Jan 2027', w: 101, t: { bike:11, row:8, dumb:0, band:0, heather:0, kraft:12, w_short:4, w_day:18, w_we:6, book:12, manga:12, movie:6, clean:9, zero:8, kcal:14 } },
  '2027-02': { label: 'Feb 2027', w: 100, t: { bike:12, row:9, dumb:0, band:0, heather:0, kraft:12, w_short:4, w_day:18, w_we:6, book:15, manga:15, movie:6, clean:12, zero:8, kcal:14 } },
  '2027-03': { label: 'Mär 2027', w: 99, t: { bike:13, row:5, dumb:0, band:0, heather:0, kraft:12, w_short:4, w_day:18, w_we:6, book:15, manga:20, movie:6, clean:13, zero:8, kcal:14 } },
  '2027-04': { label: 'Apr 2027', w: 98, t: { bike:14, row:6, dumb:0, band:0, heather:0, kraft:12, w_short:4, w_day:18, w_we:6, book:20, manga:25, movie:6, clean:13, zero:8, kcal:14 } },
  '2027-05': { label: 'Mai 2027', w: 97, t: { bike:15, row:7, dumb:0, band:0, heather:0, kraft:12, w_short:4, w_day:18, w_we:6, book:20, manga:30, movie:7, clean:17, zero:8, kcal:14 } },
  '2027-06': { label: 'Jun 2027', w: 96, t: { bike:10, row:8, dumb:0, band:0, heather:0, kraft:12, w_short:4, w_day:18, w_we:6, book:25, manga:35, movie:7, clean:17, zero:8, kcal:14 } },
  '2027-07': { label: 'Jul 2027', w: 95, t: { bike:12, row:9, dumb:0, band:0, heather:0, kraft:12, w_short:4, w_day:18, w_we:6, book:25, manga:35, movie:7, clean:17, zero:8, kcal:14 } },
  '2027-08': { label: 'Aug 2027', w: 94, t: { bike:14, row:5, dumb:0, band:0, heather:0, kraft:12, w_short:4, w_day:18, w_we:6, book:25, manga:35, movie:8, clean:17, zero:8, kcal:14 } },
  '2027-09': { label: 'Sep 2027', w: 93, t: { bike:15, row:6, dumb:0, band:0, heather:0, kraft:12, w_short:4, w_day:18, w_we:6, book:25, manga:35, movie:8, clean:17, zero:8, kcal:14 } },
  '2027-10': { label: 'Okt 2027', w: 92, t: { bike:10, row:7, dumb:0, band:0, heather:0, kraft:12, w_short:4, w_day:18, w_we:6, book:25, manga:35, movie:8, clean:17, zero:8, kcal:14 } },
  '2027-11': { label: 'Nov 2027', w: 91, t: { bike:13, row:8, dumb:0, band:0, heather:0, kraft:12, w_short:4, w_day:18, w_we:6, book:25, manga:35, movie:8, clean:17, zero:8, kcal:14 } },
  '2027-12': { label: 'Dez 2027', w: 90, t: { bike:15, row:9, dumb:0, band:0, heather:0, kraft:12, w_short:4, w_day:18, w_we:6, book:25, manga:35, movie:8, clean:17, zero:8, kcal:14 } }
};
/* ===== Runde 1: Kategorien, Dauer pro Monat, Jahre bis 2029 ===== */
const MN = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const MK = ['2026-12','2027-01','2027-02','2027-03','2027-04','2027-05','2027-06','2027-07','2027-08','2027-09','2027-10','2027-11','2027-12'];
/* Minuten pro Einheit, Dez 2026 bis Dez 2027 (aus deiner Tabelle) */
const DUR = {
  bike:[30,30,30,30,30,30,60,45,45,45,60,60,60], row:[10,10,10,20,20,20,20,20,30,30,30,30,30],
  dumb:[10,10,10,10,15,20,25,30,30,30,30,30,30], band:[10,10,10,10,15,20,25,30,30,30,30,30,30],
  w_short:[15,20,30,30,30,30,30,30,30,30,30,30,30], w_day:[60,60,60,60,60,60,90,120,120,120,120,120,120],
  w_we:[180,180,180,240,300,360,360,360,360,360,360,360,360], book:Array(13).fill(10), manga:Array(13).fill(10), clean:Array(13).fill(20), heather:Array(13).fill(20), kraft:Array(13).fill(10)
};
const DEFCATS = [
  { id:'bike', name:'Fahrrad / Spazieren', icon:'🚴', kind:'min' }, { id:'row', name:'Rudern', icon:'🚣', kind:'min' },
  { id:'dumb', name:'Hanteln', icon:'🏋️', kind:'min', grp:'kraft' }, { id:'band', name:'Bänder', icon:'🎗️', kind:'min', grp:'kraft' },
  { id:'heather', name:'Heather', icon:'🧘', kind:'min', grp:'kraft', defMin:20, from:'2026-12' },
  { id:'kraft', name:'Kraft & Heather', icon:'💪', kind:'min', group:true, members:['heather','dumb','band'], mins:{heather:4,dumb:3,band:3}, from:'2026-12' },
  { id:'w_short', name:'Schreiben (Kurz)', icon:'✍️', kind:'min', write:true, wtime:true },
  { id:'w_day', name:'Schreiben (Tag)', icon:'📝', kind:'min', write:true, wtime:true },
  { id:'w_we', name:'Schreiben (WE)', icon:'📖', kind:'min', write:true, wtime:true },
  { id:'corr', name:'Korrektur', icon:'🔍', kind:'min', wtime:true, defCount:4, defMin:30, from:'2026-12' },
  { id:'book', name:'Buch lesen', icon:'📚', kind:'min' },
  { id:'manga', name:'Manga lesen', icon:'💬', kind:'min' },
  { id:'movie', name:'Film Sammlung', icon:'🎬', kind:'pc', pcMin:0 },
  { id:'clean', name:'Aufräumen', icon:'💿', kind:'min' },
  { id:'zero', name:'0 €-Tag', icon:'💸', kind:'pc', pcMin:0, day:true, from:'2026-12' },
  { id:'kcal', name:'Unter 2000 kcal', icon:'🥗', kind:'pc', pcMin:0, day:true, from:'2026-12' }
];
let CATS = [];
const active = (c, ym) => (!c.from || c.from <= ym) && (!c.to || ym <= c.to);
function allMonths() { const r = []; for (let y = 2026; y <= 2029; y++) for (let m = 1; m <= 12; m++) { const k = `${y}-${String(m).padStart(2,'0')}`; if (k >= '2026-12') r.push(k); } return r; }
function lbl(ym) { if (PLAN[ym]) return PLAN[ym].label; const [y, m] = ym.split('-').map(Number); return MN[m - 1].slice(0, 3) + ' ' + y; }
function baseDur(id, ym) { const a = DUR[id]; if (!a) return null; const i = MK.indexOf(ym); return a[i < 0 ? (ym < '2026-12' ? 0 : 12) : i]; }
function getMonthConfig(ym, st) {
  const b = PLAN[ym] || PLAN['2027-12'], t = {}, d = {};
  for (const c of st.cats) { t[c.id] = b.t[c.id] ?? c.defCount ?? 0; d[c.id] = baseDur(c.id, ym) ?? c.defMin ?? 30; }
  return { label: lbl(ym), w: st.customWeights?.[ym] ?? (st.planW?.[ym] ?? b.w), t: { ...t, ...(st.customTargets?.[ym] || {}) }, d: { ...d, ...(st.customDur?.[ym] || {}) } };
}
function getEffectiveTargets(ym, st) {
  const cfg = getMonthConfig(ym, st), [y, m] = ym.split('-').map(Number), days = new Date(y, m, 0).getDate();
  const sick = Object.entries(st.dayStatus || {}).filter(([d, s]) => d.startsWith(ym) && s === 'sick').length;
  const f = Math.max(0, (days - sick) / days), eff = {};
  for (const c of st.cats) eff[c.id] = active(c, ym) ? Math.floor((cfg.t[c.id] || 0) * f) : 0;
  return { eff, sickDays: sick, daysInMonth: days, targetWeight: cfg.w, dur: cfg.d };
}

function getCoachAdvice(ym, today, st) {
  const [y, m, d] = today.split('-').map(Number);
  const cur = `${y}-${String(m).padStart(2,'0')}`;
  if (ym === '2026-12' && cur === '2026-12' && d <= 10) return { mode: 'collect', text: `Datensammlung (Tag ${d}/10) – zieh durch, ab 11. Dez folgt die Auswertung.` };
  const pd = new Date(y, m - 2, 1);
  const pym = `${pd.getFullYear()}-${String(pd.getMonth()+1).padStart(2,'0')}`;
  if (ym === cur && d <= 10 && pym >= '2026-12') return { mode: 'prev', evalYm: pym, text: `Vormonats-Check (${pym}): Prüfe deine Ziele anhand des letzten Monats.` };
  return { mode: 'live', evalYm: ym, text: 'Laufende Monats-Analyse: Vergleicht deinen Stand mit dem Kalendertag.' };
}
