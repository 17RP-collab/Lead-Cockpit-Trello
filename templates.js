/* Lead-Cockpit · Vorlagen für Mail und WhatsApp (ohne Gedankenstriche, mit eigenem Buchungslink) */
'use strict';
const INCREASE_MARKET = { share: 'gut die Hälfte', pct: 13.4 };
const INCREASE_2027 = {
  'Debeka': { kind: 'company', pct: '6,7 %', n: 6.7 }, 'Allianz': { kind: 'market', pct: 'rund 5 %', n: 4.92 },
  'AXA': { kind: 'market', pct: 'zwischen rund 6 und 11,7 %', n: 6 }, 'Gothaer': { kind: 'market', pct: 'zwischen rund 9 und 18 %', n: 9 },
  'Barmenia': { kind: 'market', pct: 'zwischen rund 4 und 7 %', n: 4 }, 'HanseMerkur': { kind: 'market', pct: 'rund 7,8 %', n: 7.81 },
  'Hanse Merkur': { kind: 'market', pct: 'rund 7,8 %', n: 7.81 }, 'uniVersa': { kind: 'market', pct: 'rund 6,6 %', n: 6.58 },
  'Inter': { kind: 'market', pct: 'rund 6,2 %', n: 6.24 }, 'LKH': { kind: 'market', pct: 'rund 5,1 %', n: 5.11 },
  'R+V': { kind: 'market', pct: 'rund 2,2 %', n: 2.19 }, 'Signal Iduna': { kind: 'confirmed' }, 'SDK': { kind: 'confirmed' },
  'DKV': { kind: 'later', when: '1. April 2027' },
};
function increaseFor(ins) {
  const t = String(ins || '').toLowerCase();
  const k = Object.keys(INCREASE_2027).sort((a, b) => b.length - a.length).find((x) => t === x.toLowerCase() || t.includes(x.toLowerCase()));
  return k ? { name: k, ...INCREASE_2027[k] } : null;
}
function increaseSentence(l) {
  const ins = l.insurer || ''; const x = increaseFor(ins);
  if (!ins) return 'Ob und wie stark Ihr Tarif betroffen ist, steht in dem Schreiben, das Ihre Gesellschaft gerade verschickt.';
  if (!x) return `Ob und wie stark Ihr Tarif bei der ${ins} betroffen ist, steht in dem Schreiben, das Ihre Gesellschaft gerade verschickt.`;
  if (x.kind === 'company') return `Die ${x.name} selbst hat für die betroffenen Versicherten eine Erhöhung von durchschnittlich ${x.pct} angekündigt. Je nach Tarif kann es bei Ihnen auch mehr sein.`;
  if (x.kind === 'market') return `Für die ${x.name} weisen Marktauswertungen für 2027 im Schnitt ${x.pct} aus. Je nach Tarif kann Ihre Erhöhung auch deutlich höher oder niedriger ausfallen.`;
  if (x.kind === 'confirmed') return `Die ${x.name} hat eine Beitragsanpassung zum 1. Januar 2027 bestätigt, die Schreiben gehen in diesen Wochen an die Versicherten.`;
  return `Bei der ${x.name} ist die nächste Anpassung voraussichtlich zum ${x.when} angekündigt. Jetzt ist also noch Zeit, in Ruhe gegenzusteuern.`;
}
function increaseCost(l) {
  if (!l.premiumValue) return '';
  const x = increaseFor(l.insurer); const pct = x && x.n ? x.n : INCREASE_MARKET.pct;
  const year = Math.round((l.premiumValue * pct) / 100 * 12 / 10) * 10;
  if (year < 60) return '';
  return `Zur Einordnung: Bei einem Beitrag von etwa ${l.premiumValue.toLocaleString('de-DE')} € im Monat bedeutet eine Erhöhung von ${pct.toLocaleString('de-DE')} % rund ${year.toLocaleString('de-DE')} € mehr im Jahr, und das Jahr für Jahr.`;
}

const TPL_DEFAULT = [
  { id: 'erst', ch: 'mail', cat: 'Erstkontakt', name: 'Nicht erreicht / Neu', subject: 'Ihre Anfrage zur privaten Krankenversicherung',
    body: '{anrede},\n\nvielen Dank für Ihre Anfrage zu Ihrer privaten Krankenversicherung. Ich habe versucht, Sie telefonisch zu erreichen, leider ohne Erfolg.\n\nOft lässt sich der Beitrag bei {gesellschaft} durch einen Tarifwechsel nach § 204 VVG spürbar senken, ohne neue Gesundheitsprüfung für gleichwertige Leistungen.\n\nAntworten Sie mir einfach mit einer Uhrzeit, zu der ich Sie gut erreiche.{buchungssatz}\n\nViele Grüße\n{absender}' },
  { id: 'nachfass', ch: 'mail', cat: 'Nachfassen', name: 'Nachfass-Mail (mehrfach nicht erreicht)', subject: 'Ich habe Sie leider nicht erreicht',
    body: '{anrede},\n\nich habe in den letzten Tagen {anrufe}× versucht, Sie anzurufen, leider ohne Erfolg. Damit Ihre Anfrage nicht untergeht: Oft lässt sich der Beitrag bei {gesellschaft} durch einen Tarifwechsel spürbar senken, ohne neue Gesundheitsprüfung.\n\nAntworten Sie mir einfach mit einer Uhrzeit, zu der ich Sie gut erreiche, oder rufen Sie mich direkt zurück.{buchungssatz}\n\nViele Grüße\n{absender}' },
  { id: 'bestaetigung', ch: 'mail', cat: 'Termin', name: 'Terminbestätigung', subject: 'Bestätigung unseres Termins {termin}',
    body: '{anrede},\n\nvielen Dank für das nette Gespräch. Hiermit bestätige ich unseren Termin {termin}.\n\nLegen Sie sich bitte Ihre letzte Beitragsmitteilung bereit, dann können wir direkt sehen, wie viel Sie sparen können.\n\nViele Grüße\n{absender}' },
  { id: 'mandat', ch: 'mail', cat: 'Angebot & Abschluss', name: 'Mandat versendet', subject: 'Ihre Vollmacht für die Tarifprüfung',
    body: '{anrede},\n\nwie besprochen habe ich Ihnen die Vollmacht geschickt. Sobald sie unterschrieben zurück ist, fordere ich die Unterlagen bei {gesellschaft} an und erstelle Ihren Vergleich.\n\nWenn Sie Fragen dazu haben, rufen Sie mich gern an.\n\nViele Grüße\n{absender}' },
  { id: 'angebot', ch: 'mail', cat: 'Angebot & Abschluss', name: 'Angebot erhalten', subject: 'Ihr Angebot liegt vor',
    body: '{anrede},\n\nIhr Angebot liegt vor. Am besten besprechen wir es kurz am Telefon, dann zeige ich Ihnen die Ersparnis und die Leistungen im Vergleich.\n\nWann passt es Ihnen?{buchungssatz}\n\nViele Grüße\n{absender}' },
  { id: 'falsch', ch: 'mail', cat: 'Erstkontakt', name: 'Falsche Nummer', subject: 'Ihre Anfrage: Telefonnummer prüfen',
    body: '{anrede},\n\nich wollte Sie wegen Ihrer Anfrage zur privaten Krankenversicherung anrufen, unter der angegebenen Nummer erreiche ich Sie aber leider nicht.\n\nAntworten Sie mir gern mit einer Nummer und einer Uhrzeit, zu der ich Sie gut erreiche.{buchungssatz}\n\nViele Grüße\n{absender}' },
  { id: 'geburtstag', ch: 'mail', cat: 'Sonstiges', name: 'Geburtstag', subject: 'Herzlichen Glückwunsch zum Geburtstag',
    body: '{anrede},\n\nherzlichen Glückwunsch zum Geburtstag! Ich wünsche Ihnen alles Gute, vor allem Gesundheit.\n\nViele Grüße\n{absender}' },
  { id: 'empfehlung', ch: 'mail', cat: 'Angebot & Abschluss', name: 'Empfehlung anfragen', subject: 'Eine kleine Bitte',
    body: '{anrede},\n\nich freue mich, dass wir Ihren Beitrag senken konnten. Kennen Sie jemanden, der ebenfalls privat versichert ist und zu viel zahlt? Dann geben Sie gern meine Kontaktdaten weiter oder schicken Sie mir kurz Name und Telefonnummer.{buchungssatz}\n\nVielen Dank und viele Grüße\n{absender}' },
  { id: 'aktion2027', ch: 'mail', cat: 'Aktion 2027', name: 'Beitragserhöhung 2027', subject: '{gesellschaft_kurz}Ihr PKV-Beitrag steigt zum Januar erneut: Tarifoptimierung nach § 204 VVG',
    body: '{anrede},\n\nSie hatten sich bei uns gemeldet, weil Ihnen Ihr Beitrag zur privaten Krankenversicherung zu hoch ist. Leider kommt jetzt die nächste Runde: Nach Angaben des PKV-Verbands steigen die Beiträge zum 1. Januar 2027 für gut die Hälfte aller Privatversicherten, im Schnitt um 13,4 %.\n\n{erhoehung}{mehrkosten_absatz}\n\nDie gute Nachricht: Sie müssen die Erhöhung nicht einfach hinnehmen. Unsere Lösung ist die Tarifoptimierung nach § 204 VVG:\n• Sie wechseln in einen günstigeren Tarif bei Ihrer bisherigen Gesellschaft, ganz ohne Kündigung.\n• Ihre Alterungsrückstellungen bleiben vollständig erhalten.\n• Für gleichwertige Leistungen ist keine neue Gesundheitsprüfung nötig.\n\nAm einfachsten schicken Sie mir das Erhöhungsschreiben als Foto oder PDF, sobald es da ist. Oder wir telefonieren kurz, 10 Minuten reichen für eine erste Einschätzung.{buchungssatz}\n\nViele Grüße\n{absender}' },
  { id: 'winback', ch: 'mail', cat: 'Aktion 2027', name: 'Rückhol-Mail (frühere Absage)', subject: 'Kurze Nachfrage zu Ihrer privaten Krankenversicherung',
    body: '{anrede},\n\nwir hatten vor einiger Zeit wegen Ihres PKV-Beitrags Kontakt. Damals hat es nicht gepasst, und das ist völlig in Ordnung.\n\nIch melde mich trotzdem noch einmal, weil zum 1. Januar 2027 viele Gesellschaften die Beiträge erneut erhöhen. {erhoehung}\n\nMit einer Tarifoptimierung nach § 204 VVG lässt sich das oft abfedern: Sie wechseln bei Ihrer Gesellschaft in einen günstigeren Tarif und behalten Ihre Alterungsrückstellungen. Antworten Sie mir einfach mit einer Uhrzeit, zu der ich Sie gut erreiche.{buchungssatz}\n\nViele Grüße\n{absender}' },
  { id: 'wa_erst', ch: 'wa', cat: 'Erstkontakt', name: 'WhatsApp: nicht erreicht', body: '{anrede_kurz}, hier ist {absender}. Ich hatte versucht, Sie wegen Ihrer Anfrage zur privaten Krankenversicherung zu erreichen. Wann passt Ihnen ein kurzer Anruf?' },
  { id: 'wa_bestaetigung', ch: 'wa', cat: 'Termin', name: 'WhatsApp: Terminbestätigung', body: '{anrede_kurz}, vielen Dank für das nette Gespräch! Hiermit bestätige ich unseren Termin {termin}. Legen Sie sich gern Ihre letzte Beitragsmitteilung bereit. Viele Grüße, {absender}' },
  { id: 'wa_erinnerung', ch: 'wa', cat: 'Termin', name: 'WhatsApp: Erinnerung am Vortag', body: '{anrede_kurz}, kurze Erinnerung an unseren Termin {termin}. Ich freue mich auf das Gespräch! Viele Grüße, {absender}' },
  { id: 'wa_mandat', ch: 'wa', cat: 'Angebot & Abschluss', name: 'WhatsApp: Vollmacht angekommen?', body: '{anrede_kurz}, kurze Frage: Ist die Vollmacht bei Ihnen angekommen? Wenn Sie Fragen haben, rufe ich Sie gern kurz an. Viele Grüße, {absender}' },
  { id: 'wa_angebot', ch: 'wa', cat: 'Angebot & Abschluss', name: 'WhatsApp: Angebot liegt vor', body: '{anrede_kurz}, Ihr Angebot liegt vor. Wann passt es Ihnen, dass wir es kurz besprechen? Viele Grüße, {absender}' },
  { id: 'wa_noshow', ch: 'wa', cat: 'Termin', name: 'WhatsApp: Termin verpasst', body: '{anrede_kurz}, wir hatten uns leider verpasst. Wann passt Ihnen ein neuer Termin? Viele Grüße, {absender}' },
  { id: 'wa_geburtstag', ch: 'wa', cat: 'Sonstiges', name: 'WhatsApp: Geburtstag', body: '{anrede_kurz}, herzlichen Glückwunsch zum Geburtstag! Alles Gute und vor allem Gesundheit. Viele Grüße, {absender}' },
  { id: 'wa_empfehlung', ch: 'wa', cat: 'Angebot & Abschluss', name: 'WhatsApp: Empfehlung', body: '{anrede_kurz}, ich freue mich, dass wir Ihren Beitrag senken konnten! Kennen Sie jemanden, der auch privat versichert ist? Dann geben Sie gern meine Nummer weiter. Viele Grüße, {absender}' },
];
const OBJECTIONS = [
  ['Zu teuer', 'Verstehe ich gut. Genau deshalb rufe ich an: Bei einem Tarifwechsel innerhalb Ihrer Gesellschaft zahlen viele Kunden spürbar weniger. Darf ich Ihnen in 10 Minuten zeigen, wie das bei gleicher Leistung geht?'],
  ['Keine Zeit', 'Kein Problem. Wann passt es Ihnen besser? Es dauert nur 10 bis 15 Minuten.'],
  ['Kein Interesse', 'Verstehe ich. Darf ich fragen: Wissen Sie, wie viel Sie bei gleichem Schutz sparen könnten? Der Check ist kostenlos und unverbindlich.'],
  ['Leistungen verlieren', 'Genau darum geht es: Wechsel innerhalb Ihrer Gesellschaft nach § 204 VVG, ohne neue Gesundheitsprüfung für gleichwertige Leistungen.'],
  ['Per Mail schicken', 'Mache ich gern. Damit es zu Ihnen passt: Was zahlen Sie aktuell ungefähr im Monat?'],
];
const QUICK_NOTES = ['Rückruf gewünscht', 'Unterlagen fehlen', 'Hat Erhöhungsschreiben', 'Will Angebot', 'Partner entscheidet mit', 'Abends besser erreichbar'];

/* Nur Vor- und Nachname, nie anderer Text der Karte. Leer, wenn kein sicherer Name da ist. */
const personName = (l) => (l.greet === undefined ? l.name || '' : l.greet);
function salutation(l, short) {
  const t = (l.title || '').toLowerCase();
  if (l.last && /herr/.test(t)) return short ? `Hallo Herr ${l.last}` : `Sehr geehrter Herr ${l.last}`;
  if (l.last && /frau/.test(t)) return short ? `Hallo Frau ${l.last}` : `Sehr geehrte Frau ${l.last}`;
  const n = personName(l); return n ? `Guten Tag ${n}` : 'Guten Tag';
}
function fmtTermin(d) { return d ? d.toLocaleString('de-DE', { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' Uhr' : ''; }
function fillTpl(text, l, s) {
  const ins = l.insurer || 'Ihrer Gesellschaft';
  const cost = increaseCost(l), person = personName(l);
  const put = (v) => (m) => (v ? (m[0] === ' ' ? ' ' : '') + v : ''); // ohne Namen auch kein Leerzeichen vor dem Komma
  return String(text || '')
    .replace(/\{anrede\}/g, salutation(l)).replace(/\{anrede_kurz\}/g, salutation(l, true))
    .replace(/ ?\{vorname\}/g, put(person && !/^\S\.$/.test(l.first || '') ? l.first : '')).replace(/ ?\{nachname\}/g, put(person ? l.last : '')).replace(/ ?\{name\}/g, put(person))
    .replace(/\{gesellschaft_kurz\}/g, l.insurer ? l.insurer + ': ' : '')
    .replace(/\{gesellschaft\}/g, ins).replace(/\{beitrag\}/g, l.premium || '').replace(/\{anrufe\}/g, String(l.attempts || 1))
    .replace(/\{absender\}/g, s.signature || s.name || '').replace(/\{telefon\}/g, s.phone || '')
    .replace(/\{termin\}/g, l.due ? fmtTermin(l.due) : '')
    .replace(/\{buchungslink\}/g, s.bookingLink || '')
    .replace(/\{buchungssatz\}/g, s.bookingLink ? `\n\nOder buchen Sie sich direkt einen Termin, der Ihnen passt: ${s.bookingLink}` : '')
    .replace(/\{erhoehung\}/g, increaseSentence(l)).replace(/\{mehrkosten\}/g, cost).replace(/\{mehrkosten_absatz\}/g, cost ? '\n\n' + cost : '');
}
if (typeof module !== 'undefined') module.exports = { TPL_DEFAULT, fillTpl, salutation, increaseSentence, increaseCost, OBJECTIONS, QUICK_NOTES };
