/* Lead-Cockpit für Trello · Version 1.2 und 1.3 (Abgleich-Punkte 15 bis 31)
 * Werkzeuge im Anruf-Modus, Aufgaben, mehr in der Lead-Akte, „Braucht Aufmerksamkeit“, Gesprächs-Vorbereitung,
 * Auswertungen, Tagesstart und Feierabend, Nachkontrolle, Pipeline-Wert, Wochenrückblick, Befehls-Palette,
 * Tastenhilfe, Zwischenablage, Diktat mit Satzzeichen, Backup-Datei, Selbsttest, alles einzeln abschaltbar.
 * Alles hier bleibt auf dem Gerät oder in deiner Trello-Datenkarte. In Trello geschrieben wird nur,
 * wenn du auf einen Knopf drückst (Rückruf, Pausieren schreibt nichts nach Trello).
 */
'use strict';

/* ---------- Schalter: jede Funktion einzeln abschaltbar ---------- */
const FEAT = [];
const feat = (k, label, grp) => FEAT.push([k, label, grp]);
const on = (k) => A.settings['x_' + k] !== false;
const DX = (k, d) => { if (!D[k] || typeof D[k] !== 'object') D[k] = d; return D[k]; };
const todayKey = () => new Date().toISOString().slice(0, 10);
const tsLocal = (d) => new Date(+d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const insAfter = (h, marker, add) => { const i = h.indexOf(marker); return i < 0 ? h + add : h.slice(0, i) + add + h.slice(i); };

[['tools', '🧰 Werkzeuge im Anruf-Modus (Rückruf, WhatsApp-Varianten, Rechner, Bedarf, Pausieren, Übergabe)', 'Anruf-Modus'],
 ['tasks', '✅ Aufgaben (eigene und automatische)', 'Lead-Akte'], ['autoTasks', '🤖 Aufgaben automatisch anlegen (Nachfass, Termin vorbereiten)', 'Lead-Akte'],
 ['akteMore', '🗂 Lead-Akte: Verlauf filtern, fehlende Daten, Kunden-PDF, Übergabe, später senden', 'Lead-Akte'],
 ['attention', '⚠️ Braucht Aufmerksamkeit und Leads ohne nächsten Schritt', 'Heute'], ['prep', '🎯 Gesprächs-Vorbereitung mit Checkliste', 'Termine'],
 ['quote', '📈 Terminquote, beste Tage, Vorlagen-Vergleich', 'Auswertung'], ['wake', '💤 Eingeschlafene Leads wecken', 'Auswertung'],
 ['weekCalc', '🧮 Wochenziel-Rechner und Wochen-Coach', 'Auswertung'], ['weekPreview', '🗓️ Wochenvorschau und Puffer-Blöcke', 'Termine'],
 ['dayStart', '☀️ Tagesstart-Plan am Morgen', 'Heute'], ['feierabend', '🌙 Feierabend-Abfrage', 'Heute'],
 ['afterTermin', '🙏 Nach dem Termin, Termin verpasst, Angebot nachfassen', 'Heute'], ['occasions', '🎉 Anlässe (Geburtstag, Kunden-Jahrestag, Jahreswechsel)', 'Heute'],
 ['pipeValue', '💶 Pipeline mit erwartetem Wert', 'Pipeline'], ['review', '📊 Wochenrückblick, Monats-PDF, Provision', 'Auswertung'],
 ['palette', '⌘ Befehls-Palette (Strg/⌘ K) mit Notiz-Suche', 'Allgemein'], ['help', '❓ Tastenhilfe mit ?', 'Allgemein'],
 ['clip', '📋 Zwischenablage-Verlauf (nur auf diesem Gerät)', 'Allgemein'], ['dictPunct', '🎙️ Diktat: „Komma“, „Punkt“, „Fragezeichen“ werden Satzzeichen', 'Allgemein'],
 ['selftest', '🩺 Selbsttest-Warnung, wenn plötzlich viele Kartendaten fehlen', 'Allgemein'],
].forEach(([k, l, g]) => feat(k, l, g));

/* ---------- Pausieren ---------- */
const isPaused = (l) => { const p = (D.paused || {})[l.id]; return !!(p && p > Date.now()); };
const _callQueue12 = callQueue;
callQueue = function () { return _callQueue12().filter((l) => !isPaused(l)); };
DL_TESTS.paused = (l) => isPaused(l);
DLF.push(['paused', '⏸️ Pausiert']);

/* ---------- 15 Werkzeuge im Anruf-Modus ---------- */
const WA_VAR = [
  ['Kurz', '{anrede_kurz}, ich hatte gerade versucht, Sie zu erreichen. Wann passt Ihnen ein kurzer Rückruf? Viele Grüße, {ich}'],
  ['Mit Grund', '{anrede_kurz}, hier ist {ich}. Ich melde mich wegen Ihres Beitrags bei {gesellschaft}. Mit einer Tarifoptimierung nach § 204 VVG lässt sich oft einiges sparen. Wann darf ich Sie kurz anrufen?'],
  ['Mit Buchungslink', '{anrede_kurz}, ich habe Sie leider nicht erreicht. Suchen Sie sich gern direkt einen Termin aus, der Ihnen passt: {buchungslink} Viele Grüße, {ich}'],
];
const NEEDS = [['beitrag', 'Beitrag im Monat heute'], ['sb', 'Selbstbehalt'], ['wichtig', 'Was ist bei den Leistungen wichtig?'], ['gesund', 'Gesundheit, Behandlungen gerade'], ['wer', 'Wer entscheidet mit?'], ['unterl', 'Unterlagen da (Police, Erhöhungsschreiben)?']];
const fillMe = (t, l) => fillTpl(String(t).replace(/\{ich\}/g, meName() || '{absender}'), l, A.settings);
function handoverText(l) {
  const nd = (D.needs || {})[l.id] || {};
  const last = l.comments.filter((c) => c.kind === 'note' || (c.kind === 'call' && c.note)).slice(0, 3).map((c) => `${fmtD(c.date)}: ${(c.note || c.text).replace(/\n/g, ' ')}`);
  return [`Übergabe: ${l.name}`, l.phone && `Telefon: ${l.phone}`, l.email && `E-Mail: ${l.email}`, l.insurer && `Gesellschaft: ${l.insurer}`, l.premium && `Beitrag: ${l.premium}`, l.tariff && `Tarif: ${l.tariff}`, l.age && `Alter: ${l.age}`, l.due && !l.dueComplete && `Termin/Wiedervorlage: ${fmtTermin(l.due)}`,
    ...NEEDS.filter(([k]) => nd[k]).map(([k, n]) => `${n}: ${nd[k]}`), (D.decider || {})[l.id] && `Entscheider: ${D.decider[l.id]}`, last.length && 'Letzte Notizen:', ...last, `Trello: ${l.url}`].filter(Boolean).join('\n');
}
function toolsCard(l) {
  const nd = (D.needs || {})[l.id] || {};
  const cb = new Date(Date.now() + 2 * 3600e3); cb.setMinutes(cb.getMinutes() < 30 ? 30 : 60, 0, 0);
  { const hm = (t, d) => (t || d).split(':').map(Number), [fh, fm] = hm(A.settings.callFrom, '08:00'), [th, tm] = hm(A.settings.callTo, '20:00'), m = cb.getHours() * 60 + cb.getMinutes();
    if (m < fh * 60 + fm) cb.setHours(fh, fm, 0, 0);
    else if (m > th * 60 + tm) { const n = nextWorkday(cb); cb.setTime(n.getTime()); cb.setHours(fh, fm, 0, 0); }
    if (cb.getDay() === 0 || cb.getDay() === 6 || (typeof isHoliday === 'function' && isHoliday(cb))) { const n = nextWorkday(cb); cb.setTime(n.getTime()); cb.setHours(fh, fm, 0, 0); } }
  const pz = new Date(startOfDay().getTime() + 7 * DAY);
  return `<section class="card tools"><details id="v12tools" ${V.tools ? 'open' : ''}><summary><h3 style="display:inline">🧰 Werkzeuge <span class="muted">(Taste R)</span></h3></summary>
    <h4>⏰ Rückruf mit Uhrzeit</h4><div class="inl"><input type="datetime-local" id="cbAt" value="${tsLocal(cb)}"><button class="btn sm" data-act="cbSet" data-id="${l.id}">Rückruf setzen</button></div>
    <p class="muted">Setzt die Wiedervorlage in Trello (und Google Kalender, wenn verbunden). Bei offener App kommt eine Erinnerung. Für eine Erinnerung bei geschlossener App: <button class="lnk" data-act="cbIcs" data-id="${l.id}">📅 in den Handy-Kalender</button></p>
    ${l.waNum ? `<h4>💬 WhatsApp-Varianten</h4><div class="qn">${WA_VAR.map(([n], i) => `<button class="chip" data-act="waVar" data-id="${l.id}" data-i="${i}">${esc(n)}</button>`).join('')}</div>` : ''}
    <h4>💶 Beitrags-Vergleich</h4><div class="frm"><label>Beitrag heute (€/Monat)<input type="number" id="calcOld" value="${esc(nd.beitrag && /^\d/.test(nd.beitrag) ? parseInt(nd.beitrag, 10) : '')}"></label><label>Neuer Beitrag (leer = Schätzung)<input type="number" id="calcNew"></label></div>
    <div id="calcOut" class="muted"></div><button class="btn o sm" data-act="calc">Rechnen</button>
    <h4>📋 Bedarfsanalyse</h4><div class="frm">${NEEDS.map(([k, n]) => `<label>${esc(n)}<input data-need="${k}" data-id="${l.id}" value="${esc(nd[k] || '')}"></label>`).join('')}</div>
    <button class="btn o sm" data-act="needNote" data-id="${l.id}">In die Notiz übernehmen</button>
    <h4>⏸️ Lead pausieren</h4><div class="inl"><input type="date" id="pauseAt" value="${tsLocal(pz).slice(0, 10)}"><button class="btn o sm" data-act="pauseSet" data-id="${l.id}">Pausieren (P)</button></div><p class="muted">Der Lead fällt bis dahin aus „Jetzt anrufen“. Nur in der App, in Trello ändert sich nichts.</p>
    <h4>🤝 Übergabe an Berater</h4><button class="btn o sm" data-act="handover" data-id="${l.id}">Übergabe-Notiz kopieren</button>
  </details></section>`;
}
const _viewAnruf12 = viewAnruf;
viewAnruf = function () {
  let h = _viewAnruf12();
  const l = A.byId[curId()]; if (!l) return h;
  if (isPaused(l)) h = insAfter(h, '<div class="cols call">', `<div class="banner warn">⏸️ Pausiert bis ${fmtD(new Date(D.paused[l.id]))}. <button class="btn sm o" data-act="pauseOff" data-id="${l.id}">Pause beenden</button></div>`);
  if (on('tools')) h = insAfter(h, '<section class="card"><h3>📚 Einwände', toolsCard(l));
  return h;
};
async function cbSet(l, d) {
  if (isNaN(d)) return toast('Bitte Datum und Uhrzeit wählen.', true);
  const res = await setWv(l, d, 'Rückruf gewünscht');
  V.cbJust = { id: l.id, at: +d };
  (LOC.rem = LOC.rem || []).push({ at: +d - 2 * 6e4, id: l.id, name: l.name }); saveLOC();
  if (window.Notification && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  const n = $('#callnote'); if (n && !n.value.trim()) n.value = `Rückruf am ${fmtTermin(d)} gewünscht`;
  toast(`⏰ Rückruf ${fmtTermin(d)} gesetzt${res === 'ok' ? ' (auch im Google Kalender)' : ''}. Jetzt ein Ergebnis wählen.`);
}
function icsFor(l, d, title) {
  const f = (x) => x.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lead-Cockpit//DE', 'BEGIN:VEVENT', `UID:${uid()}@lead-cockpit`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(d)}`, `DTEND:${f(new Date(+d + 15 * 6e4))}`, `SUMMARY:${title}`, `DESCRIPTION:${[l.phone && 'Telefon ' + l.phone, l.insurer].filter(Boolean).join(', ')}`, 'BEGIN:VALARM', 'TRIGGER:-PT5M', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = `Rueckruf-${(l.last || 'Lead').replace(/\W/g, '')}.ics`; a.click();
}

/* ---------- 16 Aufgaben ---------- */
function taskAdd(lead, t, due, auto) {
  const T = DX('tasks', []);
  if (auto && T.some((x) => x.lead === lead && x.auto === auto && !x.done)) return;
  T.push({ id: uid(), lead, t, due: +due, done: 0, auto: auto || '' }); if (T.length > 800) T.splice(0, T.length - 800); saveD();
}
const openTasks = (lead) => (D.tasks || []).filter((x) => !x.done && (!lead || x.lead === lead) && (lead || A.byId[x.lead] || !x.lead));
const _logCall12 = logCall;
logCall = async function (l, result, sec, note) {
  await _logCall12(l, result, sec, note);
  if (!on('tasks') || !on('autoTasks')) return;
  if (result === 'Mailbox' || result === 'Nicht erreicht') { const n = A.byId[l.id]; if (n && n.nf && n.nf.kind !== 'call') taskAdd(l.id, `Nachfass: ${NF_NAME[n.nf.kind]} an ${l.name}`, n.nf.at, 'nf'); }
};
const _setTermin12 = setTermin;
setTermin = async function (l, date, o) {
  const r = await _setTermin12(l, date, o);
  if (on('tasks') && on('autoTasks')) { const d = new Date(date); d.setHours(8, 0, 0, 0); taskAdd(l.id, `Termin vorbereiten: ${l.name} um ${fmtT(date)} Uhr`, d, 'prep'); }
  return r;
};
function taskRows(arr) {
  return arr.sort((a, b) => a.due - b.due).map((x) => { const l = A.byId[x.lead]; const od = x.due < +startOfDay();
    return `<div class="row task"><input type="checkbox" data-task="${x.id}"><div class="t" ${l ? `data-act="open" data-id="${l.id}"` : ''}><b>${esc(x.t)}</b><span class="${od ? 'red' : ''}">${x.due ? fmtDT(new Date(x.due)) : 'ohne Datum'}${x.auto ? ' · automatisch' : ''}</span></div><button class="x" data-act="taskDel" data-tid="${x.id}" title="Löschen">✕</button></div>`; }).join('');
}

/* ---------- 18 Braucht Aufmerksamkeit, ohne nächsten Schritt ---------- */
function stageSince(l) { const mv = ((A.S.moves || {})[l.id] || []).filter((m) => m.to === l.list).sort((a, b) => b.date - a.date)[0]; return mv ? mv.date : l.created; }
function attention() {
  const now = Date.now(), out = [];
  for (const l of A.leads) {
    if (closedStage(l) || isPaused(l)) continue;
    let why = '';
    if (l.overdue) why = 'Wiedervorlage überfällig';
    else if (l.hot && now - l.lastActivity > 3 * DAY) why = 'Hot, seit 3 Tagen keine Bewegung';
    else if (l.stage === 'angebot' && now - stageSince(l) > 3 * DAY && !(l.due && !l.dueComplete)) why = 'Angebot seit über 3 Tagen offen';
    else if ((l.stage === 'mandat' || l.stage === 'mandatz') && now - stageSince(l) > 7 * DAY && !(l.due && !l.dueComplete)) why = 'Mandat seit über 7 Tagen offen';
    else if (l.stage === 'termin' && !(l.due && !l.dueComplete)) why = 'Termin ohne Datum';
    if (why) out.push({ l, why });
  }
  return out;
}
const noStep = (l) => !closedStage(l) && !isPaused(l) && !l.wrong && (l.attempts > 0 || l.stage !== 'lead') && !(l.due && !l.dueComplete) && !l.nf && !openTasks(l.id).length;
DL_TESTS.att = (l) => attention().some((x) => x.l === l);
DL_TESTS.nostep = (l) => noStep(l);
DLF.push(['att', '⚠️ Braucht Aufmerksamkeit'], ['nostep', '❔ Ohne nächsten Schritt']);

/* ---------- 19 Gesprächs-Vorbereitung ---------- */
const PREP = ['Unterlagen angefordert', 'Erhöhungsschreiben liegt vor', 'Beitrag und Selbstbehalt notiert', 'Entscheider ist dabei', 'Bestätigung geschickt'];
function prepLeads() {
  const d0 = startOfDay(), d2 = new Date(+d0 + 2 * DAY);
  return A.leads.filter((l) => l.due && !l.dueComplete && l.due >= d0 && l.due < d2 && (l.stage === 'termin' || l.comments.some((c) => c.kind === 'termin' && c.date > new Date(Date.now() - 30 * DAY)))).sort((a, b) => a.due - b.due);
}
function prepBlock(l, print) {
  const ch = (D.checks || {})[l.id] || {}; const nd = (D.needs || {})[l.id] || {};
  const notes = l.comments.filter((c) => c.kind === 'note' || (c.kind === 'call' && c.note)).slice(0, 3);
  return `<div class="prep"><h4>${fmtT(l.due)} Uhr · ${esc(l.name)} ${print ? '' : `<button class="lnk" data-act="open" data-id="${l.id}">Akte</button>`}</h4>
    <p>${esc([l.phone, l.insurer, l.premium, l.tariff, l.age ? l.age + ' Jahre' : '', l.job].filter(Boolean).join(' · '))}</p>
    ${l.insurer ? `<p class="muted">${esc(increaseSentence(l))}</p>` : ''}
    ${(D.pins || {})[l.id] ? `<p>📌 ${esc(D.pins[l.id])}</p>` : ''}${(D.decider || {})[l.id] ? `<p>👥 Entscheider: ${esc(D.decider[l.id])}</p>` : ''}
    ${NEEDS.filter(([k]) => nd[k]).map(([k, n]) => `<p class="muted">${esc(n)}: ${esc(nd[k])}</p>`).join('')}
    ${notes.map((c) => `<p class="muted">🗒 ${fmtD(c.date)}: ${esc((c.note || c.text).replace(/\n/g, ' '))}</p>`).join('')}
    <div class="checks">${PREP.map((p, i) => print ? `<p>☐ ${esc(p)}</p>` : `<label><input type="checkbox" data-prep="${l.id}" data-i="${i}" ${ch[i] ? 'checked' : ''}> ${esc(p)}</label>`).join('')}</div>
    <p class="muted">Fragen: Was zahlen Sie heute? Was ist Ihnen bei den Leistungen wichtig? Wer entscheidet mit?</p></div>`;
}
function printHtml(title, body) {
  const w = window.open('', '_blank');
  const html = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:14px/1.5 -apple-system,Segoe UI,sans-serif;margin:32px;color:#111}h1{font-size:22px}h2{font-size:17px;margin-top:22px}h4{margin:18px 0 4px;font-size:15px}.muted{color:#555}table{border-collapse:collapse}td,th{border-bottom:1px solid #ddd;padding:4px 10px;text-align:left}.prep{border-top:1px solid #ccc;padding-top:6px}a{color:#3b5bfd}button{display:none}</style></head><body>${body}<script>setTimeout(()=>print(),300)<\/script></body></html>`;
  if (w) { w.document.open(); w.document.write(html); w.document.close(); }
  else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.target = '_blank'; a.click(); }
}

/* ---------- 20, 24 Auswertungen ---------- */
function myEvents(from, to = new Date(8.64e15)) {
  const ev = [];
  for (const l of A.leads) for (const c of l.comments) if (c.mine && c.date >= from && c.date < to) ev.push({ l, c });
  return ev;
}
const isTerm = (c) => c.kind === 'termin' || (c.kind === 'call' && c.result === 'Termin gemacht');
function quoteBy(keyFn) {
  const m = {};
  for (const l of A.leads) for (const c of l.calls) if (c.mine) { const k = keyFn(l, c); const r = m[k] = m[k] || { k, calls: 0, reached: 0, termin: 0 }; r.calls++; if (REACHED.includes(c.result)) r.reached++; if (c.result === 'Termin gemacht') r.termin++; }
  return Object.values(m);
}
function tplCompare() {
  const m = {};
  for (const l of A.leads) for (const c of l.comments) if (c.mine && (c.kind === 'mail' || c.kind === 'wa')) {
    const k = (c.kind === 'wa' ? '💬 ' : '✉️ ') + (c.what || '').split('\n')[0]; const r = m[k] = m[k] || { k, n: 0, ok: 0 }; r.n++;
    if (l.comments.some((x) => isTerm(x) && x.date > c.date && x.date - c.date < 14 * DAY)) r.ok++;
  }
  return Object.values(m).sort((a, b) => b.n - a.n);
}
const pct = (a, b) => (b ? Math.round((a / b) * 100) + ' %' : '–');
function weekStats(from, to) {
  let calls = 0, reached = 0, termin = 0;
  for (const { c } of myEvents(from, to)) { if (c.kind === 'call') { calls++; if (REACHED.includes(c.result)) reached++; } if (isTerm(c)) termin++; }
  return { calls, reached, termin };
}
function wonInMonth(m0) {
  let n = 0; const m1 = new Date(m0.getFullYear(), m0.getMonth() + 1, 1);
  for (const l of A.leads) if (l.stage === 'bezahlt') { const mv = ((A.S.moves || {})[l.id] || []).filter((x) => x.to === l.list).sort((a, b) => b.date - a.date)[0]; const d = mv ? mv.date : null; if (d && d >= m0 && d < m1) n++; }
  return n;
}
function occasions(days = 30) {
  const out = [], now = startOfDay();
  if (on('occasions')) {
    for (const b of upcomingBirthdays(A.leads, days)) out.push({ l: b.l, in: b.in, t: `🎂 Geburtstag${b.in === 0 ? ' heute' : ` in ${b.in} Tagen`}, wird ${b.age}`, tpl: b.l.waNum ? 'wa_geburtstag' : 'geburtstag' });
    for (const l of A.leads) if (l.stage === 'bezahlt') {
      const mv = ((A.S.moves || {})[l.id] || []).filter((x) => x.to === l.list).sort((a, b) => a.date - b.date)[0]; if (!mv) continue;
      let n = new Date(now.getFullYear(), mv.date.getMonth(), mv.date.getDate()); if (n < now) n = new Date(now.getFullYear() + 1, mv.date.getMonth(), mv.date.getDate());
      const inD = Math.round((n - now) / DAY), yrs = n.getFullYear() - mv.date.getFullYear();
      if (yrs >= 1 && inD <= days) out.push({ l, in: inD, t: `🎉 ${yrs} Jahr${yrs > 1 ? 'e' : ''} Kunde${inD === 0 ? ' heute' : ` in ${inD} Tagen`}`, tpl: l.waNum ? 'wa_empfehlung' : 'empfehlung' });
    }
  }
  return out.sort((a, b) => a.in - b.in);
}
function afterTerminLists() {
  const now = Date.now(), thank = [], noshow = [], offer = [];
  for (const l of A.leads) {
    if (closedStage(l)) continue;
    const t = l.comments.find((c) => c.kind === 'termin');
    const tDate = l.stage === 'termin' && l.due ? l.due : null;
    if (tDate && tDate < new Date(now - 2 * 3600e3) && !l.dueComplete && !l.calls.some((c) => c.date > tDate)) noshow.push(l);
    else if (t && l.stage !== 'lead' && l.stage !== 'termin' && now - t.date < 10 * DAY && !l.comments.some((c) => (c.kind === 'wa' || c.kind === 'mail') && /Danke/i.test(c.what || '') && c.date > t.date)) thank.push(l);
    if (l.stage === 'angebot') {
      const s = stageSince(l), d = Math.floor((now - s) / DAY); const step = [10, 5, 2].find((x) => d >= x);
      if (step && !l.comments.some((c) => (c.kind === 'wa' || c.kind === 'mail' || c.kind === 'call') && c.date > new Date(+s + step * DAY))) offer.push({ l, d, step });
    }
  }
  return { thank, noshow, offer };
}

/* ---------- neue Vorlagen (ohne Gedankenstriche, mit Buchungslink und Namen) ---------- */
TPL_DEFAULT.push(
  { id: 'wecken', ch: 'mail', cat: 'Nachfassen', name: 'Eingeschlafen: kurz melden', subject: 'Ihr Beitrag bei {gesellschaft}', body: '{anrede},\n\nwir hatten vor einiger Zeit Kontakt wegen Ihrer privaten Krankenversicherung. Ich wollte mich kurz melden, weil viele Gesellschaften ihre Beiträge wieder erhöhen.\n\nMit einer Tarifoptimierung nach § 204 VVG bleiben Sie bei Ihrer Gesellschaft und zahlen oft spürbar weniger. Der Check ist kostenlos und unverbindlich.{buchungssatz}\n\nViele Grüße\n{absender}' },
  { id: 'wa_wecken', ch: 'wa', cat: 'Nachfassen', name: 'WhatsApp: Eingeschlafen wecken', body: '{anrede_kurz}, ich wollte mich noch einmal melden wegen Ihres Beitrags bei {gesellschaft}. Passt Ihnen diese Woche ein kurzes Gespräch? Hier können Sie direkt einen Termin wählen: {buchungslink} Viele Grüße, {absender}' },
  { id: 'wa_danke', ch: 'wa', cat: 'Termin', name: 'WhatsApp: Danke nach dem Termin', body: '{anrede_kurz}, vielen Dank für das angenehme Gespräch! Wenn noch Fragen auftauchen, melden Sie sich jederzeit gern bei mir. Viele Grüße, {absender}' },
  { id: 'danke', ch: 'mail', cat: 'Termin', name: 'Danke nach dem Termin', subject: 'Danke für das Gespräch', body: '{anrede},\n\nvielen Dank für das angenehme Gespräch. Wie besprochen kümmere ich mich um die nächsten Schritte zur Tarifoptimierung nach § 204 VVG.\n\nWenn noch Fragen auftauchen, melden Sie sich jederzeit gern.\n\nViele Grüße\n{absender}' },
);

/* ---------- Heute: Tagesstart, Aufgaben, Aufmerksamkeit, Nachkontrolle, Anlässe, Feierabend, Selbsttest ---------- */
function selfTest() {
  const n = A.leads.length || 1, f = (k) => A.leads.filter((l) => l[k]).length;
  return { n: A.leads.length, phone: f('phone'), name: A.leads.filter((l) => l.first || l.last).length, insurer: f('insurer'), premium: f('premium'), email: f('email'), pct: (x) => Math.round((x / n) * 100) };
}
function dayStartCard() {
  const now = new Date();
  if (!on('dayStart') || now.getHours() >= 12 || LOC.dayStart === todayKey()) return '';
  const term = A.leads.filter((l) => l.stage === 'termin' && l.due && sameDay(l.due, now)).length;
  const due = A.leads.filter((l) => l.dueToday && l.stage !== 'termin').length;
  const tasks = openTasks().filter((x) => x.due < +startOfDay() + DAY).length;
  const q = callQueue().length;
  return card('☀️ Dein Plan für heute', `<p>${term} ${term === 1 ? 'Termin' : 'Termine'} · ${due} ${due === 1 ? 'Wiedervorlage' : 'Wiedervorlagen'} · ${tasks} ${tasks === 1 ? 'Aufgabe' : 'Aufgaben'} · ${q} ${q === 1 ? 'Lead' : 'Leads'} in „Jetzt anrufen“ · Ziel ${A.settings.goalCallsDay} Anrufe</p>
    <div class="row-btns wrap"><button class="btn" data-act="dayList">▶ Tagesliste anlegen und starten</button><button class="btn o" data-act="dayHide">Ausblenden</button></div>`);
}
function feierCard() {
  const now = new Date(); if (!on('feierabend') || LOC.feierDone === todayKey()) return '';
  if (now.getHours() * 60 + now.getMinutes() < hm(A.settings.feierabend)) return '';
  const st = weekStats(startOfDay(), new Date(+startOfDay() + DAY));
  const openDue = A.leads.filter((l) => l.dueToday && l.stage !== 'termin');
  const ot = openTasks().filter((x) => x.due < +startOfDay() + DAY);
  return card('🌙 Feierabend', `<p><b>${st.calls}</b> Anrufe · <b>${st.reached}</b> erreicht · <b>${st.termin}</b> Termine</p>
    ${openDue.length || ot.length ? `<p class="muted">Offen geblieben: ${openDue.length} Wiedervorlagen, ${ot.length} Aufgaben.</p>${openDue.slice(0, 5).map((l) => leadRow(l, whyText(l), { noPhone: true })).join('')}` : '<p class="muted">Nichts offen geblieben. 👍</p>'}
    <p>Wie lief der Tag?</p><div class="qn">${['😀', '🙂', '😐', '🙁'].map((m) => `<button class="chip${(LOC.days || {})[todayKey()] && LOC.days[todayKey()].mood === m ? ' on' : ''}" data-act="feierMood" data-m="${m}">${m}</button>`).join('')}</div>
    <input id="feierTxt" placeholder="Was hat heute gut geklappt? (nur auf diesem Gerät)" value="${esc(((LOC.days || {})[todayKey()] || {}).text || '')}">
    <div class="row-btns wrap"><button class="btn" data-act="tomorrowList">📋 Liste für morgen anlegen</button><button class="btn o" data-act="feierDone">Fertig für heute</button></div>`);
}
const _viewHeute12 = viewHeute;
viewHeute = function () {
  let h = _viewHeute12();
  const top = [], left = [], right = [];
  if (on('selftest') && A.leads.length >= 10) { const s = selfTest(); if (s.pct(s.phone) < 50 || s.pct(s.name) < 50) top.push(`<div class="banner bad">🩺 Selbsttest: Bei vielen Karten fehlen ${s.pct(s.phone) < 50 ? 'Telefonnummern' : 'Namen'} (${s.pct(s.phone)} % mit Nummer, ${s.pct(s.name)} % mit Name). Hat sich das Kartenformat geändert? <a href="#/einstellungen">Selbsttest</a></div>`); }
  top.push(dayStartCard());
  const ft = feierCard(); if (ft) top.push(ft);
  if (on('tasks')) { const t = openTasks().filter((x) => x.due < +startOfDay() + DAY); if (t.length) left.push(card(`✅ Aufgaben (${t.length})`, taskRows(t))); }
  if (on('attention')) { const at = attention(); if (at.length) left.push(card(`⚠️ Braucht Aufmerksamkeit (${at.length})`, at.slice(0, 10).map(({ l, why }) => leadRow(l, why)).join(''))); }
  if (on('afterTermin')) {
    const { thank, noshow, offer } = afterTerminLists();
    if (noshow.length) right.push(card('🙈 Termin verpasst?', noshow.slice(0, 6).map((l) => leadRow(l, 'Termin ' + fmtDT(l.due) + ', seitdem kein Anruf', { noPhone: true, btn: `<button class="btn sm o" data-act="draft" data-id="${l.id}" data-tpl="${l.waNum ? 'wa_noshow' : 'erst'}">Nachricht</button>` })).join('')));
    if (thank.length) right.push(card('🙏 Nach dem Termin', thank.slice(0, 6).map((l) => leadRow(l, 'Danke sagen', { noPhone: true, btn: `<button class="btn sm o" data-act="draft" data-id="${l.id}" data-tpl="${l.waNum ? 'wa_danke' : 'danke'}">Danke</button>` })).join('')));
    if (offer.length) right.push(card('📄 Angebot nachfassen', offer.slice(0, 6).map(({ l, d, step }) => leadRow(l, `Angebot seit ${d} Tagen, Schritt Tag ${step}`, { noPhone: true, btn: `<button class="btn sm o" data-act="draft" data-id="${l.id}" data-tpl="${l.waNum ? 'wa_angebot' : 'angebot'}">Nachfassen</button>` })).join('')));
  }
  const sch = (D.sched || []).filter((x) => !x.done && x.at <= Date.now() && A.byId[x.lead]);
  if (sch.length) right.push(card('📨 Geplante Nachrichten', sch.map((x) => leadRow(A.byId[x.lead], 'geplant für ' + fmtDT(new Date(x.at)), { noPhone: true, btn: `<button class="btn sm" data-act="schedOpen" data-sid="${x.id}">Öffnen</button>` })).join('')));
  const oc = occasions(7); if (oc.length) right.push(card('🎉 Anlässe (7 Tage)', oc.slice(0, 8).map((o) => leadRow(o.l, o.t, { noPhone: true, btn: `<button class="btn sm o" data-act="draft" data-id="${o.l.id}" data-tpl="${o.tpl}">Gruß</button>` })).join('')));
  const pl = on('prep') ? prepLeads() : []; if (pl.length) right.push(card('🎯 Gesprächs-Vorbereitung', `<p>${pl.length} ${pl.length === 1 ? 'Termin' : 'Termine'} heute und morgen.</p><a class="btn o sm" href="#/termine">Vorbereiten</a>`));
  h = insAfter(h, '<div class="kpis">', top.join(''));
  const ci = h.indexOf('<div class="cols">');
  if (ci >= 0) { const li = h.indexOf('<div>', ci) + 5; h = h.slice(0, li) + left.join('') + h.slice(li); const ri = h.indexOf('</div>\n    <div>', li); if (ri >= 0) { const p = ri + '</div>\n    <div>'.length; h = h.slice(0, p) + right.join('') + h.slice(p); } else h += right.join(''); }
  return h;
};

/* ---------- Termine: Vorbereitung, Wochenvorschau, Puffer-Blöcke ---------- */
function bufferBlocks() {
  const out = []; const ws = hm(A.settings.workStart), we = hm(A.settings.workEnd); let d = startOfDay();
  const busy = [...(A.week.busy || []).map((b) => [b.s, b.e]), ...A.leads.filter((l) => l.stage === 'termin' && l.due && !l.dueComplete).map((l) => [l.due, new Date(+l.due + A.settings.terminLen * 6e4)])];
  for (let k = 0; k < 7 && out.length < 8; k++, d = new Date(+d + DAY)) {
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    let t = Math.max(ws, sameDay(d, new Date()) ? new Date().getHours() * 60 + 60 : ws);
    t = Math.ceil(t / 30) * 30;
    for (; t + 90 <= we; t += 30) {
      const s = new Date(+d + t * 6e4), e = new Date(+s + 90 * 6e4);
      if (!busy.some(([bs, be]) => bs < e && be > s)) { out.push(s); t += 120; }
    }
  }
  return out;
}
const _viewTermine12 = viewTermine;
viewTermine = function () {
  let h = _viewTermine12(); const add = [];
  if (on('prep')) { const pl = prepLeads(); add.push(card('🎯 Gesprächs-Vorbereitung (heute und morgen)', pl.length ? pl.map((l) => prepBlock(l)).join('') + '<button class="btn o sm" data-act="prepPrint">🖨️ Drucken</button>' : '<p class="muted">Keine Termine heute und morgen.</p>')); }
  if (on('weekPreview')) {
    const w0 = startOfWeek(), w1 = new Date(+w0 + 7 * DAY);
    const tw = A.leads.filter((l) => l.stage === 'termin' && l.due && l.due >= w0 && l.due < w1).sort((a, b) => a.due - b.due);
    const wv = A.leads.filter((l) => l.stage !== 'termin' && l.due && !l.dueComplete && l.due >= startOfDay() && l.due < w1).length;
    const bb = bufferBlocks();
    add.push(`<div class="cols">${card('🗓️ Wochenvorschau', `<p>${tw.length} Termine und ${wv} Wiedervorlagen diese Woche.</p>${tw.map((l) => leadRow(l, fmtDT(l.due), { noPhone: true })).join('')}`)}
      ${card('🍅 Puffer-Blöcke für Anrufe', bb.length ? `<p class="muted">Freie 90 Minuten${Google.connected() ? ' (mit Google Kalender)' : ' (ohne Google Kalender nur nach deinen Terminen)'}:</p>${bb.map((s) => `<p>📞 ${fmtD(s, { weekday: 'short', day: '2-digit', month: '2-digit' })} ${fmtT(s)} bis ${fmtT(new Date(+s + 90 * 6e4))}</p>`).join('')}` : '<p class="muted">Keine freien Blöcke gefunden.</p>')}</div>`);
  }
  return insAfter(h, '<div class="cols">', add.join(''));
};

/* ---------- Pipeline mit erwartetem Wert ---------- */
const CHANCE = { lead: 0.05, termin: 0.3, mandat: 0.5, mandatz: 0.6, angebot: 0.7, bezahlt: 1, optimiert: 0, kein: 0 };
const _viewPipeline12 = viewPipeline;
viewPipeline = function () {
  let h = _viewPipeline12(); if (!on('pipeValue')) return h;
  const exp = (arr) => arr.reduce((n, l) => n + (l.premiumValue || 0) * 12 * (CHANCE[l.stage] || 0), 0);
  const open = A.leads.filter((l) => !['bezahlt', 'optimiert', 'kein'].includes(l.stage));
  h = h.replace('<div class="kpis">', `<div class="kpis">${kpi('Erwartete Beiträge / Jahr', eur(exp(open)), 'Beitrag × Abschlusschance')}${kpi('Erwartete Provision', eur(open.reduce((n, l) => n + (CHANCE[l.stage] || 0), 0) * A.settings.commission))}`);
  for (const x of A.S.lists) {
    const i = h.indexOf(`data-drop="${x.id}"`); if (i < 0) continue; const j = h.indexOf('</h4>', i); if (j < 0) continue;
    const v = exp(A.leads.filter((l) => l.list === x.id));
    if (v) h = h.slice(0, j + 5) + `<small class="exp">≈ ${eur(v)} erwartet</small>` + h.slice(j + 5);
  }
  return h;
};

/* ---------- Auswertung ---------- */
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const _viewAuswertung12 = viewAuswertung;
viewAuswertung = function () {
  let h = _viewAuswertung12(); const add = [];
  const now = new Date(), w0 = startOfWeek(now);
  if (on('review')) {
    const a = weekStats(new Date(+startOfDay() - 6 * DAY), new Date(+startOfDay() + DAY)), b = weekStats(new Date(+startOfDay() - 13 * DAY), new Date(+startOfDay() - 6 * DAY));
    const m0 = new Date(now.getFullYear(), now.getMonth(), 1); const won = wonInMonth(m0);
    const diff = (x, y) => (x === y ? '±0' : x > y ? '+' + (x - y) : String(x - y));
    add.push(card('📊 Wochenrückblick (7 Tage)', `<table class="tbl"><tr><th></th><th>diese 7 Tage</th><th>davor</th><th></th></tr>
      <tr><td>Anrufe</td><td>${a.calls}</td><td>${b.calls}</td><td>${diff(a.calls, b.calls)}</td></tr><tr><td>Erreicht</td><td>${a.reached}</td><td>${b.reached}</td><td>${diff(a.reached, b.reached)}</td></tr>
      <tr><td>Termine</td><td>${a.termin}</td><td>${b.termin}</td><td>${diff(a.termin, b.termin)}</td></tr><tr><td>Erreichquote</td><td>${pct(a.reached, a.calls)}</td><td>${pct(b.reached, b.calls)}</td><td></td></tr></table>
      <p>💶 Provision diesen Monat: <b>${eur(won * A.settings.commission)}</b> (${won} Abschlüsse × ${eur(A.settings.commission)})</p>
      <button class="btn o sm" data-act="monthPdf">🗓️ Monats-PDF</button> <button class="btn o sm" data-act="weekPdf">🖨️ Wochenbericht als PDF</button>`));
  }
  if (on('weekCalc')) {
    const s30 = weekStats(new Date(+startOfDay() - 30 * DAY));
    const q = s30.calls >= 20 ? s30.termin / s30.calls : 0.05;
    const need = Math.ceil(A.settings.goalTermineWeek / Math.max(q, 0.01));
    const sw = weekStats(w0);
    const tips = [];
    if (sw.calls < need * ((((now.getDay() + 6) % 7) + 1) / 5) * 0.8) tips.push('Du liegst bei den Anrufen hinter dem Plan. Ein zusätzlicher Anruf-Block am Nachmittag holt das auf.');
    if (s30.calls >= 20 && s30.reached / s30.calls < 0.25) tips.push('Die Erreichbarkeit ist niedrig. Probier mehr Anrufe zur besten Zeit und WhatsApp nach dem dritten Versuch.');
    if (s30.reached >= 10 && s30.termin / s30.reached < 0.2) tips.push('Viele Gespräche, wenige Termine. Schau ins Skript „Erstkontakt“ und frag früher nach dem Termin.');
    if (!tips.length) tips.push('Läuft gut. Halte den Rhythmus und plane die Blöcke für nächste Woche schon heute.');
    add.push(card('🧮 Wochenziel-Rechner und Coach', `<p>Ziel: <b>${A.settings.goalTermineWeek}</b> Termine pro Woche. Deine Terminquote (30 Tage): <b>${Math.round(q * 1000) / 10} %</b>${s30.calls < 20 ? ' (geschätzt, noch wenig Anrufe)' : ''}.</p>
      <p>Dafür brauchst du etwa <b>${need}</b> Anrufe pro Woche, also <b>${Math.ceil(need / 5)}</b> pro Tag.</p>
      <p>Diese Woche bisher: ${sw.calls} Anrufe, ${sw.termin} Termine.</p><p>🧑‍🏫 ${esc(tips[0])}</p>`));
  }
  if (on('quote')) {
    const lists = quoteBy((l) => l.origin).map((r) => ({ ...r, name: (A.S.lists.find((x) => x.id === r.k) || {}).name || '(gelöschte Liste)' })).sort((a, b) => b.calls - a.calls);
    const hours = quoteBy((l, c) => c.date.getHours()).filter((r) => r.calls >= 3).sort((a, b) => a.k - b.k);
    const days = quoteBy((l, c) => c.date.getDay()).sort((a, b) => ((a.k + 6) % 7) - ((b.k + 6) % 7));
    const lq = Object.fromEntries(listQuality(A.leads, A.S.lists, A.settings).map((r) => [r.id, r]));
    const tc = tplCompare();
    add.push(`<div class="cols">${card('📈 Terminquote nach Leadquelle', `<div class="scroll"><table class="tbl"><tr><th>Liste</th><th>Anrufe</th><th>erreicht</th><th>Termine</th><th>Quote</th><th>€ je Termin</th></tr>${lists.map((r) => `<tr><td>${esc(r.name)}</td><td>${r.calls}</td><td>${pct(r.reached, r.calls)}</td><td>${r.termin}</td><td>${pct(r.termin, r.calls)}</td><td>${lq[r.k] && lq[r.k].perTermin ? eur(lq[r.k].perTermin) : '–'}</td></tr>`).join('')}</table></div>`)}
      ${card('🕐 Beste Uhrzeiten und Tage', `<table class="tbl"><tr><th>Uhrzeit</th><th>Anrufe</th><th>erreicht</th><th>Termine</th></tr>${hours.map((r) => `<tr><td>${r.k} Uhr</td><td>${r.calls}</td><td>${pct(r.reached, r.calls)}</td><td>${r.termin}</td></tr>`).join('')}</table>
        <table class="tbl"><tr><th>Tag</th><th>Anrufe</th><th>erreicht</th><th>Termine</th></tr>${days.map((r) => `<tr><td>${WD[r.k]}</td><td>${r.calls}</td><td>${pct(r.reached, r.calls)}</td><td>${r.termin}</td></tr>`).join('')}</table>`)}</div>
      ${card('📝 Vorlagen-Vergleich', tc.length ? `<table class="tbl"><tr><th>Vorlage</th><th>gesendet</th><th>Termin danach (14 Tage)</th></tr>${tc.map((r) => `<tr><td>${esc(r.k)}</td><td>${r.n}</td><td>${r.ok} (${pct(r.ok, r.n)})</td></tr>`).join('')}</table>` : '<p class="muted">Noch keine Mails oder WhatsApps über die App geschickt.</p>')}`);
  }
  if (on('wake')) {
    const sl = A.leads.filter((l) => DL_TESTS.sleep(l, now) && (l.waNum || l.email)).sort((a, b) => b.score - a.score);
    add.push(card(`💤 Eingeschlafene wecken (${sl.length})`, sl.length ? `<p class="muted">Offen und seit 30 Tagen ohne Kontakt. Die Texte enthalten deinen Buchungslink und deinen Namen.</p>${sl.slice(0, 20).map((l) => leadRow(l, 'zuletzt ' + rel(l.lastContact || l.lastCall || l.inDate), { noPhone: true, btn: `${l.waNum ? `<button class="btn sm o" data-act="draft" data-id="${l.id}" data-tpl="wa_wecken">💬</button>` : ''}${l.email ? `<button class="btn sm o" data-act="draft" data-id="${l.id}" data-tpl="wecken">✉️</button>` : ''}` })).join('')}` : '<p class="muted">Keine eingeschlafenen Leads. 👍</p>'));
  }
  const oc = occasions(30); if (oc.length) add.push(card('🎉 Anlässe (30 Tage)', oc.slice(0, 20).map((o) => leadRow(o.l, o.t, { noPhone: true, btn: `<button class="btn sm o" data-act="draft" data-id="${o.l.id}" data-tpl="${o.tpl}">Gruß</button>` })).join('')));
  return insAfter(h, '<div class="cols">', add.join(''));
};
function reportHtml(from, to, title) {
  const s = weekStats(from, to);
  const lists = quoteBy((l) => l.origin).map((r) => ({ ...r, name: (A.S.lists.find((x) => x.id === r.k) || {}).name || '(gelöscht)' })).sort((a, b) => b.termin - a.termin).slice(0, 8);
  const won = wonInMonth(new Date(from.getFullYear(), from.getMonth(), 1));
  return `<h1>${esc(title)}</h1><p class="muted">${esc(meName())} · ${fmtD(from)} bis ${fmtD(new Date(+to - 1))}</p>
    <table><tr><td>Anrufe</td><td><b>${s.calls}</b></td></tr><tr><td>Erreicht</td><td><b>${s.reached}</b> (${pct(s.reached, s.calls)})</td></tr><tr><td>Termine</td><td><b>${s.termin}</b> (${pct(s.termin, s.calls)})</td></tr><tr><td>Abschlüsse im Monat</td><td><b>${won}</b></td></tr><tr><td>Provision im Monat</td><td><b>${eur(won * A.settings.commission)}</b></td></tr></table>
    <h2>Leadquellen (alle Zeit)</h2><table><tr><th>Liste</th><th>Anrufe</th><th>Termine</th><th>Quote</th></tr>${lists.map((r) => `<tr><td>${esc(r.name)}</td><td>${r.calls}</td><td>${r.termin}</td><td>${pct(r.termin, r.calls)}</td></tr>`).join('')}</table>`;
}

/* ---------- Lead-Akte: Aufgaben, Verlauf-Filter, fehlende Daten, PDF, später senden ---------- */
const TLF = [['all', 'Alles'], ['call', '📞 Anrufe'], ['note', '🗒 Notizen'], ['msg', '💬 Nachrichten'], ['termin', '📅 Termine'], ['status', '📋 Status']];
const _renderLead12 = renderLead;
renderLead = function () {
  _renderLead12();
  const l = A.byId[A.lead]; const sh = $('#sheet .sheet'); if (!l || !sh) return;
  const right = $('.sh-grid > div:nth-child(2)', sh), left = $('.sh-grid > div:nth-child(1)', sh);
  if (isPaused(l)) $('.sh-acts', sh).insertAdjacentHTML('afterend', `<div class="banner warn">⏸️ Pausiert bis ${fmtD(new Date(D.paused[l.id]))} <button class="btn sm o" data-act="pauseOff" data-id="${l.id}">Pause beenden</button></div>`);
  if (on('akteMore')) {
    const miss = [['phone', 'Telefon'], ['email', 'E-Mail'], ['birth', 'Geburtstag'], ['insurer', 'Gesellschaft'], ['premium', 'Beitrag']].filter(([k]) => !l[k]).map(([, n]) => n);
    if (miss.length) $('.sh-acts', sh).insertAdjacentHTML('afterend', `<div class="banner">🧩 Es fehlen: ${miss.join(', ')} <button class="btn sm o" data-act="editLead" data-id="${l.id}">ergänzen</button></div>`);
    $('.sh-acts', sh).insertAdjacentHTML('beforeend', `<button class="btn o" data-act="custPdf" data-id="${l.id}">📄 Kunden-PDF</button><button class="btn o" data-act="handover" data-id="${l.id}">🤝 Übergabe</button>${l.stage === 'kein' && l.email ? `<button class="btn o" data-act="draft" data-id="${l.id}" data-tpl="winback">♻️ Rückhol-Mail</button>` : ''}`);
    if (left) left.insertAdjacentHTML('beforeend', `<h4>📨 Nachricht für später</h4><div class="frm"><label>Vorlage<select id="schTpl-${l.id}">${templates().filter((t) => (t.ch === 'wa' ? l.waNum : l.email)).map((t) => `<option value="${t.id}">${t.ch === 'wa' ? '💬' : '✉️'} ${esc(t.name)}</option>`).join('')}</select></label><label>Wann<input type="datetime-local" id="schAt-${l.id}" value="${tsLocal(new Date(+startOfDay() + DAY + 9 * 3600e3))}"></label></div>
      <button class="btn o sm" data-act="schedAdd" data-id="${l.id}">Planen</button><p class="muted">Am Tag erscheint sie unter Heute zum Senden. Automatisch verschickt wird nichts.</p>
      ${(D.sched || []).filter((x) => x.lead === l.id && !x.done).map((x) => `<p class="muted">🕘 ${fmtDT(new Date(x.at))} · ${esc((templates().find((t) => t.id === x.tpl) || {}).name || x.tpl)} <button class="x" data-act="schedDel" data-sid="${x.id}">✕</button></p>`).join('')}`);
    const tl = $('.tl', sh);
    if (tl) {
      const moves = ((A.S.moves || {})[l.id] || []).map((m) => ({ date: m.date, text: `📋 ${(A.S.lists.find((x) => x.id === m.from) || {}).name || '?'} → ${(A.S.lists.find((x) => x.id === m.to) || {}).name || '?'}`, kind: 'status', author: '' }));
      const items = [...localNotes(l.id).map((n) => ({ date: new Date(n.d), text: n.t, kind: 'note', own: true })), ...l.comments.map((c) => ({ date: c.date, text: c.text, kind: c.kind === 'wa' || c.kind === 'mail' ? 'msg' : c.kind === 'wv' ? 'termin' : c.kind, author: c.mine ? 'Du' : c.author, initials: c.initials, pending: c.pending, mine: c.mine })), ...moves].sort((a, b) => b.date - a.date);
      const f = V.tlf || 'all';
      tl.innerHTML = `<div class="qn tlf">${TLF.map(([k, n]) => `<button class="chip${f === k ? ' on' : ''}" data-act="tlf" data-k="${k}">${n}</button>`).join('')}</div>` + items.filter((x) => f === 'all' || x.kind === f).map((x) => `<div class="ev${x.mine || x.own ? ' mine' : ''}${x.own ? ' own' : ''}"><span class="av">${x.own ? '🔒' : x.kind === 'status' ? '📋' : esc(x.initials || '?')}</span><div><small>${x.own ? 'Nur auf diesem Gerät' : esc(x.author || 'Trello')} · ${fmtDT(x.date)}${x.pending ? ' · ⏳ wird gesendet' : ''}</small><p>${esc(x.text).replace(/\n/g, '<br>')}</p></div></div>`).join('') + `<div class="ev"><span class="av">⚙</span><div><small>${fmtD(l.created)}</small><p>Karte angelegt</p></div></div>`;
    }
  }
  if (on('tasks') && right) {
    const t = openTasks(l.id);
    right.insertAdjacentHTML('afterbegin', `<h4>✅ Aufgaben</h4>${taskRows(t)}<div class="inl"><input id="taskT-${l.id}" placeholder="Neue Aufgabe"><input type="date" id="taskD-${l.id}" value="${tsLocal(new Date(+startOfDay() + DAY)).slice(0, 10)}" style="max-width:150px"><button class="btn o sm" data-act="taskAdd" data-id="${l.id}">＋</button></div>`);
  }
};
function custPdf(l) {
  const s = A.settings;
  printHtml('Ihre Tarifoptimierung', `<h1>Ihre Tarifoptimierung nach § 204 VVG</h1><p>${esc(salutation(l))},</p>
    <p>hier sind Ihre Angaben und die nächsten Schritte auf einen Blick.</p>
    <table>${[['Name', l.name], ['Gesellschaft', l.insurer], ['Tarif', l.tariff], ['Beitrag', l.premium], ['Selbstbehalt', l.deductible && l.deductible + ' €']].filter(([, v]) => v).map(([k, v]) => `<tr><td>${k}</td><td><b>${esc(v)}</b></td></tr>`).join('')}</table>
    ${l.insurer ? `<h2>Beitrag 2027</h2><p>${esc(increaseSentence(l))}</p>` : ''}
    <h2>So geht es weiter</h2><p>Mit der Tarifoptimierung nach § 204 VVG wechseln Sie innerhalb Ihrer Gesellschaft in einen passenden Tarif. Für gleichwertige Leistungen gibt es keine neue Gesundheitsprüfung. Wir holen die Angebote für Sie ein, Sie entscheiden am Ende.</p>
    ${s.bookingLink ? `<p>Ihren Termin können Sie hier direkt buchen: <a href="${esc(s.bookingLink)}">${esc(s.bookingLink)}</a></p>` : ''}
    <p>Viele Grüße<br>${esc(s.signature || meName()).replace(/\n/g, '<br>')}${s.phone ? '<br>Telefon ' + esc(s.phone) : ''}</p>`);
}

/* ---------- 27 Befehls-Palette, Tastenhilfe, Zwischenablage, Start-Ansicht ---------- */
const CMDS = [
  ['▶ Durchlauf starten', () => dlStart()], ['📞 Anruf-Modus', () => (location.hash = '#/anruf')], ['🎯 Anruf-Durchlauf', () => (location.hash = '#/durchlauf')],
  ['🏠 Heute', () => (location.hash = '#/heute')], ['📋 Alle Leads', () => (location.hash = '#/leads')], ['🗂️ Pipeline', () => (location.hash = '#/pipeline')],
  ['📅 Termine', () => (location.hash = '#/termine')], ['📝 Vorlagen', () => (location.hash = '#/vorlagen')], ['✉️ Aktion 2027', () => (location.hash = '#/aktion')],
  ['📈 Auswertung', () => (location.hash = '#/auswertung')], ['⚙️ Einstellungen', () => (location.hash = '#/einstellungen')],
  ['＋ Neue Anruf-Liste', () => ACT.dlNew()], ['🍅 Anruf-Block starten', () => blkStart()], ['❓ Tastenhilfe', () => helpDialog()],
  ['📋 Zwischenablage-Verlauf', () => clipDialog()], ['💾 Cockpit-Backup speichern', () => backupSave()], ['🔄 Mit Trello abgleichen', () => sync()],
];
const _searchDialog12 = searchDialog;
searchDialog = function () {
  if (!on('palette')) return _searchDialog12();
  dialog(`<input id="sq" type="search" placeholder="Befehl, Name, Teil der Nummer oder Text aus Notizen …" autocomplete="off"><div id="sres" class="list"></div><p class="muted">Enter öffnet den ersten Treffer. Esc schließt.</p>`, 'search');
  const run = () => {
    const q = $('#sq').value.trim().toLowerCase(), qd = q.replace(/\D/g, ''); const out = [];
    const cm = CMDS.filter(([n]) => !q || n.toLowerCase().includes(q)).slice(0, q ? 6 : 8);
    out.push(...cm.map(([n], i) => `<div class="row cmd" data-act="cmdRun" data-i="${CMDS.findIndex((c) => c[0] === n)}"><div class="t"><b>${esc(n)}</b></div></div>`));
    if (q.length >= 2) {
      const r = A.leads.filter((l) => l.name.toLowerCase().includes(q) || (l.email || '').toLowerCase().includes(q) || (qd.length >= 3 && ((l.phone || '') + ' ' + (l.phone2 || '')).replace(/\D/g, '').includes(qd)) || (l.insurer || '').toLowerCase().includes(q)).slice(0, 12);
      out.push(...r.map((l) => leadRow(l, l.listName, { noDl: true })));
      if (q.length >= 3) {
        const hits = [];
        for (const l of A.leads) { for (const c of l.comments) if (c.text.toLowerCase().includes(q)) { hits.push({ l, t: c.text, d: c.date }); break; } if (hits.length >= 8) break; }
        for (const [id, arr] of Object.entries(LOC.notes)) { if (hits.length >= 10) break; const n = arr.find((x) => x.t.toLowerCase().includes(q)); if (n && A.byId[id]) hits.push({ l: A.byId[id], t: '🔒 ' + n.t, d: new Date(n.d) }); }
        if (hits.length) out.push('<h4>🗒 In Notizen</h4>' + hits.map((x) => leadRow(x.l, `${fmtD(x.d)}: ${x.t.replace(/\n/g, ' ').slice(0, 90)}`, { noDl: true, noPhone: true })).join(''));
      }
    }
    $('#sres').innerHTML = out.join('') || '<p class="muted">Nichts gefunden.</p>';
  };
  $('#sq').addEventListener('input', run);
  $('#sq').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const f = $('#sres [data-act]'); if (f) f.click(); } });
  run(); setTimeout(() => $('#sq').focus(), 50);
};
const KEYS = [['Strg/⌘ + K', 'Befehls-Palette und Suche'], ['?', 'Diese Hilfe'], ['Esc', 'Fenster oder Lead-Akte schließen'], ['1 bis 7', 'Ergebnis im Anruf-Modus'], ['N', 'Nächster Lead'], ['C', 'Nummer kopieren und Uhr starten'],
  ['B', 'Anruf-Block starten oder beenden'], ['K', 'Notiz nur auf diesem Gerät speichern'], ['R', 'Werkzeuge auf- und zuklappen'], ['P', 'Lead 7 Tage pausieren'], ['⇧ 1 bis 9', 'Notiz-Bausteine einfügen'], ['S', 'Lead mit Stern markieren']];
function helpDialog() { dialog(`<h2>❓ Tastenkürzel</h2><table class="kv">${KEYS.map(([k, t]) => `<tr><td><kbd>${esc(k)}</kbd></td><td>${esc(t)}</td></tr>`).join('')}</table><div class="row-btns"><button class="btn" data-act="closeDlg">Schließen</button></div>`); }
const _copy12 = copy;
copy = async function (text, label) { await _copy12(text, label); if (on('clip')) { LOC.clip = [{ t: String(text), l: label || '', d: Date.now() }, ...(LOC.clip || []).filter((x) => x.t !== String(text))].slice(0, 20); saveLOC(); } };
function clipDialog() {
  const c = LOC.clip || [];
  dialog(`<h2>📋 Zwischenablage-Verlauf</h2><p class="sub">Die letzten 20 kopierten Texte, nur auf diesem Gerät.</p>${c.map((x, i) => `<div class="row"><div class="t"><b>${esc(x.t.slice(0, 80))}</b><span>${esc(x.l)} · ${rel(new Date(x.d))}</span></div><button class="btn sm o" data-act="clipCopy" data-i="${i}">Kopieren</button></div>`).join('') || '<p class="muted">Noch nichts kopiert.</p>'}
    <div class="row-btns"><button class="btn o" data-act="clipClear">Verlauf leeren</button><button class="btn" data-act="closeDlg">Schließen</button></div>`);
}

/* ---------- 28 Diktat mit Satzzeichen ---------- */
function punct(t) {
  if (!on('dictPunct')) return t;
  return t.replace(/\s*\b(komma)\b/gi, ',').replace(/\s*\b(punkt)\b/gi, '.').replace(/\s*\b(fragezeichen)\b/gi, '?').replace(/\s*\b(ausrufezeichen)\b/gi, '!').replace(/\s*\b(doppelpunkt)\b/gi, ':').replace(/\s*\bneue zeile\b\s*/gi, '\n')
    .replace(/([.?!]\s*)([a-zäöü])/g, (m, p, c) => p + c.toUpperCase());
}
dictate = function (targetId, btn) {
  if (!A.settings.dictation) return toast('Diktat ist aus. Du kannst es unter Einstellungen einschalten.', true);
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) return toast('Diktieren geht in diesem Browser nicht. Tipp: Mikrofon-Taste der Handy-Tastatur nutzen.', true);
  const r = new R(); r.lang = 'de-DE'; r.interimResults = false; r.continuous = false;
  btn && btn.classList.add('rec');
  r.onresult = (e) => { const t = $('#' + targetId); if (t) t.value = (t.value ? t.value + ' ' : '') + punct(e.results[0][0].transcript); };
  r.onend = () => btn && btn.classList.remove('rec'); r.onerror = (e) => { btn && btn.classList.remove('rec'); toast('Diktat: ' + e.error, true); };
  r.start();
};

/* ---------- 29 Backup als Datei ---------- */
function backupSave() {
  const data = { app: 'Lead-Cockpit für Trello', v: VERSION, at: new Date().toISOString(), board: A.settings.boardId, settings: A.settings, data: D, local: LOC };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
  a.download = `Lead-Cockpit-Backup-${todayKey()}.json`; a.click(); toast('Backup gespeichert. Die Leads selbst liegen sicher in Trello.');
}
async function backupLoad(file) {
  try {
    const j = JSON.parse(await file.text());
    if (!j.settings || !j.data) throw new Error('Das ist keine Lead-Cockpit-Sicherung.');
    if (!confirm(`Backup vom ${fmtD(new Date(j.at))} einspielen? Listen, Notizen, Aufgaben und Einstellungen auf diesem Gerät werden ersetzt. In Trello ändert sich nichts an den Karten.`)) return;
    saveSettings({ ...j.settings, boardId: A.settings.boardId });
    D = { ...D0(), ...j.data }; saveD(); LOC = { notes: {}, ...(j.local || {}) }; saveLOC();
    rebuild(); render(); toast('Backup eingespielt.');
  } catch (e) { toast('Backup: ' + e.message, true); }
}

/* ---------- Einstellungen: Schalter, Selbsttest, Backup, Start-Ansicht ---------- */
const _viewSettings12 = viewSettings;
viewSettings = function () {
  const s = A.settings; const st = selfTest();
  const groups = [...new Set(FEAT.map((f) => f[2]))];
  return _viewSettings12() + `<div class="cols">${card('🧩 Funktionen ein und aus', groups.map((g) => `<h4>${esc(g)}</h4>` + FEAT.filter((f) => f[2] === g).map(([k, n]) => `<label class="chk"><input type="checkbox" data-setb="x_${k}" ${s['x_' + k] !== false ? 'checked' : ''}> ${esc(n)}</label>`).join('')).join(''))}
    <div>${card('🏁 Start und Bedienung', `<label>Start-Ansicht beim Öffnen<select data-set="startRoute">${[['heute', 'Heute'], ['durchlauf', 'Anruf-Durchlauf'], ['anruf', 'Anruf-Modus'], ['leads', 'Alle Leads'], ['termine', 'Termine']].map(([v, n]) => `<option value="${v}"${(s.startRoute || 'heute') === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      <div class="row-btns wrap"><button class="btn o sm" data-act="helpOpen">❓ Tastenkürzel</button><button class="btn o sm" data-act="clipOpen">📋 Zwischenablage-Verlauf</button></div>`)}
    ${card('💾 Cockpit-Backup', `<p class="muted">Sichert Listen, Ansichten, Etiketten, Notizen, Aufgaben, Skripte, Einwände und Einstellungen als Datei. Die Leads selbst liegen in Trello.</p><div class="row-btns wrap"><button class="btn o" data-act="backupSave">💾 Backup speichern</button><label class="btn o file">📂 Backup einspielen<input type="file" accept=".json,application/json" data-backup="1" hidden></label></div>`)}
    ${card('🩺 Selbsttest', `<table class="kv"><tr><td>Leads</td><td>${st.n}</td></tr><tr><td>mit Telefon</td><td>${st.pct(st.phone)} %</td></tr><tr><td>mit Name</td><td>${st.pct(st.name)} %</td></tr><tr><td>mit E-Mail</td><td>${st.pct(st.email)} %</td></tr><tr><td>mit Gesellschaft</td><td>${st.pct(st.insurer)} %</td></tr><tr><td>mit Beitrag</td><td>${st.pct(st.premium)} %</td></tr></table><p class="muted">Fallen diese Werte plötzlich stark, hat sich wahrscheinlich das Kartenformat geändert.</p>`)}</div></div>`;
};

/* ---------- Bedienung ---------- */
Object.assign(ACT, {
  cbSet: (d) => cbSet(A.byId[d.id], new Date($('#cbAt').value)),
  cbIcs: (d) => { const at = new Date($('#cbAt').value); if (isNaN(at)) return toast('Bitte Datum und Uhrzeit wählen.', true); icsFor(A.byId[d.id], at, 'Rückruf: ' + A.byId[d.id].name); },
  waVar: async (d) => { const l = A.byId[d.id]; const [n, t] = WA_VAR[+d.i]; window.open(`https://wa.me/${l.waNum}?text=${encodeURIComponent(fillMe(t, l))}`, '_blank'); await write({ t: 'comment', card: l.id, text: `💬 WhatsApp: Mailbox-Text ${n}` }); },
  calc: () => {
    const o = +$('#calcOld').value, n = +$('#calcNew').value; const out = $('#calcOut'); if (!o) return toast('Bitte den heutigen Beitrag eintragen.', true);
    const r = n ? `Ersparnis ${eur(o - n)} im Monat, ${eur((o - n) * 12)} im Jahr.` : `Grobe Schätzung bei 15 bis 30 %: ${eur(o * 0.15)} bis ${eur(o * 0.3)} im Monat, ${eur(o * 0.15 * 12)} bis ${eur(o * 0.3 * 12)} im Jahr. Genaue Zahlen erst mit dem Angebot.`;
    out.innerHTML = `<p><b>${esc(r)}</b></p><button class="btn o sm" data-act="calcNote" data-t="${esc(n ? `Beitrag heute ${o} €, neu ${n} €, Ersparnis ${o - n} € im Monat.` : `Beitrag heute ${o} € im Monat.`)}">In die Notiz</button>`;
  },
  calcNote: (d) => { const n = $('#callnote'); if (n) n.value = (n.value ? n.value.trim() + ' ' : '') + d.t; },
  needNote: (d) => { const nd = (D.needs || {})[d.id] || {}; const t = NEEDS.filter(([k]) => nd[k]).map(([k, n]) => `${n}: ${nd[k]}`).join('. '); const n = $('#callnote'); if (!t) return toast('Erst Antworten eintragen.', true); if (n) n.value = (n.value ? n.value.trim() + '\n' : '') + t + '.'; },
  pauseSet: (d) => { const v = ($('#pauseAt') || {}).value; const at = v ? new Date(v + 'T08:00') : new Date(+startOfDay() + 7 * DAY + 8 * 3600e3); DX('paused', {})[d.id] = +at; saveD(); toast(`Pausiert bis ${fmtD(at)}.`); if (route() === 'anruf' && curId() === d.id) { A.call.q.splice(A.call.q.indexOf(d.id), 1); nextLead(0); } else render(); },
  pauseOff: (d) => { delete DX('paused', {})[d.id]; saveD(); render(); },
  handover: (d) => copy(handoverText(A.byId[d.id]), 'Übergabe-Notiz'),
  taskAdd: (d) => { const t = ($('#taskT-' + d.id).value || '').trim(); if (!t) return toast('Bitte einen Text eintragen.', true); const dv = $('#taskD-' + d.id).value; taskAdd(d.id, t, dv ? new Date(dv + 'T09:00') : Date.now()); renderLead(); },
  taskDel: (d) => { D.tasks = (D.tasks || []).filter((x) => x.id !== d.tid); saveD(); render(); },
  tlf: (d) => { V.tlf = d.k; renderLead(); },
  custPdf: (d) => custPdf(A.byId[d.id]),
  schedAdd: (d) => { const at = new Date($('#schAt-' + d.id).value); if (isNaN(at)) return toast('Bitte Datum wählen.', true); DX('sched', []).push({ id: uid(), lead: d.id, tpl: $('#schTpl-' + d.id).value, at: +at, done: 0 }); saveD(); toast(`Geplant für ${fmtDT(at)}. Sie erscheint dann unter Heute.`); renderLead(); },
  schedDel: (d) => { D.sched = (D.sched || []).filter((x) => x.id !== d.sid); saveD(); render(); },
  schedOpen: (d) => { const x = (D.sched || []).find((y) => y.id === d.sid); if (!x) return; x.done = Date.now(); saveD(); draftDialog(A.byId[x.lead], x.tpl); },
  prepPrint: () => printHtml('Gesprächs-Vorbereitung', `<h1>Gesprächs-Vorbereitung</h1><p class="muted">${esc(meName())} · ${fmtD(new Date())}</p>` + prepLeads().map((l) => prepBlock(l, true)).join('')),
  monthPdf: () => { const n = new Date(); const m0 = new Date(n.getFullYear(), n.getMonth(), 1); printHtml('Monatsbericht', reportHtml(m0, new Date(n.getFullYear(), n.getMonth() + 1, 1), `Monatsbericht ${fmtD(m0, { month: 'long', year: 'numeric' })}`)); },
  weekPdf: () => { const w0 = startOfWeek(); printHtml('Wochenbericht', reportHtml(w0, new Date(+w0 + 7 * DAY), 'Wochenbericht')); },
  dayList: () => { const ids = callQueue().slice(0, Math.max(10, +A.settings.goalCallsDay || 30)).map((l) => l.id); const L = { id: 'L' + Date.now().toString(36), name: 'Tag ' + fmtD(new Date(), { day: '2-digit', month: '2-digit' }), ids, res: {} }; D.lists.push(L); D.active = L.id; LOC.dayStart = todayKey(); saveLOC(); saveD(); dlStart(); },
  dayHide: () => { LOC.dayStart = todayKey(); saveLOC(); render(); },
  feierMood: (d) => { LOC.days = LOC.days || {}; LOC.days[todayKey()] = { ...(LOC.days[todayKey()] || {}), mood: d.m }; saveLOC(); render(); },
  feierDone: () => { LOC.days = LOC.days || {}; LOC.days[todayKey()] = { ...(LOC.days[todayKey()] || {}), text: ($('#feierTxt') || {}).value || '' }; LOC.feierDone = todayKey(); saveLOC(); toast('Schönen Feierabend! 🌙'); render(); },
  tomorrowList: () => {
    const t0 = nextWorkday(), t1 = new Date(+t0 + DAY);
    const due = A.leads.filter((l) => l.due && !l.dueComplete && l.due >= t0 && l.due < t1 && l.stage !== 'termin' && l.phone).map((l) => l.id);
    const rest = callQueue().map((l) => l.id).filter((id) => !due.includes(id));
    const ids = [...due, ...rest].slice(0, Math.max(10, +A.settings.goalCallsDay || 30));
    const L = { id: 'L' + Date.now().toString(36), name: 'Tag ' + fmtD(t0, { day: '2-digit', month: '2-digit' }), ids, res: {} }; D.lists.push(L); saveD(); toast(`Liste „${L.name}“ mit ${ids.length} Leads angelegt.`);
  },
  cmdRun: (d) => { closeDlg(); const c = CMDS[+d.i]; if (c) c[1](); },
  helpOpen: () => helpDialog(), clipOpen: () => clipDialog(),
  clipCopy: (d) => { const x = (LOC.clip || [])[+d.i]; if (x) _copy12(x.t, x.l || 'Text'); },
  clipClear: () => { LOC.clip = []; saveLOC(); clipDialog(); },
  backupSave: () => backupSave(),
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.task) { const t = (D.tasks || []).find((x) => x.id === el.dataset.task); if (t) { t.done = el.checked ? Date.now() : 0; saveD(); toast(el.checked ? 'Aufgabe erledigt.' : 'Aufgabe wieder offen.'); setTimeout(render, 400); } }
  if (el.dataset.prep) { const c = DX('checks', {}); c[el.dataset.prep] = { ...(c[el.dataset.prep] || {}), [el.dataset.i]: el.checked }; saveD(); }
  if (el.dataset.backup && el.files[0]) backupLoad(el.files[0]);
  if ((el.dataset.setb || '').startsWith('x_')) render();
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.need) { const n = DX('needs', {}); n[el.dataset.id] = { ...(n[el.dataset.id] || {}), [el.dataset.need]: el.value }; saveD(); }
});
document.addEventListener('toggle', (e) => { if (e.target.id === 'v12tools') V.tools = e.target.open; }, true);
document.addEventListener('keydown', (e) => {
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
  if ($('#dlg').className) return;
  if (e.key === '?' && on('help')) { e.preventDefault(); helpDialog(); return; }
  if (A.lead) return;
  const k = e.key.toLowerCase();
  if (route() === 'anruf' && k === 'r' && on('tools')) { e.preventDefault(); V.tools = !V.tools; const t = $('#v12tools'); if (t) t.open = V.tools; }
  if (route() === 'anruf' && k === 'p') { const id = curId(); if (id) { e.preventDefault(); DX('paused', {})[id] = +startOfDay() + 7 * DAY + 8 * 3600e3; saveD(); toast('7 Tage pausiert.'); A.call.q.splice(A.call.q.indexOf(id), 1); nextLead(0); } }
});
/* Rückruf-Erinnerung bei offener App */
setInterval(() => {
  const now = Date.now(); const due = (LOC.rem || []).filter((r) => r.at <= now); if (!due.length) return;
  LOC.rem = (LOC.rem || []).filter((r) => r.at > now); saveLOC();
  for (const r of due) {
    if (now - r.at > 3600e3) continue;
    beep(); toast(`⏰ Rückruf jetzt: ${r.name}`);
    try { if (window.Notification && Notification.permission === 'granted') new Notification('⏰ Rückruf: ' + r.name, { body: (A.byId[r.id] || {}).phone || '' }); } catch {}
  }
}, 15000);
