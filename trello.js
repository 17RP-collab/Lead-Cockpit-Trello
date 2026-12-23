/* Lead-Cockpit · Trello-API, Zwischenspeicher, Offline-Warteschlange */
'use strict';
const API = 'https://api.trello.com/1';
const db = {
  _p: null,
  open() { return this._p || (this._p = new Promise((res, rej) => { const r = indexedDB.open('lead-cockpit', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
  async get(k, d) { const x = await this.open(); return new Promise((res) => { const q = x.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result === undefined ? d : q.result); q.onerror = () => res(d); }); },
  async set(k, v) { const x = await this.open(); return new Promise((res) => { const t = x.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(); t.onerror = () => res(); }); },
};

const Trello = {
  key: '', token: '',
  authUrl(key, returnUrl) {
    const u = new URL('https://trello.com/1/authorize');
    Object.entries({ expiration: 'never', name: 'Lead-Cockpit', scope: 'read,write', response_type: 'token', key, return_url: returnUrl, callback_method: 'fragment' }).forEach(([k, v]) => u.searchParams.set(k, v));
    return u.toString();
  },
  async req(method, path, params = {}, body) {
    const u = new URL(API + path);
    u.searchParams.set('key', this.key); u.searchParams.set('token', this.token);
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) u.searchParams.set(k, v);
    for (let attempt = 0; attempt < 4; attempt++) {
      const r = await fetch(u, { method, body });
      if (r.status === 429) { await new Promise((ok) => setTimeout(ok, 1500 * (attempt + 1))); continue; }
      if (r.status === 401) throw Object.assign(new Error('Trello-Zugang ungültig. Bitte neu verbinden.'), { code: 401 });
      if (!r.ok) throw new Error(`Trello ${r.status}: ${(await r.text()).slice(0, 160)}`);
      return r.status === 204 ? null : r.json();
    }
    throw new Error('Trello ist gerade überlastet. Bitte gleich nochmal.');
  },
  me() { return this.req('GET', '/members/me', { fields: 'fullName,username,initials' }); },
  boards() { return this.req('GET', '/members/me/boards', { filter: 'open', fields: 'name,shortLink,url' }); },
  board(id) { return this.req('GET', `/boards/${id}`, { fields: 'name,shortLink,url', lists: 'open', list_fields: 'name,pos', labels: 'all', label_fields: 'name,color', members: 'all', member_fields: 'fullName,initials' }); },
  cards(id) { return this.req('GET', `/boards/${id}/cards/open`, { fields: 'name,desc,idList,due,dueComplete,labels,idLabels,dateLastActivity,shortUrl,pos', checklists: 'all', attachments: 'true', attachment_fields: 'name,url,date,mimeType' }); },
  /* Nur lesen: Karten und Listen eines anderen Boards für die Suche */
  async searchBoard(id) { const [b, cards] = await Promise.all([this.req('GET', `/boards/${id}`, { fields: 'name,shortLink', lists: 'open', list_fields: 'name' }), this.req('GET', `/boards/${id}/cards/open`, { fields: 'name,desc,idList,shortUrl' })]); return { lists: b.lists || [], cards }; },
  /* Nur lesen: Kommentare eines anderen Boards, für Rückrufnummern in Notizen. since: nur neuere */
  async searchComments(id, since) {
    const out = []; let before;
    for (let page = 0; page < 15; page++) {
      const a = await this.req('GET', `/boards/${id}/actions`, { filter: 'commentCard', limit: 1000, before, since, fields: 'date,data', memberCreator: 'false', member: 'false' });
      for (const x of a) if (x.data && x.data.card && x.data.text) out.push({ id: x.id, c: x.data.card.id, t: x.data.text, d: x.date });
      if (a.length < 1000) break;
      before = a[a.length - 1].id;
    }
    return out;
  },
  async actions(id, since) {
    // Kommentare, Listenwechsel und Anlage aller Karten, seitenweise (Trello liefert max. 1000 je Abruf)
    const out = []; let before;
    for (let page = 0; page < 30; page++) {
      const a = await this.req('GET', `/boards/${id}/actions`, { filter: 'commentCard,updateCard:idList,createCard', limit: 1000, before, since, fields: 'type,date,data,idMemberCreator', memberCreator: 'true', memberCreator_fields: 'fullName,initials' });
      out.push(...a);
      if (a.length < 1000) break;
      before = a[a.length - 1].id;
    }
    return out;
  },
};

/* Offline-Warteschlange: Änderungen werden sofort lokal gezeigt und an Trello geschickt, sobald Netz da ist */
const Outbox = {
  items: [], busy: false, onChange: null,
  async load() { this.items = await db.get('outbox', []); },
  async save() { await db.set('outbox', this.items); this.onChange && this.onChange(this.items.length); },
  async push(op) { op.id = Date.now() + '-' + Math.random().toString(36).slice(2, 7); this.items.push(op); await this.save(); this.flush(); return op.id; },
  async flush() {
    if (this.busy || !navigator.onLine || !this.items.length) return;
    this.busy = true;
    try {
      while (this.items.length && navigator.onLine) {
        const op = this.items[0];
        try {
          let res;
          if (op.kind === 'upload') {
            const fd = new FormData(); fd.append('key', Trello.key); fd.append('token', Trello.token); fd.append('name', op.name);
            fd.append('file', new Blob([op.data], { type: op.mime }), op.name);
            const r = await fetch(`${API}/cards/${op.card}/attachments`, { method: 'POST', body: fd }); if (!r.ok) throw new Error('Upload ' + r.status); res = await r.json();
          } else res = await Trello.req(op.method, op.path, op.params);
          this.items.shift(); await this.save();
          op.after && Outbox.handlers[op.after] && Outbox.handlers[op.after](res, op);
        } catch (e) {
          if (e.code === 401 || !navigator.onLine || /Failed to fetch|NetworkError|Load failed/i.test(e.message)) break;
          console.warn('Änderung verworfen', op, e); this.items.shift(); await this.save(); Outbox.onError && Outbox.onError(e, op);
        }
      }
    } finally { this.busy = false; }
  },
  handlers: {},
};
addEventListener('online', () => Outbox.flush());
