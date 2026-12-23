/* Lead-Cockpit · Datenmodell: Karten + Verlauf → Leads, Score, Ampel, Nachfass-Reihe */
'use strict';
const DAY = 864e5;
const RESULTS = ['Erreicht', 'Termin gemacht', 'Mailbox', 'Nicht erreicht', 'Später anrufen', 'Kein Interesse', 'Falsche Nummer'];
const REACHED = ['Erreicht', 'Termin gemacht', 'Später anrufen', 'Kein Interesse'];
const STAGES = [
  ['lead', 'Lead'], ['termin', 'Termin'], ['mandat', 'Mandat versendet'], ['mandatz', 'Mandat zurück'], ['angebot', 'Angebot da'],
  ['bezahlt', 'Bezahlt'], ['optimiert', 'Bereits optimiert'], ['kein', 'Kein Interesse'],
];
function guessStage(name) {
  const n = name.toLowerCase();
  if (/kein interesse/.test(n)) return 'kein';
  if (/bezahlt|abschluss|gewonnen|geld\s*(ist\s*)?(da|eingegangen|erhalten)(\W|$)/.test(n)) return 'bezahlt';
  if (/optimiert/.test(n)) return 'optimiert';
  if (/angeb|angbeot/.test(n)) return 'angebot';
  if (/mandat.*zur/.test(n)) return 'mandatz';
  if (/mandat/.test(n)) return 'mandat';
  if (/^(.*\s)?termin$/.test(n.trim())) return 'termin';
  return 'lead';
}
const startOfDay = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const sameDay = (a, b) => a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const startOfWeek = (d = new Date()) => { const s = startOfDay(d); return new Date(s.getTime() - ((s.getDay() + 6) % 7) * DAY); };
const nextWorkday = (d = new Date()) => { let x = new Date(startOfDay(d).getTime() + DAY); while (x.getDay() === 0 || x.getDay() === 6 || (typeof isHoliday === 'function' && isHoliday(x))) x = new Date(x.getTime() + DAY); return x; };

function parseComment(text) {
  const t = String(text || '');
  let m = t.match(/^📞 Anruf: ([^\n(]+?)(?: \((\d+:\d\d)\))?(?:\n([\s\S]*))?$/);
  if (m) return { kind: 'call', result: m[1].trim(), dur: m[2] || '', note: (m[3] || '').trim() };
  if (/^✉️ /.test(t)) return { kind: 'mail', what: t.slice(3).split('\n')[0].replace(/^Mail:\s*/, '') };
  if (/^💬 WhatsApp/.test(t)) return { kind: 'wa', what: t.split('\n')[0].replace(/^💬 WhatsApp:?\s*/, '') };
  if (/^📅 Termin/.test(t)) return { kind: 'termin' };
  if (/^🔁 Wiedervorlage/.test(t)) return { kind: 'wv' };
  if (/^🎂/.test(t)) return { kind: 'bday' };
  if (/^🤝/.test(t)) return { kind: 'ref' };
  if (/^📋 Status/.test(t)) return { kind: 'status' };
  return { kind: 'note' };
}

/* baut aus Board-Daten die Lead-Liste */
function buildLeads(S, settings) {
  const listById = Object.fromEntries(S.lists.map((l) => [l.id, l]));
  const stageOf = (lid) => (settings.stageOf && settings.stageOf[lid]) || guessStage((listById[lid] || {}).name || '');
  const hotLabel = S.labels.find((l) => /hot/i.test(l.name || ''));
  const byCard = {};
  const created = {}, firstMove = {};
  S.moves = {};
  for (const a of S.actions) {
    const cid = a.data && a.data.card && a.data.card.id; if (!cid) continue;
    if (a.type === 'commentCard') (byCard[cid] = byCard[cid] || []).push(a);
    if (a.type === 'createCard' && a.data.list) created[cid] = a.data.list.id;
    if (a.type === 'updateCard' && a.data.listBefore) {
      if (!firstMove[cid] || new Date(a.date) < firstMove[cid].d) firstMove[cid] = { d: new Date(a.date), from: a.data.listBefore.id };
      (S.moves[cid] = S.moves[cid] || []).push({ date: new Date(a.date), from: a.data.listBefore.id, to: a.data.listAfter.id });
    }
  }
  const origin = (cid, cur) => created[cid] || (firstMove[cid] && firstMove[cid].from) || cur;
  const myId = S.me && S.me.id;
  const now = new Date();
  const today0 = startOfDay(now);
  const leads = [];
  for (const c of S.cards) {
    if (settings.hiddenLists && settings.hiddenLists.includes(c.idList)) continue;
    if (/^⚙️ Lead-Cockpit/.test(c.name)) continue;
    const p = parseCard(c);
    const comments = (byCard[c.id] || []).map((a) => ({ id: a.id, date: new Date(a.date), text: a.data.text || '', author: (a.memberCreator && a.memberCreator.fullName) || 'Trello', initials: (a.memberCreator && a.memberCreator.initials) || '?', mine: a.idMemberCreator === myId, pending: !!a.pending, ...parseComment(a.data.text) }))
      .sort((a, b) => b.date - a.date);
    const calls = comments.filter((x) => x.kind === 'call');
    const reachedCalls = calls.filter((x) => REACHED.includes(x.result));
    const createdAt = new Date(parseInt(c.id.slice(0, 8), 16) * 1000);
    const inDate = p.inDate ? new Date(p.inDate) : createdAt;
    const stage = stageOf(c.idList);
    const due = c.due ? new Date(c.due) : null;
    const lastContact = comments.find((x) => x.kind !== 'note' || x.mine);
    const lastActivity = new Date(c.dateLastActivity);
    const l = {
      id: c.id, card: c, ...p, list: c.idList, listName: (listById[c.idList] || {}).name || '', stage,
      origin: origin(c.id, c.idList),
      due, dueComplete: !!c.dueComplete, hot: !!(hotLabel && (c.idLabels || []).includes(hotLabel.id)),
      comments, calls, attempts: calls.length, reached: reachedCalls[0] ? reachedCalls[0].date : null,
      lastCall: calls[0] ? calls[0].date : null, lastResult: calls[0] ? calls[0].result : '',
      wrong: calls.some((x) => x.result === 'Falsche Nummer') && !reachedCalls.length,
      created: createdAt, inDate, lastActivity, lastContact: lastContact ? lastContact.date : null,
      checklists: c.checklists || [], attachments: c.attachments || [], url: c.shortUrl,
    };
    l.waNum = waNumber(l.phone) || waNumber(l.phone2);
    l.calledToday = !!(l.lastCall && sameDay(l.lastCall, now));
    l.stale = !!(due && !l.dueComplete && due < new Date(today0.getTime() - 30 * DAY));
    l.dueToday = !!(due && !l.dueComplete && !l.stale && due < new Date(today0.getTime() + DAY));
    l.overdue = !!(due && !l.dueComplete && !l.stale && due < today0);
    l.ampel = ampel(l, now);
    l.score = score(l, now, settings);
    l.nf = nfStep(l, now, settings);
    leads.push(l);
  }
  return leads;
}
function waNumber(phone) {
  let d = (phone || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '49' + d.slice(1);
  return /^491[5-7]\d{7,}/.test(d) ? d : '';
}
function ampel(l, now) {
  if (['termin', 'mandat', 'mandatz', 'angebot'].includes(l.stage)) return { c: 'g', t: 'im Prozess' };
  if (['bezahlt', 'optimiert'].includes(l.stage)) return { c: 'b', t: 'Kunde' };
  if (l.stage === 'kein') return { c: 'x', t: 'kein Interesse' };
  if (l.wrong) return { c: 'r', t: 'falsche Nummer' };
  if (l.reached && now - l.reached < 14 * DAY) return { c: 'g', t: 'kürzlich erreicht' };
  const last = l.lastContact || l.lastCall;
  if (!l.attempts) return now - l.inDate < 7 * DAY ? { c: 'n', t: 'neu' } : { c: 'y', t: 'noch nie angerufen' };
  if (l.attempts >= 6 && !l.reached) return { c: 'r', t: `${l.attempts}× nicht erreicht` };
  if (last && now - last > 21 * DAY) return { c: 'r', t: 'eingeschlafen' };
  return { c: 'y', t: l.reached ? 'warm halten' : `${l.attempts}× versucht` };
}
function score(l, now, s) {
  if (['kein', 'bezahlt', 'optimiert'].includes(l.stage) || l.wrong) return 0;
  let x = 40;
  if (l.overdue) x += 45; else if (l.dueToday) x += 40;
  if (l.hot) x += 25;
  x += l.premiumValue >= 1000 ? 15 : l.premiumValue >= 700 ? 8 : 0;
  if (!l.attempts) x += now - l.inDate < 3 * DAY ? 25 : now - l.inDate < 14 * DAY ? 15 : 6;
  if (l.reached && now - l.reached < 30 * DAY) x += 10;
  if (l.attempts > 2 && !l.reached) x -= (l.attempts - 2) * 5;
  if (l.calledToday) x -= 35;
  if (l.due && !l.dueComplete && l.due > new Date(startOfDay(now).getTime() + DAY)) x -= 30; // Wiedervorlage liegt in der Zukunft
  if (l.stage !== 'lead') x += 5;
  if (now - l.inDate > 365 * DAY) x -= 8;
  return Math.max(1, Math.min(99, Math.round(x)));
}
/* Nachfass-Reihe: nach erstem erfolglosen Anruf Tag 1 WhatsApp, Tag 3 Mail, Tag 7 Anruf */
function nfStep(l, now, s) {
  if (l.stage !== 'lead' || l.reached || l.wrong || !l.attempts) return null;
  const plan = (s.nfPlan || [[1, 'wa'], [3, 'mail'], [7, 'call']]);
  const firstMiss = l.calls[l.calls.length - 1].date;
  const done = { wa: l.comments.some((c) => c.kind === 'wa' && c.date >= firstMiss), mail: l.comments.some((c) => c.kind === 'mail' && c.date >= firstMiss) };
  for (const [d, kind] of plan) {
    const at = new Date(startOfDay(firstMiss).getTime() + d * DAY);
    if (kind === 'call') { if (l.calls.filter((c) => c.date >= at).length) continue; }
    else if (done[kind]) continue;
    if (kind === 'wa' && !l.waNum) continue;
    if (kind === 'mail' && !l.email) continue;
    return { kind, at, dueNow: at <= now, day: d };
  }
  return null;
}
/* Auswertungen */
function myCallsByDay(leads) {
  const m = {};
  for (const l of leads) for (const c of l.calls) if (c.mine) { const k = c.date.toISOString().slice(0, 10); m[k] = (m[k] || 0) + 1; }
  return m;
}
function countMine(leads, kind, from, to = new Date(8.64e15)) {
  let n = 0;
  for (const l of leads) for (const c of l.comments) if (c.mine && c.date >= from && c.date < to && (kind === 'termin' ? c.kind === 'termin' || (c.kind === 'call' && c.result === 'Termin gemacht') : c.kind === kind)) n++;
  return n;
}
function bestHours(leads) {
  const h = Array(24).fill(0), t = Array(24).fill(0);
  for (const l of leads) for (const c of l.calls) { t[c.date.getHours()]++; if (REACHED.includes(c.result)) h[c.date.getHours()]++; }
  return h.map((x, i) => ({ h: i, ok: x, all: t[i], rate: t[i] >= 3 ? x / t[i] : 0 }));
}
function duplicates(leads) {
  const g = {};
  for (const l of leads) {
    const keys = [l.phone && l.phone.length >= 8 ? 'p' + l.phone.slice(-8) : '', l.email ? 'e' + l.email.toLowerCase() : ''].filter(Boolean);
    for (const k of keys) (g[k] = g[k] || []).push(l);
  }
  const seen = new Set(), out = [];
  for (const arr of Object.values(g)) {
    const u = [...new Set(arr)]; if (u.length < 2) continue;
    const key = u.map((x) => x.id).sort().join(); if (seen.has(key)) continue; seen.add(key); out.push(u);
  }
  return out;
}
function upcomingBirthdays(leads, days = 30) {
  const now = startOfDay();
  return leads.filter((l) => l.birth && !['kein'].includes(l.stage)).map((l) => {
    const b = new Date(l.birth); let n = new Date(now.getFullYear(), b.getMonth(), b.getDate());
    if (n < now) n = new Date(now.getFullYear() + 1, b.getMonth(), b.getDate());
    return { l, date: n, in: Math.round((n - now) / DAY), age: n.getFullYear() - b.getFullYear() };
  }).filter((x) => x.in <= days).sort((a, b) => a.in - b.in);
}
function listQuality(leads, lists, settings) {
  const rows = {};
  for (const l of leads) {
    const k = l.origin; const r = rows[k] = rows[k] || { id: k, name: (lists.find((x) => x.id === k) || {}).name || '(gelöschte Liste)', n: 0, reached: 0, termin: 0, won: 0, called: 0 };
    r.n++; if (l.attempts) r.called++; if (l.reached || l.stage !== 'lead') r.reached++;
    if (['termin', 'mandat', 'mandatz', 'angebot', 'bezahlt'].includes(l.stage) || l.comments.some((c) => c.kind === 'termin' || c.result === 'Termin gemacht')) r.termin++;
    if (l.stage === 'bezahlt') r.won++;
  }
  return Object.values(rows).map((r) => { const cost = +((settings.listCost || {})[r.id] || 0); return { ...r, cost, total: cost * r.n, perTermin: r.termin ? cost * r.n / r.termin : 0, perWon: r.won ? cost * r.n / r.won : 0 }; }).sort((a, b) => b.n - a.n);
}
if (typeof module !== 'undefined') module.exports = { buildLeads, guessStage, parseComment, score, ampel, nfStep, duplicates, listQuality, upcomingBirthdays, waNumber, myCallsByDay, countMine, bestHours, startOfDay, startOfWeek, nextWorkday, sameDay, DAY };
