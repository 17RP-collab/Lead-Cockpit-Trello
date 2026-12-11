/* Lead-Cockpit · Kartentitel und Beschreibung auslesen */
'use strict';
const INSURERS = ['Allianz','Axa','AXA','Barmenia','Debeka','DKV','Gothaer','Hallesche','Hanse Merkur','HanseMerkur','HUK','HUK-Coburg','Inter','LKH','Münchener Verein','Nürnberger','R+V','Signal Iduna','SDK','Universa','uniVersa','UKV','Union (UKV)','Union Krankenversicherung','Continentale','Generali','Central','Die Bayerische','DBV','Concordia','Württembergische','ARAG','Alte Oldenburger','Mecklenburgische','Provinzial','Vigo','Ergo','ERGO','Envivas','Huk','Signal'];
const INS_RX = new RegExp('^(' + INSURERS.slice().sort((a, b) => b.length - a.length).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')$', 'i');
const DESC_KEYS = { 'Telefon': 'phone', 'Telefon 2': 'phone2', 'E-Mail': 'email', 'Gesellschaft': 'insurer', 'Beitrag': 'premium', 'Selbstbehalt': 'deductible', 'Tarif': 'tariff', 'Beruf': 'job', 'Geburtstag': 'birth', 'PLZ': 'zip', 'Versichert seit': 'since', 'Eingang': 'inDate', 'Versicherung': 'kind', 'Vorname': 'first', 'Nachname': 'last', 'Anrede': 'title' };
const MARK = '--- Lead-Cockpit ---';

const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const isDate = (s) => /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(s) || /^\d{4}-\d{2}-\d{2}$/.test(s) || /^\d{1,2}\.\d{1,2}\.\d{2,4}$/.test(s);
const isPhone = (s) => { const d = s.replace(/[\s\-\/()+]/g, ''); return /^\d{6,15}$/.test(d) && !/^\d{4,5}$/.test(d) && /^[\d\s\-\/()+]+$/.test(s); };
const isZip = (s) => /^\d{4,5}(\s+\S.*)?$/.test(s) && s.replace(/\D/g, '').length <= 5;
const isJob = (s) => /(\/in|\/r|rentner|beamt|angestellt|selbst|student|pension|arbeitnehmer|freiberuf)/i.test(s);
const isPremium = (s) => /(unter|über|ueber)\s*\d|\d+\s*€?\s*[-–]\s*\d+/i.test(s) && s.length < 25;
const isSince = (s) => /jahre?/i.test(s);

function normDate(s, centuryCut) {
  if (!s) return '';
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/); // US m/d/y
  if (m) { let y = +m[3]; if (y < 100) y += y > (centuryCut ?? 30) ? 1900 : 2000; return `${y}-${String(m[1]).padStart(2, '0')}-${String(m[2]).padStart(2, '0')}`; }
  m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/);
  if (m) { let y = +m[3]; if (y < 100) y += y > (centuryCut ?? 30) ? 1900 : 2000; return `${y}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`; }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/); if (m) return s;
  return '';
}
function normPhone(s) {
  if (!s) return '';
  let d = String(s).replace(/[^\d+]/g, '');
  if (d.startsWith('+49')) d = '0' + d.slice(3);
  else if (d.startsWith('0049')) d = '0' + d.slice(4);
  else if (/^49\d{9,}$/.test(d)) d = '0' + d.slice(2);
  else if (!d.startsWith('0') && d.length >= 6) d = '0' + d;
  return d;
}
function premiumBand(s) {
  if (!s) return '';
  const t = s.toLowerCase().replace(/€/g, '').replace(/\s+/g, ' ');
  if (/unter\s*450/.test(t)) return 'unter 450 €';
  if (/(über|ueber)\s*1000/.test(t)) return 'über 1000 €';
  if (/450\s*[-–]\s*1000|450 bis 1000/.test(t)) return '450 € bis 1000 €';
  return s.trim();
}
function bandValue(b) { return /über 1000/.test(b) ? 1100 : /450 € bis 1000/.test(b) ? 700 : /unter 450/.test(b) ? 380 : 0; }

function parseTabbed(raw) {
  const parts = raw.split('\t').map((x) => x.trim());
  const f = {};
  let i = 0; const names = [];
  let seenInsurer = false, seenJob = false;
  for (; i < parts.length; i++) {
    let p = parts[i]; if (!p) continue;
    // E-Mail und Telefon im selben Feld
    const em = p.match(/^(\S+@\S+)\s+([\d\s]{6,})$/); if (em) { if (!f.email) f.email = em[1]; if (!f.phone) f.phone = em[2]; continue; }
    if (!f.inDate && i === 0 && isDate(p)) { f.inDate = normDate(p, 90); continue; }
    if (/^privat versichert|^gesetzlich/i.test(p)) { f.kind = p; continue; }
    if (isEmail(p)) { if (!f.email) f.email = p; continue; }
    if (!seenJob && isJob(p)) { f.job = p; seenJob = true; continue; }
    if (seenJob && !f.birth && (isDate(p) || /^\d{1,3}$/.test(p)) && !seenInsurer) { f.birth = isDate(p) ? normDate(p, 26) : ''; if (!f.birth && +p >= 30 && +p <= 110) f.age = +p; continue; }
    if (INS_RX.test(p) || (!seenInsurer && seenJob && /^[A-Za-zÄÖÜäöüß+().\- ]{2,30}$/.test(p) && !isPremium(p) && !isSince(p))) { if (!seenInsurer) { f.insurer = p; seenInsurer = true; continue; } }
    if (isPremium(p) && !f.premium) { f.premium = premiumBand(p); continue; }
    if (isSince(p)) { f.since = p; continue; }
    if (isPhone(p) && !f.email && !f.phone && names.length < 3) { f.phone = p; continue; }
    if (isPhone(p) && (f.email || names.length) && !seenJob) { if (!f.phone) f.phone = p; else if (!f.phone2 && normPhone(p) !== normPhone(f.phone)) f.phone2 = p; continue; }
    if (!seenJob && isZip(p) && f.phone) { f.zip = p; continue; }
    if (seenInsurer && !f.premium) { f.tariff = (f.tariff ? f.tariff + ' ' : '') + p; continue; }
    if (f.premium && /^[\d.,]+\s*(€|euro|\.-\??)?$/i.test(p) && !f.deductible) { f.deductible = p.replace(/[^\d]/g, ''); continue; }
    if (f.premium && /^\d$/.test(p)) continue; // Zählspalte am Ende
    if (!seenJob && !f.email) { names.push(p); continue; }
  }
  // Name: wenn ein Teil eine E-Mail-Adresse ist, nehmen wir den Teil vor dem @
  const clean = names.filter((n) => !isEmail(n));
  f.first = clean.length > 1 ? clean[0] : '';
  f.last = clean.length > 1 ? clean.slice(1).join(' ') : clean[0] || '';
  if (!f.last && f.email) f.last = f.email.split('@')[0];
  return f;
}
function parseFree(raw) {
  const f = {};
  let s = ' ' + raw.replace(/\s+/g, ' ').trim() + ' ';
  const em = s.match(/\s(\S+@\S+\.\S+)\s/); if (em) { f.email = em[1]; s = s.replace(em[1], ' '); }
  const dt = s.match(/\s(\d{4}-\d{2}-\d{2})\s/); if (dt) { f.inDate = dt[1]; s = s.replace(dt[1], ' '); }
  const ph = s.match(/\s(\+?\d[\d \/-]{5,}\d)\s/); if (ph) { f.phone = ph[1]; s = s.replace(ph[1], ' '); }
  const words = s.trim().split(' ').filter(Boolean);
  // Gesellschaft: längster bekannter Name am Ende oder irgendwo
  for (let n = 3; n >= 1 && !f.insurer; n--) for (let k = 0; k + n <= words.length; k++) {
    const cand = words.slice(k, k + n).join(' ');
    if (INS_RX.test(cand)) { f.insurer = cand; words.splice(k, n); break; }
  }
  const jobI = words.findIndex(isJob);
  const nameWords = (jobI >= 0 ? words.slice(0, jobI) : words).filter((w) => !/^(offen|h\.|\d.*)$/i.test(w)).slice(0, 3);
  if (jobI >= 0) f.job = words[jobI];
  const pm = raw.match(/(unter 450|über 1000|450\s*-\s*1000)/i); if (pm) f.premium = premiumBand(pm[1]);
  f.first = nameWords.length > 1 ? nameWords[0] : '';
  f.last = nameWords.length > 1 ? nameWords.slice(1).join(' ') : nameWords[0] || '';
  return f;
}
function parseDesc(desc) {
  const f = {}; let found = false;
  for (const line of String(desc || '').split('\n')) {
    const m = line.match(/^\s*\**([A-Za-zÄÖÜäöü\- 0-9]+?)\**\s*:\s*(.*)$/);
    if (m && DESC_KEYS[m[1].trim()]) { f[DESC_KEYS[m[1].trim()]] = m[2].trim(); found = true; }
  }
  if (f.birth) f.birth = normDate(f.birth, 26) || f.birth;
  if (f.inDate) f.inDate = normDate(f.inDate, 90) || f.inDate;
  return found ? f : null;
}
function cap(s) { return s && s === s.toLowerCase() ? s.replace(/(^|[\s\-])\S/g, (x) => x.toUpperCase()) : s; }

/* Liefert ein Lead-Objekt aus einer Trello-Karte */
function parseCard(card) {
  const fromDesc = parseDesc(card.desc);
  let f;
  if (fromDesc) {
    f = fromDesc;
    if (!f.first && !f.last) { const t = card.name.split('·')[0].trim().split(' '); f.first = t.length > 1 ? t[0] : ''; f.last = t.slice(t.length > 1 ? 1 : 0).join(' '); }
  } else f = card.name.includes('\t') ? parseTabbed(card.name) : parseFree(card.name);
  f.first = cap(f.first || ''); f.last = cap(f.last || '');
  f.phone = normPhone(f.phone); f.phone2 = normPhone(f.phone2);
  f.premium = premiumBand(f.premium || '');
  if (f.insurer && /^axa$/i.test(f.insurer)) f.insurer = 'AXA';
  const name = [f.first, f.last].filter(Boolean).join(' ').trim() || card.name.slice(0, 40);
  let age = f.age || 0;
  if (f.birth) { const b = new Date(f.birth); if (!isNaN(b)) age = Math.floor((Date.now() - b) / (365.25 * 864e5)); }
  return { ...f, name, age, premiumValue: bandValue(f.premium), cleaned: !!fromDesc };
}
/* Aufgeräumter Titel und Beschreibung für Trello */
function cleanedCard(card, lead) {
  const title = [lead.name, lead.insurer].filter(Boolean).join(' · ');
  const de = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : iso || ''; };
  const rows = [['Anrede', lead.title], ['Vorname', lead.first], ['Nachname', lead.last], ['Telefon', lead.phone], ['Telefon 2', lead.phone2], ['E-Mail', lead.email], ['Gesellschaft', lead.insurer], ['Tarif', lead.tariff], ['Beitrag', lead.premium], ['Selbstbehalt', lead.deductible], ['Beruf', lead.job], ['Geburtstag', de(lead.birth)], ['PLZ', lead.zip], ['Versichert seit', lead.since], ['Versicherung', lead.kind], ['Eingang', de(lead.inDate)]]
    .filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`);
  const old = String(card.desc || '').trim();
  const desc = rows.join('\n') + `\n\n${MARK}\nOriginal-Titel: ${card.name.replace(/\t/g, ' | ')}` + (old ? `\n\n${old}` : '');
  return { name: title, desc };
}
if (typeof module !== 'undefined') module.exports = { parseCard, cleanedCard, normPhone, premiumBand, parseTabbed, parseFree, parseDesc };
