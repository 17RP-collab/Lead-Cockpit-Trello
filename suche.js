/* Lead-Cockpit für Trello · Version 1.5.2: Suche
 * Telefonnummern in jeder Schreibweise (0151, 0151-23, +49 151, 49151, 0049151, 490151) und Treffer aus allen Trello-Boards.
 * Die anderen Boards werden nur gelesen. Die Kopie liegt auf diesem Gerät, damit die Suche schnell ist und offline geht.
 */
'use strict';
feat('searchAll', '🔎 Suche findet auch Leads aus deinen anderen Trello-Boards', 'Allgemein');

/* ---------- Telefonnummern vergleichen ---------- */
/* Sieht die Eingabe wie eine Nummer aus? raw = nur Ziffern, rest = ohne Landesvorwahl und führende Null.
 * Auch kopierte Nummern: „Tel.: 0151…“, unsichtbare Zeichen aus WhatsApp oder Kontakten, lange Striche, Punkte. */
function phoneQuery(q) {
  const t = tidy(q).trim().replace(/^(tel|telefon|telefonnummer|mobil|mobile|handy|fon|phone|nr|nummer|rückruf)\.?\s*:?\s*(?=[+(\d])/i, '').replace(/[\s.,;]+$/, '');
  if (!/^[+(\d][\d\s+\-\/().]*$/.test(t)) return null;
  const raw = t.replace(/\D/g, ''); if (raw.length < 3) return null;
  const m = raw.match(/^(?:0049|49|0)0*(\d*)$/);
  return { raw, rest: m ? m[1] : '' };
}
function numHit(num, pq) {
  const n = normPhone(num); if (!n || !pq) return false;
  if (n.startsWith('+')) return n.slice(1).includes(pq.raw.replace(/^00/, '')); // Ausland
  return n.includes(pq.raw) || (pq.rest.length >= 2 && n.slice(1).startsWith(pq.rest));
}
/* Nummern im Fließtext, z. B. eine Rückrufnummer in einer Notiz. Stehen zwei Nummern nebeneinander, zählt jede für sich. */
const DATE_ANY = /\b\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4}\b|\b\d{4}-\d{2}-\d{2}/g;
function textHit(text, pq) {
  if (!pq || !text) return false;
  for (const m of tidy(text).replace(DATE_ANY, ' | ').matchAll(/[+(]?\d[\d \/().\-]{5,}\d/g)) {
    if (numHit(m[0], pq)) return true;
    const w = m[0].split(/\s+/); for (let i = 1; i < w.length; i++) if (numHit(w.slice(i).join(' '), pq)) return true;
  }
  return false;
}
function leadHit(l, q) {
  q = tidy(q).trim().toLowerCase(); if (!q) return true;
  const has = (s) => String(s || '').toLowerCase().includes(q);
  if (has(l.name) || has(l.email) || has(l.insurer)) return true;
  const pq = phoneQuery(q), c = l.card || {};
  if (pq) return numHit(l.phone, pq) || numHit(l.phone2, pq) || textHit(c.name, pq) || textHit(c.desc, pq);
  return has(c.name);
}

/* ---------- Andere Boards ----------
 * Beim Start im Hintergrund geladen, damit die Suche sofort alle Boards kennt. Jedes Board erscheint, sobald es da ist:
 * erst die Karten, dann die Kommentare. Hängt ein Board, bleiben die anderen trotzdem durchsuchbar. */
const OB = { boards: null, at: 0, for: '', busy: false, failed: [], tried: 0, total: 0, done: 0, notes: 0, waiting: new Set() };
const OB_KEY = 'otherBoards', OB_FRESH = 10 * 60e3, OB_WAIT = 40e3, OB_NOTES_FULL = 24 * 3600e3;
const obParse = (b) => {
  const ln = Object.fromEntries(b.lists.map((x) => [x.id, x.name])), by = {};
  for (const n of b.notes || []) (by[n.c] = by[n.c] || []).push(n);
  return { ...b, leads: b.cards.filter((c) => !/^⚙️ Lead-Cockpit/.test(c.name)).map((c) => ({ ...parseCard(c), id: c.id, card: c, url: c.shortUrl, listName: ln[c.idList] || 'archivierte Liste', board: b.name, shortLink: b.shortLink, notes: by[c.id] || [] })) };
};
const obActive = (b) => b.shortLink === A.settings.boardId || !!(A.S && A.S.board.shortLink === b.shortLink);
const obList = () => (OB.boards || []).filter((b) => !obActive(b));
/* Nach einem Board-Wechsel fehlt das vorher aktive Board, darum dann neu laden */
const obStale = () => !OB.boards || Date.now() - OB.at > OB_FRESH || OB.for !== A.settings.boardId;
const obLimit = (p, ms = OB_WAIT) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('Zeit abgelaufen')), ms); })]).finally(() => clearTimeout(t)); };
const obPool = (items, n, fn) => { const todo = items.slice(); const next = async () => { for (let x; (x = todo.shift());) await fn(x); }; return Promise.all(Array.from({ length: n }, next)); };
const obSave = () => db.set(OB_KEY, { at: OB.at, for: OB.for, boards: OB.boards.map(({ leads, ...b }) => b) });
const obPut = (b) => { const i = OB.boards.findIndex((x) => x.shortLink === b.shortLink); if (i < 0) OB.boards.push(b); else OB.boards[i] = b; };
async function loadOtherBoards(force) {
  const token = Trello.token, active = A.settings.boardId;
  if (OB.busy || (!force && Date.now() - OB.tried < 60e3 && OB.triedFor === active)) return;
  OB.busy = true;
  const show = () => { [...OB.waiting].forEach((f) => { try { f(); } catch (e) { console.warn(e); } }); }, same = () => Trello.token === token && A.settings.boardId === active;
  try {
    if (!OB.boards) { const c = await db.get(OB_KEY, null); if (c && c.boards) { OB.boards = c.boards.map(obParse); OB.at = c.at; OB.for = c.for; show(); } }
    if (navigator.onLine && (force || obStale())) {
      OB.tried = Date.now(); OB.triedFor = active; OB.failed = []; OB.done = 0; OB.notes = 0;
      const all = await obLimit(Trello.boards()); if (!same()) return;
      A.boards = A.boards || all;
      const todo = all.filter((b) => !obActive(b)); OB.total = todo.length; // das aktive Board kommt aus dem normalen Abgleich
      OB.boards = (OB.boards || []).filter((b) => all.some((x) => x.shortLink === b.shortLink));
      await obPool(todo, 4, async (b) => {
        try {
          const r = await obLimit(Trello.searchBoard(b.shortLink)); if (!same()) return;
          const old = OB.boards.find((x) => x.shortLink === b.shortLink) || {};
          obPut(obParse({ name: b.name, shortLink: b.shortLink, url: b.url, ...r, notes: old.notes || [], notesAt: old.notesAt || 0 }));
        } catch (e) { console.warn('Board nicht lesbar', b.name, e); OB.failed.push(b.name); }
        OB.done++; show();
      });
      if (!same()) return;
      OB.at = Date.now(); OB.for = active; await obSave();
      // Danach die Kommentare: nur neue, einmal am Tag alle
      const ready = todo.filter((b) => !OB.failed.includes(b.name)); OB.notes = ready.length; show();
      await obPool(ready, 2, async (b) => {
        const cur = OB.boards.find((x) => x.shortLink === b.shortLink);
        try {
          const full = !cur.notesAt || Date.now() - cur.notesAt > OB_NOTES_FULL;
          const since = full ? undefined : cur.notes.reduce((m, n) => (n.d > m ? n.d : m), '') || undefined;
          const fresh = await obLimit(Trello.searchComments(b.shortLink, since), 90e3); if (!same()) return;
          const ids = new Set(fresh.map((n) => n.id)), { leads, ...rest } = cur;
          obPut(obParse({ ...rest, notes: full ? fresh : [...fresh, ...cur.notes.filter((n) => !ids.has(n.id))], notesAt: full ? Date.now() : cur.notesAt }));
        } catch (e) { console.warn('Kommentare nicht lesbar', b.name, e); }
        OB.notes--; show();
      });
      if (same()) await obSave();
    }
  } catch (e) { console.warn(e); if (!OB.failed.length) OB.failed = ['Board-Liste']; } finally { OB.busy = false; OB.notes = 0; show(); OB.waiting.clear(); }
}
function forgetOtherBoards() { OB.boards = null; OB.at = 0; OB.tried = 0; db.set(OB_KEY, null); }
/* Kurz nach dem Start laden, sobald das eigene Board da ist */
(function obStart(n) { setTimeout(() => { if (Trello.token && A.S && !A.syncing) { if (on('searchAll') && !DEMO) loadOtherBoards(); } else if (n < 200) obStart(n + 1); }, 1500); })(0);
/* Treffer aus den anderen Boards. again wird aufgerufen, sobald neue Daten da sind. */
function otherBoardsHtml(q, again) {
  q = tidy(q).trim().toLowerCase();
  if (!on('searchAll') || DEMO || q.length < 2) return '';
  if (obStale()) loadOtherBoards();
  if (OB.busy && again) OB.waiting.add(again);
  const pq = phoneQuery(q), hits = [];
  for (const b of obList()) for (const l of b.leads) {
    if (leadHit(l, q)) { hits.push([l, '']); continue; }
    const n = q.length >= 3 && l.notes.find((x) => (pq ? textHit(x.t, pq) : x.t.toLowerCase().includes(q))); if (n) hits.push([l, n.t]);
  }
  // Karten aus ausgeblendeten Listen des eigenen Boards: stehen sonst nirgends in der App
  for (const l of obHidden()) if (leadHit(l, q)) hits.push([l, '']);
  hits.sort((a, b) => !!a[1] - !!b[1]); // Treffer in Kundendaten vor Treffern in Notizen
  const rows = hits.slice(0, 15).map(([l, note]) => `<div class="row lead" data-act="obOpen" data-ob="${esc(l.id)}">
    <div class="t"><b>${esc(l.name)}</b><span>${esc([`${l.board} › ${l.listName}`, l.insurer, l.phone].filter(Boolean).join(' · '))}</span>${note ? `<span>🗒 ${esc(note.replace(/\s+/g, ' ').slice(0, 90))}</span>` : ''}</div>
    <span class="acts">${l.phone ? `<button class="ib" data-act="copy" data-v="${esc(l.phone)}" title="Nummer kopieren">📋</button><a class="ib pr" href="tel:${esc(l.phone)}" data-act="called" title="Anrufen">📞</a>` : ''}</span></div>`).join('');
  const have = obList().length, spin = '<span class="spin s"></span> ';
  const state = OB.busy && OB.done < OB.total || (OB.busy && !have) ? `${spin}Andere Boards werden geladen${OB.total ? ` (${OB.done} von ${OB.total})` : ''} …` : have ? `${OB.notes ? spin : ''}${have} ${have === 1 ? 'anderes Board' : 'andere Boards'} durchsucht${OB.notes ? ', Notizen laden noch …' : OB.at ? `, Stand ${fmtT(new Date(OB.at))}` : ''}` : '';
  const info = (state ? `<p class="muted obinfo">${state}</p>` : '') + (!OB.busy && OB.failed.length ? `<p class="muted obinfo">Nicht geladen: ${esc(OB.failed.join(', '))} <button class="lnk" data-act="obRetry">nochmal versuchen</button></p>` : '');
  if (!rows && !info) return '';
  return `<h4>🗂️ In anderen Boards${hits.length ? ` (${hits.length})` : ''}</h4>${rows}${hits.length > 15 ? '<p class="muted">Es gibt mehr Treffer. Bitte genauer suchen.</p>' : ''}${info}`;
}
/* Ausgeblendete Listen im eigenen Board (Einstellungen > Listen), einmal je Abgleich gelesen */
const OBH = { cards: null, key: '', leads: [] };
function obHidden() {
  const hid = A.settings.hiddenLists || []; if (!A.S || !hid.length) return [];
  const key = hid.join();
  if (OBH.cards !== A.S.cards || OBH.key !== key) {
    const ln = Object.fromEntries(A.S.lists.map((x) => [x.id, x.name]));
    Object.assign(OBH, { cards: A.S.cards, key, leads: A.S.cards.filter((c) => hid.includes(c.idList) && !/^⚙️ Lead-Cockpit/.test(c.name)).map((c) => ({ ...parseCard(c), id: c.id, card: c, url: c.shortUrl, listName: (ln[c.idList] || 'Liste') + ' (ausgeblendet)', board: A.S.board.name, shortLink: A.S.board.shortLink, notes: [], own: true })) });
  }
  return OBH.leads;
}
const obFind = (id) => { const h = obHidden().find((x) => x.id === id); if (h) return h; for (const b of obList()) { const l = b.leads.find((x) => x.id === id); if (l) return l; } return null; };
Object.assign(ACT, {
  obRetry: () => { loadOtherBoards(true); const i = $('#sq') || $('#fq'); if (i) i.dispatchEvent(new Event('input', { bubbles: true })); },
  obOpen: (d) => {
    const l = obFind(d.ob); if (!l) return;
    const rows = [['Board', l.board], ['Liste', l.listName], ['Telefon 2', l.phone2], ['E-Mail', l.email], ['Gesellschaft', l.insurer], ['Tarif', l.tariff], ['Beitrag', l.premium], ['Beruf', l.job], ['Geburtstag', l.birth && `${fmtD(new Date(l.birth))} (${l.age})`], ['PLZ', l.zip], ['Eingang', l.inDate && fmtD(new Date(l.inDate))]].filter(([, v]) => v);
    dialog(`<h2>${esc(l.name)}</h2><p class="sub">${l.own ? 'Dieser Lead liegt in einer Liste, die du ausgeblendet hast.' : 'Dieser Lead liegt in einem anderen Board.'}</p>
      ${l.phone ? `<div class="row-btns wrap"><button class="btn o" data-act="copy" data-v="${esc(l.phone)}">📋 ${esc(l.phone)}</button><a class="btn" href="tel:${esc(l.phone)}" data-act="called">📞 Anrufen</a></div>` : ''}
      <table class="kv">${rows.map(([k, v]) => `<tr><td>${k}</td><td>${esc(v)}</td></tr>`).join('')}</table>
      ${(l.notes || []).length ? `<h4>Letzte Notizen</h4><div class="tl">${l.notes.slice(0, 5).map((n) => `<div class="ev"><div><small>${fmtDT(new Date(n.d))}</small><p>${esc(n.t).replace(/\n/g, '<br>')}</p></div></div>`).join('')}</div>` : ''}
      <div class="row-btns wrap"><button class="btn o" data-act="closeDlg">Schließen</button><a class="btn o" href="${esc(l.url)}" target="_blank" rel="noopener">In Trello öffnen ↗</a>${l.own ? '' : `<button class="btn" data-act="obSwitch" data-ob="${esc(l.id)}">Zu diesem Board wechseln</button>`}</div>`);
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
