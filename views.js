/* Lead-Cockpit · Ansichten */
'use strict';
const NAV = [['heute', '🏠', 'Heute'], ['leads', '📋', 'Leads'], ['anruf', '📞', 'Anruf'], ['pipeline', '🗂️', 'Pipeline'], ['termine', '📅', 'Termine'], ['vorlagen', '📝', 'Vorlagen'], ['aktion', '✉️', 'Aktion 2027'], ['auswertung', '📈', 'Auswertung']];
const MOBILE_NAV = [['heute', '🏠', 'Heute'], ['leads', '📋', 'Leads'], ['anruf', '📞', 'Anruf'], ['pipeline', '🗂️', 'Pipeline'], ['mehr', '☰', 'Mehr']];
const AMPEL = { g: '#16a34a', y: '#f59e0b', r: '#dc2626', n: '#3b5bfd', b: '#7c3aed', x: '#94a3b8' };
const route = () => (location.hash.replace(/^#\/?/, '').split('/')[0] || 'heute');
A.f = { q: '', list: '', stage: '', ins: '', prem: '', amp: '', never: false, hot: false, sort: 'score', limit: 100 };

function render() {
  if (!Trello.token) { $('#view').innerHTML = viewSetup(); renderNav(); return; }
  if (!A.settings.boardId) { $('#view').innerHTML = viewPickBoard(); renderNav(); return; }
  if (!A.S) { $('#view').innerHTML = `<div class="empty"><div class="spin"></div><p>Lade deine Leads aus Trello …</p></div>`; renderNav(); return; }
  const r = route();
  const fn = { heute: viewHeute, leads: viewLeads, anruf: viewAnruf, pipeline: viewPipeline, termine: viewTermine, vorlagen: viewVorlagen, aktion: viewAktion, auswertung: viewAuswertung, einstellungen: viewSettings, mehr: viewMehr }[r] || viewHeute;
  const keep = document.activeElement && document.activeElement.id; const pos = keep && document.activeElement.selectionStart;
  $('#view').innerHTML = (A.err ? `<div class="banner bad">${esc(A.err)}</div>` : '') + fn();
  if (keep && $('#' + keep)) { const el = $('#' + keep); el.focus(); try { el.setSelectionRange(pos, pos); } catch {} }
  renderNav(); renderStatus();
  if (A.lead) renderLead();
  if (r === 'termine') loadWeek();
}
function renderNav() {
  const r = route();
  $('#tabs').innerHTML = NAV.map(([k, i, n]) => `<a href="#/${k}" class="tab${r === k ? ' on' : ''}">${i} ${n}${k === 'heute' && A.leads.length ? badge(A.leads.filter((l) => l.dueToday).length) : ''}</a>`).join('');
  $('#bottom').innerHTML = MOBILE_NAV.map(([k, i, n]) => `<a href="#/${k}" class="${r === k || (k === 'mehr' && !MOBILE_NAV.some((m) => m[0] === r)) ? 'on' : ''}"><span>${i}</span>${n}</a>`).join('');
}
const badge = (n) => n ? ` <b class="badge">${n}</b>` : '';
function renderStatus() {
  const el = $('#status'); if (!el) return;
  const pend = Outbox.items.length;
  el.innerHTML = A.syncing ? '<span class="spin s"></span>' : !navigator.onLine ? '⚠️ offline' : pend ? `⏳ ${pend}` : A.lastSync ? `<span class="dot"></span>${rel(A.lastSync)}` : '';
  el.title = pend ? `${pend} Änderungen warten auf Trello` : 'Jetzt mit Trello abgleichen';
}

/* ---------- Bausteine ---------- */
function phoneBtns(l, big) {
  if (!l.phone) return '<span class="muted">keine Nummer</span>';
  return `<span class="phone${big ? ' big' : ''}"><button class="btn o copy" data-act="copy" data-v="${esc(l.phone)}" title="Nummer kopieren">📋 ${esc(l.phone)}</button><a class="btn" href="tel:${esc(l.phone)}" data-act="called" data-id="${l.id}" title="Anrufen">📞</a></span>`;
}
function leadRow(l, why, opt = {}) {
  const a = l.ampel;
  return `<div class="row lead" data-act="open" data-id="${l.id}">
    <i class="amp" style="background:${AMPEL[a.c]}" title="${esc(a.t)}"></i>
    <div class="t"><b>${esc(l.name)}${l.hot ? ' 🔥' : ''}</b><span>${esc([l.insurer, l.premium, why || a.t].filter(Boolean).join(' · '))}</span></div>
    ${opt.tag ? `<span class="tag ${opt.tagc || ''}">${esc(opt.tag)}</span>` : ''}
    ${opt.noPhone ? '' : `<span class="acts">${l.phone ? `<button class="ib" data-act="copy" data-v="${esc(l.phone)}" title="Nummer kopieren">📋</button><a class="ib pr" href="tel:${esc(l.phone)}" data-act="called" data-id="${l.id}" title="Anrufen">📞</a>` : ''}</span>`}
    ${opt.btn || ''}
  </div>`;
}
const card = (title, body, extra = '') => `<section class="card"><h3>${title}${extra}</h3>${body}</section>`;
const kpi = (label, val, sub, cls = '') => `<div class="k ${cls}"><small>${label}</small><b>${val}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
const bar = (v, max) => `<div class="bar"><i style="width:${Math.min(100, max ? (v / max) * 100 : 0)}%"></i></div>`;
const isWon = (l) => ['bezahlt', 'optimiert'].includes(l.stage);
function whyText(l) {
  if (l.overdue) return 'überfällig seit ' + fmtD(l.due, { day: '2-digit', month: '2-digit' });
  if (l.dueToday) return (l.stage === 'termin' ? 'Termin ' : 'fällig ') + fmtT(l.due);
  if (isWon(l)) return 'Kunde';
  if (!l.attempts) return A.newIds && A.newIds.includes(l.id) ? 'neu in Trello' : 'noch nie angerufen';
  if (l.reached) return 'erreicht ' + rel(l.reached);
  return `${l.attempts}× versucht, zuletzt ${rel(l.lastCall)}`;
}
function callQueue() {
  const now = new Date();
  return A.leads.filter((l) => l.score > 0 && !l.calledToday && l.phone && !(A.settings.queueSkip[l.id] && sameDay(new Date(A.settings.queueSkip[l.id]), now)) && (l.stage === 'lead' || l.dueToday))
    .sort((a, b) => (b.dueToday - a.dueToday) || b.score - a.score);
}

/* ---------- Heute ---------- */
function viewHeute() {
  const now = new Date(), d0 = startOfDay(now), w0 = startOfWeek(now);
  const callsToday = (myCallsByDay(A.leads)[now.toISOString().slice(0, 10)]) || 0;
  const callsTodayLocal = A.leads.reduce((n, l) => n + l.calls.filter((c) => c.mine && sameDay(c.date, now)).length, 0);
  const termWeek = countMine(A.leads, 'termin', w0);
  const due = A.leads.filter((l) => l.dueToday).sort((a, b) => a.due - b.due);
  const q = callQueue().filter((l) => !l.dueToday).slice(0, 12);
  const nf = A.leads.filter((l) => l.nf && l.nf.dueNow && l.nf.kind !== 'call').sort((a, b) => a.nf.at - b.nf.at).slice(0, 8);
  const bd = upcomingBirthdays(A.leads, 7);
  const newN = (A.newIds || []).filter((id) => A.byId[id] && !closedStage(A.byId[id])).length;
  const fresh = A.leads.filter((l) => now - l.created < 3 * DAY && !closedStage(l)).sort((a, b) => b.created - a.created).slice(0, 6);
  const [fh, fm] = A.settings.feierabend.split(':').map(Number);
  const openDue = due.filter((l) => l.stage !== 'termin');
  const feier = now.getHours() * 60 + now.getMinutes() >= fh * 60 + fm && openDue.length;
  const fc = forecast();
  const hi = now.getHours() < 11 ? 'Guten Morgen' : now.getHours() < 18 ? 'Hallo' : 'Guten Abend';
  return `<div class="head"><div><h1>${hi}${meName() ? ', ' + esc(meName().split(' ')[0]) : ''}</h1><p class="sub">${fmtD(now, { weekday: 'long', day: '2-digit', month: 'long' })} · ${A.leads.length} Leads aus Trello</p></div>
    <a class="btn big" href="#/anruf">📞 Anruf-Modus starten</a></div>
  ${feier ? `<div class="banner warn">🌙 Feierabend: ${openDue.length} Wiedervorlagen von heute sind noch offen. <button class="btn sm" data-act="shiftDue">Alle auf morgen schieben</button></div>` : ''}
  ${newN ? `<div class="banner">🆕 ${newN} neue Leads in Trello seit dem letzten Abgleich.</div>` : ''}
  <div class="kpis">
    ${kpi('Anrufe heute', `${callsTodayLocal} / ${A.settings.goalCallsDay}`, bar(callsTodayLocal, A.settings.goalCallsDay))}
    ${kpi('Termine diese Woche', `${termWeek} / ${A.settings.goalTermineWeek}`, bar(termWeek, A.settings.goalTermineWeek))}
    ${kpi('Fällig heute', due.length, due.filter((l) => l.overdue).length ? `davon ${due.filter((l) => l.overdue).length} überfällig` : 'alles im Plan')}
    ${kpi('Prognose ' + fmtD(now, { month: 'long' }), eur(fc.value), `${fc.termine} Termine × ${Math.round(fc.quote * 100)} %`, 'gr')}
  </div>
  <div class="cols">
    <div>
      ${due.length ? card('🔁 Fällig heute', due.map((l) => leadRow(l, whyText(l), { tag: l.stage === 'termin' ? 'Termin' : l.overdue ? 'überfällig' : 'fällig', tagc: l.overdue ? 'r' : l.stage === 'termin' ? 'g' : 'a' })).join('')) : ''}
      ${card('🎯 Heute zuerst anrufen', q.length ? q.map((l, i) => leadRow(l, whyText(l), { tag: 'Score ' + l.score })).join('') : '<p class="muted">Alles erledigt. 🎉</p>', '<span class="tag">nach Lead-Score</span>')}
    </div>
    <div>
      ${nf.length ? card('📨 Nachfassen', nf.map((l) => leadRow(l, `Tag ${l.nf.day} nach erstem Versuch`, { noPhone: true, btn: `<button class="btn sm" data-act="draft" data-id="${l.id}" data-tpl="${l.nf.kind === 'wa' ? 'wa_erst' : 'nachfass'}">${l.nf.kind === 'wa' ? '💬 WhatsApp' : '✉️ Mail'}</button>` })).join('')) : ''}
      ${bd.length ? card('🎂 Geburtstage', bd.map((b) => leadRow(b.l, b.in === 0 ? `heute ${b.age} Jahre` : `in ${b.in} Tagen, ${b.age} Jahre`, { noPhone: true, btn: `<button class="btn sm o" data-act="draft" data-id="${b.l.id}" data-tpl="${b.l.waNum ? 'wa_geburtstag' : 'geburtstag'}">Gruß</button>` })).join('')) : ''}
      ${fresh.length ? card('🆕 Neu in Trello', fresh.map((l) => leadRow(l, 'angelegt ' + rel(l.created))).join('')) : ''}
      ${card('🕐 Beste Anrufzeit', bestTimeHtml())}
    </div>
  </div>`;
}
function forecast() {
  const m0 = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const termine = countMine(A.leads, 'termin', m0) || A.leads.filter((l) => l.stage === 'termin' && l.due && l.due >= m0).length;
  const t = A.leads.filter((l) => ['termin', 'mandat', 'mandatz', 'angebot', 'bezahlt'].includes(l.stage)).length;
  const w = A.leads.filter((l) => l.stage === 'bezahlt').length;
  const quote = A.settings.quote ? A.settings.quote / 100 : t >= 5 ? w / t : 0.3;
  return { termine, quote, value: termine * quote * A.settings.commission };
}
function bestTimeHtml() {
  const h = bestHours(A.leads).filter((x) => x.h >= 8 && x.h <= 20);
  const max = Math.max(...h.map((x) => x.rate), 0.01);
  if (h.reduce((n, x) => n + x.all, 0) < 15) return '<p class="muted">Sobald du ein paar Anrufe über die App geloggt hast, siehst du hier, wann Kunden am besten rangehen.</p>';
  return `<div class="hours">${h.map((x) => `<div title="${x.ok} von ${x.all} erreicht"><i style="height:${Math.round((x.rate / max) * 60) + 2}px"></i><span>${x.h}</span></div>`).join('')}</div>`;
}

/* ---------- Leads ---------- */
function filtered() {
  const f = A.f, q = f.q.trim().toLowerCase();
  let r = A.leads.filter((l) => (!f.list || l.list === f.list) && (!f.stage || l.stage === f.stage) && (!f.ins || l.insurer === f.ins) && (!f.prem || l.premium === f.prem) && (!f.amp || l.ampel.c === f.amp) && (!f.never || (!l.attempts && !isWon(l))) && (!f.hot || l.hot)
    && (!q || leadHit(l, q)));
  const s = { score: (a, b) => b.score - a.score, attemptsAsc: (a, b) => a.attempts - b.attempts || b.score - a.score, attemptsDesc: (a, b) => b.attempts - a.attempts, new: (a, b) => b.inDate - a.inDate, activity: (a, b) => b.lastActivity - a.lastActivity, name: (a, b) => a.name.localeCompare(b.name, 'de'), premium: (a, b) => b.premiumValue - a.premiumValue }[f.sort];
  return r.sort(s);
}
function opts(arr, cur, all) { return `<option value="">${all}</option>` + arr.map(([v, n]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(n)}</option>`).join(''); }
const obLeads = () => { if (route() === 'leads') render(); };
function viewLeads() {
  const f = A.f, r = filtered(), q = f.q.trim();
  const outside = q.length >= 2 ? A.leads.filter((l) => !r.includes(l) && leadHit(l, q)) : []; // Filter dürfen keinen Suchtreffer verstecken
  const ins = [...new Set(A.leads.map((l) => l.insurer).filter(Boolean))].sort().map((x) => [x, x]);
  const prem = [...new Set(A.leads.map((l) => l.premium).filter(Boolean))].map((x) => [x, x]);
  return `<div class="head"><div><h1>Alle Leads</h1><p class="sub">${r.length} von ${A.leads.length}</p></div><button class="btn o" data-act="csv">⬇️ CSV</button></div>
  <div class="filters">
    <input id="fq" type="search" placeholder="Name, Telefon, E-Mail …" value="${esc(f.q)}" data-f="q">
    <select data-f="list">${opts(A.S.lists.filter((x) => !A.settings.hiddenLists.includes(x.id)).map((x) => [x.id, x.name]), f.list, 'Alle Listen')}</select>
    <select data-f="stage">${opts(STAGES, f.stage, 'Alle Stufen')}</select>
    <select data-f="ins">${opts(ins, f.ins, 'Alle Gesellschaften')}</select>
    <select data-f="prem">${opts(prem, f.prem, 'Jeder Beitrag')}</select>
    <select data-f="amp">${opts([['n', '🔵 neu'], ['g', '🟢 gut'], ['y', '🟡 offen'], ['r', '🔴 kritisch']], f.amp, 'Ampel: alle')}</select>
    <label class="chk"><input type="checkbox" data-f="never" ${f.never ? 'checked' : ''}> nie angerufen</label>
    <label class="chk"><input type="checkbox" data-f="hot" ${f.hot ? 'checked' : ''}> 🔥 Hot</label>
    <select data-f="sort">${[['score', 'Sortierung: Score'], ['attemptsAsc', 'Wenigste Anrufversuche'], ['attemptsDesc', 'Meiste Anrufversuche'], ['new', 'Neueste zuerst'], ['activity', 'Letzte Aktivität'], ['premium', 'Höchster Beitrag'], ['name', 'Name A bis Z']].map(([v, n]) => `<option value="${v}"${f.sort === v ? ' selected' : ''}>${n}</option>`).join('')}</select>
  </div>
  <section class="card list">${r.slice(0, f.limit).map((l) => leadRow(l, `${l.listName} · ${l.attempts} Anrufe · ${whyText(l)}`, { tag: String(l.score) })).join('') || '<p class="muted">Keine Leads gefunden.</p>'}
  ${r.length > f.limit ? `<button class="btn o wide" data-act="more">Weitere ${Math.min(100, r.length - f.limit)} anzeigen</button>` : ''}</section>
  ${outside.length ? `<section class="card list" id="fqOut"><h4>Weitere Treffer außerhalb deiner Filter (${outside.length})</h4>${outside.slice(0, 20).map((l) => leadRow(l, l.listName)).join('')}</section>` : ''}
  ${f.q.trim().length >= 2 ? `<section class="card list" id="fqOther">${otherBoardsHtml(f.q, obLeads) || '<p class="muted">In deinen anderen Boards nichts gefunden.</p>'}</section>` : ''}`;
}

/* ---------- Lead-Akte ---------- */
function openLead(id) {
  A.lead = id; const l = A.byId[id];
  if (l && l.phone && A.settings.autoCopy !== false) copy(l.phone, 'Nummer ' + l.phone);
  renderLead();
}
function renderLead() {
  const l = A.byId[A.lead]; const el = $('#sheet');
  if (!l) { el.innerHTML = ''; el.className = ''; return; }
  const tel = (n) => n && `<button class="lnk telcopy" data-act="copy" data-v="${esc(n)}" title="Klick kopiert die Nummer">${esc(n)} 📋</button>`;
  const rows = [['Telefon', tel(l.phone)], ['Telefon 2', tel(l.phone2)], ['E-Mail', l.email && `<a href="mailto:${esc(l.email)}">${esc(l.email)}</a>`], ['Gesellschaft', l.insurer], ['Tarif', l.tariff], ['Beitrag', l.premium], ['Selbstbehalt', l.deductible && l.deductible + ' €'], ['Beruf', l.job], ['Geburtstag', l.birth && `${fmtD(new Date(l.birth))} (${l.age})`], ['Alter', !l.birth && l.age ? l.age : ''], ['PLZ', l.zip], ['Versichert seit', l.since], ['Eingang', fmtD(l.inDate)], ['Liste', l.listName]].filter(([, v]) => v);
  const cl = (l.checklists || []).find((c) => /abschluss/i.test(c.name)) || (l.checklists || [])[0];
  el.className = 'open';
  el.innerHTML = `<div class="sheet-bg" data-act="closeLead"></div><div class="sheet">
    <div class="sh-head"><button class="ib" data-act="closeLead">✕</button><div class="t"><h2>${esc(l.name)} ${l.hot ? '🔥' : ''}</h2><p class="sub"><i class="amp" style="background:${AMPEL[l.ampel.c]}"></i> ${esc(l.ampel.t)} · Score ${l.score} · <a href="${esc(l.url)}" target="_blank" rel="noopener">Trello ↗</a></p></div></div>
    <div class="sh-acts">${phoneBtns(l, true)}
      ${l.waNum ? `<button class="btn o" data-act="draft" data-id="${l.id}" data-ch="wa">💬 WhatsApp</button>` : ''}
      ${l.email ? `<button class="btn o" data-act="draft" data-id="${l.id}" data-ch="mail">✉️ Mail</button>` : ''}
      <button class="btn o" data-act="termin" data-id="${l.id}">📅 Termin</button>
      <button class="btn o" data-act="wv" data-id="${l.id}">🔁 Wiedervorlage</button>
      <button class="btn o" data-act="hot" data-id="${l.id}">${l.hot ? 'Hot entfernen' : '🔥 Hot'}</button>
    </div>
    ${l.due && !l.dueComplete ? `<div class="banner ${l.overdue ? 'bad' : ''}">${l.stage === 'termin' ? '📅 Termin' : '🔁 Wiedervorlage'}: ${fmtTermin(l.due)} <button class="btn sm o" data-act="dueDone" data-id="${l.id}">erledigt</button></div>` : ''}
    <div class="sh-grid">
      <div>
        <h4>Status</h4>
        <select data-act="move" data-id="${l.id}">${A.S.lists.filter((x) => !A.settings.hiddenLists.includes(x.id) || x.id === l.list).map((x) => `<option value="${x.id}"${x.id === l.list ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
        <h4>Anruf eintragen</h4>
        <div class="res">${RESULTS.map((r) => `<button class="btn o sm" data-act="result" data-id="${l.id}" data-r="${r}">${resIcon(r)} ${r}</button>`).join('')}</div>
        <h4>Kundendaten <button class="lnk" data-act="editLead" data-id="${l.id}">bearbeiten</button></h4>
        <table class="kv">${rows.map(([k, v]) => `<tr><td>${k}</td><td>${/^(E-Mail|Telefon)/.test(k) ? v : esc(v)}</td></tr>`).join('')}</table>
        <h4>Abschluss-Checkliste</h4>
        ${cl ? `<div class="checks">${(cl.checkItems || []).sort((a, b) => a.pos - b.pos).map((it) => `<label><input type="checkbox" data-act="check" data-id="${l.id}" data-item="${it.id}" ${it.state === 'complete' ? 'checked' : ''}> ${esc(it.name)}</label>`).join('')}</div>` : `<button class="btn o sm" data-act="mkCheck" data-id="${l.id}">+ Checkliste anlegen</button>`}
        <h4>Dokumente</h4>
        <div class="files">${(l.attachments || []).map((a) => `<a href="${esc(a.url)}" target="_blank" rel="noopener">📎 ${esc(a.name)}</a>`).join('') || '<span class="muted">noch keine</span>'}</div>
        <label class="btn o sm file">📤 Datei oder Foto hinzufügen<input type="file" data-act="upload" data-id="${l.id}" hidden></label>
      </div>
      <div>
        <h4>Notiz</h4>
        <div class="note"><textarea id="note-${l.id}" rows="3" placeholder="Notiz schreiben (wird in Trello gespeichert)"></textarea>
          <div class="qn">${QUICK_NOTES.map((q) => `<button class="chip" data-act="qn" data-t="${esc(q)}" data-for="note-${l.id}">${esc(q)}</button>`).join('')}</div>
          <div class="row-btns"><button class="btn o sm" data-act="dictate" data-for="note-${l.id}">🎙️ Diktieren</button><button class="btn sm" data-act="saveNote" data-id="${l.id}">Notiz speichern</button></div></div>
        <h4>Verlauf</h4>
        <div class="tl">${l.comments.map((c) => `<div class="ev${c.mine ? ' mine' : ''}"><span class="av" title="${esc(c.author)}">${esc(c.initials)}</span><div><small>${esc(c.mine ? 'Du' : c.author)} · ${fmtDT(c.date)}${c.pending ? ' · ⏳ wird gesendet' : ''}</small><p>${esc(c.text).replace(/\n/g, '<br>')}</p></div></div>`).join('') || '<p class="muted">Noch kein Verlauf.</p>'}
        <div class="ev"><span class="av">⚙</span><div><small>${fmtD(l.created)}</small><p>Karte angelegt</p></div></div></div>
      </div>
    </div></div>`;
}
const resIcon = (r) => ({ 'Erreicht': '✅', 'Termin gemacht': '📅', 'Mailbox': '📭', 'Nicht erreicht': '🔕', 'Später anrufen': '🔁', 'Kein Interesse': '🚫', 'Falsche Nummer': '☎️' }[r]);

/* ---------- Anruf-Modus ---------- */
A.call = { q: null, i: 0, t0: 0, timer: null };
function viewAnruf() {
  if (!A.call.q) A.call.q = callQueue().map((l) => l.id);
  const q = A.call.q.filter((id) => A.byId[id]);
  const l = A.byId[q[A.call.i]];
  if (!l) return `<div class="head"><h1>Anruf-Modus</h1></div><div class="empty"><p>🎉 Keine Leads mehr in der Warteschlange.</p><button class="btn" data-act="requeue">Neu aufbauen</button></div>`;
  const notes = l.comments.slice(0, 6);
  return `<div class="head"><div><h1>Anruf-Modus</h1><p class="sub">Lead ${A.call.i + 1} von ${q.length} · beste Zeit heute ${bestCallHour()} Uhr · Tasten 1 bis 7, N = weiter, C = Nummer kopieren</p></div>
    <div class="row-btns"><button class="btn o" data-act="prevLead">←</button><button class="btn o" data-act="skipLead">Überspringen</button></div></div>
  <div class="cols call">
    <section class="card">
      <div class="who"><span class="avbig">${esc((l.first[0] || '') + (l.last[0] || '')).toUpperCase() || '?'}</span><div class="t"><h2><a data-act="open" data-id="${l.id}">${esc(l.name)}</a> ${l.hot ? '🔥' : ''}</h2><p class="sub">${esc([l.insurer, l.premium, l.job, l.age ? l.age + ' Jahre' : '', l.listName].filter(Boolean).join(' · '))}</p><p class="sub">${esc(whyText(l))}</p></div><div class="timer" id="timer">${A.call.t0 ? fmtDur(Math.round((Date.now() - A.call.t0) / 1000)) : '0:00'}</div></div>
      <div class="bigphone">${phoneBtns(l, true)} ${l.phone2 ? `<button class="btn o" data-act="copy" data-v="${esc(l.phone2)}">📋 ${esc(l.phone2)}</button>` : ''}</div>
      <h4>Wie lief der Anruf?</h4>
      <div class="res big">${RESULTS.map((r, i) => `<button class="btn o" data-act="callres" data-r="${r}"><kbd>${i + 1}</kbd> ${resIcon(r)} ${r}</button>`).join('')}</div>
      <h4>Notiz</h4>
      <textarea id="callnote" rows="2" placeholder="kommt mit dem Ergebnis in Trello"></textarea>
      <div class="qn">${QUICK_NOTES.map((q) => `<button class="chip" data-act="qn" data-t="${esc(q)}" data-for="callnote">${esc(q)}</button>`).join('')}<button class="chip" data-act="dictate" data-for="callnote">🎙️ Diktieren</button></div>
    </section>
    <div>
      ${card('💬 Einwand-Helfer', `<div class="tabs2">${OBJECTIONS.map(([o], i) => `<button class="chip${i === (A.call.obj || 0) ? ' on' : ''}" data-act="obj" data-i="${i}">${esc(o)}</button>`).join('')}</div><p class="quote">„${esc(OBJECTIONS[A.call.obj || 0][1])}“</p>`)}
      ${card('🕘 Bisher', notes.length ? notes.map((c) => `<div class="ev"><div><small>${esc(c.mine ? 'Du' : c.author)} · ${fmtDT(c.date)}</small><p>${esc(c.text).replace(/\n/g, '<br>')}</p></div></div>`).join('') : '<p class="muted">Noch kein Kontakt.</p>')}
    </div>
  </div>`;
}
function startTimer() {
  if (A.call.t0) return; A.call.t0 = Date.now();
  clearInterval(A.call.timer); A.call.timer = setInterval(() => { const t = $('#timer'); if (t) t.textContent = fmtDur(Math.round((Date.now() - A.call.t0) / 1000)); }, 1000);
}
function nextLead(step = 1) { clearInterval(A.call.timer); A.call.t0 = 0; A.call.i = Math.max(0, A.call.i + step); render(); }
async function callResult(r) {
  const id = A.call.q.filter((x) => A.byId[x])[A.call.i]; const l = A.byId[id]; if (!l) return;
  const sec = A.call.t0 ? Math.round((Date.now() - A.call.t0) / 1000) : 0;
  const note = ($('#callnote') || {}).value || '';
  await logCall(l, r, sec, note.trim());
  if (r === 'Termin gemacht') return terminDialog(A.byId[id], false, () => nextLead(0));
  if (r === 'Später anrufen') return terminDialog(A.byId[id], true, () => nextLead(0));
  if (r === 'Mailbox' && A.byId[id].waNum) toast('Tipp: WhatsApp mit Rückrufbitte über die Lead-Akte senden.');
  A.call.q.splice(A.call.q.indexOf(id), 1);
  nextLead(0);
}

/* ---------- Pipeline ---------- */
function viewPipeline() {
  const lists = A.S.lists.filter((x) => !A.settings.hiddenLists.includes(x.id));
  const by = {}; for (const l of A.leads) (by[l.list] = by[l.list] || []).push(l);
  const val = (arr) => arr.reduce((n, l) => n + l.premiumValue * 12, 0);
  const t = A.leads.filter((l) => ['termin', 'mandat', 'mandatz', 'angebot', 'bezahlt'].includes(l.stage)).length, w = A.leads.filter((l) => l.stage === 'bezahlt').length;
  return `<div class="head"><div><h1>Pipeline</h1><p class="sub">Spalten = deine Trello-Listen. Karte ziehen (PC/Mac) oder in der Lead-Akte den Status ändern. Spalten mit ‹ › oder am Titel ziehen, Trello zieht mit.</p></div></div>
  <div class="kpis">${kpi('Im Prozess', A.leads.filter((l) => ['termin', 'mandat', 'mandatz', 'angebot'].includes(l.stage)).length)}${kpi('Abschlussquote', t ? Math.round((w / t) * 100) + ' %' : '–', 'Termin bis bezahlt')}${kpi('Bezahlt', w)}${kpi('Neue Leads 7 Tage', A.leads.filter((l) => Date.now() - l.created < 7 * DAY).length)}</div>
  <div class="kan">${lists.map((x) => { const arr = (by[x.id] || []).sort((a, b) => b.score - a.score); return `<div class="col" data-drop="${x.id}"><h4 class="colh" draggable="true" data-dragcol="${x.id}"><span class="cmv"><button class="cm" data-act="colMove" data-list="${x.id}" data-dir="-1" title="Spalte nach links">‹</button><button class="cm" data-act="colMove" data-list="${x.id}" data-dir="1" title="Spalte nach rechts">›</button></span>${esc(x.name)} <span class="tag">${arr.length}</span></h4><small class="muted">${STAGES.find(([k]) => k === (A.settings.stageOf[x.id] || guessStage(x.name)))[1]}</small>
    ${arr.slice(0, 40).map((l) => `<div class="kc" draggable="true" data-drag="${l.id}" data-act="open" data-id="${l.id}"><b><i class="amp" style="background:${AMPEL[l.ampel.c]}"></i> ${esc(l.name)}${l.hot ? ' 🔥' : ''}</b><span>${esc([l.insurer, l.premium].filter(Boolean).join(' · '))}</span><div class="ft"><span>📞 ${l.attempts}</span>${l.due && !l.dueComplete ? `<span class="${l.overdue ? 'red' : ''}">📅 ${fmtD(l.due, { day: '2-digit', month: '2-digit' })}</span>` : ''}</div></div>`).join('')}
    ${arr.length > 40 ? `<a class="more" href="#/leads" data-act="filterList" data-list="${x.id}">+ ${arr.length - 40} weitere</a>` : ''}</div>`; }).join('')}</div>`;
}

/* ---------- Termine / Wochenplan ---------- */
A.week = { busy: null, events: null, loading: false, err: '' };
function viewTermine() {
  const d0 = startOfDay();
  const days = [...Array(7)].map((_, i) => new Date(d0.getTime() + i * DAY));
  const up = A.leads.filter((l) => l.due && !l.dueComplete && l.due >= d0 && l.due < new Date(d0.getTime() + 14 * DAY)).sort((a, b) => a.due - b.due);
  const over = A.leads.filter((l) => l.overdue).sort((a, b) => a.due - b.due);
  const stale = A.leads.filter((l) => l.stale).sort((a, b) => b.due - a.due);
  const gc = Google.connected();
  const top = callQueue().length;
  return `<div class="head"><div><h1>Termine & Wochenplan</h1><p class="sub">${gc ? '✓ Google Kalender verbunden. Termine und Wiedervorlagen werden dort gespeichert.' : 'Google Kalender nicht verbunden'}</p></div>${gc ? '' : `<button class="btn" data-act="gconnect">Google verbinden</button>`}</div>
  ${!A.settings.googleClientId ? `<div class="banner">Für den Google Kalender brauchst du einmal eine Client-ID (Anleitung in der ANLEITUNG, Abschnitt 3). Eintragen unter <a href="#/einstellungen">Einstellungen</a>.</div>` : ''}
  <div class="week">${days.map((d) => { const mine = up.filter((l) => sameDay(l.due, d)); const ev = (A.week.events || []).filter((e) => e.start && sameDay(new Date(e.start.dateTime || e.start.date), d) && !(e.extendedProperties && e.extendedProperties.private && e.extendedProperties.private.lcCard));
      const slots = A.week.busy ? daySlots(d, A.week.busy, { start: A.settings.workStart, end: A.settings.workEnd, step: A.settings.slotMin, len: A.settings.slotMin }).filter((s) => !s.busy && !s.past).length : null;
      const we = d.getDay() === 0 || d.getDay() === 6;
      return `<div class="day${we ? ' we' : ''}"><h4>${fmtD(d, { weekday: 'short', day: '2-digit', month: '2-digit' })}</h4>
      ${slots !== null && !we ? `<span class="tag g">${slots} freie Slots</span>` : ''}
      ${mine.map((l) => `<div class="dv ${l.stage === 'termin' ? 't' : ''}" data-act="open" data-id="${l.id}">${fmtT(l.due)} ${l.stage === 'termin' ? '📅' : '🔁'} ${esc(l.name)}</div>`).join('')}
      ${ev.map((e) => `<div class="dv g">${e.start.dateTime ? fmtT(new Date(e.start.dateTime)) : 'ganztags'} ${esc(e.summary || 'belegt')}</div>`).join('')}
      ${!we && slots ? `<small class="muted">Passend: ${Math.min(slots * 2, top)} Leads aus „Heute zuerst“</small>` : ''}</div>`; }).join('')}</div>
  ${A.week.err ? `<div class="banner bad">${esc(A.week.err)}</div>` : ''}
  <div class="cols">${card('Überfällig', over.map((l) => leadRow(l, 'seit ' + fmtDT(l.due), { tag: 'überfällig', tagc: 'r' })).join('') || '<p class="muted">Nichts überfällig.</p>')}
  ${card('Nächste 14 Tage', up.map((l) => leadRow(l, fmtDT(l.due), { tag: l.stage === 'termin' ? 'Termin' : 'Wiedervorlage', tagc: l.stage === 'termin' ? 'g' : '' })).join('') || '<p class="muted">Keine Einträge.</p>')}</div>
  ${stale.length ? card(`🗄️ Alte Fälligkeiten (älter als 30 Tage): ${stale.length}`, `<p class="muted">Diese Fälligkeitsdaten stammen aus der Zeit vor der App. Sie zählen nicht als überfällig. <button class="btn sm o" data-act="staleDone">Alle in Trello als erledigt markieren</button></p>` + stale.slice(0, 60).map((l) => leadRow(l, 'fällig war ' + fmtD(l.due, { day: '2-digit', month: '2-digit', year: 'numeric' }), { tag: 'alt', tagc: '' })).join('')) : ''}`;
}
async function loadWeek() {
  if (!Google.connected() || A.week.loading || (A.week.at && Date.now() - A.week.at < 120e3)) return;
  A.week.loading = true;
  try {
    const d0 = startOfDay(), d1 = new Date(d0.getTime() + 7 * DAY);
    const [busy, events] = await Promise.all([Google.busy(d0, d1, A.settings.calendarId), Google.eventsBetween(d0, d1, A.settings.calendarId)]);
    A.week = { busy, events, at: Date.now(), loading: false, err: '' };
  } catch (e) { A.week = { busy: null, events: null, loading: false, err: 'Google Kalender: ' + e.message, at: Date.now() }; }
  if (route() === 'termine') render();
}

/* ---------- Vorlagen ---------- */
A.tsel = 'erst';
function viewVorlagen() {
  const all = templates(); const t = all.find((x) => x.id === A.tsel) || all[0]; A.tsel = t.id;
  const cats = [...new Set(all.map((x) => x.cat))];
  const vars = ['{anrede}', '{anrede_kurz}', '{vorname}', '{nachname}', '{gesellschaft}', '{beitrag}', '{termin}', '{anrufe}', '{absender}', '{buchungslink}', '{buchungssatz}', '{erhoehung}', '{mehrkosten}'];
  return `<div class="head"><div><h1>Vorlagen</h1><p class="sub">Mail und WhatsApp. Variablen werden je Lead ausgefüllt. Bitte ohne Gedankenstriche schreiben.</p></div><button class="btn" data-act="newTpl">+ Neue Vorlage</button></div>
  <div class="tpl"><section class="card tl">${cats.map((c) => `<h6>${esc(c)}</h6>` + all.filter((x) => x.cat === c).map((x) => `<div class="it${x.id === t.id ? ' on' : ''}" data-act="tsel" data-id="${x.id}"><b>${x.ch === 'wa' ? '💬' : '✉️'} ${esc(x.name)}</b></div>`).join('')).join('')}</section>
  <section class="card"><div class="frm">
    <label>Name<input id="t-name" value="${esc(t.name)}"></label>
    <label>Kategorie<input id="t-cat" value="${esc(t.cat)}" list="cats"><datalist id="cats">${cats.map((c) => `<option>${esc(c)}`).join('')}</datalist></label>
    <label>Kanal<select id="t-ch"><option value="mail"${t.ch === 'mail' ? ' selected' : ''}>E-Mail</option><option value="wa"${t.ch === 'wa' ? ' selected' : ''}>WhatsApp</option></select></label>
    ${t.ch === 'mail' ? `<label class="w">Betreff<input id="t-sub" value="${esc(t.subject || '')}"></label>` : ''}
    <label class="w">Text<textarea id="t-body" rows="14">${esc(t.body)}</textarea></label></div>
    <div class="qn">${vars.map((v) => `<button class="chip mono" data-act="insVar" data-v="${v}">${v}</button>`).join('')}</div>
    ${/[–—]| - /.test(t.body + (t.subject || '')) ? '<div class="banner warn">Im Text steht ein Gedankenstrich. Der wirkt schnell wie KI, besser durch Komma oder Punkt ersetzen.</div>' : ''}
    <div class="row-btns"><button class="btn" data-act="saveTpl">Speichern</button>${TPL_DEFAULT.find((x) => x.id === t.id) ? `<button class="btn o" data-act="resetTpl">Original wiederherstellen</button>` : ''}<button class="btn o red" data-act="delTpl">Löschen</button></div>
  </section></div>`;
}

/* ---------- Aktion 2027 ---------- */
A.ak = { list: '', ins: '', onlyNew: true, scope: 'lead' };
function aktionLeads() {
  const sentRx = /Beitragserhöhung 2027|Rückhol/;
  return A.leads.filter((l) => l.email && (A.ak.scope === 'kein' ? l.stage === 'kein' : !['kein', 'bezahlt', 'optimiert'].includes(l.stage)) && (!A.ak.list || l.list === A.ak.list) && (!A.ak.ins || l.insurer === A.ak.ins))
    .map((l) => ({ l, sent: l.comments.find((c) => c.kind === 'mail' && sentRx.test(c.what)) }))
    .filter((x) => !A.ak.onlyNew || !x.sent);
}
function viewAktion() {
  const r = aktionLeads();
  const all = A.leads.filter((l) => l.email && !['kein', 'bezahlt', 'optimiert'].includes(l.stage));
  const sent = A.leads.filter((l) => l.comments.some((c) => c.kind === 'mail' && /Beitragserhöhung 2027/.test(c.what))).length;
  const ins = [...new Set(A.leads.map((l) => l.insurer).filter(Boolean))].sort().map((x) => [x, x]);
  return `<div class="head"><div><h1>Aktion Beitragserhöhung 2027</h1><p class="sub">Persönliche Mail je Gesellschaft mit Tarifoptimierung nach § 204 VVG und deinem Buchungslink.</p></div>
    <button class="btn big" data-act="akStart" ${r.length ? '' : 'disabled'}>▶ Der Reihe nach senden (${r.length})</button></div>
  ${!A.settings.bookingLink ? '<div class="banner warn">Trag unter Einstellungen deinen Buchungslink ein, damit Kunden direkt einen Termin buchen können.</div>' : ''}
  <div class="kpis">${kpi('Mit E-Mail', all.length)}${kpi('Schon angeschrieben', sent, bar(sent, all.length))}${kpi('Offen', all.length - sent)}${kpi('Rückhol-Kandidaten', A.leads.filter((l) => l.stage === 'kein' && l.email).length, 'frühere Absagen')}</div>
  <div class="filters"><select data-ak="scope"><option value="lead"${A.ak.scope === 'lead' ? ' selected' : ''}>Offene Leads</option><option value="kein"${A.ak.scope === 'kein' ? ' selected' : ''}>Frühere Absagen (Rückhol-Mail)</option></select>
    <select data-ak="list">${opts(A.S.lists.map((x) => [x.id, x.name]), A.ak.list, 'Alle Listen')}</select><select data-ak="ins">${opts(ins, A.ak.ins, 'Alle Gesellschaften')}</select>
    <label class="chk"><input type="checkbox" data-ak="onlyNew" ${A.ak.onlyNew ? 'checked' : ''}> nur noch nicht angeschrieben</label></div>
  <section class="card list">${r.slice(0, 150).map(({ l, sent }) => leadRow(l, sent ? 'angeschrieben ' + fmtD(sent.date) : l.email, { noPhone: true, tag: sent ? '✓' : '', tagc: 'g', btn: `<button class="btn sm o" data-act="draft" data-id="${l.id}" data-tpl="${A.ak.scope === 'kein' ? 'winback' : 'aktion2027'}">Mail</button>` })).join('') || '<p class="muted">Niemand mehr offen. 🎉</p>'}</section>`;
}

/* ---------- Auswertung ---------- */
function viewAuswertung() {
  const now = new Date(), byDay = {};
  for (const l of A.leads) for (const c of l.calls) if (c.mine) { const k = fmtD(c.date, { day: '2-digit', month: '2-digit' }); byDay[k] = (byDay[k] || 0) + 1; }
  const days = [...Array(14)].map((_, i) => new Date(startOfDay().getTime() - (13 - i) * DAY));
  const vals = days.map((d) => byDay[fmtD(d, { day: '2-digit', month: '2-digit' })] || 0); const mx = Math.max(A.settings.goalCallsDay, ...vals);
  const fc = forecast(); const lq = listQuality(A.leads, A.S.lists, A.settings);
  const dups = duplicates(A.leads); const bds = upcomingBirthdays(A.leads, 30);
  const refs = A.leads.filter((l) => l.stage === 'bezahlt' && !l.comments.some((c) => c.kind === 'ref' || /Empfehlung/.test(c.what || '')));
  const asleep = A.leads.filter((l) => l.ampel.t === 'eingeschlafen').length;
  return `<div class="head"><div><h1>Auswertung</h1><p class="sub">Aus deinen Anrufen und Trello-Listen berechnet</p></div></div>
  <div class="kpis">${kpi('Anrufe 14 Tage', vals.reduce((a, b) => a + b, 0), 'Ø ' + Math.round(vals.reduce((a, b) => a + b, 0) / 10) + ' pro Arbeitstag')}${kpi('Termine diesen Monat', fc.termine)}${kpi('Abschlussquote', Math.round(fc.quote * 100) + ' %', A.settings.quote ? 'aus Einstellungen' : 'aus deinen Listen')}${kpi('Prognose Monat', eur(fc.value), 'bei ' + eur(A.settings.commission) + ' je Abschluss', 'gr')}</div>
  <div class="cols">${card('📞 Anrufe pro Tag', `<div class="days">${days.map((d, i) => `<div title="${vals[i]} Anrufe"><i style="height:${Math.round((vals[i] / mx) * 90) + 2}px" class="${vals[i] >= A.settings.goalCallsDay ? 'ok' : ''}"></i><span>${d.getDate()}</span></div>`).join('')}</div><p class="muted">Ziel: ${A.settings.goalCallsDay} pro Tag (grün = erreicht)</p>`)}
  ${card('🕐 Beste Anrufzeit', bestTimeHtml())}</div>
  ${card('📊 Lead-Qualität je Liste', `<div class="scroll"><table class="tbl"><tr><th>Liste</th><th>Leads</th><th>angerufen</th><th>erreicht</th><th>Termine</th><th>bezahlt</th><th>€ je Lead</th><th>Kosten gesamt</th><th>€ je Termin</th><th>€ je Abschluss</th></tr>
    ${lq.map((r) => `<tr><td>${esc(r.name)}</td><td>${r.n}</td><td>${Math.round((r.called / r.n) * 100)} %</td><td>${Math.round((r.reached / r.n) * 100)} %</td><td>${r.termin}</td><td>${r.won}</td><td><input type="number" class="num" min="0" step="0.5" value="${r.cost || ''}" data-act="cost" data-list="${r.id}" placeholder="0"></td><td>${r.cost ? eur(r.total) : ''}</td><td>${r.perTermin ? eur(r.perTermin) : ''}</td><td>${r.perWon ? eur(r.perWon) : ''}</td></tr>`).join('')}</table></div>`)}
  <div class="cols">
    ${card(`👯 Dubletten (${dups.length})`, dups.slice(0, 30).map((g) => `<div class="dup">${g.map((l) => `<div class="row"><div class="t" data-act="open" data-id="${l.id}"><b>${esc(l.name)}</b><span>${esc(l.listName)} · ${esc(l.phone || l.email)} · ${l.comments.length} Einträge</span></div><button class="btn sm o" data-act="archive" data-id="${l.id}">Archivieren</button></div>`).join('')}</div>`).join('') || '<p class="muted">Keine doppelten Leads.</p>')}
    <div>${card('🎂 Geburtstage (30 Tage)', bds.map((b) => leadRow(b.l, `${fmtD(b.date, { day: '2-digit', month: '2-digit' })} · wird ${b.age}`, { noPhone: true, btn: `<button class="btn sm o" data-act="draft" data-id="${b.l.id}" data-tpl="${b.l.waNum ? 'wa_geburtstag' : 'geburtstag'}">Gruß</button>` })).join('') || '<p class="muted">Keine Geburtstage.</p>')}
    ${card(`🤝 Empfehlung anfragen (${refs.length})`, refs.slice(0, 20).map((l) => leadRow(l, 'Kunde, noch nicht nach Empfehlung gefragt', { noPhone: true, btn: `<button class="btn sm o" data-act="draft" data-id="${l.id}" data-tpl="${l.waNum ? 'wa_empfehlung' : 'empfehlung'}">Anfragen</button>` })).join('') || '<p class="muted">Alle Kunden gefragt.</p>')}
    ${card('😴 Eingeschlafen', `<p>${asleep} Leads ohne Kontakt seit über 3 Wochen.</p><button class="btn o sm" data-act="showAmp" data-a="r">Anzeigen</button>`)}</div>
  </div>`;
}

/* ---------- Mehr (Handy) ---------- */
function viewMehr() {
  return `<div class="head"><h1>Mehr</h1></div><section class="card menu">${[['termine', '📅', 'Termine & Wochenplan'], ['vorlagen', '📝', 'Vorlagen'], ['aktion', '✉️', 'Aktion 2027'], ['auswertung', '📈', 'Auswertung'], ['einstellungen', '⚙️', 'Einstellungen']].map(([k, i, n]) => `<a class="row" href="#/${k}"><span class="mi">${i}</span><div class="t"><b>${n}</b></div>›</a>`).join('')}</section>`;
}
