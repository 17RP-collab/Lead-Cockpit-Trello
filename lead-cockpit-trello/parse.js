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
  else if (d.startsWith('00')) d = '+' + d.slice(2); // Auslandsnummer
  else if (!d.startsWith('0') && !d.startsWith('+') && d.length >= 6) d = '0' + d;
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
    if (/^sonstige$/i.test(p)) continue;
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
  raw = raw.replace(/^\s*((free\s+)?dolly(\s+leads?)?|danny\s+leads?)\s*/i, '');
  const fr = raw.match(/\b(Frau|Herr)\s+([A-ZÄÖÜ][\wäöüß\-]+)/);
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
  if (fr) { f.title = fr[1]; f.first = ''; f.last = fr[2]; }
  return f;
}
/* Zeile ohne Tabs (Tabs beim Kopieren verloren), z. B. "7/29/24 Privat versichert Tarnigk, Martin m@x.de 35692491 Rentner/in 12/6/50 Generali 450 - 1000 1550 über 30 Jahre" */
const DATE_TOK = /^(\d{1,2}\/\d{1,2}\/\d{2,4}|\d{1,2}\.\d{1,2}\.\d{2,4}|\d{4}-\d{2}-\d{2})$/;
function parseRow(raw) {
  const f = {};
  let s = raw.replace(/(\d{4}-\d{2}-\d{2})T[\d:.]*Z?/g, ' $1 ').replace(/([A-Za-zÄÖÜäöüß])(\d{4}-\d{2}-\d{2})/g, '$1 $2').replace(/\s+/g, ' ').trim();
  const toks = s.split(' ');
  const emI = toks.findIndex(isEmail);
  if (emI >= 0) f.email = toks[emI];
  const kindI = toks.findIndex((t, i) => /^(privat|gesetzlich)$/i.test(t) && /^versichert$/i.test(toks[i + 1] || ''));
  // Name: zwischen "Privat versichert" (oder letztem Datum davor) und der E-Mail
  let a, b = emI >= 0 ? emI : toks.length;
  if (kindI >= 0 && kindI < b) { f.kind = toks[kindI] + ' versichert'; a = kindI + 2; const d = toks.slice(0, kindI).find((t) => DATE_TOK.test(t)); if (d) f.inDate = normDate(d, 90); }
  else { let last = -1; toks.slice(0, b).forEach((t, i) => { if (DATE_TOK.test(t)) last = i; }); a = last + 1; if (last >= 0) f.inDate = normDate(toks[last], 90); }
  let nm = toks.slice(a, b).filter((w) => !/^(offen|\/|-)$/i.test(w) && !/\d/.test(w));
  if (emI < 0) { const stop = nm.findIndex((w) => isJob(w) || INS_RX.test(w)); if (stop >= 0) nm = nm.slice(0, stop); nm = nm.slice(0, 3); }
  const joined = nm.join(' ');
  if (joined.includes(',')) { const [l, fi] = joined.split(',').map((x) => x.trim()); f.last = l; f.first = fi || ''; }
  else { f.first = nm.length > 1 ? nm[0] : ''; f.last = nm.length > 1 ? nm.slice(1).join(' ') : nm[0] || ''; }
  // Nach der E-Mail: Zahlen bis zum Beruf = Telefon (+ PLZ)
  const rest = toks.slice(emI >= 0 ? emI + 1 : b);
  const jobI = rest.findIndex(isJob);
  if (jobI >= 0) f.job = rest[jobI];
  const nums = []; for (const t of (jobI >= 0 ? rest.slice(0, jobI) : rest)) { if (/^[+\d][\d\/\-()]*$/.test(t)) nums.push(t); else if (nums.length) break; }
  if (nums.length > 1 && /^\d{5}$/.test(nums[nums.length - 1])) f.zip = nums.pop();
  if (nums.length === 1 && /^\d{5}$/.test(nums[0])) f.zip = nums.pop();
  if (nums.length) f.phone = nums.join(' ');
  const after = jobI >= 0 ? rest.slice(jobI + 1) : rest;
  const bd = after.find((t) => DATE_TOK.test(t) || /^\d{4}-\d{2}-\d{2}T?$/.test(t)); if (bd) f.birth = normDate(bd.replace(/T$/, ''), 26);
  for (let n = 3; n >= 1 && !f.insurer; n--) for (let k = 0; k + n <= rest.length; k++) { const c = rest.slice(k, k + n).join(' '); if (INS_RX.test(c)) { f.insurer = c; break; } }
  const pm = s.match(/(unter\s*450|über\s*1000|450\s*€?\s*-\s*1000)/i); if (pm) f.premium = premiumBand(pm[1]);
  const pmEnd = pm ? s.slice(s.indexOf(pm[0]) + pm[0].length) : '';
  const ded = pmEnd.match(/^\s*(€\s*)*(\d{2,5})(?=\s|$)/); if (ded) f.deductible = ded[2];
  const since = s.match(/((über|unter)\s+)?\d+\s+Jahre/i); if (since) f.since = since[0];
  // weitere Telefonnummer irgendwo hinten (z. B. "+4915226380772 Mobil")
  for (const t of after) { const d = t.replace(/\D/g, ''); if (/^(\+|0)/.test(t) && d.length >= 9 && d.length <= 15 && !DATE_TOK.test(t)) { if (!f.phone || /^\d{1,5}$/.test(f.phone.replace(/\D/g, ''))) f.phone = t; else if (normPhone(t) !== normPhone(f.phone)) f.phone2 = t; } }
  if (f.phone && f.phone.replace(/\D/g, '').length < 6) delete f.phone;
  if (!f.last && f.email) f.last = f.email.split('@')[0];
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
  } else f = card.name.includes('\t') ? parseTabbed(card.name) : (/(privat|gesetzlich)\s+versichert/i.test(card.name) || (/\S+@\S+\.\S+/.test(card.name) && isJob(card.name))) ? parseRow(card.name) : parseFree(card.name);
  // "Nachname, Vorname"
  if (f.first && /,$/.test(f.first)) { const x = f.first.replace(/,$/, ''); f.first = f.last; f.last = x; }
  else if (!f.first && /,/.test(f.last || '')) { const [l, fi] = f.last.split(',').map((x) => x.trim()); f.last = l; f.first = fi || ''; }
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
if (typeof module !== 'undefined') module.exports = { parseCard, cleanedCard, normPhone, premiumBand, parseTabbed, parseFree, parseRow, parseDesc };
