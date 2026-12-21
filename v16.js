/* Lead-Cockpit für Trello · Version 1.6: Claude als Agent
 * Brücke über Trello-Kommentare:
 *   „🤖 Claude-Auftrag: <Art>“            schreibst du hier per Knopf an die Karte.
 *   „🤖 Claude-Entwurf: <Art>“            schreibt Claude: „Betreff: …“, Leerzeile, Text, optional „WhatsApp:“ + Kurztext.
 *   „🤖 Claude-Vorschlag: Wiedervorlage JJJJ-MM-TT“  schreibt Claude nach einer Gesprächsnotiz.
 *   „🤖 Claude-erledigt: …“               schreibst du per Knopf (übernommen, verworfen, Wiedervorlage gesetzt).
 * Claude sendet nie selbst. Gesendet wird nur, wenn du den Entwurf in deinem Mailprogramm oder WhatsApp abschickst.
 */
'use strict';

feat('claude', '🤖 Claude als Agent: Aufträge, Entwürfe und Status in der Lead-Akte', 'Claude');

const CL = {
  AUF: '🤖 Claude-Auftrag:', ENT: '🤖 Claude-Entwurf:', ERL: '🤖 Claude-erledigt:', VOR: '🤖 Claude-Vorschlag: Wiedervorlage',
  ARTEN: [['mail', '✉️ Mail vorbereiten'], ['nachfassen', '🔁 Nachfassen'], ['antwort', '↩️ Antwort entwerfen'], ['schreiben', '📄 Schreiben auswerten'], ['notiz', '📝 Gesprächsnotiz']],
  MAILARTEN: ['mail', 'nachfassen', 'antwort'],
};
const clHas = (c, p) => String(c.text || '').startsWith(p);
const clNoContact = (l) => ((l.card && l.card.labels) || []).some((x) => /nicht kontaktieren/i.test(x.name || ''));
const clLabel = (k) => ((CL.ARTEN.find(([x]) => x === k) || [])[1] || k).replace(/^\S+\s/, '');

/* Status aus den Kommentaren (l.comments ist neueste zuerst) */
function clState(l) {
  const cs = l.comments || [];
  const sent = cs.find((c) => /per Strato gesendet/i.test(c.text));
  const reply = cs.find((c) => /Antwort per Mail erhalten/i.test(c.text));
  const bounce = cs.find((c) => /nicht zugestellt|unzustellbar/i.test(c.text));
  const lastAuf = cs.find((c) => clHas(c, CL.AUF));
  const lastEnt = cs.find((c) => clHas(c, CL.ENT));
  const lastErl = cs.find((c) => clHas(c, CL.ERL));
  const lastVor = cs.find((c) => clHas(c, CL.VOR));
  const vorDone = cs.find((c) => clHas(c, CL.ERL) && /Wiedervorlage/.test(c.text) && lastVor && c.date >= lastVor.date);
  const open = lastAuf && (!lastEnt || lastEnt.date < lastAuf.date) && (!lastErl || lastErl.date < lastAuf.date) ? lastAuf : null;
  const draft = lastEnt && !cs.some((c) => clHas(c, CL.ERL) && !/Wiedervorlage/.test(c.text) && c.date >= lastEnt.date) ? lastEnt : null;
  const m = lastVor && lastVor.text.match(/(\d{4}-\d\d-\d\d)/);
  return { sent, reply, bounce: bounce && (!sent || bounce.date >= sent.date) ? bounce : null, open, draft, stop: clNoContact(l), wv: m && !vorDone ? { date: m[1], c: lastVor } : null };
}

/* Entwurf zerlegen: erste Zeile = Art, „Betreff: …“, Text, optional Block „WhatsApp:“ */
function clParse(c) {
  const lines = String(c.text || '').split('\n');
  const art = lines.shift().slice(CL.ENT.length).trim();
  let subject = '', note = '';
  if (lines.length && /^Hinweis:/i.test(lines[0])) note = lines.shift().replace(/^Hinweis:\s*/i, '').trim();
  if (lines.length && /^Betreff:/i.test(lines[0])) subject = lines.shift().replace(/^Betreff:\s*/i, '').trim();
  const rest = lines.join('\n');
  const i = rest.search(/^WhatsApp:\s*$/im);
  const body = (i < 0 ? rest : rest.slice(0, i)).trim();
  const wa = i < 0 ? '' : rest.slice(i).replace(/^WhatsApp:\s*\n?/i, '').trim();
  return { art, subject, body, wa, note };
}

function clBadges(st) {
  const b = [];
  if (st.stop) b.push('<span class="tag r">⛔ Nicht kontaktieren</span>');
  if (st.bounce) b.push(`<span class="tag r">⚠️ Nicht zugestellt ${fmtD(st.bounce.date)}</span>`);
  if (st.sent) b.push(`<span class="tag">📤 Mail ${fmtD(st.sent.date)}</span>`);
  if (st.reply) b.push(`<span class="tag g">↩️ Antwort ${fmtD(st.reply.date)}</span>`);
  if (st.open) b.push('<span class="tag a">⏳ Auftrag bei Claude</span>');
  if (st.draft) b.push('<span class="tag g">🤖 Entwurf bereit</span>');
  if (st.wv) b.push('<span class="tag a">📅 Wiedervorlage-Vorschlag</span>');
  return b.join(' ');
}

const clSpeech = () => window.SpeechRecognition || window.webkitSpeechRecognition;

function clBox(l) {
  const st = clState(l);
  let h = `<section class="card v16cl"><h3>🤖 Claude</h3><div class="v16badges">${clBadges(st) || '<span class="muted">Noch nichts von Claude.</span>'}</div>`;
  if (st.wv) h += `<div class="banner v16wv">📅 Claude schlägt eine Wiedervorlage am <b>${fmtD(new Date(st.wv.date + 'T09:00'))}</b> vor. <button class="btn sm" data-act="clWv" data-id="${l.id}" data-date="${st.wv.date}">Übernehmen</button> <button class="btn sm o" data-act="clWvNo" data-id="${l.id}">Ablehnen</button></div>`;
  if (st.draft) {
    const d = clParse(st.draft);
    const prev = typeof sentMsgs === 'function' ? sentMsgs(l).filter((c) => c.mine && Date.now() - c.date < 14 * DAY) : [];
    const warn = prev.length && on('dupSend') ? `<div class="banner warn">⚠️ An ${esc(l.first || l.name)} ging schon am ${fmtD(prev[0].date)} eine Nachricht. Bitte prüfen, ob noch eine sinnvoll ist.</div>` : '';
    const time = typeof sendTimeHtml === 'function' ? sendTimeHtml() : '';
    h += `<div class="v16draft"><small>Entwurf (${esc(d.art)}) · ${fmtDT(st.draft.date)}</small>${warn}${d.note ? `<div class="banner warn">⚠️ ${esc(d.note)}</div>` : ''}${d.subject ? `<p><b>Betreff:</b> ${esc(d.subject)}</p>` : ''}<pre>${esc(d.body)}</pre>
      ${d.wa ? `<details><summary>💬 WhatsApp-Version</summary><pre>${esc(d.wa)}</pre></details>` : ''}
      <div class="row-btns wrap"><button class="btn sm" data-act="clCopy" data-id="${l.id}">📋 Text kopieren</button>${l.email && !st.stop ? `<button class="btn sm o" data-act="clMail" data-id="${l.id}">✉️ In Mailprogramm öffnen</button>` : ''}${d.wa && l.waNum && !st.stop ? `<button class="btn sm o" data-act="clWa" data-id="${l.id}">💬 WhatsApp</button>` : ''}<button class="btn sm o" data-act="clDone" data-id="${l.id}">✅ Übernommen</button><button class="btn sm o" data-act="clRedo" data-id="${l.id}">🔄 Neu entwerfen</button></div>
      ${time ? `<p class="small">${time}</p>` : ''}<p class="muted small">Claude sendet nicht. Prüfe den Text und sende ihn selbst über dein Strato-Konto.</p></div>`;
  }
  if (st.open) h += `<p class="muted small">Auftrag „${esc(st.open.text.split('\n')[0].slice(CL.AUF.length).trim())}“ vom ${fmtDT(st.open.date)} wartet. Claude arbeitet Aufträge werktags stündlich ab.</p>`;
  if (st.stop) h += '<p class="muted small">Dieser Lead hat das Etikett „Nicht kontaktieren“. Mail-Aufträge sind gesperrt, Gesprächsnotizen und Auswertungen gehen weiter.</p>';
  h += `<div class="v16in"><textarea id="v16hint" rows="2" placeholder="Hinweis oder Stichworte für Claude (bei Gesprächsnotiz: was besprochen wurde)"></textarea>${clSpeech() ? `<button class="btn sm o" data-act="clMic" title="Diktieren">🎤</button>` : ''}</div>
    <div class="row-btns wrap">${CL.ARTEN.map(([k, t]) => `<button class="btn sm o" data-act="clOrder" data-id="${l.id}" data-art="${k}" ${st.stop && CL.MAILARTEN.includes(k) ? 'disabled' : ''}>${t}</button>`).join('')}</div>
    <p class="muted small">„Schreiben auswerten“: zuerst das Erhöhungsschreiben unter Dokumente hochladen.</p></section>`;
  return h;
}

const _renderLead16 = renderLead;
renderLead = function () {
  _renderLead16();
  if (!on('claude')) return;
  const l = A.byId[A.lead]; const sh = $('#sheet .sheet'); if (!l || !sh) return;
  const at = $('.v15ins', sh) || $('.sh-acts', sh);
  if (at) at.insertAdjacentHTML('afterend', clBox(l));
};

let clRec = null;
Object.assign(ACT, {
  async clOrder(d) {
    const l = A.byId[d.id]; if (!l) return;
    const hint = (($('#v16hint') || {}).value || '').trim();
    if (d.art === 'notiz' && !hint) return toast('Bitte zuerst Stichworte zum Gespräch eintragen oder diktieren.', true);
    if (CL.MAILARTEN.includes(d.art) && clNoContact(l)) return toast('Lead hat „Nicht kontaktieren“.', true);
    if (d.art === 'schreiben' && !(l.attachments || []).length) return toast('Bitte zuerst das Schreiben unter Dokumente hochladen.', true);
    if (CL.MAILARTEN.includes(d.art) && !l.email) toast('Hinweis: Auf der Karte steht keine Mailadresse.', true);
    await addNote(l, `${CL.AUF} ${clLabel(d.art)}${hint ? '\n' + hint : ''}`);
    toast('Auftrag an Claude gespeichert');
  },
  async clCopy(d) { const l = A.byId[d.id]; const st = l && clState(l); if (!st || !st.draft) return; const p = clParse(st.draft); await copy((p.subject ? 'Betreff: ' + p.subject + '\n\n' : '') + p.body, 'Entwurf'); },
  clMail(d) {
    const l = A.byId[d.id]; const st = l && clState(l); if (!st || !st.draft || !l.email) return;
    const p = clParse(st.draft);
    location.href = `mailto:${encodeURIComponent(l.email)}?subject=${encodeURIComponent(p.subject)}&body=${encodeURIComponent(p.body)}`;
  },
  clWa(d) { const l = A.byId[d.id]; const st = l && clState(l); if (!st || !st.draft || !l.waNum) return; window.open(waLink(l.waNum, clParse(st.draft).wa), '_blank'); },
  async clDone(d) { const l = A.byId[d.id]; if (l) { await addNote(l, `${CL.ERL} Entwurf übernommen`); toast('Als übernommen markiert'); } },
  async clRedo(d) {
    const l = A.byId[d.id]; const st = l && clState(l); if (!st || !st.draft) return;
    const hint = (($('#v16hint') || {}).value || '').trim();
    await addNote(l, `${CL.ERL} Entwurf verworfen`);
    await addNote(l, `${CL.AUF} ${clParse(st.draft).art || 'Mail vorbereiten'}${hint ? '\n' + hint : ''}`);
    toast('Neuer Auftrag an Claude gespeichert');
  },
  async clWv(d) {
    const l = A.byId[d.id]; if (!l || !/^\d{4}-\d\d-\d\d$/.test(d.date)) return;
    await write({ t: 'due', card: l.id, due: new Date(d.date + 'T09:00').toISOString(), complete: false }, { t: 'comment', card: l.id, text: `${CL.ERL} Wiedervorlage ${d.date} gesetzt` });
    toast('Wiedervorlage gesetzt');
  },
  async clWvNo(d) { const l = A.byId[d.id]; if (l) { await addNote(l, `${CL.ERL} Wiedervorlage abgelehnt`); toast('Vorschlag abgelehnt'); } },
  clMic(d, el) {
    const SR = clSpeech(); if (!SR) return toast('Diktieren wird auf diesem Gerät nicht unterstützt.', true);
    if (clRec) { clRec.stop(); return; }
    const ta = $('#v16hint'); if (!ta) return;
    const r = new SR(); r.lang = 'de-DE'; r.interimResults = false; r.continuous = true; clRec = r;
    el.textContent = '⏹️'; toast('Sprich jetzt, zum Beenden ⏹️ tippen');
    r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) ta.value = (ta.value ? ta.value.trimEnd() + ' ' : '') + e.results[i][0].transcript.trim(); };
    r.onerror = (e) => toast('Diktieren: ' + (e.error === 'not-allowed' ? 'Mikrofon nicht erlaubt' : e.error), true);
    r.onend = () => { clRec = null; const b = $('[data-act="clMic"]'); if (b) b.textContent = '🎤'; };
    r.start();
  },
});

/* Heute: Karte mit fertigen Entwürfen, Vorschlägen und offenen Aufträgen */
const _viewHeute16 = viewHeute;
viewHeute = function () {
  const h = _viewHeute16(); if (!on('claude')) return h;
  const ready = [], wv = [], wait = [], bad = [];
  for (const l of A.leads) { const st = clState(l); if (st.bounce) bad.push(l); if (st.draft) ready.push(l); else if (st.open) wait.push(l); if (st.wv) wv.push([l, st.wv.date]); }
  if (!ready.length && !wait.length && !wv.length && !bad.length) return h;
  const add = card(`🤖 Claude: ${ready.length} Entwürfe bereit${wv.length ? `, ${wv.length} Vorschläge` : ''}${wait.length ? `, ${wait.length} in Arbeit` : ''}`,
    bad.map((l) => leadRow(l, 'Mail nicht zugestellt', { noPhone: true, tag: 'prüfen', tagc: 'r' })).join('') +
    ready.map((l) => leadRow(l, 'Entwurf: ' + clParse(clState(l).draft).art, { noPhone: true, tag: 'bereit', tagc: 'g' })).join('') +
    wv.map(([l, dt]) => leadRow(l, 'Wiedervorlage vorgeschlagen: ' + fmtD(new Date(dt + 'T09:00')), { noPhone: true, tag: 'Vorschlag', tagc: 'a' })).join('') +
    wait.map((l) => leadRow(l, 'wartet seit ' + fmtDT(clState(l).open.date), { noPhone: true, tag: 'in Arbeit', tagc: 'a' })).join(''));
  return h.includes('<div class="kpis">') ? insAfter(h, '<div class="kpis">', add) : add + h;
};

/* ---------- Aktion 2027: Leads markieren und gesammelt senden ----------
 * Häkchen je Lead in „Aktion 2027“. Mit den Markierten:
 *   🏷️ „Für Claude zum Versand markieren“: setzt das Trello-Etikett „Aktion 2027 senden“. Claude zeigt dir im Chat
 *      („Markierte senden“) die Liste, sendet nach deinem Ja über Strato und nimmt das Etikett danach wieder ab.
 *   ▶ „Markierte der Reihe nach“: wie „Mails der Reihe nach“, aber nur mit den Markierten, über dein Mailprogramm.
 * Leads mit „Nicht kontaktieren“ lassen sich nicht markieren. */
const SEL = { ids: new Set(), only: false };
const SEND_LABEL = 'Aktion 2027 senden';
const sendLabel = () => (A.S.labels || []).find((x) => (x.name || '').trim().toLowerCase() === SEND_LABEL.toLowerCase());
const hasSend = (l) => { const lb = sendLabel(); return !!(lb && (l.card.idLabels || []).includes(lb.id)); };

const _aktionLeads16 = aktionLeads;
aktionLeads = function () { const r = _aktionLeads16(); return SEL.only ? r.filter((x) => SEL.ids.has(x.l.id)) : r; };
const _akNext16 = akNext;
akNext = function () { _akNext16(); if (!A.akRun) { SEL.only = false; } };

const _viewAktion16 = viewAktion;
viewAktion = function () {
  let h = _viewAktion16();
  for (const id of [...SEL.ids]) { const l = A.byId[id]; if (!l || clNoContact(l)) SEL.ids.delete(id); }
  h = h.replace(/<div class="row lead ak-(\w+)" data-act="open" data-id="([^"]+)">/g, (m, st, id) => {
    const l = A.byId[id]; const stop = l && clNoContact(l);
    return `${m}<input type="checkbox" class="v16sel" data-act="akSel" data-id="${id}" ${SEL.ids.has(id) ? 'checked' : ''} ${stop ? 'disabled title="Nicht kontaktieren"' : 'title="Markieren"'}>${l && hasSend(l) ? '<span class="tag a v16q">🏷️ zum Versand</span>' : ''}`;
  });
  const n = SEL.ids.size, marked = A.leads.filter(hasSend).length;
  const bar = `<div class="card v16bar"><div class="row-btns wrap"><b>${n} markiert</b>
    <button class="btn sm o" data-act="akSelAll">Alle sichtbaren offenen markieren</button><button class="btn sm o" data-act="akSelNone" ${n ? '' : 'disabled'}>Auswahl leeren</button>
    <button class="btn sm" data-act="akSelClaude" ${n ? '' : 'disabled'}>🏷️ Für Claude zum Versand markieren</button>
    <button class="btn sm o" data-act="akSelSeries" ${n ? '' : 'disabled'}>▶ Markierte der Reihe nach (Mailprogramm)</button></div>
    <p class="muted small">${marked ? `${marked} Leads tragen schon das Etikett „${SEND_LABEL}“ · <a href="#" data-act="akSelClear">Etikett bei allen entfernen</a> · ` : ''}Versand durch Claude: im Chat „Markierte senden“ schreiben. Claude zeigt dir die Liste und sendet erst nach deinem Ja.</p></div>`;
  return h.includes('<section class="card list">') ? insAfter(h, '<section class="card list">', bar) : h + bar;
};

Object.assign(ACT, {
  akSel(d, el) { if (el.checked) SEL.ids.add(d.id); else SEL.ids.delete(d.id); render(); },
  akSelAll() { for (const x of aktionLeads()) if (x.st === 'offen' && x.l.email && !clNoContact(x.l)) SEL.ids.add(x.l.id); render(); },
  akSelNone() { SEL.ids.clear(); render(); },
  async akSelClaude() {
    const lb = sendLabel(); if (!lb) return toast(`Etikett „${SEND_LABEL}“ fehlt im Board. Bitte in Trello anlegen.`, true);
    const ls = [...SEL.ids].map((id) => A.byId[id]).filter((l) => l && l.email && !clNoContact(l) && !hasSend(l));
    if (!ls.length) return toast('Keine neuen Leads mit Mailadresse in der Auswahl.', true);
    await write(...ls.map((l) => ({ t: 'label', card: l.id, label: lb.id, on: true })));
    SEL.ids.clear(); render();
    toast(`${ls.length} Leads für den Versand markiert. Im Chat „Markierte senden“ schreiben.`);
  },
  async akSelClear() {
    const lb = sendLabel(); if (!lb) return;
    const ls = A.leads.filter(hasSend); if (!ls.length) return;
    if (!confirm(`Etikett „${SEND_LABEL}“ bei ${ls.length} Leads entfernen?`)) return;
    await write(...ls.map((l) => ({ t: 'label', card: l.id, label: lb.id, on: false })));
    toast('Etikett entfernt');
  },
  akSelSeries() { if (!SEL.ids.size) return; SEL.only = true; V15.akCh = 'mail'; A.akRun = true; akNext(); },
});
