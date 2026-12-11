/* Lead-Cockpit · App-Zustand, Einstellungen, Laden und Schreiben */
'use strict';
const VERSION = '1.0.2';
const DEFAULTS = {
  name: '', signature: '', phone: '', bookingLink: '', boardId: '', googleClientId: '', calendarId: 'primary',
  goalCallsDay: 30, goalTermineWeek: 5, workStart: '09:00', workEnd: '18:00', slotMin: 30, terminLen: 60, feierabend: '18:00',
  commission: 1000, quote: 0, stageOf: {}, hiddenLists: [], listCost: {}, theme: 'auto', big: false, autoNext: true, driveAuto: true,
  nfPlan: [[1, 'wa'], [3, 'mail'], [7, 'call']], templates: null, queueSkip: {},
};
const A = { S: null, leads: [], byId: {}, settings: { ...DEFAULTS }, syncing: false, lastSync: null, err: '', online: navigator.onLine };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtD = (d, o) => d ? d.toLocaleDateString('de-DE', o || { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
const fmtT = (d) => d ? d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '';
const fmtDT = (d) => d ? d.toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
const rel = (d) => { if (!d) return ''; const m = Math.round((Date.now() - d) / 6e4); if (m < 1) return 'gerade eben'; if (m < 60) return `vor ${m} Min.`; const h = Math.round(m / 60); if (h < 24) return `vor ${h} Std.`; const t = Math.round(h / 24); return t === 1 ? 'gestern' : t < 30 ? `vor ${t} Tagen` : fmtD(d); };
const eur = (n) => Math.round(n || 0).toLocaleString('de-DE') + ' €';

/* ---------- Einstellungen (lokal + Sicherung in Trello) ---------- */
function loadSettings() {
  try { A.settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('lc.settings') || '{}') }; } catch { A.settings = { ...DEFAULTS }; }
  Trello.key = localStorage.getItem('lc.tkey') || ''; Trello.token = localStorage.getItem('lc.ttok') || '';
}
let settingsTimer;
function saveSettings(patch) {
  Object.assign(A.settings, patch || {});
  localStorage.setItem('lc.settings', JSON.stringify(A.settings));
  applyTheme();
  clearTimeout(settingsTimer); settingsTimer = setTimeout(pushSettings, 3000);
}
const settingsCardName = () => `⚙️ Lead-Cockpit Einstellungen ${(A.S && A.S.me && A.S.me.username) || ''}`.trim();
async function pushSettings() {
  if (!A.S || !navigator.onLine) return;
  const json = JSON.stringify({ v: 1, at: Date.now(), s: A.settings });
  if (json.length > 15000) return;
  try {
    let id = localStorage.getItem('lc.scard');
    if (!id) {
      const closed = await Trello.req('GET', `/boards/${A.S.board.id}/cards/closed`, { fields: 'name' });
      const f = closed.find((c) => c.name.startsWith(settingsCardName() + ' ('));
      if (f) id = f.id;
      else {
        const list = A.S.lists[A.S.lists.length - 1];
        const c = await Trello.req('POST', '/cards', { idList: list.id, name: settingsCardName() + ' (nicht löschen)', desc: json, pos: 'bottom' });
        await Trello.req('PUT', `/cards/${c.id}`, { closed: 'true' }); id = c.id;
      }
      localStorage.setItem('lc.scard', id);
    }
    await Trello.req('PUT', `/cards/${id}`, { desc: json });
  } catch (e) { console.warn('Einstellungen nicht gesichert', e); }
}
async function pullSettings() {
  try {
    const closed = await Trello.req('GET', `/boards/${A.S.board.id}/cards/closed`, { fields: 'name,desc' });
    const f = closed.find((c) => c.name.startsWith(settingsCardName() + ' (')); if (!f) return;
    localStorage.setItem('lc.scard', f.id);
    const j = JSON.parse(f.desc || '{}');
    if (j.s && j.at > (+localStorage.getItem('lc.settingsAt') || 0)) { A.settings = { ...DEFAULTS, ...j.s }; localStorage.setItem('lc.settings', JSON.stringify(A.settings)); localStorage.setItem('lc.settingsAt', j.at); applyTheme(); }
  } catch (e) { console.warn(e); }
}
function applyTheme() {
  const t = A.settings.theme;
  document.documentElement.dataset.theme = t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t;
  document.documentElement.classList.toggle('big', !!A.settings.big);
}
function templates() {
  const own = A.settings.templates;
  if (!own) return TPL_DEFAULT.map((t) => ({ ...t }));
  const byId = Object.fromEntries(own.map((t) => [t.id, t]));
  return [...TPL_DEFAULT.filter((t) => !byId[t.id] || !byId[t.id].deleted).map((t) => ({ ...t, ...(byId[t.id] || {}) })), ...own.filter((t) => t.custom && !t.deleted)];
}

/* ---------- Laden ---------- */
async function loadCache() {
  const c = await db.get('board:' + A.settings.boardId, null);
  if (c) { A.S = c; A.lastSync = c.syncedAt ? new Date(c.syncedAt) : null; rebuild(); }
}
async function sync(full) {
  if (A.syncing || !Trello.token || !A.settings.boardId) return;
  if (!navigator.onLine) { A.err = 'Offline: du siehst den letzten Stand. Änderungen werden gesendet, sobald Netz da ist.'; render(); return; }
  A.syncing = true; A.err = ''; renderStatus();
  try {
    const bid = A.settings.boardId;
    const [me, board, cards] = await Promise.all([A.S && A.S.me ? Promise.resolve(A.S.me) : Trello.me(), Trello.board(bid), Trello.cards(bid)]);
    const old = A.S && A.S.board && A.S.board.shortLink === board.shortLink ? A.S.actions || [] : [];
    const since = !full && old.length ? old.reduce((m, a) => (a.date > m ? a.date : m), '') : undefined;
    const fresh = await Trello.actions(bid, since);
    const seen = new Set(fresh.map((a) => a.id));
    const actions = [...fresh, ...old.filter((a) => !seen.has(a.id) && !a.pending)];
    const firstLoad = !A.S || !A.S.cards;
    const knownIds = new Set(((A.S && A.S.cards) || []).map((c) => c.id));
    A.S = { me, board: { id: board.id, name: board.name, shortLink: board.shortLink, url: board.url }, lists: board.lists, labels: board.labels, members: board.members, cards, actions, syncedAt: Date.now() };
    if (!firstLoad) A.newIds = cards.filter((c) => !knownIds.has(c.id)).map((c) => c.id);
    await db.set('board:' + bid, A.S);
    A.lastSync = new Date();
    if (firstLoad) await pullSettings();
    for (const op of Outbox.items) applyOp(op);
    rebuild();
    autoBackup();
  } catch (e) {
    A.err = e.code === 401 ? 'Trello-Zugang ungültig. Bitte unter Einstellungen neu verbinden.' : 'Laden fehlgeschlagen: ' + e.message;
  } finally { A.syncing = false; render(); }
}
function rebuild() {
  if (!A.S) return;
  A.leads = buildLeads(A.S, A.settings);
  A.byId = Object.fromEntries(A.leads.map((l) => [l.id, l]));
  const due = A.leads.filter((l) => l.dueToday).length;
  if (navigator.setAppBadge) (due ? navigator.setAppBadge(due) : navigator.clearAppBadge()).catch(() => {});
}
function listByStage(stage) {
  const ls = A.S.lists.filter((l) => (A.settings.stageOf[l.id] || guessStage(l.name)) === stage);
  return ls.find((l) => STAGES.find(([k, n]) => k === stage && n.toLowerCase() === l.name.toLowerCase())) || ls[0];
}

/* ---------- Schreiben (sofort lokal, dann an Trello) ---------- */
function opRequest(op) {
  switch (op.t) {
    case 'comment': return ['POST', `/cards/${op.card}/actions/comments`, { text: op.text }];
    case 'move': return ['PUT', `/cards/${op.card}`, { idList: op.list, pos: 'top' }];
    case 'due': return ['PUT', `/cards/${op.card}`, { due: op.due || 'null', dueComplete: op.complete ? 'true' : 'false' }];
    case 'label': return op.on ? ['POST', `/cards/${op.card}/idLabels`, { value: op.label }] : ['DELETE', `/cards/${op.card}/idLabels/${op.label}`, {}];
    case 'update': return ['PUT', `/cards/${op.card}`, { name: op.name, desc: op.desc }];
    case 'create': return ['POST', '/cards', { idList: op.list, name: op.name, desc: op.desc, pos: 'top' }];
    case 'archive': return ['PUT', `/cards/${op.card}`, { closed: 'true' }];
    case 'listpos': return ['PUT', `/lists/${op.list}`, { pos: op.pos }];
    case 'check': return ['PUT', `/cards/${op.card}/checkItem/${op.item}`, { state: op.state }];
  }
}
function applyOp(op) {
  const S = A.S; if (!S) return;
  const card = S.cards.find((c) => c.id === op.card);
  const now = new Date(op.at || Date.now()).toISOString();
  if (op.t === 'comment' && card) S.actions.unshift({ id: 'tmp' + op.id, type: 'commentCard', date: now, data: { card: { id: op.card }, text: op.text }, idMemberCreator: S.me.id, memberCreator: { fullName: S.me.fullName, initials: S.me.initials }, pending: true });
  if (op.t === 'move' && card) { S.actions.unshift({ id: 'tmpm' + op.id, type: 'updateCard', date: now, data: { card: { id: op.card }, listBefore: { id: card.idList }, listAfter: { id: op.list } }, pending: true }); card.idList = op.list; }
  if (op.t === 'due' && card) { card.due = op.due || null; card.dueComplete = !!op.complete; }
  if (op.t === 'label' && card) { card.idLabels = (card.idLabels || []).filter((x) => x !== op.label); if (op.on) card.idLabels.push(op.label); }
  if (op.t === 'update' && card) { card.name = op.name; card.desc = op.desc; }
  if (op.t === 'archive') S.cards = S.cards.filter((c) => c.id !== op.card);
  if (op.t === 'create' && !S.cards.find((c) => c.id === 'tmp' + op.id)) S.cards.unshift({ id: (Math.floor(Date.now() / 1000)).toString(16) + 'tmp' + op.id, name: op.name, desc: op.desc, idList: op.list, idLabels: [], labels: [], dateLastActivity: now, checklists: [], attachments: [] });
  if (op.t === 'check' && card) for (const cl of card.checklists || []) for (const it of cl.checkItems || []) if (it.id === op.item) it.state = op.state;
  if (op.t === 'listpos') { const x = S.lists.find((y) => y.id === op.list); if (x) x.pos = op.pos; S.lists.sort((p, q) => p.pos - q.pos); return; }
  if (card) card.dateLastActivity = now;
}
/* Spalte (Trello-Liste) verschieben: vor bzw. hinter eine andere Liste */
async function moveList(id, refId, after) {
  const all = A.S.lists.slice().sort((p, q) => p.pos - q.pos).filter((x) => x.id !== id);
  let i = all.findIndex((x) => x.id === refId); if (i < 0) return;
  if (after) i++;
  const prev = all[i - 1], next = all[i];
  const pos = prev && next ? (prev.pos + next.pos) / 2 : prev ? prev.pos + 16384 : next.pos / 2;
  await write({ t: 'listpos', list: id, pos });
  render();
}
async function write(...ops) {
  for (const op of ops) {
    op.at = Date.now();
    const [method, path, params] = opRequest(op);
    applyOp(op);
    await Outbox.push({ ...op, method, path, params });
  }
  rebuild(); render();
}
Outbox.onChange = (n) => renderStatus();
Outbox.onError = (e) => toast('Eine Änderung wurde von Trello abgelehnt: ' + e.message, true);

/* ---------- Fachliche Aktionen ---------- */
const meName = () => A.settings.name || (A.S && A.S.me && A.S.me.fullName) || '';
function fmtDur(sec) { return sec ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : ''; }
async function logCall(l, result, sec, note) {
  const ops = [{ t: 'comment', card: l.id, text: `📞 Anruf: ${result}${sec ? ` (${fmtDur(sec)})` : ''}${note ? '\n' + note : ''}` }];
  if (result === 'Kein Interesse') { const k = listByStage('kein'); if (k && l.list !== k.id) ops.push({ t: 'move', card: l.id, list: k.id }); if (l.due) ops.push({ t: 'due', card: l.id, due: null }); }
  if ((result === 'Mailbox' || result === 'Nicht erreicht') && A.settings.autoNext) {
    const d = nextWorkday(); const bh = bestCallHour(); d.setHours(bh, 0, 0, 0);
    ops.push({ t: 'due', card: l.id, due: d.toISOString() });
  }
  if (result === 'Erreicht' && l.dueToday) ops.push({ t: 'due', card: l.id, due: l.due.toISOString(), complete: true });
  await write(...ops);
}
function bestCallHour() {
  const ws = +A.settings.workStart.split(':')[0], we = +A.settings.workEnd.split(':')[0];
  const b = bestHours(A.leads).filter((x) => x.h >= ws && x.h < we && x.all >= 5).sort((a, b) => b.rate - a.rate)[0];
  return b ? b.h : 17;
}
async function addNote(l, text) { if (text.trim()) await write({ t: 'comment', card: l.id, text: text.trim() }); }
async function setTermin(l, date, { move = true, note = '' } = {}) {
  const ops = [{ t: 'due', card: l.id, due: date.toISOString() }, { t: 'comment', card: l.id, text: `📅 Termin: ${fmtTermin(date)}${note ? '\n' + note : ''}` }];
  const tl = listByStage('termin');
  if (move && tl && l.list !== tl.id && l.stage === 'lead') ops.push({ t: 'move', card: l.id, list: tl.id });
  await write(...ops);
  return calendarSave('termin', l, date, A.settings.terminLen, `Termin: ${l.name}${l.insurer ? ' (' + l.insurer + ')' : ''}`, [{ method: 'popup', minutes: 30 }]);
}
async function setWv(l, date, note) {
  await write({ t: 'due', card: l.id, due: date.toISOString() }, { t: 'comment', card: l.id, text: `🔁 Wiedervorlage: ${fmtTermin(date)}${note ? '\n' + note : ''}` });
  return calendarSave('wv', l, date, 15, `Wiedervorlage: ${l.name}`, [{ method: 'popup', minutes: 0 }]);
}
async function calendarSave(kind, l, date, minutes, summary, reminders) {
  if (!Google.connected()) return Google.everConnected() ? 'expired' : 'none';
  try {
    await Google.upsert(kind, l.id, {
      summary, start: { dateTime: date.toISOString(), timeZone: 'Europe/Berlin' }, end: { dateTime: new Date(date.getTime() + minutes * 6e4).toISOString(), timeZone: 'Europe/Berlin' },
      description: [l.phone && 'Telefon: ' + l.phone, l.email && 'E-Mail: ' + l.email, l.insurer && 'Gesellschaft: ' + l.insurer, l.premium && 'Beitrag: ' + l.premium, 'Trello: ' + l.url].filter(Boolean).join('\n'),
      reminders: { useDefault: false, overrides: reminders },
    }, A.settings.calendarId);
    return 'ok';
  } catch (e) { console.warn(e); return e.code === 'nogoogle' ? 'expired' : 'error'; }
}
async function toggleHot(l) {
  let lab = A.S.labels.find((x) => /hot/i.test(x.name || ''));
  if (!lab) { lab = await Trello.req('POST', '/labels', { name: '🔥 Hot', color: 'red', idBoard: A.S.board.id }); A.S.labels.push(lab); }
  await write({ t: 'label', card: l.id, label: lab.id, on: !l.hot });
}
async function moveTo(l, listId) { if (listId && listId !== l.list) await write({ t: 'move', card: l.id, list: listId }, { t: 'comment', card: l.id, text: `📋 Status: ${(A.S.lists.find((x) => x.id === listId) || {}).name}` }); }
async function ensureChecklist(l) {
  const items = ['Vollmacht unterschrieben', 'Unterlagen vollständig', 'Angebot erstellt', 'Angebot besprochen', 'Antrag eingereicht', 'Police erhalten'];
  const cl = await Trello.req('POST', `/cards/${l.id}/checklists`, { name: 'Abschluss' });
  cl.checkItems = [];
  for (const [i, n] of items.entries()) cl.checkItems.push(await Trello.req('POST', `/checklists/${cl.id}/checkItems`, { name: n, pos: i + 1 }));
  const card = A.S.cards.find((c) => c.id === l.id); card.checklists = [...(card.checklists || []), cl];
  rebuild(); render();
}
async function uploadFile(l, file) {
  const data = await file.arrayBuffer();
  if (data.byteLength > 10e6) return toast('Datei ist größer als 10 MB.', true);
  await Outbox.push({ kind: 'upload', card: l.id, name: file.name, mime: file.type || 'application/octet-stream', data, after: 'uploaded' });
  toast('Datei wird hochgeladen …');
}
Outbox.handlers.uploaded = (res, op) => { const c = A.S.cards.find((x) => x.id === op.card); if (c) { c.attachments = [...(c.attachments || []), res]; rebuild(); render(); toast('Datei in Trello gespeichert.'); } };

/* ---------- Backup ---------- */
function csv() {
  const cols = [['Name', (l) => l.name], ['Telefon', (l) => l.phone], ['Telefon 2', (l) => l.phone2], ['E-Mail', (l) => l.email], ['Gesellschaft', (l) => l.insurer], ['Beitrag', (l) => l.premium], ['Selbstbehalt', (l) => l.deductible], ['Beruf', (l) => l.job], ['Geburtstag', (l) => l.birth], ['PLZ', (l) => l.zip], ['Liste', (l) => l.listName], ['Anrufversuche', (l) => l.attempts], ['Letzter Anruf', (l) => l.lastCall ? l.lastCall.toISOString() : ''], ['Ergebnis', (l) => l.lastResult], ['Wiedervorlage/Termin', (l) => l.due ? l.due.toISOString() : ''], ['Score', (l) => l.score], ['Notizen', (l) => l.comments.map((c) => `${fmtD(c.date)} ${c.author}: ${c.text}`).join(' | ')], ['Trello', (l) => l.url]];
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/\n/g, ' ')}"`;
  return [cols.map((c) => q(c[0])).join(';'), ...A.leads.map((l) => cols.map((c) => q(c[1](l))).join(';'))].join('\r\n');
}
function downloadCsv() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv()], { type: 'text/csv' }));
  a.download = `Lead-Cockpit-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
}
async function driveBackup(manual) {
  try { const r = await Google.uploadCsv(`Lead-Cockpit Backup ${new Date().toISOString().slice(0, 10)}.csv`, csv()); localStorage.setItem('lc.lastDrive', Date.now()); if (manual) toast('Backup in Google Drive gespeichert.'); return r; }
  catch (e) { if (manual) toast('Drive-Backup fehlgeschlagen: ' + e.message, true); }
}
function autoBackup() {
  if (!A.settings.driveAuto || !Google.connected()) return;
  const last = +localStorage.getItem('lc.lastDrive') || 0;
  if (Date.now() - last > 20 * 3600e3) driveBackup(false);
}

/* ---------- Kleinkram ---------- */
function toast(msg, bad) {
  const t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : ''); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.classList.add('show'), 10); setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 3500);
}
async function copy(text, label) {
  try { await navigator.clipboard.writeText(text); }
  catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  toast(`${label || text} kopiert`);
}
