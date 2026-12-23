/* Lead-Cockpit für Trello · Version 1.5.2: scharfe Symbole, Nummern-Leiste in der Lead-Akte, App hält sich selbst aktuell */
'use strict';
feat('crisp', '✨ Scharfe Symbole auf den Knöpfen (statt Emojis)', 'Darstellung');
feat('autoUpdate', '🔄 App lädt neue Versionen selbst', 'Allgemein');

/* ---------- Symbole als Vektorgrafik: auf jedem Bildschirm und in jeder Größe scharf ---------- */
const PHONE_D = '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>';
const FILE_D = '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>';
const CAL_D = '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>';
const CHAT_D = '<path d="M21 11.5a8.4 8.4 0 0 1-12.2 7.5L3 21l2-5.8A8.4 8.4 0 1 1 21 11.5z"/>';
const REPEAT_D = '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>';
const ICONS = {
  '📋': ['<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>'],
  '📞': [PHONE_D], '☎️': [PHONE_D, 'r'], '🎥': ['<path d="M23 7l-7 5 7 5z"/><rect x="1" y="5" width="15" height="14" rx="2"/>'],
  '💬': [CHAT_D, 'g'], '✉️': ['<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 7l-10 6L2 7"/>'], '📅': [CAL_D], '🗓️': [CAL_D],
  '🔁': [REPEAT_D], '🔄': ['<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/>'], '♻️': [REPEAT_D, 'g'],
  '🔥': ['<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>', 'r'],
  '📄': [FILE_D + '<path d="M8 13h8M8 17h6"/>'], '🧾': [FILE_D + '<path d="M8 13h8M8 17h6"/>'], '🤝': ['<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a4 4 0 0 1 4-4h5"/><path d="M15 18h7M19 15l3 3-3 3"/>'],
  '↩️': ['<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'], '📖': ['<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>'],
  '✅': ['<circle cx="12" cy="12" r="10"/><path d="M8 12.5l3 3 5.5-6"/>', 'g'], '📭': ['<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-7a2 2 0 0 0-1.8-1H7.2a2 2 0 0 0-1.7 1z"/>'],
  '🔕': ['<path d="M13.7 21a2 2 0 0 1-3.4 0M18.6 13A17.9 17.9 0 0 1 18 8M6.3 6.3A5.9 5.9 0 0 0 6 8c0 7-3 9-3 9h14M18 8a6 6 0 0 0-9.3-5M1 1l22 22"/>', 'a'], '🚫': ['<circle cx="12" cy="12" r="10"/><path d="M4.9 4.9l14.2 14.2"/>', 'r'],
  '🏠': ['<path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-8h6v8"/>'], '🗂️': ['<rect x="3" y="3" width="5" height="18" rx="1"/><rect x="10" y="3" width="5" height="12" rx="1"/><rect x="17" y="3" width="5" height="8" rx="1"/>'],
  '🎯': ['<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>'], '📝': ['<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'], '✏️': ['<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'],
  '📈': ['<path d="M23 6l-9.5 9.5-5-5L1 18"/><path d="M17 6h6v6"/>'], '🔎': ['<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/>'],
  '⚙️': ['<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>'], '⬇️': ['<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>'], '📤': ['<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>'],
  '💾': ['<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>'], '🎙️': ['<rect x="9" y="1" width="6" height="13" rx="3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/>'],
  '🖨️': ['<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/>'], '⚡': ['<path d="M13 2L3 14h9l-1 8 10-12h-9z"/>', 'a'],
  '📌': ['<path d="M12 17v5M5 17h14v-2l-3-3V5h1V2H7v3h1v7l-3 3z"/>'], '🏷️': ['<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><path d="M7 7h.01"/>'], '➕': ['<path d="M12 5v14M5 12h14"/>'], '＋': ['<path d="M12 5v14M5 12h14"/>'], '⭐': ['<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2-6.2 3.2L7 14.2l-5-4.9 6.9-1z"/>', 'a'], '📵': [PHONE_D + '<path d="M23 1L1 23"/>', 'r'], '✕': ['<path d="M18 6L6 18M6 6l12 12"/>'],
};
const ICON_RX = new RegExp('(' + Object.keys(ICONS).sort((a, b) => b.length - a.length).map((k) => k.replace('\ufe0f', '\ufe0f?')).join('|') + ')', 'u');
const iconSvg = (e) => { const [d, c] = ICONS[e] || ICONS[e + '\ufe0f']; return `<svg class="ico${c ? ' i' + c : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`; };
const ICON_AT = '.btn,.numcopy .cp,.ib,.chip,.tab,.ic,.lnk,button.search,#bottom a span,.menu .mi';
function crisp(root) {
  if (!on('crisp')) return;
  const els = [...root.querySelectorAll(ICON_AT)]; if (root.matches && root.matches(ICON_AT)) els.push(root);
  for (const el of els) for (const t of [...el.childNodes]) {
    if (t.nodeType !== 3 || !ICON_RX.test(t.data)) continue;
    const box = document.createElement('template');
    box.innerHTML = t.data.split(ICON_RX).map((x, i) => (i % 2 ? iconSvg(x) : esc(i ? x.trimStart() : x))).join('');
    t.replaceWith(box.content);
  }
}
new MutationObserver((ms) => { const seen = new Set(); for (const m of ms) for (const n of m.addedNodes) { const r = n.nodeType === 1 ? n : n.nodeType === 3 ? m.target : null; if (r && r.isConnected && r.nodeName !== 'svg' && !seen.has(r)) { seen.add(r); crisp(r); } } }).observe(document.body, { childList: true, subtree: true });

/* ---------- Nummern-Leiste: bleibt in der Lead-Akte oben stehen ---------- */
const _renderLead152 = renderLead;
renderLead = function () {
  _renderLead152();
  const l = A.byId[A.lead], sh = $('#sheet .sheet'); if (!l || !sh) return;
  const old = $('.sh-acts .phone, .sh-acts > .muted', sh); if (old) old.remove();
  const num = (n, big) => `<button class="btn ${big ? 'big' : 'o'} copy numcopy" data-act="copy" data-v="${esc(n)}" title="Klick kopiert die Nummer"><span class="cp">📋</span><b>${esc(n)}</b><small>Kopieren</small></button>`;
  $('.sh-head', sh).insertAdjacentHTML('afterend', `<div class="numbar">${l.phone ? `${num(l.phone, true)}<a class="btn o" href="tel:${esc(l.phone)}" data-act="called" data-id="${l.id}" title="Anrufen">📞 Anrufen</a>` : `<span class="muted">Keine Nummer in der Karte gefunden.</span><button class="btn o" data-act="editLead" data-id="${l.id}">Nummer eintragen</button>`}${l.phone2 ? num(l.phone2) : ''}${l.phone && !phoneOk(l.phone) ? `<span class="tag a" title="Diese Nummer ist zu kurz, zu lang oder hat keine gültige Vorwahl.">Nummer bitte prüfen</span>` : ''}</div>`);
};
const _copyAct152 = ACT.copy;
ACT.copy = async (d, el) => {
  await _copyAct152(d, el);
  const s = el && el.classList.contains('numcopy') && $('small', el); if (!s) return;
  el.classList.add('done'); s.textContent = 'Kopiert ✓'; setTimeout(() => { el.classList.remove('done'); s.textContent = 'Kopieren'; }, 2000);
};

/* ---------- Neue Version erkennen und laden ---------- */
const UPD = { v: '', at: 0 };
const newer = (a, b) => { const x = a.split('.'), y = b.split('.'); for (let i = 0; i < 3; i++) if (+x[i] !== +y[i]) return +x[i] > +y[i]; return false; };
/* Nie mitten in der Arbeit neu laden: kein Fenster, keine Akte, kein Anruf, kein angefangener Text, nichts in der Warteschlange */
const idle = () => !$('#dlg').className && !A.lead && !A.call.t0 && !A.syncing && !Outbox.busy && !Outbox.items.length && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') && !$$('textarea').some((t) => t.value.trim() && t.value !== t.defaultValue);
async function checkUpdate() {
  if (!on('autoUpdate') || !navigator.onLine) return;
  if (!UPD.v) {
    if (Date.now() - UPD.at < 5 * 60e3) return; UPD.at = Date.now();
    try { const m = (await (await fetch('sw.js', { cache: 'no-store' })).text()).match(/'lc-(\d+\.\d+\.\d+)'/); if (!m || !newer(m[1], VERSION)) return; UPD.v = m[1]; } catch { return; }
    try { const r = 'serviceWorker' in navigator && await navigator.serviceWorker.getRegistration(); if (r) await r.update(); } catch { /* geht auch ohne */ }
  }
  // je Version nur einmal von selbst, sonst Hinweis zum Antippen
  if (idle() && sessionStorage.getItem('lc.upd') !== UPD.v) { sessionStorage.setItem('lc.upd', UPD.v); location.reload(); return; }
  if (!$('#updBar')) document.body.insertAdjacentHTML('beforeend', `<div id="updBar">Neue Version ${esc(UPD.v)} ist da. <button class="btn sm" data-act="updNow">Jetzt laden</button></div>`);
}
ACT.updNow = () => location.reload();
setTimeout(checkUpdate, 4000); setInterval(checkUpdate, 60e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
