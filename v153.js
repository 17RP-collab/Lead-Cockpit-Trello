/* Lead-Cockpit für Trello · Version 1.5.3: Design. Ordnet nur die Anzeige um, schreibt nichts nach Trello. Aussehen in v153.css */
'use strict';
feat('resBar', '📞 Anruf-Modus: Ergebnis-Knöpfe immer unten sichtbar', 'Darstellung');
feat('luft', '↕️ Mehr Abstand zwischen Texten und Knöpfen', 'Darstellung');
feat('filtFold', '🔎 Am Handy: Filter bei „Leads“ einklappen', 'Darstellung');
feat('moreBtns', '👆 Lead-Akte: wichtigste Knöpfe groß, Rest unter „Mehr“', 'Darstellung');
feat('foldText', '📄 Lange Erklärtexte einklappen („Mehr lesen“)', 'Darstellung');
const V153 = { filt: false, more: false };

function tidyView153() {
  const v = $('#view'), r = route(); if (!v) return;
  document.documentElement.classList.toggle('v153luft', on('luft'));
  v.classList.toggle('v153an', r === 'anruf');
  if (r === 'anruf') {
    const res = $('.res.big', v), sub = $('.head .sub', v);
    if (on('resBar') && res) { const h = res.previousElementSibling; if (h && h.tagName === 'H4') h.remove(); const b = document.createElement('div'); b.id = 'v153bar'; b.appendChild(res); v.appendChild(b); }
    if (sub) { const i = sub.textContent.indexOf(' · Tasten'); if (i > 0) sub.innerHTML = `${esc(sub.textContent.slice(0, i))}<span class="v153keys">${esc(sub.textContent.slice(i))}</span>`; }
    // Am Handy kommt erst der Lead, dann Block, Ziel und Tipps
    const cols = $('.cols.call', v);
    if (cols && matchMedia('(max-width:900px)').matches) [...v.querySelectorAll(':scope > #v11blk, :scope > .goalbar, :scope > .banner.warm')].reverse().forEach((e) => cols.after(e));
  }
  if (r === 'leads' && on('filtFold')) {
    const f = $('.filters', v), q = $('#fq', v);
    if (f && q) {
      const n = ['list', 'stage', 'ins', 'prem', 'amp', 'never', 'hot'].filter((k) => A.f[k]).length;
      q.insertAdjacentHTML('afterend', `<button type="button" class="btn o v153fb" data-act="filtFold" aria-expanded="${V153.filt}">Filter${n ? ` (${n})` : ''} ${V153.filt ? '▴' : '▾'}</button>`);
      const s = $('[data-f=sort]', f); if (s) $('.v153fb', f).after(s);
    }
  }
  document.documentElement.classList.toggle('v153fo', V153.filt);
  if (on('foldText')) fold153(v);
}
ACT.filtFold = () => { V153.filt = !V153.filt; render(); };

/* Lange Erklärtexte: zwei Zeilen, dann „Mehr lesen“ (nur wenn wirklich etwas abgeschnitten ist) */
const fit153 = new ResizeObserver((es) => { for (const { target: p } of es) { const b = p.nextElementSibling; if (b && b.classList.contains('v153tgl') && p.classList.contains('v153clamp') && p.clientHeight) b.hidden = p.scrollHeight <= p.clientHeight + 3; } });
function fold153(root) {
  for (const p of root.querySelectorAll('.card > p.muted, .banner.warm > p, .head p.sub')) {
    if (p.textContent.length < 90 || p.querySelector('button,input,select,a,.v153keys') || p.id) continue;
    p.classList.add('v153clamp'); p.insertAdjacentHTML('afterend', '<button type="button" class="lnk v153tgl" data-act="fold153" hidden>Mehr lesen</button>'); fit153.observe(p);
  }
}
ACT.fold153 = (d, el) => { const open = !el.previousElementSibling.classList.toggle('v153clamp'); el.textContent = open ? 'Weniger' : 'Mehr lesen'; };

/* Lead-Akte: WhatsApp, Mail und Termin groß, der Rest unter „Mehr“ */
function tidyLead153() {
  const box = $('#sheet .sh-acts'); if (!box || !on('moreBtns')) return;
  const loose = [...box.children].filter((c) => !c.classList.contains('v153big') && !c.classList.contains('v153more'));
  if (!loose.length) return;
  const main = (c) => c.matches('.btn') && /^\W*(WhatsApp|Mail|Termin)\s*$/.test(c.textContent) && !box.querySelector(`.v153big[data-n="${c.textContent.trim()}"]`);
  let m = $('.v153more', box);
  if (!m) { m = document.createElement('details'); m.className = 'v153more'; m.open = V153.more; m.innerHTML = '<summary>Mehr Aktionen</summary><div class="in"></div>'; m.ontoggle = () => { V153.more = m.open; }; box.appendChild(m); }
  for (const c of loose) { if (main(c)) { c.classList.add('v153big'); c.dataset.n = c.textContent.trim(); m.before(c); } else m.lastElementChild.appendChild(c); }
}
new MutationObserver(() => tidyLead153()).observe($('#sheet'), { childList: true, subtree: true });

const _render153 = render;
render = function () { _render153(); try { tidyView153(); } catch (e) { console.warn('v153', e); } };
