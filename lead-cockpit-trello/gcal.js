/* Lead-Cockpit · Google Kalender (Belegt-Prüfung, Termine, Wiedervorlagen) und Google Drive (Backup) */
'use strict';
const Google = {
  SCOPES: 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.freebusy https://www.googleapis.com/auth/drive.file',
  tok: null,
  load() { try { this.tok = JSON.parse(localStorage.getItem('lc.gtok') || 'null'); } catch { this.tok = null; } },
  connected() { return !!(this.tok && this.tok.exp > Date.now() + 60e3); },
  everConnected() { return !!localStorage.getItem('lc.gconn'); },
  redirectUri() { return location.origin + location.pathname; },
  login(clientId, silent) {
    sessionStorage.setItem('lc.gstate', 'g' + Math.random().toString(36).slice(2));
    sessionStorage.setItem('lc.ghash', location.hash || '');
    const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    Object.entries({ client_id: clientId, redirect_uri: this.redirectUri(), response_type: 'token', scope: this.SCOPES, include_granted_scopes: 'true', state: sessionStorage.getItem('lc.gstate'), prompt: silent ? 'none' : 'consent' }).forEach(([k, v]) => u.searchParams.set(k, v));
    location.href = u.toString();
  },
  /* nach Rückkehr von Google: Token aus der Adresse holen */
  catchRedirect() {
    const h = new URLSearchParams(location.hash.slice(1));
    const st = h.get('state');
    if (!st || st !== sessionStorage.getItem('lc.gstate')) return false;
    if (h.get('access_token')) {
      this.tok = { at: h.get('access_token'), exp: Date.now() + (+h.get('expires_in') || 3600) * 1000 };
      localStorage.setItem('lc.gtok', JSON.stringify(this.tok)); localStorage.setItem('lc.gconn', '1');
    }
    const back = sessionStorage.getItem('lc.ghash') || '';
    history.replaceState(null, '', location.pathname + back);
    return h.get('error') || true;
  },
  disconnect() { localStorage.removeItem('lc.gtok'); localStorage.removeItem('lc.gconn'); this.tok = null; },
  async api(method, url, body, raw) {
    if (!this.connected()) throw Object.assign(new Error('Google ist nicht verbunden'), { code: 'nogoogle' });
    const r = await fetch(url, { method, headers: raw ? { Authorization: 'Bearer ' + this.tok.at, ...raw.headers } : { Authorization: 'Bearer ' + this.tok.at, 'Content-Type': 'application/json' }, body: raw ? raw.body : body ? JSON.stringify(body) : undefined });
    if (r.status === 401) { this.tok = null; localStorage.removeItem('lc.gtok'); throw Object.assign(new Error('Google-Anmeldung abgelaufen'), { code: 'nogoogle' }); }
    if (!r.ok) throw new Error('Google ' + r.status + ': ' + (await r.text()).slice(0, 160));
    return r.status === 204 ? null : r.json();
  },
  CAL: 'https://www.googleapis.com/calendar/v3',
  async busy(from, to, calId = 'primary') {
    const j = await this.api('POST', this.CAL + '/freeBusy', { timeMin: from.toISOString(), timeMax: to.toISOString(), timeZone: 'Europe/Berlin', items: [{ id: calId }] });
    return ((j.calendars[calId] || {}).busy || []).map((b) => ({ s: new Date(b.start), e: new Date(b.end) }));
  },
  async eventsBetween(from, to, calId = 'primary') {
    const u = new URL(`${this.CAL}/calendars/${encodeURIComponent(calId)}/events`);
    Object.entries({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '250' }).forEach(([k, v]) => u.searchParams.set(k, v));
    return (await this.api('GET', u.toString())).items || [];
  },
  /* ein Termin bzw. eine Wiedervorlage je Lead: vorhandenen Eintrag ersetzen statt doppelt anlegen */
  async upsert(kind, cardId, ev, calId = 'primary') {
    const u = new URL(`${this.CAL}/calendars/${encodeURIComponent(calId)}/events`);
    u.searchParams.append('privateExtendedProperty', 'lcCard=' + cardId); u.searchParams.append('privateExtendedProperty', 'lcType=' + kind);
    u.searchParams.set('timeMin', new Date(Date.now() - 864e5).toISOString());
    const ex = ((await this.api('GET', u.toString())).items || [])[0];
    const body = { ...ev, extendedProperties: { private: { lcCard: cardId, lcType: kind } } };
    if (ex) return this.api('PATCH', `${this.CAL}/calendars/${encodeURIComponent(calId)}/events/${ex.id}`, body);
    return this.api('POST', `${this.CAL}/calendars/${encodeURIComponent(calId)}/events`, body);
  },
  async uploadCsv(name, csv) {
    const b = 'lc' + Date.now();
    const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, mimeType: 'text/csv' })}\r\n--${b}\r\nContent-Type: text/csv; charset=UTF-8\r\n\r\n﻿${csv}\r\n--${b}--`;
    return this.api('POST', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', null, { headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body });
  },
};
/* freie Zeiten eines Tages (Arbeitszeit, Raster, Belegt-Zeiten) */
function daySlots(day, busy, { start = '09:00', end = '18:00', step = 30, len = 30 } = {}) {
  const [sh, sm] = start.split(':').map(Number), [eh, em] = end.split(':').map(Number);
  const out = [];
  for (let t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), sh, sm); ; t = new Date(t.getTime() + step * 60e3)) {
    const e = new Date(t.getTime() + len * 60e3);
    if (e.getHours() * 60 + e.getMinutes() > eh * 60 + em || e.getDate() !== day.getDate()) break;
    const hit = busy.find((b) => b.s < e && b.e > t);
    out.push({ t, e, busy: !!hit, past: t < new Date() });
  }
  return out;
}
