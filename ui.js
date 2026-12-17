/* Lead-Cockpit · Einrichtung, Einstellungen, Dialoge, Bedienung */
'use strict';
function viewSetup() {
  const key = Trello.key;
  return `<div class="setup card"><div class="logo big">L</div><h1>Lead-Cockpit</h1><p class="sub">Deine Trello-Leads auf Handy und Mac. Einmal einrichten, dann bleibt die App verbunden.</p>
  <ol class="steps">
    <li class="${key ? 'done' : ''}"><b>Trello-API-Schlüssel</b><p>Öffne <a href="https://trello.com/power-ups/admin" target="_blank" rel="noopener">trello.com/power-ups/admin</a>, lege eine Integration an (Name „Lead-Cockpit“) und kopiere den <i>API-Schlüssel</i>. Bei „Erlaubte Ursprünge“ trägst du diese Adresse ein: <code>${esc(location.origin)}</code></p>
      <div class="inl"><input id="s-key" placeholder="API-Schlüssel einfügen" value="${esc(key)}"><button class="btn" data-act="saveKey">Speichern</button></div></li>
    <li><b>Mit Trello verbinden</b><p>Trello fragt einmal, ob Lead-Cockpit dein Board lesen und schreiben darf.</p>
      <button class="btn big" data-act="trelloLogin" ${key ? '' : 'disabled'}>Mit Trello verbinden</button>
      <details><summary>Klappt die Weiterleitung nicht?</summary><p>Öffne <a href="${key ? esc(Trello.authUrl(key, '')) : '#'}" target="_blank" rel="noopener">diesen Link</a>, erlaube den Zugriff und füge das angezeigte Token hier ein:</p><div class="inl"><input id="s-tok" placeholder="Token"><button class="btn o" data-act="saveTok">Übernehmen</button></div></details></li>
  </ol></div>`;
}
function viewPickBoard() {
  if (!A.boards) { Trello.boards().then((b) => { A.boards = b; render(); }).catch((e) => { A.err = e.message; A.boards = []; render(); }); return `<div class="empty"><div class="spin"></div><p>Lade deine Trello-Boards …</p></div>`; }
  return `<div class="setup card"><h1>Welches Board?</h1><p class="sub">Wähle das Trello-Board mit deinen Leads. Du kannst es später unter Einstellungen ändern.</p>${A.err ? `<div class="banner bad">${esc(A.err)}</div>` : ''}
  ${A.boards.map((b) => `<button class="btn o wide" data-act="pickBoard" data-id="${esc(b.shortLink)}">${esc(b.name)}</button>`).join('')}</div>`;
}
function viewSettings() {
  const s = A.settings;
  const lists = A.S.lists;
  const inp = (k, label, type = 'text', extra = '') => `<label>${label}<input data-set="${k}" type="${type}" value="${esc(s[k])}" ${extra}></label>`;
  return `<div class="head"><div><h1>Einstellungen</h1><p class="sub">Version ${VERSION} · Einstellungen werden in Trello gesichert und auf allen Geräten übernommen.</p></div></div>
  <div class="cols">
  ${card('🔗 Verbindungen', `<div class="conn"><span class="av" style="background:#0c66e4">T</span><div class="t"><b>Trello: ${esc(A.S.me.fullName)}</b><span>Board „${esc(A.S.board.name)}“</span></div><button class="btn sm o" data-act="trelloLogout">Trennen</button></div>
    <label>Board<select data-act="board">${(A.boards || [{ shortLink: A.S.board.shortLink, name: A.S.board.name }]).map((b) => `<option value="${b.shortLink}"${b.shortLink === s.boardId ? ' selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label>${A.boards ? '' : '<button class="lnk" data-act="loadBoards">andere Boards laden</button>'}
    <hr><div class="conn"><span class="av" style="background:#ea4335">G</span><div class="t"><b>Google Kalender & Drive</b><span>${Google.connected() ? 'verbunden' : Google.everConnected() ? 'Anmeldung abgelaufen' : 'nicht verbunden'}</span></div>${Google.connected() ? '<button class="btn sm o" data-act="gdisconnect">Trennen</button>' : `<button class="btn sm" data-act="gconnect" ${s.googleClientId ? '' : 'disabled'}>Verbinden</button>`}</div>
    ${inp('googleClientId', 'Google OAuth Client-ID (siehe Anleitung)')}${inp('calendarId', 'Kalender (primary = Hauptkalender)')}
    <p class="muted">Weiterleitungs-URI für Google: <code>${esc(Google.redirectUri())}</code></p>`)}
  ${card('👤 Profil & Mails', `${inp('name', 'Dein Name')}${inp('signature', 'Absender in Mails (z. B. Name, Firma, Telefon)')}${inp('phone', 'Deine Telefonnummer')}${inp('bookingLink', 'Dein Buchungslink (für Kunden)', 'url', 'placeholder="https://..."')}
    <label class="chk"><input type="checkbox" data-setb="autoCopy" ${s.autoCopy !== false ? 'checked' : ''}> Nummer beim Öffnen eines Leads sofort kopieren</label>`)}
  </div><div class="cols">
  ${card('🎯 Ziele & Zeiten', `<div class="frm">${inp('goalCallsDay', 'Anrufe pro Tag', 'number')}${inp('goalTermineWeek', 'Termine pro Woche', 'number')}${inp('workStart', 'Arbeitsbeginn', 'time')}${inp('workEnd', 'Arbeitsende', 'time')}${inp('slotMin', 'Zeitraster (Min.)', 'number')}${inp('terminLen', 'Termindauer (Min.)', 'number')}${inp('feierabend', 'Feierabend-Abfrage ab', 'time')}${inp('commission', 'Provision je Abschluss (€)', 'number')}${inp('quote', 'Abschlussquote % (0 = automatisch)', 'number')}</div>
    <label class="chk"><input type="checkbox" data-setb="autoNext" ${s.autoNext ? 'checked' : ''}> Bei Mailbox/nicht erreicht automatisch Wiedervorlage am nächsten Werktag</label>
    <p class="muted">Nachfass-Reihe: Tag ${s.nfPlan[0][0]} WhatsApp, Tag ${s.nfPlan[1][0]} Mail, Tag ${s.nfPlan[2][0]} erneut anrufen.</p>`)}
  ${card('🎨 Darstellung', `<label>Design<select data-set="theme">${[['auto', 'wie Gerät'], ['light', 'hell'], ['dark', 'dunkel']].map(([v, n]) => `<option value="${v}"${s.theme === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label class="chk"><input type="checkbox" data-setb="big" ${s.big ? 'checked' : ''}> Große Schrift</label>`)}
  </div>
  ${card('🗂️ Listen', `<p class="muted">Welche Trello-Liste welche Stufe ist. Ausgeblendete Listen erscheinen nicht in der App.</p><div class="scroll"><table class="tbl"><tr><th>Liste</th><th>Stufe</th><th>anzeigen</th></tr>${lists.map((x) => `<tr><td>${esc(x.name)}</td><td><select data-act="stage" data-list="${x.id}">${STAGES.map(([k, n]) => `<option value="${k}"${(s.stageOf[x.id] || guessStage(x.name)) === k ? ' selected' : ''}>${n}</option>`).join('')}</select></td><td><input type="checkbox" data-act="showList" data-list="${x.id}" ${s.hiddenLists.includes(x.id) ? '' : 'checked'}></td></tr>`).join('')}</table></div>`)}
  ${card('💾 Daten', `<div class="row-btns wrap"><button class="btn o" data-act="cleanup">🧹 Kartentitel aufräumen</button><button class="btn o" data-act="import">➕ Leads einfügen</button><button class="btn o" data-act="csv">⬇️ CSV herunterladen</button><button class="btn o" data-act="drive" ${Google.connected() ? '' : 'disabled'}>☁️ Backup in Google Drive</button><button class="btn o" data-act="fullsync">🔄 Alles neu laden</button></div>
    <label class="chk"><input type="checkbox" data-setb="driveAuto" ${s.driveAuto ? 'checked' : ''}> Täglich automatisch in Google Drive sichern${localStorage.getItem('lc.lastDrive') ? ' (zuletzt ' + rel(new Date(+localStorage.getItem('lc.lastDrive'))) + ')' : ''}</label>`)}`;
}

/* ---------- Dialoge ---------- */
function dialog(html, cls = '') {
  const d = $('#dlg'); d.className = 'open ' + cls;
  d.innerHTML = `<div class="sheet-bg" data-act="closeDlg"></div><div class="modal">${html}</div>`;
  return d;
}
function closeDlg() { const d = $('#dlg'); d.className = ''; d.innerHTML = ''; A.dlgDone = null; }
async function terminDialog(l, wv, done) {
  A.dlgDone = done || null;
  const d = nextWorkday(); const today = startOfDay();
  const def = (wv ? d : (new Date().getHours() >= 16 ? d : today));
  const iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  dialog(`<h2>${wv ? '🔁 Wiedervorlage' : '📅 Termin'} · ${esc(l.name)}</h2>
    <p class="sub">${Google.connected() ? 'Freie Zeiten aus deinem Google Kalender' : 'Google Kalender nicht verbunden: wird nur in Trello gespeichert'}</p>
    ${wv ? `<div class="qn">${[['Morgen', 1], ['In 3 Tagen', 3], ['In 1 Woche', 7], ['In 2 Wochen', 14], ['In 1 Monat', 30]].map(([n, k]) => `<button class="chip" data-act="wvQuick" data-d="${k}">${n}</button>`).join('')}</div>` : ''}
    <div class="frm"><label>Tag<input type="date" id="td" value="${iso(def)}" min="${iso(today)}"></label><label>Uhrzeit<input type="time" id="tt" value="${wv ? String(bestCallHour()).padStart(2, '0') + ':00' : '10:00'}" step="${A.settings.slotMin * 60}"></label></div>
    <div id="slots" class="slots"></div><div id="conflict"></div>
    <label class="w">Notiz<input id="tn" placeholder="optional"></label>
    ${!wv && l.stage === 'lead' ? '<label class="chk"><input type="checkbox" id="tmove" checked> Karte in die Liste „Termin“ verschieben</label>' : ''}
    ${!wv && (l.waNum || l.email) ? '<label class="chk"><input type="checkbox" id="tconf" checked> Danach Terminbestätigung öffnen</label>' : ''}
    <div class="row-btns"><button class="btn o" data-act="closeDlg">Abbrechen</button><button class="btn" data-act="saveTermin" data-id="${l.id}" data-wv="${wv ? 1 : ''}">Speichern</button></div>`);
  $('#td').addEventListener('change', () => loadSlots(wv)); $('#tt').addEventListener('change', checkConflict);
  loadSlots(wv);
}
A.slotBusy = [];
async function loadSlots(wv) {
  const el = $('#slots'); if (!el) return;
  if (!Google.connected()) { el.innerHTML = Google.everConnected() ? '<button class="btn o sm" data-act="gconnect">Google neu verbinden</button>' : ''; return; }
  const day = new Date($('#td').value + 'T00:00'); el.innerHTML = '<span class="spin s"></span>';
  try {
    A.slotBusy = await Google.busy(day, new Date(day.getTime() + DAY), A.settings.calendarId);
    const sl = daySlots(day, A.slotBusy, { start: A.settings.workStart, end: A.settings.workEnd, step: A.settings.slotMin, len: wv ? 15 : A.settings.terminLen });
    el.innerHTML = sl.map((s) => `<button class="slot${s.busy ? ' busy' : ''}${s.past ? ' past' : ''}" data-act="slot" data-t="${fmtT(s.t)}" ${s.past ? 'disabled' : ''}><b>${fmtT(s.t)}</b><span>${s.busy ? 'belegt' : 'frei'}</span></button>`).join('') || '<p class="muted">Keine Zeiten an diesem Tag.</p>';
    checkConflict();
  } catch (e) { el.innerHTML = `<p class="muted">Kalender nicht lesbar: ${esc(e.message)}</p>`; }
}
function checkConflict() {
  const c = $('#conflict'); if (!c) return;
  const t = new Date($('#td').value + 'T' + $('#tt').value); const e = new Date(t.getTime() + A.settings.terminLen * 6e4);
  const hit = A.slotBusy.find((b) => b.s < e && b.e > t);
  const own = A.leads.filter((x) => x.due && !x.dueComplete && x.stage === 'termin' && Math.abs(x.due - t) < A.settings.terminLen * 6e4);
  c.innerHTML = hit ? `<div class="banner bad">⚠️ ${fmtT(t)} ist in deinem Google Kalender belegt (${fmtT(hit.s)} bis ${fmtT(hit.e)}).</div>` : own.length ? `<div class="banner warn">⚠️ Um diese Zeit hast du schon einen Termin mit ${esc(own[0].name)}.</div>` : '';
  $$('.slot').forEach((b) => b.classList.toggle('sel', b.dataset.t === $('#tt').value));
}
function draftDialog(l, tplId, ch) {
  const all = templates().filter((t) => (t.ch === 'wa' ? !!l.waNum : !!l.email));
  if (!all.length) return toast('Für diesen Lead gibt es keine passende Nummer oder E-Mail.', true);
  let t = all.find((x) => x.id === tplId) || all.find((x) => x.ch === (ch || 'mail')) || all[0];
  const pick = (t) => `<select id="dtpl">${all.map((x) => `<option value="${x.id}"${x.id === t.id ? ' selected' : ''}>${x.ch === 'wa' ? '💬' : '✉️'} ${esc(x.name)}</option>`).join('')}</select>`;
  const body = (t) => `<h2>${t.ch === 'wa' ? '💬 WhatsApp' : '✉️ E-Mail'} an ${esc(l.name)}</h2>${pick(t)}
    ${t.ch === 'mail' ? `<label class="w">An<input value="${esc(l.email)}" readonly></label><label class="w">Betreff<input id="dsub" value="${esc(fillTpl(t.subject, l, A.settings))}"></label>` : `<p class="sub">an ${esc(l.phone)}</p>`}
    <textarea id="dbody" rows="13">${esc(fillTpl(t.body, l, A.settings))}</textarea>
    <div class="row-btns"><button class="btn o" data-act="closeDlg">Abbrechen</button><button class="btn o" data-act="copyDraft">Kopieren</button><button class="btn" data-act="sendDraft" data-id="${l.id}" data-tpl="${t.id}">${t.ch === 'wa' ? 'In WhatsApp öffnen' : 'In Mail-App öffnen'}</button></div>`;
  dialog(body(t));
  $('#dlg').addEventListener('change', (e) => { if (e.target.id === 'dtpl') { t = all.find((x) => x.id === e.target.value); $('#dlg .modal').innerHTML = body(t); } });
}
function editDialog(l) {
  const f = [['title', 'Anrede (Herr/Frau)'], ['first', 'Vorname'], ['last', 'Nachname'], ['phone', 'Telefon'], ['phone2', 'Telefon 2'], ['email', 'E-Mail'], ['insurer', 'Gesellschaft'], ['tariff', 'Tarif'], ['premium', 'Beitrag'], ['deductible', 'Selbstbehalt'], ['job', 'Beruf'], ['birth', 'Geburtstag (JJJJ-MM-TT)'], ['zip', 'PLZ'], ['since', 'Versichert seit']];
  dialog(`<h2>Kundendaten bearbeiten</h2><p class="sub">Wird in Trello gespeichert (Titel und Beschreibung der Karte, der Original-Titel bleibt erhalten).</p><div class="frm">${f.map(([k, n]) => `<label>${n}<input data-ef="${k}" value="${esc(l[k] || '')}"></label>`).join('')}</div>
    <div class="row-btns"><button class="btn o" data-act="closeDlg">Abbrechen</button><button class="btn" data-act="saveEdit" data-id="${l.id}">Speichern</button></div>`);
}
function cleanupDialog() {
  const todo = A.leads.filter((l) => !l.cleaned && !String(l.card.id).includes('tmp'));
  const ex = todo.slice(0, 6).map((l) => { const c = cleanedCard(l.card, l); return `<div class="cmp"><small>vorher</small><code>${esc(l.card.name.replace(/\t/g, ' | ').slice(0, 140))}</code><small>nachher</small><b>${esc(c.name)}</b></div>`; }).join('');
  dialog(`<h2>🧹 Kartentitel aufräumen</h2><p class="sub">${todo.length} Karten. Titel wird „Name · Gesellschaft“, alle Daten stehen sauber in der Beschreibung. Der Original-Titel bleibt in der Beschreibung gespeichert, nichts geht verloren.</p>${ex}
    <div id="cprog"></div><div class="row-btns"><button class="btn o" data-act="closeDlg">Abbrechen</button><button class="btn" data-act="runCleanup" ${todo.length ? '' : 'disabled'}>Jetzt ${todo.length} Karten aufräumen</button></div>`);
}
async function runCleanup() {
  const todo = A.leads.filter((l) => !l.cleaned && !String(l.card.id).includes('tmp'));
  const p = $('#cprog'); let n = 0, bad = 0;
  $$('#dlg button').forEach((b) => (b.disabled = true));
  for (const l of todo) {
    const c = cleanedCard(l.card, l);
    try { await Trello.req('PUT', `/cards/${l.id}`, { name: c.name, desc: c.desc }); const card = A.S.cards.find((x) => x.id === l.id); card.name = c.name; card.desc = c.desc; n++; }
    catch (e) { bad++; if (e.code === 401 || !navigator.onLine) break; }
    if (p) p.innerHTML = `${bar(n + bad, todo.length)}<p>${n} von ${todo.length} aufgeräumt${bad ? `, ${bad} Fehler` : ''}</p>`;
    await new Promise((r) => setTimeout(r, 120));
  }
  await db.set('board:' + A.settings.boardId, A.S); rebuild(); closeDlg(); render();
  toast(`${n} Kartentitel aufgeräumt${bad ? `, ${bad} übersprungen` : ''}.`);
}
function importDialog() {
  const leadLists = A.S.lists.filter((x) => (A.settings.stageOf[x.id] || guessStage(x.name)) === 'lead');
  dialog(`<h2>➕ Leads einfügen</h2><p class="sub">Zeilen aus Excel oder einer Lead-Liste einfügen (eine Zeile = ein Lead). Spalten werden wie bei deinen Trello-Karten erkannt.</p>
    <label class="w">Ziel-Liste<select id="ilist">${leadLists.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}<option value="__new">+ Neue Liste anlegen …</option></select></label>
    <input id="inew" placeholder="Name der neuen Liste" hidden>
    <textarea id="itext" rows="8" placeholder="Hier einfügen …"></textarea><label class="btn o sm file">📄 CSV-Datei wählen<input type="file" id="ifile" accept=".csv,.txt,.tsv" hidden></label>
    <div id="iprev"></div><div class="row-btns"><button class="btn o" data-act="closeDlg">Abbrechen</button><button class="btn" data-act="runImport">Leads anlegen</button></div>`);
  const prev = () => { const rows = importRows(); const dup = rows.filter((r) => r.dup).length; $('#iprev').innerHTML = rows.length ? `<p>${rows.length} Leads erkannt${dup ? `, davon ${dup} schon vorhanden (werden übersprungen)` : ''}:</p>` + rows.slice(0, 5).map((r) => `<div class="cmp"><b>${esc(r.c.name)}</b><small>${esc([r.l.phone, r.l.email, r.l.premium].filter(Boolean).join(' · '))}</small></div>`).join('') : ''; };
  $('#itext').addEventListener('input', prev);
  $('#ilist').addEventListener('change', (e) => { $('#inew').hidden = e.target.value !== '__new'; });
  $('#ifile').addEventListener('change', async (e) => { const f = e.target.files[0]; if (f) { let t = await f.text(); if (!t.includes('\t') && t.includes(';')) t = t.replace(/;/g, '\t'); $('#itext').value = t; prev(); } });
}
function importRows() {
  const known = new Set(A.leads.flatMap((l) => [l.phone && l.phone.slice(-8), l.email && l.email.toLowerCase()].filter(Boolean)));
  return ($('#itext').value || '').split(/\r?\n/).map((x) => x.replace(/^"|"$/g, '').trim()).filter((x) => x.length > 5).map((raw) => {
    const card = { name: raw.replace(/"\t"/g, '\t'), desc: '' }; const l = parseCard(card); const c = cleanedCard(card, l);
    return { l, c, dup: (l.phone && known.has(l.phone.slice(-8))) || (l.email && known.has(l.email.toLowerCase())) };
  });
}
async function runImport() {
  const rows = importRows().filter((r) => !r.dup); if (!rows.length) return toast('Keine neuen Leads erkannt.', true);
  let list = $('#ilist').value;
  if (list === '__new') { const n = $('#inew').value.trim() || 'Neue Leads ' + fmtD(new Date()); const nl = await Trello.req('POST', '/lists', { name: n, idBoard: A.S.board.id, pos: 'bottom' }); A.S.lists.push(nl); list = nl.id; }
  await write(...rows.map((r) => ({ t: 'create', list, name: r.c.name, desc: r.c.desc })));
  closeDlg(); toast(`${rows.length} Leads werden in Trello angelegt.`); setTimeout(() => sync(), 4000);
}
function searchDialog() {
  dialog(`<input id="sq" type="search" placeholder="Name, Telefon, E-Mail, Gesellschaft …" autofocus><div id="sres" class="list"></div>`, 'search');
  const run = () => { const q = $('#sq').value.trim().toLowerCase(), qd = q.replace(/\D/g, ''); if (q.length < 2) { $('#sres').innerHTML = ''; return; }
    const r = A.leads.filter((l) => l.name.toLowerCase().includes(q) || (l.email || '').toLowerCase().includes(q) || (qd.length >= 4 && ((l.phone || '') + (l.phone2 || '')).includes(qd)) || (l.insurer || '').toLowerCase().includes(q)).slice(0, 20);
    $('#sres').innerHTML = r.map((l) => leadRow(l, l.listName)).join('') || '<p class="muted">Nichts gefunden.</p>'; };
  $('#sq').addEventListener('input', run); setTimeout(() => $('#sq').focus(), 50);
}

/* ---------- Spracheingabe ---------- */
function dictate(targetId, btn) {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) return toast('Diktieren geht in diesem Browser nicht. Tipp: Mikrofon-Taste der Handy-Tastatur nutzen.', true);
  const r = new R(); r.lang = 'de-DE'; r.interimResults = false; r.continuous = false;
  btn && btn.classList.add('rec');
  r.onresult = (e) => { const t = $('#' + targetId); if (t) t.value = (t.value ? t.value + ' ' : '') + e.results[0][0].transcript; };
  r.onend = () => btn && btn.classList.remove('rec'); r.onerror = (e) => { btn && btn.classList.remove('rec'); toast('Diktat: ' + e.error, true); };
  r.start();
}

/* ---------- Bedienung ---------- */
const ACT = {
  open: (d) => openLead(d.id), closeLead: () => { A.lead = null; renderLead(); },
  copy: (d) => copy(d.v, 'Nummer ' + d.v), called: (d) => { if (route() === 'anruf') startTimer(); },
  draft: (d) => draftDialog(A.byId[d.id], d.tpl, d.ch), termin: (d) => terminDialog(A.byId[d.id], false), wv: (d) => terminDialog(A.byId[d.id], true),
  hot: (d) => toggleHot(A.byId[d.id]), dueDone: (d) => { const l = A.byId[d.id]; write({ t: 'due', card: l.id, due: l.due.toISOString(), complete: true }); },
  result: async (d) => { const l = A.byId[d.id]; if (d.r === 'Termin gemacht' || d.r === 'Später anrufen') { await logCall(l, d.r, 0, ''); return terminDialog(A.byId[d.id], d.r === 'Später anrufen'); } await logCall(l, d.r, 0, ''); toast('Gespeichert: ' + d.r); },
  saveNote: async (d) => { const t = $('#note-' + d.id); if (t && t.value.trim()) { await addNote(A.byId[d.id], t.value); toast('Notiz in Trello gespeichert.'); } },
  qn: (d) => { const t = $('#' + d.for); if (t) { t.value = (t.value ? t.value.trim() + ', ' : '') + d.t; t.focus(); } },
  dictate: (d, el) => dictate(d.for, el),
  mkCheck: (d) => ensureChecklist(A.byId[d.id]).catch((e) => toast(e.message, true)),
  editLead: (d) => editDialog(A.byId[d.id]),
  saveEdit: async (d) => {
    const l = A.byId[d.id]; const n = { ...l }; $$('[data-ef]').forEach((i) => (n[i.dataset.ef] = i.value.trim()));
    n.name = [n.first, n.last].filter(Boolean).join(' '); n.inDate = l.inDate ? l.inDate.toISOString().slice(0, 10) : '';
    const orig = l.cleaned ? ((l.card.desc.match(/Original-Titel: (.*)/) || [])[1] || l.card.name).replace(/ \| /g, '\t') : l.card.name;
    const rest = l.cleaned ? (l.card.desc.split(/\nOriginal-Titel: .*\n?/)[1] || '').trim() : l.card.desc;
    const c = cleanedCard({ name: orig, desc: rest }, n);
    await write({ t: 'update', card: l.id, name: c.name, desc: c.desc }); closeDlg(); toast('Kundendaten gespeichert.');
  },
  closeDlg: () => { const f = A.dlgDone; closeDlg(); f && f(); },
  slot: (d) => { $('#tt').value = d.t; checkConflict(); },
  wvQuick: (d) => { const x = new Date(startOfDay().getTime() + d.d * DAY); while (x.getDay() === 0 || x.getDay() === 6) x.setDate(x.getDate() + 1); $('#td').value = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; loadSlots(true); },
  saveTermin: async (d) => {
    const l = A.byId[d.id]; const at = new Date($('#td').value + 'T' + $('#tt').value); if (isNaN(at)) return toast('Bitte Tag und Uhrzeit wählen.', true);
    const note = $('#tn').value.trim(); const conf = $('#tconf') && $('#tconf').checked; const done = A.dlgDone;
    const res = d.wv ? await setWv(l, at, note) : await setTermin(l, at, { move: !$('#tmove') || $('#tmove').checked, note });
    closeDlg();
    toast(res === 'ok' ? 'Gespeichert in Trello und Google Kalender.' : res === 'expired' ? 'In Trello gespeichert. Google-Anmeldung abgelaufen: unter Termine neu verbinden.' : res === 'error' ? 'In Trello gespeichert, Google Kalender hat nicht geklappt.' : 'In Trello gespeichert.', res === 'error');
    if (conf) draftDialog(A.byId[l.id], A.byId[l.id].waNum ? 'wa_bestaetigung' : 'bestaetigung');
    done && done();
  },
  copyDraft: () => copy(($('#dsub') ? $('#dsub').value + '\n\n' : '') + $('#dbody').value, 'Text'),
  sendDraft: async (d) => {
    const l = A.byId[d.id]; const t = templates().find((x) => x.id === d.tpl); const body = $('#dbody').value;
    if (t.ch === 'wa') window.open(`https://wa.me/${l.waNum}?text=${encodeURIComponent(body)}`, '_blank');
    else location.href = `mailto:${encodeURIComponent(l.email)}?subject=${encodeURIComponent($('#dsub').value)}&body=${encodeURIComponent(body)}`;
    await write({ t: 'comment', card: l.id, text: `${t.ch === 'wa' ? '💬 WhatsApp' : '✉️ Mail'}: ${t.name}` + (t.id === 'empfehlung' || t.id === 'wa_empfehlung' ? '\n🤝 Empfehlung angefragt' : '') });
    closeDlg();
    if (A.akRun) setTimeout(akNext, 600);
  },
  check: (d, el) => write({ t: 'check', card: d.id, item: d.item, state: el.checked ? 'complete' : 'incomplete' }),
  callres: (d) => callResult(d.r), prevLead: () => nextLead(-1), skipLead: () => { A.settings.queueSkip[A.call.q.filter((x) => A.byId[x])[A.call.i]] = Date.now(); saveSettings(); nextLead(1); },
  requeue: () => { A.call.q = null; A.call.i = 0; render(); }, obj: (d) => { A.call.obj = +d.i; render(); },
  more: () => { A.f.limit += 100; render(); }, csv: () => downloadCsv(), drive: () => driveBackup(true),
  colMove: (d) => { const vis = A.S.lists.filter((x) => !A.settings.hiddenLists.includes(x.id)); const i = vis.findIndex((x) => x.id === d.list), j = i + +d.dir; if (i < 0 || j < 0 || j >= vis.length) return; return moveList(d.list, vis[j].id, +d.dir > 0); },
  filterList: (d) => { A.f = { ...A.f, list: d.list }; }, showAmp: (d) => { A.f = { ...A.f, amp: d.a }; location.hash = '#/leads'; },
  staleDone: async () => { const ls = A.leads.filter((l) => l.stale); if (!ls.length || !confirm(`${ls.length} alte Fälligkeiten in Trello als erledigt abhaken? Die Daten bleiben an den Karten sichtbar.`)) return; await write(...ls.map((l) => ({ t: 'due', card: l.id, due: l.due.toISOString(), complete: true }))); toast(`${ls.length} alte Fälligkeiten abgehakt.`); },
  shiftDue: async () => { const d = nextWorkday(); const ops = A.leads.filter((l) => l.dueToday && l.stage !== 'termin').map((l) => { const x = new Date(d); x.setHours(l.due.getHours(), l.due.getMinutes()); return { t: 'due', card: l.id, due: x.toISOString() }; }); await write(...ops); toast(`${ops.length} Wiedervorlagen auf ${fmtD(d, { weekday: 'long' })} verschoben.`); },
  archive: async (d) => { if (confirm('Karte in Trello archivieren? (In Trello jederzeit wiederherstellbar)')) await write({ t: 'archive', card: d.id }); },
  tsel: (d) => { A.tsel = d.id; render(); }, insVar: (d) => { const t = $('#t-body'); const p = t.selectionStart; t.value = t.value.slice(0, p) + d.v + t.value.slice(t.selectionEnd); t.focus(); t.selectionStart = t.selectionEnd = p + d.v.length; },
  saveTpl: () => { const own = A.settings.templates || []; const base = templates().find((x) => x.id === A.tsel); const n = { ...base, name: $('#t-name').value, cat: $('#t-cat').value || 'Sonstiges', ch: $('#t-ch').value, subject: $('#t-sub') ? $('#t-sub').value : base.subject, body: $('#t-body').value }; saveSettings({ templates: [...own.filter((x) => x.id !== n.id), n] }); toast('Vorlage gespeichert.'); render(); },
  resetTpl: () => { saveSettings({ templates: (A.settings.templates || []).filter((x) => x.id !== A.tsel) }); render(); },
  delTpl: () => { if (!confirm('Vorlage löschen?')) return; const own = (A.settings.templates || []).filter((x) => x.id !== A.tsel); const t = templates().find((x) => x.id === A.tsel); saveSettings({ templates: t.custom ? own : [...own, { id: t.id, deleted: true }] }); A.tsel = 'erst'; render(); },
  newTpl: () => { const id = 'c' + Date.now(); saveSettings({ templates: [...(A.settings.templates || []), { id, custom: true, ch: 'mail', cat: 'Eigene', name: 'Neue Vorlage', subject: '', body: '{anrede},\n\n\n\nViele Grüße\n{absender}' }] }); A.tsel = id; render(); },
  pickBoard: (d) => { saveSettings({ boardId: d.id }); A.err = ''; render(); loadCache().then(() => sync(true)); },
  akStart: () => { A.akRun = true; akNext(); },
  cost: () => {}, saveKey: () => { const k = $('#s-key').value.trim(); localStorage.setItem('lc.tkey', k); Trello.key = k; render(); },
  trelloLogin: () => { location.href = Trello.authUrl(Trello.key, location.origin + location.pathname); },
  saveTok: () => { const t = $('#s-tok').value.trim(); if (t) { localStorage.setItem('lc.ttok', t); Trello.token = t; sync(true); render(); } },
  trelloLogout: () => { if (!confirm('Trello trennen? Die App vergisst den Zugang auf diesem Gerät.')) return; localStorage.removeItem('lc.ttok'); Trello.token = ''; A.S = null; render(); },
  loadBoards: async () => { A.boards = await Trello.boards(); render(); },
  gconnect: () => { localStorage.removeItem('lc.gsilentFail'); if (!A.settings.googleClientId) { location.hash = '#/einstellungen'; return toast('Bitte zuerst die Google Client-ID eintragen.', true); } Google.login(A.settings.googleClientId); },
  gdisconnect: () => { Google.disconnect(); render(); },
  cleanup: () => cleanupDialog(), runCleanup: () => runCleanup(), import: () => importDialog(), runImport: () => runImport().catch((e) => toast(e.message, true)), fullsync: () => sync(true),
};
function akNext() {
  const r = aktionLeads().filter((x) => !x.sent);
  if (!r.length) { A.akRun = false; toast('Aktion: alle angeschrieben. 🎉'); render(); return; }
  draftDialog(r[0].l, A.ak.scope === 'kein' ? 'winback' : 'aktion2027');
  const m = $('#dlg .modal'); if (m) m.insertAdjacentHTML('afterbegin', `<p class="tag">Aktion: noch ${r.length} offen · <a href="#" data-act="akStop">beenden</a></p>`);
}
ACT.akStop = () => { A.akRun = false; closeDlg(); };

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act;
  if (['move', 'stage', 'showList', 'board', 'upload', 'check', 'cost'].includes(a) && el.tagName !== 'BUTTON') return;
  if (el.tagName === 'A' && el.getAttribute('href') && !el.getAttribute('href').startsWith('#')) { if (ACT[a]) ACT[a](el.dataset, el); return; }
  if (a === 'filterList') { ACT[a](el.dataset); return; }
  // Klick auf Knopf innerhalb einer Lead-Zeile soll die Zeile nicht öffnen
  if (a === 'open' && e.target.closest('button, a[href^="tel:"], input, select')) return;
  e.preventDefault(); e.stopPropagation();
  const fn = ACT[a]; if (fn) Promise.resolve(fn(el.dataset, el)).catch((err) => toast(err.message, true));
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.f) { A.f[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value; A.f.limit = 100; render(); }
  if (el.dataset.ak) { A.ak[el.dataset.ak] = el.type === 'checkbox' ? el.checked : el.value; render(); }
  if (el.dataset.set) { const v = el.type === 'number' ? +el.value : el.value; saveSettings({ [el.dataset.set]: v }); if (['theme'].includes(el.dataset.set)) render(); else { rebuild(); } }
  if (el.dataset.setb) { saveSettings({ [el.dataset.setb]: el.checked }); }
  const a = el.dataset.act;
  if (a === 'move') moveTo(A.byId[el.dataset.id], el.value).then(() => toast('Status geändert.'));
  if (a === 'stage') { saveSettings({ stageOf: { ...A.settings.stageOf, [el.dataset.list]: el.value } }); rebuild(); }
  if (a === 'showList') { const h = new Set(A.settings.hiddenLists); el.checked ? h.delete(el.dataset.list) : h.add(el.dataset.list); saveSettings({ hiddenLists: [...h] }); rebuild(); }
  if (a === 'board') { saveSettings({ boardId: el.value }); A.S = null; localStorage.removeItem('lc.scard'); render(); loadCache().then(() => sync(true)); }
  if (a === 'upload' && el.files[0]) uploadFile(A.byId[el.dataset.id], el.files[0]);
  if (a === 'check') ACT.check(el.dataset, el);
  if (a === 'cost') { saveSettings({ listCost: { ...A.settings.listCost, [el.dataset.list]: +el.value || 0 } }); render(); }
});
document.addEventListener('input', (e) => { if (e.target.id === 'fq') { A.f.q = e.target.value; clearTimeout(A.fqT); A.fqT = setTimeout(render, 200); } });
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchDialog(); return; }
  if (e.key === 'Escape') { if ($('#dlg').className) closeDlg(); else if (A.lead) { A.lead = null; renderLead(); } return; }
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || $('#dlg').className || A.lead) return;
  if (route() === 'anruf') {
    const n = +e.key; if (n >= 1 && n <= RESULTS.length) { callResult(RESULTS[n - 1]); return; }
    if (e.key.toLowerCase() === 'n') nextLead(1);
    if (e.key.toLowerCase() === 'c') { const b = $('.bigphone .copy'); if (b) { copy(b.dataset.v, 'Nummer ' + b.dataset.v); startTimer(); } }
  }
});
document.addEventListener('dragstart', (e) => { const h = e.target.closest && e.target.closest('[data-dragcol]'); if (h) { e.dataTransfer.setData('text/plain', 'col:' + h.dataset.dragcol); return; } const c = e.target.closest('[data-drag]'); if (c) e.dataTransfer.setData('text/plain', c.dataset.drag); });
document.addEventListener('dragover', (e) => { const c = e.target.closest('[data-drop]'); if (c) { e.preventDefault(); c.classList.add('over'); } });
document.addEventListener('dragleave', (e) => { const c = e.target.closest('[data-drop]'); if (c) c.classList.remove('over'); });
document.addEventListener('drop', (e) => { const c = e.target.closest('[data-drop]'); if (!c) return; e.preventDefault(); c.classList.remove('over'); const id = e.dataTransfer.getData('text/plain');
  if (id.startsWith('col:')) { const src = id.slice(4), dst = c.dataset.drop; if (src === dst) return; const vis = A.S.lists.filter((x) => !A.settings.hiddenLists.includes(x.id)).map((x) => x.id); moveList(src, dst, vis.indexOf(src) < vis.indexOf(dst)).catch((err) => toast(err.message, true)); return; }
  if (A.byId[id]) moveTo(A.byId[id], c.dataset.drop); });
// Kopieren-Knopf in Zeilen: Klick auf 📋 startet im Anruf-Modus die Uhr
document.addEventListener('click', (e) => { if (e.target.closest('.copy') && route() === 'anruf') startTimer(); }, true);

/* ---------- Start ---------- */
async function boot() {
  loadSettings(); Google.load(); applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  // Rückkehr von Trello (Token in der Adresse)
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('token') && !h.get('state')) { localStorage.setItem('lc.ttok', h.get('token')); Trello.token = h.get('token'); history.replaceState(null, '', location.pathname + '#/heute'); }
  const silent = sessionStorage.getItem('lc.gsilent') === '1'; sessionStorage.removeItem('lc.gsilent');
  const g = Google.catchRedirect();
  if (g && g !== true) { if (silent) localStorage.setItem('lc.gsilentFail', Date.now()); else toast('Google: ' + g, true); }
  else if (g && !silent) toast('Google Kalender verbunden.');
  // Google-Anmeldung läuft nach 1 Stunde ab: still im Hintergrund erneuern (ohne Rückfrage, solange du bei Google angemeldet bist)
  if (!g && Trello.token && navigator.onLine && Google.everConnected() && !Google.connected() && A.settings.googleClientId && Date.now() - (+localStorage.getItem('lc.gsilentFail') || 0) > 6 * 3600e3) { sessionStorage.setItem('lc.gsilent', '1'); Google.login(A.settings.googleClientId, true); return; }
  await Outbox.load();
  addEventListener('hashchange', () => { if (route() !== 'anruf') { clearInterval(A.call.timer); } render(); scrollTo(0, 0); });
  addEventListener('online', () => { A.err = ''; sync(); }); addEventListener('offline', renderStatus);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Trello.token && (!A.lastSync || Date.now() - A.lastSync > 60e3)) sync(); });
  setInterval(() => { if (!document.hidden && Trello.token) sync(); }, 3 * 60e3);
  $('#status').addEventListener('click', () => sync());
  $('#searchBtn').addEventListener('click', searchDialog);
  if (Trello.token) { await loadCache(); render(); sync(); } else render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
// Start: siehe v11.js (boot() wird dort aufgerufen, nachdem alle Erweiterungen geladen sind)
