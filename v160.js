/* Lead-Cockpit für Trello · Version 1.6.0: Schneller telefonieren. Große Knöpfe in „Heute“, Fortschritt, Tagesziel, Bausteine je Ergebnis,
 * Rückruf-Zeit mit einem Tipp, „Heute fertig?“, Erinnerung am Nachmittag, E-Mail kopieren, Suche mit Vorschlägen. Aussehen in v160.css */
'use strict';
feat('bigCall', '📱 „Heute“ am Handy: große Knöpfe für Anruf und WhatsApp', 'Heute');
feat('doneToday', '✅ Knopf „Heute fertig?“ (offene Rückrufe, Termine und Aufgaben)', 'Heute');
feat('cbHint', '🔔 Nachmittags an offene Rückrufe erinnern (bei offener App)', 'Heute');
feat('goal3', '🎯 Tagesziel mit drei Balken (Anrufe, Erreicht, Termine)', 'Anruf-Modus');
feat('progress', '📶 Fortschritt im Anruf-Modus („12 von 40 geschafft, 7 erreicht“)', 'Anruf-Modus');
feat('resNotes', '📝 Notiz-Bausteine passend zum Ergebnis', 'Anruf-Modus');
feat('cbTap', '🔁 Rückruf-Zeit mit einem Tipp („Heute 17 Uhr“)', 'Anruf-Modus');
feat('mailCopy', '📋 E-Mail kopieren, direkt neben der Nummer', 'Allgemein');
feat('suggest', '🔎 Suche mit Vorschlägen (zuletzt geöffnet, Gesellschaft, Tippfehler)', 'Allgemein');

const RES160 = ['Erreicht', 'Termin gemacht', 'Mailbox', 'Nicht erreicht', 'Später anrufen', 'Kein Interesse']; // gleiche Reihenfolge wie die Tasten 1 bis 6
const NOTES160 = ['Erreicht: Hat Interesse, schickt die Unterlagen | Unterlagen per Mail geschickt | Wartet auf das Erhöhungsschreiben | Bespricht es mit dem Partner',
  'Termin gemacht: Termin fest zugesagt | Partner ist beim Termin dabei | Legt die Beitragsmitteilung bereit',
  'Mailbox: Mailbox besprochen | Mailbox, keine Nachricht hinterlassen | Mailbox ist voll',
  'Nicht erreicht: Klingelt durch | Besetzt | Weggedrückt',
  'Später anrufen: Hat gerade keine Zeit | Rückruf nach 17 Uhr gewünscht | Ist im Urlaub, danach anrufen',
  'Kein Interesse: Ist mit dem Tarif zufrieden | Hat schon einen Berater | Ist nicht mehr privat versichert | Möchte keine Anrufe mehr'].join('\n');
const V160 = { grp: 'Mailbox', last: '', lead: '', res: {}, q: null };
const n160 = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/* ---------- Tagesziel und Fortschritt ---------- */
function goals160() {
  const c = +A.settings.goalCallsDay || 30, t = weekStats(startOfDay(), new Date(+startOfDay() + DAY)), p = V.pend; // p: Ergebnis, das noch auf „Rückgängig“ wartet
  if (p) { t.calls++; if (REACHED.includes(p.r)) t.reached++; }
  return [['📞 Anrufe', t.calls, c], ['✅ Erreicht', t.reached, +A.settings.goalReachDay || Math.max(1, Math.round(c / 3))], ['📅 Termine', t.termin, Math.max(1, Math.round((+A.settings.goalTermineWeek || 5) / 5))]];
}
const goalBars160 = () => `<div class="goalbar v160goal" aria-label="Tagesziel">${goals160().map(([n, v, g]) => `<div class="${v >= g ? 'full' : ''}"><span>${n} <b>${v} / ${g}</b>${v >= g ? ' 🎉' : ''}</span>${bar(v, g)}</div>`).join('')}</div>`;
function progress160() {
  const q = (A.call.q || []).filter((id) => A.byId[id]);
  if (V160.q !== A.call.q) { V160.q = A.call.q; V160.res = {}; } // neuer Durchlauf
  const done = Object.keys(V160.res).filter((id) => !A.call.q.includes(id)); // nach „Rückgängig“ steht der Lead wieder in der Liste
  return { done: done.length, all: done.length + q.length, hit: done.filter((id) => REACHED.includes(V160.res[id])).length };
}
const _callResult160 = callResult;
callResult = async function (r, reason) { const id = curId(); if (id) V160.res[id] = r; return _callResult160(r, reason); };

/* ---------- Notiz-Bausteine je Ergebnis: eine Zeile je Ergebnis, „Erreicht: Text | Text“ ---------- */
function texts160(g) {
  if (g === 'Allgemein') return [...QUICK_NOTES, ...NOTE_SUGG];
  const line = String(A.settings.notes160 || NOTES160).split('\n').find((x) => x.trim().toLowerCase().startsWith(g.toLowerCase() + ':'));
  return line ? line.slice(line.indexOf(':') + 1).split('|').map((x) => x.trim()).filter(Boolean) : [];
}
function notesBox160() {
  const T = texts160(V160.grp);
  return `<div class="tabs2 v160tabs" role="group" aria-label="Bausteine für">${[...RES160, 'Allgemein'].map((g, i) => `<button class="${g === V160.grp ? 'on' : ''}" aria-pressed="${g === V160.grp}" data-act="grp160" data-g="${g}"${i < 6 ? ` title="Alt + ${i + 1}: nächster Baustein"` : ''}>${g === 'Termin gemacht' ? 'Termin' : g}</button>`).join('')}</div>
    <div class="qn">${T.map((t, i) => `<button class="chip${t === V160.last ? ' on' : ''}" data-act="note160" data-t="${esc(t)}"${i < 9 ? ` title="Umschalt + ${i + 1}"` : ''}>${esc(t)}</button>`).join('') || '<span class="muted">Noch keine Bausteine. Eintragen in ⚙️ unter „Schneller telefonieren“.</span>'}</div>`;
}
function paintNotes160() { const b = $('#v160notes'); if (b) b.innerHTML = notesBox160(); }
function setNote160(t) {
  const n = $('#callnote'); if (!n) return;
  const v = n.value.trim(), last = V160.last; // ein vorher gewählter Baustein wird ersetzt, selbst Getipptes bleibt stehen
  n.value = !v || v === last ? t : last && v.endsWith(last) ? v.slice(0, -last.length) + t : `${v.replace(/[.;,]$/, '')}, ${t}`;
  V160.last = t; paintNotes160(); mark160();
}
const mark160 = () => $$('[data-act="callres"]').forEach((b) => b.classList.toggle('v160next', !!V160.last && b.dataset.r === V160.grp));
ACT.grp160 = (d) => { V160.grp = d.g; paintNotes160(); };
ACT.note160 = (d) => setNote160(d.t);
window.addEventListener('keydown', (e) => {
  const n = +(e.code.match(/^Digit([1-9])$/) || [])[1]; if (!n || !on('resNotes') || route() !== 'anruf' || A.lead || $('#dlg').className || e.ctrlKey || e.metaKey || !$('#v160notes')) return;
  const el = document.activeElement; if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.id !== 'callnote') return;
  let t;
  if (e.altKey && !e.shiftKey && n <= 6) { const g = RES160[n - 1], T = texts160(g); t = T[g === V160.grp ? (T.indexOf(V160.last) + 1) % (T.length || 1) : 0]; V160.grp = g; }
  else if (e.shiftKey && !e.altKey) t = texts160(V160.grp)[n - 1];
  else return;
  e.preventDefault(); e.stopImmediatePropagation(); t ? setNote160(t) : paintNotes160();
}, true);
KEYS.push(['Alt + 1 bis 6', 'Notiz-Baustein zum Ergebnis, nochmal drücken für den nächsten']);

/* ---------- Rückruf-Zeit mit einem Tipp ---------- */
function cbTimes160(now = new Date()) {
  const at = (day, h) => { const d = new Date(now); d.setDate(d.getDate() + day); d.setHours(h, 0, 0, 0); return d; }, r = [];
  const [eh, em] = String(A.settings.callTo || '20:00').split(':').map(Number), soon = new Date(+now + 36e5); soon.setMinutes(Math.ceil(soon.getMinutes() / 5) * 5, 0, 0);
  const free = (d) => d.getDay() !== 0 && !HOLI(d.getFullYear()).includes(d.toDateString()); // Sonntag und Feiertag: kein Vorschlag
  if (free(now) && sameDay(soon, now) && soon.getHours() * 60 + soon.getMinutes() <= eh * 60 + em) r.push(['In 1 Stunde', soon]);
  if (free(now) && +at(0, 17) > +now + 15 * 6e4) r.push(['Heute 17 Uhr', at(0, 17)]);
  let n = 1; while (!free(at(n, 10))) n++;
  const wd = (d) => fmtD(d, { weekday: 'short', day: '2-digit', month: '2-digit' }), day = n === 1 ? 'Morgen' : wd(at(n, 10));
  r.push([`${day} 10 Uhr`, at(n, 10)], [`${day} 17 Uhr`, at(n, 17)]);
  let m = 1; while (at(m, 10).getDay() !== 1 || !free(at(m, 10))) m++; if (m !== n) r.push([`${wd(at(m, 10))} 10 Uhr`, at(m, 10)]);
  return r;
}
/* Ein Tipp trägt „Später anrufen“ ein, setzt die Wiedervorlage und geht weiter. Beides wartet wie jedes Ergebnis auf „Rückgängig“. */
ACT.cb160 = async (d) => {
  const id = curId(), l = A.byId[id], at = new Date(+d.at); if (!l || isNaN(at)) return;
  if (V160.cbAt && Date.now() - V160.cbAt < 1200) return; V160.cbAt = Date.now(); // Doppeltipp
  flushPend();
  const sec = A.call.t0 ? Math.round((Date.now() - A.call.t0) / 1000) : 0, ta = $('#callnote'), note = ta ? ta.value.trim() : ''; if (ta) ta.value = '';
  V.lastRes = Date.now(); V.hinted = false; if (V.blk && !V.blk.pause) V.blk.n++;
  const dl = A.call.dl && D.lists.find((x) => x.id === A.call.dl); if (dl && dl.ids.includes(id)) { dl.res[id] = 'Später anrufen'; saveD(); }
  V160.res[id] = 'Später anrufen';
  const qi = A.call.q.indexOf(id), undo = +A.settings.undoSec || 0; A.call.q.splice(qi, 1);
  V.pend = { id, r: 'Später anrufen', sec, note, dl: dl ? dl.id : '', qi, i: A.call.i, cb: +at, until: Date.now() + undo * 1000, t: setTimeout(flushPend, undo * 1000) };
  if (undo > 0) { showUndo(); const s = $('#v11undo span'); if (s) s.firstChild.data = `Rückruf ${fmtTermin(at)} für ${l.name} geht in `; } else flushPend();
  if (window.Notification && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  nextLead(0); copyQuiet(A.byId[curId()]);
};
const _flushPend160 = flushPend;
flushPend = function () {
  const p = V.pend; if (!p || !p.cb) return _flushPend160();
  V.pend = null; clearTimeout(p.t); hideUndo(); const l = A.byId[p.id]; if (!l) return;
  LOC.rem = [...(LOC.rem || []).filter((x) => x.id !== l.id), { at: p.cb - 2 * 6e4, id: l.id, name: l.name }]; saveLOC();
  (async () => { await logCall(l, p.r, p.sec, p.note); const res = await setWv(l, new Date(p.cb), ''); toast(`⏰ Rückruf ${fmtTermin(new Date(p.cb))} gesetzt${res === 'ok' ? ' (auch im Google Kalender)' : ''}.`); })().catch((e) => toast(e.message, true));
};
addEventListener('pagehide', () => flushPend());
const _terminDialog160 = terminDialog;
terminDialog = async function (l, wv, done) {
  await _terminDialog160(l, wv, done);
  const q = wv && on('cbTap') && $('#dlg .qn'); if (q) q.insertAdjacentHTML('beforebegin', `<div class="qn v160wv">${cbTimes160().map(([t, d]) => `<button class="chip" data-act="wvAt160" data-at="${+d}">${t}</button>`).join('')}</div>`);
};
ACT.wvAt160 = (d, el) => { const s = tsLocal(new Date(+d.at)); $('#td').value = s.slice(0, 10); $('#tt').value = s.slice(11, 16); $$('.v160wv .chip').forEach((b) => b.classList.toggle('on', b === el)); loadSlots(true); };

/* ---------- „Heute fertig?“ und Erinnerung am Nachmittag ---------- */
function open160() {
  const due = A.leads.filter((l) => l.dueToday).sort((a, b) => a.due - b.due);
  return { cb: due.filter((l) => l.stage !== 'termin'), term: due.filter((l) => l.stage === 'termin'), tasks: openTasks().filter((x) => x.due && x.due < +startOfDay() + DAY) };
}
const miss160 = () => open160().cb.filter((l) => !l.calledToday);
ACT.done160 = () => {
  const o = open160(), now = Date.now(), n = o.cb.length + o.term.length + o.tasks.length, sec = (t, a, f) => (a.length ? `<h4>${t} (${a.length})</h4>${a.map(f).join('')}` : '');
  dialog(`<h2>${n ? `✅ Heute fertig? Noch ${n} offen` : '🎉 Heute fertig!'}</h2>${goalBars160()}
    ${n ? '' : '<p>Alle Rückrufe, Termine und Aufgaben von heute sind erledigt.</p>'}
    <div class="list">${sec('🔁 Rückrufe', o.cb, (l) => leadRow(l, `${l.overdue ? 'überfällig seit ' + fmtDT(l.due) : fmtT(l.due) + ' Uhr'}${l.calledToday ? ', heute schon angerufen' : ''}`, { noDl: true }))}
    ${sec('📅 Termine', o.term, (l) => leadRow(l, +l.due < now ? `${sameDay(l.due, new Date()) ? fmtT(l.due) + ' Uhr' : fmtDT(l.due)}, noch ohne Ergebnis` : `${fmtT(l.due)} Uhr, kommt noch`, { noDl: true }))}
    ${sec('📝 Aufgaben', o.tasks, (x) => `<div class="row"><div class="t"><b>${esc(x.t)}</b></div></div>`)}</div>
    <div class="row-btns wrap"><button class="btn o" data-act="closeDlg">Schließen</button>${o.cb.some((l) => l.phone) ? '<button class="btn" data-act="runCb160">📞 Rückrufe jetzt anrufen</button>' : ''}</div>`, 'v160done');
};
ACT.runCb160 = () => {
  const ids = open160().cb.filter((l) => l.phone).sort((a, b) => a.calledToday - b.calledToday || a.due - b.due).map((l) => l.id); if (!ids.length) return;
  closeDlg(); flushPend(); A.call.dl = null; A.call.q = ids; A.call.i = 0; if (route() === 'anruf') render(); else location.hash = '#/anruf'; copyQuiet(A.byId[ids[0]]);
};
CMDS.unshift(['✅ Heute fertig?', () => ACT.done160()]);
const min160 = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
const hintNow160 = (d = new Date()) => { const m = d.getHours() * 60 + d.getMinutes(); return on('cbHint') && m >= min160(A.settings.cbHintAt || '15:00') && m < min160(A.settings.feierabend || '18:00'); };
setInterval(() => { // einmal am Tag, nur bei offener App
  if (!A.S || !hintNow160() || LOC.cb160 === todayKey()) return; const n = miss160().length; if (!n) return;
  LOC.cb160 = todayKey(); saveLOC(); const t = `🔔 Heute noch nicht angerufen: ${n160(n, 'Rückruf', 'Rückrufe')}`; toast(t);
  try { if (window.Notification && Notification.permission === 'granted') new Notification(t, { body: 'Die Liste steht unter „Heute“.' }); } catch {}
  if (route() === 'heute' && !A.lead && !$('#dlg').className) render();
}, 20000);

const _viewHeute160 = viewHeute;
viewHeute = function () {
  let h = _viewHeute160();
  if (on('doneToday')) h = h.replace('<a class="btn big" href="#/anruf">', '<button class="btn o" data-act="done160">✅ Heute fertig?</button> <a class="btn big" href="#/anruf">');
  if (on('goal3') && on('bilanz')) h = h.replace(/<div class="bilanz">📊 Heute: <b>\d+<\/b> Anrufe · <b>\d+<\/b> erreicht · <b>\d+<\/b> Termine(<span class="sep">·<\/span>)?/, (m, s) => goalBars160() + (s ? '<div class="bilanz">' : '<div class="bilanz" hidden>'));
  if (hintNow160() && !V.kompakt) { const n = miss160().length; if (n) h = insAfter(h, '<div class="kpis">', `<div class="banner v160hint">🔔 Heute noch nicht angerufen: <b>${n160(n, 'Rückruf', 'Rückrufe')}</b> <button class="btn sm" data-act="runCb160">📞 Jetzt anrufen</button></div>`); }
  return h;
};

/* ---------- Anzeige nach jedem Aufbau ---------- */
const mailBtn160 = (l) => `<button class="btn o v160mail" data-act="copy" data-v="${esc(l.email)}" title="E-Mail kopieren">📋 <span>${esc(l.email)}</span></button>`;
function tidy160() {
  const v = $('#view'), r = route(); if (!v || !A.S) return;
  if (r === 'heute' && on('bigCall')) for (const a of $$('.row.lead > .acts > a[data-act="called"]', v)) {
    const l = A.byId[a.dataset.id], row = a.closest('.row'); if (!l || row.querySelector('[data-act="draft"]')) continue;
    row.classList.add('v160big'); if (l.waNum) a.insertAdjacentHTML('afterend', `<button class="ib v160wa" data-act="draft" data-id="${l.id}" data-ch="wa" title="WhatsApp schreiben">💬 WhatsApp</button>`);
  }
  if (r !== 'anruf') return;
  const l = A.byId[curId()], sub = $('.head .sub', v);
  if (V160.lead !== (l && l.id)) { V160.lead = l && l.id; V160.grp = 'Mailbox'; V160.last = ''; }
  if (on('goal3')) { const g = $('.goalbar', v); if (g) g.outerHTML = goalBars160(); }
  if (on('progress')) {
    const p = progress160(), head = $('.head', v);
    if (sub && sub.firstChild) sub.firstChild.data = sub.firstChild.data.replace(/^Lead \d+ von \d+/, `${p.done} von ${p.all} geschafft, ${p.hit} erreicht`);
    if (head && l && p.all) head.insertAdjacentHTML('afterend', `<div class="v160prog" role="img" aria-label="${p.done} von ${p.all} geschafft">${bar(p.done, p.all)}</div>`);
  }
  if (!l) return;
  const ta = $('#callnote', v), qn = ta && [...ta.parentElement.children].filter((e) => e.classList.contains('qn') && e.querySelector('[data-act="qn"]'));
  if (on('resNotes') && qn && qn.length) { qn[0].insertAdjacentHTML('beforebegin', `<div id="v160notes">${notesBox160()}</div>`); qn.forEach((e) => e.remove()); mark160(); }
  if (on('cbTap') && ta) ($('#v160notes', v) || (qn && qn.at(-1)) || ta).insertAdjacentHTML('afterend', `<div class="v160cb"><h4>🔁 Rückruf um</h4><div class="qn">${cbTimes160().map(([t, d]) => `<button class="chip" data-act="cb160" data-at="${+d}">${t}</button>`).join('')}</div><p class="muted">Ein Tipp trägt „Später anrufen“ ein, setzt die Wiedervorlage in Trello und geht zum nächsten Lead.</p></div>`);
  const bp = $('.bigphone', v); if (bp && l.email && on('mailCopy')) bp.insertAdjacentHTML('beforeend', mailBtn160(l));
}
const _render160 = render;
render = function () { _render160(); try { tidy160(); } catch (e) { console.warn('v160', e); } };
const _renderLead160 = renderLead;
renderLead = function () {
  _renderLead160(); const l = A.byId[A.lead], box = $('#sheet .sh-acts'); if (!l || !box || !l.email || !on('mailCopy')) return;
  const p = $('.phone', box); if (p) p.insertAdjacentHTML('afterend', mailBtn160(l).replace('v160mail', 'v160mail v153big')); else box.insertAdjacentHTML('afterbegin', mailBtn160(l).replace('v160mail', 'v160mail v153big'));
};

/* ---------- Suche mit Vorschlägen ---------- */
const _openLead160 = openLead;
openLead = function (id) { if (A.byId[id]) { LOC.open160 = [id, ...(LOC.open160 || []).filter((x) => x !== id)].slice(0, 8); saveLOC(); } return _openLead160(id); };
const fold160 = (s) => String(s || '').toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function dist160(a, b, max) { // Tippfehler-Abstand (vertauschte Nachbarn zählen als einer), bricht früh ab
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let pp = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1);
    }
    if (Math.min(...c) > max && Math.min(...p) > max) return max + 1;
    pp = p; p = c;
  }
  return p[b.length];
}
function near160(q) { // „Muler“ findet Müller
  const w = fold160(q).split(/\s+/).filter((x) => x.length >= 3); if (!w.length || /\d/.test(q)) return [];
  const score = (l) => { const parts = fold160(l.name).split(/[\s.-]+/).filter((x) => x.length >= 3); let s = 0; for (const x of w) { const max = x.length >= 6 ? 2 : 1, d = Math.min(9, ...parts.map((p) => (p.startsWith(x) ? 0 : dist160(x, p, max)))); if (d > max) return 9; s += d; } return s; };
  return A.leads.map((l) => [score(l), l]).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0]).slice(0, 5).map(([, l]) => l);
}
function ins160(q) {
  const f = fold160(q), c = {}; for (const l of A.leads) if (l.insurer && !closedStage(l)) c[l.insurer] = (c[l.insurer] || 0) + 1;
  return Object.entries(c).filter(([n]) => !f || fold160(n).split(/[\s-]+/).some((x) => x.startsWith(f)) || fold160(n).startsWith(f)).sort((a, b) => b[1] - a[1]);
}
ACT.ins160 = (d) => { closeDlg(); Object.assign(A.f, { q: '', list: '', stage: '', prem: '', amp: '', never: false, hot: false, tag15: '', ins: d.n }); if (route() === 'leads') render(); else location.hash = '#/leads'; };
function suggest160() {
  const box = $('#sres'), i = $('#sq'); if (!box || !i || box.querySelector('.s160')) return;
  const q = i.value.trim(), ins = /\d/.test(q) ? [] : ins160(q).slice(0, 3);
  const chips = ins.length ? `<div class="qn">${ins.map(([n, c]) => `<button class="chip" data-act="ins160" data-n="${esc(n)}">🏢 ${esc(n)} <small>${n160(c, 'Lead', 'Leads')}</small></button>`).join('')}</div>` : '';
  const row = (l) => leadRow(l, l.listName, { noDl: true });
  if (!q) { const rec = (LOC.open160 || []).map((id) => A.byId[id]).filter(Boolean).slice(0, 5); box.insertAdjacentHTML('afterbegin', `<div class="s160">${chips}${rec.length ? `<h4>🕘 Zuletzt geöffnet</h4>${rec.map(row).join('')}` : ''}<h4>Befehle</h4></div>`); return; }
  let near = ''; if (q.length >= 3 && !A.leads.some((l) => leadHit(l, q.toLowerCase()))) { const N = near160(q); if (N.length) near = `<h4>Kein genauer Treffer. Meintest du:</h4>${N.map(row).join('')}`; const no = box.querySelector(':scope > p.muted'); if (N.length && no && /Nichts gefunden/.test(no.textContent)) no.remove(); }
  box.insertAdjacentHTML('beforeend', `<div class="s160">${near}</div>`); if (chips) box.insertAdjacentHTML('afterbegin', chips);
}
const _searchDialog160 = searchDialog;
searchDialog = function () {
  _searchDialog160(); if (!on('suggest') || !on('palette')) return;
  const box = $('#sres'); if (!box) return; suggest160(); new MutationObserver(suggest160).observe(box, { childList: true }); // die Suche baut die Liste neu auf, auch wenn andere Boards nachladen
  const i = $('#sq'); i.addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; const f = i.value.trim() ? box.querySelector('[data-act]:not(.chip)') : null; if (f) { e.preventDefault(); e.stopImmediatePropagation(); f.click(); } }, true);
};

/* ---------- Einstellungen ---------- */
const _viewSettings160 = viewSettings;
viewSettings = function () {
  const s = A.settings;
  return _viewSettings160() + `<div class="cols">${card('⚡ Schneller telefonieren', `<div class="frm"><label>Tagesziel „Erreicht“ (0 = automatisch)<input data-set="goalReachDay" type="number" min="0" value="${esc(s.goalReachDay || 0)}"></label><label>Erinnerung an offene Rückrufe ab<input data-set="cbHintAt" type="time" value="${esc(s.cbHintAt || '15:00')}"></label></div>
    <label>Notiz-Bausteine (eine Zeile je Ergebnis, Texte mit | trennen)<textarea data-set="notes160" rows="9">${esc(s.notes160 || NOTES160)}</textarea></label><p class="muted">Feld leeren setzt die Vorschläge zurück.</p>`)}</div>`;
};
