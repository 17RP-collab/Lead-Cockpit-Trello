/* Lead-Cockpit für Trello · Version 1.5
 * Lead-Akte blättern (Pfeile, J/K), Ergebnis-Tasten in der Akte, nächster Lead nach Ergebnis, Schnell-Anruf-Modus,
 * heiße Leads oben, Wiedervorlage nach Kontakt, Anruf-Weg je Gerät (Telefon, Satellite, Webex, WhatsApp), WhatsApp oder
 * WhatsApp Business, Aktion 2027 mit Vorlagen je Gesellschaft und Status, Antwort-Merker, beste Sendezeit,
 * Doppel-Versand-Warnung, Tageslimit, Terminerinnerung am Vortag, Wochenziel, Leitfaden-Fenster, Verlauf-Suche,
 * Etiketten-Filter, Wochen-Sicherung, Vorschau mit echten Daten, Antwort-Vorlagen.
 * Nach Trello geschrieben wird nur, wenn du etwas antippst. Alles ist unter Einstellungen einzeln abschaltbar.
 */
'use strict';

[['leadNav', '↔️ Lead-Akte blättern mit Pfeilen, J und K („3 von 25“)', 'Lead-Akte'], ['akteKeys', '⌨️ Ergebnis-Tasten 1 bis 7 in der Lead-Akte', 'Lead-Akte'],
 ['autoNextLead', '⏭️ Nach einem Ergebnis in der Akte automatisch zum nächsten Lead', 'Lead-Akte'], ['tlSearch', '🔎 Suche im Verlauf der Lead-Akte', 'Lead-Akte'],
 ['insSuggest', '🏢 Gesellschaft erkennen und passende Vorlage vorschlagen', 'Lead-Akte'], ['replyMark', '↩️ Antwort-Merker („hat geantwortet“)', 'Nachrichten'],
 ['quickCall', '⚡ Schnell-Anruf-Modus (nur Nummer, Ergebnis, Notiz)', 'Anruf-Modus'], ['hotTop', '🔥 Heiße Leads immer oben', 'Allgemein'],
 ['contactWv', '🔁 Nach Tipp auf 📞 nach dem Ergebnis fragen und Leads ohne Kontakt zeigen', 'Heute'], ['guideWin', '📖 Leitfaden-Fenster (Taste L)', 'Anruf-Modus'],
 ['callVia', '📲 Anruf-Weg je Gerät (Telefon, Satellite, Webex, WhatsApp)', 'Anrufen'], ['webexBtn', '🎥 Zusätzlicher Webex-Knopf neben 📞', 'Anrufen'],
 ['dupSend', '⚠️ Warnung, wenn eine Vorlage schon gesendet wurde', 'Nachrichten'], ['sendLimit', '✋ Tageslimit-Hinweis für Nachrichten', 'Nachrichten'],
 ['sendTime', '🕐 Beste Sendezeit aus deinen Daten', 'Nachrichten'], ['confirmDayBefore', '📅 Terminerinnerung am Vortag senden', 'Heute'],
 ['weekGoal', '🎯 Wochenziel-Anzeige', 'Heute'], ['tagFilter', '🏷️ Filter nach eigenen Etiketten in „Alle Leads“', 'Allgemein'],
 ['weekBackup', '🗄️ Automatische Wochen-Sicherung (Backup-Datei)', 'Allgemein'], ['tplPreview', '👁️ Vorlagen-Vorschau mit echten Lead-Daten', 'Nachrichten'],
].forEach(([k, l, g]) => feat(k, l, g));

const V15 = { nav: null, ask: null, guide: false, tq: '', tcat: '', tprev: '', ak: { scope: 'lead', st: '', ins: '', q: '' } };
const DEV_KEY = 'lc.v15dev';
const DEV = (() => { try { return { callVia: 'tel', waApp: 'wa', ...JSON.parse(localStorage.getItem(DEV_KEY) || '{}') }; } catch { return { callVia: 'tel', waApp: 'wa' }; } })();
const saveDev = () => localStorage.setItem(DEV_KEY, JSON.stringify(DEV));
const isTouch = () => matchMedia('(pointer:coarse)').matches;
const isAndroid = () => /Android/i.test(navigator.userAgent);
const digits = (p) => { const n = normPhone ? normPhone(p) : p; return String(n || p || '').replace(/[^\d+]/g, ''); };

/* ---------- Einstellungen: Standardwerte und einmalige Umstellung ---------- */
Object.assign(DEFAULTS, { sendLimit: 50, wvDays: 7, autoNextDelay: 400 });
function migrate15() { if (A.settings.v15) return; A.settings.v15 = 1; if (!+A.settings.undoSec) A.settings.undoSec = 5; for (const k of Object.keys(DEFAULTS)) if (A.settings[k] === undefined) A.settings[k] = DEFAULTS[k]; try { localStorage.setItem(DEMO ? 'lc.demo.settings' : 'lc.settings', JSON.stringify(A.settings)); } catch {} }
const _loadSettings15 = loadSettings;
loadSettings = function () { const r = _loadSettings15.apply(this, arguments); migrate15(); return r; };

/* ---------- Beitragserhöhung 2027: Zahlen je Gesellschaft ----------
 * Quellen: hc consulting, Übersicht PKV-Beitragserhöhung 2027, Stand 25.11.2026 (Vollversicherung, Durchschnitt);
 * Debeka laut Unternehmen (Handelsblatt, 06.11.2026); Versicherungskammer (UKV, BBKK) laut Unternehmen; Concordia und
 * Alte Oldenburger laut Unternehmensangaben (Stand Oktober 2026); PKV-Verband: im Schnitt 13,4 % für rund 53 % der Versicherten.
 * Verbindlich ist immer das Anpassungsschreiben der Gesellschaft. Darum steht in den Texten „ca.“ und „je nach Tarif“.
 */
const MARKET27 = 'je nach Gesellschaft im Schnitt um ca. 2 bis 19 Prozent';
const INS27 = [
  ['axa', 'AXA', 'bei der AXA', /\baxa\b|\bdbv\b/i, 'Bei der AXA sind es im Schnitt ca. 11,7 Prozent.', 11.7],
  ['allianz', 'Allianz', 'bei der Allianz', /allianz/i, 'Bei der Allianz sind es im Schnitt ca. 4,4 bis 4,9 Prozent.', 4.7],
  ['arag', 'ARAG', 'bei der ARAG', /\barag\b/i, 'Bei der ARAG sind es je nach Tarif ca. 3 bis 12 Prozent.', 8.9],
  ['barmenia', 'Barmenia', 'bei der Barmenia', /barmenia/i, 'Bei der Barmenia sind es im Schnitt ca. 4,1 Prozent.', 4.1],
  ['continentale', 'Continentale', 'bei der Continentale', /continentale/i, 'Bei der Continentale sind es im Schnitt ca. 7,9 Prozent.', 7.9],
  ['debeka', 'Debeka', 'bei der Debeka', /debeka/i, 'Die Debeka selbst nennt für die betroffenen Versicherten im Schnitt ca. 6,7 Prozent.', 6.7],
  ['dkv', 'DKV', 'bei der DKV', /\bdkv\b/i, 'Bei der DKV ist die Erhöhung zum 1. April 2027 angekündigt, je nach Tarif um bis zu ca. 25 Prozent.', 12.5],
  ['generali', 'Generali', 'bei der Generali', /generali|central/i, 'Bei der Generali sind es je nach Tarif ca. 3 bis 14 Prozent.', 2.9],
  ['gothaer', 'Gothaer', 'bei der Gothaer', /gothaer/i, 'Bei der Gothaer sind es im Schnitt ca. 9 Prozent.', 9],
  ['hallesche', 'Hallesche', 'bei der Hallesche', /hallesche/i, 'Bei der Hallesche sind es im Schnitt ca. 17 Prozent.', 16.7],
  ['hansemerkur', 'HanseMerkur', 'bei der HanseMerkur', /hanse\s*-?\s*merkur/i, 'Bei der HanseMerkur sind es im Schnitt ca. 7,8 Prozent.', 7.8],
  ['huk', 'HUK-Coburg', 'bei der HUK-Coburg', /\bhuk\b/i, 'Bei der HUK-Coburg ist die nächste Anpassung zum 1. März 2027 vorgesehen, die genauen Zahlen stehen noch aus.', 0],
  ['inter', 'Inter', 'bei der Inter', /^inter\b|\binter\s+kranken/i, 'Bei der Inter sind es im Schnitt ca. 6,2 Prozent.', 6.2],
  ['lkh', 'LKH', 'bei der LKH', /\blkh\b|landeskranken/i, 'Bei der LKH sind es im Schnitt ca. 5,1 Prozent.', 5.1],
  ['muenchener', 'Münchener Verein', 'beim Münchener Verein', /m(ü|ue)nchener\s*verein/i, 'Beim Münchener Verein sind es je nach Tarif ca. 5,5 bis 9 Prozent.', 5.5],
  ['nuernberger', 'Nürnberger', 'bei der Nürnberger', /n(ü|ue)rnberger/i, 'Bei der Nürnberger sind es im Schnitt ca. 2,7 Prozent.', 2.7],
  ['ruv', 'R+V', 'bei der R+V', /r\s*\+\s*v|\bruv\b/i, 'Bei der R+V sind es je nach Tarif ca. 2 bis 9 Prozent.', 2.2],
  ['sdk', 'SDK', 'bei der SDK', /\bsdk\b|s(ü|ue)ddeutsche/i, 'Bei der SDK sind es im Schnitt ca. 19 Prozent, ab 55 Jahren sogar ca. 25 Prozent.', 19],
  ['signal', 'Signal Iduna', 'bei der Signal Iduna', /signal|deutscher\s*ring/i, 'Bei der Signal Iduna sind es je nach Tarif ca. 8 bis 16 Prozent.', 8],
  ['ukv', 'UKV', 'bei der UKV', /\bukv\b|union\s*kranken/i, 'Bei der UKV sind es je nach Tarif ca. 5 bis 12 Prozent.', 8],
  ['bbkk', 'Bayerische Beamtenkrankenkasse', 'bei der Bayerischen Beamtenkrankenkasse', /bbkk|beamtenkrankenkasse/i, 'Bei der Bayerischen Beamtenkrankenkasse sind es je nach Tarif ca. 8 bis 12 Prozent.', 10],
  ['universa', 'uniVersa', 'bei der uniVersa', /universa/i, 'Bei der uniVersa sind es im Schnitt ca. 6,6 Prozent.', 6.6],
  ['concordia', 'Concordia', 'bei der Concordia', /concordia/i, 'Bei der Concordia sind es je nach Tarif ca. 5 bis 15 Prozent.', 8],
  ['alteold', 'Alte Oldenburger', 'bei der Alten Oldenburger', /alte\s*oldenburger/i, 'Bei der Alten Oldenburger sind es je nach Tarif ca. 7 bis 17 Prozent.', 9],
  ['mecklenburgische', 'Mecklenburgische', 'bei der Mecklenburgischen', /mecklenburg/i, '', 0],
  ['lvm', 'LVM', 'bei der LVM', /\blvm\b/i, '', 0],
  ['wuerttembergische', 'Württembergische', 'bei der Württembergischen', /w(ü|ue)rttemberg/i, '', 0],
  ['provinzial', 'Provinzial', 'bei der Provinzial', /provinzial/i, '', 0],
  ['ottonova', 'ottonova', 'bei ottonova', /ottonova/i, '', 0],
  ['devk', 'DEVK', 'bei der DEVK', /\bdevk\b/i, '', 0],
].map(([k, name, bei, rx, info, n]) => ({ k, name, bei, rx, info: info || `Ob und wie stark Ihr Tarif ${bei} betroffen ist, steht im Schreiben Ihrer Gesellschaft.`, n }));
const insOf = (l) => { const t = String((l && l.insurer) || ''); return t ? INS27.find((x) => x.rx.test(t)) || null : null; };

/* {erhoehung} und {mehrkosten} mit den neuen Zahlen */
increaseSentence = function (l) {
  const x = insOf(l);
  if (x && x.n) return /je nach Tarif/i.test(x.info) ? x.info : `${x.info} Je nach Tarif kann es bei Ihnen auch mehr oder weniger sein.`;
  if (x) return x.info;
  return 'Ob und wie stark Ihr Tarif betroffen ist, steht im Schreiben Ihrer Gesellschaft.';
};
increaseCost = function (l) {
  if (!l.premiumValue) return '';
  const x = insOf(l); const pct = x && x.n ? x.n : 13.4;
  const year = Math.round((l.premiumValue * pct) / 100 * 12 / 10) * 10;
  if (year < 60) return '';
  return `Zur Einordnung: Bei einem Beitrag von etwa ${l.premiumValue.toLocaleString('de-DE')} € im Monat bedeutet eine Erhöhung von ca. ${pct.toLocaleString('de-DE')} % rund ${year.toLocaleString('de-DE')} € mehr im Jahr, und das Jahr für Jahr.`;
};
const _fillTpl15 = fillTpl;
fillTpl = function (text, l, s) {
  const x = insOf(l);
  const t = String(text || '').replace(/\{meinname\}/g, (s && s.name) || meName() || '')
    .replace(/\{erhoehung_gesellschaft\}/g, x ? x.info : '').replace(/\{erhoehung_markt\}/g, `im Schnitt um ca. 2 bis 19 Prozent`);
  return _fillTpl15(t, l, s);
};

/* ---------- Vorlagen je Gesellschaft, je Anlass und Antwort-Vorlagen ---------- */
for (const x of INS27) {
  TPL_DEFAULT.push({ id: 'a27m_' + x.k, ch: 'mail', cat: 'Aktion 2027', ins: x.k, name: `Aktion 2027: ${x.name}`, subject: `Ihr Beitrag ${x.bei} für 2027`,
    body: `{anrede},\n\nzum 1. Januar 2027 haben viele private Krankenversicherer ihre Beiträge wieder erhöht, ${MARKET27}. ${x.info}\n\nSie müssen das nicht einfach hinnehmen. Mit einer Tarifoptimierung nach § 204 VVG bleiben Sie ${x.bei} und wechseln in einen günstigeren Tarif mit gleichwertigen Leistungen. Ihre Alterungsrückstellungen bleiben dabei erhalten, und für gleichwertige Leistungen ist keine neue Gesundheitsprüfung nötig.\n\nIch schaue mir Ihre Situation gern an. Hier können Sie sich direkt einen passenden Termin aussuchen: {buchungslink}\n\nViele Grüße\n{absender}` });
  TPL_DEFAULT.push({ id: 'a27w_' + x.k, ch: 'wa', cat: 'Aktion 2027', ins: x.k, name: `WhatsApp: Aktion 2027 ${x.name}`,
    body: `{anrede_kurz}, hier ist {absender}. Zum Jahreswechsel haben viele private Krankenversicherer die Beiträge wieder erhöht, im Schnitt um ca. 2 bis 19 Prozent. ${x.info} Mit einer Tarifoptimierung nach § 204 VVG bleiben Sie ${x.bei} und zahlen oft spürbar weniger, bei gleichwertigen Leistungen. Hier können Sie direkt einen Termin wählen: {buchungslink} Viele Grüße` });
}
TPL_DEFAULT.push(
  { id: 'wa_aktion2027', ch: 'wa', cat: 'Aktion 2027', name: 'WhatsApp: Aktion 2027 (alle Gesellschaften)', body: '{anrede_kurz}, hier ist {absender}. Zum Jahreswechsel haben viele private Krankenversicherer die Beiträge wieder erhöht, im Schnitt um ca. 2 bis 19 Prozent. {erhoehung} Mit einer Tarifoptimierung nach § 204 VVG bleiben Sie bei Ihrer Gesellschaft und zahlen oft spürbar weniger, bei gleichwertigen Leistungen. Hier können Sie direkt einen Termin wählen: {buchungslink} Viele Grüße' },
  { id: 'wa_winback', ch: 'wa', cat: 'Rückhol', name: 'WhatsApp: Rückhol (frühere Absage)', body: '{anrede_kurz}, hier ist {absender}. Wir hatten vor einiger Zeit wegen Ihres PKV-Beitrags Kontakt. Ich melde mich noch einmal, weil viele Gesellschaften die Beiträge zum Jahreswechsel wieder erhöht haben, im Schnitt um ca. 2 bis 19 Prozent. Mit einer Tarifoptimierung nach § 204 VVG lässt sich das oft abfedern. Wenn Sie mögen, suchen Sie sich hier einen Termin aus: {buchungslink} Viele Grüße' },
  { id: 'noshow_mail', ch: 'mail', cat: 'No-Show', name: 'Termin verpasst (Mail)', subject: 'Wir haben uns leider verpasst', body: '{anrede},\n\nwir hatten heute einen Termin, leider haben wir uns verpasst. Das kann passieren.\n\nSuchen Sie sich gern hier einen neuen Termin aus, der Ihnen besser passt: {buchungslink}\n\nViele Grüße\n{absender}' },
  { id: 'erinnerung', ch: 'mail', cat: 'Terminbestätigung', name: 'Erinnerung am Vortag (Mail)', subject: 'Erinnerung an unseren Termin {termin}', body: '{anrede},\n\nkurze Erinnerung an unseren Termin {termin}. Legen Sie sich gern Ihre letzte Beitragsmitteilung bereit, dann sehen wir direkt, wie viel Sie sparen können.\n\nFalls es doch nicht passt, wählen Sie hier einfach einen neuen Termin: {buchungslink}\n\nViele Grüße\n{absender}' },
  { id: 'wa_ant_kosten', ch: 'wa', cat: 'Antworten', name: 'Antwort: Was kostet das?', body: '{anrede_kurz}, gute Frage. Das hängt von Ihrem Tarif ab. Im Gespräch zeige ich Ihnen offen, was Sie sparen können und was die Tarifoptimierung nach § 204 VVG kostet, bevor Sie sich entscheiden. Hier können Sie einen Termin wählen: {buchungslink} Viele Grüße, {absender}' },
  { id: 'wa_ant_info', ch: 'wa', cat: 'Antworten', name: 'Antwort: Schicken Sie mir Infos', body: '{anrede_kurz}, gern. Kurz gesagt: Mit einer Tarifoptimierung nach § 204 VVG bleiben Sie bei {gesellschaft} und wechseln in einen günstigeren Tarif mit gleichwertigen Leistungen, ohne neue Gesundheitsprüfung. Wie viel das bei Ihnen ausmacht, sehe ich erst mit Ihrem Tarif. Am schnellsten geht es in 15 Minuten am Telefon: {buchungslink} Viele Grüße, {absender}' },
  { id: 'wa_ant_kein', ch: 'wa', cat: 'Antworten', name: 'Antwort: Kein Interesse', body: '{anrede_kurz}, danke für Ihre ehrliche Rückmeldung, dann melde ich mich nicht weiter. Falls Ihr Beitrag doch einmal zu hoch wird, erreichen Sie mich hier jederzeit. Alles Gute, {absender}' },
  { id: 'wa_ant_woher', ch: 'wa', cat: 'Antworten', name: 'Antwort: Woher haben Sie meine Nummer?', body: '{anrede_kurz}, Sie hatten eine Anfrage zu Ihrer privaten Krankenversicherung gestellt, darüber habe ich Ihre Nummer bekommen. Wenn Sie keinen Kontakt mehr möchten, schreiben Sie mir einfach kurz, dann lösche ich Ihre Daten. Viele Grüße, {absender}' },
  { id: 'wa_ant_spaeter', ch: 'wa', cat: 'Antworten', name: 'Antwort: Melden Sie sich später', body: '{anrede_kurz}, mache ich gern. Wann passt es Ihnen besser, eher vormittags oder am späten Nachmittag? Oder Sie wählen sich hier direkt einen Termin: {buchungslink} Viele Grüße, {absender}' },
  { id: 'wa_ant_berater', ch: 'wa', cat: 'Antworten', name: 'Antwort: Ich habe schon einen Berater', body: '{anrede_kurz}, das ist gut. Die Tarifoptimierung nach § 204 VVG ist ein eigenes Thema, das viele Berater nicht anbieten. Ein zweiter Blick kostet Sie nur ein kurzes Gespräch: {buchungslink} Viele Grüße, {absender}' },
  { id: 'wa_ant_serioes', ch: 'wa', cat: 'Antworten', name: 'Antwort: Ist das seriös?', body: '{anrede_kurz}, verständliche Frage. Der Tarifwechsel nach § 204 VVG ist Ihr gesetzliches Recht als Privatversicherter. Sie bleiben bei {gesellschaft}, nur der Tarif ändert sich, und Sie entscheiden am Ende selbst. Gern erkläre ich es Ihnen in Ruhe am Telefon: {buchungslink} Viele Grüße, {absender}' },
  { id: 'wa_ant_ja', ch: 'wa', cat: 'Antworten', name: 'Antwort: Ja, gern ein Termin', body: '{anrede_kurz}, sehr gern! Hier können Sie sich direkt einen passenden Termin aussuchen: {buchungslink} Legen Sie sich bis dahin bitte Ihre letzte Beitragsmitteilung bereit. Viele Grüße, {absender}' },
  { id: 'ant_kosten', ch: 'mail', cat: 'Antworten', name: 'Antwort per Mail: Was kostet das?', subject: 'Ihre Frage zu den Kosten', body: '{anrede},\n\nvielen Dank für Ihre Rückmeldung. Was die Tarifoptimierung nach § 204 VVG bei Ihnen bringt und kostet, hängt von Ihrem Tarif ab. Im Gespräch zeige ich Ihnen beides offen, bevor Sie sich entscheiden.\n\nHier können Sie sich einen Termin aussuchen: {buchungslink}\n\nViele Grüße\n{absender}' },
  { id: 'ant_info', ch: 'mail', cat: 'Antworten', name: 'Antwort per Mail: Infos', subject: 'Ihre Tarifoptimierung nach § 204 VVG', body: '{anrede},\n\ngern erkläre ich es kurz: Mit einer Tarifoptimierung nach § 204 VVG bleiben Sie bei {gesellschaft} und wechseln in einen günstigeren Tarif mit gleichwertigen Leistungen. Ihre Alterungsrückstellungen bleiben erhalten, eine neue Gesundheitsprüfung ist für gleichwertige Leistungen nicht nötig.\n\nWie viel das bei Ihnen ausmacht, sehe ich erst mit Ihrem Tarif. Am einfachsten in einem kurzen Gespräch: {buchungslink}\n\nViele Grüße\n{absender}' },
);
/* bestehende Aktions-Vorlagen: Erhöhung als Spanne „von bis ca.“ */
{ const a = TPL_DEFAULT.find((t) => t.id === 'aktion2027'); if (a) a.body = a.body.replace(/Nach Angaben des PKV-Verbands steigen die Beiträge zum 1\. Januar 2027 für gut die Hälfte aller Privatversicherten, im Schnitt um 13,4 %\./, `Zum 1. Januar 2027 haben viele private Krankenversicherer ihre Beiträge wieder erhöht, ${MARKET27}.`);
  const w = TPL_DEFAULT.find((t) => t.id === 'winback'); if (w) w.body = w.body.replace('weil zum 1. Januar 2027 viele Gesellschaften die Beiträge erneut erhöhen.', `weil viele Gesellschaften die Beiträge zum 1. Januar 2027 wieder erhöht haben, ${MARKET27}.`); }
/* Anlass-Gruppen in den Vorlagen */
const ANLASS = [['', 'Alle'], ['Erstkontakt', 'Erstkontakt'], ['Aktion 2027', 'Aktion 2027'], ['Terminbestätigung', 'Terminbestätigung'], ['No-Show', 'No-Show'], ['Rückhol', 'Rückhol'], ['Antworten', 'Antworten'], ['Nachfassen', 'Nachfassen'], ['Angebot & Abschluss', 'Angebot & Abschluss'], ['Sonstiges', 'Sonstiges']];
const anlassOf = (t) => {
  if (/noshow/.test(t.id)) return 'No-Show';
  if (/winback|rueckhol|wecken/.test(t.id)) return 'Rückhol';
  if (/bestaetigung|erinnerung/.test(t.id)) return 'Terminbestätigung';
  return t.cat === 'Termin' ? 'Terminbestätigung' : t.cat;
};
function tplFor(l, ch, scope) {
  if (scope === 'kein') return ch === 'wa' ? 'wa_winback' : 'winback';
  const x = insOf(l);
  return x ? `a27${ch === 'wa' ? 'w' : 'm'}_${x.k}` : ch === 'wa' ? 'wa_aktion2027' : 'aktion2027';
}

/* ---------- Gesendet, Antwort, Statistik ---------- */
const AK_RX = /Aktion 2027|Beitragserhöhung 2027|Rückhol/;
const sentMsgs = (l) => l.comments.filter((c) => c.kind === 'mail' || c.kind === 'wa');
const replied = (id) => (D.replied || {})[id] || 0;
function sentToday() { const t0 = +startOfDay(); let n = 0; for (const l of A.leads) for (const c of sentMsgs(l)) if (c.mine && +c.date >= t0) n++; return n; }
function akStatus(l) {
  const s = sentMsgs(l).find((c) => AK_RX.test(c.what));
  if (!s) return 'offen';
  if (l.comments.some((c) => (c.kind === 'termin' || (c.kind === 'call' && c.result === 'Termin gemacht')) && c.date > s.date)) return 'termin';
  return replied(l.id) ? 'geantwortet' : 'gesendet';
}
const ST_NAME = { offen: '⚪ offen', gesendet: '📤 gesendet', geantwortet: '↩️ geantwortet', termin: '📅 Termin' };
function tplStats() {
  const m = {};
  for (const l of A.leads) {
    const rep = replied(l.id); const tm = l.comments.find((c) => c.kind === 'termin' || (c.kind === 'call' && c.result === 'Termin gemacht'));
    for (const c of sentMsgs(l)) { const k = c.what; const s = m[k] = m[k] || { n: 0, rep: 0, term: 0 }; s.n++; if (rep && rep > +c.date) s.rep++; if (tm && tm.date > c.date) s.term++; }
  }
  return m;
}
function bestSendTime() {
  const hrs = {}; let n = 0, r = 0;
  for (const l of A.leads) { const rep = replied(l.id); for (const c of sentMsgs(l)) { if (!c.mine) continue; const h = c.date.getHours(); const x = hrs[h] = hrs[h] || { n: 0, r: 0 }; x.n++; n++; if (rep && rep > +c.date && rep - c.date < 7 * DAY) { x.r++; r++; } } }
  if (n < 10 || r < 3) return { ok: false, n, r };
  const best = Object.entries(hrs).filter(([, x]) => x.n >= 3).map(([h, x]) => ({ h: +h, rate: x.r / x.n, ...x })).sort((a, b) => b.rate - a.rate)[0];
  return best ? { ok: true, n, r, ...best } : { ok: false, n, r };
}
function sendTimeHtml() {
  if (!on('sendTime')) return '';
  const b = bestSendTime();
  return b.ok ? `<span>🕐 Beste Sendezeit bei dir: <b>${b.h} bis ${b.h + 1} Uhr</b> (${b.r} von ${b.n} Antworten insgesamt)</span>` : `<span class="muted">🕐 Beste Sendezeit: noch zu wenig Daten (ab 10 Nachrichten und 3 Antworten, bisher ${b.n} und ${b.r})</span>`;
}
function limitHtml() {
  if (!on('sendLimit')) return '';
  const n = sentToday(), lim = +A.settings.sendLimit || 50;
  return `<span class="${n >= lim ? 'bad' : ''}">✋ Heute gesendet: <b>${n}</b> von ${lim}${n >= lim ? ' · Tageslimit erreicht, lieber morgen weiter' : ''}</span>`;
}
function markReplied(id, val) { const m = DX('replied', {}); if (val === false || (val === undefined && m[id])) delete m[id]; else m[id] = Date.now(); saveD(); }

/* ---------- WhatsApp und Anruf-Weg je Gerät ---------- */
function waLink(num, text) {
  const n = String(num || '').replace(/\D/g, ''); const t = text ? encodeURIComponent(text) : '';
  if (DEV.waApp === 'business' && isAndroid()) return `intent://send/?phone=${n}${t ? '&text=' + t : ''}#Intent;scheme=whatsapp;package=com.whatsapp.w4b;end`;
  return `https://wa.me/${n}${t ? '?text=' + t : ''}`;
}
const _open15 = window.open.bind(window);
window.open = function (url, ...rest) {
  if (typeof url === 'string' && /^https:\/\/wa\.me\//.test(url) && DEV.waApp === 'business' && isAndroid()) { const u = new URL(url); location.href = waLink(u.pathname.slice(1), u.searchParams.get('text') || ''); return null; }
  return _open15(url, ...rest);
};
function callHref(phone, l) {
  const d = digits(phone);
  if (!on('callVia')) return 'tel:' + d;
  if (DEV.callVia === 'webex') return `webextel://login?telephone=${encodeURIComponent(d)}`;
  if (DEV.callVia === 'wa' && l && l.waNum) return waLink(l.waNum);
  return 'tel:' + d;
}
function fixCallLinks(root) {
  if (!root || !root.querySelectorAll) return;
  for (const a of root.querySelectorAll('a[href^="tel:"]')) {
    if (a.dataset.v15) continue; a.dataset.v15 = '1';
    const id = a.dataset.id || (a.closest('[data-id]') || {}).dataset?.id; const l = A.byId[id];
    const raw = decodeURIComponent(a.getAttribute('href').slice(4));
    const h = callHref(raw, l); if (h !== a.getAttribute('href')) { a.setAttribute('href', h); if (/^https:/.test(h)) a.target = '_blank'; }
    if (on('webexBtn') && DEV.callVia !== 'webex' && a.classList.contains('btn') && !a.nextElementSibling?.classList.contains('webex')) a.insertAdjacentHTML('afterend', `<a class="btn o webex" href="webextel://login?telephone=${encodeURIComponent(digits(raw))}" data-act="called" data-id="${esc(id || '')}" title="Mit Webex anrufen">🎥</a>`);
  }
}
new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) fixCallLinks(n.parentNode || n); }).observe(document.documentElement, { childList: true, subtree: true });

/* Tipp auf 📞: merken und danach nach dem Ergebnis fragen */
const _called15 = ACT.called;
ACT.called = (d, el) => {
  if (d.id) { DX('lastTap', {})[d.id] = Date.now(); LOC.tap = { id: d.id, at: Date.now() }; saveLOC(); }
  if (DEV.callVia === 'satellite' && on('callVia')) { const l = A.byId[d.id]; if (l && l.phone) { try { navigator.clipboard.writeText(digits(l.phone)); } catch {} toast('Nummer kopiert. Falls Satellite nicht direkt öffnet: dort einfügen und anrufen.'); } }
  return _called15 && _called15(d, el);
};
function askBar() {
  const t = LOC.tap; let el = $('#v15ask');
  const l = t && A.byId[t.id];
  const done = !l || Date.now() - t.at > 2 * 3600e3 || l.comments.some((c) => c.kind === 'call' && c.mine && +c.date >= t.at - 60e3);
  if (!on('contactWv') || route() === 'anruf' || done || t.shown === false) { if (el) el.remove(); if (l && done && t) { LOC.tap = null; saveLOC(); } return; }
  if (Date.now() - t.at < 8000) return;
  if (!el) { el = document.createElement('div'); el.id = 'v15ask'; document.body.appendChild(el); }
  el.innerHTML = `<b>📞 ${esc(l.name)}:</b> Wie lief der Anruf? ${['Erreicht', 'Termin gemacht', 'Mailbox', 'Nicht erreicht', 'Kein Interesse'].map((r) => `<button class="btn sm o" data-act="askRes" data-id="${l.id}" data-r="${r}">${resIcon(r)} ${r}</button>`).join('')}<button class="ib" data-act="askClose" title="Schließen">✕</button>`;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(askBar, 300); });
setInterval(askBar, 4000);

/* ---------- Lead-Akte: blättern, Tasten, nächster Lead ---------- */
function navCtx(el, id) {
  if (!el || !el.closest) return null;
  const col = el.closest('[data-drop]');
  let ids;
  if (col) ids = A.leads.filter((l) => l.list === col.dataset.drop).sort((a, b) => b.score - a.score).map((l) => l.id);
  else { const box = el.closest('.card, .list, section, .kan, #view') || document; ids = [...new Set($$('[data-act="open"][data-id]', box).map((x) => x.dataset.id))]; }
  ids = ids.filter((x) => A.byId[x]);
  return ids.length > 1 && ids.includes(id) ? ids : null;
}
const _actOpen15 = ACT.open;
ACT.open = (d, el) => { V15.nav = on('leadNav') ? navCtx(el, d.id) : null; return _actOpen15(d, el); };
const _closeLead15 = ACT.closeLead;
ACT.closeLead = (d, el) => { V15.nav = null; return _closeLead15(d, el); };
function navGo(step) {
  const ids = V15.nav; if (!ids || !A.lead) return false;
  const i = ids.indexOf(A.lead); const j = i + step;
  if (i < 0 || j < 0 || j >= ids.length) { toast(j < 0 ? 'Das ist der erste Lead der Liste.' : 'Das war der letzte Lead der Liste.'); return true; }
  openLead(ids[j]); const sh = $('#sheet .sheet'); if (sh) sh.scrollTop = 0; return true;
}
const _renderLead15 = renderLead;
renderLead = function () {
  _renderLead15();
  const l = A.byId[A.lead]; const sh = $('#sheet .sheet'); if (!l || !sh) return;
  const head = $('.sh-head', sh);
  if (V15.nav && V15.nav.includes(l.id) && head) {
    const i = V15.nav.indexOf(l.id);
    head.insertAdjacentHTML('beforeend', `<div class="v15nav"><button class="ib" data-act="navLead" data-d="-1" title="Vorheriger Lead (← oder K)" ${i ? '' : 'disabled'}>‹</button><span><b>${i + 1}</b> von ${V15.nav.length}</span><button class="ib" data-act="navLead" data-d="1" title="Nächster Lead (→ oder J)" ${i < V15.nav.length - 1 ? '' : 'disabled'}>›</button></div>`);
  }
  const acts = $('.sh-acts', sh);
  if (acts && on('replyMark')) acts.insertAdjacentHTML('beforeend', `<button class="btn o${replied(l.id) ? ' on' : ''}" data-act="replyToggle" data-id="${l.id}">${replied(l.id) ? '↩️ Hat geantwortet ✓' : '↩️ Hat geantwortet'}</button>`);
  if (acts && on('guideWin')) acts.insertAdjacentHTML('beforeend', `<button class="btn o" data-act="guideToggle">📖 Leitfaden (L)</button>`);
  const x = insOf(l);
  if (on('insSuggest') && x && acts && (l.waNum || l.email)) acts.insertAdjacentHTML('afterend', `<div class="banner v15ins">🏢 Erkannt: <b>${esc(x.name)}</b>. Passende Vorlage: ${l.waNum ? `<button class="btn sm o" data-act="draft" data-id="${l.id}" data-tpl="a27w_${x.k}">💬 Aktion 2027 ${esc(x.name)}</button>` : ''} ${l.email ? `<button class="btn sm o" data-act="draft" data-id="${l.id}" data-tpl="a27m_${x.k}">✉️ Aktion 2027 ${esc(x.name)}</button>` : ''}</div>`);
  if (on('akteKeys')) { const res = $('.res', sh); if (res) $$('[data-act="result"]', res).forEach((b, i) => b.insertAdjacentHTML('afterbegin', `<kbd>${i + 1}</kbd> `)); }
  if (on('tlSearch')) { const tl = $('.tl', sh); if (tl) { tl.insertAdjacentHTML('beforebegin', `<input id="tlq" type="search" placeholder="🔎 Verlauf durchsuchen …" value="${esc(V15.tq)}">`); filterTl(); } }
  const t = LOC.tap;
  if (on('contactWv') && t && t.id === l.id && Date.now() - t.at < 2 * 3600e3 && !l.comments.some((c) => c.kind === 'call' && c.mine && +c.date >= t.at - 60e3) && head) head.insertAdjacentHTML('afterend', `<div class="banner">📞 Du hast ${esc(l.first || l.name)} angerufen. Trag oben unter „Anruf eintragen“ das Ergebnis ein (Tasten 1 bis 7).</div>`);
};
function filterTl() {
  const q = V15.tq.trim().toLowerCase(); const evs = $$('#sheet .tl .ev'); let n = 0;
  for (const e of evs) { const hit = !q || e.textContent.toLowerCase().includes(q); e.style.display = hit ? '' : 'none'; if (hit) n++; }
  let info = $('#tlqInfo'); const inp = $('#tlq');
  if (q && inp) { if (!info) { inp.insertAdjacentHTML('afterend', '<p id="tlqInfo" class="muted"></p>'); info = $('#tlqInfo'); } info.textContent = `${n} Treffer`; } else if (info) info.remove();
}
document.addEventListener('input', (e) => { if (e.target.id === 'tlq') { V15.tq = e.target.value; filterTl(); } });

const _actResult15 = ACT.result;
ACT.result = async (d, el) => {
  const id = d.id;
  await _actResult15(d, el);
  if (on('autoNextLead') && V15.nav && A.lead === id && !['Termin gemacht', 'Später anrufen'].includes(d.r)) setTimeout(() => { if (A.lead === id && !$('#dlg').className) navGo(1); }, +A.settings.autoNextDelay || 400);
};

/* ---------- Tastatur ---------- */
document.addEventListener('keydown', (e) => {
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || e.metaKey || e.ctrlKey || e.altKey || $('#dlg').className) return;
  const k = e.key; const lk = k.toLowerCase();
  if (A.lead) {
    if (on('leadNav') && V15.nav && ['ArrowRight', 'ArrowDown', 'j'].includes(k === 'J' ? 'j' : k)) { e.preventDefault(); navGo(1); return; }
    if (on('leadNav') && V15.nav && ['ArrowLeft', 'ArrowUp', 'k'].includes(k === 'K' ? 'k' : k)) { e.preventDefault(); navGo(-1); return; }
    if (on('akteKeys') && /^[1-7]$/.test(k)) { e.preventDefault(); const b = $$('#sheet [data-act="result"]')[+k - 1]; if (b) b.click(); return; }
    if (on('guideWin') && lk === 'l') { e.preventDefault(); ACT.guideToggle(); }
    return;
  }
  if (route() === 'anruf') {
    if (lk === 'j') { e.preventDefault(); nextLead(1); return; }
    if (lk === 'k') { e.preventDefault(); e.stopImmediatePropagation(); nextLead(-1); return; }
    if (lk === 'm') { e.preventDefault(); ACT.localNote(); return; }
    if (lk === 'q' && on('quickCall')) { e.preventDefault(); ACT.quickToggle(); return; }
    if (lk === 'l' && on('guideWin')) { e.preventDefault(); ACT.guideToggle(); }
  }
}, true);
const kIdx = KEYS.findIndex(([k]) => k === 'K'); if (kIdx >= 0) KEYS.splice(kIdx, 1, ['M', 'Notiz nur auf diesem Gerät speichern (Anruf-Modus)']);
KEYS.push(['J / K', 'Nächster oder vorheriger Lead (Anruf-Modus und Lead-Akte)'], ['← → ↑ ↓', 'In der Lead-Akte durch die Liste blättern'], ['1 bis 7 (Akte)', 'Ergebnis in der Lead-Akte eintragen'], ['L', 'Leitfaden-Fenster auf und zu'], ['Q', 'Schnell-Anruf-Modus an und aus']);

/* ---------- Anruf-Modus: Schnell-Modus, Leitfaden ---------- */
const _viewAnruf15 = viewAnruf;
viewAnruf = function () {
  let h = _viewAnruf15().replace('K eigene Notiz', 'M eigene Notiz').replace('Nur hier speichern (K)', 'Nur hier speichern (M)').replace('N weiter,', 'N oder J weiter, K zurück,');
  const btns = `${on('quickCall') ? `<button class="btn o${LOC.quick ? ' on' : ''}" data-act="quickToggle" title="Taste Q">${LOC.quick ? '⚡ Schnell-Modus an' : '⚡ Schnell-Modus'}</button>` : ''}${on('guideWin') ? '<button class="btn o" data-act="guideToggle" title="Taste L">📖 Leitfaden</button>' : ''}`;
  if (btns) h = h.replace('<div class="row-btns"><button class="btn o" data-act="prevLead">', `<div class="row-btns">${btns}<button class="btn o" data-act="prevLead">`);
  return h;
};
function guideHtml() {
  const id = A.lead || (route() === 'anruf' ? curId() : ''); const l = A.byId[id];
  if (!l) return '<p class="muted">Öffne einen Lead oder den Anruf-Modus, dann steht hier der passende Leitfaden.</p>';
  const sid = V15.gs || scriptFor(l);
  return `<div class="tabs2">${Object.entries(SCRIPT_DEF).map(([k, [n]]) => `<button class="chip${k === sid ? ' on' : ''}" data-act="guideScr" data-k="${k}">${esc(n)}</button>`).join('')}</div>
    <div class="script">${scriptHtml(l, sid)}</div><h4>Häufige Einwände</h4>${objAll().slice(0, 6).map(([o, t]) => `<details><summary>${esc(o)}</summary><p>${esc(fillTpl(t, l, A.settings))}</p></details>`).join('')}`;
}
function renderGuide() {
  let el = $('#v15guide');
  if (!V15.guide || !on('guideWin')) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('aside'); el.id = 'v15guide'; document.body.appendChild(el); }
  el.innerHTML = `<div class="gh"><b>📖 Leitfaden</b><button class="ib" data-act="guideToggle" title="Schließen (L)">✕</button></div>${guideHtml()}`;
}
const applyQuick = () => document.documentElement.classList.toggle('qc', !!LOC.quick && on('quickCall'));

/* ---------- Heiße Leads oben ---------- */
const hotFirst = (arr) => on('hotTop') ? arr.map((l, i) => [l, i]).sort((a, b) => (b[0].hot - a[0].hot) || (a[1] - b[1])).map(([l]) => l) : arr;
const _callQueue15 = callQueue; callQueue = function () { return hotFirst(_callQueue15()); };
const _filtered15 = filtered;
filtered = function () {
  let r = _filtered15();
  if (on('tagFilter') && A.f.tag15) r = r.filter((l) => (D.tags[l.id] || []).includes(A.f.tag15));
  return hotFirst(r);
};
const _viewLeads15 = viewLeads;
viewLeads = function () {
  const h = _viewLeads15();
  if (!on('tagFilter')) return h;
  const tags = [...new Set(Object.values(D.tags || {}).flat())].sort();
  if (!tags.length) return h;
  const chips = `<div class="qn v15tags"><span class="muted">🏷️ Etiketten:</span> <button class="chip${!A.f.tag15 ? ' on' : ''}" data-act="tagF" data-t="">Alle</button>${tags.map((t) => `<button class="chip${A.f.tag15 === t ? ' on' : ''}" data-act="tagF" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>`;
  return insAfter(h, '<section class="card list', chips);
};

/* ---------- Heute: Vortag-Erinnerung, ohne Kontakt, Wochenziel, Wochen-Sicherung ---------- */
function tomorrowTermine() { const t = new Date(+startOfDay() + DAY); return A.leads.filter((l) => l.stage === 'termin' && l.due && !l.dueComplete && sameDay(l.due, t)); }
const remindedFor = (l) => sentMsgs(l).find((c) => /Erinnerung/.test(c.what) && +c.date > Date.now() - 2 * DAY);
function lastContact(l) {
  let t = +((D.lastTap || {})[l.id] || 0);
  for (const c of l.comments) if (c.mine && (c.kind === 'call' || c.kind === 'mail' || c.kind === 'wa')) { t = Math.max(t, +c.date); break; }
  return t;
}
function noContactLeads() {
  const days = +A.settings.wvDays || 7; const lim = Date.now() - days * DAY;
  return A.leads.filter((l) => !['kein', 'bezahlt', 'optimiert'].includes(l.stage) && !(l.due && !l.dueComplete) && !isPaused(l) && Math.max(lastContact(l), +l.created) < lim).sort((a, b) => b.score - a.score);
}
function heute15Cards() {
  const out = [];
  if (on('weekGoal')) {
    const w = weekStats(startOfWeek(), new Date()); const gc = (+A.settings.goalCallsDay || 30) * 5, gt = +A.settings.goalTermineWeek || 5;
    const days = Math.max(1, 5 - Math.min(4, (new Date().getDay() + 6) % 7)); const needC = Math.max(0, gc - w.calls);
    out.push(`<section class="card v15week"><h3>🎯 Wochenziel</h3><div class="wg"><div><small>Anrufe</small><b>${w.calls} / ${gc}</b>${bar(w.calls, gc)}</div><div><small>Termine</small><b>${w.termin} / ${gt}</b>${bar(w.termin, gt)}</div></div><p class="muted">${needC ? `Noch ${needC} Anrufe, also etwa ${Math.ceil(needC / days)} pro Tag bis Freitag.` : 'Anruf-Ziel der Woche geschafft. 💪'}</p></section>`);
  }
  if (on('confirmDayBefore')) {
    const ts = tomorrowTermine();
    if (ts.length) out.push(card(`📅 Morgen ${ts.length} ${ts.length === 1 ? 'Termin' : 'Termine'}: Erinnerung senden`, ts.map((l) => leadRow(l, `${fmtTermin(l.due)}${remindedFor(l) ? ' · ✓ erinnert' : ''}`, { noPhone: true, btn: `${l.waNum ? `<button class="btn sm o" data-act="draft" data-id="${l.id}" data-tpl="wa_erinnerung">💬</button>` : ''}${l.email ? `<button class="btn sm o" data-act="draft" data-id="${l.id}" data-tpl="erinnerung">✉️</button>` : ''}` })).join('')));
  }
  if (on('contactWv')) {
    const nc = noContactLeads();
    if (nc.length) out.push(card(`🔁 Ohne Kontakt seit ${A.settings.wvDays || 7} Tagen (${nc.length})`, `<p class="muted">Kein Anruf, keine Nachricht und keine Wiedervorlage. Kontakt zählt, sobald du ein Ergebnis einträgst oder auf 📞 tippst.</p>` + nc.slice(0, 12).map((l) => leadRow(l, lastContact(l) ? 'letzter Kontakt ' + fmtD(new Date(lastContact(l))) : 'noch kein Kontakt', { btn: `<button class="btn sm o" data-act="wvTomorrow" data-id="${l.id}">🔁 morgen</button>` })).join('') + (nc.length > 1 ? `<div class="row-btns"><button class="btn o sm" data-act="wvAllTomorrow">Alle ${nc.length} auf morgen legen</button></div>` : '')));
  }
  if (on('weekBackup') && !DEMO && Date.now() - (+LOC.wb || 0) > 7 * DAY) out.push(card('🗄️ Wochen-Sicherung fällig', `<p class="muted">Sichert deine Listen, Notizen, Aufgaben, Skripte und Einstellungen als Datei. Die Leads selbst liegen sicher in Trello.${LOC.wb ? ' Letzte Sicherung: ' + fmtD(new Date(LOC.wb)) + '.' : ''}</p><button class="btn o" data-act="weekBackup">💾 Jetzt sichern</button>`));
  return out.join('');
}
const _viewHeute15 = viewHeute;
viewHeute = function () { const h = _viewHeute15(); const add = heute15Cards(); if (!add) return h; return h.includes('<div class="kpis">') ? insAfter(h, '<div class="kpis">', `<div class="v15heute">${add}</div>`) : h + add; };

/* ---------- Aktion 2027: Fenster mit Status, WhatsApp und Mail ---------- */
aktionLeads = function () {
  const a = V15.ak;
  return A.leads.filter((l) => (l.email || l.waNum) && (a.scope === 'kein' ? l.stage === 'kein' : !['kein', 'bezahlt', 'optimiert'].includes(l.stage)))
    .filter((l) => !a.ins || (insOf(l) || {}).k === a.ins || (a.ins === '_' && !insOf(l)))
    .filter((l) => !a.q || (l.name + ' ' + l.insurer).toLowerCase().includes(a.q.toLowerCase()))
    .map((l) => ({ l, st: akStatus(l) }));
};
viewAktion = function () {
  const a = V15.ak; const all = aktionLeads(); const cnt = { offen: 0, gesendet: 0, geantwortet: 0, termin: 0 }; for (const x of all) cnt[x.st]++;
  const r = all.filter((x) => !a.st || x.st === a.st).sort((x, y) => ((x.st === 'offen' ? 0 : 1) - (y.st === 'offen' ? 0 : 1)) || (y.l.score - x.l.score));
  const insList = [...new Set(A.leads.map((l) => insOf(l)).filter(Boolean))].map((x) => [x.k, x.name]).sort((x, y) => x[1].localeCompare(y[1]));
  const openWa = r.filter((x) => x.st === 'offen' && x.l.waNum).length, openMail = r.filter((x) => x.st === 'offen' && x.l.email).length;
  const row = ({ l, st }) => {
    const x = insOf(l); const tw = tplFor(l, 'wa', a.scope), tm = tplFor(l, 'mail', a.scope);
    return `<div class="row lead ak-${st}" data-act="open" data-id="${l.id}"><div class="t"><b>${esc(l.name)}${l.hot ? ' 🔥' : ''}</b><span>${esc([l.insurer || 'Gesellschaft unbekannt', l.premium, x ? '' : 'allgemeine Vorlage'].filter(Boolean).join(' · '))}</span></div>
      <span class="tag st-${st}">${ST_NAME[st]}</span><span class="acts">${l.waNum ? `<button class="btn sm" data-act="akWa" data-id="${l.id}" data-tpl="${tw}" title="WhatsApp mit Vorlage sofort öffnen">💬 WhatsApp</button>` : ''}${l.email ? `<button class="btn sm o" data-act="draft" data-id="${l.id}" data-tpl="${tm}">✉️ Mail</button>` : ''}${on('replyMark') && st !== 'offen' ? `<button class="btn sm o${replied(l.id) ? ' on' : ''}" data-act="replyToggle" data-id="${l.id}" title="Antwort-Merker">↩️</button>` : ''}<button class="btn sm o" data-act="termin" data-id="${l.id}" title="Termin eintragen">📅</button></span></div>`;
  };
  return `<div class="head"><div><h1>Aktion Beitragserhöhung 2027</h1><p class="sub">WhatsApp oder Mail je Gesellschaft, mit Tarifoptimierung nach § 204 VVG, deinem Buchungslink und deinem Namen. Ein Tipp auf 💬 öffnet WhatsApp mit dem fertigen Text, senden musst du dort selbst.</p></div>
    <div class="row-btns">${openWa ? `<button class="btn" data-act="akSeries" data-ch="wa">▶ WhatsApp der Reihe nach (${openWa})</button>` : ''}${openMail ? `<button class="btn o" data-act="akSeries" data-ch="mail">▶ Mails der Reihe nach (${openMail})</button>` : ''}</div></div>
  ${!A.settings.bookingLink ? '<div class="banner warn">Trag unter Einstellungen deinen Buchungslink ein. Er steht in jeder Aktions-Nachricht.</div>' : ''}
  <div class="hints v15akh">${limitHtml()}${sendTimeHtml()}</div>
  <div class="qn v15st">${[['', 'Alle', all.length], ['offen', ST_NAME.offen, cnt.offen], ['gesendet', ST_NAME.gesendet, cnt.gesendet], ['geantwortet', ST_NAME.geantwortet, cnt.geantwortet], ['termin', ST_NAME.termin, cnt.termin]].map(([k, n, c]) => `<button class="chip${a.st === k ? ' on' : ''}" data-act="akSt" data-k="${k}">${n} <b>${c}</b></button>`).join('')}</div>
  <div class="filters"><select data-ak15="scope"><option value="lead"${a.scope === 'lead' ? ' selected' : ''}>Offene Leads</option><option value="kein"${a.scope === 'kein' ? ' selected' : ''}>Frühere Absagen (Rückhol)</option></select>
    <select data-ak15="ins"><option value="">Alle Gesellschaften</option>${insList.map(([k, n]) => `<option value="${k}"${a.ins === k ? ' selected' : ''}>${esc(n)}</option>`).join('')}<option value="_"${a.ins === '_' ? ' selected' : ''}>Unbekannte Gesellschaft</option></select>
    <input type="search" data-ak15="q" placeholder="Name suchen" value="${esc(a.q)}"></div>
  <section class="card list">${r.slice(0, 200).map(row).join('') || '<p class="muted">Hier ist gerade niemand. 🎉</p>'}</section>
  <details class="card"><summary><b>📊 Zahlen und Quellen zur Erhöhung 2027</b></summary><p class="muted">Durchschnittswerte für die Vollversicherung laut Marktauswertung von hc consulting (Stand 25.11.2026) und Angaben der Gesellschaften. PKV-Verband: im Schnitt 13,4 % für rund 53 % der Privatversicherten. Verbindlich ist immer das Schreiben der Gesellschaft, darum steht in den Texten „ca.“.</p>
    <table class="kv">${INS27.map((x) => `<tr><td>${esc(x.name)}</td><td>${esc(x.info)}</td></tr>`).join('')}</table></details>`;
};
akNext = function () {
  const ch = V15.akCh || 'mail';
  const r = aktionLeads().filter((x) => x.st === 'offen' && (ch === 'wa' ? x.l.waNum : x.l.email));
  if (!r.length) { A.akRun = false; toast('Aktion: alle angeschrieben. 🎉'); render(); return; }
  if (on('sendLimit') && sentToday() >= (+A.settings.sendLimit || 50)) toast(`✋ Tageslimit von ${A.settings.sendLimit} Nachrichten erreicht. Lieber morgen weiter.`, true);
  draftDialog(r[0].l, tplFor(r[0].l, ch, V15.ak.scope));
  const m = $('#dlg .modal'); if (m) m.insertAdjacentHTML('afterbegin', `<p class="tag">Aktion: noch ${r.length} offen · <a href="#" data-act="akStop">beenden</a></p>`);
};
async function akWa(l, tplId) {
  const t = templates().find((x) => x.id === tplId) || templates().find((x) => x.id === 'wa_aktion2027');
  const prev = sentMsgs(l).find((c) => c.what === t.name);
  if (on('dupSend') && prev && !confirm(`„${t.name}“ ging schon am ${fmtD(prev.date)} an ${l.name}. Trotzdem noch einmal öffnen?`)) return;
  if (on('sendLimit') && sentToday() >= (+A.settings.sendLimit || 50) && !confirm(`Du hast heute schon ${sentToday()} Nachrichten gesendet (Limit ${A.settings.sendLimit}). Trotzdem senden?`)) return;
  window.open(waLink(l.waNum, fillTpl(t.body, l, A.settings)), '_blank');
  await write({ t: 'comment', card: l.id, text: `💬 WhatsApp: ${t.name}` });
  toast('WhatsApp geöffnet und in Trello vermerkt.');
}

/* ---------- Entwurf: Doppel-Versand, Tageslimit, Gesellschaft ---------- */
const _draftDialog15 = draftDialog;
draftDialog = function (l, tplId, ch) {
  if (on('insSuggest') && l && (tplId === 'aktion2027' || tplId === 'wa_aktion2027')) { const x = insOf(l); if (x) tplId = `a27${tplId === 'aktion2027' ? 'm' : 'w'}_${x.k}`; }
  const r = _draftDialog15(l, tplId, ch);
  setTimeout(() => draftWarn(l), 0);
  return r;
};
function draftWarn(l) {
  const m = $('#dlg .modal'); const sel = $('#dtpl'); if (!m || !sel || !l) return;
  $$('.v15warn', m).forEach((x) => x.remove());
  const t = templates().find((x) => x.id === sel.value); if (!t) return;
  const prev = sentMsgs(l).find((c) => c.what === t.name); const n = sentToday(), lim = +A.settings.sendLimit || 50; const w = [];
  if (on('dupSend') && prev) w.push(`⚠️ „${esc(t.name)}“ ging schon am ${fmtD(prev.date)} an ${esc(l.name)}.`);
  if (on('sendLimit') && n >= lim) w.push(`✋ Heute schon ${n} ${n === 1 ? 'Nachricht' : 'Nachrichten'} gesendet (Limit ${lim}). Lieber morgen weiter.`);
  if (w.length) sel.insertAdjacentHTML('afterend', `<div class="banner warn v15warn">${w.join('<br>')}</div>`);
}
document.addEventListener('change', (e) => { if (e.target.id === 'dtpl') { const id = ($('[data-act="sendDraft"]') || {}).dataset?.id; setTimeout(() => draftWarn(A.byId[id]), 0); } });

/* ---------- Vorlagen: Anlass, Suche, Statistik, Vorschau ---------- */
viewVorlagen = function () {
  const all = templates(); const st = tplStats();
  const vis = all.filter((x) => (!V15.tcat || anlassOf(x) === V15.tcat) && (!V15.tsq || (x.name + ' ' + x.body).toLowerCase().includes(V15.tsq.toLowerCase())));
  const t = all.find((x) => x.id === A.tsel) || vis[0] || all[0]; A.tsel = t.id;
  const cats = [...new Set(vis.map((x) => anlassOf(x)))];
  const vars = ['{anrede}', '{anrede_kurz}', '{vorname}', '{nachname}', '{gesellschaft}', '{beitrag}', '{termin}', '{buchungslink}', '{buchungssatz}', '{absender}', '{meinname}', '{erhoehung}', '{erhoehung_gesellschaft}', '{mehrkosten}', '{anrufe}', '{telefon}'];
  const s = st[t.name] || { n: 0, rep: 0, term: 0 };
  const x = INS27.find((i) => i.k === t.ins);
  const cand = A.leads.filter((l) => (t.ch === 'wa' ? l.waNum : l.email) && (!x || insOf(l) === x));
  const pl = A.byId[V15.tprev] && cand.includes(A.byId[V15.tprev]) ? A.byId[V15.tprev] : cand[0] || A.leads[0];
  const preview = on('tplPreview') && pl ? `<section class="card v15prev"><h3>👁️ Vorschau mit echten Daten <select data-tprev="1">${cand.slice(0, 80).map((l) => `<option value="${l.id}"${l === pl ? ' selected' : ''}>${esc(l.name)}${l.insurer ? ' · ' + esc(l.insurer) : ''}</option>`).join('')}</select></h3>${t.ch === 'mail' ? `<p><b>Betreff:</b> ${esc(fillTpl(t.subject, pl, A.settings))}</p>` : ''}<div class="pv">${esc(fillTpl(t.body, pl, A.settings)).replace(/\n/g, '<br>')}</div>${!A.settings.bookingLink && /\{buchungslink\}/.test(t.body) ? '<div class="banner warn">Der Buchungslink ist noch leer. Trag ihn unter Einstellungen ein.</div>' : ''}</section>` : '';
  return `<div class="head"><div><h1>Vorlagen</h1><p class="sub">Mail und WhatsApp je Anlass. Platzhalter werden je Lead ausgefüllt. Bitte ohne Gedankenstriche schreiben.</p></div><div class="row-btns"><button class="btn" data-act="newTpl">+ Neue Vorlage</button><button class="btn o" data-act="resetAllTpl">Alle auf Standard</button></div></div>
  <div class="qn v15cat">${ANLASS.map(([k, n]) => `<button class="chip${V15.tcat === k ? ' on' : ''}" data-act="tcat" data-k="${esc(k)}">${esc(n)}</button>`).join('')}<input id="tsq" type="search" placeholder="Vorlage suchen" value="${esc(V15.tsq || '')}"></div>
  <div class="tpl"><section class="card tl">${cats.map((c) => `<h6>${esc(c)}</h6>` + vis.filter((y) => anlassOf(y) === c).map((y) => { const z = st[y.name]; return `<div class="it${y.id === t.id ? ' on' : ''}" data-act="tsel" data-id="${y.id}"><b>${y.ch === 'wa' ? '💬' : '✉️'} ${esc(y.name)}</b>${z ? `<small class="muted">${z.n}× gesendet${z.rep ? ` · ${z.rep} Antworten` : ''}${z.term ? ` · ${z.term} Termine` : ''}</small>` : ''}</div>`; }).join('')).join('') || '<p class="muted">Keine Vorlage gefunden.</p>'}</section>
  <div><section class="card"><div class="frm">
    <label>Name<input id="t-name" value="${esc(t.name)}"></label>
    <label>Kategorie<input id="t-cat" value="${esc(t.cat)}" list="cats"><datalist id="cats">${ANLASS.slice(1).map(([c]) => `<option>${esc(c)}`).join('')}</datalist></label>
    <label>Kanal<select id="t-ch"><option value="mail"${t.ch === 'mail' ? ' selected' : ''}>E-Mail</option><option value="wa"${t.ch === 'wa' ? ' selected' : ''}>WhatsApp</option></select></label>
    ${t.ch === 'mail' ? `<label class="w">Betreff<input id="t-sub" value="${esc(t.subject || '')}"></label>` : ''}
    <label class="w">Text<textarea id="t-body" rows="12">${esc(t.body)}</textarea></label></div>
    <div class="qn">${vars.map((v) => `<button class="chip mono" data-act="insVar" data-v="${v}">${v}</button>`).join('')}</div>
    ${/[–—]| - /.test(t.body + (t.subject || '')) ? '<div class="banner warn">Im Text steht ein Gedankenstrich. Der wirkt schnell wie KI, besser durch Komma oder Punkt ersetzen.</div>' : ''}
    <p class="muted">📊 ${s.n}× gesendet · ${s.rep} Antworten · ${s.term} Termine danach</p>
    <div class="row-btns"><button class="btn" data-act="saveTpl">Speichern</button>${TPL_DEFAULT.find((y) => y.id === t.id) ? `<button class="btn o" data-act="resetTpl">Original wiederherstellen</button>` : ''}<button class="btn o red" data-act="delTpl">Löschen</button></div>
  </section>${preview}</div></div>`;
};
document.addEventListener('input', (e) => { if (e.target.id === 'tsq') { V15.tsq = e.target.value; clearTimeout(V15.tsT); V15.tsT = setTimeout(() => { render(); const i = $('#tsq'); if (i) { i.focus(); i.selectionStart = i.selectionEnd = i.value.length; } }, 250); } });
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.tprev) { V15.tprev = el.value; render(); }
  if (el.dataset.ak15) { V15.ak[el.dataset.ak15] = el.value; render(); }
  if (el.dataset.dev) { DEV[el.dataset.dev] = el.value; saveDev(); $$('a[data-v15]').forEach((a) => delete a.dataset.v15); render(); toast('Für dieses Gerät gespeichert.'); }
});
document.addEventListener('input', (e) => { const el = e.target; if (el.dataset.ak15 === 'q') { V15.ak.q = el.value; clearTimeout(V15.akT); V15.akT = setTimeout(() => { render(); const i = $('[data-ak15="q"]'); if (i) { i.focus(); i.selectionStart = i.selectionEnd = i.value.length; } }, 250); } });

/* ---------- Einstellungen ---------- */
const _viewSettings15 = viewSettings;
viewSettings = function () {
  const s = A.settings;
  const sel = (k, opts) => `<select data-dev="${k}">${opts.map(([v, n]) => `<option value="${v}"${DEV[k] === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  return _viewSettings15() + `<div class="cols">${card('📲 Anrufen und WhatsApp (nur dieses Gerät)', `
    <label>Anrufen über ${sel('callVia', [['tel', 'Normal (Telefon-App)'], ['satellite', 'Satellite'], ['webex', 'Webex'], ['wa', 'WhatsApp (öffnet den Chat)']])}</label>
    <p class="muted">Satellite hat keinen offiziellen Link zum Anrufen. Die App kopiert dann die Nummer, du fügst sie in Satellite ein. Webex öffnet die Webex-App mit der Nummer. WhatsApp öffnet den Chat, dort tippst du auf den Hörer.</p>
    <label>WhatsApp-App ${sel('waApp', [['wa', 'WhatsApp'], ['business', 'WhatsApp Business']])}</label>
    <p class="muted">Android öffnet dann gezielt WhatsApp Business. Auf iPhone und Mac öffnet der Link die installierte WhatsApp-App, sind beide installiert, meist das normale WhatsApp.</p>`)}
    ${card('📨 Nachrichten, Wiedervorlage, Rückgängig', `
    <label>Tageslimit Nachrichten (Hinweis ab)<input type="number" min="5" max="500" data-set="sendLimit" value="${+s.sendLimit || 50}"></label>
    <label>„Ohne Kontakt“ nach Tagen<input type="number" min="1" max="60" data-set="wvDays" value="${+s.wvDays || 7}"></label>
    <label>Rückgängig-Zeit nach einem Ergebnis (Sekunden, 0 = aus)<input type="number" min="0" max="30" data-set="undoSec" value="${+s.undoSec || 0}"></label>
    <p class="muted">Kontakt zählt, sobald du ein Ergebnis einträgst oder auf 📞 tippst.</p>`)}</div>`;
};

/* ---------- Knöpfe ---------- */
Object.assign(ACT, {
  navLead: (d) => navGo(+d.d),
  replyToggle: (d) => { markReplied(d.id); toast(replied(d.id) ? '↩️ Als „hat geantwortet“ gemerkt. Antwort-Vorlagen findest du unter Vorlagen > Antworten.' : 'Antwort-Merker entfernt.'); if (A.lead) renderLead(); render(); },
  quickToggle: () => { LOC.quick = !LOC.quick; saveLOC(); applyQuick(); render(); },
  guideToggle: () => { V15.guide = !V15.guide; V15.gs = ''; renderGuide(); },
  guideScr: (d) => { V15.gs = d.k; renderGuide(); },
  askRes: async (d) => { const l = A.byId[d.id]; LOC.tap = null; saveLOC(); const el = $('#v15ask'); if (el) el.remove(); await logCall(l, d.r, 0, ''); toast('Gespeichert: ' + d.r); if (d.r === 'Termin gemacht') terminDialog(A.byId[d.id], false); },
  askClose: () => { if (LOC.tap) LOC.tap.shown = false; saveLOC(); const el = $('#v15ask'); if (el) el.remove(); },
  wvTomorrow: async (d) => { const l = A.byId[d.id]; const x = nextWorkday(); x.setHours(bestFor(l).h || 17, 0, 0, 0); await setWv(l, x, 'Kein Kontakt seit ' + (A.settings.wvDays || 7) + ' Tagen'); toast(`🔁 Wiedervorlage ${fmtTermin(x)}.`); },
  wvAllTomorrow: async () => { const ls = noContactLeads(); if (!confirm(`${ls.length} Leads auf den nächsten Werktag als Wiedervorlage legen? Das wird in Trello gespeichert.`)) return; const x = nextWorkday(); x.setHours(bestCallHour(), 0, 0, 0); await write(...ls.map((l) => ({ t: 'due', card: l.id, due: x.toISOString() }))); toast(`${ls.length} Wiedervorlagen für ${fmtTermin(x)} gesetzt.`); },
  weekBackup: () => { backupSave(); LOC.wb = Date.now(); saveLOC(); render(); },
  tagF: (d) => { A.f.tag15 = d.t; A.f.limit = 100; render(); },
  akSt: (d) => { V15.ak.st = d.k; render(); },
  akWa: (d) => akWa(A.byId[d.id], d.tpl),
  akSeries: (d) => { V15.akCh = d.ch; A.akRun = true; akNext(); },
  tcat: (d) => { V15.tcat = d.k; A.tsel = ''; render(); },
  resetAllTpl: () => { if (!confirm('Alle Vorlagen auf den Standard zurücksetzen? Deine eigenen Vorlagen bleiben, Änderungen an Standard-Vorlagen gehen verloren.')) return; saveSettings({ templates: (A.settings.templates || []).filter((x) => x.custom && !x.deleted) }); render(); toast('Vorlagen zurückgesetzt.'); },
});

/* ---------- Zeichnen ---------- */
const _render15 = render;
render = function () { _render15(); applyQuick(); renderGuide(); fixCallLinks(document); askBar(); };

/* Wochen-Sicherung am Computer automatisch, am Handy über die Karte unter Heute */
setTimeout(() => {
  if (!on('weekBackup') || DEMO || isTouch() || !A.S || Date.now() - (+LOC.wb || 0) <= 7 * DAY) return;
  try { backupSave(); LOC.wb = Date.now(); saveLOC(); toast('🗄️ Wochen-Sicherung als Datei gespeichert (Downloads).'); } catch (e) { console.warn(e); }
}, 15000);

boot();
