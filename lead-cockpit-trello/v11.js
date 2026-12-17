/* Lead-Cockpit für Trello · Version 1.1 (Stufe 1)
 * Anruf-Durchlauf mit eigenen Listen, Filtern, gespeicherten Ansichten und Etiketten,
 * dazu Hilfen im Anruf-Modus (beste Zeit, Zähler, Nachfass-Reihe, Einwände, Skripte, Blöcke,
 * Absage-Grund, Zusammenfassung, eigene Notizen, Rückgängig, Ruhezeiten, Zeitzone, 📌-Notiz).
 * Speicherorte:
 *  - Listen, Ansichten, Etiketten, 📌-Notizen, Skripte, eigene Einwände: auf dem Gerät und als
 *    Sicherung in einer archivierten Trello-Karte „⚙️ Lead-Cockpit Daten …“ (wie die Einstellungen),
 *    damit Handy und Mac denselben Stand haben.
 *  - Nur auf dem Gerät: Notizen „Nur hier“, Durchlauf-Stand, Anruf-Blöcke.
 * Wird nach ui.js geladen und startet die App (boot).
 */
'use strict';

/* ---------- Einstellungen (neue Standardwerte) ---------- */
Object.assign(DEFAULTS, {
  dlBtn: true, dlCopy: true, waAfter: 3, nfOn: true, nfPlan2: [[1, 'call'], [2, 'call'], [4, 'wa'], [7, 'call'], [14, 'mail']],
  potScore: true, lossAsk: true, undoSec: 0, blockMin: 25, pauseMin: 5, pauseHint: true, quietGuard: true,
  callFrom: '08:00', callTo: '20:00', tzHint: true, dictation: false, focus: false,
});

/* ---------- Daten: Listen, Ansichten, Etiketten … (Gerät + Trello-Sicherung) ---------- */
const D0 = () => ({ at: 0, lists: [], active: '', views: [], tags: {}, pins: {}, scripts: {}, objs: [] });
let D = D0();
const dKey = () => 'lc.v11data.' + (A.settings.boardId || '');
const dCardKey = () => 'lc.dcard.' + (A.settings.boardId || '');
function loadD() { try { D = { ...D0(), ...JSON.parse(localStorage.getItem(dKey()) || '{}') }; } catch { D = D0(); } }
let dTimer;
function saveD() { D.at = Date.now(); localStorage.setItem(dKey(), JSON.stringify(D)); clearTimeout(dTimer); dTimer = setTimeout(pushD, 4000); }
const dCardName = () => `⚙️ Lead-Cockpit Daten ${(A.S && A.S.me && A.S.me.username) || ''}`.trim();
function dJson() {
  let j = JSON.stringify({ v: 1, ...D });
  if (j.length > 16000) j = JSON.stringify({ v: 1, ...D, lists: D.lists.map((x) => ({ ...x, res: {} })) }); // zu groß: Ergebnisse weglassen
  return j.length > 16000 ? null : j;
}
async function findDCard() {
  const closed = await Trello.req('GET', `/boards/${A.S.board.id}/cards/closed`, { fields: 'name' });
  const f = closed.find((c) => c.name.startsWith(dCardName() + ' ('));
  if (f) localStorage.setItem(dCardKey(), f.id);
  return f ? f.id : '';
}
async function pushD() {
  if (!A.S || !navigator.onLine || !Trello.token) return;
  const json = dJson();
  if (!json) { toast('Deine Listen sind zu groß für die Sicherung in Trello. Sie bleiben auf diesem Gerät.', true); return; }
  try {
    let id = localStorage.getItem(dCardKey()) || await findDCard();
    if (!id) {
      const list = A.S.lists[A.S.lists.length - 1];
      const c = await Trello.req('POST', '/cards', { idList: list.id, name: dCardName() + ' (nicht löschen)', desc: json, pos: 'bottom' });
      await Trello.req('PUT', `/cards/${c.id}`, { closed: 'true' });
      localStorage.setItem(dCardKey(), c.id); return;
    }
    await Trello.req('PUT', `/cards/${id}`, { desc: json });
  } catch (e) { if (/ 404/.test(e.message)) localStorage.removeItem(dCardKey()); console.warn('Daten nicht gesichert', e); }
}
let dPulled = 0;
async function pullD() {
  if (!A.S || !navigator.onLine || !Trello.token) return;
  dPulled = Date.now();
  try {
    const id = localStorage.getItem(dCardKey()) || await findDCard();
    if (!id) { if (D.at) pushD(); return; }
    const c = await Trello.req('GET', `/cards/${id}`, { fields: 'desc' });
    const j = JSON.parse(c.desc || '{}');
    if ((j.at || 0) > (D.at || 0)) { delete j.v; D = { ...D0(), ...j }; localStorage.setItem(dKey(), JSON.stringify(D)); render(); }
    else if ((D.at || 0) > (j.at || 0)) pushD();
  } catch (e) { if (/ 404/.test(e.message)) localStorage.removeItem(dCardKey()); console.warn(e); }
}
let dBoard = null;
const ensureD = () => { if (dBoard !== A.settings.boardId) { loadD(); dBoard = A.settings.boardId; } };
const _loadSettings11 = loadSettings;
loadSettings = function () { _loadSettings11(); ensureD(); };
const _sync11 = sync;
sync = async function (full) {
  ensureD();
  await _sync11(full);
  if (A.S && Date.now() - dPulled > 5 * 60e3) pullD();
};

/* Nur auf diesem Gerät */
const LK = 'lc.v11local';
let LOC = {};
try { LOC = JSON.parse(localStorage.getItem(LK) || '{}'); } catch { LOC = {}; }
LOC.notes = LOC.notes || {};
const saveLOC = () => localStorage.setItem(LK, JSON.stringify(LOC));
const localNotes = (id) => LOC.notes[id] || [];

const V = A.v11 = { f: { k: 'now', q: '', list: '', ins: '', min: '', tag: '' }, sel: new Set(), delArm: '', delArmT: 0, objQ: '', obj: -1, scr: '', scrFor: '', blk: null, pend: null, lastRes: 0, hinted: false, runHide: false, lossCb: null };
const V_F0 = { ...V.f };

/* ---------- Hilfen ---------- */
const closedStage = (l) => ['kein', 'bezahlt', 'optimiert'].includes(l.stage);
function missStreak(l) { let n = 0; for (const c of l.calls) { if (REACHED.includes(c.result) || c.result === 'Falsche Nummer') break; n++; } return n; }
function bestFor(l) {
  const hs = l.calls.filter((c) => REACHED.includes(c.result)).map((c) => c.date.getHours());
  if (hs.length) { const cnt = {}; hs.forEach((h) => (cnt[h] = (cnt[h] || 0) + 1)); return { h: +Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0], src: 'so erreicht' }; }
  const txt = (l.comments.map((c) => c.text).join(' ') + ' ' + (D.pins[l.id] || '')).toLowerCase();
  const m = txt.match(/ab (\d{1,2})(?:[:.]\d\d)? ?uhr/);
  if (m && +m[1] >= 7 && +m[1] <= 21) return { h: +m[1], src: 'aus Notiz' };
  if (/abends|nach feierabend/.test(txt)) return { h: 18, src: 'aus Notiz' };
  if (/vormittags|morgens/.test(txt)) return { h: 9, src: 'aus Notiz' };
  if (/nachmittags/.test(txt)) return { h: 15, src: 'aus Notiz' };
  if (/\bmittags/.test(txt)) return { h: 12, src: 'aus Notiz' };
  return { h: bestCallHour(), src: 'allgemein' };
}
const fitsNow = (b) => { const h = new Date().getHours(); return h >= b.h && h < b.h + 2; };
function sinceYears(s) {
  if (!s) return 0; const t = String(s), y = new Date().getFullYear();
  let m = t.match(/(19[5-9]\d|20\d\d)/); if (m && +m[1] <= y) return y - +m[1];
  m = t.match(/(\d+)\s*Jahr/i); return m ? +m[1] : 0;
}
const hm = (s) => { const [h, m] = String(s || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
const HOLI = (y) => {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, L = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * L) / 451), mo = Math.floor((h + L - 7 * m + 114) / 31), da = ((h + L - 7 * m + 114) % 31) + 1;
  const ea = new Date(y, mo - 1, da); const off = (n) => new Date(ea.getFullYear(), ea.getMonth(), ea.getDate() + n).toDateString();
  return [new Date(y, 0, 1), new Date(y, 4, 1), new Date(y, 9, 3), new Date(y, 11, 25), new Date(y, 11, 26)].map((x) => x.toDateString()).concat([off(-2), off(1), off(39), off(50)]);
};
function quietNow(d = new Date()) {
  if (!A.settings.quietGuard) return '';
  const m = d.getHours() * 60 + d.getMinutes();
  if (d.getDay() === 0) return 'Heute ist Sonntag';
  if (HOLI(d.getFullYear()).includes(d.toDateString())) return 'Heute ist ein Feiertag';
  if (m < hm(A.settings.callFrom)) return `Es ist vor ${A.settings.callFrom} Uhr`;
  if (m >= hm(A.settings.callTo)) return `Es ist nach ${A.settings.callTo} Uhr`;
  return '';
}
const TZ = [['1', 'America/New_York', 'USA/Kanada (Ostküste)'], ['44', 'Europe/London', 'Großbritannien'], ['351', 'Europe/Lisbon', 'Portugal'], ['353', 'Europe/Dublin', 'Irland'], ['90', 'Europe/Istanbul', 'der Türkei'], ['7', 'Europe/Moscow', 'Russland'], ['971', 'Asia/Dubai', 'den VAE'], ['66', 'Asia/Bangkok', 'Thailand'], ['61', 'Australia/Sydney', 'Australien'], ['30', 'Europe/Athens', 'Griechenland'], ['40', 'Europe/Bucharest', 'Rumänien'], ['359', 'Europe/Sofia', 'Bulgarien'], ['380', 'Europe/Kyiv', 'der Ukraine'], ['358', 'Europe/Helsinki', 'Finnland'], ['972', 'Asia/Jerusalem', 'Israel'], ['86', 'Asia/Shanghai', 'China'], ['55', 'America/Sao_Paulo', 'Brasilien']];
function tzHint(l) {
  if (!A.settings.tzHint || !l.phone) return '';
  const m = l.phone.replace(/\s/g, '').match(/^0?(?:\+|00)(\d{1,3})/); if (!m) return '';
  const hit = TZ.filter(([c]) => m[1].startsWith(c)).sort((a, b) => b[0].length - a[0].length)[0]; if (!hit) return '';
  const t = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: hit[1] });
  return `🌍 Nummer aus ${hit[2]}: dort ist es jetzt ${t} Uhr.`;
}
function copyQuiet(l) {
  if (!l || !l.phone || !A.settings.dlCopy || !navigator.clipboard) return;
  navigator.clipboard.writeText(l.phone).then(() => toast('Nummer ' + l.phone + ' kopiert')).catch(() => {});
}
function beep() {
  try { const C = window.AudioContext || window.webkitAudioContext; const c = new C(); const o = c.createOscillator(); const g = c.createGain(); o.frequency.value = 880; g.gain.value = 0.08; o.connect(g); g.connect(c.destination); o.start(); setTimeout(() => { o.stop(); c.close(); }, 250); } catch {}
}
function keepVals(sel) {
  const m = {};
  $$(sel + ' textarea[id], ' + sel + ' input[id]').forEach((el) => { if (!['checkbox', 'radio', 'file'].includes(el.type) && el.value) m[el.id] = [el.value, el.dataset.k || '']; });
  return m;
}
function restoreVals(sel, m) {
  for (const [id, [v, k]] of Object.entries(m)) { const el = document.getElementById(id); if (el && el.closest(sel) && !el.value && (el.dataset.k || '') === k) el.value = v; }
}

/* ---------- Score und Nachfass-Reihe ---------- */
const _nfStep11 = nfStep;
nfStep = function (l, now, s) { return _nfStep11(l, now, s.nfOn && s.nfPlan2 ? { ...s, nfPlan: s.nfPlan2 } : s); };
const _score11 = score;
score = function (l, now, s) {
  const x = _score11(l, now, s);
  if (!s.potScore || !x) return x;
  let p = 0; const y = sinceYears(l.since);
  p += y >= 10 ? 8 : y >= 5 ? 4 : 0;
  const nf = nfStep(l, now, s); if (nf && nf.kind === 'call' && nf.dueNow) p += 10;
  return Math.max(1, Math.min(99, x + p));
};
const NF_NAME = { call: 'Anruf', wa: 'WhatsApp', mail: 'Mail' };
const nfToText = (p) => (p || []).map(([d, k]) => `${d} ${NF_NAME[k]}`).join(', ');
function nfFromText(t) {
  const out = [];
  for (const part of String(t).split(/[,;]+/)) {
    const m = part.trim().match(/^(\d+)\s*(anruf|call|whatsapp|wa|mail|e-mail)/i); if (!m) continue;
    const k = /^(anruf|call)/i.test(m[2]) ? 'call' : /^(whatsapp|wa)/i.test(m[2]) ? 'wa' : 'mail';
    out.push([+m[1], k]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

/* ---------- Diktat nur nach Einschalten ---------- */
const _applyTheme11 = applyTheme;
applyTheme = function () { _applyTheme11(); document.documentElement.classList.toggle('dict', !!A.settings.dictation); };
const _dictate11 = dictate;
dictate = function (id, btn) {
  if (!A.settings.dictation) return toast('Diktat ist aus. Du kannst es unter Einstellungen einschalten.', true);
  return _dictate11(id, btn);
};

/* ---------- Anruf-Listen ---------- */
function dlActive() {
  let x = D.lists.find((l) => l.id === D.active) || D.lists[0];
  if (!x) { x = { id: 'L' + Date.now().toString(36), name: 'Meine Liste', ids: [], res: {} }; D.lists.push(x); D.active = x.id; }
  if (D.active !== x.id) D.active = x.id;
  return x;
}
const dlOpenIds = (L) => L.ids.filter((id) => A.byId[id] && !L.res[id] && !A.byId[id].wrong);
function dlAdd(ids) {
  const L = dlActive(); let n = 0;
  for (const id of ids) if (A.byId[id] && !L.ids.includes(id)) { L.ids.push(id); n++; }
  saveD(); return n;
}
function dlStart(fromId) {
  const L = dlActive();
  if (fromId && L.res[fromId]) { delete L.res[fromId]; saveD(); }
  const open = dlOpenIds(L);
  if (!open.length) return toast(L.ids.length ? 'Alle Leads dieser Liste haben schon ein Ergebnis. „Ergebnisse zurücksetzen“ startet neu.' : 'Die Liste ist leer. Rechts Leads hinzufügen.', true);
  flushPend();
  A.call.dl = L.id; A.call.q = open; A.call.i = Math.max(0, fromId ? open.indexOf(fromId) : 0);
  LOC.run = { list: L.id, at: Date.now() }; saveLOC(); V.runHide = false;
  if (route() === 'anruf') render(); else location.hash = '#/anruf';
  copyQuiet(A.byId[open[A.call.i]]);
}
const DLF = [['now', '🎯 Jetzt anrufen'], ['hot', '🔥 Hot'], ['ne', '📵 Nicht erreicht'], ['neu', '🆕 Neu (nie angerufen)'], ['due', '📅 Fällig heute'], ['nf', '🔁 Nachfass-Reihe fällig'], ['wa', '💬 WhatsApp statt Anruf'], ['sleep', '💤 Eingeschlafen (30 Tage)'], ['prozess', '📄 Angebot / Mandat'], ['open', '📂 Alle offenen']];
const DL_TESTS = {
  hot: (l) => l.hot && !closedStage(l), ne: (l) => l.stage === 'lead' && l.attempts > 0 && !l.reached && !l.wrong, neu: (l) => l.stage === 'lead' && !l.attempts && !l.wrong,
  due: (l) => l.dueToday, nf: (l) => !!(l.nf && l.nf.dueNow), wa: (l) => !!l.waNum && l.stage === 'lead' && missStreak(l) >= (+A.settings.waAfter || 3),
  sleep: (l, now) => l.stage === 'lead' && !l.wrong && now - (l.lastContact || l.lastCall || l.inDate) > 30 * DAY, prozess: (l) => ['mandat', 'mandatz', 'angebot'].includes(l.stage), open: (l) => !closedStage(l),
};
function dlPool() {
  const f = V.f, now = new Date(), q = f.q.trim().toLowerCase(), qd = q.replace(/\D/g, '');
  const test = DL_TESTS[f.k];
  const base = f.k === 'now' || !test ? callQueue() : A.leads.filter((l) => test(l, now)).sort((a, b) => b.score - a.score);
  return base.filter((l) => (!f.list || l.list === f.list) && (!f.ins || l.insurer === f.ins) && (!f.min || l.premiumValue >= +f.min) && (!f.tag || (D.tags[l.id] || []).includes(f.tag))
    && (!q || l.name.toLowerCase().includes(q) || (l.email || '').toLowerCase().includes(q) || (qd.length >= 4 && ((l.phone || '') + (l.phone2 || '')).includes(qd))));
}
const RES_C = (r) => (['Termin gemacht', 'Erreicht'].includes(r) ? 'g' : ['Kein Interesse', 'Falsche Nummer'].includes(r) ? 'r' : 'a');
const allTags = () => [...new Set(Object.values(D.tags).flat())].sort((a, b) => a.localeCompare(b, 'de'));
function lossStats() {
  const m = {};
  for (const l of A.leads) for (const c of l.calls) if (c.result === 'Kein Interesse' && c.mine) { const g = ((c.note || '').match(/^Grund: (.+)$/m) || [])[1] || 'ohne Grund'; m[g] = (m[g] || 0) + 1; }
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}
function resumeBanner() {
  const L = D.lists.find((x) => LOC.run && x.id === LOC.run.list); if (!L || V.runHide || A.call.dl) return '';
  const open = dlOpenIds(L).length, done = L.ids.length - open;
  if (!open || !done || Date.now() - LOC.run.at > 7 * DAY) return '';
  return `<div class="banner">⏯️ Weitermachen? In „${esc(L.name)}“ sind noch ${open} von ${L.ids.length} Leads offen. <button class="btn sm" data-act="dlResume">▶ Weitermachen</button> <button class="btn sm o" data-act="dlResumeHide">Später</button></div>`;
}

function viewDurchlauf() {
  const L = dlActive(), focus = !!A.settings.focus;
  const open = dlOpenIds(L), pool = dlPool();
  const lists = A.S.lists.filter((x) => !A.settings.hiddenLists.includes(x.id)).map((x) => [x.id, x.name]);
  const ins = [...new Set(A.leads.map((l) => l.insurer).filter(Boolean))].sort().map((x) => [x, x]);
  const tags = allTags();
  const rows = L.ids.map((id, i) => {
    const l = A.byId[id]; if (!l) return '';
    const b = bestFor(l), r = L.res[id];
    return leadRow(l, `🕐 ab ${b.h} Uhr${fitsNow(b) ? ' ✓ passt jetzt' : ''} · ${whyText(l)}`, { noDl: true, btn: `${r ? `<span class="tag ${RES_C(r)}">${resIcon(r)} ${esc(r)}</span>` : ''}<span class="mv"><button class="ib" data-act="dlUp" data-i="${i}" title="nach oben">↑</button><button class="ib" data-act="dlDown" data-i="${i}" title="nach unten">↓</button><button class="ib" data-act="dlFrom" data-id="${id}" title="Ab hier starten">▶</button><button class="ib" data-act="dlDel" data-id="${id}" title="Aus der Liste nehmen">✕</button></span>` });
  }).join('');
  const missing = L.ids.filter((id) => !A.byId[id]).length;
  const armed = V.delArm === L.id && Date.now() - V.delArmT < 5000;
  const curView = D.views.find((v) => JSON.stringify({ ...V_F0, ...v.f }) === JSON.stringify(V.f));
  const left = `<section class="card list dlist"><h3>📋 ${esc(L.name)} <span class="tag">${open.length} offen von ${L.ids.length}</span></h3>
    <div class="row-btns wrap dltools"><span class="muted">Sortieren:</span><button class="btn o sm" data-act="dlSort" data-k="time">🕐 Beste Zeit</button><button class="btn o sm" data-act="dlSort" data-k="score">Score</button><button class="btn o sm" data-act="dlSort" data-k="prem">Beitrag</button><button class="btn o sm" data-act="dlClean">Erledigte raus</button><button class="btn o sm" data-act="dlReset">Ergebnisse zurücksetzen</button></div>
    ${rows || '<p class="muted">Die Liste ist leer. Rechts unter „Leads hinzufügen“ einen Filter wählen und Leads mit ＋ holen. Überall in der App holt ＋📞 einen Lead in diese Liste.</p>'}
    ${missing ? `<p class="muted">${missing} Karte(n) gibt es in Trello nicht mehr oder sie liegen in ausgeblendeten Listen. „Erledigte raus“ räumt sie weg.</p>` : ''}</section>`;
  const right = focus ? '' : `<div><section class="card list dpool"><h3>➕ Leads hinzufügen <span class="tag">${pool.length}</span></h3>
    <div class="filters dlf">
      <select data-dlf="k">${DLF.map(([v, n]) => `<option value="${v}"${V.f.k === v ? ' selected' : ''}>${n}</option>`).join('')}</select>
      <input id="dlq" type="search" placeholder="Name, Telefon, E-Mail …" value="${esc(V.f.q)}">
      <select data-dlf="list">${opts(lists, V.f.list, 'Alle Listen (Leadquelle)')}</select>
      <select data-dlf="ins">${opts(ins, V.f.ins, 'Alle Gesellschaften')}</select>
      <select data-dlf="min">${opts([['700', 'Beitrag ab 450 €'], ['1100', 'Beitrag über 1000 €']], V.f.min, 'Jeder Beitrag')}</select>
      ${tags.length ? `<select data-dlf="tag">${opts(tags.map((t) => [t, '🏷️ ' + t]), V.f.tag, 'Alle Etiketten')}</select>` : ''}
    </div>
    <div class="qn views">${D.views.map((v) => `<span class="vchip${curView && curView.id === v.id ? ' on' : ''}"><button class="chip${curView && curView.id === v.id ? ' on' : ''}" data-act="viewUse" data-id="${v.id}">⭐ ${esc(v.name)}</button><button class="x" data-act="viewDel" data-id="${v.id}" title="Ansicht löschen">✕</button></span>`).join('')}<button class="chip" data-act="viewSave">＋ Ansicht speichern</button></div>
    <div class="row-btns wrap"><button class="btn sm" data-act="dlAddSel">＋ Ausgewählte (${[...V.sel].filter((id) => A.byId[id]).length})</button><button class="btn o sm" data-act="dlAddAll" ${pool.length ? '' : 'disabled'}>＋ Alle (${pool.length})</button><button class="btn o sm" data-act="dlNewFrom" ${pool.length ? '' : 'disabled'}>📋 Als neue Liste</button></div>
    ${pool.slice(0, 60).map((l) => leadRow(l, whyText(l), { noDl: true, noPhone: true, tag: 'Score ' + l.score, btn: L.ids.includes(l.id) ? '<span class="tag g">✓ in Liste</span>' : `<input type="checkbox" class="dlsel" data-id="${l.id}" ${V.sel.has(l.id) ? 'checked' : ''} title="auswählen"><button class="ib pr" data-act="dlAdd1" data-id="${l.id}" title="In die Liste">＋</button>` })).join('') || '<p class="muted">Keine passenden Leads.</p>'}
    ${pool.length > 60 ? `<p class="muted">… und ${pool.length - 60} weitere. „＋ Alle“ nimmt alle ${pool.length}.</p>` : ''}</section>
    ${(() => { const ls = lossStats(); return ls.length ? card('🚫 Absage-Gründe', `<table class="kv">${ls.map(([g, n]) => `<tr><td>${esc(g)}</td><td><b>${n}</b></td></tr>`).join('')}</table><p class="muted">Aus deinen Anrufen mit „Kein Interesse“ in Trello.</p>`) : ''; })()}</div>`;
  return `<div class="head"><div><h1>Anruf-Durchlauf</h1><p class="sub">Deine eigene Liste, Lead für Lead. Ergebnisse gehen wie gewohnt als Kommentar nach Trello.</p></div>
    <div class="row-btns"><button class="btn big" data-act="dlGo" ${open.length ? '' : 'disabled'}>▶ Durchlauf starten (${open.length})</button><button class="btn o" data-act="focusTog">${focus ? '✕ Fokus beenden' : '🎯 Fokus'}</button></div></div>
  ${resumeBanner()}${blockBar()}
  <div class="dlbar">${D.lists.length ? `<select data-dlpick="1">${D.lists.map((x) => `<option value="${x.id}"${x.id === L.id ? ' selected' : ''}>${esc(x.name)} (${dlOpenIds(x).length})</option>`).join('')}</select>` : ''}
    <button class="btn o sm" data-act="dlNew">＋ Neue Liste</button><button class="btn o sm" data-act="dlRename">✏️ Umbenennen</button><button class="btn o sm ${armed ? 'red' : ''}" data-act="dlRemove">${armed ? 'Wirklich löschen?' : '🗑 Löschen'}</button></div>
  <div class="cols${focus ? ' one' : ''}">${left}${right}</div>`;
}

/* ---------- ＋📞 an jeder Lead-Zeile ---------- */
const _leadRow11 = leadRow;
leadRow = function (l, why, opt = {}) {
  let h = _leadRow11(l, why, opt);
  if (A.settings.dlBtn && !opt.noDl && A.S) {
    const inL = dlActive().ids.includes(l.id);
    const i = h.lastIndexOf('</div>');
    h = h.slice(0, i) + `<button class="ib dladd${inL ? ' on' : ''}" data-act="dlAdd" data-id="${l.id}" title="${inL ? 'Ist in der Anruf-Liste (nochmal tippen: entfernen)' : 'In die Anruf-Liste'}">${inL ? '✓📞' : '＋📞'}</button>` + h.slice(i);
  }
  return h;
};

/* ---------- Anruf-Modus ---------- */
const OBJ_LIB = [
  ['Kein Interesse', 'Verstehe ich gut. Darf ich trotzdem kurz fragen: Wissen Sie, wie viel Sie bei gleichem Schutz sparen könnten? Der Check ist kostenlos und unverbindlich.'],
  ['Keine Zeit', 'Kein Problem. Wann passt es Ihnen besser? Es dauert nur 10 bis 15 Minuten, und ich richte mich nach Ihnen.'],
  ['Schicken Sie mir was per E-Mail', 'Mache ich gern. Damit es wirklich zu Ihnen passt: Was zahlen Sie aktuell ungefähr im Monat und bei welcher Gesellschaft sind Sie?'],
  ['Ich will keine Leistungen verlieren', 'Genau darum geht es: Die Tarifoptimierung nach § 204 VVG ist ein Wechsel innerhalb Ihrer Gesellschaft. Für gleichwertige Leistungen gibt es keine neue Gesundheitsprüfung.'],
  ['Bin zufrieden mit meinem Tarif', 'Das freut mich. Viele unserer Kunden waren auch zufrieden und zahlen jetzt trotzdem deutlich weniger für fast dieselben Leistungen. Ein kurzer Blick schadet nicht, oder?'],
  ['Was kostet mich das?', 'Der Check ist für Sie kostenlos. Erst wenn wir wirklich eine Ersparnis finden und Sie das möchten, sprechen wir über alles Weitere. Sie gehen kein Risiko ein.'],
  ['Mein Vermittler kümmert sich', 'Sehr gut, dass Sie betreut werden. Die Tarifoptimierung nach § 204 VVG machen viele Vermittler aber nicht, weil sie daran nichts verdienen. Ein zweiter Blick lohnt sich deshalb.'],
  ['Das ist mir zu kompliziert', 'Verstehe ich. Sie müssen dafür fast nichts tun. Sie geben uns eine Vollmacht, und wir holen alle Angebote bei Ihrer Gesellschaft ein. Sie entscheiden am Ende nur noch.'],
  ['Ich habe schon gewechselt', 'Gut zu wissen. Wann war das ungefähr? Seitdem gibt es oft neue Tarife, und nach einer Erhöhung lohnt sich ein neuer Blick fast immer.'],
  ['Woher haben Sie meine Nummer?', 'Sie hatten sich bei uns über die private Krankenversicherung informiert. Ich melde mich, weil Sie damals Interesse an einer Beitragsersparnis hatten.'],
  ['Ich überlege es mir', 'Sehr gern. Was genau möchten Sie sich noch überlegen? Dann kann ich Ihnen gezielt die passenden Infos geben.'],
  ['Ich bin bald in Rente', 'Gerade dann lohnt es sich. Im Alter zählt jeder Euro, und mit der Tarifoptimierung nach § 204 VVG lässt sich der Beitrag oft spürbar senken.'],
  ['Ich wechsle zurück in die gesetzliche', 'Das ist oft gar nicht mehr möglich oder sehr teuer. Lassen Sie uns vorher kurz prüfen, wie viel Sie in Ihrer jetzigen Gesellschaft sparen können.'],
  ['Rufen Sie später an', 'Mache ich. Wann erreiche ich Sie am besten, eher vormittags oder am späten Nachmittag?'],
];
function objAll() {
  const out = [], seen = new Set();
  for (const [o, t] of D.objs) { out.push([o, t, true]); seen.add(o.toLowerCase()); }
  for (const [o, t] of [...OBJECTIONS, ...OBJ_LIB]) if (!seen.has(o.toLowerCase())) { out.push([o, t, false]); seen.add(o.toLowerCase()); }
  return out;
}
const SCRIPT_DEF = {
  neu: ['🆕 Erstkontakt', 'Begrüßung: {anrede}, hier ist {ich}. Sie hatten sich wegen Ihrer privaten Krankenversicherung informiert. Haben Sie zwei Minuten?\nGrund: Viele zahlen bei {gesellschaft} deutlich mehr als nötig. Mit einer Tarifoptimierung nach § 204 VVG bleiben Sie bei Ihrer Gesellschaft und zahlen oft spürbar weniger.\nFragen: Was zahlen Sie im Monat? Wie hoch ist Ihre Selbstbeteiligung? Was ist Ihnen bei den Leistungen wichtig?\nAbschluss: Lassen Sie uns das in einem kurzen Termin genau anschauen. Passt Ihnen eher morgen oder übermorgen?'],
  ne: ['📵 Endlich erreicht', 'Begrüßung: {anrede}, hier ist {ich}. Schön, dass es jetzt klappt, ich hatte es schon ein paarmal versucht.\nGrund: Es geht um Ihren Beitrag bei {gesellschaft}. Ich möchte Ihnen kurz zeigen, wie viel Sie sparen könnten.\nFrage: Passt es gerade fünf Minuten, oder sollen wir einen festen Termin machen?\nAbschluss: Dann trage ich uns fest ein. Welche Uhrzeit ist Ihnen lieber?'],
  rueckruf: ['🔁 Rückruf', 'Begrüßung: {anrede}, hier ist {ich}, wie besprochen melde ich mich wieder.\nAnknüpfen: Letztes Mal ging es um Ihren Beitrag bei {gesellschaft}. Haben Sie inzwischen Ihre Unterlagen zur Hand?\nAbschluss: Dann machen wir direkt den nächsten Schritt.'],
  noshow: ['🙈 Termin verpasst', 'Begrüßung: {anrede}, hier ist {ich}. Wir hatten uns leider verpasst, das kann passieren.\nFrage: Wann passt es Ihnen besser? Ich kann auch abends.\nAbschluss: Ich schicke Ihnen den neuen Termin gleich per WhatsApp als Bestätigung.'],
  mandat: ['✍️ Mandat nachfassen', 'Begrüßung: {anrede}, hier ist {ich}. Ich wollte kurz nachfragen, ob die Vollmacht bei Ihnen angekommen ist.\nFrage: Gibt es dazu noch Fragen? Oft hakt es nur an einer Kleinigkeit.\nAbschluss: Wenn Sie sie heute zurückschicken, können wir die Angebote bei {gesellschaft} direkt anfordern.'],
  angebot: ['📄 Angebot besprechen', 'Begrüßung: {anrede}, hier ist {ich}. Ihr Angebot ist da, und es sieht gut aus.\nKern: Mit der Tarifoptimierung nach § 204 VVG zahlen Sie spürbar weniger, bei gleichwertigen Leistungen.\nFrage: Was spricht für Sie dagegen, das so umzusetzen?\nAbschluss: Dann bereite ich alles vor, Sie müssen nur noch unterschreiben.'],
  rueckhol: ['♻️ Rückhol', 'Begrüßung: {anrede}, hier ist {ich}. Wir hatten vor einiger Zeit Kontakt, damals hat es nicht gepasst.\nGrund: Zum 1. Januar erhöhen viele Gesellschaften wieder die Beiträge. Ich wollte fragen, ob das Thema jetzt wieder interessant ist.\nAbschluss: Ein kurzer Blick ist unverbindlich. Wann passt es Ihnen?'],
  erhoehung: ['📈 Erhöhung 2027', 'Begrüßung: {anrede}, hier ist {ich}. Haben Sie schon Post von {gesellschaft} wegen der Beiträge für 2027 bekommen?\nKern: {erhoehung}\nLösung: Mit der Tarifoptimierung nach § 204 VVG lässt sich das oft abfedern.\nAbschluss: Schicken Sie mir das Schreiben gern als Foto, dann rechne ich es Ihnen durch.'],
};
function scriptFor(l) {
  if (l.stage === 'mandat' || l.stage === 'mandatz') return 'mandat';
  if (l.stage === 'angebot') return 'angebot';
  if (l.stage === 'kein') return 'rueckhol';
  if (l.stage === 'termin') return l.due && !l.dueComplete && l.due < new Date() ? 'noshow' : 'rueckruf';
  if (!l.attempts) return 'neu';
  if (!l.reached && l.attempts >= 2) return 'ne';
  return l.reached || l.due ? 'rueckruf' : 'neu';
}
const scriptRaw = (id) => D.scripts[id] || SCRIPT_DEF[id][1];
function scriptHtml(l, id) {
  const t = fillTpl(scriptRaw(id).replace(/\{ich\}/g, meName() || '{absender}'), l, A.settings);
  return t.split('\n').filter((x) => x.trim()).map((line) => { const m = line.match(/^([^:]{2,20}):\s*(.*)$/); return m ? `<p><b>${esc(m[1])}:</b> ${esc(m[2])}</p>` : `<p>${esc(line)}</p>`; }).join('');
}
const NOTE_SUGG = ['Mailbox, Rückruf-Bitte per WhatsApp geschickt', 'Erreicht, hat Interesse und schickt die Unterlagen', 'Termin vereinbart, Bestätigung per WhatsApp geschickt', 'Hat gerade keine Zeit, ruft zurück', 'Ist zufrieden mit dem Tarif, kein Bedarf', 'Wartet noch auf das Erhöhungsschreiben', 'Unterlagen per Mail geschickt'];
const noteKeys = () => [...QUICK_NOTES, ...NOTE_SUGG].slice(0, 9);
const LOSS = ['Zufrieden mit Tarif', 'Kein Bedarf', 'Keine Zeit', 'Hat Vermittler', 'Misstrauen', 'Zu kompliziert', 'Wechselt in die GKV', 'Schon gewechselt', 'Sonstiges'];

function blockBar() {
  const b = V.blk;
  if (!b) return `<div id="v11blk" class="blk"><button class="btn o sm" data-act="blkStart">🍅 Block starten (B)</button> <span class="muted">${A.settings.blockMin} Min. anrufen, dann ${A.settings.pauseMin} Min. Pause</span></div>`;
  return `<div id="v11blk" class="blk on${b.pause ? ' pause' : ''}">${blkText()}</div>`;
}
function blkText() {
  const b = V.blk; if (!b) return '';
  const left = Math.max(0, Math.round(((b.pause ? b.pauseEnd : b.end) - Date.now()) / 1000));
  const t = fmtDur(left) || '0:00';
  return b.pause ? `☕ Pause · noch ${t} <button class="btn o sm" data-act="blkStop">Pause beenden</button>` : `🍅 Block läuft · noch ${t} · ${b.n} Anrufe <button class="btn o sm" data-act="blkStop">Block beenden</button>`;
}
function blkStart() { V.blk = { start: Date.now(), end: Date.now() + (+A.settings.blockMin || 25) * 60e3, n: 0, pause: false }; render(); }
function blkStop() { V.blk = null; render(); }

viewAnruf = function () {
  const dl = A.call.dl && D.lists.find((x) => x.id === A.call.dl);
  if (A.call.dl && !dl) { A.call.dl = null; A.call.q = null; }
  if (!A.call.q) A.call.q = dl ? dlOpenIds(dl) : callQueue().map((l) => l.id);
  const q = A.call.q.filter((id) => A.byId[id]);
  if (A.call.i >= q.length && q.length) A.call.i = q.length - 1;
  const l = A.byId[q[A.call.i]];
  const dlHead = dl ? `<div class="banner dlh">📋 Durchlauf mit deiner Liste „${esc(dl.name)}“ · <a href="#/durchlauf">Liste ansehen</a> · <button class="lnk" data-act="dlLeave">Liste verlassen</button></div>` : '';
  if (!l) {
    if (dl && LOC.run && LOC.run.list === dl.id) { LOC.run = null; saveLOC(); }
    return `<div class="head"><h1>Anruf-Modus</h1></div>${dlHead}${blockBar()}<div class="empty"><p>🎉 ${dl ? 'Liste fertig. Alle Leads haben ein Ergebnis.' : 'Keine Leads mehr in der Warteschlange.'}</p>${dl ? '<a class="btn o" href="#/durchlauf">Zur Liste</a> <button class="btn" data-act="dlLeave">Normale Warteschlange</button>' : '<button class="btn" data-act="requeue">Neu aufbauen</button>'}</div>`;
  }
  if (V.scrFor !== l.id) { V.scrFor = l.id; V.scr = ''; V.obj = -1; }
  const b = bestFor(l), ms = missStreak(l), quiet = quietNow(), tz = tzHint(l), pin = D.pins[l.id], tags = D.tags[l.id] || [];
  const wa = +A.settings.waAfter || 3;
  const sid = V.scr || scriptFor(l);
  const objs = objAll().map((o, i) => [...o, i]).filter(([o, t]) => !V.objQ || (o + ' ' + t).toLowerCase().includes(V.objQ.toLowerCase()));
  const loc = localNotes(l.id).map((n) => ({ date: new Date(n.d), text: n.t, own: true }));
  const notes = [...loc, ...l.comments.slice(0, 6)].sort((x, y) => y.date - x.date).slice(0, 8);
  const keys = noteKeys();
  const nfTxt = l.nf ? `🔁 Nachfass Tag ${l.nf.day}: ${NF_NAME[l.nf.kind]}${l.nf.dueNow ? ' fällig' : ' am ' + fmtD(l.nf.at, { day: '2-digit', month: '2-digit' })}` : '';
  return `<div class="head"><div><h1>Anruf-Modus</h1><p class="sub">Lead ${A.call.i + 1} von ${q.length} · Tasten 1 bis 7 Ergebnis, N weiter, C Nummer, B Block, K eigene Notiz, ⇧1 bis 9 Bausteine</p></div>
    <div class="row-btns"><button class="btn o" data-act="prevLead">←</button><button class="btn o" data-act="skipLead">Überspringen</button></div></div>
  ${dlHead}${blockBar()}
  ${quiet ? `<div class="banner warn">🌙 ${esc(quiet)}. Lieber eine WhatsApp oder später anrufen?</div>` : ''}
  ${tz ? `<div class="banner">${esc(tz)}</div>` : ''}
  ${pin ? `<div class="banner pin">📌 ${esc(pin)}</div>` : ''}
  ${ms >= wa && l.waNum ? `<div class="banner warn">📵 ${ms}× in Folge nicht erreicht. Lieber eine WhatsApp schicken? <button class="btn sm" data-act="draft" data-id="${l.id}" data-tpl="wa_erst">💬 WhatsApp</button></div>` : ''}
  <div class="cols call">
    <section class="card">
      <div class="who"><span class="avbig">${esc((l.first[0] || '') + (l.last[0] || '')).toUpperCase() || '?'}</span><div class="t"><h2><a data-act="open" data-id="${l.id}">${esc(l.name)}</a> ${l.hot ? '🔥' : ''}</h2><p class="sub">${esc([l.insurer, l.premium, l.job, l.age ? l.age + ' Jahre' : '', l.listName].filter(Boolean).join(' · '))}</p><p class="sub">${esc(whyText(l))}</p></div><div class="timer" id="timer">${A.call.t0 ? fmtDur(Math.round((Date.now() - A.call.t0) / 1000)) : '0:00'}</div></div>
      <div class="hints"><span class="${fitsNow(b) ? 'ok' : ''}">🕐 Beste Zeit ab ${b.h} Uhr (${b.src})${fitsNow(b) ? ' ✓' : ''}</span>${ms ? `<span class="${ms >= wa ? 'bad' : ''}">📵 ${ms}× in Folge nicht erreicht</span>` : ''}${nfTxt ? `<span>${nfTxt}</span>` : ''}${tags.map((t) => `<span class="tg">🏷️ ${esc(t)}</span>`).join('')}</div>
      <div class="bigphone">${phoneBtns(l, true)} ${l.phone2 ? `<button class="btn o" data-act="copy" data-v="${esc(l.phone2)}">📋 ${esc(l.phone2)}</button>` : ''}</div>
      <h4>Wie lief der Anruf?</h4>
      <div class="res big">${RESULTS.map((r, i) => `<button class="btn o" data-act="callres" data-r="${r}"><kbd>${i + 1}</kbd> ${resIcon(r)} ${r}</button>`).join('')}</div>
      <h4>Notiz</h4>
      <textarea id="callnote" data-k="${l.id}" rows="3" placeholder="Kommt mit dem Ergebnis in Trello. Tipp: Stichpunkte mit Komma, dann 🧾"></textarea>
      <div class="qn">${QUICK_NOTES.map((t) => `<button class="chip" data-act="qn" data-t="${esc(t)}" data-for="callnote">${keys.indexOf(t) >= 0 ? `<small>⇧${keys.indexOf(t) + 1}</small> ` : ''}${esc(t)}</button>`).join('')}</div>
      <div class="qn sugg"><span class="muted">Vorschlag:</span> ${NOTE_SUGG.map((t) => `<button class="chip" data-act="qn" data-t="${esc(t)}" data-for="callnote">${keys.indexOf(t) >= 0 ? `<small>⇧${keys.indexOf(t) + 1}</small> ` : ''}${esc(t)}</button>`).join('')}</div>
      <div class="row-btns wrap"><button class="btn o sm" data-act="sumNote">🧾 Zusammenfassen</button><button class="btn o sm" data-act="localNote">📝 Nur hier speichern (K)</button><button class="btn o sm" data-act="dictate" data-for="callnote">🎙️ Diktieren</button><button class="btn o sm" data-act="dlAdd" data-id="${l.id}">${dlActive().ids.includes(l.id) ? '✓ in Anruf-Liste' : '＋📞 Anruf-Liste'}</button></div>
    </section>
    <div>
      ${card('📜 Skript', `<div class="tabs2">${Object.entries(SCRIPT_DEF).map(([k, [n]]) => `<button class="chip${k === sid ? ' on' : ''}" data-act="scr" data-k="${k}">${esc(n)}</button>`).join('')}</div>
        <div class="script">${scriptHtml(l, sid)}</div>
        <details><summary class="muted">✏️ Skript bearbeiten</summary><textarea id="scrEdit" data-k="${sid}" rows="7">${esc(scriptRaw(sid))}</textarea><p class="muted">Platzhalter: {anrede} {ich} {gesellschaft} {beitrag} {erhoehung}. Bitte ohne Gedankenstriche.</p>
        <div class="row-btns"><button class="btn sm" data-act="scrSave" data-k="${sid}">Speichern</button>${D.scripts[sid] ? `<button class="btn o sm" data-act="scrReset" data-k="${sid}">Original</button>` : ''}</div></details>`)}
      ${card('📚 Einwände', `<input id="objq" type="search" placeholder="Einwand suchen …" value="${esc(V.objQ)}">
        <div class="objs">${objs.map(([o, t, own, i]) => `<div class="obj${V.obj === i ? ' on' : ''}"><button class="lnk" data-act="objPick" data-i="${i}">${own ? '⭐ ' : ''}${esc(o)}</button>${own ? `<button class="x" data-act="objDel" data-o="${esc(o)}" title="Eigenen Einwand löschen">✕</button>` : ''}${V.obj === i ? `<p class="quote">„${esc(t)}“</p>` : ''}</div>`).join('') || '<p class="muted">Nichts gefunden.</p>'}</div>
        <details><summary class="muted">＋ Eigener Einwand</summary><input id="objN" placeholder="Einwand, z. B. Ich bin im Urlaub"><textarea id="objT" rows="3" placeholder="Deine Antwort"></textarea><button class="btn sm" data-act="objAdd">Speichern</button></details>`)}
      ${card('🕘 Bisher', notes.length ? notes.map((c) => `<div class="ev${c.own ? ' own' : ''}"><div><small>${c.own ? '🔒 Nur auf diesem Gerät' : esc(c.mine ? 'Du' : c.author)} · ${fmtDT(c.date)}</small><p>${esc(c.text).replace(/\n/g, '<br>')}</p></div></div>`).join('') : '<p class="muted">Noch kein Kontakt.</p>')}
    </div>
  </div>`;
};

/* Ergebnis: Absage-Grund, Liste, Block-Zähler, Rückgängig */
function lossDialog(cb) {
  V.lossCb = cb; V.lossAt = Date.now();
  dialog(`<h2>🚫 Warum kein Interesse?</h2><p class="sub">Der Grund steht in der Notiz in Trello und in der Auswertung „Absage-Gründe“. Tasten 1 bis 9.</p>
    <div class="qn loss">${LOSS.map((g, i) => `<button class="chip" data-act="lossPick" data-g="${esc(g)}"><small>${i + 1}</small> ${esc(g)}</button>`).join('')}</div>
    <div class="row-btns"><button class="btn o" data-act="closeDlg">Abbrechen</button><button class="btn o" data-act="lossPick" data-g="">Ohne Grund</button></div>`, 'loss');
}
function curId() { return (A.call.q || []).filter((x) => A.byId[x])[A.call.i]; }
callResult = async function (r, reason) {
  const id = curId(); const l = A.byId[id]; if (!l) return;
  if (r === 'Kein Interesse' && reason === undefined && A.settings.lossAsk) return lossDialog((g) => callResult(r, g || ''));
  flushPend();
  const sec = A.call.t0 ? Math.round((Date.now() - A.call.t0) / 1000) : 0;
  const ta = $('#callnote'); let note = ((ta && ta.value) || '').trim(); if (ta) ta.value = '';
  if (reason) note = (note ? note + '\n' : '') + 'Grund: ' + reason;
  V.lastRes = Date.now(); V.hinted = false;
  if (V.blk && !V.blk.pause) V.blk.n++;
  const dl = A.call.dl && D.lists.find((x) => x.id === A.call.dl);
  if (dl && dl.ids.includes(id)) { dl.res[id] = r; saveD(); }
  const qi = A.call.q.indexOf(id); A.call.q.splice(qi, 1);
  if (r === 'Termin gemacht' || r === 'Später anrufen') {
    await logCall(l, r, sec, note);
    return terminDialog(A.byId[id], r === 'Später anrufen', () => { nextLead(0); copyQuiet(A.byId[curId()]); });
  }
  const undo = +A.settings.undoSec || 0;
  if (undo > 0) { V.pend = { id, r, sec, note, dl: dl ? dl.id : '', qi, i: A.call.i, until: Date.now() + undo * 1000, t: setTimeout(flushPend, undo * 1000) }; showUndo(); }
  else await logCall(l, r, sec, note);
  if (r === 'Mailbox' && l.waNum) toast('Tipp: WhatsApp mit Rückrufbitte über die Lead-Akte senden.');
  nextLead(0); copyQuiet(A.byId[curId()]);
};
function showUndo() {
  const p = V.pend; if (!p) return; const l = A.byId[p.id];
  let el = $('#v11undo'); if (!el) { el = document.createElement('div'); el.id = 'v11undo'; document.body.appendChild(el); }
  el.innerHTML = `↩️ <span>„${esc(p.r)}“ für ${esc(l ? l.name : '')} geht in <b>${Math.max(0, Math.ceil((p.until - Date.now()) / 1000))}</b> s nach Trello</span> <button class="btn sm" data-act="undoRes">Rückgängig</button>`;
}
function hideUndo() { const el = $('#v11undo'); if (el) el.remove(); }
function flushPend() {
  const p = V.pend; if (!p) return; V.pend = null; clearTimeout(p.t); hideUndo();
  const l = A.byId[p.id]; if (l) logCall(l, p.r, p.sec, p.note).catch((e) => toast(e.message, true));
}
addEventListener('pagehide', flushPend);
document.addEventListener('visibilitychange', () => { if (document.hidden) flushPend(); });

/* ---------- Lead-Akte: 📌, Etiketten, eigene Notizen, ＋📞 ---------- */
const _renderLead11 = renderLead;
renderLead = function () {
  const vals = keepVals('#sheet');
  _renderLead11();
  const l = A.byId[A.lead]; const sh = $('#sheet .sheet'); if (!l || !sh) return;
  const inL = dlActive().ids.includes(l.id);
  const acts = $('.sh-acts', sh); if (acts) acts.insertAdjacentHTML('beforeend', `<button class="btn o" data-act="dlAdd" data-id="${l.id}">${inL ? '✓ In Anruf-Liste' : '＋📞 Anruf-Liste'}</button>`);
  const b = bestFor(l), ms = missStreak(l);
  const sub = $('.sh-head .sub', sh); if (sub) sub.insertAdjacentHTML('afterend', `<p class="sub hints"><span class="${fitsNow(b) ? 'ok' : ''}">🕐 ab ${b.h} Uhr (${b.src})</span>${ms ? `<span>📵 ${ms}× in Folge nicht erreicht</span>` : ''}${l.nf ? `<span>🔁 Nachfass Tag ${l.nf.day}: ${NF_NAME[l.nf.kind]}${l.nf.dueNow ? ' fällig' : ''}</span>` : ''}</p>`);
  const right = $('.sh-grid > div:nth-child(2)', sh);
  const tags = D.tags[l.id] || [];
  if (right) right.insertAdjacentHTML('afterbegin', `<h4>📌 Persönliche Notiz</h4><textarea id="pin-${l.id}" data-pin="${l.id}" rows="2" placeholder="Nur für dich, z. B. spricht schnell, Hund heißt Bello">${esc(D.pins[l.id] || '')}</textarea>
    <h4>🏷️ Etiketten</h4><div class="qn tags">${tags.map((t) => `<span class="vchip"><span class="chip on">🏷️ ${esc(t)}</span><button class="x" data-act="tagDel" data-id="${l.id}" data-t="${esc(t)}" title="Etikett entfernen">✕</button></span>`).join('')}<input id="tagIn-${l.id}" class="tagin" list="v11tags" data-tagfor="${l.id}" placeholder="Neues Etikett, Enter"><datalist id="v11tags">${allTags().map((t) => `<option value="${esc(t)}">`).join('')}</datalist></div>`);
  const sv = $('[data-act="saveNote"]', sh); if (sv) sv.insertAdjacentHTML('beforebegin', `<button class="btn o sm" data-act="localNoteAkte" data-id="${l.id}" title="Nur auf diesem Gerät speichern, nicht in Trello">📝 Nur hier</button>`);
  const tl = $('.tl', sh); const ln = localNotes(l.id);
  if (tl && ln.length) tl.insertAdjacentHTML('afterbegin', ln.map((n, i) => `<div class="ev mine own"><span class="av">🔒</span><div><small>Nur auf diesem Gerät · ${fmtDT(new Date(n.d))} <button class="x" data-act="localDel" data-id="${l.id}" data-i="${i}" title="Löschen">✕</button></small><p>${esc(n.t).replace(/\n/g, '<br>')}</p></div></div>`).join(''));
  restoreVals('#sheet', vals);
};

/* ---------- Einstellungen ---------- */
const _viewSettings11 = viewSettings;
viewSettings = function () {
  const s = A.settings;
  let h = _viewSettings11().replace(/<p class="muted">Nachfass-Reihe:[^<]*<\/p>/, '<p class="muted">Nachfass-Reihe: siehe Karte „Anruf-Durchlauf und Anruf-Modus“.</p>');
  const ck = (k, t) => `<label class="chk"><input type="checkbox" data-setb="${k}" ${s[k] ? 'checked' : ''}> ${t}</label>`;
  const num = (k, t) => `<label>${t}<input data-set="${k}" type="number" min="0" value="${esc(s[k])}"></label>`;
  const tm = (k, t) => `<label>${t}<input data-set="${k}" type="time" value="${esc(s[k])}"></label>`;
  return h + card('📞 Anruf-Durchlauf und Anruf-Modus', `
    ${ck('dlBtn', '＋📞 an jeder Lead-Zeile (holt den Lead in die Anruf-Liste)')}
    ${ck('dlCopy', 'Im Durchlauf die Nummer des nächsten Leads automatisch kopieren')}
    ${ck('nfOn', 'Nachfass-Reihe nach „nicht erreicht“ mit Anrufen')}
    <label>Nachfass-Reihe (Tage nach dem ersten Versuch)<input data-nftext="1" value="${esc(nfToText(s.nfPlan2))}"></label><p class="muted">Schreibweise: 1 Anruf, 2 Anruf, 4 WhatsApp, 7 Anruf, 14 Mail. Endet, sobald der Lead erreicht ist.</p>
    ${ck('potScore', '💶 Potenzial-Score: lang laufende Tarife und fällige Nachfass-Anrufe rücken nach oben')}
    ${ck('lossAsk', '🚫 Bei „Kein Interesse“ nach dem Grund fragen')}
    ${ck('pauseHint', '☕ Hinweis nach 10 Minuten ohne Ergebnis')}
    ${ck('quietGuard', '🌙 Ruhezeiten-Warnung (Sonntag, Feiertag, früh, spät)')}
    ${ck('tzHint', '🌍 Zeitzonen-Hinweis bei Auslandsnummern')}
    ${ck('dictation', '🎙️ Diktat (die Spracherkennung des Browsers schickt den Ton an Apple oder Google)')}
    <div class="frm">${num('waAfter', 'WhatsApp vorschlagen ab so vielen Fehlversuchen')}${num('undoSec', 'Rückgängig-Zeit nach Ergebnis (Sekunden, 0 = aus)')}${num('blockMin', 'Anruf-Block (Minuten)')}${num('pauseMin', 'Pause nach Block (Minuten)')}${tm('callFrom', 'Anrufe ab')}${tm('callTo', 'Anrufe bis')}</div>`);
};

/* ---------- Navigation, Mehr, Heute ---------- */
NAV.splice(3, 0, ['durchlauf', '🎯', 'Durchlauf']);
MOBILE_NAV.splice(3, 1, ['durchlauf', '🎯', 'Durchlauf']);
viewMehr = function () {
  return `<div class="head"><h1>Mehr</h1></div><section class="card menu">${[['pipeline', '🗂️', 'Pipeline'], ['termine', '📅', 'Termine & Wochenplan'], ['vorlagen', '📝', 'Vorlagen'], ['aktion', '✉️', 'Aktion 2027'], ['auswertung', '📈', 'Auswertung'], ['einstellungen', '⚙️', 'Einstellungen']].map(([k, i, n]) => `<a class="row" href="#/${k}"><span class="mi">${i}</span><div class="t"><b>${n}</b></div>›</a>`).join('')}</section>`;
};
const _viewHeute11 = viewHeute;
viewHeute = function () { const h = _viewHeute11(); const rb = resumeBanner(); if (!rb) return h; const i = h.indexOf('<div class="kpis">'); return i < 0 ? rb + h : h.slice(0, i) + rb + h.slice(i); };

render = function () {
  if (!Trello.token) { $('#view').innerHTML = viewSetup(); renderNav(); return; }
  if (!A.settings.boardId) { $('#view').innerHTML = viewPickBoard(); renderNav(); return; }
  if (!A.S) { $('#view').innerHTML = `<div class="empty"><div class="spin"></div><p>Lade deine Leads aus Trello …</p></div>`; renderNav(); return; }
  const r = route();
  if (r === 'anruf') { if (!V.lastRes) V.lastRes = Date.now(); } else { V.lastRes = 0; V.hinted = false; }
  const fn = { heute: viewHeute, leads: viewLeads, anruf: viewAnruf, durchlauf: viewDurchlauf, pipeline: viewPipeline, termine: viewTermine, vorlagen: viewVorlagen, aktion: viewAktion, auswertung: viewAuswertung, einstellungen: viewSettings, mehr: viewMehr }[r] || viewHeute;
  const keep = document.activeElement && document.activeElement.id; const pos = keep && document.activeElement.selectionStart;
  const vals = keepVals('#view');
  $('#view').innerHTML = (A.err ? `<div class="banner bad">${esc(A.err)}</div>` : '') + fn();
  restoreVals('#view', vals);
  if (keep && $('#' + keep)) { const el = $('#' + keep); el.focus(); try { el.setSelectionRange(pos, pos); } catch {} }
  document.body.classList.toggle('focus', !!A.settings.focus && (r === 'durchlauf' || (r === 'anruf' && !!A.call.dl)));
  renderNav(); renderStatus();
  if (A.lead) renderLead();
  if (r === 'termine') loadWeek();
};

/* ---------- Bedienung ---------- */
const prompt2 = (q, d) => { const x = window.prompt(q, d); return x === null ? null : x.trim(); };
Object.assign(ACT, {
  dlAdd: (d) => { const L = dlActive(); const i = L.ids.indexOf(d.id); if (i >= 0) { L.ids.splice(i, 1); delete L.res[d.id]; saveD(); toast(`Aus „${L.name}“ entfernt.`); } else { dlAdd([d.id]); toast(`In „${L.name}“ aufgenommen.`); } render(); },
  dlAdd1: (d) => { dlAdd([d.id]); V.sel.delete(d.id); render(); },
  dlAddSel: () => { const n = dlAdd([...V.sel]); V.sel.clear(); toast(n ? `${n} Leads aufgenommen.` : 'Erst Leads anhaken.'); render(); },
  dlAddAll: () => { const n = dlAdd(dlPool().map((l) => l.id)); toast(`${n} Leads aufgenommen.`); render(); },
  dlNewFrom: () => {
    const ids = V.sel.size ? [...V.sel] : dlPool().map((l) => l.id);
    const name = prompt2('Name der neuen Liste', `${(DLF.find(([k]) => k === V.f.k) || ['', 'Liste'])[1].replace(/^\S+\s/, '')} ${fmtD(new Date(), { day: '2-digit', month: '2-digit' })}`); if (!name) return;
    const L = { id: 'L' + Date.now().toString(36), name, ids: ids.filter((id) => A.byId[id]), res: {} }; D.lists.push(L); D.active = L.id; V.sel.clear(); saveD(); toast(`Liste „${name}“ mit ${L.ids.length} Leads angelegt.`); render();
  },
  dlNew: () => { const name = prompt2('Name der neuen Liste', 'Liste ' + fmtD(new Date(), { day: '2-digit', month: '2-digit' })); if (!name) return; const L = { id: 'L' + Date.now().toString(36), name, ids: [], res: {} }; D.lists.push(L); D.active = L.id; saveD(); render(); },
  dlRename: () => { const L = dlActive(); const name = prompt2('Neuer Name', L.name); if (!name) return; L.name = name; saveD(); render(); },
  dlRemove: () => {
    const L = dlActive();
    if (V.delArm === L.id && Date.now() - V.delArmT < 5000) { D.lists = D.lists.filter((x) => x.id !== L.id); D.active = (D.lists[0] || {}).id || ''; if (A.call.dl === L.id) { A.call.dl = null; A.call.q = null; } V.delArm = ''; saveD(); toast(`Liste „${L.name}“ gelöscht. In Trello ändert sich nichts.`); }
    else { V.delArm = L.id; V.delArmT = Date.now(); }
    render();
  },
  dlUp: (d) => { const L = dlActive(), i = +d.i; if (i > 0) { [L.ids[i - 1], L.ids[i]] = [L.ids[i], L.ids[i - 1]]; saveD(); render(); } },
  dlDown: (d) => { const L = dlActive(), i = +d.i; if (i < L.ids.length - 1) { [L.ids[i + 1], L.ids[i]] = [L.ids[i], L.ids[i + 1]]; saveD(); render(); } },
  dlDel: (d) => { const L = dlActive(); L.ids = L.ids.filter((x) => x !== d.id); delete L.res[d.id]; saveD(); render(); },
  dlFrom: (d) => dlStart(d.id), dlGo: () => dlStart(),
  dlResume: () => { const L = D.lists.find((x) => LOC.run && x.id === LOC.run.list); if (L) { D.active = L.id; dlStart(); } },
  dlResumeHide: () => { V.runHide = true; render(); },
  dlLeave: () => { flushPend(); A.call.dl = null; A.call.q = null; A.call.i = 0; render(); },
  dlSort: (d) => {
    const L = dlActive(), h = new Date().getHours();
    const tKey = (l) => { const b = bestFor(l); return fitsNow(b) ? 0 : ((b.h - h + 24) % 24) + 1; };
    const by = { time: (a, b) => tKey(a) - tKey(b) || b.score - a.score, score: (a, b) => b.score - a.score, prem: (a, b) => b.premiumValue - a.premiumValue || b.score - a.score }[d.k];
    L.ids = L.ids.filter((id) => A.byId[id]).map((id) => A.byId[id]).sort(by).map((l) => l.id); saveD(); render();
  },
  dlClean: () => { const L = dlActive(); const n = L.ids.length; L.ids = L.ids.filter((id) => A.byId[id] && !L.res[id]); L.res = {}; saveD(); toast(`${n - L.ids.length} Leads aus der Liste genommen.`); render(); },
  dlReset: () => { const L = dlActive(); L.res = {}; saveD(); toast('Ergebnisse zurückgesetzt. Der nächste Durchlauf beginnt oben.'); render(); },
  focusTog: () => { saveSettings({ focus: !A.settings.focus }); render(); },
  viewSave: () => { const name = prompt2('Name der Ansicht', (DLF.find(([k]) => k === V.f.k) || ['', 'Ansicht'])[1].replace(/^\S+\s/, '')); if (!name) return; D.views.push({ id: 'v' + Date.now().toString(36), name, f: { ...V.f } }); saveD(); render(); },
  viewUse: (d) => { const v = D.views.find((x) => x.id === d.id); if (v) { V.f = { ...V_F0, ...v.f }; V.sel.clear(); render(); } },
  viewDel: (d) => { D.views = D.views.filter((x) => x.id !== d.id); saveD(); render(); },
  blkStart: () => blkStart(), blkStop: () => blkStop(),
  undoRes: () => {
    const p = V.pend; if (!p) return; clearTimeout(p.t); V.pend = null; hideUndo();
    const L = p.dl && D.lists.find((x) => x.id === p.dl); if (L) { delete L.res[p.id]; saveD(); }
    if (V.blk && V.blk.n) V.blk.n--;
    A.call.q.splice(Math.min(p.qi, A.call.q.length), 0, p.id); A.call.i = A.call.q.filter((x) => A.byId[x]).indexOf(p.id);
    nextLead(0); const ta = $('#callnote'); if (ta) ta.value = p.note.replace(/\n?Grund: .*$/, ''); toast('Rückgängig gemacht. Nichts wurde an Trello geschickt.');
  },
  lossPick: (d) => { const cb = V.lossCb; V.lossCb = null; closeDlg(); if (cb) cb(d.g); },
  sumNote: () => {
    const n = $('#callnote'); const raw = ((n && n.value) || '').trim();
    if (/^Telefonat geführt\./.test(raw)) return toast('Das ist schon zusammengefasst.');
    const pts = raw.split(/[\n;,]+|\s\/\s/).map((x) => x.trim()).filter(Boolean);
    if (!pts.length) return toast('Erst Stichpunkte ins Notizfeld schreiben, getrennt mit Komma.', true);
    const next = pts.find((x) => /^(ns|nächst|wv|rückruf|termin)/i.test(x));
    const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
    const rest = pts.filter((x) => x !== next).map((x) => cap(x.replace(/\.$/, '')));
    n.value = `Telefonat geführt.${rest.length ? ' ' + rest.join('. ') + '.' : ''}${next ? ` Nächster Schritt: ${cap(next.replace(/^(ns|nächster schritt)\s*:?\s*/i, ''))}.` : ''}`;
    toast('Zusammenfassung steht im Notizfeld. Sie geht mit dem Ergebnis nach Trello.');
  },
  localNote: () => {
    const id = curId(); const n = $('#callnote'); const t = ((n && n.value) || '').trim();
    if (!id || !t) return toast('Erst etwas ins Notizfeld schreiben.', true);
    (LOC.notes[id] = LOC.notes[id] || []).unshift({ d: Date.now(), t }); saveLOC(); n.value = ''; toast('Notiz nur auf diesem Gerät gespeichert.'); render();
  },
  localNoteAkte: (d) => {
    const n = $('#note-' + d.id); const t = ((n && n.value) || '').trim(); if (!t) return toast('Erst etwas ins Notizfeld schreiben.', true);
    (LOC.notes[d.id] = LOC.notes[d.id] || []).unshift({ d: Date.now(), t }); saveLOC(); n.value = ''; toast('Notiz nur auf diesem Gerät gespeichert.'); renderLead();
  },
  localDel: (d) => { const a = LOC.notes[d.id] || []; a.splice(+d.i, 1); saveLOC(); renderLead(); },
  tagDel: (d) => { D.tags[d.id] = (D.tags[d.id] || []).filter((t) => t !== d.t); if (!D.tags[d.id].length) delete D.tags[d.id]; saveD(); renderLead(); },
  scr: (d) => { V.scr = d.k; render(); },
  scrSave: (d) => { const t = ($('#scrEdit') || {}).value || ''; if (/ [–—] /.test(t)) toast('Hinweis: Im Skript stehen Gedankenstriche.', true); D.scripts[d.k] = t; saveD(); toast('Skript gespeichert.'); render(); },
  scrReset: (d) => { delete D.scripts[d.k]; saveD(); render(); },
  objPick: (d) => { const i = +d.i; V.obj = V.obj === i ? -1 : i; const o = objAll()[i]; if (o && V.obj === i) copy(o[1], 'Antwort'); render(); },
  objAdd: () => { const o = ($('#objN').value || '').trim(), t = ($('#objT').value || '').trim(); if (!o || !t) return toast('Bitte Einwand und Antwort eintragen.', true); D.objs = [[o, t], ...D.objs.filter(([x]) => x.toLowerCase() !== o.toLowerCase())]; saveD(); toast('Einwand gespeichert.'); render(); },
  objDel: (d) => { D.objs = D.objs.filter(([x]) => x !== d.o); saveD(); render(); },
});
const _result11 = ACT.result;
ACT.result = (d) => {
  if (d.r === 'Kein Interesse' && A.settings.lossAsk) return lossDialog(async (g) => { await logCall(A.byId[d.id], d.r, 0, g ? 'Grund: ' + g : ''); toast('Gespeichert: Kein Interesse'); });
  return _result11(d);
};

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.dlf) { V.f[el.dataset.dlf] = el.value; V.sel.clear(); render(); }
  if (el.classList.contains('dlsel')) { el.checked ? V.sel.add(el.dataset.id) : V.sel.delete(el.dataset.id); const b = $('[data-act="dlAddSel"]'); if (b) b.textContent = `＋ Ausgewählte (${V.sel.size})`; }
  if (el.dataset.dlpick) { D.active = el.value; V.delArm = ''; saveD(); render(); }
  if (el.dataset.nftext) { const p = nfFromText(el.value); if (!p.length) { toast('Nicht verstanden. Beispiel: 1 Anruf, 2 Anruf, 4 WhatsApp', true); return; } saveSettings({ nfPlan2: p }); rebuild(); el.value = nfToText(p); toast('Nachfass-Reihe gespeichert.'); }
  if (['potScore', 'nfOn', 'waAfter'].includes(el.dataset.setb || el.dataset.set)) rebuild();
  if (el.dataset.act === 'board') { ensureD(); dPulled = 0; }
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'dlq') { V.f.q = el.value; clearTimeout(V.qT); V.qT = setTimeout(render, 250); }
  if (el.id === 'objq') { V.objQ = el.value; clearTimeout(V.oT); V.oT = setTimeout(render, 200); }
  if (el.dataset.pin) { const v = el.value.trim(); if (v) D.pins[el.dataset.pin] = v; else delete D.pins[el.dataset.pin]; saveD(); }
});
document.addEventListener('keydown', (e) => {
  const dlg = $('#dlg');
  if (dlg.classList.contains('loss') && /^[1-9]$/.test(e.key) && Date.now() - (V.lossAt || 0) > 250) { const b = $$('#dlg .loss [data-act=lossPick]')[+e.key - 1]; if (b) { e.preventDefault(); b.click(); } return; }
  if (e.target.dataset && e.target.dataset.tagfor && e.key === 'Enter') {
    e.preventDefault(); const t = e.target.value.trim(); if (!t) return; const id = e.target.dataset.tagfor;
    D.tags[id] = [...new Set([...(D.tags[id] || []), t])]; saveD(); renderLead(); const n = $('#tagIn-' + id); if (n) n.focus(); return;
  }
  if (e.shiftKey && /^Digit[1-9]$/.test(e.code) && !e.metaKey && !e.ctrlKey && !e.altKey) {
    const ae = document.activeElement; let t = null;
    if (ae && ae.tagName === 'TEXTAREA' && (ae.id === 'callnote' || ae.id.startsWith('note-'))) t = ae;
    else if (route() === 'anruf' && !/INPUT|TEXTAREA|SELECT/.test(ae.tagName) && !dlg.className && !A.lead) t = $('#callnote');
    if (t) { const k = noteKeys()[+e.code.slice(5) - 1]; if (k) { e.preventDefault(); t.value = (t.value ? t.value.trim() + ', ' : '') + k; t.focus(); } }
    return;
  }
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || dlg.className || A.lead || e.metaKey || e.ctrlKey || e.altKey) return;
  const r = route(), k = e.key.toLowerCase();
  if ((r === 'anruf' || r === 'durchlauf') && k === 'b') { e.preventDefault(); V.blk ? blkStop() : blkStart(); }
  if (r === 'anruf' && k === 'k') { e.preventDefault(); ACT.localNote(); }
});

/* Sekunden-Takt: Block, Rückgängig, Pausen-Hinweis */
setInterval(() => {
  const now = Date.now();
  if (V.blk) {
    const b = V.blk;
    if (!b.pause && now >= b.end) { b.pause = true; b.pauseEnd = now + (+A.settings.pauseMin || 5) * 60e3; beep(); toast(`🍅 Block fertig: ${b.n} Anrufe. Jetzt ${A.settings.pauseMin} Minuten Pause.`); if ($('#v11blk')) $('#v11blk').outerHTML = blockBar(); }
    else if (b.pause && now >= b.pauseEnd) { V.blk = null; beep(); toast('☕ Pause vorbei. Neuer Block mit B.'); if ($('#v11blk')) $('#v11blk').outerHTML = blockBar(); }
    else { const el = $('#v11blk'); if (el) el.innerHTML = blkText(); }
  }
  if (V.pend) { const el = $('#v11undo b'); if (el) el.textContent = Math.max(0, Math.ceil((V.pend.until - now) / 1000)); }
  if (A.settings.pauseHint && route() === 'anruf' && V.lastRes && !V.hinted && now - V.lastRes > 10 * 60e3 && !(V.blk && V.blk.pause) && !document.hidden) { V.hinted = true; toast('☕ Seit 10 Minuten kein Ergebnis. Kurz Pause machen oder weiter?'); }
}, 1000);

/* boot() wird am Ende von v13.js aufgerufen */
