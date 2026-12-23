/* Lead-Cockpit · Kartentitel und Beschreibung auslesen */
'use strict';
const INSURERS = ['Allianz','Axa','AXA','Barmenia','Debeka','DKV','Gothaer','Hallesche','Hanse Merkur','HanseMerkur','HUK','HUK-Coburg','Inter','LKH','Münchener Verein','Nürnberger','R+V','Signal Iduna','SDK','Universa','uniVersa','UKV','Union (UKV)','Union Krankenversicherung','Continentale','Generali','Central','Die Bayerische','DBV','Concordia','Württembergische','ARAG','Alte Oldenburger','Mecklenburgische','Provinzial','Vigo','Ergo','ERGO','Envivas','Huk','Signal','BBKK','Bayerische Beamtenkrankenkasse','Münchner Verein','LVM','ottonova','DEVK','Landeskrankenhilfe','Süddeutsche Krankenversicherung','Württembergische Krankenversicherung','Pax-Familienfürsorge','Freie Arztkasse','PBeaKK'];
const INS_RX = new RegExp('^(' + INSURERS.slice().sort((a, b) => b.length - a.length).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')$', 'i');
const DESC_KEYS = { 'Telefon': 'phone', 'Telefon 2': 'phone2', 'E-Mail': 'email', 'Gesellschaft': 'insurer', 'Beitrag': 'premium', 'Selbstbehalt': 'deductible', 'Tarif': 'tariff', 'Beruf': 'job', 'Geburtstag': 'birth', 'PLZ': 'zip', 'Versichert seit': 'since', 'Eingang': 'inDate', 'Versicherung': 'kind', 'Vorname': 'first', 'Nachname': 'last', 'Anrede': 'title' };
const MARK = '--- Lead-Cockpit ---';

/* Eingang im Titel, z. B. "Sonntag, 12. 04 2026, 20:38:21" (Zeitstempel der Anfrage, nie Name oder Tarif) */
const WDAYS = 'montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag';
const WDAY_RX = new RegExp('^(' + WDAYS + ')$', 'i');
const STAMP = '(?:(?:' + WDAYS + '),?\\s*)?(\\d{1,2})\\.\\s*(\\d{1,2})[.\\s]\\s*(\\d{4})(?:,?\\s*(\\d{1,2}:\\d{2})(?::\\d{2})?(?:\\s*Uhr)?)?';
const STAMP_RX = new RegExp('^' + STAMP + '(?:\\s+(?:' + WDAYS + '))?$', 'i');
const ROWNO_RX = /^([A-ZÄÖÜ]{1,3}-?\d{1,4}|\d{1,4})$/i; // laufende Nummer vor dem Eingang: "16", "RA-10"
const isoDate = (y, m, d) => (m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '');
/* Eingang nur, wenn Wochentag oder Uhrzeit dabei steht. Ein nacktes Datum kann auch ein Geburtstag sein. */
const stampDate = (s) => { const m = STAMP_RX.exec(String(s).trim()); return m && (m[4] || /^[a-z]/i.test(s.trim())) ? isoDate(+m[3], +m[2], +m[1]) : ''; };
const yearsOld = (iso) => (iso ? (Date.now() - new Date(iso)) / (365.25 * 864e5) : -1);
const isBirth = (iso) => { const y = yearsOld(iso); return y >= 15 && y <= 115; };

const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const isDate = (s) => /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(s) || /^\d{4}-\d{2}-\d{2}$/.test(s) || /^\d{1,2}\.\d{1,2}\.\d{2,4}$/.test(s);
const isPhone = (s) => /^[\d\s\-\/()+.]+$/.test(s) && /^\d{6,15}$/.test(s.replace(/\D/g, ''));
const isZip = (s) => /^\d{4,5}(\s+\S.*)?$/.test(s) && s.replace(/\D/g, '').length <= 5;
const isJob = (s) => /(\/in|\/r|rentner|beamt|angestellt|selbst|student|pension|arbeitnehmer|freiberuf)/i.test(s);
/* Beitrag: „unter 450“, „450€ - 1000€“, „450 bis 1000“. Eine Nummer wie 0151-2323-232 ist kein Beitrag. */
const isPremium = (s) => {
  if (s.length >= 25) return false;
  if (/(unter|über|ueber)\s*\d/i.test(s)) return true;
  const m = /^\D*?([1-9][\d.]*)\s*(?:€|\?|euro)?\s*(?:-|–|bis)\s*([1-9][\d.]*)(?:,\d\d)?\s*(?:€|\?|euro)?\D*(?:\s{2,}\d{1,5})?$/i.exec(s); if (!m) return false;
  const [a, b] = [m[1], m[2]].map((x) => +x.replace(/\./g, '')); return a < b && b <= 9999;
};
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
/* Unsichtbare Zeichen (aus WhatsApp, Kontakten, PDF) entfernen, lange Striche und besondere Leerzeichen vereinheitlichen */
const tidy = (s) => String(s || '').replace(/[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g, ' ').replace(/[\u2010-\u2015\u2212\ufe58\ufe63\uff0d]/g, '-');
function normPhone(s) {
  if (!s) return '';
  let d = String(s).replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
  // +49 151, +49 0151, 0049151, 49151 und 490151 sind dieselbe Nummer: 0151
  const m = d.match(/^(?:\+49|0049)0*(\d*)$/) || d.match(/^49(?=\d{9,}$|[89]\d{7}$)0*(\d+)$/);
  if (m) d = m[1] ? '0' + m[1] : '';
  else if (d.startsWith('00')) d = '+' + d.slice(2); // Auslandsnummer
  else if (!d.startsWith('0') && !d.startsWith('+') && d.length >= 6) d = '0' + d;
  return d.replace(/^049(1[5-7]\d{8,9})$/, '0$1'); // „+49 49151 …“: Vorwahl doppelt
}
/* Kann das eine Telefonnummer sein? Handy 015/016/017 mit 11 bis 12 Ziffern, Festnetz 02 bis 09. Mit 010 bis 014 beginnt in Deutschland keine Nummer. */
const phoneOk = (n) => /^01[5-7]\d{8,9}$/.test(n) || /^0[2-9]\d{5,10}$/.test(n) || /^\+\d{7,15}$/.test(n);
/* Hausnummer und PLZ („Hauptstr. 16 80801 München“) sind keine Telefonnummer */
const ADDR_RX = /(^|[^\d+\s]\s*)([1-9]\d{0,3}\s?[a-zA-Z]?)\s+(\d{5})(?=\s+[A-ZÄÖÜ])/;
/* Alle Telefonnummern aus einem Text, in der Reihenfolge wie sie dort stehen */
function phonesIn(text) {
  const t = tidy(text).replace(/\S+@\S+/g, ' | ').replace(/\d{4}-\d{2}-\d{2}(T[\d:.]*Z?)?|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|\b\d{1,2}\.\s?\d{1,2}[.\s]\s?(19|20)\d{2}\b|\b\d{1,2}\.\d{1,2}\.(\d{2}\b)?|\d{1,2}:\d{2}(:\d{2})?/g, ' | ').replace(new RegExp(ADDR_RX.source, 'g'), '$1 | ');
  const out = [];
  for (const m of t.matchAll(/[+(]?\d[\d ()\/.\-]{4,}\d/g)) {
    const w = m[0].split(/\s+/);
    for (let i = 0; i < w.length;) {
      let end = 0, num = '';
      if (/^[+(]?(0|49)/.test(w[i]) || w[i].replace(/\D/g, '').length >= 7) for (let j = i + 1; j <= Math.min(w.length, i + 7); j++) {
        const n = normPhone(w.slice(i, j).join('')); if (!phoneOk(n)) continue;
        end = j; num = n;
        const a = w[j - 1].length, b = (w[j] || '').length; // weiter nur bei Zifferngruppen wie „0711 12 34 56“, nicht bei PLZ oder Beitrag dahinter
        if (!((a <= 4 && b <= 4) || (n.length < 10 && a <= 5 && b <= 3) || n.length < 8)) break;
      }
      if (end) { if (!out.includes(num)) out.push(num); i = end; } else i++;
    }
  }
  return out;
}
function premiumBand(s) {
  if (!s) return '';
  const t = s.toLowerCase().replace(/[€?]/g, '').replace(/\s+/g, ' ');
  if (/unter\s*450/.test(t)) return 'unter 450 €';
  if (/(über|ueber)\s*1000/.test(t)) return 'über 1000 €';
  if (/450\s*[-–]\s*1000|450 bis 1000/.test(t)) return '450 € bis 1000 €';
  return s.trim();
}
function bandValue(b) { return /über 1000/.test(b) ? 1100 : /450 € bis 1000/.test(b) ? 700 : /unter 450/.test(b) ? 380 : 0; }

function parseTabbed(raw) {
  const parts = raw.split('\t').map((x) => x.trim().replace(/^(tel|telefon|mobil|handy|festnetz)\.?\s*:?\s*(?=[+(\d])/i, ''));
  const f = {};
  const names = [], late = [];
  const stamped = parts.some((p) => stampDate(p));
  let seenInsurer = false, seenJob = false;
  for (let i = 0; i < parts.length; i++) {
    let p = parts[i]; if (!p) continue;
    // Eingang mit Wochentag und Uhrzeit, davor eine laufende Nummer, danach oft noch einmal der Wochentag
    const st = stampDate(p); if (st) { if (!f.inDate) f.inDate = st; continue; }
    if (stamped && (WDAY_RX.test(p) || (i === 0 && ROWNO_RX.test(p)))) continue;
    if (/^\+?49$/.test(p)) continue; // leere Telefonspalte, nur Vorwahl
    if (!f.phone && /^0\d{2,4}$/.test(p) && /^\d{4,8}$/.test(parts[i + 1] || '') && phoneOk(p + parts[i + 1])) { f.phone = p + parts[++i]; continue; } // Vorwahl in eigener Spalte
    const yn = /^(ja|nein)(?:\s+(.*))?$/i.exec(p); if (yn) { const n = (yn[2] || '').split(/\s{2,}/)[0]; if (!f.phone && isPhone(n)) f.phone = n; continue; }
    // E-Mail und Telefon im selben Feld
    const em = p.match(/^(\S+@\S+)\s+([+(]?\d[\d\s\/().\-]{5,})$/); if (em) { if (!f.email) f.email = em[1]; if (!f.phone) f.phone = em[2]; continue; }
    const em2 = p.match(/^(\S.*?)\s+(\S+@\S+\.\S+)$/); // "12 name@x.de" oder "Muster name@x.de"
    if (em2) { if (!f.email) f.email = em2[2]; if (!seenJob && /[A-Za-zÄÖÜäöüß]{2}/.test(em2[1])) names.push(em2[1]); continue; }
    // Datum: am Anfang der Eingang, sonst der Geburtstag. Ein Datum ist nie Tarif oder Telefonnummer.
    const dp = p.replace(/^-\s*/, '');
    if (isDate(dp)) {
      if (i === 0 && !f.inDate) { f.inDate = normDate(dp, 90); continue; }
      const b = normDate(dp, 26);
      if (!f.birth && isBirth(b)) f.birth = b; else if (!f.inDate && b) f.inDate = normDate(dp, 90);
      continue;
    }
    if (/^privat versichert|^gesetzlich/i.test(p)) { f.kind = p; continue; }
    if (/^sonstige[rs]?$/i.test(p)) continue;
    if (INS_RX.test(p.replace(/^[-\/]\s*/, ''))) p = p.replace(/^[-\/]\s*/, ''); // "- Signal Iduna"
    const so = p.match(/^sonstige[rs]?[\s:,\-]*(\S.*)$/i); if (so && INS_RX.test(so[1])) p = so[1]; // "SonstigeMünchner verein"
    if (isEmail(p)) { if (!f.email) f.email = p; continue; }
    if (!seenJob && isJob(p)) { f.job = p; seenJob = true; continue; }
    if (seenJob && !f.birth && /^\d{1,3}$/.test(p) && !seenInsurer) { if (+p >= 30 && +p <= 110) f.age = +p; continue; }
    if (INS_RX.test(p) || (!seenInsurer && seenJob && !WDAY_RX.test(p) && /^[A-Za-zÄÖÜäöüß+().\- ]{2,30}$/.test(p) && !isPremium(p) && !isSince(p))) { if (!seenInsurer) { f.insurer = p; seenInsurer = true; continue; } }
    if (isPremium(p) && !f.premium) { f.premium = premiumBand(p); continue; }
    if (isSince(p)) { f.since = p; continue; }
    if (isPhone(p) && !f.email && !f.phone && names.length < 3) { f.phone = p; continue; }
    if (isPhone(p) && (f.email || names.length) && !seenJob) { if (!f.phone) f.phone = p; else if (!f.phone2 && normPhone(p) !== normPhone(f.phone)) f.phone2 = p; continue; }
    if (!seenJob && isZip(p) && (f.phone || stamped)) { f.zip = p; continue; }
    if (seenInsurer && !f.premium) { f.tariff = (f.tariff ? f.tariff + ' ' : '') + p; continue; }
    if (f.premium && /^[\d.,]+\s*(€|euro|\.-\??)?$/i.test(p) && !f.deductible) { if (stamped && !f.zip && /^\d{4,5}$/.test(p)) f.zip = p; else f.deductible = p.replace(/[^\d]/g, ''); continue; }
    if (f.premium && /^\d$/.test(p)) continue; // Zählspalte am Ende
    if (!seenJob && !f.email) { names.push(p); continue; }
    if (isFullName(p)) late.push(p);
  }
  // Name: wenn ein Teil eine E-Mail-Adresse ist, zählt er nicht als Name
  let clean = names.filter((n) => !isEmail(n));
  // "Herr | Max | Muster | Hauptstr. 1 …": Anrede merken, nur Vor- und Nachname nehmen
  const an = clean.findIndex((n) => /^(herr|frau)$/i.test(n)); if (an >= 0) { f.title = cap(clean[an].toLowerCase()); clean = clean.slice(an + 1, an + 3); }
  // Vermerk mit Datum in der ersten Spalte ("NE 4/26/25") ist kein Name, wenn danach einer kommt
  else if (clean.length > 1 && clean[0] === parts[0] && /\d[\/.]\d/.test(clean[0])) { const d = clean[0].split(/\s+/).find(isDate); if (d && !f.inDate) f.inDate = normDate(d, 90); clean = clean.slice(1); }
  clean = clean.map((n) => cleanName(n, true)).filter(Boolean);
  if (!clean.length && late.length) clean.push(...late[0].split(' '));
  f.first = clean.length > 1 ? clean[0] : '';
  f.last = clean.length > 1 ? clean.slice(1).join(' ') : clean[0] || '';
  return f;
}
function parseFree(raw) {
  const f = {};
  raw = raw.replace(/^\s*((free\s+)?dolly(\s+leads?)?|danny\s+leads?)\s*/i, '');
  const fr = raw.match(/\b(Frau|Herr)\s+([A-ZÄÖÜ][\wäöüß\-]+)/);
  raw = raw.replace(/(^|\s)([A-Za-zÄÖÜäöüß\-]+)(?=\d{9,}(\s|$))/g, '$1$2 '); // "Dietmar0171…": Nummer klebt am Namen
  let s = ' ' + raw.replace(/\s+/g, ' ').trim() + ' ';
  const em = s.match(/\s(\S+@\S+\.\S+)\s/); if (em) { f.email = em[1]; s = s.replace(em[1], ' '); }
  const dt = s.match(/\s(\d{4}-\d{2}-\d{2})\s/); if (dt) { f.inDate = dt[1]; s = s.replace(dt[1], ' '); }
  const ad = s.match(ADDR_RX); if (ad) { f.zip = ad[3]; s = s.replace(ADDR_RX, '$1 | '); } // Hausnummer und PLZ zuerst weg, sonst gelten sie als Telefonnummer
  const nums = phonesIn(s);
  if (nums.length) { f.phone = nums[0]; if (nums[1]) f.phone2 = nums[1]; }
  else { const ph = (s.match(/(?<=\s)\+?\d[\d \/-]{5,}\d(?=\s)/g) || []).find((x) => !isDate(x) && !/\s-\s/.test(x)); if (ph) { f.phone = ph; s = s.replace(ph, ' '); } }
  const words = s.trim().split(' ').filter((w) => w && !/^(tel|telefon|mobil|handy)[.:]*$/i.test(w) && !(nums.length && /^[+(]?\d[\d()\/.\-]{5,}$/.test(w)));
  // Anschrift: Straße und alles danach gehört nicht zum Namen
  const bar = words.indexOf('|'); let person = null;
  if (bar >= 0) {
    const ST = '(str|stra(ss|ß)e|weg|platz|allee|gasse|ring|damm|ufer)\\.?$', all = words.slice(0, bar), h = all.findIndex((w) => /^(herr|frau)$/i.test(w));
    person = all.slice(h + 1);
    const st = person.findIndex((w, i) => i > 0 && new RegExp(ST, 'i').test(w)), cut = person.findIndex((w, i) => i > 1 && /^(in|im|am|an|auf|zum|zur|ledig|verheiratet|geschieden|verwitwet|selbst.*)$/i.test(w));
    if (cut > 0) person.length = cut;
    else if (st > 0) person.length = new RegExp('^' + ST, 'i').test(person[st]) && st > 2 ? st - 1 : st; // „Breite Str.“ sind zwei Wörter
    else if (h >= 0) person.length = Math.min(person.length, 2); // „Herr Vorname Nachname Ortsteil 12“
    person = person.filter((w) => /[A-Za-zÄÖÜäöüß]/.test(w) && !/\d/.test(w)).slice(0, /^(dr|prof)/i.test(person[0] || '') ? 4 : 3);
    if (h < 0 && person.length < 2) person = null;
    words.splice(bar, 1);
  }
  // Gesellschaft: längster bekannter Name am Ende oder irgendwo
  for (let n = 3; n >= 1 && !f.insurer; n--) for (let k = 0; k + n <= words.length; k++) {
    const cand = words.slice(k, k + n).join(' ');
    if (INS_RX.test(cand)) { f.insurer = cand; words.splice(k, n); break; }
  }
  // Der Name endet vor einem Vermerk ("… AXA - Termin war am Freitag")
  const stop = words.findIndex((w, i) => i > 0 && /^(\(.*|-|–|termin|mailbox|offen|(kranken)?versicherung|ag)$/i.test(w)); if (stop > 0 && !words.some(isJob)) words.length = stop;
  const jobI = words.findIndex(isJob);
  const nameWords = (jobI >= 0 ? words.slice(0, jobI) : words).filter((w) => !/^(offen|h\.|termin|mailbox|r(ü|ue)ckruf|\d.*)$/i.test(w) && /[A-Za-zÄÖÜäöüß]/.test(w)).slice(0, 3);
  if (jobI >= 0) f.job = words[jobI];
  const pm = raw.match(/(unter 450|über 1000|450\s*-\s*1000)/i); if (pm) f.premium = premiumBand(pm[1]);
  f.first = nameWords.length > 1 ? nameWords[0] : '';
  f.last = nameWords.length > 1 ? nameWords.slice(1).join(' ') : nameWords[0] || '';
  if (fr) { f.title = fr[1]; f.first = ''; f.last = fr[2]; }
  if (person && person.length) { f.first = person.length > 1 ? person[0] : ''; f.last = person.slice(person.length > 1 ? 1 : 0).join(' '); } // mit Anschrift: Name steht direkt vor der Straße
  return f;
}
/* Zeile ohne Tabs (Tabs beim Kopieren verloren), z. B. "7/29/24 Privat versichert Muster, Max m@x.de 12345678 Rentner/in 12/6/50 Generali 450 - 1000 1550 über 30 Jahre" */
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
  // "Anna Muster NE 2024-02-19 a@x.de": Name steht vor Status und Datum
  if (!nm.length && kindI < 0) { for (const t of toks.slice(0, b)) { if (/\d|@/.test(t) || STATUS_RX.test(t) || isJob(t) || INS_RX.test(t)) break; nm.push(t); } nm = nm.slice(0, 3); }
  // "Herr Max Muster Hauptstr. 12 …": Anrede merken, nur Vor- und Nachname nehmen
  if (/^(herr|frau)$/i.test(nm[0] || '') && nm.length > 1) { f.title = cap(nm[0].toLowerCase()); nm = nm.slice(1, 3); }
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
  const long = () => normPhone(nums.join('')).length > 12;
  if (nums.length > 1 && !f.zip && /^\d{4}$/.test(nums[nums.length - 1]) && long() && normPhone(nums.slice(0, -1).join('')).length >= 9) f.zip = '0' + nums.pop(); // PLZ ohne führende Null
  if (nums.length > 1 && long()) { const two = phonesIn(nums.join(' ')); if (two.length) { nums.length = 0; f.phone = two[0]; if (two[1]) f.phone2 = two[1]; } }
  if (nums.length) f.phone = nums.join(' ');
  const after = jobI >= 0 ? rest.slice(jobI + 1) : rest;
  const bd = after.find((t) => DATE_TOK.test(t) || /^\d{4}-\d{2}-\d{2}T?$/.test(t)); if (bd) f.birth = normDate(bd.replace(/T$/, ''), 26);
  for (let n = 3; n >= 1 && !f.insurer; n--) for (let k = 0; k + n <= rest.length; k++) { const c = rest.slice(k, k + n).join(' '); if (INS_RX.test(c)) { f.insurer = c; break; } }
  const pm = s.match(/(unter\s*450|über\s*1000|450\s*€?\s*-\s*1000)/i); if (pm) f.premium = premiumBand(pm[1]);
  const pmEnd = pm ? s.slice(s.indexOf(pm[0]) + pm[0].length) : '';
  const ded = pmEnd.match(/^\s*(€\s*)*(\d{2,5})(?=\s|$)/); if (ded) f.deductible = ded[2];
  const since = s.match(/((über|unter)\s+)?\d+\s+Jahre/i); if (since) f.since = since[0];
  // weitere Telefonnummer irgendwo hinten (z. B. "+4915112345678 Mobil")
  for (const t of after) { const d = t.replace(/\D/g, ''); if (/^(\+|0)/.test(t) && d.length >= 9 && d.length <= 15 && !DATE_TOK.test(t)) { if (!f.phone || /^\d{1,5}$/.test(f.phone.replace(/\D/g, ''))) f.phone = t; else if (normPhone(t) !== normPhone(f.phone)) f.phone2 = t; } }
  if (f.phone && f.phone.replace(/\D/g, '').length < 6) delete f.phone;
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
/* ---------- Name ---------- */
const STATUS_RX = /^(offen|ne|wv|hs|nr|nicht|erreicht|mailbox|mb|termin|kein|keine|interesse|r(ü|ue)ckruf|mandat|angebot|bezahlt|erledigt|geld|da|mobil|privat|versichert|unbekannt|hot|neu|lead|leads)$/i;
const NAMEW = "[A-ZÄÖÜ][a-zäöüß']+(?:-[A-ZÄÖÜ][a-zäöüß']+)?";
const FULL_RX = new RegExp(`^${NAMEW}( (von|van|de|der|zu))* ${NAMEW}$`);
const isFullName = (p) => FULL_RX.test(p) && !INS_RX.test(p) && !p.split(' ').some((w) => STATUS_RX.test(w) || WDAY_RX.test(w) || isJob(w) || INS_RX.test(w));
/* entfernt alles, was kein Name ist: Zeitstempel, Datum, Uhrzeit, laufende Nummern, E-Mail, Telefon */
const STAMP_ANY = new RegExp('(^|\\s)(?:[A-ZÄÖÜ]{1,3}-?\\d{1,4}\\s+|\\d{1,4}\\s+)?' + STAMP + '(?:\\s+(?:' + WDAYS + ')(?=\\s|$))?', 'gi');
/* part: Teil eines Namens, dann zählen auch Anfangsbuchstaben wie „W.“ */
function cleanName(n, part) {
  let t = String(n || '').replace(STAMP_ANY, ' ').replace(/\d{4}-\d{2}-\d{2}\S*|\d{1,2}[\/.]\d{1,2}[\/.]\d{2,4}|\d{1,2}:\d{2}(:\d{2})?/g, ' ').replace(/\S+@\S+/g, ' ').replace(/(privat|gesetzlich)\s+versichert/gi, ' ').replace(/\+?\d[\d \/-]{5,}\d/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/^[\s·,;:\-–|]+|[\s·;:\-–|]+$/g, '');
  if (!(part ? /[A-Za-zÄÖÜäöüß]/ : /[A-Za-zÄÖÜäöüß]{2}/).test(t) || WDAY_RX.test(t) || INS_RX.test(t) || /^sonstige/i.test(t) || /^(ja|nein)$/i.test(t) || (/^[A-Z]{1,3}-?\d{1,4}$/i.test(t))) return '';
  if (/^[a-zäöüß\-]{2,}\.[a-zäöüß\-]{2,}$/i.test(t)) { const [a, b] = t.split('.'); return `${upFirst(a)} ${upFirst(b)}`; } // "helle.muster"
  return t;
}
const upFirst = (w) => w.split('-').map((x) => (x === x.toLowerCase() || x === x.toUpperCase() ? x.charAt(0).toUpperCase() + x.slice(1).toLowerCase() : x)).join('-');
/* "max.muster@x.de" wird Max Muster. Sammel-Adressen wie info@ ergeben keinen Namen. */
const MAILBOX_RX = /^(info|kontakt|contact|office|mail|email|post|postfach|service|b(ü|ue|u)ro|praxis|kanzlei|verwaltung|admin|hallo|hello|rechnung|team|web|webmaster|privat|firma|noreply)$/i;
function nameFromEmail(email) {
  const at = String(email || '').indexOf('@'); if (at < 1) return { first: '', last: '' };
  const w = email.slice(0, at).split('+')[0].split(/[._\-]+/).map((x) => (/\d/.test(x) ? x.replace(/\d+/g, ' ').trim().split(' ').filter((y) => y.length > 1).join('') : x)).filter((x) => x && !MAILBOX_RX.test(x));
  if (!w.some((x) => /[A-Za-zÄÖÜäöüß]{3}/.test(x))) return { first: '', last: '' };
  const n = w.slice(0, 3).map((x) => (x.length === 1 ? x.toUpperCase() + '.' : /^(dr|prof)$/i.test(x) ? upFirst(x.toLowerCase()) + '.' : upFirst(x)));
  if (n.length > 1 && /\.$/.test(n[n.length - 1]) && !/\.$/.test(n[0])) n.unshift(n.pop()); // "muster.m" wird M. Muster
  return n.length > 1 ? { first: n.slice(0, -1).join(' '), last: n[n.length - 1] } : { first: '', last: n[0] };
}
function cap(s) { return s && s === s.toLowerCase() ? s.replace(/(^|[\s\-])\S/g, (x) => x.toUpperCase()) : s; }

const parseTitle = (raw) => {
  raw = tidy(raw);
  if (raw.includes('\t')) return parseTabbed(raw);
  // Zeitstempel ohne Tabs: erst herausnehmen, damit er nicht als Name gelesen wird
  let inDate = '', t = raw;
  const re = new RegExp(STAMP_ANY.source, 'gi');
  for (const m of raw.matchAll(re)) { const d = stampDate(m[0].trim().replace(/^([A-ZÄÖÜ]{1,3}-?\d{1,4}|\d{1,4})\s+(?=[A-Za-z]|\d)/i, '').replace(new RegExp('\\s+(' + WDAYS + ')$', 'i'), '')); if (d) { inDate = d; t = raw.replace(m[0], ` ${d} `).trim(); break; } }
  const f = (/(privat|gesetzlich)\s+versichert/i.test(t) || (/\S+@\S+\.\S+/.test(t) && isJob(t))) ? parseRow(t) : parseFree(t);
  if (inDate) {
    f.inDate = inDate;
    const b = t.split(/\s+/).map((x) => (isDate(x) ? normDate(x, 26) : '')).find(isBirth); if (b && !f.birth) f.birth = b;
    if (f.insurer) for (const k of ['first', 'last']) if (f[k]) f[k] = f[k].replace(f.insurer, '').trim();
    if (f.insurer && INS_RX.test(`${f.first || ''} ${f.last || ''}`.trim())) f.first = f.last = '';
  }
  return f;
};
/* Früher aufgeräumte Karten: falsch gelesene Felder aus dem Original-Titel richtigstellen (nur Anzeige, Trello bleibt wie es ist) */
function repairDesc(f, desc) {
  const m = String(desc || '').match(/Original-Titel: (.*)/); const o = m ? parseTitle(m[1].replace(/ \| /g, '\t').replace(/ \|$/, '')) : {};
  if (f.tariff && isDate(f.tariff)) { const b = normDate(f.tariff, 26); if (!f.birth && isBirth(b)) f.birth = b; delete f.tariff; }
  if (/^(ja|nein)$/i.test(f.insurer || '')) f.insurer = o.insurer || '';
  if (cleanName([f.first, f.last].filter(Boolean).join(' ')) !== [f.first, f.last].filter(Boolean).join(' ')) { f.first = o.first || ''; f.last = o.last || ''; if (o.inDate) f.inDate = o.inDate; }
  if (/^(00|\+1)/.test(f.phone || '') && o.phone) f.phone = o.phone;
  const ad = m && f.phone && tidy(m[1]).match(ADDR_RX); if (ad && normPhone(ad[2] + ad[3]) === normPhone(f.phone)) f.phone = o.phone || ''; // früher Hausnummer und PLZ als Nummer gespeichert
  return f;
}

/* Liefert ein Lead-Objekt aus einer Trello-Karte */
function parseCard(card) {
  const fromDesc = parseDesc(card.desc);
  let f;
  if (fromDesc) {
    f = repairDesc(fromDesc, card.desc);
    if (!f.first && !f.last) { const t = cleanName(card.name.split('·')[0].split('\t')[0]).split(' '); f.first = t.length > 1 ? t[0] : ''; f.last = t.slice(t.length > 1 ? 1 : 0).join(' '); }
  } else f = parseTitle(card.name);
  // "Nachname, Vorname"
  if (f.first && /,$/.test(f.first)) { const x = f.first.replace(/,$/, ''); f.first = f.last; f.last = x; }
  else if (!f.first && /,/.test(f.last || '')) { const [l, fi] = f.last.split(',').map((x) => x.trim()); f.last = l; f.first = fi || ''; }
  // Name: erst aus der Karte, dann aus der E-Mail, sonst E-Mail oder Telefon. Datum und Uhrzeit nie.
  f.first = cleanName(f.first, true); f.last = cleanName(f.last, true);
  if (!cleanName(`${f.first} ${f.last}`)) f.first = f.last = '';
  if (!f.last && f.first) { f.last = f.first; f.first = ''; }
  if (!f.first && !f.last) { const m = String(card.desc || '').match(/^\s*\**(?:Name|Kunde|Ansprechpartner)\**\s*:\s*(.+)$/im); const t = m ? cleanName(m[1]).split(' ').filter(Boolean) : []; f.first = t.length > 1 ? t[0] : ''; f.last = t.slice(t.length > 1 ? 1 : 0).join(' '); }
  const guess = nameFromEmail(f.email);
  if (!f.first && !f.last) { f.first = guess.first; f.last = guess.last; }
  f.first = cap(f.first || ''); f.last = cap(f.last || '');
  f.phone = normPhone(tidy(f.phone)); f.phone2 = normPhone(tidy(f.phone2));
  // Unmögliche Nummer (z. B. Hausnummer und PLZ): die echte aus Titel, Original-Titel und Beschreibung nehmen
  if (!phoneOk(f.phone)) {
    const orig = (String(card.desc || '').match(/Original-Titel: (.*)/) || [])[1], ot = orig ? normPhone(parseTitle(orig.replace(/ \| /g, '\t').replace(/ \|$/, '')).phone) : '';
    const all = [ot, f.phone2, ...phonesIn(String(card.name).replace(/\t/g, ' | ')), ...phonesIn(card.desc)].filter((n) => phoneOk(n));
    if (all[0]) f.phone = all[0];
  }
  if (f.phone2 === f.phone) f.phone2 = '';
  f.premium = premiumBand(f.premium || '');
  if (f.insurer && /^axa$/i.test(f.insurer)) f.insurer = 'AXA';
  if (/^m(ü|ue)nch(e)?ner verein$/i.test(f.insurer || '')) f.insurer = 'Münchener Verein';
  const person = [f.first, f.last].filter(Boolean).join(' ').trim();
  // Anrede in Nachrichten: sicherer Name aus der Karte, oder Vor- und Nachname aus der E-Mail. Ein einzelnes Wort aus der E-Mail ist zu unsicher.
  const guessed = !!person && person === [guess.first, guess.last].filter(Boolean).join(' ');
  const greet = person && (!guessed || (f.first && f.last)) ? person : '';
  const name = person || f.email || f.phone || 'Ohne Namen';
  let age = f.age || 0;
  if (f.birth) { const b = new Date(f.birth); if (!isNaN(b)) age = Math.floor((Date.now() - b) / (365.25 * 864e5)); }
  return { ...f, name, greet, age, premiumValue: bandValue(f.premium), cleaned: !!fromDesc };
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
if (typeof module !== 'undefined') module.exports = { parseCard, cleanedCard, normPhone, premiumBand, phoneOk, phonesIn, tidy, isPremium, parseTabbed, parseFree, parseRow, parseDesc, nameFromEmail, cleanName };
