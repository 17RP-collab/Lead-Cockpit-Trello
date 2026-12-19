/* Lead-Cockpit für Trello · Version 1.4 (Ideen 1 bis 44, soweit noch nicht vorhanden)
 * Heute kompakt, Dubletten-Warnung, Tages-Bilanz, Stern-Leads, Ziel-Balken im Anruf-Modus, zuletzt angerufen,
 * große Tasten, Doppelklick-Sperre, Aufwärmen, Stimmung, Entscheider, Region, Einwand-Statistik, Gewinn-Chronik,
 * mehr Wiedervorlage-Knöpfe, Lead-Wärme, Sammel-Verschieben, Zwei-Geräte-Hinweis, Schnell-Rückruf,
 * Übungsmodus, ruhige Tage, Kontakt-Limit, Tipp des Tages, Schnell-Filter, Zusammenführen, Wochen-Streak, Serien-Nachricht.
 * Ruft am Ende boot() auf.
 */
'use strict';
[['heuteKompakt', '📌 Heute: Knopf „Nur Rückrufe und Termine“', 'Heute'], ['dupWarn', '👯 Dubletten-Warnung in Akte und Anruf-Modus', 'Lead-Akte'], ['bilanz', '📊 Tages-Bilanz als Kurzkarte', 'Heute'],
 ['stars', '⭐ Stern-Leads und „Heute unbedingt“ (Taste S)', 'Heute'], ['goalBar', '🎯 Tagesziel-Balken im Anruf-Modus', 'Anruf-Modus'], ['recent', '🕘 Zuletzt angerufen', 'Heute'],
 ['bigBtns', '👆 Große Ergebnis-Tasten (fürs Handy)', 'Anruf-Modus'], ['dblLock', '🔒 Doppelklick-Sperre bei Ergebnissen', 'Anruf-Modus'], ['warmup', '🔥 Aufwärmen: 3 Tipps vor dem ersten Anruf des Tages', 'Anruf-Modus'],
 ['mood', '🙂 Stimmung und Entscheider am Lead', 'Lead-Akte'], ['region', '📍 Filter nach Region (PLZ)', 'Anruf-Durchlauf'], ['objStats', '📊 Einwand-Statistik', 'Anruf-Modus'],
 ['wins', '🏆 Gewinn-Chronik und Wochen-Streak', 'Heute'], ['wvMore', '🔁 Mehr Wiedervorlage-Knöpfe (nächster Montag, nach Urlaub)', 'Anruf-Modus'], ['warmth', '🌡️ Lead-Wärme an jeder Zeile', 'Allgemein'],
 ['bulkMove', '📦 Sammel-Verschieben im Durchlauf', 'Anruf-Durchlauf'], ['twoDev', '📱 Hinweis, wenn ein anderes Gerät neuere Daten hat', 'Allgemein'], ['quickRetry', '↻ Schnell-Rückruf nach Mailbox', 'Anruf-Modus'],
 ['quietDays', '🌴 Ruhige Tage: Wochenende und Feiertage in Nachfass-Reihen überspringen', 'Anruf-Modus'], ['contactLimit', '✋ Kontakt-Limit: Hinweis ab 2 Anrufen am selben Tag', 'Anruf-Modus'],
 ['tip', '💡 Tipp des Tages aus deinen besten Gesprächen', 'Heute'], ['quickFilter', '⚡ Schnell-Filter in Alle Leads', 'Allgemein'], ['merge', '🔗 Dubletten zusammenführen', 'Auswertung'], ['series', '💬 Serien-Nachricht im Durchlauf', 'Anruf-Durchlauf'],
].forEach(([k, l, g]) => feat(k, l, g));

function isHoliday(d) { return on('quietDays') && HOLI(d.getFullYear()).includes(d.toDateString()); }
const isRestDay = (d) => d.getDay() === 0 || d.getDay() === 6 || isHoliday(d);

/* ---------- 32 Übungsmodus (Beispieldaten, nichts geht nach Trello oder Google) ---------- */
const DEMO = localStorage.getItem('lc.demo') === '1';
if (DEMO) {
  const demoData = () => {
    const now = Date.now(), Dd = 864e5, hex = (t) => Math.floor(t / 1000).toString(16).padStart(8, '0'); let n = 0;
    const id = (t = now - 40 * Dd) => hex(t) + 'de' + String(++n).padStart(14, '0');
    const lists = ['Leads Dezember', 'AXA-Kunden', 'Termin', 'Mandat versendet', 'Angebot da', 'Bezahlt', 'Kein Interesse'].map((name, i) => ({ id: id(), name, pos: (i + 1) * 16384 }));
    const L = Object.fromEntries(lists.map((l) => [l.name, l.id]));
    const me = { id: 'demo0000000000000000me01', fullName: 'Übungsnutzer', username: 'uebung', initials: 'ÜB' };
    const ins = ['AXA', 'Debeka', 'Gothaer', 'Allianz', 'DKV', 'Signal Iduna'], prem = ['unter 450 €', '450 € bis 1000 €', 'über 1000 €'];
    const first = ['Anna', 'Bernd', 'Clara', 'Dieter', 'Eva', 'Frank', 'Gabi', 'Hans', 'Ina', 'Jörg', 'Karin', 'Lutz', 'Mia', 'Nils', 'Olga', 'Paul', 'Rita', 'Sven', 'Tina', 'Uwe'];
    const cards = [], actions = [];
    first.forEach((f, i) => {
      const t = now - (1 + i * 3) * Dd, cid = id(t);
      const list = i < 9 ? L['Leads Dezember'] : i < 12 ? L['AXA-Kunden'] : i < 14 ? L['Termin'] : i < 15 ? L['Mandat versendet'] : i < 16 ? L['Angebot da'] : i < 17 ? L['Bezahlt'] : L['Kein Interesse'];
      cards.push({ id: cid, name: [new Date(t).toLocaleDateString('de-DE'), 'Privat versichert', f, 'Beispiel', `${f.toLowerCase()}.beispiel@example.com`, '0151 0000 00' + String(i).padStart(2, '0'), '', '1011' + (i % 10), 'Angestellte', `1${i % 9}.0${(i % 9) + 1}.19${60 + i}`, ins[i % 6], '', prem[i % 3], '500', i % 2 ? 'über 10 Jahre' : '3 Jahre'].join('\t'), desc: '', idList: list, due: i === 1 ? new Date(now - 3600e3).toISOString() : i === 12 ? new Date(now + 3 * 3600e3).toISOString() : null, dueComplete: false, labels: [], idLabels: i === 2 ? ['demolabelhot'] : [], dateLastActivity: new Date(t).toISOString(), shortUrl: '#', pos: i, checklists: [], attachments: [] });
      actions.push({ id: id(t), type: 'createCard', date: new Date(t).toISOString(), data: { card: { id: cid }, list: { id: list } } });
      const c = (text, dt) => actions.push({ id: id(dt), type: 'commentCard', date: new Date(dt).toISOString(), data: { card: { id: cid }, text }, idMemberCreator: me.id, memberCreator: { fullName: me.fullName, initials: me.initials } });
      if (i >= 3 && i < 8) for (let k = 0; k < i - 2; k++) c(k % 2 ? '📞 Anruf: Mailbox' : '📞 Anruf: Nicht erreicht', now - (10 - k) * Dd);
      if (i === 4) c('Ist abends besser erreichbar, ab 18 Uhr', now - 5 * Dd);
      if (i === 12) c('📞 Anruf: Termin gemacht\nHat das Erhöhungsschreiben schon', now - 2 * Dd);
      if (i >= 17) c('📞 Anruf: Kein Interesse\nGrund: Zufrieden mit Tarif', now - 4 * Dd);
    });
    return { me, board: { id: 'demoboard', name: 'Übungs-Board', shortLink: 'demo', url: '#', lists, labels: [{ id: 'demolabelhot', name: '🔥 Hot', color: 'red' }], members: [me] }, cards, actions };
  };
  const DM = demoData();
  Trello.token = Trello.token || 'demo';
  Trello.req = async (method, path) => {
    if (method !== 'GET') return { id: 'demo' + Date.now(), name: '', closed: true, checkItems: [] };
    if (path === '/members/me') return DM.me;
    if (path.endsWith('/cards/open')) return DM.cards;
    if (path.endsWith('/cards/closed')) return [];
    if (path.endsWith('/actions')) return DM.actions;
    if (path.startsWith('/boards/')) return DM.board;
    if (path === '/members/me/boards') return [{ name: DM.board.name, shortLink: 'demo' }];
    return {};
  };
  Outbox.push = async () => 'demo';
  Outbox.flush = async () => {};
  calendarSave = async () => 'none';
  driveBackup = async () => toast('Im Übungsmodus gibt es kein Drive-Backup.', true);
  autoBackup = () => {};
  const _ls = loadSettings;
  loadSettings = function () { _ls(); try { A.settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('lc.demo.settings') || '{}') }; } catch { A.settings = { ...DEFAULTS }; } A.settings.boardId = 'demo'; if (!Trello.token) Trello.token = 'demo'; ensureD(); };
  saveSettings = function (patch) { Object.assign(A.settings, patch || {}); A.settings.boardId = 'demo'; localStorage.setItem('lc.demo.settings', JSON.stringify(A.settings)); applyTheme(); };
}

/* ---------- 38 Ruhige Tage in der Nachfass-Reihe ---------- */
const _nfStep13 = nfStep;
nfStep = function (l, now, s) {
  const r = _nfStep13(l, now, s);
  if (r && on('quietDays')) { let a = new Date(r.at); while (isRestDay(a)) a = new Date(+a + DAY); if (+a !== +r.at) { r.at = a; r.dueNow = a <= now; } }
  return r;
};

/* ---------- Hilfen ---------- */
const starred = (l) => !!(D.stars || {})[l.id];
function dupsOf(l) {
  const p = (l.phone || '').replace(/\D/g, '').slice(-8), e = (l.email || '').toLowerCase(), nm = l.name.toLowerCase();
  return A.leads.filter((x) => x.id !== l.id && ((p.length >= 8 && (x.phone || '').replace(/\D/g, '').slice(-8) === p) || (e && (x.email || '').toLowerCase() === e) || (nm.length > 5 && x.name.toLowerCase() === nm)));
}
function warmth(l) {
  if (closedStage(l) || l.stage !== 'lead' && l.stage !== 'termin') return '';
  const last = Math.max(+(l.lastContact || 0), +(l.lastCall || 0), +(l.reached || 0));
  if (l.hot || (l.reached && Date.now() - l.reached < 14 * DAY)) return '🔥';
  if (!l.attempts) return '';
  return Date.now() - last < 21 * DAY ? '🌤' : '❄️';
}
const callsToday = () => A.leads.reduce((n, l) => n + l.calls.filter((c) => c.mine && sameDay(c.date, new Date())).length, 0);
function streak() {
  const by = myCallsByDay(A.leads); const goal = +A.settings.goalCallsDay || 30; let n = 0; let d = startOfDay();
  if ((by[d.toISOString().slice(0, 10)] || 0) < goal) d = new Date(+d - DAY);
  for (let k = 0; k < 120; k++, d = new Date(+d - DAY)) {
    if (isRestDay(d)) continue;
    const c = Object.entries(by).filter(([key]) => sameDay(new Date(key), d)).reduce((a, [, v]) => a + v, 0);
    if (c >= goal) n++; else break;
  }
  return n;
}
const WARMUP = ['Lächeln beim Wählen. Man hört es am Telefon.', 'Frag früh nach dem Termin: „Passt Ihnen eher morgen oder übermorgen?“', 'Nenne den Grund im ersten Satz: Beitrag bei der eigenen Gesellschaft senken, Tarifoptimierung nach § 204 VVG.', 'Nach dem dritten Fehlversuch lieber eine WhatsApp schicken.', 'Steh beim Telefonieren auf. Die Stimme klingt wacher.', 'Notiere direkt nach dem Gespräch zwei Stichpunkte, dann 🧾.', 'Ein Einwand ist oft eine Frage. Erst verstehen, dann antworten.', 'Ruf neue Leads innerhalb von 5 Minuten an. Dann sind sie am besten erreichbar.'];
const pick3 = () => { const s = new Date().getDate(); return [0, 1, 2].map((i) => WARMUP[(s + i * 3) % WARMUP.length]); };
function tipOfDay() {
  const good = []; for (const l of A.leads) for (const c of l.calls) if (c.mine && c.result === 'Termin gemacht' && c.note && !/^Grund:/.test(c.note)) good.push({ l, t: c.note.replace(/\n/g, ' ') });
  const ou = Object.entries(LOC.objUse || {}).filter(([, v]) => v.ok).sort((a, b) => b[1].ok - a[1].ok)[0];
  if (good.length) { const g = good[new Date().getDate() % good.length]; return `Aus deinem Termin mit ${esc(g.l.name)}: „${esc(g.t.slice(0, 160))}“`; }
  if (ou) return `Dein erfolgreichster Einwand: „${esc(ou[0])}“, ${ou[1].ok}× danach erreicht oder Termin.`;
  return esc(WARMUP[new Date().getDate() % WARMUP.length]);
}

/* ---------- Lead-Zeile: Stern und Wärme ---------- */
const _leadRow13 = leadRow;
leadRow = function (l, why, opt = {}) {
  let h = _leadRow13(l, why, opt);
  const extra = (on('stars') && starred(l) ? ' ⭐' : '') + (on('warmth') ? (warmth(l) ? ' ' + warmth(l) : '') : '');
  if (extra) h = h.replace(`<b>${esc(l.name)}${l.hot ? ' 🔥' : ''}</b>`, `<b>${esc(l.name)}${l.hot ? ' 🔥' : ''}${extra}</b>`);
  return h;
};

/* ---------- Heute ---------- */
V.kompakt = false;
const _viewHeute13 = viewHeute;
viewHeute = function () {
  if (V.kompakt && on('heuteKompakt')) {
    const now = new Date(); const due = A.leads.filter((l) => l.dueToday).sort((a, b) => a.due - b.due);
    return `<div class="head"><div><h1>Heute: Rückrufe und Termine</h1><p class="sub">${fmtD(now, { weekday: 'long', day: '2-digit', month: 'long' })} · ${due.length} Einträge</p></div><button class="btn o" data-act="kompakt">Alles zeigen</button></div>
      <section class="card list">${due.map((l) => leadRow(l, (l.stage === 'termin' ? '📅 Termin ' : '🔁 Rückruf ') + fmtT(l.due) + (l.overdue ? ' · überfällig' : ''))).join('') || '<p class="muted">Heute nichts fällig. 🎉</p>'}</section>`;
  }
  let h = _viewHeute13();
  const now = new Date(), top = [], right = [];
  if (on('heuteKompakt')) h = h.replace('<a class="btn big" href="#/anruf">', '<button class="btn o" data-act="kompakt">📌 Nur Rückrufe und Termine</button> <a class="btn big" href="#/anruf">');
  if (on('bilanz') || on('wins')) {
    const st = weekStats(startOfDay(), new Date(+startOfDay() + DAY));
    const parts = [];
    if (on('bilanz')) parts.push(`📊 Heute: <b>${st.calls}</b> Anrufe · <b>${st.reached}</b> erreicht · <b>${st.termin}</b> Termine`);
    if (on('wins')) { const s = streak(); if (s) parts.push(`🔥 ${s} Arbeitstag${s > 1 ? 'e' : ''} in Folge Anrufziel erreicht`); }
    top.push(`<div class="bilanz">${parts.join('<span class="sep">·</span>')}</div>`);
  }
  if (on('stars')) { const st = A.leads.filter(starred); if (st.length) top.push(card(`⭐ Heute unbedingt (${st.length})`, st.map((l) => leadRow(l, whyText(l))).join(''))); }
  if (on('tip')) right.push(card('💡 Tipp des Tages', `<p>${tipOfDay()}</p>`));
  if (on('wins')) {
    const w0 = startOfWeek(now); const wins = []; for (const l of A.leads) for (const c of l.comments) if (c.mine && isTerm(c) && c.date >= w0 && c.kind === 'call') wins.push({ l, c });
    if (wins.length) right.push(card(`🏆 Deine Termine diese Woche (${wins.length})`, wins.sort((a, b) => b.c.date - a.c.date).map(({ l, c }) => leadRow(l, fmtDT(c.date), { noPhone: true })).join('')));
  }
  if (on('recent')) {
    const r = []; for (const l of A.leads) { const c = l.calls.find((x) => x.mine); if (c && Date.now() - c.date < 3 * DAY) r.push({ l, c }); }
    if (r.length) right.push(card('🕘 Zuletzt angerufen', r.sort((a, b) => b.c.date - a.c.date).slice(0, 8).map(({ l, c }) => leadRow(l, `${resIcon(c.result) || ''} ${c.result} · ${rel(c.date)}`)).join('')));
  }
  if (on('dupWarn')) { const dn = duplicates(A.leads).length; if (dn) right.push(`<div class="banner">👯 ${dn} mögliche Dubletten. <a href="#/auswertung">Ansehen</a></div>`); }
  h = insAfter(h, '<div class="kpis">', top.join(''));
  const p = h.lastIndexOf('</div>\n  </div>'); if (p >= 0) h = h.slice(0, p) + right.join('') + h.slice(p); else h += right.join('');
  return h;
};

/* ---------- Anruf-Modus ---------- */
const _viewAnruf13 = viewAnruf;
viewAnruf = function () {
  let h = _viewAnruf13();
  const l = A.byId[curId()];
  const pre = [];
  if (on('goalBar')) { const c = callsToday(), g = +A.settings.goalCallsDay || 30; pre.push(`<div class="goalbar"><span>🎯 ${c} von ${g} Anrufen heute</span>${bar(c, g)}</div>`); }
  if (on('warmup') && LOC.warm !== todayKey() && !callsToday()) pre.push(`<div class="banner warm">🔥 <b>Aufwärmen:</b> ${pick3().map((t) => esc(t)).join(' · ')} <button class="btn sm o" data-act="warmOk">Los geht's</button></div>`);
  if (on('quickRetry') && V.prevMiss && A.byId[V.prevMiss] && V.prevMiss !== (l && l.id)) { const p = A.byId[V.prevMiss]; pre.push(`<div class="banner">↻ ${esc(p.name)} nicht erreicht. <button class="btn sm o" data-act="retry" data-id="${p.id}">Später in diesem Durchlauf nochmal</button>${p.waNum ? ` <button class="btn sm o" data-act="waVar" data-id="${p.id}" data-i="0">💬 Kurz-WhatsApp</button>` : ''} <button class="x" data-act="retryHide">✕</button></div>`); }
  if (l) {
    if (on('contactLimit')) { const n = l.calls.filter((c) => sameDay(c.date, new Date())).length; if (n >= 2) pre.push(`<div class="banner warn">✋ ${esc(l.name)} wurde heute schon ${n}× angerufen. Lieber morgen oder per WhatsApp?</div>`); }
    if (on('dupWarn')) { const d = dupsOf(l); if (d.length) pre.push(`<div class="banner">👯 Mögliche Dublette: ${d.slice(0, 3).map((x) => `<button class="lnk" data-act="open" data-id="${x.id}">${esc(x.name)} (${esc(x.listName)})</button>`).join(', ')}</div>`); }
    if (on('mood')) {
      const m = (D.mood || {})[l.id], dc = (D.decider || {})[l.id];
      h = h.replace('<div class="bigphone">', `<div class="moodrow">${MOODS.map((x) => `<button class="chip${m === x ? ' on' : ''}" data-act="moodSet" data-id="${l.id}" data-m="${x}">${x}</button>`).join('')}<input id="dec-${l.id}" data-dec="${l.id}" placeholder="👥 Entscheider (z. B. Ehefrau Maria)" value="${esc(dc || '')}"></div><div class="bigphone">`);
    }
    if (on('stars')) h = h.replace(`<h2><a data-act="open" data-id="${l.id}">`, `<h2><button class="star${starred(l) ? ' on' : ''}" data-act="star" data-id="${l.id}" title="Stern (Taste S)">${starred(l) ? '⭐' : '☆'}</button> <a data-act="open" data-id="${l.id}">`);
    if (on('objStats')) { const ou = Object.entries(LOC.objUse || {}).sort((a, b) => b[1].n - a[1].n).slice(0, 5); if (ou.length) h = h.replace('<details><summary class="muted">＋ Eigener Einwand', `<p class="muted objstat">📊 Am häufigsten: ${ou.map(([o, v]) => `${esc(o)} ${v.n}× (danach erreicht oder Termin: ${v.ok})`).join(' · ')}</p><details><summary class="muted">＋ Eigener Einwand`); }
  }
  if (on('bigBtns')) h = h.replace('<div class="res big">', '<div class="res big huge">');
  return insAfter(h, '<div class="cols call">', pre.join(''));
};
const MOODS = ['😊 freundlich', '🤨 skeptisch', '⏱️ eilig', '😠 genervt'];
let lastRes = { r: '', at: 0 };
const _callResult13 = callResult;
callResult = async function (r, reason) {
  const id = curId();
  if (on('dblLock') && reason === undefined && lastRes.r === r && Date.now() - lastRes.at < 1200) return;
  lastRes = { r, at: Date.now() };
  if (on('objStats') && (r === 'Termin gemacht' || r === 'Erreicht') && V.objPicked && V.objPicked.id === id) { for (const o of V.objPicked.list) { const u = (LOC.objUse = LOC.objUse || {})[o] = LOC.objUse[o] || { n: 0, ok: 0 }; u.ok++; } saveLOC(); }
  if (r === 'Mailbox' || r === 'Nicht erreicht') V.prevMiss = id;
  return _callResult13(r, reason);
};
const _actResult13 = ACT.result;
ACT.result = (d) => { if (on('dblLock') && lastRes.r === d.r && Date.now() - lastRes.at < 1200) return; lastRes = { r: d.r, at: Date.now() }; return _actResult13(d); };
const _objPick13 = ACT.objPick;
ACT.objPick = (d) => {
  const o = objAll()[+d.i]; const id = curId();
  if (o && on('objStats') && V.obj !== +d.i) { const u = (LOC.objUse = LOC.objUse || {})[o[0]] = LOC.objUse[o[0]] || { n: 0, ok: 0 }; u.n++; saveLOC(); if (!V.objPicked || V.objPicked.id !== id) V.objPicked = { id, list: [] }; if (!V.objPicked.list.includes(o[0])) V.objPicked.list.push(o[0]); }
  return _objPick13(d);
};

/* ---------- Wiedervorlage: mehr Knöpfe ---------- */
const _terminDialog13 = terminDialog;
terminDialog = async function (l, wv, done) {
  await _terminDialog13(l, wv, done);
  if (wv && on('wvMore')) { const q = $('#dlg .qn'); if (q) { const t = new Date(); const toMon = ((8 - t.getDay()) % 7) || 7; q.insertAdjacentHTML('beforeend', `<button class="chip" data-act="wvQuick" data-d="${toMon}">Nächster Montag</button><button class="chip" data-act="wvQuick" data-d="21">Nach Urlaub (3 Wochen)</button>`); } }
};

/* ---------- Lead-Akte: Stern, Stimmung, Entscheider, Dubletten ---------- */
const _renderLead13 = renderLead;
renderLead = function () {
  _renderLead13();
  const l = A.byId[A.lead]; const sh = $('#sheet .sheet'); if (!l || !sh) return;
  if (on('stars')) $('.sh-head h2', sh).insertAdjacentHTML('afterbegin', `<button class="star${starred(l) ? ' on' : ''}" data-act="star" data-id="${l.id}" title="Stern">${starred(l) ? '⭐' : '☆'}</button> `);
  if (on('dupWarn')) { const d = dupsOf(l); if (d.length) $('.sh-acts', sh).insertAdjacentHTML('afterend', `<div class="banner warn">👯 Mögliche Dublette: ${d.slice(0, 3).map((x) => `<button class="lnk" data-act="open" data-id="${x.id}">${esc(x.name)} (${esc(x.listName)})</button>`).join(', ')}${on('merge') ? ` <button class="btn sm o" data-act="mergeOpen" data-ids="${[l.id, ...d.map((x) => x.id)].join(',')}">🔗 Zusammenführen</button>` : ''}</div>`); }
  if (on('mood')) {
    const right = $('.sh-grid > div:nth-child(2)', sh); const m = (D.mood || {})[l.id];
    if (right) right.insertAdjacentHTML('afterbegin', `<h4>🙂 Stimmung und 👥 Entscheider</h4><div class="moodrow">${MOODS.map((x) => `<button class="chip${m === x ? ' on' : ''}" data-act="moodSet" data-id="${l.id}" data-m="${x}">${x}</button>`).join('')}</div><input id="decA-${l.id}" data-dec="${l.id}" placeholder="Wer entscheidet mit? (z. B. Ehefrau Maria)" value="${esc((D.decider || {})[l.id] || '')}">`);
  }
};

/* ---------- Durchlauf: Region, Sammel-Verschieben, Serien-Nachricht ---------- */
V_F0.plz = ''; V.f.plz = V.f.plz || '';
const _dlPool13 = dlPool;
dlPool = function () { const r = _dlPool13(); return on('region') && V.f.plz ? r.filter((l) => (l.zip || '').startsWith(V.f.plz)) : r; };
const _viewDurchlauf13 = viewDurchlauf;
viewDurchlauf = function () {
  let h = _viewDurchlauf13(); if (A.settings.focus) return h;
  if (on('region')) {
    const pl = {}; for (const l of A.leads) if (l.zip && /^\d{2}/.test(l.zip)) { const k = l.zip.slice(0, 2); pl[k] = (pl[k] || 0) + 1; }
    const sel = `<select data-dlf="plz">${opts(Object.keys(pl).sort().map((k) => [k, `📍 PLZ ${k}… (${pl[k]})`]), V.f.plz, 'Alle Regionen')}</select>`;
    h = h.replace('</div>\n    <div class="qn views">', sel + '</div>\n    <div class="qn views">');
  }
  const extra = [];
  if (on('bulkMove')) extra.push(`<select id="bulkList">${A.S.lists.filter((x) => !A.settings.hiddenLists.includes(x.id)).map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select><button class="btn o sm" data-act="bulkMove">📦 Markierte nach Trello-Liste verschieben</button>`);
  if (on('series')) extra.push(`<select id="serTpl">${templates().filter((t) => t.ch === 'wa').map((t) => `<option value="${t.id}">💬 ${esc(t.name)}</option>`).join('')}</select><button class="btn o sm" data-act="serStart">💬 Serie für die Liste starten</button>`);
  if (extra.length) h = h.replace('<section class="card list dlist">', `<div class="row-btns wrap dlextra">${extra.join('')}</div><section class="card list dlist">`);
  return h;
};
function serNext() {
  const s = V.ser; if (!s) return;
  const id = s.ids.shift(); if (!id) { V.ser = null; toast('Serie fertig. 🎉'); return; }
  const l = A.byId[id]; if (!l || !l.waNum) return serNext();
  draftDialog(l, s.tpl);
  const m = $('#dlg .modal'); if (m) m.insertAdjacentHTML('afterbegin', `<p class="tag">Serie: noch ${s.ids.length + 1} · <a href="#" data-act="serStop">beenden</a></p>`);
}
const _sendDraft13 = ACT.sendDraft;
ACT.sendDraft = async (d, el) => { await _sendDraft13(d, el); if (V.ser) setTimeout(serNext, 600); };

/* ---------- Leads: Schnell-Filter ---------- */
const QF = [['ne', '📵 Nicht erreicht'], ['rr', '🔁 Rückruf fällig'], ['ang', '📄 Angebot'], ['neu', '🆕 Neu'], ['star', '⭐ Stern']];
A.f.qf = '';
const _filtered13 = filtered;
filtered = function () {
  const r = _filtered13(); const k = A.f.qf; if (!k || !on('quickFilter')) return r;
  const t = { ne: DL_TESTS.ne, rr: (l) => l.dueToday && l.stage !== 'termin', ang: (l) => l.stage === 'angebot', neu: DL_TESTS.neu, star: starred }[k];
  return r.filter((l) => t(l, new Date()));
};
const _viewLeads13 = viewLeads;
viewLeads = function () {
  const h = _viewLeads13(); if (!on('quickFilter')) return h;
  return h.replace('<div class="filters">', `<div class="qn qf">${QF.map(([k, n]) => `<button class="chip${A.f.qf === k ? ' on' : ''}" data-act="qf" data-k="${k}">${n}</button>`).join('')}</div><div class="filters">`);
};

/* ---------- Auswertung: Zusammenführen ---------- */
const _viewAuswertung13 = viewAuswertung;
viewAuswertung = function () {
  let h = _viewAuswertung13(); if (!on('merge')) return h;
  return h.replace(/(<h3>👯 Dubletten \(\d+\))/, '$1 <span class="muted" style="font-size:13px">Zusammenführen: Lead öffnen, dann 🔗</span>');
};
function mergeDialog(ids) {
  const ls = ids.map((x) => A.byId[x]).filter(Boolean); if (ls.length < 2) return;
  dialog(`<h2>🔗 Zusammenführen</h2><p class="sub">Welche Karte bleibt? Die Notizen der anderen kommen als ein Kommentar in diese Karte. Die anderen Karten werden in Trello archiviert (dort jederzeit wiederherstellbar).</p>
    ${ls.map((l, i) => `<label class="chk"><input type="radio" name="mkeep" value="${l.id}" ${i === 0 ? 'checked' : ''}> <b>${esc(l.name)}</b> · ${esc(l.listName)} · ${l.attempts} Anrufe · ${l.comments.length} Einträge</label>`).join('')}
    <div class="row-btns"><button class="btn o" data-act="closeDlg">Abbrechen</button><button class="btn" data-act="mergeRun" data-ids="${ids.join(',')}">Zusammenführen</button></div>`);
}

/* ---------- 30 Zwei-Geräte-Hinweis ---------- */
const _pullD13 = pullD;
pullD = async function () { const before = D.at || 0; await _pullD13(); if (on('twoDev') && (D.at || 0) > before && before) toast('📱 Neuerer Stand von deinem anderen Gerät übernommen.'); };

/* ---------- Bedienung ---------- */
Object.assign(ACT, {
  kompakt: () => { V.kompakt = !V.kompakt; render(); },
  star: (d) => { const s = DX('stars', {}); if (s[d.id]) delete s[d.id]; else s[d.id] = Date.now(); saveD(); render(); },
  moodSet: (d) => { const m = DX('mood', {}); if (m[d.id] === d.m) delete m[d.id]; else m[d.id] = d.m; saveD(); render(); },
  warmOk: () => { LOC.warm = todayKey(); saveLOC(); render(); },
  retry: (d) => { if (A.call.q && !A.call.q.includes(d.id)) A.call.q.push(d.id); if (A.call.dl) { const L = D.lists.find((x) => x.id === A.call.dl); if (L) { delete L.res[d.id]; saveD(); } } V.prevMiss = ''; toast('Kommt am Ende des Durchlaufs nochmal.'); render(); },
  retryHide: () => { V.prevMiss = ''; render(); },
  qf: (d) => { A.f.qf = A.f.qf === d.k ? '' : d.k; A.f.limit = 100; render(); },
  bulkMove: async () => {
    const ids = [...V.sel].filter((id) => A.byId[id]); const to = $('#bulkList').value; const ln = (A.S.lists.find((x) => x.id === to) || {}).name;
    if (!ids.length) return toast('Erst Leads rechts anhaken.', true);
    if (!confirm(`${ids.length} Karten in Trello nach „${ln}“ verschieben?`)) return;
    for (const id of ids) await moveTo(A.byId[id], to);
    V.sel.clear(); toast(`${ids.length} Karten nach „${ln}“ verschoben.`); render();
  },
  serStart: () => { const L = dlActive(); const ids = L.ids.filter((id) => A.byId[id] && A.byId[id].waNum); if (!ids.length) return toast('In der Liste hat niemand eine Handynummer für WhatsApp.', true); V.ser = { ids, tpl: $('#serTpl').value }; serNext(); },
  serStop: () => { V.ser = null; closeDlg(); },
  mergeOpen: (d) => mergeDialog(d.ids.split(',')),
  mergeRun: async (d) => {
    const keep = ($('input[name=mkeep]:checked') || {}).value; const ids = d.ids.split(',').filter((x) => x !== keep && A.byId[x]); const k = A.byId[keep]; if (!k) return;
    const txt = ids.map((id) => { const o = A.byId[id]; return `🔗 Zusammengeführt mit „${o.name}“ (${o.listName}, ${o.phone || o.email || ''}):\n` + o.comments.slice().reverse().map((c) => `${fmtD(c.date)} ${c.mine ? 'Du' : c.author}: ${c.text.replace(/\n/g, ' ')}`).join('\n'); }).join('\n\n');
    await write({ t: 'comment', card: keep, text: txt.slice(0, 15000) }, ...ids.map((id) => ({ t: 'archive', card: id })));
    closeDlg(); toast(`${ids.length} Karte(n) zusammengeführt und archiviert.`);
  },
  demoOn: () => { if (!confirm('Übungsmodus starten? Die App zeigt dann Beispiel-Leads. Nichts geht nach Trello oder Google. Deine echten Daten bleiben unverändert.')) return; localStorage.setItem('lc.demo', '1'); location.hash = '#/heute'; location.reload(); },
  demoOff: () => { localStorage.removeItem('lc.demo'); location.hash = '#/heute'; location.reload(); },
});
const _viewSettings13 = viewSettings;
viewSettings = function () {
  return _viewSettings13() + card('🧪 Übungsmodus', DEMO ? '<p>Der Übungsmodus läuft. Nichts geht nach Trello oder Google.</p><button class="btn" data-act="demoOff">Übungsmodus beenden</button>' : '<p class="muted">Zum Ausprobieren und Üben mit Beispiel-Leads. Nichts geht nach Trello oder Google, deine echten Daten bleiben, wie sie sind.</p><button class="btn o" data-act="demoOn">🧪 Übungsmodus starten</button>');
};
document.addEventListener('input', (e) => { const el = e.target; if (el.dataset.dec) { const m = DX('decider', {}); const v = el.value.trim(); if (v) m[el.dataset.dec] = v; else delete m[el.dataset.dec]; saveD(); } });
document.addEventListener('keydown', (e) => {
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || e.metaKey || e.ctrlKey || e.altKey || $('#dlg').className) return;
  if (e.key.toLowerCase() === 's' && on('stars')) { const id = A.lead || (route() === 'anruf' ? curId() : ''); if (id) { e.preventDefault(); ACT.star({ id }); } }
});

/* ---------- Start ---------- */
const _render13 = render;
render = function () {
  _render13();
  let b = $('#demoBar');
  if (DEMO && !b) { document.body.insertAdjacentHTML('afterbegin', '<div id="demoBar">🧪 Übungsmodus: Beispieldaten, nichts geht nach Trello oder Google. <button class="btn sm o" data-act="demoOff">Beenden</button></div>'); }
};
try {
  const st = JSON.parse(localStorage.getItem(DEMO ? 'lc.demo.settings' : 'lc.settings') || '{}').startRoute;
  if (st && st !== 'heute' && !sessionStorage.getItem('lc.started') && (!location.hash || location.hash === '#/heute' || location.hash === '#/')) history.replaceState(null, '', location.pathname + '#/' + st);
  sessionStorage.setItem('lc.started', '1');
} catch {}
/* Gesetzter Rückruf bleibt stehen: das Anruf-Ergebnis danach überschreibt die Wiedervorlage nicht */
const _logCall13 = logCall;
logCall = async function (l, result, sec, note) {
  const cb = V.cbJust;
  if (!cb || cb.id !== l.id || cb.at < Date.now() || result === 'Kein Interesse') return _logCall13(l, result, sec, note);
  V.keepDue = l.id; V.cbJust = null;
  try { return await _logCall13(l, result, sec, note); } finally { V.keepDue = null; }
};
const _write13 = write;
write = function (...ops) { if (V.keepDue) ops = ops.filter((o) => !(o.t === 'due' && o.card === V.keepDue)); return _write13(...ops); };
/* boot() steht jetzt am Ende von v15.js */
