/* Lead-Cockpit für Trello · Version 1.5.1: Suche
 * Telefonnummern in jeder Schreibweise (0151, +49 151, 49151, 0049151, 490151) und Treffer aus allen Trello-Boards.
 * Die anderen Boards werden nur gelesen. Die Kopie liegt auf diesem Gerät, damit die Suche schnell ist und offline geht.
 */
'use strict';
feat('searchAll', '🔎 Suche findet auch Leads aus deinen anderen Trello-Boards', 'Allgemein');

/* ---------- Telefonnummern vergleichen ---------- */
/* Sieht die Eingabe wie eine Nummer aus? raw = nur Ziffern, rest = ohne Landesvorwahl und führende Null */
function phoneQuery(q) {
  const t = String(q || '').trim();
  if (!/^[+\d][\d\s+\-\/().]*$|^\([\d\s+\-\/().]+$/.test(t)) return null;
  const raw = t.replace(/\D/g, ''); if (raw.length < 3) return null;
  const m = raw.match(/^(?:0049|49|0)0*(\d*)$/);
  return { raw, rest: m ? m[1] : '' };
}
function numHit(num, pq) {
  const n = normPhone(num); if (!n || !pq) return false;
  if (n.startsWith('+')) return n.slice(1).includes(pq.raw.replace(/^00/, '')); // Ausland
  return n.includes(pq.raw) || (pq.rest.length >= 2 && n.slice(1).startsWith(pq.rest));
}
/* Nummern im Fließtext, z. B. eine Rückrufnummer in einer Notiz */
const textHit = (text, pq) => !!pq && (String(text || '').match(/[+(]?\d[\d \/()\-]{5,}\d/g) || []).some((x) => numHit(x, pq));
function leadHit(l, q) {
  q = String(q || '').trim().toLowerCase(); if (!q) return true;
  const has = (s) => String(s || '').toLowerCase().includes(q);
  if (has(l.name) || has(l.email) || has(l.insurer)) return true;
  const pq = phoneQuery(q), c = l.card || {};
  if (pq) return numHit(l.phone, pq) || numHit(l.phone2, pq) || textHit(c.name, pq) || textHit(c.desc, pq);
  return has(c.name);
}

/* ---------- Andere Boards ---------- */
const OB = { boards: null, at: 0, for: '', busy: false, failed: 0, tried: 0, waiting: new Set() };
const OB_KEY = 'otherBoards', OB_FRESH = 10 * 60e3;
const obParse = (b) => { const ln = Object.fromEntries(b.lists.map((x) => [x.id, x.name])); return { ...b, leads: b.cards.filter((c) => !/^⚙️ Lead-Cockpit/.test(c.name)).map((c) => ({ ...parseCard(c), id: c.id, card: c, url: c.shortUrl, listName: ln[c.idList] || 'archivierte Liste', board: b.name, shortLink: b.shortLink })) }; };
const obActive = (b) => b.shortLink === A.settings.boardId || !!(A.S && A.S.board.shortLink === b.shortLink);
const obList = () => (OB.boards || []).filter((b) => !obActive(b));
/* Nach einem Board-Wechsel fehlt das vorher aktive Board, darum dann neu laden */
const obStale = () => !OB.boards || Date.now() - OB.at > OB_FRESH || OB.for !== A.settings.boardId;
async function loadOtherBoards() {
  const token = Trello.token, active = A.settings.boardId;
  if (OB.busy || (Date.now() - OB.tried < 60e3 && OB.triedFor === active)) return;
  OB.busy = true;
  const show = () => { OB.waiting.forEach((f) => f()); };
  try {
    if (!OB.boards) { const c = await db.get(OB_KEY, null); if (c && c.boards) { OB.boards = c.boards.map(obParse); OB.at = c.at; OB.for = c.for; show(); } }
    if (navigator.onLine && obStale()) {
      OB.tried = Date.now(); OB.triedFor = active; OB.failed = 0;
      const all = await Trello.boards(); const old = Object.fromEntries((OB.boards || []).map((b) => [b.shortLink, b]));
      const todo = all.filter((b) => !obActive(b)), got = {}; // das aktive Board kommt aus dem normalen Abgleich
      const next = async () => { for (let b; (b = todo.shift());) { try { const r = await Trello.searchBoard(b.shortLink); got[b.shortLink] = obParse({ name: b.name, shortLink: b.shortLink, url: b.url, ...r }); } catch (e) { console.warn('Board nicht lesbar', b.name, e); OB.failed++; } } };
      await Promise.all([next(), next(), next()]);
      if (Trello.token !== token) return; // inzwischen abgemeldet
      OB.boards = all.map((b) => got[b.shortLink] || old[b.shortLink]).filter(Boolean); OB.at = Date.now(); OB.for = active;
      await db.set(OB_KEY, { at: OB.at, for: active, boards: OB.boards.map(({ leads, ...b }) => b) });
    }
  } catch (e) { console.warn(e); OB.failed = OB.failed || 1; } finally { OB.busy = false; show(); OB.waiting.clear(); }
}
function forgetOtherBoards() { OB.boards = null; OB.at = 0; OB.tried = 0; db.set(OB_KEY, null); }
/* Treffer aus den anderen Boards. again wird aufgerufen, sobald neue Daten da sind. */
function otherBoardsHtml(q, again) {
  q = String(q || '').trim();
  if (!on('searchAll') || DEMO || q.length < 2) return '';
  if (obStale()) { if (again) OB.waiting.add(again); loadOtherBoards(); }
  const hits = []; for (const b of obList()) for (const l of b.leads) if (leadHit(l, q)) hits.push(l);
  const rows = hits.slice(0, 15).map((l) => `<div class="row lead" data-act="obOpen" data-ob="${esc(l.id)}">
    <div class="t"><b>${esc(l.name)}</b><span>${esc([`${l.board} › ${l.listName}`, l.insurer, l.phone].filter(Boolean).join(' · '))}</span></div>
    <span class="acts">${l.phone ? `<button class="ib" data-act="copy" data-v="${esc(l.phone)}" title="Nummer kopieren">📋</button><a class="ib pr" href="tel:${esc(l.phone)}" data-act="called" title="Anrufen">📞</a>` : ''}</span></div>`).join('');
  const info = OB.busy ? '<p class="muted"><span class="spin s"></span> Andere Boards werden durchsucht …</p>' : OB.failed ? '<p class="muted">Nicht alle anderen Boards konnten geladen werden.</p>' : '';
  if (!rows && !info) return '';
  return `<h4>🗂️ In anderen Boards${hits.length ? ` (${hits.length})` : ''}</h4>${rows}${hits.length > 15 ? '<p class="muted">Es gibt mehr Treffer. Bitte genauer suchen.</p>' : ''}${info}`;
}
const obFind = (id) => { for (const b of obList()) { const l = b.leads.find((x) => x.id === id); if (l) return l; } return null; };
Object.assign(ACT, {
  obOpen: (d) => {
    const l = obFind(d.ob); if (!l) return;
    const rows = [['Board', l.board], ['Liste', l.listName], ['Telefon 2', l.phone2], ['E-Mail', l.email], ['Gesellschaft', l.insurer], ['Tarif', l.tariff], ['Beitrag', l.premium], ['Beruf', l.job], ['Geburtstag', l.birth && `${fmtD(new Date(l.birth))} (${l.age})`], ['PLZ', l.zip], ['Eingang', l.inDate && fmtD(new Date(l.inDate))]].filter(([, v]) => v);
    dialog(`<h2>${esc(l.name)}</h2><p class="sub">Dieser Lead liegt in einem anderen Board.</p>
      ${l.phone ? `<div class="row-btns wrap"><button class="btn o" data-act="copy" data-v="${esc(l.phone)}">📋 ${esc(l.phone)}</button><a class="btn" href="tel:${esc(l.phone)}" data-act="called">📞 Anrufen</a></div>` : ''}
      <table class="kv">${rows.map(([k, v]) => `<tr><td>${k}</td><td>${esc(v)}</td></tr>`).join('')}</table>
      <div class="row-btns wrap"><button class="btn o" data-act="closeDlg">Schließen</button><a class="btn o" href="${esc(l.url)}" target="_blank" rel="noopener">In Trello öffnen ↗</a><button class="btn" data-act="obSwitch" data-ob="${esc(l.id)}">Zu diesem Board wechseln</button></div>`);
  },
  obSwitch: async (d) => {
    const l = obFind(d.ob); if (!l) return;
    closeDlg(); A.lead = null; renderLead();
    // wie beim Board-Wechsel in den Einstellungen
    saveSettings({ boardId: l.shortLink }); A.S = null; A.leads = []; A.byId = {}; A.newIds = null; localStorage.removeItem('lc.scard'); ensureD(); dPulled = 0; render();
    await loadCache(); render(); await sync(true);
    if (A.byId[l.id]) openLead(l.id);
    toast(`Board gewechselt: ${l.board}`);
  },
});
